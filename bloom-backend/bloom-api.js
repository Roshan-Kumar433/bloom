/**
 * bloom-api.js
 * Drop this file into your frontend folder alongside script.js.
 * It replaces localStorage-based auth/cart/wishlist with real API calls.
 *
 * Usage in any HTML page:
 *   <script src="bloom-api.js"></script>
 */

const BloomAPI = (() => {
  const isLocal = window.location.protocol === 'file:'
    || window.location.hostname === 'localhost'
    || window.location.hostname === '127.0.0.1';
  const BASE = isLocal
    ? 'http://localhost:3000/api'
    : 'https://bloom-backend-hazel.vercel.app/api';

  // ── Token helpers ──────────────────────────────────────────────
  function getToken()        { return localStorage.getItem('bloomToken'); }
  function setToken(t)       { localStorage.setItem('bloomToken', t); }
  function clearToken()      { localStorage.removeItem('bloomToken'); localStorage.removeItem('bloomUser'); }

  function authHeaders() {
    const t = getToken();
    return t
      ? { 'Content-Type': 'application/json', 'Authorization': `Bearer ${t}` }
      : { 'Content-Type': 'application/json' };
  }

  async function request(method, path, body) {
    const opts = { method, headers: authHeaders() };
    if (body) opts.body = JSON.stringify(body);
    let res;
    try {
      res = await fetch(`${BASE}${path}`, opts);
    } catch (err) {
      throw new Error(`Unable to connect to the backend server (${BASE}). Please ensure the API server is running and reachable.`);
    }
    const text = await res.text();
    let data = {};
    try { data = text ? JSON.parse(text) : {}; } catch {}
    if (!res.ok) {
      const msg = data.message || (Array.isArray(data.errors) && data.errors[0]?.msg) || `Request failed (${res.status})`;
      throw new Error(msg);
    }
    return data;
  }

  // ── AUTH ───────────────────────────────────────────────────────
  async function register(name, email, password) {
    const data = await request('POST', '/auth/register', { name, email, password });
    setToken(data.token);
    localStorage.setItem('bloomUser', JSON.stringify(data.user));
    return data;
  }

  async function login(email, password) {
    const data = await request('POST', '/auth/login', { email, password });
    setToken(data.token);
    localStorage.setItem('bloomUser', JSON.stringify(data.user));
    return data;
  }

  async function logout() {
    try { await request('POST', '/auth/logout'); } catch {}
    clearToken();
    window.location.href = 'signin.html';
  }

  function currentUser() {
    try { return JSON.parse(localStorage.getItem('bloomUser')); } catch { return null; }
  }

  function isLoggedIn() { return !!getToken() && !!currentUser(); }

  // ── PRODUCTS ───────────────────────────────────────────────────
  async function getProducts(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return request('GET', `/products${qs ? '?' + qs : ''}`);
  }

  async function getProduct(id) {
    return request('GET', `/products/${id}`);
  }

  // ── CART ───────────────────────────────────────────────────────
  async function getCart()                       { return request('GET',    '/cart'); }
  async function addToCart(product_id, qty = 1, size = null) {
    return request('POST', '/cart', { product_id, qty, size });
  }
  async function updateCartItem(cart_item_id, qty) {
    return request('PUT', `/cart/${cart_item_id}`, { qty });
  }
  async function removeCartItem(cart_item_id)    { return request('DELETE', `/cart/${cart_item_id}`); }
  async function clearCart()                     { return request('DELETE', '/cart'); }

  // ── WISHLIST ───────────────────────────────────────────────────
  async function getWishlist()                   { return request('GET',    '/wishlist'); }
  async function addToWishlist(product_id)       { return request('POST',   '/wishlist', { product_id }); }
  async function removeFromWishlist(item_id)     { return request('DELETE', `/wishlist/${item_id}`); }

  // ── ORDERS ────────────────────────────────────────────────────
  async function placeOrder(shipping_address, payment_method = 'razorpay') {
    return request('POST', '/orders', { shipping_address, payment_method });
  }
  async function getOrders()                     { return request('GET', '/orders'); }
  async function getOrder(id)                    { return request('GET', `/orders/${id}`); }
  async function cancelOrder(id)                 { return request('PUT', `/orders/${id}/cancel`); }

  // ── PROFILE ───────────────────────────────────────────────────
  async function getProfile()                    { return request('GET',  '/profile'); }
  async function updateProfile(data)             { return request('PUT',  '/profile', data); }
  async function changePassword(current, next_)  {
    return request('PUT', '/profile/password', { current_password: current, new_password: next_ });
  }
  async function addAddress(addr)                { return request('POST',   '/profile/addresses', addr); }
  async function deleteAddress(id)               { return request('DELETE', `/profile/addresses/${id}`); }

  // ── PAYMENT (Razorpay) ────────────────────────────────────────
  /**
   * Full checkout flow:
   *   1. Place Bloom order (creates DB record)
   *   2. Create Razorpay order
   *   3. Open Razorpay checkout modal
   *   4. Verify payment on success
   *
   * @param {object} shippingAddress
   * @param {function} onSuccess   called with { bloom_order_id, payment_id }
   * @param {function} onFailure   called with error message string
   */
  async function checkout(shippingAddress, onSuccess, onFailure) {
    try {
      // Step 1 — Create Bloom order
      const orderRes = await placeOrder(shippingAddress, 'razorpay');
      const bloom_order_id = orderRes.order.id;

      // Step 2 — Create Razorpay order
      const rzpRes = await request('POST', '/payment/create-order', { bloom_order_id });

      // Step 3 — Open Razorpay modal
      const user = currentUser();
      const options = {
        key:      rzpRes.key_id,
        amount:   rzpRes.amount,
        currency: rzpRes.currency || 'INR',
        name:     'Bloom Store',
        description: `Order #${bloom_order_id}`,
        order_id: rzpRes.razorpay_order_id,
        prefill: {
          name:  user?.name  || '',
          email: user?.email || '',
        },
        theme: { color: '#0ea5e9' },
        handler: async function(response) {
          // Step 4 — Verify
          try {
            await request('POST', '/payment/verify', {
              razorpay_order_id:   response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature:  response.razorpay_signature,
              bloom_order_id,
            });
            onSuccess && onSuccess({ bloom_order_id, payment_id: response.razorpay_payment_id });
          } catch (verifyErr) {
            onFailure && onFailure(verifyErr.message);
          }
        },
      };

      if (!window.Razorpay) {
        throw new Error('Razorpay SDK not loaded. Add <script src="https://checkout.razorpay.com/v1/checkout.js"> to your page.');
      }
      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', (resp) => {
        onFailure && onFailure(resp.error.description || 'Payment failed.');
      });
      rzp.open();

    } catch (err) {
      onFailure && onFailure(err.message);
    }
  }

  // ── PUBLIC API ─────────────────────────────────────────────────
  return {
    // Auth
    register, login, logout, currentUser, isLoggedIn,
    // Products
    getProducts, getProduct,
    // Cart
    getCart, addToCart, updateCartItem, removeCartItem, clearCart,
    // Wishlist
    getWishlist, addToWishlist, removeFromWishlist,
    // Orders
    placeOrder, getOrders, getOrder, cancelOrder,
    // Profile
    getProfile, updateProfile, changePassword, addAddress, deleteAddress,
    // Payment
    checkout,
  };
})();

// Make available globally
window.BloomAPI = BloomAPI;
