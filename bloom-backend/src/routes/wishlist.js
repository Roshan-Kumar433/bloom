// src/routes/wishlist.js
const express = require('express');
const db = require('../config/db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

// ── GET /api/wishlist ─────────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const [items] = await db.query(
      `SELECT wi.id, wi.added_at,
              p.id AS product_id, p.name, p.category, p.price, p.old_price, p.image, p.rating, p.reviews, p.tag
       FROM wishlist_items wi
       JOIN products p ON p.id = wi.product_id
       WHERE wi.user_id = ?
       ORDER BY wi.added_at DESC`,
      [req.user.id]
    );
    res.json({ success: true, count: items.length, items });
  } catch (err) {
    console.error('Wishlist get error:', err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// ── POST /api/wishlist ────────────────────────────────────────────
// Body: { product_id }
router.post('/', async (req, res) => {
  const { product_id } = req.body;
  if (!product_id) return res.status(400).json({ success: false, message: 'product_id is required.' });

  try {
    const [prod] = await db.query('SELECT id, name FROM products WHERE id = ? AND is_active = 1', [product_id]);
    if (prod.length === 0) return res.status(404).json({ success: false, message: 'Product not found.' });

    await db.query(
      'INSERT IGNORE INTO wishlist_items (user_id, product_id) VALUES (?, ?)',
      [req.user.id, product_id]
    );

    res.json({ success: true, message: `${prod[0].name} added to wishlist.` });
  } catch (err) {
    console.error('Wishlist add error:', err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// ── DELETE /api/wishlist/:id ──────────────────────────────────────
router.delete('/:id', async (req, res) => {
  try {
    const [result] = await db.query(
      'DELETE FROM wishlist_items WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Wishlist item not found.' });
    res.json({ success: true, message: 'Removed from wishlist.' });
  } catch (err) {
    console.error('Wishlist delete error:', err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

module.exports = router;
