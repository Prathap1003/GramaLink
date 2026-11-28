// Modular Voice Service for GramaLink
// Uses Browser Web Speech API (SpeechRecognition & SpeechSynthesis).
// Designed so backend Gemini-powered intent understanding can be plugged into `parseVoiceCommand` later.

const TELUGU_TO_ENGLISH_TERMS = {
  'టమాటాలు': 'Tomatoes',
  'టమాటా': 'Tomatoes',
  'ఉల్లిపాయలు': 'Onions',
  'ఉల్లి': 'Onions',
  'బియ్యం': 'Rice',
  'పాలు': 'Milk',
  'పచ్చిమిర్చి': 'Green Chillies',
  'మామిడి': 'Mangoes',
  'కూరగాయలు': 'Vegetables',
  'తెనాలి': 'Tenali',
  'గుంటూరు': 'Guntur',
  'మంగళగిరి': 'Mangalagiri',
  'కర్నూలు': 'Kurnool',
  'నంద్యాల': 'Nandyal',
  'విజయవాడ': 'Vijayawada',
};

export function isSpeechRecognitionSupported() {
  return typeof window !== 'undefined' && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function createSpeechRecognizer({ lang = 'te-IN', onResult, onError, onEnd }) {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) return null;

  const recognition = new SpeechRecognition();
  recognition.lang = lang;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    const transcript = event.results?.[0]?.[0]?.transcript?.trim() || '';
    if (transcript && onResult) onResult(transcript);
  };

  recognition.onerror = (event) => {
    if (onError) onError(event.error || 'speech_error');
  };

  recognition.onend = () => {
    if (onEnd) onEnd();
  };

  return recognition;
}

export function speakText(text, lang = 'en-IN') {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang;
  utterance.rate = 0.95;
  window.speechSynthesis.speak(utterance);
}

/**
 * Modular intent parser (local rule-based fallback; ready to delegate to Gemini backend endpoint later).
 * Returns structured intent: { role, type, payload, summary }
 */
export function parseVoiceCommand(rawText) {
  const text = (rawText || '').trim();
  const lower = text.toLowerCase();

  // Check route pattern: "My route is Kurnool to Nandyal" or "Kurnool to Nandyal"
  const routeMatch = text.match(/(?:route\s*(?:is|:)?\s*)?([^\s]+)\s+(?:to|నుండి)\s+([^\s]+)/i);
  if (routeMatch && (lower.includes('route') || lower.includes('to') || text.includes('నుండి'))) {
    const rawOrigin = routeMatch[1];
    const rawDest = routeMatch[2];
    const origin = TELUGU_TO_ENGLISH_TERMS[rawOrigin] || rawOrigin;
    const destination = TELUGU_TO_ENGLISH_TERMS[rawDest] || rawDest;
    return {
      type: 'SET_ROUTE',
      role: 'driver',
      payload: { origin, destination },
      summary: `Set driver route: ${origin} → ${destination}`,
    };
  }

  // Driver accepted deliveries
  if (lower.includes('accepted deliveries') || lower.includes('my deliveries')) {
    return {
      type: 'VIEW_ACCEPTED_DELIVERIES',
      role: 'driver',
      payload: {},
      summary: 'Open driver accepted deliveries',
    };
  }

  // Driver matching requests
  if (lower.includes('delivery requests') || lower.includes('requests on my route')) {
    return {
      type: 'VIEW_DRIVER_REQUESTS',
      role: 'driver',
      payload: {},
      summary: 'Show delivery requests on your route',
    };
  }

  // Seller update quantity: "Update quantity to 20"
  const qtyMatch = lower.match(/(?:update\s*)?quantity\s*(?:to)?\s*(\d+)/i);
  if (qtyMatch) {
    return {
      type: 'UPDATE_SELLER_QTY',
      role: 'seller',
      payload: { quantity: Number(qtyMatch[1]) },
      summary: `Update latest listing quantity to ${qtyMatch[1]}`,
    };
  }

  // Seller add product: "Add tomatoes"
  const addMatch = text.match(/^add\s+(.+)/i);
  if (addMatch) {
    const productName = addMatch[1].trim();
    return {
      type: 'PREFILL_ADD_PRODUCT',
      role: 'seller',
      payload: { name: productName },
      summary: `Open Seller Add Product form for "${productName}"`,
    };
  }

  // Seller show my products
  if (lower.includes('my products') || lower.includes('my listings')) {
    return {
      type: 'VIEW_SELLER_PRODUCTS',
      role: 'seller',
      payload: {},
      summary: 'Open your Seller product listings',
    };
  }

  // Buyer search (supports Telugu terms like "నాకు టమాటాలు కావాలి" or English "I want to buy a rice packet")
  let searchTerm = text;
  for (const [teWord, enWord] of Object.entries(TELUGU_TO_ENGLISH_TERMS)) {
    if (text.includes(teWord)) {
      searchTerm = enWord;
      break;
    }
  }

  if (searchTerm === text) {
    searchTerm = text
      .replace(/^(i\s+want\s+to\s+buy|i\s+want|i\s+need|looking\s+for|search\s+for|find\s+nearby|find|buy)\s+(a|an|some|the)?\s*/i, '')
      .replace(/[.!?]+$/, '')
      .trim();
  }

  if (lower.includes('available products') || lower.includes('nearby vegetable')) {
    searchTerm = lower.includes('vegetable') ? 'Vegetables' : '';
  }

  return {
    type: 'SEARCH_PRODUCTS',
    role: 'buyer',
    payload: { query: searchTerm },
    structuredCommand: {
      intent: 'SEARCH_PRODUCT',
      product: searchTerm,
      buyer_location: null,
    },
    summary: searchTerm
      ? `Search nearby market for "${searchTerm}"`
      : 'Browse all available nearby produce',
  };
}
