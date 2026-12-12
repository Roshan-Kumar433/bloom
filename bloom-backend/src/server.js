// src/server.js  — Bloom Store Backend
require('dotenv').config();

const express = require('express');
const cors    = require('cors');

const authRouter     = require('./routes/auth');
const productsRouter = require('./routes/products');
const cartRouter     = require('./routes/cart');
const wishlistRouter = require('./routes/wishlist');
const ordersRouter   = require('./routes/orders');
const profileRouter  = require('./routes/profile');
const paymentRouter  = require('./routes/payment');

const app  = express();
const PORT = process.env.PORT || 3000;

// ── MIDDLEWARE ────────────────────────────────────────────────────
app.use(cors({
  origin: '*',
  credentials: false,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ── REQUEST LOGGER (dev only) ─────────────────────────────────────
if (process.env.NODE_ENV !== 'production') {
  app.use((req, _res, next) => {
    console.log(`${new Date().toISOString()}  ${req.method}  ${req.path}`);
    next();
  });
}

// ── HEALTH CHECK ──────────────────────────────────────────────────
app.get('/api/health', (_req, res) => {
  res.json({ success: true, message: 'Bloom API is running 🌸', timestamp: new Date() });
});

// ── ROUTES ────────────────────────────────────────────────────────
app.use('/api/auth',     authRouter);
app.use('/api/products', productsRouter);
app.use('/api/cart',     cartRouter);
app.use('/api/wishlist', wishlistRouter);
app.use('/api/orders',   ordersRouter);
app.use('/api/profile',  profileRouter);
app.use('/api/payment',  paymentRouter);

// ── 404 FALLBACK ──────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ success: false, message: 'Route not found.' });
});

// ── GLOBAL ERROR HANDLER ──────────────────────────────────────────
app.use((err, _req, res, _next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ success: false, message: 'Something went wrong. Please try again.' });
});

// ── START ─────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log('');
  console.log('🌸  Bloom Backend running');
  console.log(`    → http://localhost:${PORT}/api/health`);
  console.log(`    → ENV: ${process.env.NODE_ENV || 'development'}`);
  console.log('');
});
