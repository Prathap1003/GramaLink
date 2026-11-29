import { PackageCheck, Phone, ShoppingCart } from 'lucide-react';
import { useState } from 'react';
import marketplaceImg from '../assets/images/marketplace_general_goods.jpg';
import { useApp } from '../context/AppContext';
import './ProductCard.css';

export default function ProductCard({
  product,
  proximityTier,
  onViewSeller,
  onRequestPurchase,
}) {
  const { language, t } = useApp();
  const [imgFailed, setImgFailed] = useState(false);

  const primaryTitle =
    language === 'te' && product.titleTelugu ? product.titleTelugu : product.title;
  const secondaryTitle =
    language === 'te' && product.titleTelugu ? product.title : product.titleTelugu;

  const tierLabel = proximityTier ? t.location?.tiers?.[proximityTier] : '';
  const locationText = [product.village, product.mandal, product.district]
    .filter((v, idx, arr) => v && arr.indexOf(v) === idx)
    .join(', ');

  const imgSrc = !imgFailed && product.imageUrl ? product.imageUrl : marketplaceImg;

  return (
    <article className="market-card">
      <div className="market-card__media">
        {!imgFailed ? (
          <img
            src={imgSrc}
            alt={primaryTitle}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <div className="market-card__fallback" aria-label={primaryTitle}>
            <PackageCheck size={28} color="var(--accent-teal)" />
            <span>{product.category}</span>
          </div>
        )}
      </div>

      <div className="market-card__body">
        {/* Zero-pill static metadata with typographic separator */}
        <div className="meta-line">
          <span>{product.category}</span>
          {tierLabel && (
            <>
              <span className="meta-sep" aria-hidden="true">·</span>
              <span className="market-card__tier">{tierLabel}</span>
            </>
          )}
        </div>

        <h3 className="market-card__title">{primaryTitle}</h3>
        {secondaryTitle && secondaryTitle !== primaryTitle && (
          <p className="market-card__subtitle">{secondaryTitle}</p>
        )}

        <div className="market-card__price-row">
          <div className="market-card__price font-mono">
            ₹{Number(product.price).toLocaleString('en-IN')}
            <span className="market-card__unit"> / {product.unit}</span>
          </div>
          <div className="market-card__stock font-mono">
            {product.quantity} {product.isAvailable ? 'in stock' : 'unavailable'}
          </div>
        </div>

        <div className="meta-line" style={{ marginTop: '4px' }}>
          <span>{product.businessName || product.sellerName}</span>
          <span className="meta-sep" aria-hidden="true">·</span>
          <span>{locationText || product.state}</span>
        </div>
      </div>

      <div className="market-card__actions">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => onViewSeller && onViewSeller(product)}
        >
          <Phone size={14} />
          <span>{t.marketplace.viewSeller}</span>
        </button>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={!product.isAvailable || product.quantity <= 0}
          onClick={() => onRequestPurchase && onRequestPurchase(product)}
        >
          <ShoppingCart size={14} />
          <span>{t.marketplace.requestPurchase}</span>
        </button>
      </div>
    </article>
  );
}
