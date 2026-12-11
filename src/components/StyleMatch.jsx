import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import ProductCard from './ProductCard.jsx';

const styleKeywords = {
  Elegant: ['elegant', 'silk', 'tailored', 'wool', 'structured', 'dress', 'leather', 'gold', 'embroidered', 'saree'],
  Casual: ['casual', 'cotton', 'linen', 'denim', 'sneaker', 'tee', 'shorts', 'relaxed', 'everyday'],
  Trendy: ['trendy', 'oversized', 'graphic', 'wide leg', 'cropped', 'vintage', 'relaxed', 'pleated', 'sunglasses'],
  Traditional: ['traditional', 'handloom', 'handblock', 'embroidered', 'kurta', 'saree', 'woven', 'silk'],
};

const occasionKeywords = {
  Casual: ['casual', 'cotton', 'linen', 'denim', 'sneaker', 'tee', 'shorts', 'relaxed', 'everyday'],
  Party: ['party', 'festive', 'satin', 'sequin', 'evening', 'embroidered', 'silk', 'dress', 'jewellery'],
  Office: ['office', 'tailored', 'blazer', 'trouser', 'shirt', 'structured', 'formal', 'leather'],
  Wedding: ['wedding', 'saree', 'silk', 'embroidered', 'festive', 'traditional', 'elegant', 'kurta', 'jewellery'],
};

const colourKeywords = {
  Pastel: ['blush', 'pink', 'sage', 'butter', 'soft', 'champagne', 'mint', 'coral', 'ivory'],
  Dark: ['black', 'charcoal', 'navy', 'indigo', 'maroon', 'chestnut', 'dark'],
  Neutral: ['black', 'white', 'ivory', 'cream', 'sand', 'stone', 'camel', 'oatmeal', 'natural', 'khaki', 'tan'],
  Bright: ['red', 'terracotta', 'gold', 'sky', 'teal', 'rainbow', 'green', 'rust', 'coral', 'primary'],
};

const fallbackColours = {
  Pastel: ['Blush', 'Sage', 'Soft Pink', 'Ivory', 'Coral'],
  Dark: ['Black', 'Charcoal', 'Navy', 'Indigo', 'Maroon'],
  Neutral: ['White', 'Sand', 'Stone', 'Camel', 'Oatmeal'],
  Bright: ['Red', 'Terracotta', 'Gold', 'Teal', 'Green'],
};

const fitKeywords = {
  Slim: ['slim', 'fitted', 'tailored', 'narrow', 'tapered'],
  Regular: ['classic', 'regular', 'straight', 'cotton', 'versatile'],
  Relaxed: ['relaxed', 'oversized', 'wide leg', 'easy', 'loose'],
  Oversized: ['oversized', 'relaxed', 'wide leg', 'loose', 'layer'],
};

const clothingCategories = new Set([
  'men', 'women', 'kurtas', 'sarees', 'dresses', 'shirts', 't-shirts', 'jeans', 'trousers',
]);
const accessoryCategories = new Set(['bags', 'accessories']);

function keywordScore(product, keywords) {
  const text = `${product.title || ''} ${product.category || ''} ${product.description || ''}`.toLowerCase();
  return keywords.reduce((score, keyword) => score + (text.includes(keyword) ? 1 : 0), 0);
}

function colourScore(product, colour) {
  return (product.colors || []).filter((productColour) => (
    colourKeywords[colour].some((keyword) => productColour.toLowerCase().includes(keyword))
  )).length;
}

function scoreProduct(product, preferences) {
  const occasion = keywordScore(product, occasionKeywords[preferences.occasion]);
  const style = keywordScore(product, styleKeywords[preferences.style]);
  const fit = keywordScore(product, fitKeywords[preferences.fit]);
  const colour = colourScore(product, preferences.colour);

  return {
    product,
    exactMatch: occasion > 0 && style > 0 && fit > 0 && colour > 0,
    score: occasion * 2 + style * 2 + fit + colour * 2,
  };
}

function rankProducts(products, preferences) {
  return products
    .map((product) => scoreProduct(product, preferences))
    .sort((a, b) => b.score - a.score
      || Number(b.product.isTrending) - Number(a.product.isTrending)
      || b.product.rating - a.product.rating
      || b.product.reviewCount - a.product.reviewCount);
}

function getRecommendations(catalogue, preferences) {
  const rankedClothing = rankProducts(
    catalogue.filter((product) => clothingCategories.has(product.category)),
    preferences
  );
  const exactClothing = rankedClothing.filter((item) => item.exactMatch);
  const rankedFootwear = rankProducts(
    catalogue.filter((product) => product.category === 'footwear'),
    preferences
  );
  const rankedJewellery = rankProducts(
    catalogue.filter((product) => product.category === 'jewellery'),
    preferences
  );
  const rankedAccessories = rankProducts(
    catalogue.filter((product) => accessoryCategories.has(product.category)),
    preferences
  );
  const clothingOrder = exactClothing.length
    ? [...exactClothing, ...rankedClothing.filter((item) => !item.exactMatch)]
    : rankedClothing;

  return {
    clothing: clothingOrder.slice(0, 3).map((item) => item.product),
    footwear: rankedFootwear.slice(0, 2).map((item) => item.product),
    jewellery: rankedJewellery.slice(0, 2).map((item) => item.product),
    accessories: rankedAccessories.slice(0, 2).map((item) => item.product),
    hasExactMatches: exactClothing.length > 0,
  };
}

function RecommendationGroup({ title, products }) {
  if (!products.length) return null;

  return (
    <section style={{ marginTop: 'var(--space-6)' }}>
      <div className="section-header">
        <div>
          <h3>{title}</h3>
        </div>
      </div>
      <div className="product-grid">
        {products.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            addButtonLabel="Add to Cart"
            showViewProduct
          />
        ))}
      </div>
    </section>
  );
}

export default function StyleMatch({ products }) {
  const [fit, setFit] = useState('Regular');
  const [colour, setColour] = useState('Neutral');
  const [occasion, setOccasion] = useState('Casual');
  const [style, setStyle] = useState('Casual');
  const [recommendations, setRecommendations] = useState(null);

  function handleSubmit(event) {
    event.preventDefault();
    const preferences = { fit, colour, occasion, style };
    setRecommendations({
      ...getRecommendations(products, preferences),
      preferences,
    });
  }

  const recommendedProducts = recommendations
    ? [
      ...recommendations.clothing,
      ...recommendations.footwear,
      ...recommendations.jewellery,
      ...recommendations.accessories,
    ]
    : [];
  const matchedColours = recommendations
    ? [...new Set(recommendedProducts.flatMap((product) => product.colors || [])
      .filter((productColour) => colourKeywords[recommendations.preferences.colour]
        .some((keyword) => productColour.toLowerCase().includes(keyword))))]
    : [];
  const palette = matchedColours.length
    ? matchedColours.slice(0, 5)
    : recommendations
      ? fallbackColours[recommendations.preferences.colour]
      : [];
  const outfits = recommendations
    ? recommendations.clothing.slice(0, 2).map((clothing, index) => ({
      clothing,
      footwear: recommendations.footwear[index % recommendations.footwear.length],
      jewellery: recommendations.jewellery[index % recommendations.jewellery.length],
      accessory: recommendations.accessories[index % recommendations.accessories.length],
    }))
    : [];

  return (
    <section className="section container" aria-labelledby="style-match-title">
      <div className="section-header">
        <div>
          <p style={{ color: 'var(--color-accent)', fontSize: 13, fontWeight: 600, letterSpacing: '.1em', textTransform: 'uppercase' }}>
            <Sparkles size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 6 }} />
            Loomora AI Personal Stylist
          </p>
          <h2 id="style-match-title">Discover Your Perfect Look</h2>
          <p className="section-subtitle">
            Share your preferences for a personal edit from the Loomora catalogue. Recommendations use your choices, not body or image analysis.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-4)', marginBottom: 'var(--space-4)' }}>
          <div style={{ flex: '1 1 200px' }}>
            <label htmlFor="style-match-style" style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 'var(--space-2)' }}>
              Preferred fashion style
            </label>
            <select id="style-match-style" className="form-input" value={style} onChange={(event) => setStyle(event.target.value)}>
              {Object.keys(styleKeywords).map((option) => <option key={option}>{option}</option>)}
            </select>
          </div>
          <div style={{ flex: '1 1 200px' }}>
            <label htmlFor="style-match-occasion" style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 'var(--space-2)' }}>
              Occasion
            </label>
            <select id="style-match-occasion" className="form-input" value={occasion} onChange={(event) => setOccasion(event.target.value)}>
              {Object.keys(occasionKeywords).map((option) => <option key={option}>{option}</option>)}
            </select>
          </div>
          <div style={{ flex: '1 1 200px' }}>
            <label htmlFor="style-match-colour" style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 'var(--space-2)' }}>
              Preferred colours
            </label>
            <select id="style-match-colour" className="form-input" value={colour} onChange={(event) => setColour(event.target.value)}>
              {Object.keys(colourKeywords).map((option) => <option key={option}>{option}</option>)}
            </select>
          </div>
          <div style={{ flex: '1 1 200px' }}>
            <label htmlFor="style-match-fit" style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 'var(--space-2)' }}>
              Preferred fit
            </label>
            <select id="style-match-fit" className="form-input" value={fit} onChange={(event) => setFit(event.target.value)}>
              {Object.keys(fitKeywords).map((option) => <option key={option}>{option}</option>)}
            </select>
          </div>
        </div>

        <button type="submit" className="btn btn-primary">Discover My Perfect Look</button>
      </form>

      {recommendations && (
        <div aria-live="polite">
          <div style={{ background: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: 'var(--space-5)', marginTop: 'var(--space-6)' }}>
            <h3 style={{ marginBottom: 'var(--space-2)' }}>Your personal style summary</h3>
            <p>
              A {recommendations.preferences.fit.toLowerCase()}-fit {recommendations.preferences.style.toLowerCase()} edit for your {recommendations.preferences.occasion.toLowerCase()} plans, in a {recommendations.preferences.colour.toLowerCase()} palette.
            </p>
            {!recommendations.hasExactMatches && (
              <p className="section-subtitle" style={{ marginTop: 'var(--space-2)' }}>
                No exact match for every preference yet, so these are the closest-rated pieces from the existing catalogue.
              </p>
            )}
          </div>

          <section style={{ marginTop: 'var(--space-6)' }}>
            <div className="section-header">
              <div>
                <h3>{recommendations.preferences.colour} colour palette</h3>
              </div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
              {palette.map((productColour) => (
                <span key={productColour} className="btn btn-secondary btn-sm">{productColour}</span>
              ))}
            </div>
          </section>

          <RecommendationGroup title="Recommended clothes" products={recommendations.clothing} />
          <RecommendationGroup title="Matching footwear" products={recommendations.footwear} />
          <RecommendationGroup title="Jewellery" products={recommendations.jewellery} />
          <RecommendationGroup title="Accessories" products={recommendations.accessories} />

          <section style={{ marginTop: 'var(--space-6)' }}>
            <div className="section-header">
              <div>
                <h3>Complete outfit suggestions</h3>
                <p className="section-subtitle">Pair these real catalogue pieces for a coordinated look.</p>
              </div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-4)' }}>
              {outfits.map((outfit, index) => (
                <div key={outfit.clothing.id} style={{ flex: '1 1 260px', padding: 'var(--space-4)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', background: 'var(--color-card)' }}>
                  <h4 style={{ marginBottom: 'var(--space-2)' }}>Look {index + 1}</h4>
                  {[outfit.clothing, outfit.footwear, outfit.jewellery, outfit.accessory].filter(Boolean).map((product) => (
                    <p key={product.id}>
                      <Link to={`/products/${product.id}`} style={{ color: 'var(--color-accent)' }}>{product.title}</Link>
                    </p>
                  ))}
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
