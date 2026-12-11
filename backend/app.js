import express from 'express';
import cors from 'cors';
import { config } from './config/env.js';
import { db } from './database/database.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import apiRoutes from './routes/api.js';

const app = express();
app.disable('x-powered-by');
app.use(cors({
  origin(origin, callback) {
    if (!origin || config.frontendOrigins.includes(origin)) return callback(null, true);
    const error = new Error('Origin is not allowed by CORS.');
    error.status = 403;
    return callback(error);
  },
}));
app.use(express.json({ limit: '20kb' }));
app.get('/api/health', (_req, res) => {
  db.prepare('SELECT 1').get();
  return res.json({ success: true, message: 'Loomora backend is running' });
});
app.use('/api', apiRoutes);
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
