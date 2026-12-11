import { createContext, useContext, useState, useEffect, useMemo } from 'react';
import products from '../data/products.js';
import api, { getApiError, setAuthToken } from '../services/api.js';

const ShopContext = createContext(null);

export function ShopProvider({ children }) {
  function getInitialLocal(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  const [cart, setCart] = useState(() => getInitialLocal('loomora_cart', []));
  const [wishlist, setWishlist] = useState(() => getInitialLocal('loomora_wishlist', []));
  const [compareIds, setCompareIds] = useState(() => {
    const stored = getInitialLocal('loomora_compare', []);
    return Array.isArray(stored)
      ? [...new Set(stored.filter((id) => products.some((product) => product.id === id)))].slice(0, 3)
      : [];
  });
  const [auth, setAuth] = useState(() => {
    const stored = getInitialLocal('loomora_auth', {});
    if (stored.token) {
      setAuthToken(stored.token);
      return stored;
    }
    setAuthToken(null);
    return { isLoggedIn: false, userName: '', email: '', token: null };
  });
  const [promo, setPromo] = useState(() => getInitialLocal('loomora_promo', { code: null, percent: 0 }));
  const [toast, setToast] = useState({ visible: false, type: 'info', title: '', message: '' });

  function showToast(title, message, type = 'success') {
    setToast({ visible: true, type, title, message });
    setTimeout(() => {
      setToast({ visible: false, type: 'info', title: '', message: '' });
    }, 3000);
  }

  function hideToast() {
    setToast({ visible: false, type: 'info', title: '', message: '' });
  }

  function applyRemoteCart(remoteCart) {
    setCart(remoteCart.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      qty: item.qty,
      size: item.size,
      color: item.color,
    })));
  }

  function showApiError(title, error) {
    showToast(title, getApiError(error), 'error');
  }

  function addToCart(product, size, color, qty = 1) {
    const needsSize = product.sizes && product.sizes.length > 0 && product.sizes[0] !== 'One Size';
    if (needsSize && !size) {
      showToast('Size Required', 'Please select a size before adding to cart.', 'error');
      return;
    }

    if (auth.token) {
      api.post('/cart', { productId: product.id, qty, size: size || '', color: color || '' })
        .then(({ data }) => applyRemoteCart(data))
        .then(() => showToast('Added to Cart', `${product.title} has been added to your cart.`, 'success'))
        .catch((error) => showApiError('Could not update cart', error));
      return;
    }

    setCart((prev) => {
      const existingIdx = prev.findIndex(
        (item) => item.productId === product.id && item.size === size && item.color === color
      );
      if (existingIdx >= 0) {
        const updated = [...prev];
        updated[existingIdx] = { ...updated[existingIdx], qty: updated[existingIdx].qty + qty };
        return updated;
      }
      return [...prev, { productId: product.id, qty, size, color }];
    });
    showToast('Added to Cart', `${product.title} has been added to your cart.`, 'success');
  }

  function removeFromCart(productId, size, color) {
    if (auth.token) {
      const item = cart.find((entry) =>
        entry.productId === productId && entry.size === size && entry.color === color
      );
      if (item && item.id) {
        api.delete(`/cart/${item.id}`)
          .then(({ data }) => applyRemoteCart(data))
          .catch((error) => showApiError('Could not update cart', error));
        return;
      }
    }
    setCart((prev) =>
      prev.filter(
        (item) =>
          !(item.productId === productId && item.size === size && item.color === color)
      )
    );
  }

  function updateQuantity(productId, size, color, newQty) {
    if (newQty <= 0) {
      removeFromCart(productId, size, color);
      return;
    }
    if (auth.token) {
      const item = cart.find((entry) =>
        entry.productId === productId && entry.size === size && entry.color === color
      );
      if (item && item.id) {
        api.patch(`/cart/${item.id}`, { qty: newQty })
          .then(({ data }) => applyRemoteCart(data))
          .catch((error) => showApiError('Could not update cart', error));
        return;
      }
    }
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId && item.size === size && item.color === color
          ? { ...item, qty: newQty }
          : item
      )
    );
  }

  async function clearCart() {
    if (auth.token) {
      try {
        const { data } = await api.delete('/cart');
        applyRemoteCart(data);
      } catch (error) {
        showApiError('Could not clear cart', error);
        return;
      }
    } else {
      setCart([]);
    }
    setPromo({ code: null, percent: 0 });
  }

  function toggleWishlist(productId) {
    if (auth.token) {
      const isSaved = wishlist.includes(productId);
      const request = isSaved
        ? api.delete(`/wishlist/${encodeURIComponent(productId)}`)
        : api.post('/wishlist', { productId });
      request
        .then(({ data }) => setWishlist(data.productIds))
        .then(() => showToast(
          isSaved ? 'Removed from Wishlist' : 'Added to Wishlist',
          isSaved ? 'Item has been removed from your wishlist.' : 'Item has been added to your wishlist.',
          'success'
        ))
        .catch((error) => showApiError('Could not update wishlist', error));
      return;
    }

    setWishlist((prev) => {
      if (prev.includes(productId)) {
        showToast('Removed from Wishlist', 'Item has been removed from your wishlist.', 'success');
        return prev.filter((id) => id !== productId);
      } else {
        showToast('Added to Wishlist', 'Item has been added to your wishlist.', 'success');
        return [...prev, productId];
      }
    });
  }

  function isInWishlist(productId) {
    return wishlist.includes(productId);
  }

  function toggleCompare(productId) {
    if (compareIds.includes(productId)) {
      setCompareIds((current) => current.filter((id) => id !== productId));
      return;
    }
    if (compareIds.length >= 3) {
      showToast('Compare limit reached', 'You can compare up to 3 products at a time.', 'info');
      return;
    }
    setCompareIds((current) => [...current, productId]);
  }

  function removeFromCompare(productId) {
    setCompareIds((current) => current.filter((id) => id !== productId));
  }

  function isInCompare(productId) {
    return compareIds.includes(productId);
  }

  async function login(user, isRegistration = false) {
    const guestCart = auth.token ? [] : cart;
    const guestWishlist = auth.token ? [] : wishlist;
    setAuthToken(user.token);
    try {
      for (const item of guestCart) {
        await api.post('/cart', {
          productId: item.productId,
          qty: item.qty,
          size: item.size || '',
          color: item.color || '',
        });
      }
      for (const productId of guestWishlist) {
        await api.post('/wishlist', { productId });
      }
      const [remoteCart, remoteWishlist] = await Promise.all([
        api.get('/cart'),
        api.get('/wishlist'),
      ]);
      applyRemoteCart(remoteCart.data);
      setWishlist(remoteWishlist.data.productIds);
      setAuth({
        isLoggedIn: true,
        userName: user.name,
        email: user.email,
        token: user.token,
      });
      showToast(
        isRegistration ? 'Account Created' : 'Welcome Back',
        `Hello ${user.name}, you are now logged in.`,
        'success'
      );
    } catch (error) {
      setAuthToken(null);
      throw error;
    }
  }

  function logout() {
    setAuthToken(null);
    setAuth({ isLoggedIn: false, userName: '', email: '', token: null });
    setCart([]);
    setWishlist([]);
    showToast('Logged Out', 'You have been successfully logged out.', 'success');
  }

  function applyPromo(code) {
    if (code.trim().toUpperCase() === 'LOOM10') {
      setPromo({ code: 'LOOM10', percent: 10 });
      showToast('Promo Applied', '10% discount has been applied to your order.', 'success');
    } else {
      showToast('Invalid Promo', 'The promo code you entered is invalid.', 'error');
    }
  }

  const productsMap = useMemo(
    () => Object.fromEntries(products.map((p) => [p.id, p])),
    []
  );

  const compareProducts = useMemo(
    () => compareIds.map((id) => productsMap[id]).filter(Boolean),
    [compareIds, productsMap]
  );

  const cartItems = useMemo(
    () =>
      cart
        .map((ci) => {
          const p = productsMap[ci.productId];
          return p
            ? { ...ci, product: p, lineTotal: p.price * ci.qty }
            : null;
        })
        .filter(Boolean),
    [cart, productsMap]
  );

  const cartCount = useMemo(
    () => cart.reduce((s, c) => s + c.qty, 0),
    [cart]
  );

  const wishlistCount = useMemo(() => wishlist.length, [wishlist]);

  const subtotal = useMemo(
    () => cartItems.reduce((s, i) => s + i.lineTotal, 0),
    [cartItems]
  );

  const discountAmt = useMemo(
    () => +(subtotal * (promo.percent || 0) / 100).toFixed(2),
    [subtotal, promo]
  );

  const deliveryFee = useMemo(
    () => (subtotal > 99 || subtotal === 0 ? 0 : 5),
    [subtotal]
  );

  const total = useMemo(
    () => +(subtotal - discountAmt + deliveryFee).toFixed(2),
    [subtotal, discountAmt, deliveryFee]
  );

  useEffect(() => {
    try {
      localStorage.setItem('loomora_cart', JSON.stringify(cart));
    } catch (_err) {
      /* localStorage unavailable — silently ignore */
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem('loomora_wishlist', JSON.stringify(wishlist));
    } catch (_err) {
      /* localStorage unavailable — silently ignore */
    }
  }, [wishlist]);

  useEffect(() => {
    try {
      localStorage.setItem('loomora_compare', JSON.stringify(compareIds));
    } catch (_err) {
      /* localStorage unavailable — silently ignore */
    }
  }, [compareIds]);

  useEffect(() => {
    try {
      localStorage.setItem('loomora_auth', JSON.stringify(auth));
    } catch (_err) {
      /* localStorage unavailable — silently ignore */
    }
  }, [auth]);

  useEffect(() => {
    try {
      localStorage.setItem('loomora_promo', JSON.stringify(promo));
    } catch (_err) {
      /* localStorage unavailable — silently ignore */
    }
  }, [promo]);

  useEffect(() => {
    setAuthToken(auth.token);
    if (!auth.token) return;
    Promise.all([api.get('/cart'), api.get('/wishlist')])
      .then(([remoteCart, remoteWishlist]) => {
        setCart(remoteCart.data.items.map((item) => ({
          id: item.id,
          productId: item.productId,
          qty: item.qty,
          size: item.size,
          color: item.color,
        })));
        setWishlist(remoteWishlist.data.productIds);
      })
      .catch((error) => {
        setAuthToken(null);
        setAuth({ isLoggedIn: false, userName: '', email: '', token: null });
        setCart([]);
        setWishlist([]);
        setToast({
          visible: true,
          type: 'error',
          title: 'Session expired',
          message: getApiError(error),
        });
      });
  }, [auth.token]);

  const value = {
    cartItems,
    cartCount,
    wishlist,
    wishlistCount,
    compareIds,
    compareProducts,
    compareCount: compareIds.length,
    auth,
    promo,
    toast,
    subtotal,
    discountAmt,
    deliveryFee,
    total,
    showToast,
    hideToast,
    addToCart,
    removeFromCart,
    updateQuantity,
    clearCart,
    toggleWishlist,
    isInWishlist,
    toggleCompare,
    removeFromCompare,
    isInCompare,
    login,
    logout,
    applyPromo,
  };

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useShop() {
  const ctx = useContext(ShopContext);
  if (ctx === null) {
    throw new Error('useShop must be used within ShopProvider');
  }
  return ctx;
}
