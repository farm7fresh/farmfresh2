const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const tls = require('tls');
const db = require('./db');

const file = f => path.join(__dirname, f);

// Load .env if present
if (fs.existsSync(file('.env'))) {
  for (const l of fs.readFileSync(file('.env'), 'utf8').split(/\r?\n/)) {
    const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) {
      let v = m[2];
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
        v = v.slice(1, -1);
      }
      process.env[m[1]] = v;
    }
  }
}

const {
  RAZORPAY_KEY_ID: KEY,
  RAZORPAY_KEY_SECRET: SECRET,
  RAZORPAY_WEBHOOK_SECRET: HOOK,
  PORT = 3000,
  ADMIN_EMAIL = 'ekomkaar@gmail.com',
  ADMIN_PASSWORD = 'Farmfresh',
  ADMIN_TOKEN_SECRET = 'farmfresh_secret_key_2026',
  SMTP_USER = 'ekomkaar@gmail.com',
  SMTP_PASS = '',
  ORDER_NOTIFY_EMAIL = 'ekomkaar@gmail.com',
  ADMIN_WHATSAPP = '917678603509',
  WHATSAPP_API_KEY = ''
} = process.env;

const sign = (data, key) => crypto.createHmac('sha256', key).update(data).digest('hex');
const same = (a, b) => a.length === String(b).length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(String(b)));
const fail = m => { throw Object.assign(new Error(m), { user: true }); };

function makeToken(email) {
  const payload = Buffer.from(JSON.stringify({ email, exp: Date.now() + 7 * 864e5 })).toString('base64url');
  return payload + '.' + sign(payload, ADMIN_TOKEN_SECRET);
}

function verifyToken(req) {
  const auth = req.headers['authorization'] || '';
  const tok = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const parts = tok.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!same(sign(payload, ADMIN_TOKEN_SECRET), sig)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return data.exp > Date.now() ? data : null;
  } catch (e) {
    return null;
  }
}

function requireAdmin(req) {
  const u = verifyToken(req);
  if (!u) throw Object.assign(new Error('Admin login zaroori hai'), { status: 401, user: true });
  return u;
}

function saveImageInput(id, img) {
  if (!img) return null;
  const trimmed = String(img).trim();
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('/uploads/') || trimmed.startsWith('/images/')) {
    db.setProductImage(id, trimmed);
    return trimmed;
  }
  const m = trimmed.match(/^data:image\/(png|jpe?g|webp|gif);base64,(.+)$/i);
  if (!m) fail('Image format sahi nahi hai (JPG, PNG, WEBP ya GIF chuno)');
  const ext = m[1].toLowerCase() === 'jpeg' ? 'jpg' : m[1].toLowerCase();
  const safeId = String(id).replace(/[^a-zA-Z0-9_-]/g, '_');
  const fname = `${safeId}-${Date.now()}.${ext}`;
  fs.writeFileSync(path.join(db.UP_DIR, fname), Buffer.from(m[2], 'base64'));
  const url = '/uploads/' + fname;
  db.setProductImage(id, url);
  return url;
}

function sendGmail({ to, subject, html }) {
  return new Promise((resolve, reject) => {
    if (!SMTP_USER || !SMTP_PASS) return resolve({ skipped: true, reason: 'SMTP_PASS missing' });
    const sock = tls.connect({ host: 'smtp.gmail.com', port: 465, servername: 'smtp.gmail.com' });
    sock.setTimeout(10000);
    let buf = '';
    const waiters = [];
    const next = () => new Promise((res, rej) => { waiters.push({ res, rej }); });
    sock.on('data', d => {
      buf += d.toString();
      const lines = buf.split('\r\n');
      if (!buf.endsWith('\r\n')) buf = lines.pop(); else buf = '';
      for (const line of lines) {
        if (!line) continue;
        if (/^\d{3} /.test(line) && waiters.length) {
          const w = waiters.shift();
          const code = +line.slice(0, 3);
          if (code >= 400) w.rej(new Error('SMTP ' + line)); else w.res(line);
        }
      }
    });
    sock.on('error', e => { while (waiters.length) waiters.shift().rej(e); reject(e); });
    sock.on('timeout', () => { sock.destroy(); reject(new Error('SMTP timeout')); });
    const cmd = async c => { const p = next(); sock.write(c + '\r\n'); return p; };
    (async () => {
      await next();
      await cmd('EHLO localhost');
      await cmd('AUTH LOGIN');
      await cmd(Buffer.from(SMTP_USER).toString('base64'));
      await cmd(Buffer.from(SMTP_PASS).toString('base64'));
      await cmd(`MAIL FROM:<${SMTP_USER}>`);
      await cmd(`RCPT TO:<${to}>`);
      await cmd('DATA');
      const msg = [
        `From: "Farm Fresh Orders" <${SMTP_USER}>`,
        `To: <${to}>`,
        `Subject: =?UTF-8?B?${Buffer.from(subject).toString('base64')}?=`,
        'MIME-Version: 1.0',
        'Content-Type: text/html; charset=utf-8',
        '',
        html,
        '.'
      ].join('\r\n');
      await cmd(msg);
      await cmd('QUIT');
      sock.end();
      resolve({ sent: true });
    })().catch(e => { sock.destroy(); reject(e); });
  });
}

async function notifyOrder(order, label) {
  const c = order.customer || {};
  const itemsText = order.lines.map(l => `• ${l.name} x ${l.qty} = Rs ${l.rate * l.qty}`).join('\n');
  const paidInfo = order.payNow ? ` (Paid now: Rs ${Math.round(order.payNow / 100)})` : '';
  const waText = `🌸 *Farm Fresh — ${label}*\nOrder: *${order.id}*\nStatus: ${order.status}\nMethod: ${order.method}${paidInfo}\nTotal: *Rs ${order.total}*\n\n*Customer:* ${c.name}\nPhone: ${c.phone}\nCity: ${c.city} - ${c.pincode}\nAddress: ${c.address}\nDelivery: ${c.date} (${c.slot || ''})\n\n*Items:*\n${itemsText}${c.notes ? '\nNotes: ' + c.notes : ''}`;

  if (WHATSAPP_API_KEY && ADMIN_WHATSAPP) {
    try {
      const u = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(ADMIN_WHATSAPP)}&text=${encodeURIComponent(waText)}&apikey=${encodeURIComponent(WHATSAPP_API_KEY)}`;
      const r = await fetch(u);
      console.log('WhatsApp alert:', r.status);
    } catch (e) { console.error('WhatsApp alert error:', e.message); }
  }

  if (ORDER_NOTIFY_EMAIL && SMTP_PASS) {
    const html = `<div style="font-family:sans-serif;max-width:600px;margin:auto;border:1px solid #e5e3da;padding:24px;background:#fdfcf8">
      <h2 style="margin:0 0 8px;color:#0b2118">Farm Fresh — ${label}</h2>
      <p style="color:#4a6644;margin:0 0 18px">Order ID: <b>${order.id}</b> · Status: <b>${order.status}</b></p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:16px">
        ${order.lines.map(l => `<tr><td style="padding:8px 0;border-bottom:1px solid #e5e3da">${l.name} × ${l.qty}</td><td style="text-align:right;padding:8px 0;border-bottom:1px solid #e5e3da">₹${(l.rate * l.qty).toLocaleString('en-IN')}</td></tr>`).join('')}
        <tr><td style="padding:10px 0;font-weight:bold">Total (${order.method}${paidInfo})</td><td style="text-align:right;padding:10px 0;font-weight:bold">₹${order.total.toLocaleString('en-IN')}</td></tr>
      </table>
      <p style="margin:0;line-height:1.6"><b>Customer:</b> ${c.name} (${c.phone}${c.email ? ', ' + c.email : ''})<br>
      <b>Address:</b> ${c.address}, ${c.city} - ${c.pincode}<br>
      <b>Delivery:</b> ${c.date} · ${c.slot || ''}<br>
      ${c.notes ? `<b>Notes:</b> ${c.notes}<br>` : ''}
      ${order.paymentId ? `<b>Razorpay Payment ID:</b> ${order.paymentId}` : ''}</p>
    </div>`;
    sendGmail({ to: ORDER_NOTIFY_EMAIL, subject: `[Farm Fresh] ${label}: ${order.id} (₹${order.total})`, html })
      .then(r => console.log('Order email:', r.sent ? 'sent to ' + ORDER_NOTIFY_EMAIL : r.reason))
      .catch(e => console.error('Order email error:', e.message));
  }
}

async function createOrder({ items, customer: c = {}, method }) {
  if (!['online', 'advance', 'cod', 'bank'].includes(method)) fail('Payment method chuno');
  if (!c.name || !c.address || !/^[6-9]\d{9}$/.test(c.phone) || !/^\d{6}$/.test(c.pincode)) fail('Name, address, phone, pincode check karo');
  if (!['Pune', 'Mumbai'].includes(c.city)) fail('Delivery sirf Pune aur Mumbai mein');
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  if (!c.date || c.date < today) fail('Delivery date check karo');

  const P = db.getProducts();
  const used = db.getOrders().filter(o => o.status !== 'pending' && o.status !== 'cancelled').flatMap(o => o.lines);
  let sub = 0;
  const lines = Object.entries(items || {}).map(([id, qty]) => {
    const p = P.find(x => x.id === id);
    if (!p || (p.bb && p.bb < today)) fail('Item available nahi: ' + id);
    const left = p.s - used.filter(l => l.id === id).reduce((a, l) => a + l.qty, 0);
    if (!Number.isInteger(qty) || qty < (p.min || 1) || qty > left) fail(p.n + ': quantity galat ya stock kam');
    const rate = ((p.tiers || []).find(t => qty >= t[0]) || [0, p.p])[1];
    sub += rate * qty;
    return { id, name: p.n, qty, rate };
  });
  if (!lines.length) fail('Cart khali hai');
  const total = sub + (sub > 1500 ? 0 : 149);
  const order = {
    id: 'FF' + Date.now(),
    created: new Date().toISOString(),
    method,
    total,
    lines,
    customer: c,
    status: method === 'cod' ? 'confirmed' : method === 'bank' ? 'awaiting_transfer' : 'pending'
  };
  if (order.status === 'pending') {
    if (!KEY || !SECRET) fail('.env mein Razorpay keys daalo');
    order.payNow = Math.round((method === 'advance' ? total * 0.25 : total) * 100);
    const r = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Basic ' + Buffer.from(KEY + ':' + SECRET).toString('base64')
      },
      body: JSON.stringify({ amount: order.payNow, currency: 'INR', receipt: order.id })
    });
    const data = await r.json();
    if (!r.ok) fail('Razorpay: ' + (data.error?.description || r.status));
    order.razorpayOrderId = data.id;
  }
  db.saveOrders([...db.getOrders(), order]);
  console.log('Naya order', order.id, method, 'Rs', total);
  if (order.status !== 'pending') notifyOrder(order, 'Naya Order');
  return { id: order.id, total, key: KEY, razorpayOrderId: order.razorpayOrderId, amount: order.payNow };
}

function markPaid(rzpOrderId, paymentId) {
  const all = db.getOrders();
  const o = all.find(x => x.razorpayOrderId === rzpOrderId);
  if (!o) return false;
  if (o.status === 'pending') {
    o.status = o.method === 'advance' ? 'advance_paid' : 'paid';
    o.paymentId = paymentId;
    db.saveOrders(all);
    console.log('Payment mila', o.id);
    notifyOrder(o, 'Payment Mila');
  }
  return true;
}

const MIME = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml'
};

http.createServer(async (req, res) => {
  const send = (code, body, type = 'application/json', cache = 'no-store') => {
    const headers = {
      'Content-Type': type + (type.startsWith('image/') ? '' : '; charset=utf-8'),
      'Cache-Control': cache
    };
    res.writeHead(code, headers);
    res.end(type === 'application/json' ? JSON.stringify(body) : body);
  };

  try {
    const url = req.url.split('?')[0];

    if (req.method === 'GET') {
      if (url === '/' || url === '/index.html') {
        return send(200, fs.readFileSync(file('public/index.html')), 'text/html', 'no-cache');
      }
      if (url === '/styles.css') {
        return send(200, fs.readFileSync(file('public/styles.css')), 'text/css', 'no-cache');
      }
      if (url === '/app.js') {
        return send(200, fs.readFileSync(file('public/app.js')), 'text/javascript', 'no-cache');
      }
      if (url === '/api/catalog') {
        return send(200, {
          products: db.getProducts(),
          images: db.getImages(),
          updatedAt: Date.now()
        });
      }
      if (url === '/products.js') {
        return send(200, 'var P=' + JSON.stringify(db.getProducts()) + ';if(typeof module!=="undefined")module.exports=P;', 'text/javascript');
      }
      if (url === '/custom-images.js') {
        return send(200, 'window.CUSTOM_IMG=' + JSON.stringify(db.getImages()) + ';', 'text/javascript');
      }
      if (url.startsWith('/images/')) {
        const fname = path.basename(url);
        const fpath = file(path.join('public', 'images', fname));
        if (!fs.existsSync(fpath)) return send(404, { error: 'Not found' });
        const ext = path.extname(fname).toLowerCase();
        return send(200, fs.readFileSync(fpath), MIME[ext] || 'application/octet-stream', 'public, max-age=86400');
      }
      if (url.startsWith('/uploads/')) {
        const fname = path.basename(url);
        const fpath = path.join(db.UP_DIR, fname);
        if (!fs.existsSync(fpath)) return send(404, { error: 'Not found' });
        const ext = path.extname(fname).toLowerCase();
        return send(200, fs.readFileSync(fpath), MIME[ext] || 'application/octet-stream', 'public, max-age=86400');
      }
      if (url === '/api/admin/dashboard') {
        requireAdmin(req);
        const orders = db.getOrders().slice().reverse();
        const products = db.getProducts();
        const images = db.getImages();
        let totalRevenue = 0, paidOrders = 0, pendingAmount = 0;
        for (const o of orders) {
          if (o.status === 'paid' || o.status === 'delivered') { totalRevenue += o.total; paidOrders++; }
          else if (o.status === 'advance_paid') { const p = Math.round((o.payNow || 0) / 100); totalRevenue += p; pendingAmount += (o.total - p); paidOrders++; }
          else if (o.status === 'confirmed' || o.status === 'awaiting_transfer' || o.status === 'pending') { pendingAmount += o.total; }
        }
        return send(200, {
          products,
          orders,
          images,
          stats: { totalRevenue, totalOrders: orders.length, paidOrders, pendingAmount, totalProducts: products.length }
        });
      }
      return send(404, { error: 'Not found' });
    }

    const maxBytes = url.startsWith('/api/admin/') ? 20 * 1024 * 1024 : 1e5;
    const chunks = [];
    let size = 0;
    for await (const ch of req) {
      size += ch.length;
      if (size > maxBytes) return send(413, { error: 'File bohot badi hai (max 20MB)' });
      chunks.push(ch);
    }
    const raw = Buffer.concat(chunks);

    if (url === '/api/webhook') {
      if (!HOOK || !same(sign(raw, HOOK), req.headers['x-razorpay-signature'] || '')) return send(400, { error: 'Bad signature' });
      const ev = JSON.parse(raw), pay = ev.payload?.payment?.entity;
      if (['payment.captured', 'order.paid'].includes(ev.event) && pay) markPaid(pay.order_id, pay.id);
      return send(200, { ok: true });
    }

    const body = raw.length ? JSON.parse(raw) : {};
    if (url === '/api/orders') return send(200, await createOrder(body));
    if (url === '/api/verify') {
      const { razorpay_order_id: o, razorpay_payment_id: p, razorpay_signature: s } = body;
      if (!SECRET || !same(sign(o + '|' + p, SECRET), s || '') || !markPaid(o, p)) return send(400, { error: 'Payment verify nahi hua' });
      return send(200, { ok: true });
    }

    if (url === '/api/admin/login') {
      const em = String(body.email || '').trim().toLowerCase();
      const pw = String(body.password || '');
      if (em !== ADMIN_EMAIL.toLowerCase() || pw !== ADMIN_PASSWORD) fail('Email ya password galat hai');
      return send(200, { token: makeToken(em), email: em });
    }

    if (url === '/api/admin/products' && req.method === 'POST') {
      requireAdmin(req);
      const list = db.getProducts();
      const n = String(body.n || '').trim();
      const p = Number(body.p);
      const s = Math.floor(Number(body.s));
      const min = Math.max(1, Math.floor(Number(body.min) || 1));
      if (!n || !p || p <= 0 || isNaN(s) || s < 0) fail('Product name, price aur stock sahi daalo');

      let id = String(body.id || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
      if (!id) id = (n.slice(0, 3).toUpperCase().replace(/[^A-Z]/g, 'X') || 'PRD') + '-' + String(Date.now()).slice(-4);
      if (list.some(x => x.id === id)) fail('Ye SKU ID pehle se maujood hai: ' + id);

      const item = {
        id,
        n,
        v: String(body.v || 'Fresh').trim(),
        g: String(body.g || 'A').trim(),
        s,
        p,
        u: String(body.u || 'piece').trim(),
        c: String(body.c || 'fresh-cut').trim(),
        min,
        bb: String(body.bb || '').trim(),
        d: String(body.d || '').trim()
      };
      if (body.image) saveImageInput(id, body.image);
      list.unshift(item); // Add newest product at the top so it appears immediately on homepage & shop
      db.saveProducts(list);
      return send(200, { ok: true, product: item, products: list, images: db.getImages() });
    }

    if (url.startsWith('/api/admin/products/') && req.method === 'PUT') {
      requireAdmin(req);
      const id = decodeURIComponent(url.slice('/api/admin/products/'.length));
      const list = db.getProducts();
      const idx = list.findIndex(x => x.id === id);
      if (idx < 0) return send(404, { error: 'Product nahi mila' });
      const cur = list[idx];
      if (body.n !== undefined && String(body.n).trim()) cur.n = String(body.n).trim();
      if (body.v !== undefined) cur.v = String(body.v).trim();
      if (body.g !== undefined) cur.g = String(body.g).trim();
      if (body.p !== undefined && Number(body.p) > 0) cur.p = Number(body.p);
      if (body.s !== undefined && !isNaN(Number(body.s))) cur.s = Math.max(0, Math.floor(Number(body.s)));
      if (body.u !== undefined) cur.u = String(body.u).trim();
      if (body.c !== undefined) cur.c = String(body.c).trim();
      if (body.min !== undefined) cur.min = Math.max(1, Math.floor(Number(body.min) || 1));
      if (body.bb !== undefined) cur.bb = String(body.bb).trim();
      if (body.d !== undefined) cur.d = String(body.d).trim();
      if (body.image) saveImageInput(id, body.image);
      db.saveProducts(list);
      return send(200, { ok: true, product: cur, products: list, images: db.getImages() });
    }

    if (url.startsWith('/api/admin/products/') && req.method === 'DELETE') {
      requireAdmin(req);
      const id = decodeURIComponent(url.slice('/api/admin/products/'.length));
      const list = db.getProducts();
      const next = list.filter(x => x.id !== id);
      if (next.length === list.length) return send(404, { error: 'Product nahi mila' });
      db.saveProducts(next);
      db.removeProductImage(id);
      return send(200, { ok: true, products: next, images: db.getImages() });
    }

    if (url === '/api/admin/images' && req.method === 'POST') {
      requireAdmin(req);
      if (!body.id || !body.image) fail('Product ID aur image dono zaroori hain');
      const savedUrl = saveImageInput(body.id, body.image);
      return send(200, { ok: true, url: savedUrl, images: db.getImages() });
    }

    if (url.startsWith('/api/admin/orders/') && req.method === 'PATCH') {
      requireAdmin(req);
      const id = decodeURIComponent(url.slice('/api/admin/orders/'.length));
      const allowed = ['pending', 'confirmed', 'awaiting_transfer', 'advance_paid', 'paid', 'delivered', 'cancelled'];
      if (!allowed.includes(body.status)) fail('Invalid status');
      const all = db.getOrders();
      const o = all.find(x => x.id === id);
      if (!o) return send(404, { error: 'Order nahi mila' });
      o.status = body.status;
      db.saveOrders(all);
      return send(200, { ok: true, order: o });
    }

    send(404, { error: 'Not found' });
  } catch (e) {
    console.error(e.message);
    send(e.status || (e.user ? 400 : 500), { error: e.user ? e.message : 'Server error' });
  }
}).listen(PORT, () => console.log('Farm Fresh server running: http://localhost:' + PORT));
