import { Check, MapPin, Navigation, Truck, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import StatusBadge from '../components/StatusBadge';
import { useApp } from '../context/AppContext';

const SERVICE_FILTER_OPTIONS = [
  { id: 'ALL', label: 'All Services' },
  { id: 'MARKETPLACE', label: 'Marketplace' },
  { id: 'SHOPPING', label: 'Shopping Assistance' },
  { id: 'PARCEL', label: 'Independent Parcels' },
];

export default function DriverPage() {
  const {
    t,
    driverRouteFilter,
    driverVehicleDraft,
    setDriverVehicleDraft,
    driverRoutes,
    driverDiscoverList,
    driverAssignments,
    applyDriverRoute,
    claimDriverRequest,
    skipDriverRequest,
    changeMarketplaceOrderStatus,
    changeShoppingStatus,
    changeParcelStatus,
    navigateTo,
    showToast,
  } = useApp();

  const [originInput, setOriginInput] = useState(driverRouteFilter.origin || 'Mangalagiri');
  const [destInput, setDestInput] = useState(driverRouteFilter.destination || 'Tenali');
  const [serviceFilter, setServiceFilter] = useState(driverRouteFilter.serviceType || 'ALL');
  const [includeAll, setIncludeAll] = useState(Boolean(driverRouteFilter.includeAll));
  const vehicleType = driverVehicleDraft;
  const setVehicleType = setDriverVehicleDraft;

  useEffect(() => {
    setOriginInput(driverRouteFilter.origin || '');
    setDestInput(driverRouteFilter.destination || '');
    setServiceFilter(driverRouteFilter.serviceType || 'ALL');
    setIncludeAll(Boolean(driverRouteFilter.includeAll));
  }, [driverRouteFilter]);

  const handleApplyRoute = async (e) => {
    e.preventDefault();
    await applyDriverRoute({
      originLocation: originInput,
      destinationLocation: destInput,
      vehicleType,
      serviceType: serviceFilter,
      includeAll,
    });
  };

  const handleServiceTab = async (nextService) => {
    setServiceFilter(nextService);
    await applyDriverRoute({
      originLocation: originInput,
      destinationLocation: destInput,
      vehicleType,
      serviceType: nextService,
      includeAll,
    });
  };

  const handleAccept = async (req) => {
    try {
      await claimDriverRequest(req.serviceType, req.id);
    } catch (err) {
      showToast(err.message || 'Could not claim request', 'error');
    }
  };

  const advanceTripStatus = async (trip) => {
    if (trip.serviceType === 'MARKETPLACE') {
      const next = trip.status === 'ACCEPTED' ? 'IN_TRANSIT' : 'DELIVERED';
      await changeMarketplaceOrderStatus(trip.id, next);
    } else if (trip.serviceType === 'PARCEL') {
      const next =
        trip.status === 'ACCEPTED'
          ? 'PICKED_UP'
          : trip.status === 'PICKED_UP'
            ? 'IN_TRANSIT'
            : 'DELIVERED';
      await changeParcelStatus(trip.id, next);
    } else if (trip.serviceType === 'SHOPPING') {
      if (trip.status === 'ACCEPTED') {
        await changeShoppingStatus(trip.id, 'SHOPPING');
      } else if (trip.status === 'PURCHASED') {
        await changeShoppingStatus(trip.id, 'IN_TRANSIT');
      } else if (trip.status === 'IN_TRANSIT') {
        await changeShoppingStatus(trip.id, 'DELIVERED');
      } else {
        navigateTo('shopping', { shoppingTab: 'driver' });
      }
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{t.driver.title}</h1>
          <p className="page-subtitle">{t.driver.subtitle}</p>
        </div>
      </div>

      <div className="info-banner">
        Voluntary Corridor Matching: No background GPS tracking. Enter only the origin and destination route you plan to travel today.
      </div>

      {/* Voluntary Route Input Card */}
      <section className="surface-card" style={{ marginBottom: '24px' }}>
        <h2 style={{ margin: '0 0 14px', fontSize: '1.15rem' }}>
          {t.driver.routeTitle}
        </h2>
        <form
          onSubmit={handleApplyRoute}
          style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
        >
          <div className="form-grid-2">
            <div className="field-group">
              <label htmlFor="drv-origin" className="field-label">
                {t.driver.origin}
              </label>
              <input
                id="drv-origin"
                type="text"
                className="input"
                value={originInput}
                onChange={(e) => setOriginInput(e.target.value)}
                placeholder="e.g. Mangalagiri"
              />
            </div>
            <div className="field-group">
              <label htmlFor="drv-dest" className="field-label">
                {t.driver.destination}
              </label>
              <input
                id="drv-dest"
                type="text"
                className="input"
                value={destInput}
                onChange={(e) => setDestInput(e.target.value)}
                placeholder="e.g. Tenali"
              />
            </div>
          </div>

          <div className="form-grid-2" style={{ alignItems: 'end' }}>
            <div className="field-group">
              <label htmlFor="drv-vehicle" className="field-label">
                {t.driver.vehicleType}
              </label>
              <select
                id="drv-vehicle"
                className="select"
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value)}
              >
                <option value="Two-Wheeler (Up to 25 kg)">Two-Wheeler (Up to 25 kg)</option>
                <option value="Cargo Auto (Up to 500 kg)">Cargo Auto (Up to 500 kg)</option>
                <option value="Mini Pickup Truck (Up to 1500 kg)">Mini Pickup Truck (Up to 1500 kg)</option>
              </select>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
              <button type="submit" className="btn btn-primary">
                <Navigation size={15} />
                <span>{t.driver.applyRoute}</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={async () => {
                  setOriginInput('');
                  setDestInput('');
                  setIncludeAll(true);
                  await applyDriverRoute({
                    originLocation: '',
                    destinationLocation: '',
                    serviceType: serviceFilter,
                    includeAll: true,
                  });
                }}
              >
                Show All Open
              </button>
            </div>
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.88rem' }}>
            <input
              type="checkbox"
              checked={includeAll}
              onChange={(e) => setIncludeAll(e.target.checked)}
            />
            <span>{t.driver.showAllToggle}</span>
          </label>
        </form>

        {driverRoutes.length > 0 && (
          <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px solid var(--border-hairline)' }}>
            <div className="meta-line" style={{ marginBottom: '8px', fontWeight: 600 }}>
              <span>{t.driver.recentRoutes}:</span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {driverRoutes.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className="voice-shortcut-btn"
                  onClick={async () => {
                    setOriginInput(r.originLocation);
                    setDestInput(r.destinationLocation);
                    await applyDriverRoute({
                      originLocation: r.originLocation,
                      destinationLocation: r.destinationLocation,
                      serviceType: serviceFilter,
                      includeAll,
                    });
                  }}
                >
                  {r.originLocation} → {r.destinationLocation}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      <div className="two-col-layout">
        {/* Compatible Requests Across All 3 Services */}
        <section className="section-column" aria-labelledby="driver-discover-heading">
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '10px', marginBottom: '14px' }}>
            <h2 id="driver-discover-heading" style={{ margin: 0, fontSize: '1.15rem' }}>
              {t.driver.discoverTitle} ({driverDiscoverList.length})
            </h2>
          </div>

          <div className="category-tabs" role="group" aria-label="Filter by Service Type">
            {SERVICE_FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`category-tab ${serviceFilter === opt.id ? 'active' : ''}`}
                onClick={() => handleServiceTab(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {driverDiscoverList.length === 0 ? (
            <div className="empty-state">
              <p style={{ margin: 0 }}>{t.driver.noMatches}</p>
            </div>
          ) : (
            <div className="records-stack">
              {driverDiscoverList.map((req) => (
                <article key={`${req.serviceType}_${req.id}`} className="record-card">
                  <div className="record-card__top">
                    <div>
                      <div className="meta-line" style={{ marginBottom: '4px' }}>
                        <strong style={{ color: 'var(--accent-teal)' }}>{req.serviceType}</strong>
                        <span className="meta-sep">·</span>
                        <span className="font-mono">{req.id}</span>
                        <span className="meta-sep">·</span>
                        <span>{req.compatibility === 'EXACT_CORRIDOR' ? 'Exact Route Match' : req.compatibility === 'PARTIAL_CORRIDOR' ? 'Partial Match' : 'Open Corridor'}</span>
                      </div>
                      <h3 className="record-card__title">{req.title}</h3>
                    </div>
                    <StatusBadge status={req.status} />
                  </div>

                  <div className="meta-line">
                    <MapPin size={14} color="var(--accent-teal)" />
                    <span>{req.pickupLocation}</span>
                    <span className="meta-sep">→</span>
                    <span>{req.destinationLocation}</span>
                  </div>

                  <div className="meta-line">
                    <span>{req.subtitle}</span>
                    <span className="meta-sep">·</span>
                    <span className="font-mono">{req.meta}</span>
                  </div>

                  <div className="record-card__actions">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => handleAccept(req)}
                    >
                      <Check size={14} />
                      <span>{t.driver.acceptBtn}</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => skipDriverRequest(req.serviceType, req.id)}
                    >
                      <X size={14} />
                      <span>{t.driver.skipBtn}</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Active & Completed Driver Assignments */}
        <section className="section-column" aria-labelledby="driver-trips-heading">
          <h2 id="driver-trips-heading" style={{ margin: '0 0 14px', fontSize: '1.15rem' }}>
            {t.driver.activeTripsTitle} ({driverAssignments.length})
          </h2>

          {driverAssignments.length === 0 ? (
            <div className="empty-state">
              <Truck size={28} color="var(--text-muted)" style={{ margin: '0 auto 8px' }} />
              <p style={{ margin: 0 }}>{t.driver.noTrips}</p>
            </div>
          ) : (
            <div className="records-stack">
              {driverAssignments.map((trip) => (
                <article key={`${trip.serviceType}_${trip.id}`} className="record-card">
                  <div className="record-card__top">
                    <div>
                      <div className="meta-line" style={{ marginBottom: '4px' }}>
                        <strong style={{ color: 'var(--accent-teal)' }}>{trip.serviceType}</strong>
                        <span className="meta-sep">·</span>
                        <span className="font-mono">{trip.id}</span>
                      </div>
                      <h3 className="record-card__title">{trip.title}</h3>
                    </div>
                    <StatusBadge status={trip.status} />
                  </div>

                  <div className="meta-line">
                    <span>{trip.pickupLocation}</span>
                    <span className="meta-sep">→</span>
                    <span>{trip.destinationLocation}</span>
                  </div>

                  {trip.status !== 'DELIVERED' && trip.status !== 'CANCELLED' && (
                    <div className="record-card__actions">
                      {trip.serviceType === 'SHOPPING' &&
                        ['ACCEPTED', 'SHOPPING', 'APPROVAL_NEEDED'].includes(trip.status) && (
                          <button
                            type="button"
                            className="btn btn-teal btn-sm"
                            onClick={() => navigateTo('shopping', { shoppingTab: 'driver' })}
                          >
                            Log Store Prices &amp; Items
                          </button>
                        )}
                      {!(
                        trip.serviceType === 'SHOPPING' &&
                        ['SHOPPING', 'APPROVAL_NEEDED'].includes(trip.status)
                      ) && (
                        <button
                          type="button"
                          className="btn btn-ink btn-sm"
                          onClick={() => advanceTripStatus(trip)}
                        >
                          {trip.status === 'IN_TRANSIT'
                            ? 'Mark Delivered'
                            : trip.serviceType === 'PARCEL' && trip.status === 'ACCEPTED'
                              ? 'Mark Picked Up'
                              : trip.serviceType === 'SHOPPING' && trip.status === 'ACCEPTED'
                                ? 'Start Shopping'
                                : 'Mark In Transit'}
                        </button>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
