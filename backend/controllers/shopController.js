import { randomBytes } from 'node:crypto';
import { db, mapProduct } from '../database/database.js';

const productExists = db.prepare('SELECT id FROM products WHERE id = ?');
const cartItemByVariant = db.prepare(`
  SELECT * FROM cart WHERE user_id = ? AND product_id = ? AND size = ? AND color = ?
`);
const cartItems = db.prepare(`
  SELECT c.id AS cart_id, c.product_id, c.qty, c.size, c.color, p.*
  FROM cart c JOIN products p ON p.id = c.product_id
  WHERE c.user_id = ? ORDER BY c.created_at, c.id
`);

function getCart(userId) {
  const items = cartItems.all(userId).map((row) => ({
    id: row.cart_id,
    productId: row.product_id,
    qty: row.qty,
    size: row.size || null,
    color: row.color || null,
    product: mapProduct(row),
    lineTotal: Number((row.price * row.qty).toFixed(2)),
  }));
  return {
    items,
    total: Number(items.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2)),
  };
}

function getWishlist(userId) {
  const products = db.prepare(`
    SELECT p.* FROM wishlist w JOIN products p ON p.id = w.product_id
    WHERE w.user_id = ? ORDER BY w.created_at DESC
  `).all(userId).map(mapProduct);
  return { items: products, productIds: products.map((product) => product.id) };
}

export function readCart(req, res) {
  return res.json(getCart(req.user.id));
}

export function addCartItem(req, res) {
  const { productId, qty = 1, size = '', color = '' } = req.body || {};
  const id = Number(productId);
  if (!Number.isSafeInteger(id) || id < 1 || !productExists.get(id)) {
    return res.status(400).json({ error: 'A valid productId is required.' });
  }
  if (!Number.isInteger(qty) || qty < 1 || qty > 99) {
    return res.status(400).json({ error: 'Quantity must be an integer between 1 and 99.' });
  }
  if (typeof size !== 'string' || size.length > 40 || typeof color !== 'string' || color.length > 60) {
    return res.status(400).json({ error: 'Size or color is invalid.' });
  }
  const normalizedSize = size.trim();
  const normalizedColor = color.trim();
  const existing = cartItemByVariant.get(req.user.id, id, normalizedSize, normalizedColor);
  if (existing && existing.qty + qty > 99) {
    return res.status(400).json({ error: 'A cart item cannot exceed quantity 99.' });
  }

  db.prepare(`
    INSERT INTO cart (user_id, product_id, qty, size, color)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT (user_id, product_id, size, color)
    DO UPDATE SET qty = cart.qty + excluded.qty, updated_at = datetime('now')
  `).run(req.user.id, id, qty, normalizedSize, normalizedColor);
  return res.status(201).json(getCart(req.user.id));
}

export function updateCartItem(req, res) {
  const cartId = Number(req.params.id);
  const { qty } = req.body || {};
  if (!Number.isSafeInteger(cartId) || cartId < 1 || !Number.isInteger(qty) || qty < 1 || qty > 99) {
    return res.status(400).json({ error: 'Cart item ID and quantity must be valid positive integers.' });
  }
  const result = db.prepare(`
    UPDATE cart SET qty = ?, updated_at = datetime('now') WHERE id = ? AND user_id = ?
  `).run(qty, cartId, req.user.id);
  if (result.changes === 0) return res.status(404).json({ error: 'Cart item not found.' });
  return res.json(getCart(req.user.id));
}

export function removeCartItem(req, res) {
  const cartId = Number(req.params.id);
  if (!Number.isSafeInteger(cartId) || cartId < 1) {
    return res.status(400).json({ error: 'Cart item ID must be a positive integer.' });
  }
  const result = db.prepare('DELETE FROM cart WHERE id = ? AND user_id = ?').run(cartId, req.user.id);
  if (result.changes === 0) return res.status(404).json({ error: 'Cart item not found.' });
  return res.json(getCart(req.user.id));
}

export function clearCart(req, res) {
  db.prepare('DELETE FROM cart WHERE user_id = ?').run(req.user.id);
  return res.json(getCart(req.user.id));
}

export function readWishlist(req, res) {
  return res.json(getWishlist(req.user.id));
}

export function addWishlistItem(req, res) {
  const { productId } = req.body || {};
  const id = Number(productId);
  if (!Number.isSafeInteger(id) || id < 1 || !productExists.get(id)) {
    return res.status(400).json({ error: 'A valid productId is required.' });
  }
  db.prepare('INSERT OR IGNORE INTO wishlist (user_id, product_id) VALUES (?, ?)').run(req.user.id, id);
  return res.status(201).json(getWishlist(req.user.id));
}

export function removeWishlistItem(req, res) {
  const id = Number(req.params.productId);
  if (!Number.isSafeInteger(id) || id < 1) {
    return res.status(400).json({ error: 'Product ID must be a positive integer.' });
  }
  db.prepare('DELETE FROM wishlist WHERE user_id = ? AND product_id = ?').run(req.user.id, id);
  return res.json(getWishlist(req.user.id));
}

function readOrder(orderId) {
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  if (!order) return null;
  const items = db.prepare(`
    SELECT product_id AS productId, product_title AS title, unit_price AS price,
      qty, size, color FROM order_items WHERE order_id = ? ORDER BY id
  `).all(orderId);
  return {
    id: order.id,
    orderNumber: order.order_number,
    status: order.status,
    subtotal: order.subtotal,
    discount: order.discount,
    deliveryFee: order.delivery_fee,
    total: order.total,
    createdAt: order.created_at,
    items,
  };
}

function validateShipping(shipping) {
  if (!shipping || typeof shipping !== 'object' || Array.isArray(shipping)) return false;
  const required = ['name', 'address', 'city', 'state', 'pincode', 'phone'];
  if (required.some((key) => typeof shipping[key] !== 'string' || !shipping[key].trim())) return false;
  return shipping.name.trim().length <= 120
    && shipping.address.trim().length <= 300
    && shipping.city.trim().length <= 100
    && shipping.state.trim().length <= 100
    && /^\d{6}$/.test(shipping.pincode.trim())
    && /^\d{10}$/.test(shipping.phone.trim());
}

export function placeOrder(req, res) {
  const shipping = req.body && req.body.shipping;
  const promoCode = req.body && req.body.promoCode;
  if (!validateShipping(shipping)) {
    return res.status(400).json({ error: 'Valid shipping name, address, city, state, 6-digit pincode, and 10-digit phone are required.' });
  }
  if (promoCode != null && typeof promoCode !== 'string') {
    return res.status(400).json({ error: 'Promo code must be a string.' });
  }

  const lines = db.prepare(`
    SELECT c.product_id, c.qty, c.size, c.color, p.title, p.price
    FROM cart c JOIN products p ON p.id = c.product_id WHERE c.user_id = ?
  `).all(req.user.id);
  if (lines.length === 0) return res.status(400).json({ error: 'Cannot place an order with an empty cart.' });

  const subtotal = Number(lines.reduce((sum, line) => sum + line.price * line.qty, 0).toFixed(2));
  const discount = (promoCode || '').trim().toUpperCase() === 'LOOM10'
    ? Number((subtotal * 0.1).toFixed(2))
    : 0;
  const deliveryFee = subtotal > 99 ? 0 : 5;
  const total = Number((subtotal - discount + deliveryFee).toFixed(2));
  const orderNumber = `LOM-ORD-${randomBytes(4).toString('hex').toUpperCase()}`;

  const createOrder = db.transaction(() => {
    const result = db.prepare(`
      INSERT INTO orders (
        order_number, user_id, subtotal, discount, delivery_fee, total,
        shipping_name, shipping_address, shipping_city, shipping_state, shipping_pincode, shipping_phone
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      orderNumber, req.user.id, subtotal, discount, deliveryFee, total,
      shipping.name.trim(), shipping.address.trim(), shipping.city.trim(),
      shipping.state.trim(), shipping.pincode.trim(), shipping.phone.trim()
    );
    const insertItem = db.prepare(`
      INSERT INTO order_items (order_id, product_id, product_title, unit_price, qty, size, color)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const line of lines) {
      insertItem.run(
        result.lastInsertRowid, line.product_id, line.title, line.price,
        line.qty, line.size, line.color
      );
    }
    db.prepare('DELETE FROM cart WHERE user_id = ?').run(req.user.id);
    return result.lastInsertRowid;
  });
  const id = createOrder();
  return res.status(201).json(readOrder(id));
}

export function readOrders(req, res) {
  const orders = db.prepare(`
    SELECT id FROM orders WHERE user_id = ? ORDER BY created_at DESC, id DESC
  `).all(req.user.id).map((row) => readOrder(row.id));
  return res.json(orders);
}

export function readOrderById(req, res) {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    return res.status(400).json({ error: 'Order ID must be a positive integer.' });
  }
  const order = readOrder(id);
  const owner = order && db.prepare('SELECT user_id FROM orders WHERE id = ?').get(id);
  if (!order || owner.user_id !== req.user.id) return res.status(404).json({ error: 'Order not found.' });
  return res.json(order);
}
