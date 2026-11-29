import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import {
  acceptDriverRequest as apiAcceptDriverRequest,
  addUserAddress as apiAddUserAddress,
  createMarketplaceOrder as apiCreateMarketplaceOrder,
  createMarketplaceProduct as apiCreateMarketplaceProduct,
  createParcelRequest as apiCreateParcelRequest,
  createShoppingRequest as apiCreateShoppingRequest,
  discoverDriverRequests as apiDiscoverDriverRequests,
  fetchActivitySummary,
  fetchDriverAssignments,
  fetchDriverRoutes,
  fetchMarketplaceOrders,
  fetchMarketplaceProducts,
  fetchParcelRequests,
  fetchShoppingRequests,
  getCurrentUser,
  listUserProfiles,
  rejectDriverRequest as apiRejectDriverRequest,
  saveDriverRoute as apiSaveDriverRoute,
  setActiveActorId,
  submitShoppingApproval as apiSubmitShoppingApproval,
  updateCurrentUser as apiUpdateCurrentUser,
  updateMarketplaceOrderStatus as apiUpdateMarketplaceOrderStatus,
  updateMarketplaceProduct as apiUpdateMarketplaceProduct,
  updateParcelStatus as apiUpdateParcelStatus,
  updateShoppingItems as apiUpdateShoppingItems,
  updateShoppingStatus as apiUpdateShoppingStatus,
} from '../services/apiService';
import {
  auth,
  db,
  handleFirestoreError,
  onAuthStateChanged,
  OperationType,
  signInWithGoogle,
  signOutFirebase,
  testConnection,
} from '../services/firebaseClient';
import { DEFAULT_BUYER_LOCATION } from '../services/locationService';
import { translations } from '../services/translations';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [language, setLanguage] = useState('en');
  const [activePage, setActivePage] = useState('home'); // 'home' | 'marketplace' | 'shopping' | 'transport' | 'driver' | 'activity' | 'profile'
  const [navHistory, setNavHistory] = useState(['home']);
  const [marketplaceTab, setMarketplaceTab] = useState('buyer'); // 'buyer' | 'seller'
  const [shoppingTab, setShoppingTab] = useState('customer'); // 'customer' | 'driver'

  // Active participant (preview switcher) + optional Google Cloud Auth
  const [actorId, setActorId] = useState('user_suresh');
  const [profiles, setProfiles] = useState([]);
  const [userProfile, setUserProfile] = useState({
    id: 'user_suresh',
    name: 'Suresh Babu',
    phone: '9876543212',
    preferredLanguage: 'en',
    village: 'Tenali',
    mandal: 'Tenali',
    district: 'Guntur',
    state: 'Andhra Pradesh',
    savedAddresses: [],
  });
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  // Domain data state (loaded from backend API)
  const [products, setProducts] = useState([]);
  const [marketplaceOrders, setMarketplaceOrders] = useState([]);
  const [shoppingRequests, setShoppingRequests] = useState([]);
  const [parcelRequests, setParcelRequests] = useState([]);
  const [driverRoutes, setDriverRoutes] = useState([]);
  const [driverDiscoverList, setDriverDiscoverList] = useState([]);
  const [driverAssignments, setDriverAssignments] = useState([]);
  const [activitySummary, setActivitySummary] = useState({
    buyerOrders: [],
    sellerOrders: [],
    shopping: [],
    parcels: [],
    driverTrips: [],
  });

  // UI filters & shared drafts
  const [buyerLocation, setBuyerLocation] = useState(DEFAULT_BUYER_LOCATION);
  const [buyerSearchQuery, setBuyerSearchQuery] = useState('');
  const [buyerCategory, setBuyerCategory] = useState('All');
  const [sellerDraftName, setSellerDraftName] = useState('');
  const [driverRouteFilter, setDriverRouteFilter] = useState({
    origin: 'Mangalagiri',
    destination: 'Tenali',
    serviceType: 'ALL',
    includeAll: false,
  });

  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  const t = translations[language] || translations.en;

  const showToast = useCallback((message, type = 'success') => {
    const id = Date.now();
    setToast({ message, type, id });
    setTimeout(() => {
      setToast((prev) => (prev && prev.id === id ? null : prev));
    }, 3600);
  }, []);

  // 1. Validate Firestore connection on startup & monitor Google Auth state
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user || null);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // 2. Attach real-time Firestore listener ONLY when signed in with verified email
  useEffect(() => {
    if (!authReady || !firebaseUser?.emailVerified) return undefined;
    const productsQuery = query(collection(db, 'products'), where('isAvailable', '==', true));
    const unsub = onSnapshot(
      productsQuery,
      () => {
        // Cloud products snapshot reachable when signed in
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, 'products');
        } catch {
          // Handled cleanly without crashing unconfigured workspaces
        }
      }
    );
    return () => unsub();
  }, [authReady, firebaseUser]);

  // 3. Synchronize backend transactional store
  const refreshAll = useCallback(
    async (customRouteFilter) => {
      setActiveActorId(actorId);
      const rf = customRouteFilter || driverRouteFilter;
      try {
        const [
          profilesRes,
          userRes,
          prodRes,
          ordersRes,
          shopMineRes,
          shopAvailRes,
          parcelMineRes,
          parcelAvailRes,
          routesRes,
          discoverRes,
          assignRes,
          actRes,
        ] = await Promise.all([
          listUserProfiles(),
          getCurrentUser(),
          fetchMarketplaceProducts(),
          fetchMarketplaceOrders('all'),
          fetchShoppingRequests('mine'),
          fetchShoppingRequests('available'),
          fetchParcelRequests('mine'),
          fetchParcelRequests('available'),
          fetchDriverRoutes(false),
          apiDiscoverDriverRequests(rf),
          fetchDriverAssignments(),
          fetchActivitySummary(),
        ]);

        if (profilesRes?.users) setProfiles(profilesRes.users);
        if (userRes?.user) {
          setUserProfile(userRes.user);
          if (userRes.user.village) {
            setBuyerLocation({
              village: userRes.user.village,
              mandal: userRes.user.mandal || userRes.user.village,
              district: userRes.user.district || '',
              state: userRes.user.state || 'Andhra Pradesh',
            });
          }
        }
        setProducts(prodRes?.products || []);
        setMarketplaceOrders(ordersRes?.orders || []);

        // Merge customer's own and available shopping requests (deduplicated)
        const shopMap = new Map();
        [...(shopMineRes?.requests || []), ...(shopAvailRes?.requests || [])].forEach((r) =>
          shopMap.set(r.id, r)
        );
        setShoppingRequests(Array.from(shopMap.values()));

        const parcelMap = new Map();
        [...(parcelMineRes?.parcels || []), ...(parcelAvailRes?.parcels || [])].forEach((p) =>
          parcelMap.set(p.id, p)
        );
        setParcelRequests(Array.from(parcelMap.values()));

        setDriverRoutes(routesRes?.routes || []);
        setDriverDiscoverList(discoverRes?.requests || []);
        setDriverAssignments(assignRes?.assignments || []);
        setActivitySummary(
          actRes?.activity || {
            buyerOrders: [],
            sellerOrders: [],
            shopping: [],
            parcels: [],
            driverTrips: [],
          }
        );
      } catch (err) {
        showToast(err.message || 'Unable to refresh data from backend', 'error');
      } finally {
        setLoading(false);
      }
    },
    [actorId, driverRouteFilter, showToast]
  );

  useEffect(() => {
    refreshAll();
  }, [actorId]);

  const navigateTo = useCallback((page, options = {}) => {
    if (options.marketplaceTab) setMarketplaceTab(options.marketplaceTab);
    if (options.shoppingTab) setShoppingTab(options.shoppingTab);
    setActivePage(page);
    setNavHistory((prev) => (prev[prev.length - 1] === page ? prev : [...prev, page].slice(-12)));
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const goBack = useCallback(() => {
    setNavHistory((prev) => {
      if (prev.length <= 1) {
        setActivePage('home');
        return ['home'];
      }
      const next = prev.slice(0, -1);
      setActivePage(next[next.length - 1]);
      return next;
    });
  }, []);

  const goHome = useCallback(() => {
    navigateTo('home');
  }, [navigateTo]);

  const toggleLanguage = useCallback(
    async (nextLang) => {
      const resolved = nextLang || (language === 'en' ? 'te' : 'en');
      setLanguage(resolved);
      setUserProfile((prev) => ({ ...prev, preferredLanguage: resolved }));
    },
    [language]
  );

  const switchParticipant = useCallback((nextUserId) => {
    setActiveActorId(nextUserId);
    setActorId(nextUserId);
  }, []);

  // Profile actions
  const saveProfile = async (payload) => {
    const res = await apiUpdateCurrentUser(payload);
    if (res?.user) {
      setUserProfile(res.user);
      setLanguage(res.user.preferredLanguage || language);
    }
    await refreshAll();
    showToast(language === 'te' ? 'ప్రొఫైల్ సేవ్ చేయబడింది' : 'Profile saved');
    return res?.user;
  };

  const addAddress = async (payload) => {
    const res = await apiAddUserAddress(payload);
    await refreshAll();
    showToast(language === 'te' ? 'చిరునామా జోడించబడింది' : 'Address saved');
    return res?.addresses;
  };

  // Marketplace actions
  const publishProduct = async (payload) => {
    const res = await apiCreateMarketplaceProduct(payload);
    await refreshAll();
    showToast(
      language === 'te'
        ? `"${res.product.title}" జాబితాలో చేర్చబడింది`
        : `"${res.product.title}" listed on Marketplace`
    );
    return res.product;
  };

  const editProduct = async (productId, payload) => {
    const res = await apiUpdateMarketplaceProduct(productId, payload);
    await refreshAll();
    showToast(language === 'te' ? 'జాబితా నవీకరించబడింది' : 'Listing updated');
    return res.product;
  };

  const placeMarketplaceOrder = async (payload) => {
    const res = await apiCreateMarketplaceOrder(payload);
    await refreshAll();
    showToast(
      language === 'te'
        ? `కొనుగోలు అభ్యర్థన #${res.order.id} పంపబడింది`
        : `Purchase request ${res.order.id} sent to seller`
    );
    return res.order;
  };

  const changeMarketplaceOrderStatus = async (orderId, status) => {
    const res = await apiUpdateMarketplaceOrderStatus(orderId, status);
    await refreshAll();
    showToast(`Order ${orderId}: ${t.status[status] || status}`);
    return res.order;
  };

  // Shopping Assistance actions
  const submitShoppingRequest = async (payload) => {
    const res = await apiCreateShoppingRequest(payload);
    await refreshAll();
    showToast(
      language === 'te'
        ? `షాపింగ్ అభ్యర్థన ${res.request.id} సమర్పించబడింది`
        : `Shopping request ${res.request.id} submitted`
    );
    return res.request;
  };

  const logShoppingItems = async (requestId, items) => {
    const res = await apiUpdateShoppingItems(requestId, items);
    await refreshAll();
    showToast(
      res.request.status === 'APPROVAL_NEEDED'
        ? 'Customer approval requested for price / item change'
        : 'Shopping list items updated'
    );
    return res.request;
  };

  const respondShoppingApproval = async (requestId, decision) => {
    const res = await apiSubmitShoppingApproval(requestId, decision);
    await refreshAll();
    showToast(
      decision === 'APPROVED'
        ? 'Changes approved — driver can proceed to purchase'
        : 'Shopping request cancelled'
    );
    return res.request;
  };

  const changeShoppingStatus = async (requestId, status) => {
    const res = await apiUpdateShoppingStatus(requestId, status);
    await refreshAll();
    showToast(`Shopping ${requestId}: ${t.status[status] || status}`);
    return res.request;
  };

  // Independent Parcel Transport actions
  const submitParcelRequest = async (payload) => {
    const res = await apiCreateParcelRequest(payload);
    await refreshAll();
    showToast(
      language === 'te'
        ? `పార్సెల్ అభ్యర్థన ${res.parcel.id} పంపబడింది`
        : `Parcel ${res.parcel.id} submitted for driver pickup`
    );
    return res.parcel;
  };

  const changeParcelStatus = async (parcelId, status) => {
    const res = await apiUpdateParcelStatus(parcelId, status);
    await refreshAll();
    showToast(`Parcel ${parcelId}: ${t.status[status] || status}`);
    return res.parcel;
  };

  // Driver Route Network actions
  const applyDriverRoute = async (routePayload) => {
    const nextFilter = {
      origin: (routePayload.originLocation || '').trim(),
      destination: (routePayload.destinationLocation || '').trim(),
      serviceType: routePayload.serviceType || driverRouteFilter.serviceType || 'ALL',
      includeAll: Boolean(routePayload.includeAll ?? driverRouteFilter.includeAll),
    };
    setDriverRouteFilter(nextFilter);
    if (nextFilter.origin && nextFilter.destination) {
      await apiSaveDriverRoute({
        originLocation: nextFilter.origin,
        destinationLocation: nextFilter.destination,
        vehicleType: routePayload.vehicleType || 'Cargo Auto',
        notes: routePayload.notes || '',
      });
    }
    await refreshAll(nextFilter);
    showToast(
      nextFilter.origin || nextFilter.destination
        ? `Route updated: ${nextFilter.origin || 'Any'} → ${nextFilter.destination || 'Any'}`
        : 'Showing all open requests'
    );
  };

  const claimDriverRequest = async (serviceType, referenceId) => {
    const res = await apiAcceptDriverRequest(serviceType, referenceId);
    await refreshAll();
    showToast(`Accepted ${serviceType.toLowerCase()} request ${referenceId}`);
    return res;
  };

  const skipDriverRequest = async (serviceType, referenceId) => {
    await apiRejectDriverRequest(serviceType, referenceId);
    await refreshAll();
    showToast(`Skipped ${referenceId}`);
  };

  // Voice Intent Executor
  const executeVoiceIntent = async (intent) => {
    if (!intent) return;
    switch (intent.type) {
      case 'NAVIGATE_BACK':
        goBack();
        break;
      case 'NAVIGATE':
        navigateTo(intent.payload.page, {
          marketplaceTab: intent.payload.tab,
          shoppingTab: intent.payload.shoppingTab,
        });
        break;
      case 'SET_ROUTE':
        await applyDriverRoute({
          originLocation: intent.payload.origin || '',
          destinationLocation: intent.payload.destination || '',
        });
        navigateTo('driver');
        break;
      case 'PREFILL_ADD_PRODUCT':
        setSellerDraftName(intent.payload.name || '');
        navigateTo('marketplace', { marketplaceTab: 'seller' });
        break;
      case 'UPDATE_SELLER_QTY': {
        const mine = products.find((p) => p.sellerId === actorId);
        if (mine) {
          await editProduct(mine.id, { quantity: intent.payload.quantity });
        }
        navigateTo('marketplace', { marketplaceTab: 'seller' });
        break;
      }
      case 'SEARCH_PRODUCTS':
        setBuyerSearchQuery(intent.payload.query || '');
        setBuyerCategory('All');
        navigateTo('marketplace', { marketplaceTab: 'buyer' });
        break;
      default:
        break;
    }
  };

  return (
    <AppContext.Provider
      value={{
        language,
        toggleLanguage,
        t,
        activePage,
        navHistory,
        navigateTo,
        goBack,
        goHome,
        marketplaceTab,
        setMarketplaceTab,
        shoppingTab,
        setShoppingTab,
        actorId,
        profiles,
        switchParticipant,
        userProfile,
        firebaseUser,
        signInWithGoogle,
        signOutFirebase,
        saveProfile,
        addAddress,
        products,
        marketplaceOrders,
        shoppingRequests,
        parcelRequests,
        driverRoutes,
        driverDiscoverList,
        driverAssignments,
        activitySummary,
        buyerLocation,
        setBuyerLocation,
        buyerSearchQuery,
        setBuyerSearchQuery,
        buyerCategory,
        setBuyerCategory,
        sellerDraftName,
        setSellerDraftName,
        driverRouteFilter,
        setDriverRouteFilter,
        publishProduct,
        editProduct,
        placeMarketplaceOrder,
        changeMarketplaceOrderStatus,
        submitShoppingRequest,
        logShoppingItems,
        respondShoppingApproval,
        changeShoppingStatus,
        submitParcelRequest,
        changeParcelStatus,
        applyDriverRoute,
        claimDriverRequest,
        skipDriverRequest,
        executeVoiceIntent,
        refreshAll,
        loading,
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
