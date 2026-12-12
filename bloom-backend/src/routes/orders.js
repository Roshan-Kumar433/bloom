// src/routes/orders.js
const express = require('express');
const db = require('../config/db');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

// ── POST /api/orders ──────────────────────────────────────────────
// Creates order from the user's current cart.
// Body: { shipping_address, payment_method? }
router.post('/', async (req, res) => {
  const { shipping_address, payment_method = 'razorpay' } = req.body;
  if (!shipping_address) return res.status(400).json({ success: false, message: 'Shipping address is required.' });

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // Fetch cart items with current prices
    const [cartItems] = await conn.query(
      `SELECT ci.qty, ci.size,
              p.id AS product_id, p.name, p.price, p.stock
       FROM cart_items ci
       JOIN products p ON p.id = ci.product_id
       WHERE ci.user_id = ?`,
      [req.user.id]
    );

    if (cartItems.length === 0) {
      await conn.rollback();
      return res.status(400).json({ success: false, message: 'Your cart is empty.' });
    }

    // Check stock
    for (const item of cartItems) {
      if (item.stock < item.qty) {
        await conn.rollback();
        return res.status(400).json({ success: false, message: `Insufficient stock for "${item.name}".` });
      }
    }

    const subtotal     = cartItems.reduce((s, i) => s + i.price * i.qty, 0);
    const shipping_fee = subtotal >= 750 ? 0 : 99;  // Free shipping over ₹750
    const total        = subtotal + shipping_fee;

    // Create order
    const [orderResult] = await conn.query(
      `INSERT INTO orders (user_id, subtotal, shipping_fee, total, shipping_address, payment_method)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [req.user.id, subtotal.toFixed(2), shipping_fee, total.toFixed(2), JSON.stringify(shipping_address), payment_method]
    );
    const orderId = orderResult.insertId;

    // Insert order items & decrement stock
    for (const item of cartItems) {
      await conn.query(
        'INSERT INTO order_items (order_id, product_id, product_name, price, qty, size) VALUES (?, ?, ?, ?, ?, ?)',
        [orderId, item.product_id, item.name, item.price, item.qty, item.size]
      );
      await conn.query('UPDATE products SET stock = stock - ? WHERE id = ?', [item.qty, item.product_id]);
    }

    // Clear cart
    await conn.query('DELETE FROM cart_items WHERE user_id = ?', [req.user.id]);

    await conn.commit();

    res.status(201).json({
      success: true,
      message: 'Order placed successfully!',
      order: { id: orderId, subtotal: +subtotal.toFixed(2), shipping_fee, total: +total.toFixed(2), status: 'pending' },
    });
  } catch (err) {
    await conn.rollback();
    console.error('Place order error:', err);
    res.status(500).json({ success: false, message: 'Failed to place order. Please try again.' });
  } finally {
    conn.release();
  }
});

// ── GET /api/orders ───────────────────────────────────────────────
// Returns order history for the logged-in user.
router.get('/', async (req, res) => {
  try {
    const [orders] = await db.query(
      'SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC',
      [req.user.id]
    );

    // Attach items to each order
    for (const order of orders) {
      const [items] = await db.query(
        'SELECT * FROM order_items WHERE order_id = ?',
        [order.id]
      );
      order.items = items;
      // Parse shipping address JSON
      try { order.shipping_address = JSON.parse(order.shipping_address); } catch {}
    }

    res.json({ success: true, count: orders.length, orders });
  } catch (err) {
    console.error('Orders list error:', err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// ── GET /api/orders/:id ───────────────────────────────────────────
router.get('/:id', async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT * FROM orders WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Order not found.' });

    const order = rows[0];
    const [items] = await db.query('SELECT * FROM order_items WHERE order_id = ?', [order.id]);
    order.items = items;
    try { order.shipping_address = JSON.parse(order.shipping_address); } catch {}

    res.json({ success: true, order });
  } catch (err) {
    console.error('Order detail error:', err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// ── PUT /api/orders/:id/cancel ────────────────────────────────────
router.put('/:id/cancel', async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT * FROM orders WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Order not found.' });
    if (!['pending','confirmed'].includes(rows[0].status)) {
      return res.status(400).json({ success: false, message: 'This order cannot be cancelled.' });
    }
    await db.query('UPDATE orders SET status = ? WHERE id = ?', ['cancelled', req.params.id]);
    res.json({ success: true, message: 'Order cancelled.' });
  } catch (err) {
    console.error('Cancel order error:', err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// ── Admin: GET /api/orders/admin/all ─────────────────────────────
router.get('/admin/all', requireAdmin, async (req, res) => {
  try {
    const [orders] = await db.query(
      `SELECT o.*, u.name AS customer_name, u.email AS customer_email
       FROM orders o JOIN users u ON u.id = o.user_id
       ORDER BY o.created_at DESC`
    );
    res.json({ success: true, count: orders.length, orders });
  } catch (err) {
    console.error('Admin orders error:', err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// ── Admin: PUT /api/orders/:id/status ────────────────────────────
router.put('/:id/status', requireAdmin, async (req, res) => {
  const { status } = req.body;
  const valid = ['pending','confirmed','shipped','delivered','cancelled'];
  if (!valid.includes(status)) return res.status(400).json({ success: false, message: 'Invalid status.' });

  try {
    await db.query('UPDATE orders SET status = ? WHERE id = ?', [status, req.params.id]);
    res.json({ success: true, message: `Order status updated to "${status}".` });
  } catch (err) {
    console.error('Update order status error:', err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

module.exports = router;
