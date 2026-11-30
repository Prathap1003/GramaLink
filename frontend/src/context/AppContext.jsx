import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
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
  searchMarketplaceProducts,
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
import {
  interpretVoiceIntent as apiInterpretVoiceIntent,
} from '../services/apiService';
import {
  EMPTY_LOCATION,
  isValidLocation,
  locationToFullLabel,
  resolveSavedUserLocation,
  syncProfileBuyerLocation,
} from '../services/locationService';
import { parseShoppingListText } from '../services/ocrParserService';
import { discoverProductsByLocation } from '../services/productDiscoveryService';
import { translations } from '../services/translations';
import { FIELD_CONTEXT_MAP, speakText } from '../services/voiceService';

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
  const [buyerLocation, setBuyerLocationState] = useState(() =>
    syncProfileBuyerLocation(userProfile)
  );
  const buyerLocationOverriddenRef = useRef(false);
  const setBuyerLocation = useCallback((nextLoc) => {
    buyerLocationOverriddenRef.current = true;
    setBuyerLocationState(nextLoc || { ...EMPTY_LOCATION });
  }, []);
  const clearBuyerLocation = useCallback(() => {
    buyerLocationOverriddenRef.current = true;
    setBuyerLocationState({ ...EMPTY_LOCATION });
  }, []);
  const [buyerSearchQuery, setBuyerSearchQuery] = useState('');
  const [buyerCategory, setBuyerCategory] = useState('All');
  const [sellerDraftName, setSellerDraftName] = useState('');
  const [driverRouteFilter, setDriverRouteFilter] = useState({
    origin: 'Mangalagiri',
    destination: 'Tenali',
    serviceType: 'ALL',
    includeAll: false,
  });

  const [shoppingDraftItems, setShoppingDraftItems] = useState(() =>
    parseShoppingListText('Toor Dal - 2 kg\nSunflower Cooking Oil - 2 litre\nLED Bulb 9W - 4 piece')
  );

  // Controlled shared drafts for voice + manual UI synchronization
  const [parcelDraft, setParcelDraft] = useState({
    parcelName: '',
    description: '',
    size: 'MEDIUM',
    weightKg: '3.5',
    handlingNotes: '',
    pickupLocation: 'Mangalagiri, Guntur',
    destinationLocation: 'Tenali, Guntur',
    receiverName: '',
    receiverPhone: '',
  });

  const [sellerDraft, setSellerDraft] = useState({
    title: '',
    titleTelugu: '',
    businessName: '',
    description: '',
    category: 'Farm Equipment',
    price: '',
    unit: 'piece',
    quantity: '',
    imageUrl: '',
  });

  const [showLocationModal, setShowLocationModal] = useState(false);
  const [sellerModalProduct, setSellerModalProduct] = useState(null);
  const [purchaseModalProduct, setPurchaseModalProduct] = useState(null);
  const [marketplaceOrderDraft, setMarketplaceOrderDraft] = useState({
    quantity: 1,
    dropLocation: 'Tenali, Guntur',
    notes: '',
    needsDriver: true,
  });

  const [shoppingFormDraft, setShoppingFormDraft] = useState({
    rawListText: 'Toor Dal - 2 kg\nSunflower Cooking Oil - 2 litre\nLED Bulb 9W - 4 piece',
    title: 'Household & Daily Store Errand',
    shoppingLocation: 'Mangalagiri Main Market',
    deliveryLocation: 'Tenali, Guntur',
    budgetCeiling: '1800',
    instructions: '',
    allowSubstitutions: true,
    showConfirmModal: false,
  });

  const [driverVehicleDraft, setDriverVehicleDraft] = useState('Cargo Auto (Up to 500 kg)');
  const [activityTab, setActivityTab] = useState('all');
  const [profileDraft, setProfileDraft] = useState({
    name: 'Suresh Babu',
    phone: '9876543212',
    preferredLanguage: 'en',
  });

  const [lastFocusedField, setLastFocusedField] = useState(null);
  const [activeWorkflow, setActiveWorkflow] = useState('');
  const [voiceConversation, setVoiceConversation] = useState([]);

  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);
  const [voiceFeedback, setVoiceFeedback] = useState({
    transcript: '',
    message: '',
    error: '',
  });
  const lastVoiceNavRef = useRef({ key: '', at: 0 });

  const t = translations[language] || translations.en;

  // Track last focused input/select/textarea inside <main> (preserved when user clicks the floating mic)
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const handleFocusIn = (e) => {
      const target = e.target;
      if (!target || !(target instanceof HTMLElement)) return;
      if (target.closest('[data-voice-assistant-root]')) return;
      if (!target.closest('main')) return;
      const tag = target.tagName;
      if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') return;
      if (target.type === 'file' || target.type === 'checkbox') return;

      const mapped = target.id ? FIELD_CONTEXT_MAP[target.id] : null;
      const ariaLabel = target.getAttribute('aria-label') || '';
      const labelEl = target.id ? document.querySelector(`label[for="${target.id}"]`) : null;
      const labelText = mapped?.label || labelEl?.textContent?.trim() || ariaLabel || target.id || 'Input';

      if (mapped) {
        setLastFocusedField({
          id: target.id,
          form: mapped.form,
          fieldKey: mapped.fieldKey,
          label: labelText,
          type: target.type || tag.toLowerCase(),
        });
      }
    };
    document.addEventListener('focusin', handleFocusIn);
    return () => document.removeEventListener('focusin', handleFocusIn);
  }, []);

  useEffect(() => {
    setProfileDraft({
      name: userProfile.name || '',
      phone: userProfile.phone || '',
      preferredLanguage: userProfile.preferredLanguage || 'en',
    });
  }, [userProfile]);

  useEffect(() => {
    if (sellerDraftName && sellerDraft.title !== sellerDraftName) {
      setSellerDraft((prev) => ({ ...prev, title: sellerDraftName }));
    }
  }, [sellerDraftName, sellerDraft.title]);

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
          if (!buyerLocationOverriddenRef.current) {
            setBuyerLocationState(syncProfileBuyerLocation(userRes.user));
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
    setPurchaseModalProduct(null);
    setSellerModalProduct(null);
    setShowLocationModal(false);
    setLastFocusedField(null);
    if (options.marketplaceTab) setMarketplaceTab(options.marketplaceTab);
    if (options.shoppingTab) setShoppingTab(options.shoppingTab);
    setActivePage(page);
    setNavHistory((prev) => (prev[prev.length - 1] === page ? prev : [...prev, page].slice(-12)));
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const goBack = useCallback(() => {
    setPurchaseModalProduct(null);
    setSellerModalProduct(null);
    setShowLocationModal(false);
    setLastFocusedField(null);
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
    buyerLocationOverriddenRef.current = false;
    setLastFocusedField(null);
    setActiveActorId(nextUserId);
    setActorId(nextUserId);
  }, []);

  // Profile actions
  const saveProfile = async (payload) => {
    const res = await apiUpdateCurrentUser(payload);
    if (res?.user) {
      setUserProfile(res.user);
      setLanguage(res.user.preferredLanguage || language);
      buyerLocationOverriddenRef.current = false;
    }
    await refreshAll();
    showToast(language === 'te' ? 'ప్రొఫైల్ సేవ్ చేయబడింది' : 'Profile saved');
    return res?.user;
  };

  const addAddress = async (payload) => {
    const res = await apiAddUserAddress(payload);
    buyerLocationOverriddenRef.current = false;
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

  // Build live UI Context snapshot for local & Gemini voice interpretation
  const buildUiContextSnapshot = useCallback(() => {
    const activeTab =
      activePage === 'marketplace'
        ? marketplaceTab
        : activePage === 'shopping'
          ? shoppingTab
          : activePage === 'activity'
            ? activityTab
            : '';
    const openModal = purchaseModalProduct
      ? 'purchase'
      : sellerModalProduct
        ? 'seller_info'
        : showLocationModal
          ? 'location'
          : shoppingFormDraft.showConfirmModal
            ? 'shopping_confirm'
            : '';

    return {
      activePage,
      activeTab,
      openModal,
      activeWorkflow,
      lastFocusedField,
      drafts: {
        parcel: parcelDraft,
        marketplace_order: marketplaceOrderDraft,
        seller_listing: sellerDraft,
        shopping: shoppingFormDraft,
        shoppingItems: shoppingDraftItems,
        driver_route: { ...driverRouteFilter, vehicleType: driverVehicleDraft },
        profile: profileDraft,
      },
      buyerLocation: {
        village: buyerLocation?.village || '',
        mandal: buyerLocation?.mandal || '',
        district: buyerLocation?.district || '',
        state: buyerLocation?.state || '',
      },
      availableActions: [
        'NAVIGATE',
        'NAVIGATE_BACK',
        'SWITCH_TAB',
        'OPEN_MODAL',
        'CLOSE_MODAL',
        'SEARCH_PRODUCTS',
        'FILTER_CATEGORY',
        'SET_FIELDS',
        'ADD_SHOPPING_ITEM',
        'UPDATE_SHOPPING_ITEM',
        'REMOVE_SHOPPING_ITEM',
        'APPLY_DRIVER_ROUTE',
        'READ_SUMMARY',
        'REQUEST_CONFIRMATION',
        'SWITCH_LANGUAGE',
        'CLARIFY',
      ],
      availableProducts: products.slice(0, 30).map((p) => ({
        id: p.id,
        title: p.title,
        category: p.category,
        price: p.price,
        unit: p.unit,
      })),
      summaryCounts: {
        products: products.length,
        buyerOrders: activitySummary?.buyerOrders?.length || 0,
        sellerOrders: activitySummary?.sellerOrders?.length || 0,
        shoppingRequests: activitySummary?.shopping?.length || 0,
        parcels: activitySummary?.parcels?.length || 0,
        driverTrips: activitySummary?.driverTrips?.length || 0,
      },
    };
  }, [
    activePage,
    marketplaceTab,
    shoppingTab,
    activityTab,
    purchaseModalProduct,
    sellerModalProduct,
    showLocationModal,
    shoppingFormDraft,
    activeWorkflow,
    lastFocusedField,
    parcelDraft,
    marketplaceOrderDraft,
    sellerDraft,
    shoppingDraftItems,
    driverRouteFilter,
    driverVehicleDraft,
    profileDraft,
    buyerLocation,
    products,
    activitySummary,
  ]);

  const readSummaryForScope = useCallback(
    (scope = 'page') => {
      if (scope === 'shopping_list') {
        const text =
          shoppingDraftItems.length === 0
            ? 'Your shopping list is empty.'
            : `Your shopping list has ${shoppingDraftItems.length} items: ` +
              shoppingDraftItems.map((it) => `${it.quantity} ${it.unit} ${it.name}`).join(', ');
        return text;
      }
      if (scope === 'parcels') {
        const myParcels = parcelRequests.filter((p) => p.senderId === actorId);
        if (myParcels.length === 0) return 'You have no sent parcel requests yet.';
        const latest = myParcels[0];
        return `You have ${myParcels.length} parcel request(s). Latest: ${latest.parcelName} to ${latest.destinationLocation} is ${latest.status}.`;
      }
      if (scope === 'orders') {
        const buyCount = activitySummary?.buyerOrders?.length || 0;
        const sellCount = activitySummary?.sellerOrders?.length || 0;
        const pclCount = activitySummary?.parcels?.length || 0;
        const shopCount = activitySummary?.shopping?.length || 0;
        const latestOrder = activitySummary?.buyerOrders?.[0];
        const latestPart = latestOrder
          ? ` Latest order: ${latestOrder.productTitle} is ${latestOrder.status}.`
          : '';
        return `You have ${buyCount} buyer order(s), ${sellCount} seller order(s), ${shopCount} shopping list(s), and ${pclCount} parcel dispatch(es).${latestPart}`;
      }
      return `Currently on ${activePage} page with ${products.length} marketplace listings available.`;
    },
    [shoppingDraftItems, parcelRequests, actorId, activitySummary, activePage, products.length]
  );

  // Execute a structured validated VoiceActionPlan
  const executeVoicePlan = useCallback(
    async (plan, rawTranscript = '') => {
      if (!plan) return { spokenSummary: '', pendingConfirmation: null };
      if (plan.workflow) setActiveWorkflow(plan.workflow);

      const actions = Array.isArray(plan.actions) ? plan.actions : [];
      let spokenSummary = '';
      let pendingConfirmation = null;

      for (const action of actions) {
        switch (action.type) {
          case 'SWITCH_LANGUAGE': {
            await toggleLanguage(action.language === 'te' ? 'te' : 'en');
            break;
          }
          case 'NAVIGATE_BACK': {
            const navKey = `BACK:${rawTranscript}`;
            const now = Date.now();
            if (lastVoiceNavRef.current.key !== navKey || now - lastVoiceNavRef.current.at >= 900) {
              lastVoiceNavRef.current = { key: navKey, at: now };
              goBack();
            }
            break;
          }
          case 'NAVIGATE': {
            const rawPage = String(action.page || 'home').toLowerCase().trim();
            const CORE_PAGE_MAP = {
              home: 'home',
              marketplace: 'marketplace',
              market: 'marketplace',
              shop: 'marketplace',
              transport: 'transport',
              parcel: 'transport',
              parcels: 'transport',
              shopping: 'shopping',
              'shopping assistance': 'shopping',
              shopping_assistance: 'shopping',
              orders: 'activity',
              order: 'activity',
              requests: 'activity',
              request: 'activity',
              'requests page': 'activity',
              'request page': 'activity',
              activity: 'activity',
              driver: 'driver',
              profile: 'profile',
            };
            const page = CORE_PAGE_MAP[rawPage] || rawPage;
            const navKey = `${page}:${action.tab || ''}:${rawTranscript}`;
            const now = Date.now();
            if (lastVoiceNavRef.current.key !== navKey || now - lastVoiceNavRef.current.at >= 900) {
              lastVoiceNavRef.current = { key: navKey, at: now };
              navigateTo(page, {
                marketplaceTab: action.tab === 'buyer' || action.tab === 'seller' ? action.tab : undefined,
                shoppingTab: action.tab === 'customer' || action.tab === 'driver' ? action.tab : undefined,
              });
            }
            break;
          }
          case 'SWITCH_TAB': {
            const tab = String(action.tab || '').toLowerCase();
            if (tab === 'buyer' || tab === 'seller') {
              setMarketplaceTab(tab);
            } else if (tab === 'customer' || tab === 'driver') {
              if (activePage === 'shopping') setShoppingTab(tab);
            } else if (['all', 'marketplace', 'shopping', 'parcels', 'driver'].includes(tab)) {
              setActivityTab(tab);
            }
            break;
          }
          case 'SEARCH_PRODUCTS': {
            const cleanQuery = String(action.query ?? '').trim();
            const nextCategory = action.category || 'All';
            if (activePage !== 'marketplace') {
              navigateTo('marketplace', { marketplaceTab: 'buyer' });
            } else {
              setMarketplaceTab('buyer');
            }
            setBuyerSearchQuery(cleanQuery);
            setBuyerCategory(nextCategory);

            const hasExplicitClear =
              buyerLocationOverriddenRef.current && !isValidLocation(buyerLocation);
            const savedLoc = hasExplicitClear
              ? { ...EMPTY_LOCATION }
              : resolveSavedUserLocation(userProfile, buyerLocation);

            if (isValidLocation(savedLoc)) {
              setBuyerLocationState(savedLoc);
            }

            let searchProductsPool = products;
            try {
              const searchRes = await searchMarketplaceProducts({
                q: cleanQuery || undefined,
                category: nextCategory !== 'All' ? nextCategory : undefined,
              });
              if (Array.isArray(searchRes?.products)) {
                searchProductsPool = searchRes.products;
                setProducts((prev) => {
                  const map = new Map(prev.map((p) => [p.id, p]));
                  searchRes.products.forEach((p) => map.set(p.id, p));
                  return Array.from(map.values());
                });
              }
            } catch {
              // Fall back to loaded products if network search fails transiently
            }

            const { results } = discoverProductsByLocation({
              productQuery: cleanQuery,
              category: nextCategory,
              buyerLocation: savedLoc,
              products: searchProductsPool,
            });

            if (!isValidLocation(savedLoc)) {
              setShowLocationModal(true);
              spokenSummary =
                language === 'te'
                  ? cleanQuery
                    ? `మార్కెట్‌లో "${cleanQuery}" కోసం తెరిచాను, కానీ మీ గ్రామం వివరాలు లేవు. దగ్గరలోని విక్రేతలను చూడటానికి దయచేసి మీ స్థానాన్ని ఎంచుకోండి.`
                    : 'మీ గ్రామం వివరాలు లేవు. దగ్గరలోని విక్రేతలను చూడటానికి దయచేసి మీ స్థానాన్ని ఎంచుకోండి.'
                  : cleanQuery
                    ? `I opened Marketplace for "${cleanQuery}", but I don't have your saved location yet. Please select your village or location to see nearby sellers.`
                    : 'Please select your village or location so I can show nearby sellers.';
            } else {
              const buyerLocLabel = locationToFullLabel(savedLoc);
              if (results.length > 0) {
                const top = results[0];
                const topLoc = [top.product.village, top.product.district]
                  .filter(Boolean)
                  .join(', ');
                const sellerLabel = top.product.businessName || top.product.sellerName;
                spokenSummary =
                  language === 'te'
                    ? cleanQuery
                      ? `మీ ప్రాంతం (${buyerLocLabel}) దగ్గర "${cleanQuery}" కోసం ${results.length} ఉత్పత్తి${results.length > 1 ? 'లు' : ''} కనుగొనబడ్డాయి. మొదటిది: ${top.product.title} (${sellerLabel}, ${topLoc}) — ₹${top.product.price}/${top.product.unit}.`
                      : `మీ ప్రాంతం (${buyerLocLabel}) దగ్గర ${results.length} ఉత్పత్తులు అందుబాటులో ఉన్నాయి.`
                    : cleanQuery
                      ? `Found ${results.length} matching listing${results.length > 1 ? 's' : ''} for "${cleanQuery}" near ${buyerLocLabel}. Top match: ${top.product.title} by ${sellerLabel} (${topLoc}) at ₹${top.product.price} per ${top.product.unit}.`
                      : `Showing ${results.length} Marketplace listings near ${buyerLocLabel}.`;
              } else {
                spokenSummary =
                  language === 'te'
                    ? `మీ ప్రాంతం (${buyerLocLabel}) దగ్గర "${cleanQuery}" కోసం వెతికాము, కానీ ప్రస్తుతం సరిపోయే ఉత్పత్తులు లేదా విక్రేతలు అందుబాటులో లేరు.`
                    : `Searched Marketplace near ${buyerLocLabel} for "${cleanQuery}", but no matching products or sellers are currently listed.`;
              }
            }
            break;
          }
          case 'FILTER_CATEGORY': {
            setBuyerCategory(action.category || 'All');
            break;
          }
          case 'OPEN_MODAL': {
            const q = String(action.productQuery || '').toLowerCase();
            const matched =
              products.find((p) => p.title.toLowerCase() === q) ||
              products.find((p) => p.title.toLowerCase().includes(q)) ||
              products[0];
            if (action.modal === 'purchase' && matched) {
              setPurchaseModalProduct(matched);
              setMarketplaceOrderDraft((prev) => ({
                ...prev,
                dropLocation: prev.dropLocation || locationToFullLabel(buyerLocation) || 'Tenali, Guntur',
              }));
            } else if (action.modal === 'seller_info' && matched) {
              setSellerModalProduct(matched);
            } else if (action.modal === 'location') {
              setShowLocationModal(true);
            }
            break;
          }
          case 'CLOSE_MODAL': {
            setPurchaseModalProduct(null);
            setSellerModalProduct(null);
            setShowLocationModal(false);
            setShoppingFormDraft((prev) => ({ ...prev, showConfirmModal: false }));
            break;
          }
          case 'SET_FIELDS': {
            const fields = action.fields || {};
            if (action.targetForm === 'parcel') {
              setParcelDraft((prev) => ({ ...prev, ...fields }));
            } else if (action.targetForm === 'marketplace_order') {
              setMarketplaceOrderDraft((prev) => ({ ...prev, ...fields }));
            } else if (action.targetForm === 'seller_listing') {
              setSellerDraft((prev) => ({ ...prev, ...fields }));
              if (fields.title !== undefined) setSellerDraftName(String(fields.title));
            } else if (action.targetForm === 'shopping') {
              setShoppingFormDraft((prev) => ({ ...prev, ...fields }));
            } else if (action.targetForm === 'driver_route') {
              setDriverRouteFilter((prev) => ({
                ...prev,
                ...(fields.origin !== undefined ? { origin: fields.origin } : {}),
                ...(fields.destination !== undefined ? { destination: fields.destination } : {}),
                ...(fields.serviceType !== undefined ? { serviceType: fields.serviceType } : {}),
                ...(fields.includeAll !== undefined ? { includeAll: Boolean(fields.includeAll) } : {}),
              }));
              if (fields.vehicleType) setDriverVehicleDraft(String(fields.vehicleType));
            } else if (action.targetForm === 'profile') {
              setProfileDraft((prev) => ({ ...prev, ...fields }));
              if (fields.preferredLanguage) {
                await toggleLanguage(fields.preferredLanguage);
              }
            }
            break;
          }
          case 'ADD_SHOPPING_ITEM': {
            setShoppingDraftItems((prev) => [
              ...prev,
              {
                id: `voice_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                name: action.name,
                quantity: Number(action.quantity) || 1,
                unit: action.unit || 'unit',
                note: '',
              },
            ]);
            showToast(`Added ${action.quantity} ${action.unit} ${action.name}`);
            break;
          }
          case 'UPDATE_SHOPPING_ITEM': {
            const targetName = String(action.name || '').toLowerCase();
            setShoppingDraftItems((prev) =>
              prev.map((it) =>
                it.name.toLowerCase().includes(targetName)
                  ? {
                      ...it,
                      ...(action.quantity !== undefined ? { quantity: action.quantity } : {}),
                      ...(action.unit ? { unit: action.unit } : {}),
                    }
                  : it
              )
            );
            showToast(`Updated ${action.name}`);
            break;
          }
          case 'REMOVE_SHOPPING_ITEM': {
            setShoppingDraftItems((prev) => {
              if (prev.length === 0) return prev;
              if (action.target === 'last') return prev.slice(0, -1);
              const targetName = String(action.name || '').toLowerCase();
              return prev.filter((it) => !it.name.toLowerCase().includes(targetName));
            });
            showToast('Updated shopping list');
            break;
          }
          case 'APPLY_DRIVER_ROUTE': {
            await applyDriverRoute({
              originLocation: action.origin !== undefined ? action.origin : driverRouteFilter.origin,
              destinationLocation:
                action.destination !== undefined ? action.destination : driverRouteFilter.destination,
              vehicleType: action.vehicleType || driverVehicleDraft,
              serviceType: action.serviceType || driverRouteFilter.serviceType,
              includeAll:
                action.includeAll !== undefined ? action.includeAll : driverRouteFilter.includeAll,
            });
            if (action.vehicleType) setDriverVehicleDraft(action.vehicleType);
            break;
          }
          case 'READ_SUMMARY': {
            spokenSummary = readSummaryForScope(action.scope);
            break;
          }
          case 'REQUEST_CONFIRMATION': {
            pendingConfirmation = {
              operation: action.operation,
              targetId: action.targetId || '',
              summary: action.summary,
            };
            break;
          }
          case 'CLARIFY':
          default:
            break;
        }
      }

      const finalReply =
        spokenSummary ||
        (language === 'te' ? plan.replyTe || plan.reply : plan.reply || plan.replyTe) ||
        '';
      return { spokenSummary: finalReply, pendingConfirmation };
    },
    [
      toggleLanguage,
      goBack,
      navigateTo,
      activePage,
      products,
      buyerLocation,
      userProfile,
      showToast,
      applyDriverRoute,
      driverRouteFilter,
      driverVehicleDraft,
      readSummaryForScope,
      language,
    ]
  );

  // Execute sensitive / irreversible operations ONLY after explicit user confirmation
  const executeConfirmedVoiceOperation = useCallback(
    async (confirmation) => {
      if (!confirmation?.operation) return '';
      const op = confirmation.operation;

      if (op === 'submit_parcel') {
        if (
          !parcelDraft.parcelName.trim() ||
          !(Number(parcelDraft.weightKg) > 0) ||
          !parcelDraft.pickupLocation.trim() ||
          !parcelDraft.destinationLocation.trim() ||
          !parcelDraft.receiverName.trim() ||
          parcelDraft.receiverPhone.trim().length < 7
        ) {
          throw new Error('Missing required parcel details before submission.');
        }
        const created = await submitParcelRequest({
          parcelName: parcelDraft.parcelName.trim(),
          description: parcelDraft.description.trim(),
          size: parcelDraft.size || 'MEDIUM',
          weightKg: Number(parcelDraft.weightKg),
          handlingNotes: parcelDraft.handlingNotes.trim(),
          pickupLocation: parcelDraft.pickupLocation.trim(),
          destinationLocation: parcelDraft.destinationLocation.trim(),
          receiverName: parcelDraft.receiverName.trim(),
          receiverPhone: parcelDraft.receiverPhone.trim(),
        });
        setParcelDraft((prev) => ({
          ...prev,
          parcelName: '',
          description: '',
          handlingNotes: '',
          receiverName: '',
          receiverPhone: '',
        }));
        return `Parcel request ${created.id} submitted for driver pickup.`;
      }

      if (op === 'submit_marketplace_order') {
        if (!purchaseModalProduct) throw new Error('No product selected for purchase.');
        const ord = await placeMarketplaceOrder({
          productId: purchaseModalProduct.id,
          quantity: Number(marketplaceOrderDraft.quantity),
          dropLocation: marketplaceOrderDraft.dropLocation.trim(),
          notes: marketplaceOrderDraft.notes.trim(),
          needsDriver: Boolean(marketplaceOrderDraft.needsDriver),
        });
        setPurchaseModalProduct(null);
        return `Purchase request ${ord.id} sent to seller.`;
      }

      if (op === 'submit_shopping') {
        const validItems = shoppingDraftItems.filter((it) => it.name.trim() && Number(it.quantity) > 0);
        if (validItems.length === 0) throw new Error('Add at least one valid shopping item.');
        const req = await submitShoppingRequest({
          title: shoppingFormDraft.title.trim() || 'Shopping Errand',
          shoppingLocation: shoppingFormDraft.shoppingLocation.trim(),
          deliveryLocation: shoppingFormDraft.deliveryLocation.trim(),
          budgetCeiling: Number(shoppingFormDraft.budgetCeiling || 0),
          instructions: shoppingFormDraft.instructions.trim(),
          allowSubstitutions: Boolean(shoppingFormDraft.allowSubstitutions),
          sourceType: 'voice',
          items: validItems.map((it) => ({
            name: it.name.trim(),
            quantity: Number(it.quantity),
            unit: it.unit.trim() || 'unit',
            note: it.note || '',
          })),
        });
        setShoppingFormDraft((prev) => ({ ...prev, showConfirmModal: false, instructions: '' }));
        return `Shopping request ${req.id} submitted.`;
      }

      if (op === 'publish_product') {
        if (!sellerDraft.title.trim() || !(Number(sellerDraft.price) > 0) || !(Number(sellerDraft.quantity) > 0)) {
          throw new Error('Product title, price, and quantity are required.');
        }
        const created = await publishProduct({
          title: sellerDraft.title.trim(),
          titleTelugu: sellerDraft.titleTelugu.trim(),
          businessName: sellerDraft.businessName.trim() || `${userProfile.name} Enterprise`,
          description: sellerDraft.description.trim(),
          category: sellerDraft.category || 'Farm Equipment',
          price: Number(sellerDraft.price),
          quantity: Number(sellerDraft.quantity),
          unit: sellerDraft.unit.trim() || 'unit',
          imageUrl: sellerDraft.imageUrl || '',
          village: userProfile.village || 'Tenali',
          mandal: userProfile.mandal || 'Tenali',
          district: userProfile.district || 'Guntur',
          state: userProfile.state || 'Andhra Pradesh',
        });
        setSellerDraft((prev) => ({ ...prev, title: '', price: '', quantity: '', description: '' }));
        setSellerDraftName('');
        return `Published "${created.title}" on Marketplace.`;
      }

      if (op === 'cancel_parcel') {
        const target = parcelRequests.find(
          (p) => p.senderId === actorId && p.status === 'PENDING' && (!confirmation.targetId || p.id === confirmation.targetId)
        );
        if (!target) throw new Error('No pending parcel dispatch found to cancel.');
        await changeParcelStatus(target.id, 'CANCELLED');
        return `Cancelled parcel ${target.id}.`;
      }

      return 'Action completed.';
    },
    [
      parcelDraft,
      submitParcelRequest,
      purchaseModalProduct,
      marketplaceOrderDraft,
      placeMarketplaceOrder,
      shoppingDraftItems,
      shoppingFormDraft,
      submitShoppingRequest,
      sellerDraft,
      userProfile,
      publishProduct,
      parcelRequests,
      actorId,
      changeParcelStatus,
    ]
  );

  // Backward-compatible Voice Intent Executor
  const executeVoiceIntent = async (intent) => {
    if (!intent) return;
    const CORE_PAGE_ROUTE_MAP = {
      home: 'home',
      marketplace: 'marketplace',
      transport: 'transport',
      shopping: 'shopping',
      'shopping assistance': 'shopping',
      orders: 'activity',
      requests: 'activity',
      activity: 'activity',
      driver: 'driver',
      profile: 'profile',
    };

    switch (intent.type) {
      case 'NAVIGATE_BACK': {
        const navKey = `BACK:${intent.rawText || ''}`;
        const now = Date.now();
        if (lastVoiceNavRef.current.key === navKey && now - lastVoiceNavRef.current.at < 900) {
          return;
        }
        lastVoiceNavRef.current = { key: navKey, at: now };
        goBack();
        break;
      }
      case 'NAVIGATE': {
        const rawPage = String(intent.payload?.page || 'home').toLowerCase();
        const page = CORE_PAGE_ROUTE_MAP[rawPage] || rawPage;
        const tab = intent.payload?.tab || '';
        const navKey = `${page}:${tab}:${intent.rawText || ''}`;
        const now = Date.now();
        if (lastVoiceNavRef.current.key === navKey && now - lastVoiceNavRef.current.at < 900) {
          return;
        }
        lastVoiceNavRef.current = { key: navKey, at: now };
        navigateTo(page, {
          marketplaceTab: intent.payload?.tab,
          shoppingTab: intent.payload?.shoppingTab,
        });
        break;
      }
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
      case 'ADD_SHOPPING_ITEM': {
        const { name, quantity, unit } = intent.payload;
        setShoppingDraftItems((prev) => [
          ...prev,
          { id: `voice_${Date.now()}`, name, quantity: Number(quantity) || 1, unit: unit || 'unit', note: '' },
        ]);
        navigateTo('shopping', { shoppingTab: 'customer' });
        showToast(`Added ${quantity} ${unit} ${name} to shopping list`);
        break;
      }
      case 'REMOVE_SHOPPING_ITEM': {
        setShoppingDraftItems((prev) => {
          if (prev.length === 0) return prev;
          if (intent.payload.target === 'last') {
            return prev.slice(0, -1);
          }
          const targetName = String(intent.payload.name || '').toLowerCase();
          return prev.filter((it) => !it.name.toLowerCase().includes(targetName));
        });
        navigateTo('shopping', { shoppingTab: 'customer' });
        showToast('Updated shopping list');
        break;
      }
      case 'UPDATE_SHOPPING_ITEM': {
        const targetName = String(intent.payload.name || '').toLowerCase();
        setShoppingDraftItems((prev) =>
          prev.map((it) =>
            it.name.toLowerCase().includes(targetName)
              ? {
                  ...it,
                  quantity: intent.payload.quantity,
                  ...(intent.payload.unit ? { unit: intent.payload.unit } : {}),
                }
              : it
          )
        );
        navigateTo('shopping', { shoppingTab: 'customer' });
        showToast(`Updated ${intent.payload.name} quantity`);
        break;
      }
      case 'READ_SHOPPING_LIST': {
        const summaryText =
          shoppingDraftItems.length === 0
            ? 'Your shopping list is empty.'
            : shoppingDraftItems.map((it) => `${it.quantity} ${it.unit} ${it.name}`).join(', ');
        speakText(summaryText, language === 'te' ? 'te-IN' : 'en-IN');
        showToast(summaryText);
        break;
      }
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
        clearBuyerLocation,
        buyerSearchQuery,
        setBuyerSearchQuery,
        buyerCategory,
        setBuyerCategory,
        sellerDraftName,
        setSellerDraftName,
        parcelDraft,
        setParcelDraft,
        sellerDraft,
        setSellerDraft,
        showLocationModal,
        setShowLocationModal,
        sellerModalProduct,
        setSellerModalProduct,
        purchaseModalProduct,
        setPurchaseModalProduct,
        marketplaceOrderDraft,
        setMarketplaceOrderDraft,
        shoppingFormDraft,
        setShoppingFormDraft,
        driverRouteFilter,
        setDriverRouteFilter,
        driverVehicleDraft,
        setDriverVehicleDraft,
        activityTab,
        setActivityTab,
        profileDraft,
        setProfileDraft,
        shoppingDraftItems,
        setShoppingDraftItems,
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
        executeVoicePlan,
        executeConfirmedVoiceOperation,
        buildUiContextSnapshot,
        interpretVoiceRemote: async (payload) => {
          const ctx = payload?.uiContext || {};
          const rawDrafts = ctx.drafts || {};
          const sanitizedDrafts = {
            ...rawDrafts,
            parcel: rawDrafts.parcel
              ? {
                  ...rawDrafts.parcel,
                  receiverPhone: rawDrafts.parcel.receiverPhone ? '[provided]' : '',
                }
              : undefined,
            profile: rawDrafts.profile
              ? {
                  ...rawDrafts.profile,
                  phone: rawDrafts.profile.phone ? '[provided]' : '',
                }
              : undefined,
          };
          return apiInterpretVoiceIntent({
            ...payload,
            uiContext: {
              ...ctx,
              drafts: sanitizedDrafts,
            },
          });
        },
        lastFocusedField,
        voiceConversation,
        setVoiceConversation,
        voiceFeedback,
        setVoiceFeedback,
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
