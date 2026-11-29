import { useState } from 'react';
import StatusBadge from '../components/StatusBadge';
import VoiceAssistantBar from '../components/VoiceAssistantBar';
import { useApp } from '../context/AppContext';

export default function ActivityPage() {
  const {
    t,
    activitySummary,
    navigateTo,
    respondShoppingApproval,
  } = useApp();
  const [tab, setTab] = useState('all');

  const buyerOrders = activitySummary?.buyerOrders || [];
  const sellerOrders = activitySummary?.sellerOrders || [];
  const shopping = activitySummary?.shopping || [];
  const parcels = activitySummary?.parcels || [];
  const driverTrips = activitySummary?.driverTrips || [];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{t.activity.title}</h1>
          <p className="page-subtitle">{t.activity.subtitle}</p>
        </div>

        <div className="segmented-bar" role="tablist" aria-label="Activity Filter">
          {[
            { id: 'all', label: 'All' },
            { id: 'marketplace', label: `Marketplace (${buyerOrders.length + sellerOrders.length})` },
            { id: 'shopping', label: `Shopping (${shopping.length})` },
            { id: 'parcels', label: `Parcels (${parcels.length})` },
            { id: 'driver', label: `Driver (${driverTrips.length})` },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className={`segmented-btn ${tab === item.id ? 'active' : ''}`}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <VoiceAssistantBar />

      <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
        {(tab === 'all' || tab === 'marketplace') && (
          <section className="section-column">
            <div className="section-head">
              <h2 className="section-title">Marketplace Orders (Buyer &amp; Seller)</h2>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => navigateTo('marketplace')}
              >
                Open Marketplace
              </button>
            </div>
            {buyerOrders.length + sellerOrders.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
                No marketplace purchase or seller orders yet.
              </p>
            ) : (
              <div className="records-stack">
                {buyerOrders.map((ord) => (
                  <article key={`b_${ord.id}`} className="record-card">
                    <div className="record-card__top">
                      <div>
                        <div className="meta-line">
                          <strong>BUYER ORDER</strong>
                          <span className="meta-sep">·</span>
                          <span className="font-mono">{ord.id}</span>
                        </div>
                        <h3 className="record-card__title">{ord.productTitle}</h3>
                      </div>
                      <StatusBadge status={ord.status} />
                    </div>
                    <div className="meta-line">
                      <span>Seller: {ord.sellerName}</span>
                      <span className="meta-sep">·</span>
                      <span className="font-mono">₹{ord.totalPrice}</span>
                      <span className="meta-sep">·</span>
                      <span>
                        {ord.pickupLocation} → {ord.dropLocation}
                      </span>
                    </div>
                  </article>
                ))}
                {sellerOrders.map((ord) => (
                  <article key={`s_${ord.id}`} className="record-card">
                    <div className="record-card__top">
                      <div>
                        <div className="meta-line">
                          <strong style={{ color: 'var(--accent-teal)' }}>INCOMING SALE</strong>
                          <span className="meta-sep">·</span>
                          <span className="font-mono">{ord.id}</span>
                        </div>
                        <h3 className="record-card__title">{ord.productTitle}</h3>
                      </div>
                      <StatusBadge status={ord.status} />
                    </div>
                    <div className="meta-line">
                      <span>Buyer: {ord.buyerName}</span>
                      <span className="meta-sep">·</span>
                      <span className="font-mono">₹{ord.totalPrice}</span>
                      <span className="meta-sep">·</span>
                      <span>Drop: {ord.dropLocation}</span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {(tab === 'all' || tab === 'shopping') && (
          <section className="section-column">
            <div className="section-head">
              <h2 className="section-title">Shopping Assistance Lists</h2>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => navigateTo('shopping')}
              >
                Open Shopping Assistance
              </button>
            </div>
            {shopping.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
                No shopping assistance requests yet.
              </p>
            ) : (
              <div className="records-stack">
                {shopping.map((req) => (
                  <article key={req.id} className="record-card">
                    <div className="record-card__top">
                      <div>
                        <div className="meta-line">
                          <span className="font-mono">{req.id}</span>
                          <span className="meta-sep">·</span>
                          <span className="font-mono">{req.items.length} items</span>
                        </div>
                        <h3 className="record-card__title">{req.title}</h3>
                      </div>
                      <StatusBadge status={req.status} />
                    </div>
                    <div className="meta-line">
                      <span>
                        {req.shoppingLocation} → {req.deliveryLocation}
                      </span>
                      {req.actualTotal > 0 && (
                        <>
                          <span className="meta-sep">·</span>
                          <span className="font-mono">Actual: ₹{req.actualTotal}</span>
                        </>
                      )}
                    </div>
                    {req.status === 'APPROVAL_NEEDED' && (
                      <div className="record-card__actions">
                        <button
                          type="button"
                          className="btn btn-teal btn-sm"
                          onClick={() => respondShoppingApproval(req.id, 'APPROVED')}
                        >
                          Approve Price / Substitutes
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {(tab === 'all' || tab === 'parcels') && (
          <section className="section-column">
            <div className="section-head">
              <h2 className="section-title">Independent Parcel Dispatches</h2>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => navigateTo('transport')}
              >
                Open Transport
              </button>
            </div>
            {parcels.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
                No independent parcel dispatches yet.
              </p>
            ) : (
              <div className="records-stack">
                {parcels.map((pcl) => (
                  <article key={pcl.id} className="record-card">
                    <div className="record-card__top">
                      <div>
                        <div className="meta-line">
                          <span className="font-mono">{pcl.id}</span>
                          <span className="meta-sep">·</span>
                          <span>{pcl.size}</span>
                          <span className="meta-sep">·</span>
                          <span className="font-mono">{pcl.weightKg} kg</span>
                        </div>
                        <h3 className="record-card__title">{pcl.parcelName}</h3>
                      </div>
                      <StatusBadge status={pcl.status} />
                    </div>
                    <div className="meta-line">
                      <span>
                        {pcl.pickupLocation} → {pcl.destinationLocation}
                      </span>
                      <span className="meta-sep">·</span>
                      <span>Receiver: {pcl.receiverName}</span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {(tab === 'all' || tab === 'driver') && (
          <section className="section-column">
            <div className="section-head">
              <h2 className="section-title">Driver Trips &amp; Fulfilments</h2>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => navigateTo('driver')}
              >
                Open Driver Board
              </button>
            </div>
            {driverTrips.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
                No active driver assignments for this participant.
              </p>
            ) : (
              <div className="records-stack">
                {driverTrips.map((trip) => (
                  <article key={`drv_${trip.serviceType}_${trip.id}`} className="record-card">
                    <div className="record-card__top">
                      <div>
                        <div className="meta-line">
                          <strong style={{ color: 'var(--accent-teal)' }}>{trip.serviceType}</strong>
                          <span className="meta-sep">·</span>
                          <span className="font-mono">{trip.id}</span>
                        </div>
                        <h3 className="record-card__title">{trip.title}</h3>
                      </div>
                      <StatusBadge status={trip.status} />
                    </div>
                    <div className="meta-line">
                      <span>
                        {trip.pickupLocation} → {trip.destinationLocation}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
