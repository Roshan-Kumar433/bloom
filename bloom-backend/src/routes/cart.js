// src/routes/cart.js
const express = require('express');
const db = require('../config/db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
// All cart routes require login
router.use(requireAuth);

// ── GET /api/cart ─────────────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const [items] = await db.query(
      `SELECT ci.id, ci.qty, ci.size,
              p.id AS product_id, p.name, p.price, p.old_price, p.image, p.stock
       FROM cart_items ci
       JOIN products p ON p.id = ci.product_id
       WHERE ci.user_id = ?`,
      [req.user.id]
    );

    const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);
    const count    = items.reduce((sum, i) => sum + i.qty, 0);

    res.json({ success: true, items, subtotal: +subtotal.toFixed(2), count });
  } catch (err) {
    console.error('Cart get error:', err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// ── POST /api/cart ────────────────────────────────────────────────
// Body: { product_id, qty?, size? }
router.post('/', async (req, res) => {
  const { product_id, qty = 1, size = null } = req.body;
  if (!product_id) return res.status(400).json({ success: false, message: 'product_id is required.' });

  try {
    // Check product exists
    const [prod] = await db.query('SELECT id, name FROM products WHERE id = ? AND is_active = 1', [product_id]);
    if (prod.length === 0) return res.status(404).json({ success: false, message: 'Product not found.' });

    // Upsert: if same product+size exists → increment qty
    await db.query(
      `INSERT INTO cart_items (user_id, product_id, qty, size)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE qty = qty + VALUES(qty)`,
      [req.user.id, product_id, qty, size]
    );

    res.json({ success: true, message: `${prod[0].name} added to cart.` });
  } catch (err) {
    console.error('Cart add error:', err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// ── PUT /api/cart/:id ─────────────────────────────────────────────
// Body: { qty }  — set absolute quantity (1+)
router.put('/:id', async (req, res) => {
  const qty = parseInt(req.body.qty);
  if (!qty || qty < 1) return res.status(400).json({ success: false, message: 'qty must be ≥ 1.' });

  try {
    const [result] = await db.query(
      'UPDATE cart_items SET qty = ? WHERE id = ? AND user_id = ?',
      [qty, req.params.id, req.user.id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Cart item not found.' });
    res.json({ success: true, message: 'Quantity updated.' });
  } catch (err) {
    console.error('Cart update error:', err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// ── DELETE /api/cart/:id ──────────────────────────────────────────
router.delete('/:id', async (req, res) => {
  try {
    const [result] = await db.query(
      'DELETE FROM cart_items WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Cart item not found.' });
    res.json({ success: true, message: 'Item removed from cart.' });
  } catch (err) {
    console.error('Cart delete error:', err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// ── DELETE /api/cart  (clear entire cart) ────────────────────────
router.delete('/', async (req, res) => {
  try {
    await db.query('DELETE FROM cart_items WHERE user_id = ?', [req.user.id]);
    res.json({ success: true, message: 'Cart cleared.' });
  } catch (err) {
    console.error('Cart clear error:', err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

module.exports = router;
