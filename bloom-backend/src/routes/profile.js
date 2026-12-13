// src/routes/profile.js
const express = require('express');
const bcrypt  = require('bcryptjs');
const { body, validationResult } = require('express-validator');
const db = require('../config/db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

// ── GET /api/profile ──────────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT id, name, email, phone, avatar_url, role, created_at FROM users WHERE id = ?',
      [req.user.id]
    );
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'User not found.' });

    // Also return addresses
    const [addresses] = await db.query(
      'SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC',
      [req.user.id]
    );

    res.json({ success: true, profile: rows[0], addresses });
  } catch (err) {
    console.error('Profile get error:', err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// ── PUT /api/profile ──────────────────────────────────────────────
// Update name, phone, avatar_url
router.put(
  '/',
  [
    body('name').optional().trim().notEmpty().withMessage('Name cannot be empty'),
    body('phone').optional().trim(),
    body('avatar_url').optional().isURL().withMessage('Invalid avatar URL'),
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

    const allowed = ['name', 'phone', 'avatar_url'];
    const fields  = [];
    const values  = [];

    allowed.forEach(key => {
      if (req.body[key] !== undefined) {
        fields.push(`${key} = ?`);
        values.push(req.body[key]);
      }
    });

    if (fields.length === 0) return res.status(400).json({ success: false, message: 'No fields to update.' });
    values.push(req.user.id);

    try {
      await db.query(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, values);
      res.json({ success: true, message: 'Profile updated.' });
    } catch (err) {
      console.error('Profile update error:', err);
      res.status(500).json({ success: false, message: 'Server error.' });
    }
  }
);

// ── PUT /api/profile/password ─────────────────────────────────────
router.put(
  '/password',
  [
    body('current_password').notEmpty().withMessage('Current password is required'),
    body('new_password').isLength({ min: 6 }).withMessage('New password must be at least 6 characters'),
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

    try {
      const [rows] = await db.query('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
      const valid  = await bcrypt.compare(req.body.current_password, rows[0].password_hash);
      if (!valid) return res.status(400).json({ success: false, message: 'Current password is incorrect.' });

      const hash = await bcrypt.hash(req.body.new_password, 12);
      await db.query('UPDATE users SET password_hash = ? WHERE id = ?', [hash, req.user.id]);
      res.json({ success: true, message: 'Password changed successfully.' });
    } catch (err) {
      console.error('Password change error:', err);
      res.status(500).json({ success: false, message: 'Server error.' });
    }
  }
);

// ── POST /api/profile/addresses ───────────────────────────────────
router.post('/addresses', async (req, res) => {
  const { label, line1, line2, city, state, pincode, country, is_default } = req.body;
  if (!line1 || !city || !state || !pincode) {
    return res.status(400).json({ success: false, message: 'line1, city, state, and pincode are required.' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    // If new address is default, unset other defaults
    if (is_default) {
      await conn.query('UPDATE addresses SET is_default = 0 WHERE user_id = ?', [req.user.id]);
    }
    const [result] = await conn.query(
      'INSERT INTO addresses (user_id, label, line1, line2, city, state, pincode, country, is_default) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [req.user.id, label || 'Home', line1, line2 || null, city, state, pincode, country || 'India', is_default ? 1 : 0]
    );
    await conn.commit();
    res.status(201).json({ success: true, message: 'Address saved.', id: result.insertId });
  } catch (err) {
    await conn.rollback();
    console.error('Add address error:', err);
    res.status(500).json({ success: false, message: 'Server error.' });
  } finally {
    conn.release();
  }
});

// ── DELETE /api/profile/addresses/:id ────────────────────────────
router.delete('/addresses/:id', async (req, res) => {
  try {
    const [result] = await db.query(
      'DELETE FROM addresses WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Address not found.' });
    res.json({ success: true, message: 'Address deleted.' });
  } catch (err) {
    console.error('Delete address error:', err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

module.exports = router;
