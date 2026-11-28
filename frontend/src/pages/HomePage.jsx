import { ArrowRight, ShoppingBasket, Sprout, Truck, Volume2 } from 'lucide-react';
import ProductCard from '../components/ProductCard';
import VoiceAssistantBar from '../components/VoiceAssistantBar';
import { useApp } from '../context/AppContext';
import { ASSET_IMAGES } from '../services/mockData';
import './pages.css';

export default function HomePage() {
  const { t, navigateTo, products, sellers, setBuyerSearchQuery } = useApp();

  const featuredProducts = products.filter((p) => p.isAvailable).slice(0, 3);

  return (
    <div className="page-stack">
      {/* Hero Section */}
      <section className="hero-grid">
        <div>
          <span className="hero-badge">
            <Volume2 size={15} />
            {t.home.badge}
          </span>
          <h1 className="hero-heading">{t.home.heroTitle}</h1>
          <p className="hero-desc">{t.home.heroSubtitle}</p>
          <div className="hero-cta-row">
            <button
              type="button"
              className="btn btn-primary btn-lg"
              onClick={() => navigateTo('buyer')}
            >
              <ShoppingBasket size={19} />
              <span>{t.home.startBuying}</span>
            </button>
            <button
              type="button"
              className="btn btn-outline btn-lg"
              onClick={() => navigateTo('seller')}
            >
              <Sprout size={19} />
              <span>{t.home.startSelling}</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-lg"
              onClick={() => navigateTo('driver')}
            >
              <Truck size={19} />
              <span>{t.home.startDriving}</span>
            </button>
          </div>
        </div>

        <div className="hero-media">
          <img
            src={ASSET_IMAGES.heroMarket}
            alt="Indian farmers and rural sellers at a sunlit village marketplace with fresh vegetables and a cargo delivery vehicle"
          />
        </div>
      </section>

      {/* Voice-First Interface */}
      <VoiceAssistantBar />

      {/* Three Village Roles */}
      <section className="page-stack" style={{ gap: '14px' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.35rem', color: 'var(--color-forest)' }}>
            {t.home.chooseRoleTitle}
          </h2>
          <p className="page-subtitle">{t.home.chooseRoleSubtitle}</p>
        </div>

        <div className="grid-3">
          <button
            type="button"
            className="card role-card"
            onClick={() => navigateTo('buyer')}
          >
            <span className="role-icon-box">
              <ShoppingBasket size={22} />
            </span>
            <h3 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--color-forest)' }}>
              {t.home.buyerCardTitle}
            </h3>
            <p style={{ margin: 0, color: 'var(--color-muted)', fontSize: '0.92rem' }}>
              {t.home.buyerCardDesc}
            </p>
            <span
              style={{
                marginTop: 'auto',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontWeight: 700,
                color: 'var(--color-agri)',
                fontSize: '0.9rem',
              }}
            >
              {t.nav.buyer} <ArrowRight size={16} />
            </span>
          </button>

          <button
            type="button"
            className="card role-card"
            onClick={() => navigateTo('seller')}
          >
            <span className="role-icon-box">
              <Sprout size={22} />
            </span>
            <h3 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--color-forest)' }}>
              {t.home.sellerCardTitle}
            </h3>
            <p style={{ margin: 0, color: 'var(--color-muted)', fontSize: '0.92rem' }}>
              {t.home.sellerCardDesc}
            </p>
            <span
              style={{
                marginTop: 'auto',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontWeight: 700,
                color: 'var(--color-agri)',
                fontSize: '0.9rem',
              }}
            >
              {t.nav.seller} <ArrowRight size={16} />
            </span>
          </button>

          <button
            type="button"
            className="card role-card"
            onClick={() => navigateTo('driver')}
          >
            <span className="role-icon-box">
              <Truck size={22} />
            </span>
            <h3 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--color-forest)' }}>
              {t.home.driverCardTitle}
            </h3>
            <p style={{ margin: 0, color: 'var(--color-muted)', fontSize: '0.92rem' }}>
              {t.home.driverCardDesc}
            </p>
            <span
              style={{
                marginTop: 'auto',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontWeight: 700,
                color: 'var(--color-agri)',
                fontSize: '0.9rem',
              }}
            >
              {t.nav.driver} <ArrowRight size={16} />
            </span>
          </button>
        </div>
      </section>

      {/* Featured Nearby Produce */}
      <section className="page-stack" style={{ gap: '14px' }}>
        <div className="section-header">
          <h2 style={{ margin: 0, fontSize: '1.35rem', color: 'var(--color-forest)' }}>
            {t.home.featuredTitle}
          </h2>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => {
              setBuyerSearchQuery('');
              navigateTo('buyer');
            }}
          >
            <span>{t.home.viewAllMarket}</span>
            <ArrowRight size={15} />
          </button>
        </div>

        <div className="grid-3">
          {featuredProducts.map((product) => {
            const seller = sellers.find((s) => s.id === product.sellerId);
            return (
              <ProductCard
                key={product.id}
                product={product}
                seller={seller}
                onViewSeller={() => navigateTo('buyer')}
                onRequestDelivery={() => navigateTo('buyer')}
              />
            );
          })}
        </div>
      </section>
    </div>
  );
}
