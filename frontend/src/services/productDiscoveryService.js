// Location-Aware Marketplace Discovery Layer
// Sorts listings strictly by administrative hierarchy:
// 1. Same Village -> 2. Same Mandal -> 3. Same District -> 4. Same State / Broader Region
// Never fabricates GPS coordinates or distances.

export const PROXIMITY_TIERS = {
  SAME_VILLAGE: { rank: 1, key: 'SAME_VILLAGE' },
  SAME_MANDAL: { rank: 2, key: 'SAME_MANDAL' },
  SAME_DISTRICT: { rank: 3, key: 'SAME_DISTRICT' },
  SAME_STATE: { rank: 4, key: 'SAME_STATE' },
  BROADER_REGION: { rank: 5, key: 'BROADER_REGION' },
};

export const MARKETPLACE_CATEGORIES = [
  'All',
  'Grains & Commodities',
  'Agricultural Produce',
  'Farm Equipment',
  'Tools & Machinery',
  'Building Materials',
  'Household Goods',
  'Electronics & Accessories',
  'Clothing & Textiles',
  'Local Business Goods',
];

export function getStructuredProximityTier(buyerLoc, sellerLoc) {
  if (!buyerLoc?.state || !sellerLoc?.state) {
    return PROXIMITY_TIERS.BROADER_REGION;
  }

  const sameState = buyerLoc.state.toLowerCase() === sellerLoc.state.toLowerCase();
  const sameDistrict =
    sameState &&
    Boolean(buyerLoc.district) &&
    buyerLoc.district.toLowerCase() === (sellerLoc.district || '').toLowerCase();
  const sameMandal =
    sameDistrict &&
    Boolean(buyerLoc.mandal) &&
    buyerLoc.mandal.toLowerCase() === (sellerLoc.mandal || '').toLowerCase();
  const sameVillage =
    sameMandal &&
    Boolean(buyerLoc.village) &&
    buyerLoc.village.toLowerCase() === (sellerLoc.village || '').toLowerCase();

  if (sameVillage) return PROXIMITY_TIERS.SAME_VILLAGE;
  if (sameMandal) return PROXIMITY_TIERS.SAME_MANDAL;
  if (sameDistrict) return PROXIMITY_TIERS.SAME_DISTRICT;
  if (sameState) return PROXIMITY_TIERS.SAME_STATE;
  return PROXIMITY_TIERS.BROADER_REGION;
}

export function discoverProductsByLocation({
  productQuery = '',
  category = 'All',
  buyerLocation = null,
  products = [],
}) {
  const q = String(productQuery || '').trim().toLowerCase();
  const cat = String(category || 'All').trim().toLowerCase();

  const matched = products
    .filter((product) => {
      if (!product.isAvailable) return false;
      if (cat && cat !== 'all' && (product.category || '').toLowerCase() !== cat) {
        return false;
      }
      if (!q) return true;

      const tokens = q.split(/\s+/).filter((w) => w.length > 1);
      const searchableText = [
        product.title,
        product.titleTelugu,
        product.description,
        product.category,
        product.village,
        product.mandal,
        product.district,
        product.state,
        product.sellerName,
        product.businessName,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      if (searchableText.includes(q)) return true;
      return tokens.length > 0 && tokens.some((token) => searchableText.includes(token));
    })
    .map((product) => {
      const sellerLocationDetails = {
        state: product.state || '',
        district: product.district || '',
        mandal: product.mandal || '',
        village: product.village || '',
      };

      const tier = buyerLocation?.village
        ? getStructuredProximityTier(buyerLocation, sellerLocationDetails)
        : PROXIMITY_TIERS.BROADER_REGION;

      return {
        product,
        proximityTier: tier.key,
        proximityRank: tier.rank,
      };
    })
    .sort((a, b) => a.proximityRank - b.proximityRank);

  return {
    results: matched,
  };
}
