// src/routes/products.js
const express = require('express');
const { body, validationResult } = require('express-validator');
const db = require('../config/db');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// ── GET /api/products ─────────────────────────────────────────────
// Query params: ?category=Running&tag=sale&search=air&sort=price_asc
router.get('/', async (req, res) => {
  try {
    let sql    = 'SELECT * FROM products WHERE is_active = 1';
    const params = [];

    if (req.query.category) {
      sql += ' AND category = ?';
      params.push(req.query.category);
    }
    if (req.query.tag) {
      sql += ' AND tag = ?';
      params.push(req.query.tag);
    }
    if (req.query.search) {
      sql += ' AND (name LIKE ? OR description LIKE ?)';
      const q = `%${req.query.search}%`;
      params.push(q, q);
    }

    // Sorting
    const sortMap = {
      price_asc:  'price ASC',
      price_desc: 'price DESC',
      rating:     'rating DESC',
      newest:     'created_at DESC',
    };
    sql += ` ORDER BY ${sortMap[req.query.sort] || 'id ASC'}`;

    const [rows] = await db.query(sql, params);
    res.json({ success: true, count: rows.length, products: rows });
  } catch (err) {
    console.error('Products list error:', err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// ── GET /api/products/:id ─────────────────────────────────────────
router.get('/:id', async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT * FROM products WHERE id = ? AND is_active = 1',
      [req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    // Also return related products (same category, exclude current)
    const product = rows[0];
    const [related] = await db.query(
      'SELECT * FROM products WHERE category = ? AND id != ? AND is_active = 1 LIMIT 4',
      [product.category, product.id]
    );

    res.json({ success: true, product, related });
  } catch (err) {
    console.error('Product detail error:', err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// ── POST /api/products  (admin only) ─────────────────────────────
router.post(
  '/',
  requireAuth, requireAdmin,
  [
    body('name').notEmpty(),
    body('category').notEmpty(),
    body('price').isFloat({ min: 0 }),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(422).json({
        success: false,
        message: errors.array()[0].msg,
        errors: errors.array(),
      });
    }

    const { name, category, price, old_price, rating, reviews, tag, image, description, stock } = req.body;
    try {
      const [result] = await db.query(
        `INSERT INTO products (name, category, price, old_price, rating, reviews, tag, image, description, stock)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [name, category, price, old_price || null, rating || 0, reviews || 0, tag || 'new', image || null, description || null, stock || 100]
      );
      res.status(201).json({ success: true, message: 'Product created.', id: result.insertId });
    } catch (err) {
      console.error('Create product error:', err);
      res.status(500).json({ success: false, message: 'Server error.' });
    }
  }
);

// ── PUT /api/products/:id  (admin only) ──────────────────────────
router.put('/:id', requireAuth, requireAdmin, async (req, res) => {
  const allowed = ['name','category','price','old_price','rating','reviews','tag','image','description','stock','is_active'];
  const fields  = [];
  const values  = [];

  allowed.forEach(key => {
    if (req.body[key] !== undefined) {
      fields.push(`${key} = ?`);
      values.push(req.body[key]);
    }
  });

  if (fields.length === 0) return res.status(400).json({ success: false, message: 'No fields to update.' });
  values.push(req.params.id);

  try {
    await db.query(`UPDATE products SET ${fields.join(', ')} WHERE id = ?`, values);
    res.json({ success: true, message: 'Product updated.' });
  } catch (err) {
    console.error('Update product error:', err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// ── DELETE /api/products/:id  (admin only — soft delete) ─────────
router.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    await db.query('UPDATE products SET is_active = 0 WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Product deactivated.' });
  } catch (err) {
    console.error('Delete product error:', err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

module.exports = router;
