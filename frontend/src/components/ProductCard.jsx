import { MapPin, Navigation, Package, Phone, Truck, UserCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import './ProductCard.css';

export default function ProductCard({
  product,
  seller,
  proximityTier,
  distanceKm,
  onViewSeller,
  onRequestDelivery,
}) {
  const { language, t } = useApp();

  const primaryName =
    language === 'te' && product.nameTelugu ? product.nameTelugu : product.name;
  const secondaryName =
    language === 'te' ? product.name : product.nameTelugu;

  const sellerLoc = seller?.locationDetails || product.locationDetails || {};
  const village = sellerLoc.village || product.location || '';
  const mandal = sellerLoc.mandal || '';
  const district = sellerLoc.district || '';

  const tierLabel = proximityTier && t.location?.tiers?.[proximityTier];

  return (
    <article className="card product-card">
      <div className="product-img-wrap">
        <img
          src={product.image}
          alt={product.imageAlt || product.name}
          className="product-img"
        />
        <span className="product-village-tag">
          <MapPin size={13} />
          {village}
        </span>
        {tierLabel && (
          <span className={`product-tier-tag tier-${proximityTier.toLowerCase()}`}>
            {tierLabel}
          </span>
        )}
      </div>

      <div className="product-body">
        <div className="product-title-row">
          <div>
            <h3 className="product-name">{primaryName}</h3>
            {secondaryName && secondaryName !== primaryName && (
              <div className="product-name-sub">{secondaryName}</div>
            )}
          </div>
          <div className="product-price">
            ₹{product.price}
            <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--color-muted)' }}>
              /{product.unit}
            </span>
          </div>
        </div>

        <div className="product-meta">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <Package size={15} color="var(--color-agri)" />
            {t.buyer.available}: <strong>{product.availableQty} {product.unit}</strong>
          </span>
          {seller && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <UserCheck size={15} color="var(--color-brown)" />
              {seller.name}
            </span>
          )}
        </div>

        {/* Structured Seller Location & Contact Details */}
        <div className="product-seller-details">
          <div className="product-seller-loc">
            <MapPin size={14} color="var(--color-agri)" style={{ flexShrink: 0 }} />
            <span>
              {[village, mandal ? `${mandal} Mandal` : '', district ? `${district} Dist.` : '']
                .filter(Boolean)
                .join(', ')}
            </span>
          </div>

          <div className="product-seller-contact-row">
            {seller?.phone && (
              <a href={`tel:${seller.phone}`} className="product-seller-phone">
                <Phone size={13} />
                <span>{seller.phone}</span>
              </a>
            )}
            {typeof distanceKm === 'number' && (
              <span className="product-distance-pill">
                <Navigation size={12} />
                {distanceKm.toFixed(1)} km
              </span>
            )}
          </div>
        </div>

        <div className="product-actions">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => onViewSeller(seller, product)}
          >
            <Phone size={15} />
            <span>{t.buyer.viewSeller}</span>
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onRequestDelivery(product, seller)}
            disabled={!product.isAvailable || product.availableQty <= 0}
          >
            <Truck size={15} />
            <span>{t.buyer.requestDelivery}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
