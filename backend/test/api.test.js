import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const backendDirectory = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const testDatabasePath = resolve(backendDirectory, 'database', `test-${process.pid}.sqlite`);
process.env.PORT = '0';
process.env.JWT_SECRET = 'loomora-api-test-secret-with-at-least-32-characters';
process.env.DATABASE_PATH = testDatabasePath;

const [{ default: app }, { db, seedProducts }, { default: products }] = await Promise.all([
  import('../app.js'),
  import('../database/database.js'),
  import('../../src/data/products.js'),
]);
seedProducts(products);

let server;
let apiUrl;

before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolveListen, reject) => {
    server.once('listening', resolveListen);
    server.once('error', reject);
  });
  apiUrl = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
  if (server) await new Promise((resolveClose) => server.close(resolveClose));
  db.close();
  for (const suffix of ['', '-shm', '-wal']) {
    rmSync(`${testDatabasePath}${suffix}`, { force: true });
  }
});

async function request(path, { method = 'GET', token, body, origin } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (origin) headers.Origin = origin;
  const response = await fetch(`${apiUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { response, data: await response.json() };
}

test('catalog, auth, cart, wishlist, and orders persist with per-user access', async () => {
  const health = await request('/health');
  assert.equal(health.response.status, 200);
  assert.deepEqual(health.data, { success: true, message: 'Loomora backend is running' });

  const allowedOrigin = await request('/health', { origin: 'http://127.0.0.1:5173' });
  assert.equal(allowedOrigin.response.headers.get('access-control-allow-origin'), 'http://127.0.0.1:5173');
  const productionOrigin = 'https://loomora-wear-your-story.vercel.app';
  const allowedProductionOrigin = await request('/health', { origin: productionOrigin });
  assert.equal(allowedProductionOrigin.response.headers.get('access-control-allow-origin'), productionOrigin);
  assert.equal((await request('/health', { origin: 'https://untrusted.example' })).response.status, 403);
  const preflight = await fetch(`${apiUrl}/auth/login`, {
    method: 'OPTIONS',
    headers: {
      Origin: 'http://127.0.0.1:5173',
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'content-type,authorization',
    },
  });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-origin'), 'http://127.0.0.1:5173');
  assert.match(preflight.headers.get('access-control-allow-methods'), /POST/);
  assert.match(preflight.headers.get('access-control-allow-headers'), /authorization/i);
  const productionPreflight = await fetch(`${apiUrl}/auth/register`, {
    method: 'OPTIONS',
    headers: {
      Origin: productionOrigin,
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'content-type,authorization',
    },
  });
  assert.equal(productionPreflight.status, 204);
  assert.equal(productionPreflight.headers.get('access-control-allow-origin'), productionOrigin);
  assert.equal(productionPreflight.headers.get('access-control-allow-credentials'), null);
  assert.equal((await request('/missing-endpoint')).response.status, 404);

  const catalog = await request('/products');
  assert.equal(catalog.response.status, 200);
  assert.ok(catalog.data.length > 0);
  assert.equal(catalog.data[0].title, products[0].title);
  assert.equal(catalog.data[0].image, products[0].image);
  const productDetails = await request(`/products/${products[0].id}`);
  assert.equal(productDetails.response.status, 200);
  assert.equal(productDetails.data.title, products[0].title);
  assert.equal((await request('/products/not-an-id')).response.status, 400);
  assert.equal((await request('/cart')).response.status, 401);

  assert.equal((await request('/auth/register', {
    method: 'POST',
    body: { name: 'API Test User', email: 'not-an-email', password: 'TestPass123' },
  })).response.status, 400);
  assert.equal((await request('/auth/register', {
    method: 'POST',
    body: {},
  })).response.status, 400);
  assert.equal((await request('/auth/register', {
    method: 'POST',
    body: { name: '', email: 'missing-fields@example.com', password: 'TestPass123' },
  })).response.status, 400);
  assert.equal((await request('/auth/register', {
    method: 'POST',
    body: { name: 'API Test User', email: 'short-pass@example.com', password: 'short' },
  })).response.status, 400);
  assert.equal((await request('/auth/register', {
    method: 'POST',
    body: { name: 'API Test User', email: 'long-pass@example.com', password: '🔒'.repeat(19) },
  })).response.status, 400);

  const registration = await request('/auth/register', {
    method: 'POST',
    body: { name: 'API Test User', email: 'api-test@example.com', password: 'TestPass123' },
  });
  assert.equal(registration.response.status, 201);
  assert.equal(registration.data.user.password_hash, undefined);
  const storedHash = db.prepare('SELECT password_hash FROM users WHERE email = ?')
    .get('api-test@example.com').password_hash;
  assert.notEqual(storedHash, 'TestPass123');
  assert.equal(await bcrypt.compare('TestPass123', storedHash), true);
  assert.equal((await request('/auth/register', {
    method: 'POST',
    body: { name: 'API Test User', email: 'api-test@example.com', password: 'TestPass123' },
  })).response.status, 409);
  assert.equal((await request('/auth/register', {
    method: 'POST',
    body: { name: 'API Test User', email: 'API-TEST@example.com', password: 'TestPass123' },
  })).response.status, 409);

  const concurrentRegistrations = await Promise.all([
    request('/auth/register', {
      method: 'POST',
      body: { name: 'Concurrent User', email: 'concurrent@example.com', password: 'TestPass123' },
    }),
    request('/auth/register', {
      method: 'POST',
      body: { name: 'Concurrent User', email: 'concurrent@example.com', password: 'TestPass123' },
    }),
  ]);
  assert.deepEqual(
    concurrentRegistrations.map(({ response }) => response.status).sort(),
    [201, 409]
  );

  assert.equal((await request('/auth/login', {
    method: 'POST',
    body: { email: 'not-registered@example.com', password: 'TestPass123' },
  })).response.status, 401);
  assert.equal((await request('/auth/login', {
    method: 'POST',
    body: {},
  })).response.status, 400);
  assert.equal((await request('/auth/login', {
    method: 'POST',
    body: { email: 'api-test@example.com', password: '' },
  })).response.status, 400);

  const login = await request('/auth/login', {
    method: 'POST',
    body: { email: 'api-test@example.com', password: 'TestPass123' },
  });
  assert.equal(login.response.status, 200);
  assert.ok(login.data.token);
  const claims = jwt.verify(login.data.token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  assert.ok(claims.exp > claims.iat);
  assert.deepEqual(Object.keys(login.data.user).sort(), ['email', 'id', 'name']);
  assert.equal(claims.password_hash, undefined);
  assert.equal((await request('/auth/login', {
    method: 'POST',
    body: { email: 'api-test@example.com', password: 'wrong-password' },
  })).response.status, 401);

  const token = login.data.token;
  assert.equal((await request('/cart', { token: 'invalid-token' })).response.status, 401);
  const addCart = await request('/cart', {
    method: 'POST',
    token,
    body: { productId: products[0].id, qty: 2, size: 'M', color: 'White' },
  });
  assert.equal(addCart.response.status, 201);
  assert.equal(addCart.data.total, products[0].price * 2);
  const cartItemId = addCart.data.items[0].id;
  const updateCart = await request(`/cart/${cartItemId}`, {
    method: 'PATCH',
    token,
    body: { qty: 3 },
  });
  assert.equal(updateCart.response.status, 200);
  assert.equal(updateCart.data.items[0].qty, 3);
  assert.equal((await request('/cart', {
    method: 'POST',
    token,
    body: { productId: products[0].id, qty: 99, size: 'M', color: 'White' },
  })).response.status, 400);
  const removeCartItem = await request(`/cart/${cartItemId}`, { method: 'DELETE', token });
  assert.equal(removeCartItem.response.status, 200);
  assert.equal(removeCartItem.data.items.length, 0);

  const wishlist = await request('/wishlist', {
    method: 'POST',
    token,
    body: { productId: products[0].id },
  });
  assert.equal(wishlist.response.status, 201);
  assert.equal(wishlist.data.productIds[0], products[0].id);
  const savedWishlist = await request('/wishlist', { token });
  assert.equal(savedWishlist.response.status, 200);
  assert.equal(savedWishlist.data.items[0].title, products[0].title);
  const removeWishlistItem = await request(`/wishlist/${products[0].id}`, {
    method: 'DELETE',
    token,
  });
  assert.equal(removeWishlistItem.response.status, 200);
  assert.deepEqual(removeWishlistItem.data.productIds, []);

  const clearCartSeed = await request('/cart', {
    method: 'POST',
    token,
    body: { productId: products[0].id, qty: 1, size: 'S', color: 'White' },
  });
  assert.equal(clearCartSeed.response.status, 201);
  const clearedCart = await request('/cart', { method: 'DELETE', token });
  assert.equal(clearedCart.response.status, 200);
  assert.equal(clearedCart.data.items.length, 0);

  const orderCartSeed = await request('/cart', {
    method: 'POST',
    token,
    body: { productId: products[0].id, qty: 2, size: 'M', color: 'White' },
  });
  assert.equal(orderCartSeed.response.status, 201);
  const shipping = {
    name: 'API Test User',
    address: '1 Test Street',
    city: 'Pune',
    state: 'Maharashtra',
    pincode: '411001',
    phone: '9876543210',
  };
  assert.equal((await request('/orders', { method: 'POST', token, body: { shipping: {} } })).response.status, 400);
  const placedOrder = await request('/orders', {
    method: 'POST',
    token,
    body: { promoCode: 'LOOM10', shipping },
  });
  assert.equal(placedOrder.response.status, 201);
  assert.match(placedOrder.data.orderNumber, /^LOM-ORD-[A-F0-9]+$/);
  assert.equal(placedOrder.data.items[0].qty, 2);
  assert.equal(placedOrder.data.total, Number((products[0].price * 2 * 0.9).toFixed(2)));
  assert.equal((await request('/orders')).response.status, 401);
  const orderHistory = await request('/orders', { token });
  assert.equal(orderHistory.response.status, 200);
  assert.equal(orderHistory.data[0].orderNumber, placedOrder.data.orderNumber);
  const orderDetails = await request(`/orders/${placedOrder.data.id}`, { token });
  assert.equal(orderDetails.response.status, 200);
  assert.equal(orderDetails.data.items[0].qty, 2);
  const cartAfterOrder = await request('/cart', { token });
  assert.equal(cartAfterOrder.response.status, 200);
  assert.equal(cartAfterOrder.data.items.length, 0);

  const secondUser = await request('/auth/register', {
    method: 'POST',
    body: { name: 'Second User', email: 'second-user@example.com', password: 'TestPass123' },
  });
  const secondUserHistory = await request('/orders', { token: secondUser.data.token });
  assert.equal(secondUserHistory.response.status, 200);
  assert.equal(secondUserHistory.data.length, 0);
  const privateOrder = await request(`/orders/${placedOrder.data.id}`, {
    token: secondUser.data.token,
  });
  assert.equal(privateOrder.response.status, 404);
});
