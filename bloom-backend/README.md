# 🌸 Bloom Store — Backend Setup Guide

Node.js + Express + MySQL (XAMPP) backend for the Bloom sneaker store frontend.

---

## Project Structure

```
bloom-backend/
├── src/
│   ├── server.js              ← Entry point
│   ├── config/
│   │   └── db.js              ← MySQL connection pool
│   ├── middleware/
│   │   └── auth.js            ← JWT verification
│   └── routes/
│       ├── auth.js            ← Register / Login / Logout
│       ├── products.js        ← Product listing & detail
│       ├── cart.js            ← Server-side cart
│       ├── wishlist.js        ← Server-side wishlist
│       ├── orders.js          ← Place & track orders
│       ├── profile.js         ← User profile & addresses
│       └── payment.js         ← Razorpay integration
├── sql/
│   └── bloom_schema.sql       ← Database schema + seed data
├── bloom-api.js               ← Drop into your frontend folder
├── .env.example               ← Copy to .env and fill in
└── package.json
```

---

## Prerequisites

| Tool | Version | Purpose |
|------|---------|---------|
| Node.js | 18+ | Runtime |
| npm | 9+ | Package manager |
| XAMPP | any | MySQL + phpMyAdmin |

---

## Step 1 — Start XAMPP

1. Open **XAMPP Control Panel**
2. Start **MySQL** (and Apache if you want phpMyAdmin)
3. Open **phpMyAdmin** → `http://localhost/phpmyadmin`

---

## Step 2 — Create the Database

In phpMyAdmin, click **"Import"** tab, choose the file:

```
bloom-backend/sql/bloom_schema.sql
```

Click **Go**. This creates the `bloom_store` database with all tables and seeds the 8 products.

**Or via terminal:**
```bash
mysql -u root -p < sql/bloom_schema.sql
```

---

## Step 3 — Install Dependencies

```bash
cd bloom-backend
npm install
```

---

## Step 4 — Configure Environment

```bash
cp .env.example .env
```

Open `.env` and set:

```env
PORT=3000
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=          # blank for default XAMPP
DB_NAME=bloom_store

JWT_SECRET=pick_any_long_random_string_here

# Get from https://dashboard.razorpay.com/app/keys (use Test keys first)
RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxx
RAZORPAY_KEY_SECRET=xxxxxxxxxxxxxxxxxxxxxxxx

# The URL where your HTML files are served
FRONTEND_URL=http://localhost:5500
```

---

## Step 5 — Run the Server

**Development (auto-restart on changes):**
```bash
npm run dev
```

**Production:**
```bash
npm start
```

You should see:
```
✅  MySQL connected → bloom_store
🌸  Bloom Backend running
    → http://localhost:3000/api/health
```

Test it: open `http://localhost:3000/api/health` in your browser.

---

## Step 6 — Connect Your Frontend

1. Copy `bloom-api.js` into your frontend folder (next to `script.js`)
2. Add it to every HTML page that needs API access:

```html
<script src="bloom-api.js"></script>
```

3. For Razorpay checkout pages, also add:
```html
<script src="https://checkout.razorpay.com/v1/checkout.js"></script>
```

### Update signin.html

Replace the existing localStorage-only login logic with:

```javascript
// In your sign-in form submit handler:
try {
  const data = await BloomAPI.login(email, password);
  // BloomAPI.login() already saves the token + user to localStorage
  window.location.href = 'index.html';
} catch (err) {
  showError(err.message); // show to user
}

// Register:
try {
  const data = await BloomAPI.register(name, email, password);
  window.location.href = 'index.html';
} catch (err) {
  showError(err.message);
}
```

### Update cart.html

```javascript
// Load cart from server instead of localStorage:
const { items, subtotal } = await BloomAPI.getCart();

// Add to cart:
await BloomAPI.addToCart(productId, qty, size);

// Remove item:
await BloomAPI.removeCartItem(cartItemId);
```

### Checkout with Razorpay

```javascript
const address = { line1: '42 MG Road', city: 'Chennai', state: 'Tamil Nadu', pincode: '600001' };

BloomAPI.checkout(
  address,
  ({ bloom_order_id }) => {
    alert('Order confirmed! Order ID: ' + bloom_order_id);
    window.location.href = 'orders.html';
  },
  (errorMsg) => {
    alert('Payment failed: ' + errorMsg);
  }
);
```

---

## API Reference

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/register` | — | Create account |
| POST | `/api/auth/login` | — | Sign in |
| POST | `/api/auth/logout` | ✅ | Sign out |
| GET | `/api/auth/me` | ✅ | Current user info |
| GET | `/api/products` | — | List products (supports `?category=&tag=&search=&sort=`) |
| GET | `/api/products/:id` | — | Single product + related |
| GET | `/api/cart` | ✅ | Get cart |
| POST | `/api/cart` | ✅ | Add item `{ product_id, qty, size }` |
| PUT | `/api/cart/:id` | ✅ | Update qty |
| DELETE | `/api/cart/:id` | ✅ | Remove item |
| DELETE | `/api/cart` | ✅ | Clear cart |
| GET | `/api/wishlist` | ✅ | Get wishlist |
| POST | `/api/wishlist` | ✅ | Add `{ product_id }` |
| DELETE | `/api/wishlist/:id` | ✅ | Remove item |
| POST | `/api/orders` | ✅ | Place order from cart |
| GET | `/api/orders` | ✅ | Order history |
| GET | `/api/orders/:id` | ✅ | Order detail |
| PUT | `/api/orders/:id/cancel` | ✅ | Cancel order |
| GET | `/api/profile` | ✅ | Profile + addresses |
| PUT | `/api/profile` | ✅ | Update profile |
| PUT | `/api/profile/password` | ✅ | Change password |
| POST | `/api/profile/addresses` | ✅ | Add address |
| DELETE | `/api/profile/addresses/:id` | ✅ | Delete address |
| POST | `/api/payment/create-order` | ✅ | Create Razorpay order |
| POST | `/api/payment/verify` | ✅ | Verify payment signature |

### Admin-only endpoints (role = 'admin')
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/products` | Create product |
| PUT | `/api/products/:id` | Update product |
| DELETE | `/api/products/:id` | Deactivate product |
| GET | `/api/orders/admin/all` | All orders |
| PUT | `/api/orders/:id/status` | Update order status |

To make a user admin, run in phpMyAdmin:
```sql
UPDATE users SET role = 'admin' WHERE email = 'your@email.com';
```

---

## Getting Razorpay Test Keys

1. Sign up at [razorpay.com](https://razorpay.com)
2. Go to **Settings → API Keys → Generate Test Key**
3. Copy `Key ID` and `Key Secret` into your `.env`
4. Use test card: `4111 1111 1111 1111`, any future expiry, any CVV

---

## Common Issues

| Problem | Fix |
|---------|-----|
| `MySQL connection failed` | Ensure XAMPP MySQL is running on port 3306 |
| `CORS error` in browser | Set `FRONTEND_URL` in `.env` to match your Live Server URL |
| `JWT_SECRET` warning | Set a real secret in `.env`, not the placeholder |
| `Razorpay not loaded` | Add the Razorpay script tag to your checkout page |
| Port 3000 in use | Change `PORT=3001` in `.env` and update `bloom-api.js` `BASE` URL |
