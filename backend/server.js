import { config } from './config/env.js';
import { db, seedProducts } from './database/database.js';
import products from '../src/data/products.js';
import app from './app.js';

seedProducts(products);

const server = app.listen(config.port, () => {
  console.log(`Loomora API listening on http://localhost:${config.port}`);
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
