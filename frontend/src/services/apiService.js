/**
 * GramaLink — Centralized API Service
 * Calls the Express backend at /api routes.
 * All endpoints use relative paths (proxied through Vite or consumed via fetch).
 * 
 * NOTE: In production, configure Vite proxy or use absolute URLs matching
 * the deployed backend host (e.g., http://localhost:5000/api).
 */

const BASE_API = '/api';

// Helper: parse JSON response, throw on error
async function fetchApi(path, options = {}) {
  const url = `${BASE_API}${path}`;
  const response = await fetch(url, {
    credentials: 'include', // send cookies/auth headers
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  if (!response.ok) {
    const errData = await response.text().catch(() => 'Unknown error');
    throw new Error(`API ${response.status}: ${errData}`);
  }

  return response.json();
}

/**
 --- PRODUCT SEARCH ---
*/

/** Search products by query and optional location filters.
 *  Parameters from query string: q, category, state, district, mandal, village
 *  See: GET /api/products/search
 */
export async function searchProducts(
  { query, category, state, district, mandal, village } = {}
) {
  const params = new URLSearchParams();
  if (query) params.append('q', query);
  if (category) params.append('category', category);
  if (state) params.append('state', state);
  if (district) params.append('district', district);
  if (mandal) params.append('mandal', mandal);
  if (village) params.append('village', village);

  const path = `/products/search${params.toString() ? '?' + params.toString() : ''}`;
  return fetchApi(path);
}

/** List all products, optionally filtered by category. */
export async function listProducts({ category } = {}) {
  const params = new URLSearchParams();
  if (category) params.append('category', category);
  const path = `/products${params.toString() ? '?' + params.toString() : ''}`;
  return fetchApi(path);
}

/** Build the AI-ready structured search command payload.
 *  Matches the format expected by backend `buildSearchCommand` logic.
 *  Used by voice commands and structured command execution.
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
 --- SELLER: PRODUCT MANAGEMENT ---
*/

/** Add a new product (seller). */
export async function addSellerProduct({ name, nameTelugu, category, price, availableQty, location }) {
  return fetchApi('/seller/products', {
    method: 'POST',
    body: JSON.stringify({ name, nameTelugu, category, price: Number(price), availableQty: Number(availableQty), location }),
  });
}

/** Update a product by ID. */
export async function updateSellerProduct(productId, updates) {
  return fetchApi(`/seller/products/${productId}`, {
    method: 'PUT',
    body: JSON.stringify(updates),
  });
}

/**
 --- DELIVERY REQUESTS ---
*/

/** Create a new delivery request.
 *  Body: { productId, quantity, dropLocation, notes? }
 */
export async function createDeliveryRequest({ productId, quantity, dropLocation, notes } = {}) {
  return fetchApi('/delivery-requests', {
    method: 'POST',
    body: JSON.stringify({ productId, quantity: Number(quantity), dropLocation, notes: notes || '' }),
  });
}

/** List delivery requests, optionally filtered by status. */
export async function listDeliveryRequests({ status } = {}) {
  const params = new URLSearchParams();
  if (status) params.append('status', status);
  const path = `/delivery-requests${params.toString() ? '?' + params.toString() : ''}`;
  return fetchApi(path);
}

/** Update a delivery request status.
 *  Valid statuses: 'PENDING', 'ACCEPTED', 'IN_TRANSIT', 'DELIVERED'
 */
export async function updateRequestStatusApi({ requestId, status }) {
  return fetchApi(`/delivery-requests/${requestId}/status`, {
    method: 'PUT',
    body: JSON.stringify({ status }),
  });
}

/**
 --- DRIVER ROUTES ---
*/

/** Save a driver route. */
export async function saveDriverRoute({ origin, destination }) {
  return fetchApi('/driver/routes/save', {
    method: 'POST',
    body: JSON.stringify({ origin, destination }),
  });
}

/** List driver route history (last 10 routes). */
export async function listDriverRoutesHistory() {
  return fetchApi('/driver/routes/history');
}

/**
 --- HEALTH CHECK ---
*/

/** Check if the backend is running. */
export async function checkHealth() {
  return fetchApi('/health');
}

/** Default export for convenience. */
export default { searchProducts, listProducts, addSellerProduct, updateSellerProduct, createDeliveryRequest, listDeliveryRequests, updateRequestStatusApi, saveDriverRoute, listDriverRoutesHistory, checkHealth, buildSearchCommand };