import { Check, Edit3, MapPin, PlusCircle, Sprout } from 'lucide-react';
import { useState } from 'react';
import LocationPicker from '../components/LocationPicker';
import VoiceAssistantBar from '../components/VoiceAssistantBar';
import { useApp } from '../context/AppContext';
import { locationToFullLabel, locationToString } from '../services/locationService';
import './pages.css';

export default function SellerPage() {
  const {
    language,
    t,
    products,
    requests,
    sellerDraftName,
    setSellerDraftName,
    sellerLocation,
    updateSellerLocation,
    addSellerProduct,
    updateSellerProduct,
  } = useApp();

  const [nameTelugu, setNameTelugu] = useState('');
  const [category, setCategory] = useState('Vegetables');
  const [price, setPrice] = useState('');
  const [unit, setUnit] = useState('kg');
  const [availableQty, setAvailableQty] = useState('');
  const [error, setError] = useState('');
  const [showLocationError, setShowLocationError] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editPrice, setEditPrice] = useState('');
  const [editQty, setEditQty] = useState('');

  const sellerProducts = products.filter((p) => p.sellerId === 1);
  const inStockCount = sellerProducts.filter((p) => p.isAvailable && p.availableQty > 0).length;
  const sellerOrdersCount = requests.filter((r) => r.sellerId === 1).length;

  const handleAddSubmit = (e) => {
    e.preventDefault();
    if (!sellerDraftName.trim()) {
      setError('Please enter a product name.');
      return;
    }
    if (!price || Number(price) <= 0) {
      setError('Please enter a valid price.');
      return;
    }
    if (!availableQty || Number(availableQty) <= 0) {
      setError('Please enter available quantity.');
      return;
    }
    if (!sellerLocation.village) {
      setShowLocationError(true);
      setError('Please select your farm location before adding a product.');
      return;
    }
    setShowLocationError(false);
    if (!sellerLocation.village) {
      setShowLocationError(true);
      setError('Please select your farm location before adding a product.');
      return;
    }
    setShowLocationError(false);
    setError('');
    addSellerProduct({
      name: sellerDraftName,
      nameTelugu,
      category,
      price,
      unit,
      availableQty,
      location: locationToString(sellerLocation),
    });
    setSellerDraftName('');
    setNameTelugu('');
    setPrice('');
    setAvailableQty('');
  };

  const startEdit = (product) => {
    setEditingId(product.id);
    setEditPrice(String(product.price));
    setEditQty(String(product.availableQty));
  };

  const saveEdit = (productId) => {
    if (Number(editPrice) <= 0 || Number(editQty) < 0) return;
    updateSellerProduct(productId, {
      price: Number(editPrice),
      availableQty: Number(editQty),
      isAvailable: Number(editQty) > 0,
    });
    setEditingId(null);
  };

  return (
    <div className="page-stack">
      <div className="section-header">
        <div>
          <h1 className="page-title">{t.seller.title}</h1>
          <p className="page-subtitle">{t.seller.subtitle}</p>
        </div>
      </div>

      <VoiceAssistantBar
        examples={['Add tomatoes', 'Update quantity to 20', 'Show my products']}
      />

      {/* Seller Stats */}
      <div className="stats-grid">
        <div className="card stat-card">
          <span className="stat-value">{sellerProducts.length}</span>
          <span className="stat-label">{t.seller.statsListings}</span>
        </div>
        <div className="card stat-card">
          <span className="stat-value">{inStockCount}</span>
          <span className="stat-label">{t.seller.statsAvailable}</span>
        </div>
        <div className="card stat-card">
          <span className="stat-value">{sellerOrdersCount}</span>
          <span className="stat-label">{t.seller.statsOrders}</span>
        </div>
      </div>

      {/* Add Product Form */}
      <section className="card" style={{ padding: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
          <PlusCircle size={20} color="var(--color-agri)" />
          <h2 style={{ margin: 0, fontSize: '1.2rem', color: 'var(--color-forest)' }}>
            {t.seller.addTitle}
          </h2>
        </div>

        <form onSubmit={handleAddSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="grid-2">
            <div className="field-group">
              <label htmlFor="seller-prod-name" className="field-label">
                {t.seller.productName}
              </label>
              <input
                id="seller-prod-name"
                type="text"
                className="input"
                value={sellerDraftName}
                onChange={(e) => setSellerDraftName(e.target.value)}
                placeholder="e.g. Tomatoes"
              />
            </div>

            <div className="field-group">
              <label htmlFor="seller-prod-te" className="field-label">
                {t.seller.productNameTe}
              </label>
              <input
                id="seller-prod-te"
                type="text"
                className="input"
                value={nameTelugu}
                onChange={(e) => setNameTelugu(e.target.value)}
                placeholder="ఉదా: టమాటాలు"
              />
            </div>
          </div>

          <div className="grid-3">
            <div className="field-group">
              <label htmlFor="seller-cat" className="field-label">
                {t.seller.category}
              </label>
              <select
                id="seller-cat"
                className="select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="Vegetables">Vegetables</option>
                <option value="Grains">Grains</option>
                <option value="Dairy">Dairy</option>
                <option value="Fruits">Fruits</option>
              </select>
            </div>

            <div className="field-group">
              <label htmlFor="seller-price" className="field-label">
                {t.seller.price}
              </label>
              <input
                id="seller-price"
                type="number"
                min="1"
                className="input"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="30"
              />
            </div>

            <div className="field-group">
              <label htmlFor="seller-unit" className="field-label">
                {t.seller.unit}
              </label>
              <select
                id="seller-unit"
                className="select"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
              >
                <option value="kg">kg</option>
                <option value="quintal">quintal</option>
                <option value="litre">litre</option>
                <option value="dozen">dozen</option>
              </select>
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="seller-qty" className="field-label">
              {t.seller.quantity}
            </label>
            <input
              id="seller-qty"
              type="number"
              min="1"
              className="input"
              value={availableQty}
              onChange={(e) => setAvailableQty(e.target.value)}
              placeholder="50"
            />
          </div>

          {/* Farm Location — hierarchical picker */}
          <div
            style={{
              borderTop: '1px solid var(--color-border)',
              paddingTop: '14px',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <MapPin size={16} color="var(--color-agri)" />
              <span className="field-label" style={{ margin: 0 }}>
                {t.location?.farmLocationTitle || 'My Farm Location / నా పొలం స్థానం'}
              </span>
            </div>
            <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--color-muted)' }}>
              {t.location?.farmLocationHint || 'This location is used as the pickup point for all your products.'}
            </p>
            <LocationPicker
              value={sellerLocation}
              onChange={updateSellerLocation}
              idPrefix="seller-addr"
              required
              showError={showLocationError}
            />
          </div>

          {/* Product location display (derived from sellerLocation) */}
          {sellerLocation.village && (
            <div
              style={{
                padding: '8px 12px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--color-beige)',
                fontSize: '0.88rem',
                color: 'var(--color-charcoal)',
              }}
            >
              <strong>Product pickup location:</strong>{' '}
              {locationToFullLabel(sellerLocation)}
            </div>
          )}

          {error && <p className="error-text">{error}</p>}

          <div>
            <button type="submit" className="btn btn-primary btn-lg">
              <Sprout size={18} />
              <span>{t.seller.addButton}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Manage Listings */}
      <section className="page-stack" style={{ gap: '14px' }}>
        <h2 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--color-forest)' }}>
          {t.seller.listingsTitle}
        </h2>

        {sellerProducts.length === 0 ? (
          <div className="card empty-box">
            <p style={{ margin: 0 }}>{t.seller.noListings}</p>
          </div>
        ) : (
          <div className="grid-2">
            {sellerProducts.map((product) => {
              const isEditing = editingId === product.id;
              return (
                <article key={product.id} className="card request-card">
                  <div className="request-top">
                    <div>
                      <h3 style={{ margin: 0, fontSize: '1.08rem', color: 'var(--color-charcoal)' }}>
                        {language === 'te' ? product.nameTelugu : product.name}
                      </h3>
                      <span style={{ fontSize: '0.84rem', color: 'var(--color-muted)' }}>
                        {product.location} • {product.category}
                      </span>
                    </div>

                    <button
                      type="button"
                      className={`btn btn-sm ${product.isAvailable ? 'btn-outline' : 'btn-secondary'}`}
                      onClick={() =>
                        updateSellerProduct(product.id, { isAvailable: !product.isAvailable })
                      }
                    >
                      {product.isAvailable ? t.seller.availableToggle : t.seller.soldOut}
                    </button>
                  </div>

                  {isEditing ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <div className="grid-2">
                        <div className="field-group">
                          <label className="field-label">{t.seller.price}</label>
                          <input
                            type="number"
                            className="input"
                            value={editPrice}
                            onChange={(e) => setEditPrice(e.target.value)}
                          />
                        </div>
                        <div className="field-group">
                          <label className="field-label">
                            {t.seller.quantity} ({product.unit})
                          </label>
                          <input
                            type="number"
                            className="input"
                            value={editQty}
                            onChange={(e) => setEditQty(e.target.value)}
                          />
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => saveEdit(product.id)}
                        >
                          <Check size={15} />
                          <span>{t.seller.save}</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setEditingId(null)}
                        >
                          {t.seller.cancel}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        paddingTop: '6px',
                      }}
                    >
                      <div style={{ fontSize: '0.98rem' }}>
                        <strong>
                          ₹{product.price}/{product.unit}
                        </strong>{' '}
                        • {t.buyer.available}:{' '}
                        <strong>
                          {product.availableQty} {product.unit}
                        </strong>
                      </div>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => startEdit(product)}
                      >
                        <Edit3 size={15} />
                        <span>{t.seller.edit}</span>
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
