// src/routes/payment.js  — Razorpay integration
const express  = require('express');
const crypto   = require('crypto');
const Razorpay = require('razorpay');
const db = require('../config/db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

// Lazily init Razorpay so the server starts even without valid keys
function getRazorpay() {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    throw new Error('Razorpay keys not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env');
  }
  return new Razorpay({
    key_id:     process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
}

// ── POST /api/payment/create-order ───────────────────────────────
// Called after the Bloom order record is created.
// Body: { bloom_order_id }
router.post('/create-order', async (req, res) => {
  const { bloom_order_id } = req.body;
  if (!bloom_order_id) return res.status(400).json({ success: false, message: 'bloom_order_id is required.' });

  try {
    // Fetch our order to get the total
    const [rows] = await db.query(
      'SELECT id, total FROM orders WHERE id = ? AND user_id = ?',
      [bloom_order_id, req.user.id]
    );
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Order not found.' });

    const order  = rows[0];
    const razorpay = getRazorpay();

    // Razorpay expects amount in paise (₹1 = 100 paise)
    const rzpOrder = await razorpay.orders.create({
      amount:   Math.round(order.total * 100),
      currency: 'INR',
      receipt:  `bloom_${order.id}`,
      notes:    { bloom_order_id: String(order.id) },
    });

    // Save the Razorpay order id
    await db.query('UPDATE orders SET razorpay_order_id = ? WHERE id = ?', [rzpOrder.id, order.id]);

    res.json({
      success: true,
      razorpay_order_id: rzpOrder.id,
      amount:   rzpOrder.amount,
      currency: rzpOrder.currency,
      key_id:   process.env.RAZORPAY_KEY_ID,
    });
  } catch (err) {
    console.error('Create Razorpay order error:', err);
    res.status(500).json({ success: false, message: err.message || 'Payment setup failed.' });
  }
});

// ── POST /api/payment/verify ──────────────────────────────────────
// Called after Razorpay checkout succeeds on the frontend.
// Body: { razorpay_order_id, razorpay_payment_id, razorpay_signature, bloom_order_id }
router.post('/verify', async (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature, bloom_order_id } = req.body;

  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !bloom_order_id) {
    return res.status(400).json({ success: false, message: 'Missing payment verification fields.' });
  }

  try {
    // Verify HMAC signature
    const expectedSig = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    if (expectedSig !== razorpay_signature) {
      return res.status(400).json({ success: false, message: 'Payment verification failed. Invalid signature.' });
    }

    // Mark order as paid
    await db.query(
      `UPDATE orders
       SET status = 'confirmed', razorpay_payment_id = ?, paid_at = NOW()
       WHERE id = ? AND user_id = ?`,
      [razorpay_payment_id, bloom_order_id, req.user.id]
    );

    res.json({ success: true, message: 'Payment verified. Your order is confirmed! 🎉' });
  } catch (err) {
    console.error('Verify payment error:', err);
    res.status(500).json({ success: false, message: 'Payment verification failed.' });
  }
});

module.exports = router;
