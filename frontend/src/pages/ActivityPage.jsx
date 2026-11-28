import { useState } from 'react';
import StatusBadge from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import './pages.css';

export default function ActivityPage() {
  const { language, t, requests, userProfile } = useApp();
  const [tab, setTab] = useState('buyer');

  const buyerItems = requests.filter((r) => r.buyerId === userProfile.id);
  const sellerItems = requests.filter((r) => r.sellerId === 1);
  const driverItems = requests.filter((r) => r.status !== 'PENDING');

  const activeList = tab === 'buyer' ? buyerItems : tab === 'seller' ? sellerItems : driverItems;

  return (
    <div className="page-stack">
      <div>
        <h1 className="page-title">{t.activity.title}</h1>
        <p className="page-subtitle">{t.activity.subtitle}</p>
      </div>

      <div className="category-row">
        <button
          type="button"
          className={`category-pill ${tab === 'buyer' ? 'active' : ''}`}
          onClick={() => setTab('buyer')}
        >
          {t.activity.buyerTab} ({buyerItems.length})
        </button>
        <button
          type="button"
          className={`category-pill ${tab === 'seller' ? 'active' : ''}`}
          onClick={() => setTab('seller')}
        >
          {t.activity.sellerTab} ({sellerItems.length})
        </button>
        <button
          type="button"
          className={`category-pill ${tab === 'driver' ? 'active' : ''}`}
          onClick={() => setTab('driver')}
        >
          {t.activity.driverTab} ({driverItems.length})
        </button>
      </div>

      {activeList.length === 0 ? (
        <div className="card empty-box">
          <p style={{ margin: 0 }}>No activity recorded in this section yet.</p>
        </div>
      ) : (
        <div className="grid-2">
          {activeList.map((item) => (
            <article key={item.id} className="card request-card">
              <div className="request-top">
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.05rem' }}>
                    #{item.id} • {language === 'te' ? item.productNameTelugu : item.productName} (
                    {item.quantity} {item.unit})
                  </h3>
                  <div style={{ fontSize: '0.86rem', color: 'var(--color-muted)' }}>
                    {item.pickupLocation} → {item.dropLocation} • ₹{item.totalPrice}
                  </div>
                </div>
                <StatusBadge status={item.status} />
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
