-- ============================================================
--  Bloom Store – Additional Tables Migration
--  Run against: bloom_store
-- ============================================================

USE bloom_store;

-- ─────────────────────────────────────────────────
-- 1. coupon_usage  (Security: prevent coupon re-use)
-- ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS coupon_usage (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  coupon_id   INT UNSIGNED NOT NULL,
  user_id     INT UNSIGNED NOT NULL,
  order_id    INT UNSIGNED NOT NULL,
  used_at     DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY unique_coupon_user (coupon_id, user_id),
  FOREIGN KEY (coupon_id) REFERENCES coupons(id)   ON DELETE CASCADE,
  FOREIGN KEY (user_id)   REFERENCES users(id)     ON DELETE CASCADE,
  FOREIGN KEY (order_id)  REFERENCES orders(id)    ON DELETE CASCADE
);

-- ─────────────────────────────────────────────────
-- 2. product_inventory  (Stock management)
-- ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS product_inventory (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  product_id    INT UNSIGNED NOT NULL,
  size_id       INT UNSIGNED DEFAULT NULL,
  stock_qty     INT NOT NULL DEFAULT 0,
  reserved_qty  INT NOT NULL DEFAULT 0,
  sku           VARCHAR(100) UNIQUE,
  created_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_product  (product_id),
  INDEX idx_sku      (sku),
  FOREIGN KEY (product_id) REFERENCES products(id)      ON DELETE CASCADE,
  FOREIGN KEY (size_id)    REFERENCES product_sizes(id) ON DELETE SET NULL
);

-- ─────────────────────────────────────────────────
-- 3. order_status_history  (Order tracking timeline)
-- ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS order_status_history (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id    INT UNSIGNED NOT NULL,
  status      ENUM(
                'pending','confirmed','processing',
                'shipped','out_for_delivery',
                'delivered','cancelled','returned'
              ) NOT NULL,
  note        VARCHAR(255) DEFAULT NULL,
  changed_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_order (order_id),
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);

-- ─────────────────────────────────────────────────
-- 4. shipping_tracking  (Courier & tracking details)
-- ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS shipping_tracking (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id        INT UNSIGNED NOT NULL UNIQUE,
  carrier         VARCHAR(100) DEFAULT NULL,
  tracking_number VARCHAR(100) DEFAULT NULL,
  tracking_url    VARCHAR(500) DEFAULT NULL,
  estimated_date  DATE DEFAULT NULL,
  shipped_at      DATETIME DEFAULT NULL,
  delivered_at    DATETIME DEFAULT NULL,
  created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);

-- ─────────────────────────────────────────────────
-- 5. return_requests  (Easy Returns feature)
-- ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS return_requests (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id       INT UNSIGNED NOT NULL,
  user_id        INT UNSIGNED NOT NULL,
  product_id     INT UNSIGNED NOT NULL,
  reason         ENUM(
                   'wrong_item','damaged','not_as_described',
                   'changed_mind','other'
                 ) NOT NULL,
  description    TEXT DEFAULT NULL,
  status         ENUM('pending','approved','rejected','picked_up','refunded')
                   DEFAULT 'pending',
  refund_amount  DECIMAL(10,2) DEFAULT NULL,
  created_at     DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_order  (order_id),
  INDEX idx_user   (user_id),
  FOREIGN KEY (order_id)   REFERENCES orders(id)    ON DELETE CASCADE,
  FOREIGN KEY (user_id)    REFERENCES users(id)     ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id)  ON DELETE CASCADE
);

-- ─────────────────────────────────────────────────
-- 6. product_images  (Multiple images per product)
-- ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS product_images (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  product_id  INT UNSIGNED NOT NULL,
  image_url   VARCHAR(500) NOT NULL,
  alt_text    VARCHAR(255) DEFAULT NULL,
  is_primary  BOOLEAN DEFAULT FALSE,
  sort_order  TINYINT DEFAULT 0,
  created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_product   (product_id),
  INDEX idx_primary   (product_id, is_primary),
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

-- ─────────────────────────────────────────────────
-- 7. notifications  (Profile notification centre)
-- ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS notifications (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id     INT UNSIGNED NOT NULL,
  type        ENUM('order','flash_sale','coupon','restock','general') NOT NULL,
  title       VARCHAR(200) NOT NULL,
  message     TEXT NOT NULL,
  is_read     BOOLEAN DEFAULT FALSE,
  action_url  VARCHAR(500) DEFAULT NULL,
  created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_user_read (user_id, is_read),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ─────────────────────────────────────────────────
-- 8. loyalty_points  (Rewards balance & tier)
-- ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS loyalty_points (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id      INT UNSIGNED NOT NULL UNIQUE,
  total_points INT NOT NULL DEFAULT 0,
  tier         ENUM('bronze','silver','gold','platinum') DEFAULT 'bronze',
  updated_at   DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ─────────────────────────────────────────────────
-- 9. loyalty_transactions  (Points earn/redeem log)
-- ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS loyalty_transactions (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id       INT UNSIGNED NOT NULL,
  points        INT NOT NULL,
  reason        ENUM('purchase','referral','review','redeemed','bonus','expired') NOT NULL,
  reference_id  INT DEFAULT NULL,
  created_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_user (user_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ─────────────────────────────────────────────────
-- 10. referrals  (Referral code system)
-- ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS referrals (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  referrer_id     INT UNSIGNED NOT NULL,
  referred_id     INT UNSIGNED DEFAULT NULL,
  referral_code   VARCHAR(20) NOT NULL UNIQUE,
  status          ENUM('pending','completed','rewarded') DEFAULT 'pending',
  created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
  completed_at    DATETIME DEFAULT NULL,
  INDEX idx_referrer (referrer_id),
  INDEX idx_code     (referral_code),
  FOREIGN KEY (referrer_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (referred_id) REFERENCES users(id) ON DELETE SET NULL
);

-- ─────────────────────────────────────────────────
-- 11. recently_viewed  (Profile recently viewed)
-- ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS recently_viewed (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id     INT UNSIGNED NOT NULL,
  product_id  INT UNSIGNED NOT NULL,
  viewed_at   DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY unique_user_product (user_id, product_id),
  INDEX idx_user_viewed (user_id, viewed_at),
  FOREIGN KEY (user_id)    REFERENCES users(id)    ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

-- ─────────────────────────────────────────────────
-- 12. user_preferences  (Profile settings toggles)
-- ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS user_preferences (
  user_id                INT UNSIGNED NOT NULL PRIMARY KEY,
  dark_mode              BOOLEAN DEFAULT FALSE,
  push_notifications     BOOLEAN DEFAULT TRUE,
  email_notifications    BOOLEAN DEFAULT TRUE,
  two_factor_enabled     BOOLEAN DEFAULT FALSE,
  profile_visibility     ENUM('public','private') DEFAULT 'private',
  preferred_language     VARCHAR(10) DEFAULT 'en',
  updated_at             DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ─────────────────────────────────────────────────
-- Verification: list all tables
-- ─────────────────────────────────────────────────
SHOW TABLES;
