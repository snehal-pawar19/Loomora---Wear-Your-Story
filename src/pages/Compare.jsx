import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeftRight } from 'lucide-react';
import { EmptyState } from '../components/Navname.jsx';
import { useShop } from '../context/ShopContext.jsx';
import { safeImgSrc } from '../utils/imageUtils.js';

function formatCategory(category) {
  return category
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function Compare() {
  const { compareProducts, removeFromCompare, addToCart, showToast } = useShop();
  const navigate = useNavigate();

  function handleAddToCart(product) {
    const needsSize = product.sizes && product.sizes.length > 0 && product.sizes[0] !== 'One Size';
    if (needsSize) {
      navigate(`/products/${product.id}`);
      showToast('Select Size', 'Please choose a size on the product page.', 'info');
      return;
    }
    addToCart(product, 'One Size', (product.colors && product.colors[0]) || null, 1);
  }

  if (!compareProducts.length) {
    return (
      <div className="container" style={{ padding: '4rem 0' }}>
        <EmptyState
          icon={<ArrowLeftRight size={36} />}
          title="No products to compare"
          message="Choose Compare on up to three product cards to see their details side by side."
          actionLabel="Discover Products"
          actionHref="/products"
        />
      </div>
    );
  }

  const rows = [
    { label: 'Price', value: (product) => `$${product.price}` },
    { label: 'Category', value: (product) => formatCategory(product.category) },
    { label: 'Colours', value: (product) => product.colors?.length ? product.colors.join(', ') : 'Not listed' },
    { label: 'Available sizes', value: (product) => product.sizes?.length ? product.sizes.join(', ') : 'Not listed' },
  ];

  return (
    <div className="container" style={{ padding: '2rem 0 5rem' }}>
      <div className="section-header">
        <div>
          <h1>Compare Products</h1>
          <p className="section-subtitle">{compareProducts.length} of 3 products selected</p>
        </div>
      </div>

      <div style={{ overflowX: 'auto', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)' }}>
        <table style={{ width: '100%', minWidth: 680, borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr>
              <th scope="col" style={{ width: 150, padding: 'var(--space-4)', borderBottom: '1px solid var(--color-border)' }}>
                Product details
              </th>
              {compareProducts.map((product) => (
                <th key={product.id} scope="col" style={{ minWidth: 175, padding: 'var(--space-4)', verticalAlign: 'top', borderBottom: '1px solid var(--color-border)' }}>
                  <Link to={`/products/${product.id}`}>
                    <img
                      src={safeImgSrc(product.image)}
                      alt={`${product.brand} ${product.title}`}
                      onError={(event) => {
                        event.currentTarget.onerror = null;
                        event.currentTarget.src = '/fallback-product.jpg';
                      }}
                      style={{ width: 120, height: 150, objectFit: 'cover', borderRadius: 'var(--radius-sm)', marginBottom: 'var(--space-2)' }}
                    />
                  </Link>
                  <Link to={`/products/${product.id}`} style={{ display: 'block', marginBottom: 'var(--space-2)' }}>
                    {product.title}
                  </Link>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => removeFromCompare(product.id)}
                    aria-label={`Remove ${product.title} from comparison`}
                  >
                    Remove
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label}>
                <th scope="row" style={{ padding: 'var(--space-4)', borderBottom: '1px solid var(--color-border)' }}>{row.label}</th>
                {compareProducts.map((product) => (
                  <td key={product.id} style={{ padding: 'var(--space-4)', verticalAlign: 'top', borderBottom: '1px solid var(--color-border)' }}>
                    {row.value(product)}
                  </td>
                ))}
              </tr>
            ))}
            <tr>
              <th scope="row" style={{ padding: 'var(--space-4)' }}>Actions</th>
              {compareProducts.map((product) => (
                <td key={product.id} style={{ padding: 'var(--space-4)', verticalAlign: 'top' }}>
                  <Link to={`/products/${product.id}`} className="btn btn-secondary btn-sm" style={{ width: '100%', marginBottom: 'var(--space-2)' }}>
                    View Product
                  </Link>
                  <button type="button" className="btn btn-primary btn-sm" style={{ width: '100%' }} onClick={() => handleAddToCart(product)}>
                    Add to Cart
                  </button>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
