import { ImagePlus, MapPin, Phone, Plus, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import LocationPicker from '../components/LocationPicker';
import Modal from '../components/Modal';
import ProductCard from '../components/ProductCard';
import StatusBadge from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { locationToFullLabel } from '../services/locationService';
import {
  discoverProductsByLocation,
  MARKETPLACE_CATEGORIES,
} from '../services/productDiscoveryService';

export default function MarketplacePage() {
  const {
    t,
    actorId,
    userProfile,
    marketplaceTab,
    setMarketplaceTab,
    products,
    marketplaceOrders,
    buyerLocation,
    setBuyerLocation,
    clearBuyerLocation,
    buyerSearchQuery,
    setBuyerSearchQuery,
    buyerCategory,
    setBuyerCategory,
    sellerDraftName,
    setSellerDraftName,
    sellerDraft,
    setSellerDraft,
    showLocationModal,
    setShowLocationModal,
    sellerModalProduct,
    setSellerModalProduct,
    purchaseModalProduct,
    setPurchaseModalProduct,
    marketplaceOrderDraft,
    setMarketplaceOrderDraft,
    placeMarketplaceOrder,
    publishProduct,
    editProduct,
    changeMarketplaceOrderStatus,
  } = useApp();

  // Buyer modals local error/loading
  const [pendingLoc, setPendingLoc] = useState(buyerLocation);
  useEffect(() => {
    if (showLocationModal) {
      setPendingLoc(buyerLocation);
    }
  }, [showLocationModal, buyerLocation]);
  const orderQty = marketplaceOrderDraft.quantity;
  const orderDrop = marketplaceOrderDraft.dropLocation;
  const orderNotes = marketplaceOrderDraft.notes;
  const needsDriver = marketplaceOrderDraft.needsDriver;
  const setOrderField = (key, val) =>
    setMarketplaceOrderDraft((prev) => ({ ...prev, [key]: val }));
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [orderError, setOrderError] = useState('');

  // Seller Studio form bound to AppContext sellerDraft
  const {
    title,
    titleTelugu,
    businessName,
    description,
    category,
    price,
    unit,
    quantity,
    imageUrl,
  } = sellerDraft;
  const setSellerField = (key, val) =>
    setSellerDraft((prev) => ({ ...prev, [key]: val }));
  const [sellerLoc, setSellerLoc] = useState({
    state: userProfile.state || 'Andhra Pradesh',
    district: userProfile.district || 'Guntur',
    mandal: userProfile.mandal || 'Tenali',
    village: userProfile.village || 'Tenali',
  });
  const [locError, setLocError] = useState(false);
  const [formError, setFormError] = useState('');
  const [publishing, setPublishing] = useState(false);

  // Seller inline editing
  const [editingId, setEditingId] = useState(null);
  const [editPrice, setEditPrice] = useState('');
  const [editQty, setEditQty] = useState('');

  const effectiveTitle = title || sellerDraftName;

  const discovered = discoverProductsByLocation({
    productQuery: buyerSearchQuery,
    category: buyerCategory,
    buyerLocation,
    products,
  }).results;

  const myListings = products.filter((p) => p.sellerId === actorId);
  const incomingSellerOrders = marketplaceOrders.filter((o) => o.sellerId === actorId);
  const myBuyerOrders = marketplaceOrders.filter((o) => o.buyerId === actorId);

  const handleImageFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setSellerField('imageUrl', reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handlePublish = async (e) => {
    e.preventDefault();
    setFormError('');
    setLocError(false);

    if (!sellerLoc.state || !sellerLoc.district || !sellerLoc.mandal || !sellerLoc.village) {
      setLocError(true);
      return;
    }
    if (!effectiveTitle.trim() || Number(price) <= 0 || Number(quantity) <= 0) {
      setFormError('Please enter a valid product title, positive price, and stock quantity.');
      return;
    }

    setPublishing(true);
    try {
      await publishProduct({
        title: effectiveTitle.trim(),
        titleTelugu: titleTelugu.trim(),
        businessName: businessName.trim() || `${userProfile.name} Enterprise`,
        description: description.trim(),
        category,
        price: Number(price),
        quantity: Number(quantity),
        unit: unit.trim() || 'unit',
        imageUrl,
        village: sellerLoc.village,
        mandal: sellerLoc.mandal,
        district: sellerLoc.district,
        state: sellerLoc.state,
      });
      setSellerDraft((prev) => ({
        ...prev,
        title: '',
        titleTelugu: '',
        description: '',
        price: '',
        quantity: '',
        imageUrl: '',
      }));
      setSellerDraftName('');
    } catch (err) {
      setFormError(err.message || 'Unable to publish listing.');
    } finally {
      setPublishing(false);
    }
  };

  const handleCreateOrder = async (e) => {
    e.preventDefault();
    if (!purchaseModalProduct) return;
    setOrderError('');
    setSubmittingOrder(true);
    try {
      await placeMarketplaceOrder({
        productId: purchaseModalProduct.id,
        quantity: Number(orderQty),
        dropLocation: String(orderDrop).trim(),
        notes: String(orderNotes).trim(),
        needsDriver,
      });
      setPurchaseModalProduct(null);
      setMarketplaceOrderDraft((prev) => ({ ...prev, notes: '', quantity: 1 }));
    } catch (err) {
      setOrderError(err.message || 'Could not submit purchase request.');
    } finally {
      setSubmittingOrder(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{t.marketplace.title}</h1>
          <p className="page-subtitle">{t.marketplace.subtitle}</p>
        </div>

        <div className="segmented-bar" role="tablist" aria-label="Marketplace Mode">
          <button
            type="button"
            role="tab"
            aria-selected={marketplaceTab === 'buyer'}
            className={`segmented-btn ${marketplaceTab === 'buyer' ? 'active' : ''}`}
            onClick={() => setMarketplaceTab('buyer')}
          >
            {t.marketplace.buyerTab}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={marketplaceTab === 'seller'}
            className={`segmented-btn ${marketplaceTab === 'seller' ? 'active' : ''}`}
            onClick={() => setMarketplaceTab('seller')}
          >
            {t.marketplace.sellerTab}
          </button>
        </div>
      </div>

      {marketplaceTab === 'buyer' ? (
        <div>
          {/* Buyer Location & Search Bar */}
          <div className="toolbar-bar">
            <div className="meta-line" style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
              <MapPin size={16} color="var(--accent-teal)" />
              <span>
                {buyerLocation?.village
                  ? `${t.location.buyerLocationBar}: ${locationToFullLabel(buyerLocation)}`
                  : t.location.buyerLocationMissing}
              </span>
            </div>

            <div style={{ display: 'flex', flex: '1 1 320px', gap: '8px', alignItems: 'center' }}>
              <div style={{ position: 'relative', flex: 1 }}>
                <Search
                  size={16}
                  color="var(--text-muted)"
                  style={{ position: 'absolute', left: '12px', top: '13px', pointerEvents: 'none' }}
                />
                <input
                  id="marketplace-search"
                  type="search"
                  className="input"
                  style={{ paddingLeft: '36px' }}
                  aria-label="Search marketplace products"
                  value={buyerSearchQuery}
                  onChange={(e) => setBuyerSearchQuery(e.target.value)}
                  placeholder={t.marketplace.searchPlaceholder}
                />
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setPendingLoc(buyerLocation);
                  setShowLocationModal(true);
                }}
              >
                {t.location.changeBuyerLocation}
              </button>
            </div>
          </div>

          {/* Broad Rural Commerce Categories */}
          <div className="category-tabs" role="group" aria-label="Product Categories">
            {MARKETPLACE_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`category-tab ${buyerCategory === cat ? 'active' : ''}`}
                onClick={() => setBuyerCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          {discovered.length === 0 ? (
            <div className="empty-state">
              <p style={{ margin: '0 0 12px', fontWeight: 600 }}>{t.marketplace.noResults}</p>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setBuyerSearchQuery('');
                  setBuyerCategory('All');
                }}
              >
                {t.marketplace.clearFilter}
              </button>
            </div>
          ) : (
            <div className="products-grid">
              {discovered.map(({ product, proximityTier }) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  proximityTier={proximityTier}
                  onViewSeller={(p) => setSellerModalProduct(p)}
                  onRequestPurchase={(p) => {
                    setPurchaseModalProduct(p);
                    setOrderError('');
                    setMarketplaceOrderDraft({
                      quantity: 1,
                      dropLocation: locationToFullLabel(buyerLocation) || 'Tenali, Guntur',
                      notes: '',
                      needsDriver: true,
                    });
                  }}
                />
              ))}
            </div>
          )}

          {/* Buyer's Own Purchase Requests */}
          <section className="section-block">
            <div className="section-head">
              <h2 className="section-title">My Marketplace Purchase Requests</h2>
            </div>
            {myBuyerOrders.length === 0 ? (
              <div className="empty-state">
                <p style={{ margin: 0 }}>You have not sent any purchase requests yet.</p>
              </div>
            ) : (
              <div className="records-stack">
                {myBuyerOrders.map((ord) => (
                  <article key={ord.id} className="record-card">
                    <div className="record-card__top">
                      <div>
                        <h3 className="record-card__title">{ord.productTitle}</h3>
                        <div className="meta-line" style={{ marginTop: '4px' }}>
                          <span className="font-mono">{ord.id}</span>
                          <span className="meta-sep">·</span>
                          <span className="font-mono">
                            {ord.quantity} {ord.unit}
                          </span>
                          <span className="meta-sep">·</span>
                          <span className="font-mono">₹{Number(ord.totalPrice).toLocaleString('en-IN')}</span>
                          <span className="meta-sep">·</span>
                          <span>Seller: {ord.sellerName}</span>
                        </div>
                      </div>
                      <StatusBadge status={ord.status} />
                    </div>
                    <div className="meta-line">
                      <span>Pickup: {ord.pickupLocation}</span>
                      <span className="meta-sep">→</span>
                      <span>Drop: {ord.dropLocation}</span>
                      {ord.driverName && (
                        <>
                          <span className="meta-sep">·</span>
                          <span>Driver: {ord.driverName}</span>
                        </>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        /* SELLER STUDIO */
        <div className="two-col-layout">
          {/* Create Listing Form */}
          <section className="surface-card" aria-labelledby="seller-create-heading">
            <h2 id="seller-create-heading" style={{ margin: '0 0 14px', fontSize: '1.2rem' }}>
              {t.marketplace.addTitle}
            </h2>
            <form
              onSubmit={handlePublish}
              style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
            >
              <div className="field-group">
                <label htmlFor="sell-title" className="field-label">
                  {t.marketplace.productTitle}
                </label>
                <input
                  id="sell-title"
                  type="text"
                  className="input"
                  required
                  value={effectiveTitle}
                  onChange={(e) => {
                    setSellerField('title', e.target.value);
                    if (sellerDraftName) setSellerDraftName('');
                  }}
                  placeholder="e.g. Submersible Pump Starter Panel 3HP"
                />
              </div>

              <div className="form-grid-2">
                <div className="field-group">
                  <label htmlFor="sell-title-te" className="field-label">
                    {t.marketplace.productTitleTe}
                  </label>
                  <input
                    id="sell-title-te"
                    type="text"
                    className="input"
                    value={titleTelugu}
                    onChange={(e) => setSellerField('titleTelugu', e.target.value)}
                    placeholder="తెలుగు పేరు (ఐచ్ఛికం)"
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="sell-biz" className="field-label">
                    {t.marketplace.businessName}
                  </label>
                  <input
                    id="sell-biz"
                    type="text"
                    className="input"
                    value={businessName}
                    onChange={(e) => setSellerField('businessName', e.target.value)}
                    placeholder={`${userProfile.name} Traders`}
                  />
                </div>
              </div>

              <div className="field-group">
                <label htmlFor="sell-category" className="field-label">
                  {t.marketplace.category}
                </label>
                <select
                  id="sell-category"
                  className="select"
                  value={category}
                  onChange={(e) => setSellerField('category', e.target.value)}
                >
                  {MARKETPLACE_CATEGORIES.filter((c) => c !== 'All').map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-grid-2">
                <div className="field-group">
                  <label htmlFor="sell-price" className="field-label">
                    {t.marketplace.price}
                  </label>
                  <input
                    id="sell-price"
                    type="number"
                    min="1"
                    required
                    className="input font-mono"
                    value={price}
                    onChange={(e) => setSellerField('price', e.target.value)}
                    placeholder="1250"
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="sell-qty" className="field-label">
                    {t.marketplace.quantity}
                  </label>
                  <input
                    id="sell-qty"
                    type="number"
                    min="1"
                    required
                    className="input font-mono"
                    value={quantity}
                    onChange={(e) => setSellerField('quantity', e.target.value)}
                    placeholder="10"
                  />
                </div>
              </div>

              <div className="field-group">
                <label htmlFor="sell-unit" className="field-label">
                  {t.marketplace.unit}
                </label>
                <input
                  id="sell-unit"
                  type="text"
                  required
                  className="input"
                  value={unit}
                  onChange={(e) => setSellerField('unit', e.target.value)}
                  placeholder="piece / bag (50kg) / roll"
                />
              </div>

              <div className="field-group">
                <label htmlFor="sell-desc" className="field-label">
                  {t.marketplace.description}
                </label>
                <textarea
                  id="sell-desc"
                  className="textarea"
                  value={description}
                  onChange={(e) => setSellerField('description', e.target.value)}
                  placeholder="Condition, bulk lot availability, warranty, or dimensions"
                />
              </div>

              <div className="field-group">
                <label htmlFor="sell-photo" className="field-label">
                  {t.marketplace.imageUpload}
                </label>
                <label
                  htmlFor="sell-photo"
                  className="btn btn-secondary btn-sm"
                  style={{ width: 'fit-content' }}
                >
                  <ImagePlus size={15} />
                  <span>{imageUrl ? 'Change Photo' : 'Upload Image'}</span>
                </label>
                <input
                  id="sell-photo"
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={handleImageFile}
                />
                {imageUrl && (
                  <img
                    src={imageUrl}
                    alt="Listing preview"
                    referrerPolicy="no-referrer"
                    style={{
                      width: '140px',
                      height: '100px',
                      objectFit: 'cover',
                      borderRadius: '8px',
                      border: '1px solid var(--border-hairline)',
                    }}
                  />
                )}
              </div>

              <div className="field-group">
                <span className="field-label">Pickup Village / Mandal / District</span>
                <LocationPicker
                  idPrefix="seller-loc"
                  value={sellerLoc}
                  onChange={setSellerLoc}
                  required
                  showError={locError}
                />
              </div>

              {formError && <p className="error-text">{formError}</p>}

              <button type="submit" className="btn btn-primary" disabled={publishing}>
                <Plus size={16} />
                <span>{publishing ? 'Publishing…' : t.marketplace.publishListing}</span>
              </button>
            </form>
          </section>

          {/* Right Column: My Listings & Incoming Orders */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <section className="section-column">
              <h2 style={{ margin: '0 0 14px', fontSize: '1.15rem' }}>
                {t.marketplace.incomingOrdersTitle} ({incomingSellerOrders.length})
              </h2>
              {incomingSellerOrders.length === 0 ? (
                <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                  No buyer purchase requests received for your listings yet.
                </p>
              ) : (
                <div className="records-stack">
                  {incomingSellerOrders.map((ord) => (
                    <article key={ord.id} className="record-card">
                      <div className="record-card__top">
                        <div>
                          <h3 className="record-card__title">{ord.productTitle}</h3>
                          <div className="meta-line" style={{ marginTop: '4px' }}>
                            <span>Buyer: {ord.buyerName}</span>
                            <span className="meta-sep">·</span>
                            <span className="font-mono">
                              {ord.quantity} {ord.unit}
                            </span>
                            <span className="meta-sep">·</span>
                            <span className="font-mono">₹{Number(ord.totalPrice).toLocaleString('en-IN')}</span>
                          </div>
                        </div>
                        <StatusBadge status={ord.status} />
                      </div>
                      <div className="meta-line">
                        <span>Drop: {ord.dropLocation}</span>
                        {ord.notes && (
                          <>
                            <span className="meta-sep">·</span>
                            <span>{ord.notes}</span>
                          </>
                        )}
                      </div>
                      {ord.status === 'PENDING' && (
                        <div className="record-card__actions">
                          <button
                            type="button"
                            className="btn btn-teal btn-sm"
                            onClick={() => changeMarketplaceOrderStatus(ord.id, 'READY_FOR_PICKUP')}
                          >
                            {t.marketplace.markReady}
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => changeMarketplaceOrderStatus(ord.id, 'ACCEPTED')}
                          >
                            {t.marketplace.acceptOrder}
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => changeMarketplaceOrderStatus(ord.id, 'REJECTED')}
                          >
                            {t.marketplace.rejectOrder}
                          </button>
                        </div>
                      )}
                      {ord.status === 'ACCEPTED' && !ord.driverId && (
                        <div className="record-card__actions">
                          <button
                            type="button"
                            className="btn btn-teal btn-sm"
                            onClick={() => changeMarketplaceOrderStatus(ord.id, 'READY_FOR_PICKUP')}
                          >
                            {t.marketplace.markReady}
                          </button>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section className="section-column">
              <h2 style={{ margin: '0 0 14px', fontSize: '1.15rem' }}>
                {t.marketplace.myListingsTitle} ({myListings.length})
              </h2>
              {myListings.length === 0 ? (
                <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                  You have no active listings yet. Create one on the left.
                </p>
              ) : (
                <div className="records-stack">
                  {myListings.map((item) => (
                    <article key={item.id} className="record-card">
                      <div className="record-card__top">
                        <div>
                          <h3 className="record-card__title">{item.title}</h3>
                          <div className="meta-line" style={{ marginTop: '4px' }}>
                            <span>{item.category}</span>
                            <span className="meta-sep">·</span>
                            <span className="font-mono">₹{item.price} / {item.unit}</span>
                            <span className="meta-sep">·</span>
                            <span className="font-mono">Stock: {item.quantity}</span>
                          </div>
                        </div>
                        <span
                          style={{
                            fontSize: '0.78rem',
                            fontWeight: 600,
                            color: item.isAvailable ? 'var(--accent-teal)' : 'var(--status-error)',
                          }}
                        >
                          {item.isAvailable ? 'Available' : 'Paused'}
                        </span>
                      </div>

                      {editingId === item.id ? (
                        <div className="form-grid-2">
                          <input
                            type="number"
                            className="input font-mono"
                            aria-label="Edit price"
                            value={editPrice}
                            onChange={(e) => setEditPrice(e.target.value)}
                          />
                          <input
                            type="number"
                            className="input font-mono"
                            aria-label="Edit quantity"
                            value={editQty}
                            onChange={(e) => setEditQty(e.target.value)}
                          />
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={async () => {
                              await editProduct(item.id, {
                                price: Number(editPrice),
                                quantity: Number(editQty),
                              });
                              setEditingId(null);
                            }}
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setEditingId(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="record-card__actions">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => {
                              setEditingId(item.id);
                              setEditPrice(String(item.price));
                              setEditQty(String(item.quantity));
                            }}
                          >
                            Edit Price / Stock
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() =>
                              editProduct(item.id, { isAvailable: !item.isAvailable })
                            }
                          >
                            {item.isAvailable ? 'Pause Listing' : 'Resume Listing'}
                          </button>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* Buyer Location Modal */}
      <Modal
        open={showLocationModal}
        title={t.location.changeBuyerLocation}
        onClose={() => setShowLocationModal(false)}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <LocationPicker
            idPrefix="buyer-loc-modal"
            value={pendingLoc}
            onChange={setPendingLoc}
            collapsible={false}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                clearBuyerLocation();
                setShowLocationModal(false);
              }}
            >
              Clear Location
            </button>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowLocationModal(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setBuyerLocation(pendingLoc);
                  setShowLocationModal(false);
                }}
              >
                {t.location.confirmLocationBtn}
              </button>
            </div>
          </div>
        </div>
      </Modal>

      {/* Seller Details Modal */}
      <Modal
        open={Boolean(sellerModalProduct)}
        title={t.marketplace.sellerModalTitle}
        onClose={() => setSellerModalProduct(null)}
      >
        {sellerModalProduct && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: '1.08rem' }}>
                {sellerModalProduct.businessName || sellerModalProduct.sellerName}
              </div>
              <div className="meta-line" style={{ marginTop: '4px' }}>
                <span>Contact: {sellerModalProduct.sellerName}</span>
                <span className="meta-sep">·</span>
                <span>
                  {[
                    sellerModalProduct.village,
                    sellerModalProduct.mandal,
                    sellerModalProduct.district,
                    sellerModalProduct.state,
                  ]
                    .filter(Boolean)
                    .join(', ')}
                </span>
              </div>
            </div>
            <div className="info-banner" style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600 }}>
                <Phone size={16} />
                <span className="font-mono">{sellerModalProduct.sellerPhone || '9876543210'}</span>
              </div>
            </div>
            {sellerModalProduct.description && (
              <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                {sellerModalProduct.description}
              </p>
            )}
          </div>
        )}
      </Modal>

      {/* Purchase Request Modal */}
      <Modal
        open={Boolean(purchaseModalProduct)}
        title={t.marketplace.requestModalTitle}
        onClose={() => setPurchaseModalProduct(null)}
      >
        {purchaseModalProduct && (
          <form
            onSubmit={handleCreateOrder}
            style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
          >
            <div>
              <strong>{purchaseModalProduct.title}</strong>
              <div className="meta-line">
                <span>Seller: {purchaseModalProduct.sellerName}</span>
                <span className="meta-sep">·</span>
                <span className="font-mono">
                  ₹{purchaseModalProduct.price} / {purchaseModalProduct.unit}
                </span>
                <span className="meta-sep">·</span>
                <span className="font-mono">{purchaseModalProduct.quantity} available</span>
              </div>
            </div>

            <div className="field-group">
              <label htmlFor="ord-qty" className="field-label">
                {t.marketplace.quantityLabel}
              </label>
              <input
                id="ord-qty"
                type="number"
                min="1"
                max={purchaseModalProduct.quantity}
                required
                className="input font-mono"
                value={orderQty}
                onChange={(e) => setOrderField('quantity', e.target.value)}
              />
            </div>

            <div className="field-group">
              <label htmlFor="ord-drop" className="field-label">
                {t.marketplace.dropLocationLabel}
              </label>
              <input
                id="ord-drop"
                type="text"
                required
                className="input"
                value={orderDrop}
                onChange={(e) => setOrderField('dropLocation', e.target.value)}
              />
            </div>

            <div className="field-group">
              <label htmlFor="ord-notes" className="field-label">
                {t.marketplace.notesLabel}
              </label>
              <textarea
                id="ord-notes"
                className="textarea"
                value={orderNotes}
                onChange={(e) => setOrderField('notes', e.target.value)}
                placeholder="Landmark or unloading instructions"
              />
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem' }}>
              <input
                type="checkbox"
                checked={needsDriver}
                onChange={(e) => setOrderField('needsDriver', e.target.checked)}
              />
              <span>{t.marketplace.needsDriverLabel}</span>
            </label>

            <div className="info-banner" style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                <span>{t.marketplace.estimatedTotal}</span>
                <span className="font-mono">
                  ₹{(Number(orderQty || 0) * Number(purchaseModalProduct.price)).toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            {orderError && <p className="error-text">{orderError}</p>}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setPurchaseModalProduct(null)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={submittingOrder}>
                {submittingOrder ? 'Sending…' : t.marketplace.submitRequest}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
