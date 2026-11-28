import { createContext, useContext, useState } from 'react';
import {
  DEFAULT_BUYER_LOCATION,
  DEFAULT_SELLER_LOCATION,
  locationToString,
} from '../services/locationService';
import {
  ASSET_IMAGES,
  INITIAL_PRODUCTS,
  INITIAL_REQUESTS,
  INITIAL_ROUTE_HISTORY,
  INITIAL_SELLERS,
  INITIAL_USER_PROFILE,
} from '../services/mockData';
import { translations } from '../services/translations';
import { searchProducts } from '../services/apiService';

const BUYER_ADDRESSES_STORAGE_KEY = 'gramalink_buyer_addresses';

function loadInitialBuyerAddresses() {
  try {
    const raw = typeof window !== 'undefined' && window.localStorage.getItem(BUYER_ADDRESSES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return [
    {
      id: 1,
      label: 'Home',
      ...DEFAULT_BUYER_LOCATION,
      isDefault: true,
    },
  ];
}

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [language, setLanguage] = useState(INITIAL_USER_PROFILE.preferredLanguage);
  const [activePage, setActivePage] = useState('home'); // 'home' | 'buyer' | 'seller' | 'driver' | 'activity' | 'profile'
  const [userProfile, setUserProfile] = useState(INITIAL_USER_PROFILE);

  const [sellers] = useState(INITIAL_SELLERS);
  const [products, setProducts] = useState(INITIAL_PRODUCTS);
  const [requests, setRequests] = useState(INITIAL_REQUESTS);
  const [routeHistory, setRouteHistory] = useState(INITIAL_ROUTE_HISTORY);

  // Hierarchical location state
  const [sellerLocation, setSellerLocation] = useState(DEFAULT_SELLER_LOCATION);
  const [buyerSavedAddresses, setBuyerSavedAddresses] = useState(loadInitialBuyerAddresses);
  const [sessionBuyerLocation, setSessionBuyerLocation] = useState(null);

  const persistBuyerAddresses = (next) => {
    setBuyerSavedAddresses(next);
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(BUYER_ADDRESSES_STORAGE_KEY, JSON.stringify(next));
      }
    } catch {
      // Ignore storage write errors
    }
  };

  const defaultBuyerAddress = buyerSavedAddresses.find((a) => a.isDefault) || null;
  const activeBuyerLocation = sessionBuyerLocation || (defaultBuyerAddress
    ? {
        state: defaultBuyerAddress.state,
        district: defaultBuyerAddress.district,
        mandal: defaultBuyerAddress.mandal,
        village: defaultBuyerAddress.village,
      }
    : null);

  // Shared search & driver route state
  const [buyerSearchQuery, setBuyerSearchQuery] = useState('');
  const [buyerCategory, setBuyerCategory] = useState('all');
  const [driverRoute, setDriverRoute] = useState({ origin: 'Tenali', destination: 'Guntur' });
  const [sellerDraftName, setSellerDraftName] = useState('');
  const [toast, setToast] = useState(null);

  // Voice search API state
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState(null);

  const t = translations[language] || translations.en;

  const showToast = (message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
    setTimeout(() => {
      setToast((prev) => (prev && Date.now() - prev.id >= 3200 ? null : prev));
    }, 3400);
  };

  const navigateTo = (page) => {
    setActivePage(page);
    if (page === 'buyer' || page === 'seller' || page === 'driver') {
      setUserProfile((prev) => ({ ...prev, activeRole: page }));
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleLanguage = (nextLang) => {
    const resolved = nextLang || (language === 'en' ? 'te' : 'en');
    setLanguage(resolved);
    setUserProfile((prev) => ({ ...prev, preferredLanguage: resolved }));
  };

  // Hierarchical location helpers
  const updateSellerLocation = (newLocation) => setSellerLocation(newLocation);

  const addBuyerAddress = (address, makeDefault = false) => {
    const newEntry = {
      id: Date.now(),
      label: address.label || address.village || 'Saved Address',
      state: address.state,
      district: address.district,
      mandal: address.mandal,
      village: address.village,
      isDefault: makeDefault,
    };
    const base = makeDefault
      ? buyerSavedAddresses.map((addr) => ({ ...addr, isDefault: false }))
      : buyerSavedAddresses;
    persistBuyerAddresses([newEntry, ...base]);
  };

  const setDefaultBuyerAddress = (id) => {
    const next = buyerSavedAddresses.map((addr) => ({ ...addr, isDefault: addr.id === id }));
    persistBuyerAddresses(next);
    setSessionBuyerLocation(null);
  };

  const applyBuyerLocation = (loc, saveAsDefault = false) => {
    const structured = {
      state: loc.state || '',
      district: loc.district || '',
      mandal: loc.mandal || '',
      village: loc.village || '',
    };
    if (saveAsDefault && structured.village) {
      const existing = buyerSavedAddresses.find(
        (a) =>
          a.state === structured.state &&
          a.district === structured.district &&
          a.mandal === structured.mandal &&
          a.village === structured.village
      );
      if (existing) {
        setDefaultBuyerAddress(existing.id);
      } else {
        addBuyerAddress({ ...structured, label: structured.village }, true);
      }
      setSessionBuyerLocation(null);
    } else {
      setSessionBuyerLocation(structured);
    }
  };

  // Voice: Perform product search via backend API
  const performVoiceSearch = async ({ product, buyerLocation }) => {
    setSearchLoading(true);
    setSearchError(null);
    try {
      const result = await searchProducts({
        query: product || '',
        category: undefined,
        state: buyerLocation?.state || undefined,
        district: buyerLocation?.district || undefined,
        mandal: buyerLocation?.mandal || undefined,
        village: buyerLocation?.village || undefined,
      });
      const products = result.products || [];
      setSearchResults(products);
      if (products.length === 0) {
        showToast(
          language === 'te'
            ? 'ఎదుకోలేదు'
            : 'No products found',
          'info'
        );
      } else {
        showToast(
          language === 'te'
            ? `${products.length} ఉత్పత్తులు దొరికాయి`
            : `${products.length} products found`,
          'success'
        );
      }
      return result;
    } catch (err) {
      const msg = err.message || 'Search failed';
      setSearchError(msg);
      setSearchResults([]);
      showToast(msg, 'error');
      return null;
    } finally {
      setSearchLoading(false);
    }
  };

  // Buyer: Create Delivery Request
  const createDeliveryRequest = ({ product, quantity, dropLocation, notes }) => {
    const seller = sellers.find((s) => s.id === product.sellerId) || {
      id: 99,
      name: userProfile.name,
    };
    const newReq = {
      id: Math.floor(500 + Math.random() * 4000),
      buyerId: userProfile.id,
      buyerName: userProfile.name,
      buyerPhone: userProfile.phone,
      productId: product.id,
      productName: product.name,
      productNameTelugu: product.nameTelugu || product.name,
      sellerId: seller.id,
      sellerName: seller.name,
      quantity: Number(quantity),
      unit: product.unit,
      totalPrice: Number(quantity) * Number(product.price),
      pickupLocation: product.location,
      dropLocation: dropLocation.trim(),
      status: 'PENDING',
      notes: notes?.trim() || '',
      createdAt: new Date().toISOString(),
    };
    setRequests((prev) => [newReq, ...prev]);
    showToast(
      language === 'te'
        ? `${product.nameTelugu || product.name} కోసం డెలివరీ అభ్యర్థన పంపబడింది!`
        : `Delivery request #${newReq.id} sent for ${product.name}!`
    );
    return newReq;
  };

  // Seller: Add Product
  const addSellerProduct = (form) => {
    const imageMap = {
      Vegetables: ASSET_IMAGES.vegetables,
      Grains: ASSET_IMAGES.grainsDairy,
      Dairy: ASSET_IMAGES.grainsDairy,
      Fruits: ASSET_IMAGES.heroMarket,
    };
    const newProduct = {
      id: Date.now(),
      sellerId: 1, // Linked to primary demo seller for unified demo
      name: form.name.trim(),
      nameTelugu: form.nameTelugu?.trim() || form.name.trim(),
      category: form.category,
      price: Number(form.price),
      unit: form.unit,
      availableQty: Number(form.availableQty),
      location: form.location ? form.location.trim() : (locationToString(sellerLocation) || 'Unknown'),
      locationDetails: { ...sellerLocation },
      isAvailable: true,
      image: imageMap[form.category] || ASSET_IMAGES.vegetables,
      imageAlt: `${form.name} from ${form.location}`,
    };
    setProducts((prev) => [newProduct, ...prev]);
    setSellerDraftName('');
    showToast(
      language === 'te'
        ? `"${newProduct.nameTelugu}" జాబితాలో చేర్చబడింది!`
        : `"${newProduct.name}" published to village market!`
    );
  };

  // Seller: Update Product
  const updateSellerProduct = (productId, updates) => {
    setProducts((prev) =>
      prev.map((item) => (item.id === productId ? { ...item, ...updates } : item))
    );
    showToast(language === 'te' ? 'ఉత్పత్తి వివరాలు నవీకరించబడ్డాయి.' : 'Product listing updated.');
  };

  // Driver: Select Voluntary Route & Save to History
  const selectDriverRoute = (origin, destination) => {
    const cleanOrigin = origin.trim();
    const cleanDest = destination.trim();
    setDriverRoute({ origin: cleanOrigin, destination: cleanDest });
    if (cleanOrigin && cleanDest) {
      setRouteHistory((prev) => {
        const filtered = prev.filter(
          (r) =>
            !(
              r.origin.toLowerCase() === cleanOrigin.toLowerCase() &&
              r.destination.toLowerCase() === cleanDest.toLowerCase()
            )
        );
        return [
          { id: Date.now(), origin: cleanOrigin, destination: cleanDest, lastUsed: 'Just now' },
          ...filtered,
        ].slice(0, 6);
      });
    }
  };

  // Driver: Update Request Status (Accept / Reject / In Transit / Delivered)
  const updateRequestStatus = (requestId, nextStatus) => {
    setRequests((prev) =>
      prev.map((req) =>
        req.id === requestId
          ? {
              ...req,
              status: nextStatus,
              driverName: nextStatus === 'ACCEPTED' ? userProfile.name : req.driverName,
            }
          : req
      )
    );
    const label = t.status[nextStatus] || nextStatus;
    showToast(`Request #${requestId}: ${label}`);
  };

  // AI-ready structured command executor
  const executeStructuredCommand = async (command) => {
    if (!command || typeof command !== 'object') return;
    if (command.intent === 'SEARCH_PRODUCT') {
      setBuyerSearchQuery(command.product || '');
      setBuyerCategory('all');
      if (command.buyer_location?.village) {
        applyBuyerLocation(command.buyer_location, false);
      }
      navigateTo('buyer');
      if (command.product) {
        await performVoiceSearch({
          product: command.product,
          buyerLocation: command.buyer_location || activeBuyerLocation,
        });
      }
    }
  };

  // Execute parsed voice command
  const executeVoiceIntent = async (intent) => {
    if (!intent) return;
    if (intent.structuredCommand) {
      await executeStructuredCommand(intent.structuredCommand);
      return;
    }
    switch (intent.type) {
      case 'SEARCH_PRODUCTS':
        setBuyerSearchQuery(intent.payload.query || '');
        setBuyerCategory('all');
        navigateTo('buyer');
        if (intent.payload.query) {
          await performVoiceSearch({
            product: intent.payload.query,
            buyerLocation: activeBuyerLocation,
          });
        }
        break;
      case 'SET_ROUTE':
        selectDriverRoute(intent.payload.origin, intent.payload.destination);
        navigateTo('driver');
        break;
      case 'VIEW_ACCEPTED_DELIVERIES':
      case 'VIEW_DRIVER_REQUESTS':
        navigateTo('driver');
        break;
      case 'PREFILL_ADD_PRODUCT':
        setSellerDraftName(intent.payload.name || '');
        navigateTo('seller');
        break;
      case 'UPDATE_SELLER_QTY': {
        const firstSellerProduct = products.find((p) => p.sellerId === 1);
        if (firstSellerProduct) {
          updateSellerProduct(firstSellerProduct.id, { availableQty: intent.payload.quantity });
        }
        navigateTo('seller');
        break;
      }
      case 'VIEW_SELLER_PRODUCTS':
        navigateTo('seller');
        break;
      default:
        navigateTo('buyer');
    }
  };

  return (
    <AppContext.Provider
      value={{
        language,
        toggleLanguage,
        t,
        activePage,
        navigateTo,
        userProfile,
        setUserProfile,
        sellers,
        products,
        requests,
        routeHistory,
        buyerSearchQuery,
        setBuyerSearchQuery,
        buyerCategory,
        setBuyerCategory,
        driverRoute,
        selectDriverRoute,
        sellerDraftName,
        setSellerDraftName,
        sellerLocation,
        updateSellerLocation,
        activeBuyerLocation,
        applyBuyerLocation,
        buyerSavedAddresses,
        addBuyerAddress,
        setDefaultBuyerAddress,
        createDeliveryRequest,
        addSellerProduct,
        updateSellerProduct,
        updateRequestStatus,
        executeVoiceIntent,
        executeStructuredCommand,
        performVoiceSearch,
        searchResults,
        searchLoading,
        searchError,
        toast,
        showToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
