import { Link } from 'react-router-dom';
import { useShop } from '../context/ShopContext.jsx';

export default function CompareBar() {
  const { compareCount } = useShop();
  if (!compareCount) return null;

  return (
    <aside
      role="status"
      aria-label="Product comparison"
      style={{
        position: 'fixed',
        zIndex: 90,
        left: '50%',
        bottom: 'var(--space-4)',
        transform: 'translateX(-50%)',
        width: 'min(440px, calc(100% - 2rem))',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 'var(--space-3)',
        padding: 'var(--space-3) var(--space-4)',
        background: 'var(--color-white)',
        border: '1px solid var(--color-border)',
        borderRadius: 'var(--radius-md)',
        boxShadow: 'var(--shadow-md)',
      }}
    >
      <span>{compareCount} of 3 products selected</span>
      <Link to="/compare" className="btn btn-primary btn-sm">Compare now</Link>
    </aside>
  );
}
