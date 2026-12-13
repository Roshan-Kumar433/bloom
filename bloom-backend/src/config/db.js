// src/config/db.js  — MySQL connection pool via mysql2
const mysql = require('mysql2/promise');
require('dotenv').config();

const poolConfig = {
  host:               process.env.DB_HOST     || 'localhost',
  port:               parseInt(process.env.DB_PORT) || 3306,
  user:               process.env.DB_USER     || 'root',
  password:           process.env.DB_PASSWORD || '',
  database:           process.env.DB_NAME     || 'bloom_store',
  waitForConnections: true,
  connectionLimit:    10,
  queueLimit:         0,
  timezone:           '+00:00',
};

if (process.env.DB_SSL === 'true') {
  poolConfig.ssl = {
    rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false',
  };
}

const pool = mysql.createPool(poolConfig);

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    phone VARCHAR(20) DEFAULT NULL,
    avatar_url VARCHAR(255) DEFAULT NULL,
    role ENUM('customer','admin') DEFAULT 'customer',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS addresses (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    label VARCHAR(50) DEFAULT 'Home',
    line1 VARCHAR(255) NOT NULL,
    line2 VARCHAR(255) DEFAULT NULL,
    city VARCHAR(100) NOT NULL,
    state VARCHAR(100) NOT NULL,
    pincode VARCHAR(10) NOT NULL,
    country VARCHAR(100) DEFAULT 'India',
    is_default TINYINT(1) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS products (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    category VARCHAR(80) NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    old_price DECIMAL(10,2) DEFAULT NULL,
    rating DECIMAL(3,2) DEFAULT 0.0,
    reviews INT DEFAULT 0,
    tag ENUM('new','sale','top') DEFAULT 'new',
    image VARCHAR(255) DEFAULT NULL,
    description TEXT DEFAULT NULL,
    stock INT DEFAULT 100,
    is_active TINYINT(1) DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS cart_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    product_id INT NOT NULL,
    qty INT NOT NULL DEFAULT 1,
    size VARCHAR(10) DEFAULT NULL,
    added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_user_product_size (user_id, product_id, size),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS wishlist_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    product_id INT NOT NULL,
    added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_user_product (user_id, product_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    status ENUM('pending','confirmed','shipped','delivered','cancelled') DEFAULT 'pending',
    subtotal DECIMAL(10,2) NOT NULL,
    shipping_fee DECIMAL(10,2) DEFAULT 0.00,
    total DECIMAL(10,2) NOT NULL,
    shipping_address TEXT DEFAULT NULL,
    payment_method VARCHAR(50) DEFAULT 'razorpay',
    razorpay_order_id VARCHAR(100) DEFAULT NULL,
    razorpay_payment_id VARCHAR(100) DEFAULT NULL,
    paid_at DATETIME DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS order_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    product_id INT DEFAULT NULL,
    product_name VARCHAR(150) NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    qty INT NOT NULL,
    size VARCHAR(10) DEFAULT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
  )`,
  `CREATE TABLE IF NOT EXISTS newsletter_subscribers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(150) NOT NULL UNIQUE,
    subscribed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`
];

const rawQuery = pool.query.bind(pool);
const rawGetConnection = pool.getConnection.bind(pool);
let schemaPromise = null;

async function ensureSchema() {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      for (const sql of SCHEMA_STATEMENTS) {
        await rawQuery(sql);
      }
      const [countRows] = await rawQuery('SELECT COUNT(*) AS cnt FROM products');
      if (countRows[0].cnt === 0) {
        await rawQuery(
          `INSERT INTO products (name, category, price, old_price, rating, reviews, tag, image, description) VALUES
          ('AeroRun Pro X', 'Running', 129.00, 159.00, 4.8, 127, 'new', 'images/product1.png', 'Lightweight running sneakers designed for speed and comfort. Breathable mesh upper with a durable rubber sole for all-terrain performance.'),
          ('UrbanEdge Dark', 'Lifestyle', 109.00, 139.00, 4.6, 98, 'top', 'images/product2.png', 'Street-ready sneakers with a sleek dark colorway. Cushioned insole and premium leather-look finish for everyday style.'),
          ('Court Classic Navy', 'Basketball', 99.00, NULL, 4.9, 214, 'top', 'images/product3.png', 'Classic basketball-inspired silhouette with modern comfort. Ankle support and non-slip outsole built for the court and the street.'),
          ('NeonBoost Elite', 'Running', 89.00, 119.00, 4.7, 76, 'sale', 'images/product4.png', 'High-energy boost technology with a bold neon design. Responsive cushioning for long runs and maximum energy return.'),
          ('Oxford Elite Black', 'Formal', 149.00, 189.00, 4.8, 112, 'new', 'images/product5.png', 'Handcrafted full-grain leather Oxford with a sleek silhouette. Goodyear-welted construction ensures durability and all-day comfort.'),
          ('Derby Cognac Pro', 'Formal', 129.00, 159.00, 4.7, 88, 'top', 'images/product6.png', 'Premium cognac Derby shoes with brogued detailing. Leather-lined interior and cushioned footbed make these the perfect office-to-evening shoe.'),
          ('Monk Strap Classic', 'Formal', 139.00, NULL, 4.9, 154, 'top', 'images/product7.png', 'Double monk strap loafer in rich mahogany leather. Burnished toe cap, anti-slip rubber sole, and a structured last for refined all-day wearability.'),
          ('Chelsea Slate Boot', 'Formal', 119.00, 149.00, 4.6, 67, 'sale', 'images/product8.png', 'Suede Chelsea boots in elegant slate grey. Elastic side gussets for easy slip-on, stacked leather heel, and memory foam insole for superior comfort.')`
        );
      }
      console.log('✅  MySQL schema verified →', process.env.DB_NAME || 'bloom_store');
    })().catch(err => {
      schemaPromise = null;
      throw err;
    });
  }
  return schemaPromise;
}

pool.query = async (...args) => {
  await ensureSchema();
  return rawQuery(...args);
};

pool.getConnection = async () => {
  await ensureSchema();
  return rawGetConnection();
};

// Quick connectivity & schema initialization on startup
ensureSchema().catch(err => {
  console.error('❌  MySQL connection failed:', err.message);
});

module.exports = pool;
