const BASE_API = '/api';

let activeActorId = 'user_suresh';

export function setActiveActorId(userId) {
  if (userId) activeActorId = userId;
}

export function getActiveActorId() {
  return activeActorId;
}

async function fetchApi(path, options = {}) {
  const url = `${BASE_API}${path}`;
  const response = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'x-user-id': activeActorId,
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const message = data?.message || `Request failed (${response.status})`;
    const error = new Error(message);
    error.status = response.status;
    error.code = data?.code || '';
    throw error;
  }
  return data;
}

// 1. Users & Profiles
export const listUserProfiles = () => fetchApi('/users/profiles');
export const getCurrentUser = () => fetchApi('/users/current');
export const updateCurrentUser = (payload) =>
  fetchApi('/users/current', { method: 'PUT', body: JSON.stringify(payload) });
export const addUserAddress = (payload) =>
  fetchApi('/users/addresses', { method: 'POST', body: JSON.stringify(payload) });

// 2. Marketplace
export const fetchMarketplaceProducts = (filters = {}) => {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([k, v]) => {
    if (v) params.append(k, String(v));
  });
  const qs = params.toString();
  return fetchApi(`/marketplace/products${qs ? `?${qs}` : ''}`);
};

export const searchMarketplaceProducts = (filters = {}) => {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      params.append(k, String(v).trim());
    }
  });
  const qs = params.toString();
  return fetchApi(`/marketplace/products/search${qs ? `?${qs}` : ''}`);
};

export const createMarketplaceProduct = (payload) =>
  fetchApi('/marketplace/products', { method: 'POST', body: JSON.stringify(payload) });

export const updateMarketplaceProduct = (productId, payload) =>
  fetchApi(`/marketplace/products/${productId}`, { method: 'PUT', body: JSON.stringify(payload) });

export const fetchMarketplaceOrders = (role = 'all') =>
  fetchApi(`/marketplace/orders?role=${encodeURIComponent(role)}`);

export const createMarketplaceOrder = (payload) =>
  fetchApi('/marketplace/orders', { method: 'POST', body: JSON.stringify(payload) });

export const updateMarketplaceOrderStatus = (orderId, status) =>
  fetchApi(`/marketplace/orders/${orderId}/status`, {
    method: 'PUT',
    body: JSON.stringify({ status }),
  });

// 3. Shopping Assistance
export const fetchShoppingRequests = (scope = 'mine') =>
  fetchApi(`/shopping/requests?scope=${encodeURIComponent(scope)}`);

export const createShoppingRequest = (payload) =>
  fetchApi('/shopping/requests', { method: 'POST', body: JSON.stringify(payload) });

export const updateShoppingItems = (requestId, items) =>
  fetchApi(`/shopping/requests/${requestId}/items`, {
    method: 'PUT',
    body: JSON.stringify({ items }),
  });

export const submitShoppingApproval = (requestId, decision) =>
  fetchApi(`/shopping/requests/${requestId}/approval`, {
    method: 'PUT',
    body: JSON.stringify({ decision }),
  });

export const updateShoppingStatus = (requestId, status) =>
  fetchApi(`/shopping/requests/${requestId}/status`, {
    method: 'PUT',
    body: JSON.stringify({ status }),
  });

// 4. Independent Parcel Transportation
export const fetchParcelRequests = (scope = 'mine') =>
  fetchApi(`/transport/parcels?scope=${encodeURIComponent(scope)}`);

export const createParcelRequest = (payload) =>
  fetchApi('/transport/parcels', { method: 'POST', body: JSON.stringify(payload) });

export const updateParcelStatus = (parcelId, status) =>
  fetchApi(`/transport/parcels/${parcelId}/status`, {
    method: 'PUT',
    body: JSON.stringify({ status }),
  });

// 5. Driver Route Network & Atomic Claims
export const fetchDriverRoutes = (all = false) =>
  fetchApi(`/driver/routes${all ? '?all=true' : ''}`);

export const saveDriverRoute = (payload) =>
  fetchApi('/driver/routes', { method: 'POST', body: JSON.stringify(payload) });

export const discoverDriverRequests = ({ origin = '', destination = '', serviceType = 'ALL', includeAll = false } = {}) => {
  const params = new URLSearchParams();
  if (origin) params.append('origin', origin);
  if (destination) params.append('destination', destination);
  if (serviceType) params.append('serviceType', serviceType);
  if (includeAll) params.append('includeAll', 'true');
  return fetchApi(`/driver/discover?${params.toString()}`);
};

export const fetchDriverAssignments = () => fetchApi('/driver/assignments');

export const acceptDriverRequest = (serviceType, referenceId) =>
  fetchApi('/driver/assignments/accept', {
    method: 'POST',
    body: JSON.stringify({ serviceType, referenceId }),
  });

export const rejectDriverRequest = (serviceType, referenceId) =>
  fetchApi('/driver/assignments/reject', {
    method: 'POST',
    body: JSON.stringify({ serviceType, referenceId }),
  });

// 6. Activity
export const fetchActivitySummary = () => fetchApi('/activity');
export const checkHealth = () => fetchApi('/health');

// 7. Global AI Voice Interpreter
export const interpretVoiceIntent = (payload) =>
  fetchApi('/voice/intent', {
    method: 'POST',
    body: JSON.stringify(payload),
  });