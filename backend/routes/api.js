import { Router } from 'express';
import { asyncHandler, requireAuth } from '../middleware/auth.js';
import { login, register } from '../controllers/authController.js';
import { getProduct, getProducts } from '../controllers/productController.js';
import {
  addCartItem,
  addWishlistItem,
  clearCart,
  placeOrder,
  readCart,
  readOrderById,
  readOrders,
  readWishlist,
  removeCartItem,
  removeWishlistItem,
  updateCartItem,
} from '../controllers/shopController.js';

const router = Router();

router.get('/products', getProducts);
router.get('/products/:id', getProduct);
router.post('/auth/register', asyncHandler(register));
router.post('/auth/login', asyncHandler(login));

router.use('/cart', requireAuth);
router.get('/cart', readCart);
router.post('/cart', addCartItem);
router.patch('/cart/:id', updateCartItem);
router.delete('/cart/:id', removeCartItem);
router.delete('/cart', clearCart);

router.use('/wishlist', requireAuth);
router.get('/wishlist', readWishlist);
router.post('/wishlist', addWishlistItem);
router.delete('/wishlist/:productId', removeWishlistItem);

router.use('/orders', requireAuth);
router.get('/orders', readOrders);
router.get('/orders/:id', readOrderById);
router.post('/orders', placeOrder);

export default router;
