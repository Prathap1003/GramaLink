import { ArrowRight, MapPin, Package, ShoppingBag, Store, Truck } from 'lucide-react';
import { useState } from 'react';
import heroHubImg from '../assets/images/hero_rural_commerce_hub.jpg';
import marketplaceImg from '../assets/images/marketplace_general_goods.jpg';
import shoppingImg from '../assets/images/shopping_assistance_errand.jpg';
import transportImg from '../assets/images/transport_parcel_handoff.jpg';
import ProductCard from '../components/ProductCard';
import VoiceAssistantBar from '../components/VoiceAssistantBar';
import { useApp } from '../context/AppContext';
import { locationToFullLabel } from '../services/locationService';
import { discoverProductsByLocation } from '../services/productDiscoveryService';

export default function HomePage() {
  const {
    t,
    navigateTo,
    products,
    buyerLocation,
    activitySummary,
    setBuyerSearchQuery,
    setBuyerCategory,
  } = useApp();
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const featured = discoverProductsByLocation({
    products,
    buyerLocation,
  }).results.slice(0, 3);

  const activeBuyerCount = activitySummary?.buyerOrders?.length || 0;
  const activeSellerCount = activitySummary?.sellerOrders?.length || 0;
  const activeShopCount = activitySummary?.shopping?.length || 0;
  const activeParcelCount = activitySummary?.parcels?.length || 0;

  return (
    <div>
      {/* Location Context Strip */}
      <div className="toolbar-bar">
        <div className="meta-line" style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
          <MapPin size={16} color="var(--accent-teal)" />
          <span>
            {buyerLocation?.village
              ? `${t.location.buyerLocationBar}: ${locationToFullLabel(buyerLocation)}`
              : t.location.buyerLocationMissing}
          </span>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => navigateTo('marketplace', { marketplaceTab: 'buyer' })}
        >
          {t.location.changeBuyerLocation}
        </button>
      </div>

      {/* Global Bilingual Voice Assistant */}
      <VoiceAssistantBar />

      {/* 2-Column Hero Split */}
      <section className="hero-split" aria-label="GramaLink Platform Overview">
        <div className="hero-copy-card">
          <div>
            <p className="hero-kicker">{t.home.heroKicker}</p>
            <h1 className="hero-headline">{t.home.heroTitle}</h1>
            <p className="hero-desc">{t.home.heroSubtitle}</p>
          </div>

          <div className="hero-cta-row">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => navigateTo('marketplace', { marketplaceTab: 'buyer' })}
            >
              <Store size={17} />
              <span>{t.home.primaryCta}</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => navigateTo('transport')}
            >
              <Package size={17} />
              <span>{t.home.secondaryCta}</span>
            </button>
            <button
              type="button"
              className="btn btn-teal"
              onClick={() => navigateTo('driver')}
            >
              <Truck size={17} />
              <span>{t.home.voiceBtn}</span>
            </button>
          </div>
        </div>

        <div className="hero-media-card">
          {!heroImgFailed ? (
            <img
              src={heroHubImg}
              alt="Rural commerce and local transport hub connecting traders, parcels, and village drivers"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
            />
          ) : (
            <div
              style={{
                height: '100%',
                minHeight: '300px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#FFFFFF',
                padding: '24px',
              }}
            >
              <span>GramaLink Local Commerce &amp; Transport Hub</span>
            </div>
          )}
          <div className="hero-media-scrim">
            <p className="hero-media-caption">
              Marketplace · Shopping Assistance · Independent Parcel Transport
            </p>
          </div>
        </div>
      </section>

      {/* Full-width Activity Summary Strip below hero split */}
      <section className="kpi-strip" aria-label="Your Current Activity">
        <div className="kpi-box">
          <div className="kpi-box__label">Marketplace Listings</div>
          <div className="kpi-box__value font-mono">{products.length}</div>
        </div>
        <div className="kpi-box">
          <div className="kpi-box__label">Active Orders (Buy / Sell)</div>
          <div className="kpi-box__value font-mono">{activeBuyerCount + activeSellerCount}</div>
        </div>
        <div className="kpi-box">
          <div className="kpi-box__label">Shopping Lists</div>
          <div className="kpi-box__value font-mono">{activeShopCount}</div>
        </div>
        <div className="kpi-box">
          <div className="kpi-box__label">Independent Parcels</div>
          <div className="kpi-box__value font-mono">{activeParcelCount}</div>
        </div>
      </section>

      {/* Three Independent Business Pillars */}
      <section className="section-block" aria-labelledby="pillars-heading">
        <div className="section-head">
          <div>
            <h2 id="pillars-heading" className="section-title">
              {t.home.pillarsTitle}
            </h2>
            <p className="section-subtitle">{t.home.pillarsSubtitle}</p>
          </div>
        </div>

        <div className="pillars-grid">
          <article className="pillar-card">
            <div className="pillar-card__media">
              <img
                src={marketplaceImg}
                alt="Rural marketplace goods including grains, tools, hardware, and textiles"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="pillar-card__body">
              <span className="pillar-card__index">01. Marketplace</span>
              <h3 className="pillar-card__title">{t.home.marketplaceCardTitle}</h3>
              <p className="pillar-card__desc">{t.home.marketplaceCardDesc}</p>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => navigateTo('marketplace', { marketplaceTab: 'buyer' })}
              >
                <Store size={15} />
                <span>Open Marketplace</span>
              </button>
            </div>
          </article>

          <article className="pillar-card">
            <div className="pillar-card__media">
              <img
                src={shoppingImg}
                alt="Handwritten shopping list and fulfilled household basket"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="pillar-card__body">
              <span className="pillar-card__index">02. Shopping Assistance</span>
              <h3 className="pillar-card__title">{t.home.shoppingCardTitle}</h3>
              <p className="pillar-card__desc">{t.home.shoppingCardDesc}</p>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => navigateTo('shopping', { shoppingTab: 'customer' })}
              >
                <ShoppingBag size={15} />
                <span>Upload Shopping List</span>
              </button>
            </div>
          </article>

          <article className="pillar-card">
            <div className="pillar-card__media">
              <img
                src={transportImg}
                alt="Local parcel dispatch between towns"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="pillar-card__body">
              <span className="pillar-card__index">03. Independent Transport</span>
              <h3 className="pillar-card__title">{t.home.transportCardTitle}</h3>
              <p className="pillar-card__desc">{t.home.transportCardDesc}</p>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => navigateTo('transport')}
              >
                <Package size={15} />
                <span>Dispatch a Parcel</span>
              </button>
            </div>
          </article>
        </div>
      </section>

      {/* Route-Based Driver Network Strip */}
      <section className="section-block">
        <div className="driver-strip">
          <div>
            <h3>{t.home.driverBannerTitle}</h3>
            <p>{t.home.driverBannerDesc}</p>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => navigateTo('driver')}
          >
            <Truck size={17} />
            <span>{t.home.driverBannerCta}</span>
          </button>
        </div>
      </section>

      {/* Featured Multi-Category Listings */}
      <section className="section-block" aria-labelledby="featured-heading">
        <div className="section-head">
          <div>
            <h2 id="featured-heading" className="section-title">
              {t.home.featuredTitle}
            </h2>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setBuyerSearchQuery('');
              setBuyerCategory('All');
              navigateTo('marketplace', { marketplaceTab: 'buyer' });
            }}
          >
            <span>{t.home.viewAllMarket}</span>
            <ArrowRight size={15} />
          </button>
        </div>

        <div className="products-grid">
          {featured.map(({ product, proximityTier }) => (
            <ProductCard
              key={product.id}
              product={product}
              proximityTier={proximityTier}
              onViewSeller={() => navigateTo('marketplace', { marketplaceTab: 'buyer' })}
              onRequestPurchase={() => navigateTo('marketplace', { marketplaceTab: 'buyer' })}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
