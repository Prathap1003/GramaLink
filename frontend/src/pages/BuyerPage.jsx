import { Check, Edit3, Info, MapPin, Phone, Search, Star, Truck } from 'lucide-react';
import { useState } from 'react';
import LocationPicker from '../components/LocationPicker';
import Modal from '../components/Modal';
import ProductCard from '../components/ProductCard';
import StatusBadge from '../components/StatusBadge';
import VoiceAssistantBar from '../components/VoiceAssistantBar';
import { useApp } from '../context/AppContext';
import {
  DEFAULT_BUYER_LOCATION,
  EMPTY_LOCATION,
  locationToFullLabel,
} from '../services/locationService';
import { ASSET_IMAGES, PRODUCT_CATEGORIES } from '../services/mockData';
import { discoverProductsByLocation } from '../services/productDiscoveryService';
import './pages.css';

export default function BuyerPage() {
  const {
    language,
    t,
    products,
    sellers,
    requests,
    userProfile,
    buyerSearchQuery,
    setBuyerSearchQuery,
    buyerCategory,
    setBuyerCategory,
    createDeliveryRequest,
    activeBuyerLocation,
    applyBuyerLocation,
    buyerSavedAddresses,
    addBuyerAddress,
    setDefaultBuyerAddress,
    showToast,
    searchResults,
    searchLoading,
    searchError,
  } = useApp();

  const [isEditingBuyerLoc, setIsEditingBuyerLoc] = useState(!activeBuyerLocation?.village);
  const [draftBuyerLoc, setDraftBuyerLoc] = useState(activeBuyerLocation || EMPTY_LOCATION);
  const [saveLocAsDefault, setSaveLocAsDefault] = useState(true);
  const [showBuyerLocError, setShowBuyerLocError] = useState(false);

  const [selectedSellerData, setSelectedSellerData] = useState(null);
  const [requestTarget, setRequestTarget] = useState(null);
  const [reqQty, setReqQty] = useState('5');
  const [dropLocStruct, setDropLocStruct] = useState(DEFAULT_BUYER_LOCATION);
  const [saveAsAddress, setSaveAsAddress] = useState(false);
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [showDropLocError, setShowDropLocError] = useState(false);

  const discovery = discoverProductsByLocation({
    productQuery: buyerSearchQuery,
    category: buyerCategory,
    buyerLocation: activeBuyerLocation,
    products,
    sellers,
  });

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (!activeBuyerLocation?.village) {
      setIsEditingBuyerLoc(true);
      setShowBuyerLocError(true);
      return;
    }
  };

  const handleApplyBuyerLocation = (e) => {
    e.preventDefault();
    if (!draftBuyerLoc.village) {
      setShowBuyerLocError(true);
      return;
    }
    setShowBuyerLocError(false);
    applyBuyerLocation(draftBuyerLoc, saveLocAsDefault);
    setIsEditingBuyerLoc(false);
    showToast(
      language === 'te'
        ? `శోధన స్థానం: ${draftBuyerLoc.village}`
        : `Location set to ${locationToFullLabel(draftBuyerLoc)}`
    );
  };

  const buyerRequests = requests.filter((r) => r.buyerId === userProfile.id);

  const openRequestModal = (product, seller) => {
    const defaultAddr = buyerSavedAddresses.find((a) => a.isDefault) || DEFAULT_BUYER_LOCATION;
    setRequestTarget({ product, seller });
    setReqQty('5');
    setDropLocStruct({
      state: defaultAddr.state || '',
      district: defaultAddr.district || '',
      mandal: defaultAddr.mandal || '',
      village: defaultAddr.village || '',
    });
    setSaveAsAddress(false);
    setNotes('');
    setFormError('');
    setShowDropLocError(false);
  };

  const handleRequestSubmit = (e) => {
    e.preventDefault();
    const qtyNum = Number(reqQty);
    if (!qtyNum || qtyNum <= 0) {
      setFormError('Please enter a valid quantity greater than 0.');
      return;
    }
    if (qtyNum > requestTarget.product.availableQty) {
      setFormError(
        `Only ${requestTarget.product.availableQty} ${requestTarget.product.unit} available.`
      );
      return;
    }
    if (!dropLocStruct.village) {
      setShowDropLocError(true);
      setFormError('Please select your complete drop location.');
      return;
    }
    setShowDropLocError(false);
    setFormError('');

    const dropLocationStr = locationToFullLabel(dropLocStruct);
    if (saveAsAddress) {
      addBuyerAddress({ ...dropLocStruct, label: dropLocStruct.village });
    }

    createDeliveryRequest({
      product: requestTarget.product,
      quantity: qtyNum,
      dropLocation: dropLocationStr,
      notes,
    });
    setRequestTarget(null);
  };

  return (
    <div className="page-stack">
      <div className="section-header">
        <div>
          <h1 className="page-title">{t.buyer.title}</h1>
          <p className="page-subtitle">{t.buyer.subtitle}</p>
        </div>
      </div>

      <VoiceAssistantBar
        examples={[
          'I want to buy a rice packet',
          'నాకు టమాటాలు కావాలి',
          'Find nearby vegetable sellers',
        ]}
      />

      {/* Buyer Location Banner & Selector */}
      <section
        className="card"
        style={{
          padding: '16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          borderColor: !activeBuyerLocation?.village ? 'var(--color-agri)' : 'var(--color-border)',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
            <MapPin size={18} color="var(--color-agri)" style={{ flexShrink: 0 }} />
            <div style={{ fontSize: '0.92rem' }}>
              {activeBuyerLocation?.village ? (
                <>
                  <span style={{ color: 'var(--color-muted)' }}>
                    {t.location?.buyerLocationBar || 'Searching sellers near'}:{' '}
                  </span>
                  <strong style={{ color: 'var(--color-forest)' }}>
                    {locationToFullLabel(activeBuyerLocation)}
                  </strong>
                </>
              ) : (
                <strong style={{ color: 'var(--color-forest)' }}>
                  {t.location?.buyerLocationMissing || 'Select your village location to discover nearby sellers'}
                </strong>
              )}
            </div>
          </div>

          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => {
              setDraftBuyerLoc(activeBuyerLocation || EMPTY_LOCATION);
              setShowBuyerLocError(false);
              setIsEditingBuyerLoc((prev) => !prev);
            }}
          >
            <Edit3 size={14} />
            <span>{t.location?.changeBuyerLocation || 'Change Location'}</span>
          </button>
        </div>

        {isEditingBuyerLoc && (
          <form
            onSubmit={handleApplyBuyerLocation}
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              paddingTop: '10px',
              borderTop: '1px solid var(--color-border)',
            }}
          >
            <LocationPicker
              value={draftBuyerLoc}
              onChange={(loc) => {
                setDraftBuyerLoc(loc);
                setShowBuyerLocError(false);
              }}
              idPrefix="buyer-discovery-loc"
              required
              showError={showBuyerLocError}
              collapsible={false}
            />

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
              }}
            >
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  cursor: 'pointer',
                  fontSize: '0.9rem',
                }}
              >
                <input
                  type="checkbox"
                  checked={saveLocAsDefault}
                  onChange={(e) => setSaveLocAsDefault(e.target.checked)}
                  style={{ width: '16px', height: '16px' }}
                />
                {t.location?.saveAsDefault || 'Save as default buyer location'}
              </label>

              <button type="submit" className="btn btn-primary btn-sm">
                <Check size={15} />
                <span>{t.location?.confirmLocationBtn || 'Apply Location & Search'}</span>
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Search + Category Filters */}
      <section className="card" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '8px' }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <Search
              size={18}
              color="var(--color-muted)"
              style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              className="input"
              style={{ paddingLeft: '42px' }}
              value={buyerSearchQuery}
              onChange={(e) => setBuyerSearchQuery(e.target.value)}
              placeholder={t.buyer.searchPlaceholder}
              aria-label={t.buyer.searchPlaceholder}
            />
          </div>
          <button type="submit" className="btn btn-primary">
            <Search size={16} />
          </button>
        </form>

        <div className="category-row">
          {PRODUCT_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              className={`category-pill ${buyerCategory === cat.id ? 'active' : ''}`}
              onClick={() => setBuyerCategory(cat.id)}
            >
              {language === 'te' ? cat.te : cat.en}
            </button>
          ))}
        </div>
      </section>

      {/* Nearby Products Grid */}
      <section className="page-stack" style={{ gap: '14px' }}>
        <div className="section-header">
          <h2 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--color-forest)' }}>
            {t.buyer.nearbyTitle} ({searchLoading ? '...' : searchResults.length > 0 ? searchResults.length : discovery.results.length})
          </h2>
          {searchLoading && (
            <span style={{ fontSize: '0.85rem', color: 'var(--color-muted)' }}>
              {language === 'te' ? 'శోధిస్తోంది...' : 'Searching...'}
            </span>
          )}
          {searchError && (
            <span style={{ fontSize: '0.85rem', color: 'var(--color-red)' }}>
              {language === 'te' ? 'శోధన విఫలమయింది' : 'Search failed'}
            </span>
          )}
        </div>

        {searchLoading && (
          <div className="card empty-box" style={{ padding: '40px 20px' }}>
            <p style={{ margin: 0 }}>{language === 'te' ? 'ఉత్పత్తులలో శోధిస్తోంది...' : 'Searching products...'}</p>
          </div>
        )}

        {!searchLoading && searchResults.length > 0 && (
          <>
            <div className="grid-3">
              {searchResults.map((product) => {
                const seller = sellers.find((s) => s.id === product.seller_id) || null;
                return (
                  <ProductCard
                    key={product.product_id || product.id}
                    product={{
                      id: product.product_id || product.id,
                      sellerId: product.seller_id,
                      name: product.product_name,
                      nameTelugu: product.name_telugu || product.product_name,
                      category: product.category || '',
                      price: product.price || 0,
                      unit: product.unit || 'kg',
                      availableQty: product.available_quantity || 0,
                      location: product.village || '',
                      isAvailable: product.status === 'ACTIVE',
                      image: product.image_url || ASSET_IMAGES.vegetables,
                      imageAlt: product.product_name || product.product_name,
                    }}
                    seller={seller
                      ? {
                          id: seller.id,
                          name: seller.name,
                          phone: seller.phone,
                          location: seller.location,
                          locationDetails: seller.location_details || {},
                          farmName: seller.farm_name || '',
                          rating: seller.rating || 4.5,
                          yearsActive: seller.years_active || 0,
                        }
                      : {
                          id: product.seller_id,
                          name: 'Local Seller',
                          phone: '',
                          location: product.village || '',
                          locationDetails: {},
                          farmName: '',
                          rating: 4.5,
                          yearsActive: 0,
                        }}
                    proximityTier={null}
                    distanceKm={null}
                    onViewSeller={(s, p) => setSelectedSellerData({ seller: s, product: p })}
                    onRequestDelivery={openRequestModal}
                  />
                );
              })}
            </div>
          </>
        )}

        {!searchLoading && searchResults.length === 0 && discovery.results.length === 0 && searchError === null && buyerSearchQuery !== '' ? (
          <div className="card empty-box">
            <p style={{ margin: 0 }}>{t.buyer.noResults}</p>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                setBuyerSearchQuery('');
                setBuyerCategory('all');
              }}
            >
              {t.buyer.clearFilter}
            </button>
          </div>
        )}

        {!searchLoading && searchResults.length === 0 && !searchError && (buyerSearchQuery === '' || discovery.results.length > 0) && (
          <>
            {discovery.source === 'demo' && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '10px 14px',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--color-beige)',
                  fontSize: '0.83rem',
                  color: 'var(--color-brown)',
                }}
              >
                <Info size={16} style={{ flexShrink: 0 }} />
                <span>{t.location?.demoSearchNotice}</span>
              </div>
            )}
            <div className="grid-3">
              {discovery.results.map(({ product, seller, proximityTier, distanceKm }) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  seller={seller}
                  proximityTier={activeBuyerLocation?.village ? proximityTier : null}
                  distanceKm={distanceKm}
                  onViewSeller={(s, p) => setSelectedSellerData({ seller: s, product: p })}
                  onRequestDelivery={openRequestModal}
                />
              ))}
            </div>
          </>
        )}
      </section>

      {/* Buyer Delivery Request Status */}
      <section className="page-stack" style={{ gap: '14px' }}>
        <h2 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--color-forest)' }}>
          {t.buyer.myRequestsTitle}
        </h2>

        {buyerRequests.length === 0 ? (
          <div className="card empty-box">
            <p style={{ margin: 0 }}>{t.buyer.myRequestsEmpty}</p>
          </div>
        ) : (
          <div className="grid-2">
            {buyerRequests.map((req) => (
              <article key={req.id} className="card request-card">
                <div className="request-top">
                  <div>
                    <h3 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--color-charcoal)' }}>
                      {language === 'te' ? req.productNameTelugu : req.productName} • {req.quantity}{' '}
                      {req.unit}
                    </h3>
                    <div style={{ fontSize: '0.86rem', color: 'var(--color-muted)', marginTop: '2px' }}>
                      Seller: <strong>{req.sellerName}</strong> • Total: <strong>₹{req.totalPrice}</strong>
                    </div>
                  </div>
                  <StatusBadge status={req.status} />
                </div>

                <div className="route-pill">
                  <Truck size={15} color="var(--color-agri)" />
                  <span>
                    {req.pickupLocation} → {req.dropLocation}
                  </span>
                </div>

                {req.driverName && (
                  <div style={{ fontSize: '0.86rem', color: 'var(--color-forest)', fontWeight: 600 }}>
                    Driver: {req.driverName}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Saved Addresses */}
      {buyerSavedAddresses && buyerSavedAddresses.length > 0 && (
        <section className="card" style={{ padding: '16px' }}>
          <h3 style={{ margin: '0 0 12px', fontSize: '1.05rem', color: 'var(--color-forest)' }}>
            {t.location?.savedAddressesTitle || 'My Saved Addresses / నా చిరునామాలు'}
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {buyerSavedAddresses.map((addr) => (
              <div
                key={addr.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '8px 12px',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: addr.isDefault ? 'var(--color-mint-soft)' : 'var(--color-beige)',
                  border: addr.isDefault ? '1px solid var(--color-mint-border)' : '1px solid var(--color-border)',
                  fontSize: '0.9rem',
                }}
              >
                <MapPin size={15} color="var(--color-agri)" style={{ flexShrink: 0 }} />
                <div style={{ flex: 1 }}>
                  <strong>{addr.label}</strong>
                  {addr.isDefault && (
                    <span
                      style={{
                        marginLeft: '6px',
                        fontSize: '0.72rem',
                        background: 'var(--color-agri)',
                        color: '#fff',
                        borderRadius: '4px',
                        padding: '1px 5px',
                      }}
                    >
                      {t.location?.defaultLabel || 'Default'}
                    </span>
                  )}
                  <div style={{ fontSize: '0.8rem', color: 'var(--color-muted)', marginTop: '1px' }}>
                    {[addr.village, addr.mandal, addr.district, addr.state].filter(Boolean).join(', ')}
                  </div>
                </div>
                {!addr.isDefault && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => setDefaultBuyerAddress(addr.id)}
                  >
                    {t.location?.setDefault || 'Set Default'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Seller Details Modal */}
      <Modal
        open={Boolean(selectedSellerData)}
        title={t.buyer.sellerModalTitle}
        onClose={() => setSelectedSellerData(null)}
      >
        {selectedSellerData?.seller && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div
              style={{
                padding: '14px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--color-cream)',
                border: '1px solid var(--color-border)',
              }}
            >
              <h4 style={{ margin: '0 0 4px', fontSize: '1.1rem', color: 'var(--color-forest)' }}>
                {selectedSellerData.seller.name}
              </h4>
              <p style={{ margin: '0 0 8px', fontSize: '0.9rem', color: 'var(--color-brown)' }}>
                {selectedSellerData.seller.farmName}
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', fontSize: '0.9rem' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <MapPin size={15} color="var(--color-agri)" />
                  {selectedSellerData.seller.locationDetails
                    ? locationToFullLabel(selectedSellerData.seller.locationDetails)
                    : selectedSellerData.seller.location}
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <Star size={15} color="#D97706" />
                  {selectedSellerData.seller.rating} ({selectedSellerData.seller.yearsActive} yrs)
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
              <div>
                <div style={{ fontSize: '0.8rem', color: 'var(--color-muted)' }}>{t.buyer.phone}</div>
                <strong style={{ fontSize: '1.05rem' }}>{selectedSellerData.seller.phone}</strong>
              </div>
              <a
                href={`tel:${selectedSellerData.seller.phone}`}
                className="btn btn-primary btn-sm"
              >
                <Phone size={15} />
                <span>{t.buyer.callSeller}</span>
              </a>
            </div>

            <div>
              <h5 style={{ margin: '6px 0 8px', color: 'var(--color-charcoal)' }}>
                {t.buyer.otherProducts}
              </h5>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {products
                  .filter((p) => p.sellerId === selectedSellerData.seller.id && p.isAvailable)
                  .map((p) => (
                    <div
                      key={p.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        padding: '8px 12px',
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--color-beige)',
                        fontSize: '0.9rem',
                      }}
                    >
                      <span>
                        <strong>{language === 'te' ? p.nameTelugu : p.name}</strong> ({p.availableQty}{' '}
                        {p.unit})
                      </span>
                      <strong>
                        ₹{p.price}/{p.unit}
                      </strong>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Delivery Request Modal */}
      <Modal
        open={Boolean(requestTarget)}
        title={t.buyer.requestModalTitle}
        onClose={() => setRequestTarget(null)}
      >
        {requestTarget && (
          <form onSubmit={handleRequestSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div
              style={{
                padding: '12px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--color-mint-soft)',
                border: '1px solid var(--color-mint-border)',
              }}
            >
              <strong>
                {language === 'te'
                  ? requestTarget.product.nameTelugu
                  : requestTarget.product.name}
              </strong>{' '}
              — ₹{requestTarget.product.price}/{requestTarget.product.unit} •{' '}
              {requestTarget.product.location}
            </div>

            <div className="field-group">
              <label htmlFor="req-qty" className="field-label">
                {t.buyer.quantityLabel} ({requestTarget.product.unit})
              </label>
              <input
                id="req-qty"
                type="number"
                min="1"
                max={requestTarget.product.availableQty}
                className="input"
                value={reqQty}
                onChange={(e) => setReqQty(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label htmlFor="req-drop" className="field-label">
                {t.buyer.dropLocationLabel}
              </label>
              <LocationPicker
                value={dropLocStruct}
                onChange={(loc) => { setDropLocStruct(loc); setShowDropLocError(false); setFormError(''); }}
                idPrefix="req-drop-loc"
                required
                showError={showDropLocError}
              />
            </div>

            <div className="field-group">
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.9rem' }}>
                <input
                  type="checkbox"
                  checked={saveAsAddress}
                  onChange={(e) => setSaveAsAddress(e.target.checked)}
                  style={{ width: '16px', height: '16px' }}
                />
                {t.location?.saveAsAddress || 'Save as my address'}
              </label>
            </div>

            <div className="field-group">
              <label htmlFor="req-notes" className="field-label">
                {t.buyer.notesLabel}
              </label>
              <input
                id="req-notes"
                type="text"
                className="input"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Near Panchayat office"
              />
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: '10px 12px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--color-beige)',
                fontWeight: 700,
              }}
            >
              <span>{t.buyer.estimatedTotal}</span>
              <span>₹{Math.max(0, Number(reqQty || 0) * requestTarget.product.price)}</span>
            </div>

            {formError && <p className="error-text">{formError}</p>}

            <button type="submit" className="btn btn-primary btn-lg">
              {t.buyer.submitRequest}
            </button>
          </form>
        )}
      </Modal>
    </div>
  );
}
