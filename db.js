const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const DB_DIR = path.join(ROOT, 'database');
const UP_DIR = path.join(ROOT, 'public', 'uploads');

const PRODUCTS_FILE = path.join(DB_DIR, 'products.json');
const ORDERS_FILE = path.join(DB_DIR, 'orders.json');
const IMAGES_FILE = path.join(DB_DIR, 'images.json');

const LEGACY_PRODUCTS = path.join(ROOT, 'products.json');
const LEGACY_ORDERS = path.join(ROOT, 'orders.json');
const LEGACY_IMAGES = path.join(ROOT, 'custom_images.json');

const DEFAULT_IMAGES = {
  'hero': '/images/hero.jpg',
  'farm': '/images/farm.jpg',
  'MAR-ORG-005': '/images/MAR-ORG-005.jpg',
  'ROS-RED-001': '/images/ROS-RED-001.jpg',
  'ROS-WHT-002': '/images/ROS-WHT-002.jpg',
  'TUL-PNK-003': '/images/TUL-PNK-003.jpg',
  'FOOD-PAN-009': '/images/FOOD-PAN-009.jpg',
  'SUP-KIT-007': '/images/SUP-KIT-007.jpg',
  'ARR-SIG-006': '/images/ARR-SIG-006.jpg',
  'WED-ARCH-008': '/images/WED-ARCH-008.jpg'
};

function ensureDirs() {
  if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });
  if (!fs.existsSync(UP_DIR)) fs.mkdirSync(UP_DIR, { recursive: true });
}

function atomicWrite(filePath, data) {
  ensureDirs();
  const tmp = filePath + '.tmp.' + process.pid;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, filePath);
}

function readJson(filePath, fallback) {
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    }
  } catch (e) {
    console.error('DB read error:', filePath, e.message);
  }
  return fallback;
}

function initDatabase() {
  ensureDirs();

  if (!fs.existsSync(PRODUCTS_FILE)) {
    let seed = readJson(LEGACY_PRODUCTS, null);
    if (!seed) {
      try { seed = require('./public/products.js'); } catch (e) { seed = []; }
    }
    atomicWrite(PRODUCTS_FILE, seed);
  }

  if (!fs.existsSync(ORDERS_FILE)) {
    const seedOrders = readJson(LEGACY_ORDERS, []);
    atomicWrite(ORDERS_FILE, seedOrders);
  }

  if (!fs.existsSync(IMAGES_FILE)) {
    const legacyImgs = readJson(LEGACY_IMAGES, {});
    const merged = { ...DEFAULT_IMAGES, ...legacyImgs };
    atomicWrite(IMAGES_FILE, merged);
  }
}

initDatabase();

function getProducts() {
  return readJson(PRODUCTS_FILE, []);
}

function saveProducts(list) {
  atomicWrite(PRODUCTS_FILE, list);
  // Keep root products.json synced for convenience
  try { fs.writeFileSync(LEGACY_PRODUCTS, JSON.stringify(list, null, 2), 'utf8'); } catch (e) {}
}

function getOrders() {
  return readJson(ORDERS_FILE, []);
}

function saveOrders(list) {
  atomicWrite(ORDERS_FILE, list);
  try { fs.writeFileSync(LEGACY_ORDERS, JSON.stringify(list, null, 2), 'utf8'); } catch (e) {}
}

function getImages() {
  const imgs = readJson(IMAGES_FILE, {});
  return { ...DEFAULT_IMAGES, ...imgs };
}

function saveImages(map) {
  atomicWrite(IMAGES_FILE, map);
}

function setProductImage(id, url) {
  const imgs = getImages();
  imgs[id] = url;
  saveImages(imgs);
  return imgs;
}

function removeProductImage(id) {
  const imgs = getImages();
  const current = imgs[id];
  if (current && current.startsWith('/uploads/')) {
    const fname = path.basename(current.split('?')[0]);
    const fpath = path.join(UP_DIR, fname);
    if (fs.existsSync(fpath)) {
      try { fs.unlinkSync(fpath); } catch (e) {}
    }
  }
  delete imgs[id];
  saveImages(imgs);
}

module.exports = {
  DB_DIR,
  UP_DIR,
  getProducts,
  saveProducts,
  getOrders,
  saveOrders,
  getImages,
  saveImages,
  setProductImage,
  removeProductImage
};
