import Database from 'better-sqlite3';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config/env.js';

const backendDirectory = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const databasePath = isAbsolute(config.databasePath)
  ? config.databasePath
  : resolve(backendDirectory, config.databasePath);

mkdirSync(dirname(databasePath), { recursive: true });

export const db = new Database(databasePath);
db.pragma('foreign_keys = ON');
db.pragma('journal_mode = WAL');
db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));

export function seedProducts(products) {
  const insert = db.prepare(`
    INSERT INTO products (
      id, name, brand, title, category, gender, price, original_price, discount,
      rating, review_count, sizes, colors, description, image, images, is_new, is_trending
    ) VALUES (
      @id, @name, @brand, @title, @category, @gender, @price, @originalPrice, @discount,
      @rating, @reviewCount, @sizes, @colors, @description, @image, @images, @isNew, @isTrending
    )
    ON CONFLICT(id) DO NOTHING
  `);
  const seed = db.transaction((items) => {
    for (const product of items) {
      insert.run({
        ...product,
        sizes: JSON.stringify(product.sizes || []),
        colors: JSON.stringify(product.colors || []),
        images: JSON.stringify(product.images || []),
        isNew: product.isNew ? 1 : 0,
        isTrending: product.isTrending ? 1 : 0,
      });
    }
  });
  seed(products);
}

export function mapProduct(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    brand: row.brand,
    title: row.title,
    category: row.category,
    gender: row.gender,
    price: row.price,
    originalPrice: row.original_price,
    discount: row.discount,
    rating: row.rating,
    reviewCount: row.review_count,
    sizes: JSON.parse(row.sizes),
    colors: JSON.parse(row.colors),
    description: row.description,
    image: row.image,
    images: JSON.parse(row.images),
    isNew: Boolean(row.is_new),
    isTrending: Boolean(row.is_trending),
  };
}

export function closeDatabase() {
  db.close();
}
