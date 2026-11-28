// ===========================================================================
// GramaLink — productDiscoveryService.js
// Location-Aware Product Discovery & AI-Ready Command Payload Layer.
//
// NOTE ON BACKEND STATUS:
// Currently, backend/src/routes/index.js only exposes `GET /api/health`.
// No backend product discovery endpoint exists yet.
// This service builds the exact structured payload expected by a future backend
// endpoint and performs deterministic structured-field proximity sorting over
// clearly-labelled demonstration data in the meantime.
// ===========================================================================

export const PROXIMITY_TIERS = {
  SAME_VILLAGE: { rank: 1, key: 'SAME_VILLAGE' },
  SAME_MANDAL: { rank: 2, key: 'SAME_MANDAL' },
  SAME_DISTRICT: { rank: 3, key: 'SAME_DISTRICT' },
  BROADER_REGION: { rank: 4, key: 'BROADER_REGION' },
};

/**
 * Builds the AI-ready structured search command payload for the backend.
 */
export function buildSearchCommand({ product = '', buyerLocation = null }) {
  return {
    intent: 'SEARCH_PRODUCT',
    product: product.trim(),
    buyer_location: buyerLocation
      ? {
          state: buyerLocation.state || '',
          district: buyerLocation.district || '',
          mandal: buyerLocation.mandal || '',
          village: buyerLocation.village || '',
        }
      : null,
  };
}

/**
 * Computes exact structured administrative proximity tier.
 * Never guesses proximity from partial or fuzzy village name strings.
 */
export function getStructuredProximityTier(buyerLoc, sellerLoc) {
  if (!buyerLoc?.state || !sellerLoc?.state) {
    return PROXIMITY_TIERS.BROADER_REGION;
  }

  const sameState = buyerLoc.state === sellerLoc.state;
  const sameDistrict = sameState && buyerLoc.district && buyerLoc.district === sellerLoc.district;
  const sameMandal = sameDistrict && buyerLoc.mandal && buyerLoc.mandal === sellerLoc.mandal;
  const sameVillage = sameMandal && buyerLoc.village && buyerLoc.village === sellerLoc.village;

  if (sameVillage) return PROXIMITY_TIERS.SAME_VILLAGE;
  if (sameMandal) return PROXIMITY_TIERS.SAME_MANDAL;
  if (sameDistrict) return PROXIMITY_TIERS.SAME_DISTRICT;
  return PROXIMITY_TIERS.BROADER_REGION;
}

/**
 * Runs location-aware product discovery.
 * Prepared for future backend API integration; currently runs on demonstration data.
 */
export function discoverProductsByLocation({
  productQuery = '',
  category = 'all',
  buyerLocation = null,
  products = [],
  sellers = [],
}) {
  const commandPayload = buildSearchCommand({
    product: productQuery,
    buyerLocation,
  });

  const q = productQuery.trim().toLowerCase();

  const matched = products
    .filter((product) => {
      if (!product.isAvailable) return false;
      const matchesCat = category === 'all' || product.category === category;
      if (!matchesCat) return false;
      if (!q) return true;

      const seller = sellers.find((s) => s.id === product.sellerId);
      const sellerLoc = seller?.locationDetails || product.locationDetails || {};

      // Support multi-word queries like "rice packet" matching "Sona Masoori Rice"
      const tokens = q.split(/\s+/).filter((w) => w.length > 1 && w !== 'packet' && w !== 'packets');
      const searchableText = [
        product.name,
        product.nameTelugu,
        product.category,
        product.location,
        seller?.name,
        sellerLoc.village,
        sellerLoc.mandal,
        sellerLoc.district,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      if (searchableText.includes(q)) return true;
      return tokens.length > 0 && tokens.some((token) => searchableText.includes(token));
    })
    .map((product) => {
      const seller = sellers.find((s) => s.id === product.sellerId) || null;
      const sellerLocationDetails =
        seller?.locationDetails || product.locationDetails || {
          state: '',
          district: '',
          mandal: '',
          village: product.location || '',
        };

      const tier = buyerLocation?.village
        ? getStructuredProximityTier(buyerLocation, sellerLocationDetails)
        : PROXIMITY_TIERS.BROADER_REGION;

      return {
        product,
        seller: seller
          ? { ...seller, locationDetails: sellerLocationDetails }
          : {
              id: product.sellerId,
              name: 'Local Seller',
              phone: '',
              location: product.location,
              locationDetails: sellerLocationDetails,
            },
        proximityTier: tier.key,
        proximityRank: tier.rank,
        // Only include distance when reliable coordinates are available (none in demo data)
        distanceKm: typeof product.distanceKm === 'number' ? product.distanceKm : null,
      };
    })
    .sort((a, b) => a.proximityRank - b.proximityRank);

  return {
    source: 'demo', // Switch to 'api' once backend discovery endpoint is implemented
    commandPayload,
    results: matched,
  };
}
