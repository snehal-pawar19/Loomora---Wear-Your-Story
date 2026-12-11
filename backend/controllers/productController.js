import { db, mapProduct } from '../database/database.js';

export function getProducts(_req, res) {
  const products = db.prepare('SELECT * FROM products ORDER BY id').all().map(mapProduct);
  return res.json(products);
}

export function getProduct(req, res) {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    return res.status(400).json({ error: 'Product ID must be a positive integer.' });
  }
  const product = mapProduct(db.prepare('SELECT * FROM products WHERE id = ?').get(id));
  if (!product) return res.status(404).json({ error: 'Product not found.' });
  return res.json(product);
}
