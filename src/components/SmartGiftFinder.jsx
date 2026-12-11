import { useState } from 'react';
import { Gift } from 'lucide-react';
import ProductCard from './ProductCard.jsx';

const recipientCategories = {
  Friend: ['beauty', 'bags', 'jewellery', 'accessories', 'home-living', 'footwear'],
  Partner: ['jewellery', 'dresses', 'sarees', 'kurtas', 'bags', 'beauty', 'accessories'],
  Family: ['home-living', 'beauty', 'kids', 'men', 'women', 'footwear', 'bags', 'accessories'],
};

const occasionCategories = {
  Birthday: ['beauty', 'accessories', 'bags', 'jewellery', 'home-living'],
  Anniversary: ['jewellery', 'dresses', 'sarees', 'bags', 'beauty', 'kurtas'],
  Wedding: ['jewellery', 'sarees', 'kurtas', 'dresses', 'home-living'],
  Festival: ['kurtas', 'sarees', 'jewellery', 'accessories', 'beauty', 'home-living', 'dresses', 'bags'],
};

const budgets = {
  'Under ₹500': { min: 0, max: 499 },
  '₹500–₹1000': { min: 500, max: 1000 },
  '₹1000–₹2000': { min: 1001, max: 2000 },
  'Above ₹2000': { min: 2001, max: Infinity },
};

function isWithinBudget(price, budget) {
  return price >= budget.min && price <= budget.max;
}

function priceDistance(price, budget) {
  if (price < budget.min) return budget.min - price;
  if (price > budget.max) return price - budget.max;
  return 0;
}

function rankGift(product, recipient, occasion) {
  const recipientMatch = recipientCategories[recipient].includes(product.category);
  const occasionMatch = occasionCategories[occasion].includes(product.category);

  return {
    product,
    exactMatch: recipientMatch && occasionMatch,
    relevance: Number(recipientMatch) + Number(occasionMatch),
  };
}

function getGiftRecommendations(catalogue, recipient, occasion, budgetLabel) {
  const budget = budgets[budgetLabel];
  const inBudget = catalogue.filter((product) => isWithinBudget(product.price, budget));
  const rankedInBudget = inBudget
    .map((product) => rankGift(product, recipient, occasion))
    .sort((a, b) => b.relevance - a.relevance
      || b.product.rating - a.product.rating
      || b.product.reviewCount - a.product.reviewCount);
  const exactMatches = rankedInBudget.filter((item) => item.exactMatch);
  const nearestProducts = [...catalogue]
    .filter((product) => !inBudget.some((candidate) => candidate.id === product.id))
    .sort((a, b) => priceDistance(a.price, budget) - priceDistance(b.price, budget)
      || rankGift(b, recipient, occasion).relevance - rankGift(a, recipient, occasion).relevance
      || b.rating - a.rating);
  const ordered = [
    ...exactMatches,
    ...rankedInBudget.filter((item) => !item.exactMatch),
    ...nearestProducts.map((product) => rankGift(product, recipient, occasion)),
  ];
  const uniqueProducts = [...new Map(ordered.map((item) => [item.product.id, item.product])).values()];

  let fallbackMessage = '';
  if (inBudget.length === 0) {
    fallbackMessage = 'No catalogue gifts fall within this budget, so these are the closest-priced available ideas.';
  } else if (exactMatches.length === 0) {
    fallbackMessage = 'No exact recipient-and-occasion category matches were found in this budget. Here are the closest catalogue picks.';
  } else if (exactMatches.length < 3) {
    fallbackMessage = 'A few close category matches are included to give you more options in this budget.';
  }

  return {
    products: uniqueProducts.slice(0, 4),
    fallbackMessage,
  };
}

export default function SmartGiftFinder({ products }) {
  const [recipient, setRecipient] = useState('Friend');
  const [occasion, setOccasion] = useState('Birthday');
  const [budget, setBudget] = useState('Under ₹500');
  const [recommendations, setRecommendations] = useState(null);

  function handleSubmit(event) {
    event.preventDefault();
    setRecommendations(getGiftRecommendations(products, recipient, occasion, budget));
  }

  return (
    <section className="section container" aria-labelledby="gift-finder-title">
      <div className="section-header">
        <div>
          <p style={{ color: 'var(--color-accent)', fontSize: 13, fontWeight: 600, letterSpacing: '.1em', textTransform: 'uppercase' }}>
            <Gift size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 6 }} />
            Loomora Smart Gift Finder
          </p>
          <h2 id="gift-finder-title">Find a Gift They’ll Love</h2>
          <p className="section-subtitle">A thoughtful pick from the Loomora catalogue, matched to your recipient, occasion, and budget.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'end', gap: 'var(--space-4)', marginBottom: 'var(--space-5)' }}>
          <div style={{ flex: '1 1 200px' }}>
            <label htmlFor="gift-recipient" style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 'var(--space-2)' }}>
              Who is the gift for?
            </label>
            <select id="gift-recipient" className="form-input" value={recipient} onChange={(event) => setRecipient(event.target.value)}>
              {Object.keys(recipientCategories).map((option) => <option key={option}>{option}</option>)}
            </select>
          </div>
          <div style={{ flex: '1 1 200px' }}>
            <label htmlFor="gift-occasion" style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 'var(--space-2)' }}>
              Occasion
            </label>
            <select id="gift-occasion" className="form-input" value={occasion} onChange={(event) => setOccasion(event.target.value)}>
              {Object.keys(occasionCategories).map((option) => <option key={option}>{option}</option>)}
            </select>
          </div>
          <div style={{ flex: '1 1 200px' }}>
            <label htmlFor="gift-budget" style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 'var(--space-2)' }}>
              Budget
            </label>
            <select id="gift-budget" className="form-input" value={budget} onChange={(event) => setBudget(event.target.value)}>
              {Object.keys(budgets).map((option) => <option key={option}>{option}</option>)}
            </select>
          </div>
          <button type="submit" className="btn btn-primary">Find a Gift</button>
        </div>
      </form>

      {recommendations && (
        <div aria-live="polite">
          <div className="section-header">
            <div>
              <h3>Gift ideas for {recipient} · {occasion}</h3>
              <p className="section-subtitle">Selected budget: {budget}</p>
              {recommendations.fallbackMessage && (
                <p className="section-subtitle" style={{ marginTop: 'var(--space-2)' }}>
                  {recommendations.fallbackMessage}
                </p>
              )}
            </div>
          </div>
          <div className="product-grid">
            {recommendations.products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                addButtonLabel="Add to Cart"
                showViewProduct
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
