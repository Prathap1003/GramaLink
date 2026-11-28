import { CheckCircle2, History, Navigation, ShieldCheck, Truck, XCircle } from 'lucide-react';
import { useState } from 'react';
import LocationPicker from '../components/LocationPicker';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import VoiceAssistantBar from '../components/VoiceAssistantBar';
import { useApp } from '../context/AppContext';
import { DEFAULT_BUYER_LOCATION, DEFAULT_SELLER_LOCATION } from '../services/locationService';
import { ASSET_IMAGES } from '../services/mockData';
import './pages.css';

export default function DriverPage() {
  const {
    language,
    t,
    requests,
    routeHistory,
    driverRoute,
    selectDriverRoute,
    updateRequestStatus,
    userProfile,
  } = useApp();

  const [originLoc, setOriginLoc] = useState(DEFAULT_SELLER_LOCATION);
  const [destLoc, setDestLoc] = useState(DEFAULT_BUYER_LOCATION);
  const [showOriginError, setShowOriginError] = useState(false);
  const [showDestError, setShowDestError] = useState(false);
  const [showAllPending, setShowAllPending] = useState(false);
  const [confirmDecision, setConfirmDecision] = useState(null);

  const handleApplyRoute = (e) => {
    e.preventDefault();
    if (!originLoc.village) { setShowOriginError(true); return; }
    if (!destLoc.village) { setShowDestError(true); return; }
    setShowOriginError(false);
    setShowDestError(false);
    setShowAllPending(false);
    selectDriverRoute(originLoc.village, destLoc.village);
  };

  const pendingRequests = requests.filter((req) => {
    if (req.status !== 'PENDING') return false;
    if (showAllPending) return true;
    const matchOrigin =
      !driverRoute.origin ||
      req.pickupLocation.toLowerCase().includes(driverRoute.origin.toLowerCase());
    const matchDest =
      !driverRoute.destination ||
      req.dropLocation.toLowerCase().includes(driverRoute.destination.toLowerCase());
    return matchOrigin && matchDest;
  });

  const acceptedDeliveries = requests.filter(
    (req) =>
      (req.status === 'ACCEPTED' || req.status === 'IN_TRANSIT' || req.status === 'DELIVERED') &&
      (!req.driverName || req.driverName === userProfile.name || req.driverName === 'Venkatesh')
  );

  return (
    <div className="page-stack">
      <div className="hero-grid" style={{ padding: '20px' }}>
        <div>
          <span className="hero-badge">
            <ShieldCheck size={15} />
            Voluntary Route Selection
          </span>
          <h1 className="page-title">{t.driver.title}</h1>
          <p className="page-subtitle">{t.driver.subtitle}</p>
          <p style={{ margin: '10px 0 0', fontSize: '0.88rem', color: 'var(--color-brown)' }}>
            {t.driver.voluntaryNote}
          </p>
        </div>
        <div className="hero-media">
          <img
            src={ASSET_IMAGES.ruralDriver}
            alt="Rural delivery driver loading produce crates onto a cargo auto on a village road"
          />
        </div>
      </div>

      <VoiceAssistantBar
        examples={[
          'My route is Kurnool to Nandyal',
          'Show delivery requests on my route',
          'Show my accepted deliveries',
        ]}
      />

      {/* Route Selection & History */}
      <section className="card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Navigation size={20} color="var(--color-agri)" />
          <h2 style={{ margin: 0, fontSize: '1.2rem', color: 'var(--color-forest)' }}>
            {t.driver.selectRouteTitle}
          </h2>
        </div>

        <form onSubmit={handleApplyRoute} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="grid-2">
            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  marginBottom: '10px',
                  fontWeight: 700,
                  fontSize: '0.9rem',
                  color: 'var(--color-forest)',
                }}
              >
                <Navigation size={16} color="var(--color-agri)" />
                {t.driver.originLabel}
              </div>
              <LocationPicker
                value={originLoc}
                onChange={(loc) => { setOriginLoc(loc); setShowOriginError(false); }}
                idPrefix="driver-origin"
                required
                showError={showOriginError}
              />
            </div>

            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  marginBottom: '10px',
                  fontWeight: 700,
                  fontSize: '0.9rem',
                  color: 'var(--color-forest)',
                }}
              >
                <Truck size={16} color="var(--color-agri)" />
                {t.driver.destinationLabel}
              </div>
              <LocationPicker
                value={destLoc}
                onChange={(loc) => { setDestLoc(loc); setShowDestError(false); }}
                idPrefix="driver-dest"
                required
                showError={showDestError}
              />
            </div>
          </div>

          <div>
            <button type="submit" className="btn btn-primary btn-lg">
              <Truck size={18} />
              <span>{t.driver.applyRoute}</span>
            </button>
          </div>
        </form>

        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '0.86rem',
              fontWeight: 700,
              color: 'var(--color-brown)',
              marginBottom: '8px',
            }}
          >
            <History size={15} />
            <span>{t.driver.recentRoutes}</span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {routeHistory.map((r) => {
              const isSelected =
                !showAllPending &&
                r.origin.toLowerCase() === driverRoute.origin.toLowerCase() &&
                r.destination.toLowerCase() === driverRoute.destination.toLowerCase();
              return (
                <button
                  key={r.id}
                  type="button"
                  className={`category-pill ${isSelected ? 'active' : ''}`}
                  onClick={() => {
                    // Sync pickers from route history (village string → find in location data)
                    setOriginLoc((prev) => ({ ...prev, village: r.origin }));
                    setDestLoc((prev) => ({ ...prev, village: r.destination }));
                    setShowAllPending(false);
                    selectDriverRoute(r.origin, r.destination);
                  }}
                >
                  {r.origin} → {r.destination}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Matching Delivery Requests */}
      <section className="page-stack" style={{ gap: '14px' }}>
        <div className="section-header">
          <h2 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--color-forest)' }}>
            {t.driver.matchingTitle} (
            {showAllPending ? 'All' : `${driverRoute.origin} → ${driverRoute.destination}`})
          </h2>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setShowAllPending((prev) => !prev)}
          >
            {showAllPending ? `${driverRoute.origin} → ${driverRoute.destination}` : t.driver.showAllPending}
          </button>
        </div>

        {pendingRequests.length === 0 ? (
          <div className="card empty-box">
            <p style={{ margin: 0 }}>{t.driver.noMatching}</p>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setShowAllPending(true)}
            >
              {t.driver.showAllPending}
            </button>
          </div>
        ) : (
          <div className="grid-2">
            {pendingRequests.map((req) => (
              <article key={req.id} className="card request-card">
                <div className="request-top">
                  <div>
                    <h3 style={{ margin: 0, fontSize: '1.08rem', color: 'var(--color-charcoal)' }}>
                      {language === 'te' ? req.productNameTelugu : req.productName} • {req.quantity}{' '}
                      {req.unit}
                    </h3>
                    <div style={{ fontSize: '0.86rem', color: 'var(--color-muted)', marginTop: '2px' }}>
                      Buyer: <strong>{req.buyerName}</strong> • Seller: <strong>{req.sellerName}</strong>
                    </div>
                  </div>
                  <StatusBadge status={req.status} />
                </div>

                <div className="route-pill">
                  <span>
                    {t.driver.pickup}: <strong>{req.pickupLocation}</strong> → {t.driver.drop}:{' '}
                    <strong>{req.dropLocation}</strong>
                  </span>
                </div>

                {req.notes && (
                  <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--color-brown)' }}>
                    Note: {req.notes}
                  </p>
                )}

                <div style={{ display: 'flex', gap: '8px', marginTop: 'auto' }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ flex: 1 }}
                    onClick={() => setConfirmDecision({ req, status: 'ACCEPTED' })}
                  >
                    <CheckCircle2 size={16} />
                    <span>{t.driver.accept}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => setConfirmDecision({ req, status: 'REJECTED' })}
                  >
                    <XCircle size={16} />
                    <span>{t.driver.reject}</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Accepted Deliveries */}
      <section className="page-stack" style={{ gap: '14px' }}>
        <h2 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--color-forest)' }}>
          {t.driver.acceptedTitle} ({acceptedDeliveries.length})
        </h2>

        {acceptedDeliveries.length === 0 ? (
          <div className="card empty-box">
            <p style={{ margin: 0 }}>{t.driver.noAccepted}</p>
          </div>
        ) : (
          <div className="grid-2">
            {acceptedDeliveries.map((req) => (
              <article key={req.id} className="card request-card">
                <div className="request-top">
                  <div>
                    <h3 style={{ margin: 0, fontSize: '1.05rem' }}>
                      #{req.id} • {language === 'te' ? req.productNameTelugu : req.productName} (
                      {req.quantity} {req.unit})
                    </h3>
                    <div style={{ fontSize: '0.86rem', color: 'var(--color-muted)' }}>
                      {req.pickupLocation} → {req.dropLocation}
                    </div>
                  </div>
                  <StatusBadge status={req.status} />
                </div>

                <div style={{ display: 'flex', gap: '8px' }}>
                  {req.status === 'ACCEPTED' && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => updateRequestStatus(req.id, 'IN_TRANSIT')}
                    >
                      {t.driver.markTransit}
                    </button>
                  )}
                  {(req.status === 'ACCEPTED' || req.status === 'IN_TRANSIT') && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => updateRequestStatus(req.id, 'DELIVERED')}
                    >
                      {t.driver.markDelivered}
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Confirmation Modal */}
      <Modal
        open={Boolean(confirmDecision)}
        title={t.voice.confirmAction}
        onClose={() => setConfirmDecision(null)}
      >
        {confirmDecision && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <p style={{ margin: 0 }}>
              {confirmDecision.status === 'ACCEPTED'
                ? `Accept delivery #${confirmDecision.req.id} (${confirmDecision.req.pickupLocation} → ${confirmDecision.req.dropLocation})?`
                : `Skip delivery request #${confirmDecision.req.id}?`}
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setConfirmDecision(null)}
              >
                {t.voice.cancel}
              </button>
              <button
                type="button"
                className={confirmDecision.status === 'ACCEPTED' ? 'btn btn-primary' : 'btn btn-danger'}
                onClick={() => {
                  updateRequestStatus(confirmDecision.req.id, confirmDecision.status);
                  setConfirmDecision(null);
                }}
              >
                {t.voice.confirm}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
