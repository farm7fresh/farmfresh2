const C = [
  ['fresh-cut', 'Fresh Cut Flowers', 'Cut this morning, in your hands by noon.'],
  ['seasonal', 'Seasonal Flowers', 'Whatever the season is giving us right now.'],
  ['imported', 'Imported Flowers', 'Air-freighted from growers we know by name.'],
  ['decorative', 'Decorative Flowers', 'Greenery and filler with real structure.'],
  ['floral-supplies', 'Floral Supplies', 'Ribbon, tools and the mechanics of the trade.'],
  ['food-decoration', 'Food Decoration', 'Edible petals, grown for the plate.'],
  ['wedding-event', 'Wedding & Event', 'Installed on site by our own team.'],
  ['arrangements', 'Custom Arrangements', 'Composed in the atelier, to order.']
];

var P = Array.isArray(window.P) ? window.P : [];
var IMG = Object.assign({}, window.CUSTOM_IMG || {});
let catalogLoaded = false;

const $ = id => document.getElementById(id);
const inr = n => '₹' + Number(n || 0).toLocaleString('en-IN');
const item = id => P.find(p => p.id === id);
const min = p => p.min || 1;
const live = () => P.filter(p => !p.bb || new Date(p.bb + 'T23:59:59') >= new Date());
const price = (p, q) => ((p.tiers || []).find(t => q >= t[0]) || [0, p.p])[1];
const wa = t => window.open('https://wa.me/917678603509?text=' + encodeURIComponent(t), '_blank');

let shopSearch = '';
let shopSort = 'featured';

function showToast(msg) {
  const el = $('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

let cart = {};
try { cart = JSON.parse(localStorage.getItem('ff2')) || {}; } catch (e) {}

function setQty(id, q) {
  const p = item(id);
  if (!p) return;
  q = Math.floor(+q) || 0;
  if (q > 0) cart[id] = Math.min(p.s, Math.max(min(p), q));
  else delete cart[id];
  save();
}

function quickAdd(e, id) {
  e.preventDefault();
  e.stopPropagation();
  const p = item(id);
  if (!p || p.s <= 0) return showToast('Abhi out of stock hai');
  const next = (cart[id] || 0) + min(p);
  setQty(id, next);
  showToast(`${p.n} cart mein add ho gaya`);
}

function save() {
  try { localStorage.setItem('ff2', JSON.stringify(cart)); } catch (e) {}
  const cnt = $('count');
  if (cnt) cnt.textContent = Object.keys(cart).length;
}

const lines = () => Object.entries(cart).map(([id, q]) => {
  const p = live().find(x => x.id === id);
  return p && { p, q, r: price(p, q), t: price(p, q) * q };
}).filter(Boolean);

function totals() {
  const sub = lines().reduce((a, l) => a + l.t, 0);
  const del = sub > 1500 ? 0 : 149;
  return { sub, del, total: sub + del };
}

function imgSrc(key) {
  return IMG[key] || '';
}

const photo = (name, alt, cls = 'ph') => {
  const src = imgSrc(name);
  if (!src) {
    return `<div class="${cls}"><div class="ph-placeholder"><span>Farm Fresh</span><small>${alt || name}</small></div></div>`;
  }
  return `<div class="${cls}"><img src="${src}" alt="${alt || ''}" loading="lazy" onerror="this.style.display='none';this.parentElement.innerHTML='<div class=ph-placeholder><span>Farm Fresh</span><small>${alt || name}</small></div>'"></div>`;
};

const card = p => {
  const src = imgSrc(p.id);
  const out = p.s <= 0;
  return `<article class="p-card">
    <a href="#product/${p.id}" class="ph">
      ${src ? `<img src="${src}" alt="${p.n}" loading="lazy" onerror="this.remove()">` : `<div class="ph-placeholder"><span>Farm Fresh</span><small>${p.n}</small></div>`}
      <span class="grade-tag">Grade ${p.g || 'A'}</span>
      <span class="stock-tag ${out ? 'out' : ''}">${out ? 'Out of stock' : p.s + ' left'}</span>
    </a>
    <div class="p-body">
      <a href="#product/${p.id}">
        <p class="caps muted" style="margin:0">${p.v || 'Fresh'}</p>
        <h3>${p.n}</h3>
      </a>
      <div class="p-foot">
        <span class="p-price">${inr(p.p)} <small>/ ${p.u}</small></span>
        <button class="btn sm" ${out ? 'disabled' : ''} onclick="quickAdd(event,'${p.id}')">${out ? 'Sold Out' : '+ Add'}</button>
      </div>
    </div>
  </article>`;
};

const grid = list => list.length
  ? `<div class="four">${list.map(card).join('')}</div>`
  : '<div class="box soft"><p style="margin:0">Is category mein abhi koi product nahi mila. WhatsApp par poochein ya filter badlein.</p></div>';

const head = (t, s) => `<section class="soft" style="padding:46px 4%"><h1>${t}</h1><p class="muted" style="max-width:620px;margin:0">${s}</p></section>`;

const summary = button => {
  const t = totals();
  const pct = Math.min(100, Math.round((t.sub / 1500) * 100));
  const rem = Math.max(0, 1500 - t.sub);
  return `<div class="box soft">
    <h3>Order Summary</h3>
    <div style="margin-bottom:14px">
      <small class="muted">${rem > 0 ? `Free delivery ke liye ${inr(rem)} aur add karein` : 'Free delivery unlocked!'}</small>
      <div class="prog-wrap"><div class="prog-fill" style="width:${pct}%"></div></div>
    </div>
    ${lines().map(l => `<div class="row"><span>${l.p.n} × ${l.q}</span><span>${inr(l.t)}</span></div>`).join('')}
    <div class="row"><span>Delivery</span><span>${t.del ? inr(t.del) : 'Free'}</span></div>
    <div class="row serif" style="font-size:1.85rem;border-bottom:none"><span>Total</span><span>${inr(t.total)}</span></div>
    ${button}
  </div>`;
};

const field = (id, label, type = 'text', extra = '') => `<label>${label}<input id="${id}" type="${type}" required ${extra}></label>`;

const farm = () => `<section class="two">
  ${photo('farm', 'Roses in our polyhouse', 'farm-frame')}
  <div>
    <p class="caps muted">Hadapsar Polyhouses · Pune</p>
    <h2>We don’t buy from<br><em>the auction.</em></h2>
    <p>Our flowers are grown in our own polyhouses, cut before sunrise, graded by hand and moved straight into the cold room.</p>
    <p class="muted">3 polyhouses in Hadapsar. 1.4 acres under cultivation.</p>
    <a class="btn ghost" href="#about">Read our farm story</a>
  </div>
</section>`;

async function refreshCatalog(force = false) {
  try {
    const r = await fetch('/api/catalog?t=' + Date.now(), { cache: 'no-store' });
    if (r.ok) {
      const data = await r.json();
      if (Array.isArray(data.products)) P = data.products;
      if (data.images) IMG = data.images;
      catalogLoaded = true;
      return;
    }
  } catch (e) {}
  // Fallback if opened statically
  const s = document.createElement('script');
  s.src = 'products.js?t=' + Date.now();
  await new Promise(r => { s.onload = r; s.onerror = r; document.head.appendChild(s); });
}


function updateShopGrid(k) {
  const el = $('shop-grid');
  if (!el) return render();
  let list = live().filter(p => !k || p.c === k);
  if (shopSearch.trim()) {
    const q = shopSearch.trim().toLowerCase();
    list = list.filter(p => (p.n || '').toLowerCase().includes(q) || (p.v || '').toLowerCase().includes(q) || (p.id || '').toLowerCase().includes(q));
  }
  if (shopSort === 'low') list = [...list].sort((a, b) => a.p - b.p);
  else if (shopSort === 'high') list = [...list].sort((a, b) => b.p - a.p);
  el.innerHTML = grid(list);
}

const pages = {
  home: () => {
    const allLive = live();
    const featured = allLive.slice(0, 8);
    const composed = allLive.filter(p => p.u !== 'piece').slice(0, 4);
    return `
    <section class="hero-sec two">
      <div>
        <p class="caps muted">Grown in our own polyhouses · Pune</p>
        <h1>Grown at first light.<br><em>Delivered</em> by noon.</h1>
        <p style="font-size:1.1rem;max-width:520px;color:#3d403b">We cultivate, cut, grade and dispatch our own flowers. Priced per piece, tracked by harvest date.</p>
        <div style="margin-top:24px">
          <a class="btn" href="#shop">Shop available today</a>
          <a class="btn ghost" href="#wholesale">Wholesale rates</a>
        </div>
        <div class="hero-stats">
          <div><b class="serif">2,000+</b><span>stems each morning</span></div>
          <div><b class="serif">${allLive.length}</b><span>active varieties</span></div>
          <div><b class="serif">4 hrs</b><span>farm to dispatch</span></div>
        </div>
      </div>
      ${photo('hero', 'Fresh blooms', 'hero-frame')}
    </section>

    <section class="soft">
      <div style="display:flex;justify-content:space-between;align-items:end;flex-wrap:wrap;gap:12px;margin-bottom:24px">
        <div><p class="caps muted" style="margin:0">Harvest Catalogue</p><h2 style="margin:4px 0 0">Shop by category</h2></div>
        <a class="btn ghost sm" href="#shop">View all (${allLive.length}) →</a>
      </div>
      <div class="boxes">${C.map(([k, n, d], i) => `<a class="box" href="#shop/${k}"><span class="caps" style="color:var(--gold)">0${i + 1}</span><h3 style="margin-top:8px">${n}</h3><span class="muted">${d}</span></a>`).join('')}</div>
    </section>

    <section>
      <div style="display:flex;justify-content:space-between;align-items:end;flex-wrap:wrap;gap:12px;margin-bottom:24px">
        <div><p class="caps muted" style="margin:0">Freshly Graded</p><h2 style="margin:4px 0 0">Available today</h2></div>
        <a class="btn ghost sm" href="#shop">Browse full shop →</a>
      </div>
      ${grid(featured)}
    </section>

    <section class="dark two">
      <div>
        <p class="caps" style="color:var(--gold)">Upcoming Harvests</p>
        <h2>The next stems<br><em>still on the plant.</em></h2>
        <p style="color:#cfd3cc">Pre-book upcoming polyhouse batches directly for events and standing floral orders.</p>
      </div>
      <div>${[['Red Rose', 'Fresh Daily'], ['White Rose', 'Fresh Daily'], ['Edible Pansy', 'Limited Batch'], ['Blush Tulip', 'Cold-room Reserve']].map(([n, d]) => `<div class="row" style="border-color:rgba(255,255,255,0.16)"><h3 style="margin:0">${n}</h3><span class="caps" style="color:var(--gold)">${d}</span></div>`).join('')}</div>
    </section>

    ${farm()}

    ${composed.length ? `<section class="soft"><h2>Composed &amp; supplied</h2>${grid(composed)}</section>` : ''}

    <section>
      <div class="box soft two" style="padding:40px">
        <div>
          <p class="caps muted">B2B &amp; Florist Accounts</p>
          <h2>Wholesale, without <em>the auction floor.</em></h2>
          <p class="muted">Tiered farm-gate pricing for hotels, wedding planners, and florists across Pune &amp; Mumbai.</p>
        </div>
        <div style="text-align:right">
          <a class="btn" href="#wholesale">Open a trade account</a>
        </div>
      </div>
    </section>`;
  },

  shop: k => {
    const c = C.find(x => x[0] === k);
    let list = live().filter(p => !k || p.c === k);
    if (shopSearch.trim()) {
      const q = shopSearch.trim().toLowerCase();
      list = list.filter(p => (p.n || '').toLowerCase().includes(q) || (p.v || '').toLowerCase().includes(q) || (p.id || '').toLowerCase().includes(q));
    }
    if (shopSort === 'low') list = [...list].sort((a, b) => a.p - b.p);
    else if (shopSort === 'high') list = [...list].sort((a, b) => b.p - a.p);

    return head(c ? c[1] : 'All flowers', c ? c[2] : 'Cut, graded and ready for same-day dispatch.') +
      `<section>
        <div class="pills">
          <a class="pill ${!k ? 'active' : ''}" href="#shop">All (${live().length})</a>
          ${C.map(([ck, cn]) => `<a class="pill ${k === ck ? 'active' : ''}" href="#shop/${ck}">${cn}</a>`).join('')}
        </div>
        <div class="toolbar">
          <input type="search" placeholder="Search flowers, variety or SKU..." value="${shopSearch.replace(/"/g, '&quot;')}" oninput="shopSearch=this.value;updateShopGrid('${k||''}')">
          <select onchange="shopSort=this.value;render()">
            <option value="featured" ${shopSort === 'featured' ? 'selected' : ''}>Sort: Featured / Newest</option>
            <option value="low" ${shopSort === 'low' ? 'selected' : ''}>Price: Low to High</option>
            <option value="high" ${shopSort === 'high' ? 'selected' : ''}>Price: High to Low</option>
          </select>
        </div>
        <div id="shop-grid">${grid(list)}</div>
      </section>`;
  },

  product: id => {
    const p = live().find(x => x.id === id);
    if (!p) return head('Not available', 'This batch is no longer on sale.') + '<section><a class="btn" href="#shop">Back to Shop</a></section>';
    const m = min(p);
    const cat = C.find(x => x[0] === p.c);
    return `<section class="two top">
      <div style="border-radius:12px;overflow:hidden;border:1px solid var(--line)">${photo(p.id, p.n)}</div>
      <div>
        <p class="caps muted"><a href="#shop">Shop</a> / ${cat ? `<a href="#shop/${cat[0]}">${cat[1]}</a>` : p.c} · SKU ${p.id}</p>
        <h1>${p.n}</h1>
        <p style="font-size:1.05rem;color:#3d403b">${p.d || 'Farm-grown, hand-graded batch ready for dispatch.'}</p>
        <div class="row">
          <span class="serif" style="font-size:2.2rem;color:var(--g)">${inr(p.p)} <small style="font-size:1rem;color:var(--muted)">per ${p.u}</small></span>
          <span class="badge ${p.s > 0 ? 'paid' : 'cancelled'}">${p.s > 0 ? p.s.toLocaleString('en-IN') + ' available' : 'Out of stock'}</span>
        </div>
        <p class="caps muted" style="margin-top:20px">Quantity (minimum ${m} ${p.u})</p>
        <div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin-bottom:16px">
          <div class="qty-box">
            <button type="button" onclick="const q=$('qty');q.value=Math.max(${m},(+q.value||${m})-1)">−</button>
            <input type="number" id="qty" value="${m}" min="${m}" max="${p.s}">
            <button type="button" onclick="const q=$('qty');q.value=Math.min(${p.s},(+q.value||${m})+1)">+</button>
          </div>
          <div>${(p.u === 'piece' ? [50, 100, 250, 500] : [1, 2, 5]).filter(n => n >= m && n <= p.s).map(n => `<button class="btn ghost sm" onclick="$('qty').value=${n}">${n}</button>`).join('')}</div>
        </div>
        ${p.tiers && p.tiers.length ? `<div class="box soft" style="margin-bottom:20px;padding:16px"><p class="caps muted" style="margin:0 0 6px">Bulk Tier Pricing</p>${[...p.tiers].reverse().map(t => `<b>${inr(t[1])}</b>/${p.u} from ${t[0]}+`).join(' · ')}</div>` : ''}
        <div>
          <button class="btn" ${p.s <= 0 ? 'disabled' : ''} onclick="setQty('${p.id}',(cart['${p.id}']||0)+Math.max(${m},+$('qty').value));showToast('${p.n} cart mein add ho gaya');this.textContent='Added to cart ✓'">Add to cart</button>
          <a class="btn ghost" href="#cart">Go to cart</a>
        </div>
      </div>
    </section>`;
  },

  cart: () => head('Your cart', 'Quantities are checked against live stock when you order.') +
    (lines().length ? `<section class="two top">
      <div>${lines().map(l => `<div class="row" style="align-items:center">
        <div style="display:flex;gap:14px;align-items:center">
          ${imgSrc(l.p.id) ? `<img src="${imgSrc(l.p.id)}" alt="${l.p.n}" style="width:64px;height:80px;object-fit:cover;border-radius:6px">` : ''}
          <div>
            <h3 style="margin:0"><a href="#product/${l.p.id}">${l.p.n}</a></h3>
            <small class="muted">${inr(l.r)} per ${l.p.u}</small>
            <div style="display:flex;gap:8px;align-items:center;margin-top:8px">
              <div class="qty-box">
                <button type="button" onclick="setQty('${l.p.id}',${l.q}-1);render()">−</button>
                <input type="number" aria-label="Quantity" value="${l.q}" min="${min(l.p)}" onchange="setQty('${l.p.id}',this.value);render()">
                <button type="button" onclick="setQty('${l.p.id}',${l.q}+1);render()">+</button>
              </div>
              <button class="btn ghost sm" onclick="setQty('${l.p.id}',0);render()">Remove</button>
            </div>
          </div>
        </div>
        <b>${inr(l.t)}</b>
      </div>`).join('')}</div>
      ${summary('<a class="btn" style="width:100%" href="#checkout">Continue to checkout</a>')}
    </section>` : '<section><p class="muted">Aapka cart abhi khali hai.</p><a class="btn" href="#shop">Shop flowers</a></section>'),

  checkout: () => {
    if (!lines().length) return pages.cart();
    const today = new Date().toLocaleDateString('en-CA');
    return head('Place your order', 'We confirm live stock before accepting it.') +
      `<section class="two top"><form onsubmit="order(event)">
        ${field('nm', 'Full name')}
        ${field('ph', 'Phone / WhatsApp', 'tel', 'pattern="[6-9][0-9]{9}" title="10-digit mobile number"')}
        ${field('em', 'Email', 'email')}
        ${field('ad', 'Address')}
        <label>City<select id="ct"><option>Pune</option><option>Mumbai</option></select></label>
        ${field('pin', 'Pincode', 'text', 'pattern="[0-9]{6}"')}
        ${field('dt', 'Delivery date', 'date', `min="${today}"`)}
        <label>Time slot<select id="sl"><option>Morning (7 am – 11 am)</option><option>Afternoon</option></select></label>
        <label>Notes for the florist<textarea id="nt"></textarea></label>
        ${['Pay online (UPI, cards, net banking)', 'Cash on delivery', 'Bank transfer', '25% advance'].map((m, i) => `<label class="pay"><input type="radio" name="pay" value="${m}" ${i === 1 ? 'checked' : ''}>${m}</label>`).join('')}
        <button class="btn" id="go" style="width:100%">Place order</button>
        <p id="msg" role="alert" style="color:var(--danger);font-weight:500"></p>
      </form>${summary('')}</section>`;
  },

  about: () => head('A flower business that starts in soil, not in a market.', 'Three polyhouses in Hadapsar, a cold room, and a team that dispatches the same morning.') + farm(),

  wholesale: () => head('Trade rates, straight from the grower.', 'For florists, hotels, planners and decorators across Pune and Mumbai.') +
    `<section class="two top"><div class="boxes">${[['Tier pricing', 'Rates drop at volume.'], ['Standing orders', 'Weekly or daily supply with a fixed slot.'], ['GST invoicing', '15–30 day credit for approved accounts.'], ['Priority allocation', 'First call on each graded harvest.']].map(([a, b]) => `<div class="box"><h3>${a}</h3><p class="muted" style="margin:0">${b}</p></div>`).join('')}</div><form class="box" onsubmit="quote(event)"><h3>Request a quotation</h3>${field('qn', 'Name')}${field('qb', 'Business')}${field('qp', 'Phone', 'tel')}${field('qq', 'Quantity and flowers')}${field('qd', 'Required by', 'date')}<button class="btn">Request a quote</button></form></section>`
};

async function api(url, data) {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || 'Request failed');
  return j;
}

function done(o, text) {
  cart = {};
  save();
  $('app').innerHTML = head(text, 'Order number ' + o.id + ', total ' + inr(o.total)) +
    `<section><a class="btn" target="_blank" href="https://wa.me/917678603509?text=${encodeURIComponent('Order ' + o.id + ', total ' + inr(o.total))}">WhatsApp par bhejein</a> <a class="btn ghost" href="#shop">Continue Shopping</a></section>`;
  scrollTo(0, 0);
}

function ensureRazorpay() {
  if (typeof window.Razorpay !== 'undefined') return Promise.resolve();
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => typeof window.Razorpay !== 'undefined' ? res() : rej(new Error('Razorpay load nahi hua'));
    s.onerror = () => rej(new Error('Razorpay script load nahi ho paya — internet ya adblocker check karein'));
    document.head.appendChild(s);
  });
}

async function order(e) {
  e.preventDefault();
  const go = $('go'), msg = $('msg');
  go.disabled = true;
  msg.textContent = 'Please wait...';
  const label = document.querySelector('[name=pay]:checked').value;
  const method = label.startsWith('Pay') ? 'online' : label.startsWith('Cash') ? 'cod' : label.startsWith('Bank') ? 'bank' : 'advance';
  const keys = { name: 'nm', phone: 'ph', email: 'em', address: 'ad', city: 'ct', pincode: 'pin', date: 'dt', slot: 'sl', notes: 'nt' };
  const customer = Object.fromEntries(Object.entries(keys).map(([k, i]) => [k, $(i).value.trim()]));
  try {
    const o = await api('/api/orders', { items: Object.fromEntries(lines().map(l => [l.p.id, l.q])), customer, method });
    if (!o.razorpayOrderId) return done(o, 'Order mil gaya');
    await ensureRazorpay();
    new window.Razorpay({
      key: o.key, order_id: o.razorpayOrderId, amount: o.amount, currency: 'INR', name: 'Farm Fresh',
      prefill: { name: customer.name, email: customer.email, contact: customer.phone },
      handler: async r => { try { await api('/api/verify', r); done(o, 'Payment safal'); } catch (x) { msg.textContent = x.message; } },
      modal: { ondismiss: () => { go.disabled = false; msg.textContent = 'Payment poora nahi hua.'; } }
    }).open();
  } catch (x) {
    go.disabled = false;
    msg.textContent = x.message;
  }
}

function quote(e) {
  e.preventDefault();
  wa(['Quote request', ...['qn', 'qb', 'qp', 'qq', 'qd'].map(i => $(i).value)].join('\n'));
}

/* ---------------- ADMIN PANEL ---------------- */
let admToken = localStorage.getItem('ff_admin_token') || '';
let admTab = 'products';
let admData = null;
let admFilter = 'all';
let admProdSearch = '';

async function admApi(url, method = 'GET', data) {
  const opts = { method, headers: { 'Authorization': 'Bearer ' + admToken } };
  if (data !== undefined) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(data);
  }
  const r = await fetch(url, opts);
  const j = await r.json();
  if (r.status === 401) {
    admToken = '';
    localStorage.removeItem('ff_admin_token');
    render();
    throw new Error(j.error || 'Session expired');
  }
  if (!r.ok) throw new Error(j.error || 'Request failed');
  return j;
}

function compressImage(file) {
  return new Promise((res, rej) => {
    const reader = new FileReader();
    reader.onload = e => {
      const img = new Image();
      img.onload = () => {
        const max = 1800;
        let w = img.width, h = img.height;
        if (w <= max && h <= max && file.size <= 2 * 1024 * 1024) {
          return res(e.target.result);
        }
        if (w > max || h > max) {
          if (w >= h) { h = Math.round(h * max / w); w = max; }
          else { w = Math.round(w * max / h); h = max; }
        }
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, w, h);
        res(c.toDataURL('image/jpeg', 0.92));
      };
      img.onerror = () => res(e.target.result);
      img.src = e.target.result;
    };
    reader.onerror = () => rej(new Error('File read failed'));
    reader.readAsDataURL(file);
  });
}

async function admLogin(e) {
  e.preventDefault();
  const msg = $('adm-msg');
  msg.textContent = 'Checking...';
  try {
    const r = await api('/api/admin/login', { email: $('adm-em').value.trim(), password: $('adm-pw').value });
    admToken = r.token;
    localStorage.setItem('ff_admin_token', admToken);
    admData = null;
    render();
  } catch (x) {
    msg.textContent = x.message;
  }
}

function admLogout() {
  admToken = '';
  admData = null;
  localStorage.removeItem('ff_admin_token');
  render();
}

async function loadAdm() {
  try {
    admData = await admApi('/api/admin/dashboard');
    P = admData.products;
    IMG = admData.images || {};
    drawAdm();
  } catch (x) {
    if ($('adm-body')) $('adm-body').innerHTML = `<p>${x.message}</p>`;
  }
}

function previewFile(input, targetId) {
  const f = input.files && input.files[0];
  const img = $(targetId);
  if (!f || !img) return;
  const r = new FileReader();
  r.onload = e => { img.src = e.target.result; img.style.display = 'block'; };
  r.readAsDataURL(f);
}

function drawAdm() {
  if (!admData || !$('adm-body')) return;
  const { orders, products, stats } = admData;
  const filtered = admFilter === 'all' ? orders : orders.filter(o => o.status === admFilter);
  const filteredProds = admProdSearch.trim()
    ? products.filter(p => (p.n + ' ' + p.id + ' ' + p.c).toLowerCase().includes(admProdSearch.trim().toLowerCase()))
    : products;

  $('adm-body').innerHTML = `
    <div class="kpi-grid">
      <div class="kpi"><span class="caps muted">Total Revenue</span><b>${inr(stats.totalRevenue)}</b></div>
      <div class="kpi"><span class="caps muted">Total Orders</span><b>${stats.totalOrders}</b></div>
      <div class="kpi"><span class="caps muted">Paid / Advance</span><b>${stats.paidOrders}</b></div>
      <div class="kpi"><span class="caps muted">Pending / Unpaid</span><b>${inr(stats.pendingAmount)}</b></div>
      <div class="kpi"><span class="caps muted">Active Products</span><b>${stats.totalProducts}</b></div>
    </div>

    <div class="tabs">
      <button class="btn sm ${admTab === 'products' ? '' : 'ghost'}" onclick="admTab='products';drawAdm()">Products &amp; Images (${products.length})</button>
      <button class="btn sm ${admTab === 'orders' ? '' : 'ghost'}" onclick="admTab='orders';drawAdm()">Orders (${orders.length})</button>
      <button class="btn sm ${admTab === 'site' ? '' : 'ghost'}" onclick="admTab='site';drawAdm()">Site Photos</button>
      <a class="btn sm ghost" href="#shop">View Live Store ↗</a>
      <button class="btn sm ghost" onclick="admData=null;loadAdm()">Refresh</button>
      <button class="btn sm ghost" style="margin-left:auto" onclick="admLogout()">Logout</button>
    </div>

    ${admTab === 'orders' ? `
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:18px;align-items:center">
        <span class="caps muted">Filter:</span>
        ${['all', 'paid', 'advance_paid', 'confirmed', 'awaiting_transfer', 'pending', 'delivered', 'cancelled'].map(st => `<button class="btn sm ${admFilter === st ? '' : 'ghost'}" onclick="admFilter='${st}';drawAdm()">${st.replace('_', ' ')}</button>`).join('')}
      </div>
      ${filtered.length ? `<table class="adm-table">
        <thead><tr><th>Order &amp; Date</th><th>Customer</th><th>Items</th><th>Payment &amp; Txn</th><th>Status</th></tr></thead>
        <tbody>${filtered.map(o => {
          const c = o.customer || {};
          const paidAmt = o.payNow ? inr(Math.round(o.payNow / 100)) : (o.status === 'paid' || o.status === 'delivered' ? inr(o.total) : '—');
          return `<tr>
            <td><b>${o.id}</b><br><small class="muted">${new Date(o.created).toLocaleString('en-IN')}</small></td>
            <td><b>${c.name || ''}</b><br><a href="tel:${c.phone}">${c.phone || ''}</a> · <a target="_blank" href="https://wa.me/91${c.phone}">WA</a><br><small class="muted">${c.email || ''}<br>${c.address || ''}, ${c.city || ''} - ${c.pincode || ''}<br>Delivery: ${c.date || ''} (${c.slot || ''})</small>${c.notes ? `<br><small>Note: ${c.notes}</small>` : ''}</td>
            <td>${(o.lines || []).map(l => `${l.name} × ${l.qty} (${inr(l.rate * l.qty)})`).join('<br>')}</td>
            <td><b>Total: ${inr(o.total)}</b><br>Method: ${o.method}<br>Paid: ${paidAmt}${o.razorpayOrderId ? `<br><small class="muted">RZP Order: ${o.razorpayOrderId}</small>` : ''}${o.paymentId ? `<br><small class="muted">Txn ID: ${o.paymentId}</small>` : ''}</td>
            <td><span class="badge ${o.status}">${o.status}</span><br>
              <select style="margin:8px 0 0;padding:6px;font-size:.82rem" onchange="admOrderStatus('${o.id}',this.value)">
                ${['pending', 'confirmed', 'awaiting_transfer', 'advance_paid', 'paid', 'delivered', 'cancelled'].map(st => `<option value="${st}" ${o.status === st ? 'selected' : ''}>${st}</option>`).join('')}
              </select>
            </td>
          </tr>`;
        }).join('')}</tbody>
      </table>` : '<p class="muted">Is filter mein koi order nahi mila.</p>'}
    ` : admTab === 'products' ? `
      <div class="box soft" style="margin-bottom:28px">
        <h3>Naya Product Add Karein (Live Website par turant dikhega)</h3>
        <form onsubmit="admAddProduct(event)" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(195px,1fr));gap:14px">
          <label>Product Name *<input id="pn" required placeholder="e.g. Yellow Lily"></label>
          <label>SKU ID (optional)<input id="pid" placeholder="Auto-generate hoga"></label>
          <label>Variety<input id="pv" value="Fresh" required></label>
          <label>Grade<select id="pg"><option>A</option><option>B</option></select></label>
          <label>Category<select id="pc">${C.map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></label>
          <label>Price (₹) *<input id="pp" type="number" step="0.5" min="1" required></label>
          <label>Unit<select id="pu"><option>piece</option><option>packet</option><option>kit</option><option>arrangement</option></select></label>
          <label>Stock *<input id="ps" type="number" min="0" required></label>
          <label>Min Qty<input id="pmin" type="number" min="1" value="1"></label>
          <label>High-Res Photo<input id="pimg" type="file" accept="image/*" onchange="previewFile(this,'pimg-prev')"><img id="pimg-prev" class="img-preview" style="display:none" alt="Preview"></label>
          <label>Ya Image URL (optional)<input id="pimgurl" type="url" placeholder="https://..."></label>
          <label style="grid-column:1/-1">Description<input id="pd" placeholder="Short description..."></label>
          <div style="grid-column:1/-1"><button class="btn" id="padd-btn">Add Product to Website</button> <span id="padd-msg" class="muted"></span></div>
        </form>
      </div>

      <div class="toolbar">
        <input type="search" placeholder="Search admin products..." value="${admProdSearch.replace(/"/g, '&quot;')}" oninput="admProdSearch=this.value;drawAdm()">
        <span class="caps muted">Showing ${filteredProds.length} of ${products.length} products</span>
      </div>

      <div class="two" style="gap:18px">
        ${filteredProds.map(p => `<div class="adm-prod">
          ${imgSrc(p.id) ? `<img src="${imgSrc(p.id)}" alt="${p.n}">` : `<div style="width:96px;height:120px;background:var(--soft);border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:.7rem;color:var(--muted)">No Photo</div>`}
          <div>
            <p class="caps muted" style="margin:0">${p.id} · ${p.c} · Grade ${p.g}</p>
            <h3 style="margin:4px 0">${p.n}</h3>
            <p style="margin:4px 0"><b>${inr(p.p)}</b> / ${p.u} · Stock: <b>${p.s}</b> · Min: ${p.min || 1}</p>
            <div style="margin-top:10px">
              <label class="btn sm ghost" style="display:inline-flex">Photo Badlein<input type="file" accept="image/*" style="display:none" onchange="admChangeImg('${p.id}',this.files[0])"></label>
              <button class="btn sm ghost" onclick="openEditModal('${p.id}')">Edit Details</button>
              <button class="btn sm danger" onclick="admDelProduct('${p.id}','${p.n.replace(/'/g, '')}')">Remove</button>
            </div>
          </div>
        </div>`).join('')}
      </div>
    ` : `
      <div class="two" style="gap:20px">
        ${[['hero', 'Home Hero Banner'], ['farm', 'Our Farm Photo']].map(([k, label]) => `<div class="adm-prod">
          <img src="${imgSrc(k)}" alt="${label}">
          <div>
            <h3>${label}</h3>
            <p class="muted">Key: ${k}</p>
            <label class="btn sm" style="display:inline-flex">Upload High-Res Photo<input type="file" accept="image/*" style="display:none" onchange="admChangeImg('${k}',this.files[0])"></label>
          </div>
        </div>`).join('')}
      </div>
    `}
  `;
}

async function admAddProduct(e) {
  e.preventDefault();
  const btn = $('padd-btn'), msg = $('padd-msg');
  btn.disabled = true;
  msg.textContent = 'Saving to database...';
  try {
    let image = $('pimgurl').value.trim();
    const f = $('pimg').files[0];
    if (f) image = await compressImage(f);
    const res = await admApi('/api/admin/products', 'POST', {
      n: $('pn').value, id: $('pid').value, v: $('pv').value, g: $('pg').value, c: $('pc').value,
      p: +$('pp').value, u: $('pu').value, s: +$('ps').value, min: +$('pmin').value, d: $('pd').value, image
    });
    if (res.products) P = res.products;
    if (res.images) IMG = res.images;
    await refreshCatalog(true);
    showToast('Product website par live add ho gaya!');
    admData = null;
    loadAdm();
  } catch (x) {
    btn.disabled = false;
    msg.textContent = x.message;
  }
}

async function admChangeImg(id, file) {
  if (!file) return;
  try {
    showToast('High-res photo upload ho rahi hai...');
    const image = await compressImage(file);
    const r = await admApi('/api/admin/images', 'POST', { id, image });
    if (r.images) IMG = r.images;
    else IMG[id] = r.url + '?t=' + Date.now();
    await refreshCatalog(true);
    showToast('Photo update ho gayi!');
    admData = null;
    loadAdm();
  } catch (x) {
    alert(x.message);
  }
}

function openEditModal(id) {
  const p = admData.products.find(x => x.id === id);
  if (!p) return;
  $('adm-modal-body').innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
      <h2 style="margin:0">Edit ${p.n}</h2>
      <button class="btn sm ghost" onclick="closeEditModal()">Close ✕</button>
    </div>
    <form onsubmit="saveEditModal(event,'${p.id}')" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px">
      <label>Name *<input id="ep-n" value="${(p.n || '').replace(/"/g, '&quot;')}" required></label>
      <label>Variety<input id="ep-v" value="${(p.v || '').replace(/"/g, '&quot;')}"></label>
      <label>Grade<select id="ep-g"><option ${p.g === 'A' ? 'selected' : ''}>A</option><option ${p.g === 'B' ? 'selected' : ''}>B</option></select></label>
      <label>Category<select id="ep-c">${C.map(([k, n]) => `<option value="${k}" ${p.c === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label>Price (₹) *<input id="ep-p" type="number" step="0.5" min="1" value="${p.p}" required></label>
      <label>Unit<select id="ep-u">${['piece', 'packet', 'kit', 'arrangement'].map(u => `<option ${p.u === u ? 'selected' : ''}>${u}</option>`).join('')}</select></label>
      <label>Stock *<input id="ep-s" type="number" min="0" value="${p.s}" required></label>
      <label>Min Qty<input id="ep-min" type="number" min="1" value="${p.min || 1}"></label>
      <label>Best Before<input id="ep-bb" type="date" value="${p.bb || ''}"></label>
      <label>New Photo (optional)<input id="ep-img" type="file" accept="image/*"></label>
      <label style="grid-column:1/-1">Description<input id="ep-d" value="${(p.d || '').replace(/"/g, '&quot;')}"></label>
      <div style="grid-column:1/-1;display:flex;gap:10px;justify-content:flex-end">
        <button type="button" class="btn ghost" onclick="closeEditModal()">Cancel</button>
        <button class="btn" id="ep-save">Save Changes</button>
      </div>
    </form>`;
  $('adm-modal').classList.add('open');
}

function closeEditModal() {
  $('adm-modal').classList.remove('open');
}

async function saveEditModal(e, id) {
  e.preventDefault();
  $('ep-save').disabled = true;
  try {
    let image = '';
    const f = $('ep-img').files[0];
    if (f) image = await compressImage(f);
    const payload = {
      n: $('ep-n').value, v: $('ep-v').value, g: $('ep-g').value, c: $('ep-c').value,
      p: +$('ep-p').value, u: $('ep-u').value, s: +$('ep-s').value, min: +$('ep-min').value,
      bb: $('ep-bb').value, d: $('ep-d').value
    };
    if (image) payload.image = image;
    const res = await admApi('/api/admin/products/' + encodeURIComponent(id), 'PUT', payload);
    if (res.products) P = res.products;
    if (res.images) IMG = res.images;
    await refreshCatalog(true);
    closeEditModal();
    showToast('Product update ho gaya!');
    admData = null;
    loadAdm();
  } catch (x) {
    $('ep-save').disabled = false;
    alert(x.message);
  }
}

async function admDelProduct(id, name) {
  if (!confirm(name + ' (' + id + ') ko website aur database se remove karein?')) return;
  try {
    const res = await admApi('/api/admin/products/' + encodeURIComponent(id), 'DELETE');
    if (res.products) P = res.products;
    if (res.images) IMG = res.images;
    delete cart[id];
    save();
    await refreshCatalog(true);
    showToast(`${name} website se remove ho gaya`);
    admData = null;
    loadAdm();
  } catch (x) {
    alert(x.message);
  }
}

async function admOrderStatus(id, status) {
  try {
    await admApi('/api/admin/orders/' + encodeURIComponent(id), 'PATCH', { status });
    showToast('Order status updated');
    admData = null;
    loadAdm();
  } catch (x) {
    alert(x.message);
  }
}

pages.admin = () => {
  if (!admToken) {
    return head('Admin Login', 'Products, high-res images, transactions aur orders manage karein.') + `
      <section><form class="box" style="max-width:440px" onsubmit="admLogin(event)">
        <label>Email<input id="adm-em" type="email" value="ekomkaar@gmail.com" required></label>
        <label>Password<input id="adm-pw" type="password" required placeholder="Password daalein"></label>
        <button class="btn" style="width:100%">Login</button>
        <p id="adm-msg" role="alert" class="muted"></p>
      </form></section>`;
  }
  setTimeout(loadAdm, 0);
  return head('Farm Fresh Admin', 'Jo bhi product aap add ya remove karenge, woh turant live website par update hoga.') + `<section id="adm-body"><p>Loading dashboard...</p></section>`;
};

function updateNavActive(route) {
  document.querySelectorAll('header nav a').forEach(a => {
    const href = a.getAttribute('href') || '';
    const match = href === '#' + route || (route === 'home' && href === '#home');
    a.classList.toggle('active', match);
  });
  const nav = $('main-nav');
  if (nav) nav.classList.remove('open');
}

async function render() {
  try {
    const rawHash = location.hash.slice(1);
    const [a, b] = rawHash.split('/');
    const route = Object.hasOwn(pages, a) ? a : 'home';
    if (route !== 'admin' || !catalogLoaded) {
      await refreshCatalog();
    }
    updateNavActive(rawHash || 'home');
    $('app').innerHTML = pages[route](/^[\w-]+$/.test(b) ? b : '');
  } catch (err) {
    console.error('Render error:', err);
    $('app').innerHTML = '<section class="soft"><h2>Something went wrong</h2><p>' + (err && err.message ? err.message : 'Please refresh the page.') + '</p></section>';
  }
}

onhashchange = () => { render(); scrollTo(0, 0); };
save();
render();
