// ── PRODUCTS DATA (single source of truth) ──
const products = [
  { id: 1, name: 'AeroRun Pro X',      category: 'Running',    price: 129, oldPrice: 159, rating: 4.8, reviews: 127, tag: 'new',  image: 'images/product1.png', description: 'Lightweight running sneakers designed for speed and comfort. Breathable mesh upper with a durable rubber sole for all-terrain performance.' },
  { id: 2, name: 'UrbanEdge Dark',     category: 'Lifestyle',  price: 109, oldPrice: 139, rating: 4.6, reviews: 98,  tag: 'top',  image: 'images/product2.png', description: 'Street-ready sneakers with a sleek dark colorway. Cushioned insole and premium leather-look finish for everyday style.' },
  { id: 3, name: 'Court Classic Navy', category: 'Basketball', price: 99,  oldPrice: null,rating: 4.9, reviews: 214, tag: 'top',  image: 'images/product3.png', description: 'Classic basketball-inspired silhouette with modern comfort. Ankle support and non-slip outsole built for the court and the street.' },
  { id: 4, name: 'NeonBoost Elite',    category: 'Running',    price: 89,  oldPrice: 119, rating: 4.7, reviews: 76,  tag: 'sale', image: 'images/product4.png', description: 'High-energy boost technology with a bold neon design. Responsive cushioning for long runs and maximum energy return.' },
  { id: 5, name: 'Oxford Elite Black', category: 'Formal',    price: 149, oldPrice: 189, rating: 4.8, reviews: 112, tag: 'new',  image: 'images/product5.png', description: 'Handcrafted full-grain leather Oxford with a sleek silhouette. Goodyear-welted construction ensures durability and all-day comfort for the modern professional.' },
  { id: 6, name: 'Derby Cognac Pro',   category: 'Formal',    price: 129, oldPrice: 159, rating: 4.7, reviews: 88,  tag: 'top',  image: 'images/product6.png', description: 'Premium cognac Derby shoes with brogued detailing. Leather-lined interior and cushioned footbed make these the perfect office-to-evening shoe.' },
  { id: 7, name: 'Monk Strap Classic', category: 'Formal',    price: 139, oldPrice: null, rating: 4.9, reviews: 154, tag: 'top',  image: 'images/product7.png', description: 'Double monk strap loafer in rich mahogany leather. Burnished toe cap, anti-slip rubber sole, and a structured last for refined all-day wearability.' },
  { id: 8, name: 'Chelsea Slate Boot', category: 'Formal',    price: 119, oldPrice: 149, rating: 4.6, reviews: 67,  tag: 'sale', image: 'images/product8.png', description: 'Suede Chelsea boots in elegant slate grey. Elastic side gussets for easy slip-on, stacked leather heel, and memory foam insole for superior comfort.' }
];

// ── CART COUNT (from API if logged in, else 0) ──
let cartCount = 0;
function updateBadge() {
  document.querySelectorAll('.nav-badge').forEach(b => b.textContent = cartCount);
}
// Load cart count from server if logged in
(async function initCartCount() {
  try {
    if (window.BloomAPI && BloomAPI.isLoggedIn()) {
      const data = await BloomAPI.getCart();
      cartCount = data.count || 0;
      updateBadge();
    }
  } catch(e) {}
})();
// ── NAVBAR SCROLL ──
const navbar = document.getElementById('navbar');
if (navbar) {
  window.addEventListener('scroll', () => {
    navbar.classList.toggle('scrolled', window.scrollY > 40);
  });
}

// ── MOBILE MENU ──
const hamburger  = document.getElementById('hamburger');
const mobileMenu = document.getElementById('mobileMenu');
const mobileClose = document.getElementById('mobileClose');
if (hamburger && mobileMenu && mobileClose) {
  hamburger.addEventListener('click', () => mobileMenu.classList.add('open'));
  mobileClose.addEventListener('click', () => mobileMenu.classList.remove('open'));
  document.querySelectorAll('.mobile-link').forEach(link => {
    link.addEventListener('click', () => mobileMenu.classList.remove('open'));
  });
}

// ── DYNAMIC COPYRIGHT YEAR ──
document.querySelectorAll('.copyright-year').forEach(el => {
  el.textContent = new Date().getFullYear();
});

// ── ADD TO CART TOAST ──
function showToast(msg) {
  let toast = document.getElementById('cartToast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'cartToast';
    toast.style.cssText = `
      position:fixed;bottom:28px;right:28px;z-index:9999;
      background:#2d2d2d;color:#fff;padding:14px 24px;
      border-radius:12px;font-size:14px;font-family:'Poppins',sans-serif;
      box-shadow:0 8px 32px rgba(0,0,0,0.2);
      display:flex;align-items:center;gap:10px;
      transform:translateY(80px);opacity:0;
      transition:all 0.4s cubic-bezier(0.4,0,0.2,1);
    `;
    document.body.appendChild(toast);
  }
  toast.innerHTML = `<span style="font-size:20px;">🛍️</span> ${msg}`;
  requestAnimationFrame(() => {
    toast.style.transform = 'translateY(0)';
    toast.style.opacity = '1';
  });
  setTimeout(() => {
    toast.style.transform = 'translateY(80px)';
    toast.style.opacity = '0';
  }, 3000);
}

// ── SCROLL ANIMATIONS ──
const fadeEls = document.querySelectorAll('.fade-up');
const observer = new IntersectionObserver(entries => {
  entries.forEach((entry, i) => {
    if (entry.isIntersecting) {
      setTimeout(() => entry.target.classList.add('visible'), i * 80);
      observer.unobserve(entry.target);
    }
  });
}, { threshold: 0.12 });
fadeEls.forEach(el => observer.observe(el));

// ── INDEX.HTML ONLY ──
const productsGrid = document.getElementById('productsGrid');
if (productsGrid) {

  // ── RENDER PRODUCT CARDS FROM DATA ──
  productsGrid.innerHTML = products.map(p => {
    const tagLabel = p.tag === 'new' ? 'New' : p.tag === 'sale' ? 'Sale' : 'Top';
    const tagClass = p.tag === 'sale' ? 'sale-badge' : '';
    const tagBg    = p.tag === 'top' ? 'style="background:#0f172a;"' : '';
    const oldPrice = p.oldPrice ? `<span class="product-price-old">₹${p.oldPrice}</span>` : '';
    const fullStars = Math.round(p.rating);
    const stars = '★'.repeat(fullStars) + '☆'.repeat(5 - fullStars);
    return `
      <div class="product-card fade-up" data-tag="${p.tag}" data-id="${p.id}">
        <a href="product.html?id=${p.id}" class="product-card-img-link">
          <div class="product-img-wrap">
            <img src="${p.image}" alt="${p.name}" loading="lazy" />
            <span class="product-badge ${tagClass}" ${tagBg}>${tagLabel}</span>
          </div>
        </a>
        <a href="product.html?id=${p.id}" class="product-card-info-link">
          <div class="product-info">
            <p class="product-category">${p.category}</p>
            <h3 class="product-name">${p.name}</h3>
            <div class="product-rating">
              <span class="stars">${stars}</span>
              <span class="rating-count">(${p.reviews})</span>
            </div>
            <div class="product-footer">
              <div><span class="product-price">₹${p.price}</span>${oldPrice}</div>
              <button class="add-to-cart" title="Add to cart" data-id="${p.id}"><i class="fa fa-plus"></i></button>
            </div>
          </div>
        </a>
      </div>
    `;
  }).join('');

  // Observe newly rendered fade-up cards
  productsGrid.querySelectorAll('.fade-up').forEach(el => observer.observe(el));

  // ── PRODUCT TABS ──
  const tabBtns = document.querySelectorAll('.tab-btn');
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      tabBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const tab = btn.dataset.tab;
      document.querySelectorAll('.product-card').forEach(card => {
        const match = tab === 'all' || card.dataset.tag === tab;
        card.style.display = match ? 'block' : 'none';
        if (match) card.style.animation = 'fadeIn 0.4s ease forwards';
      });
    });
  });

  // ── ADD TO CART (index.html) ──
  productsGrid.addEventListener('click', async e => {
    const btn = e.target.closest('.add-to-cart');
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    const id = parseInt(btn.dataset.id);
    const card = btn.closest('.product-card');
    const productName = card.querySelector('.product-name').textContent;
    if (!window.BloomAPI || !BloomAPI.isLoggedIn()) {
      window.location.href = 'signin.html?redirect=index.html';
      return;
    }
    try {
      await BloomAPI.addToCart(id, 1);
      cartCount++;
      updateBadge();
      showToast(`${productName} added to cart!`);
      btn.style.background = '#22c55e';
      btn.innerHTML = '<i class="fa fa-check"></i>';
      setTimeout(() => {
        btn.style.background = '';
        btn.innerHTML = '<i class="fa fa-plus"></i>';
      }, 1500);
    } catch(err) {
      showToast('Failed to add to cart. Please try again.');
    }
  });


  // ── COUNTDOWN TIMER ──
  const end = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
  setInterval(() => {
    const diff = end - new Date();
    if (diff <= 0) return;
    const d = Math.floor(diff / 86400000);
    const h = Math.floor((diff % 86400000) / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    const dEl = document.getElementById('days');
    const hEl = document.getElementById('hours');
    const mEl = document.getElementById('mins');
    const sEl = document.getElementById('secs');
    if (dEl) dEl.textContent = String(d).padStart(2, '0');
    if (hEl) hEl.textContent = String(h).padStart(2, '0');
    if (mEl) mEl.textContent = String(m).padStart(2, '0');
    if (sEl) sEl.textContent = String(s).padStart(2, '0');
  }, 1000);

  // ── NEWSLETTER FORM ──
  const newsletterForm = document.getElementById('newsletterForm');
  if (newsletterForm) {
    newsletterForm.addEventListener('submit', e => {
      e.preventDefault();
      const email = document.getElementById('emailInput').value;
      showToast(`🎉 Subscribed! Welcome to Bloom, ${email.split('@')[0]}!`);
      e.target.reset();
    });
  }

  // ── SMOOTH ACTIVE NAV ──
  const sections = document.querySelectorAll('section[id], div[id]');
  const navLinks = document.querySelectorAll('.nav-links a');
  window.addEventListener('scroll', () => {
    let current = '';
    sections.forEach(sec => {
      if (window.scrollY >= sec.offsetTop - 100) current = sec.id;
    });
    navLinks.forEach(a => {
      a.style.color = a.getAttribute('href') === `#${current}` ? 'var(--primary)' : '';
    });
  });
}

// ── PRODUCT DETAIL PAGE ──
const productDetailSection = document.getElementById('productDetailSection');
const relatedSection       = document.getElementById('relatedSection');

if (productDetailSection && relatedSection) {
  const params  = new URLSearchParams(window.location.search);
  const id      = parseInt(params.get('id')) || 1;
  const product = products.find(p => p.id === id) || products[0];
  const related = products.filter(p => p.id !== product.id && p.category === product.category)
    .concat(products.filter(p => p.id !== product.id && p.category !== product.category))
    .slice(0, 3);

  document.title = `${product.name} – Bloom`;

  const full  = Math.round(product.rating);
  const stars = '★'.repeat(full) + '☆'.repeat(5 - full);

  const tagLabel = product.tag === 'new' ? 'New' : product.tag === 'sale' ? 'Sale' : 'Top';
  const tagClass = product.tag === 'sale' ? 'sale-badge' : '';
  const tagBg    = product.tag === 'top' ? 'style="background:#0f172a;"' : '';

  const oldPriceHtml = product.oldPrice
    ? `<span class="product-price-old" style="font-size:18px;">₹${product.oldPrice}</span>`
    : '';
  const discountHtml = product.oldPrice
    ? `<span class="product-detail-discount">-${Math.round((1 - product.price / product.oldPrice) * 100)}%</span>`
    : '';

  productDetailSection.innerHTML = `
    <div class="container">
      <a href="index.html#products" class="back-link">
        <i class="fas fa-arrow-left"></i> Back to Shop
      </a>
      <div class="product-detail-grid">
        <div class="product-detail-image-col">
          <div class="product-detail-image-wrap">
            <img src="${product.image}" alt="${product.name}" />
            <span class="product-badge ${tagClass}" ${tagBg}>${tagLabel}</span>
          </div>
        </div>
        <div class="product-detail-info-col">
          <p class="product-category" style="font-size:13px;margin-bottom:8px;">${product.category}</p>
          <h1 class="product-detail-name">${product.name}</h1>
          <div class="product-rating" style="margin-bottom:20px;">
            <span class="stars" style="font-size:20px;">${stars}</span>
            <span style="font-size:14px;color:var(--text-light);font-weight:500;">
              ${product.rating} &nbsp;·&nbsp; ${product.reviews} reviews
            </span>
          </div>
          <div class="product-detail-price">
            <span class="product-price" style="font-size:34px;">₹${product.price}</span>
            ${oldPriceHtml}
            ${discountHtml}
          </div>
          <p class="product-detail-desc">${product.description}</p>
          <div class="product-detail-qty">
            <span style="font-size:14px;font-weight:600;color:var(--secondary);">Quantity</span>
            <div class="quantity-selector">
              <button class="qty-btn" id="qtyMinus"><i class="fas fa-minus"></i></button>
              <input type="number" class="qty-input" id="qtyInput" value="1" min="1" max="99" />
              <button class="qty-btn" id="qtyPlus"><i class="fas fa-plus"></i></button>
            </div>
          </div>
          <div class="product-detail-actions">
            <button class="btn btn-primary" id="addToCartBtn" style="flex:1;">
              <i class="fas fa-shopping-bag"></i> Add to Cart
            </button>
            <button class="btn btn-outline" id="buyNowBtn" style="flex:1;">
              Buy Now
            </button>
          </div>
          <div class="product-detail-secondary-actions">
            <button class="btn-text-icon" id="addToWishlistBtn">
              <i class="far fa-heart"></i> Add to Wishlist
            </button>
            <button class="btn-text-icon" id="shareBtn">
              <i class="fas fa-share-alt"></i> Share
            </button>
          </div>
          <div class="trust-badges">
            <div class="trust-badge"><i class="fas fa-shipping-fast"></i><span>Free Shipping</span></div>
            <div class="trust-badge"><i class="fas fa-shield-alt"></i><span>1 Year Warranty</span></div>
            <div class="trust-badge"><i class="fas fa-undo-alt"></i><span>Easy Returns</span></div>
          </div>
        </div>
      </div>
    </div>
  `;

  // ── RELATED PRODUCTS ──
  const relatedCards = related.map(p => {
    const pLabel = p.tag === 'new' ? 'New' : p.tag === 'sale' ? 'Sale' : 'Top';
    const pClass = p.tag === 'sale' ? 'sale-badge' : '';
    const pBg    = p.tag === 'top' ? 'style="background:#0f172a;"' : '';
    const pOld   = p.oldPrice ? `<span class="product-price-old">₹${p.oldPrice}</span>` : '';
    const pFull  = Math.round(p.rating);
    const pStars = '★'.repeat(pFull) + '☆'.repeat(5 - pFull);
    return `
      <a href="product.html?id=${p.id}" class="product-card-link">
        <div class="product-card fade-up">
          <div class="product-img-wrap">
            <img src="${p.image}" alt="${p.name}" loading="lazy" />
            <span class="product-badge ${pClass}" ${pBg}>${pLabel}</span>
          </div>
          <div class="product-info">
            <p class="product-category">${p.category}</p>
            <h3 class="product-name">${p.name}</h3>
            <div class="product-rating">
              <span class="stars">${pStars}</span>
              <span class="rating-count">(${p.reviews})</span>
            </div>
            <div class="product-footer">
              <div><span class="product-price">₹${p.price}</span>${pOld}</div>
            </div>
          </div>
        </div>
      </a>
    `;
  }).join('');

  relatedSection.innerHTML = `
    <div class="container">
      <div class="text-center fade-up" style="margin-bottom:48px;">
        <span class="section-tag">You Might Also Like</span>
        <h2 class="section-title">Related Products</h2>
      </div>
      <div class="products-grid" style="grid-template-columns:repeat(3,1fr);">
        ${relatedCards}
      </div>
    </div>
  `;

  relatedSection.querySelectorAll('.fade-up').forEach(el => observer.observe(el));

  // ── QUANTITY SELECTOR ──
  const qtyInput = document.getElementById('qtyInput');
  document.getElementById('qtyMinus').addEventListener('click', () => {
    if (parseInt(qtyInput.value) > 1) qtyInput.value = parseInt(qtyInput.value) - 1;
  });
  document.getElementById('qtyPlus').addEventListener('click', () => {
    qtyInput.value = parseInt(qtyInput.value) + 1;
  });

  // ── ADD TO CART (product page) ──
  document.getElementById('addToCartBtn').addEventListener('click', async () => {
    const qty = parseInt(qtyInput.value);
    if (!window.BloomAPI || !BloomAPI.isLoggedIn()) {
      const currentPage = (window.location.pathname.split('/').pop() || 'product.html') + window.location.search;
      window.location.href = 'signin.html?redirect=' + encodeURIComponent(currentPage);
      return;
    }
    try {
      await BloomAPI.addToCart(product.id, qty);
      cartCount += qty;
      updateBadge();
      showToast(`${product.name} \xd7${qty} added to cart!`);
      const btn = document.getElementById('addToCartBtn');
      btn.style.background = '#22c55e';
      btn.innerHTML = '<i class="fas fa-check"></i> Added!';
      setTimeout(() => {
        btn.style.background = '';
        btn.innerHTML = '<i class="fas fa-shopping-bag"></i> Add to Cart';
      }, 1500);
    } catch(err) {
      showToast('Failed to add to cart. Please try again.');
    }
  });

  // ── BUY NOW (product page) ──
  document.getElementById('buyNowBtn').addEventListener('click', () => {
    const qty = parseInt(qtyInput.value);
    const btn = document.getElementById('buyNowBtn');
    btn.style.background = '#22c55e';
    btn.style.color = '#fff';
    btn.style.borderColor = '#22c55e';
    btn.innerHTML = '<i class="fas fa-bolt"></i> Going to Cart...';
    setTimeout(() => {
      window.location.href = `cart.html?buyNow=${product.id}&qty=${qty}`;
    }, 600);
  });

  // ── WISHLIST (product page) ──
  const wishlistBtn = document.getElementById('addToWishlistBtn');
  let wishlistItemId = null;

  // Check if already in wishlist
  (async function initWishlistBtn() {
    if (!window.BloomAPI || !BloomAPI.isLoggedIn()) return;
    try {
      const data = await BloomAPI.getWishlist();
      const found = data.items.find(i => i.product_id === product.id);
      if (found) {
        wishlistItemId = found.id;
        wishlistBtn.style.color = '#e8607a';
        wishlistBtn.innerHTML = '<i class="fas fa-heart"></i> Wishlisted';
      }
    } catch(e) {}
  })();

  wishlistBtn.addEventListener('click', async () => {
    if (!window.BloomAPI || !BloomAPI.isLoggedIn()) {
      const currentPage = (window.location.pathname.split('/').pop() || 'product.html') + window.location.search;
      window.location.href = 'signin.html?redirect=' + encodeURIComponent(currentPage);
      return;
    }
    try {
      if (wishlistItemId) {
        await BloomAPI.removeFromWishlist(wishlistItemId);
        wishlistItemId = null;
        wishlistBtn.style.color = '';
        wishlistBtn.innerHTML = '<i class="far fa-heart"></i> Add to Wishlist';
        showToast(`${product.name} removed from wishlist`);
      } else {
        const data = await BloomAPI.addToWishlist(product.id);
        const wlData = await BloomAPI.getWishlist();
        const found = wlData.items.find(i => i.product_id === product.id);
        if (found) wishlistItemId = found.id;
        wishlistBtn.style.color = '#e8607a';
        wishlistBtn.innerHTML = '<i class="fas fa-heart"></i> Wishlisted';
        showToast(`${product.name} added to wishlist! \u2764\uFE0F`);
      }
    } catch(err) {
      showToast('Failed to update wishlist. Please try again.');
    }
  });

  // ── SHARE (product page) ──
  document.getElementById('shareBtn').addEventListener('click', () => {
    if (navigator.share) {
      navigator.share({ title: product.name, url: window.location.href });
    } else {
      navigator.clipboard.writeText(window.location.href).then(() => {
        showToast('Link copied to clipboard! \uD83D\uDD17');
      });
    }
  });
}
