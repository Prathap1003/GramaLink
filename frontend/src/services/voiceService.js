// Bilingual Voice Service for GramaLink (Telugu te-IN & English en-IN)
// Handles browser SpeechRecognition + SpeechSynthesis and context-aware intent parsing
// across Marketplace, Shopping Assistance, Independent Transport, Driver Routes, and Navigation.

const TELUGU_TO_ENGLISH_TERMS = {
  'బియ్యం': 'Rice',
  'కందిపప్పు': 'Toor Dal',
  'నూనె': 'Cooking Oil',
  'సిమెంట్': 'Cement',
  'డ్రిప్': 'Drip',
  'స్ప్రేయర్': 'Sprayer',
  'చీరలు': 'Cotton Sarees',
  'సోలార్': 'Solar Lantern',
  'మిర్చి': 'Red Chillies',
  'టమాటాలు': 'Tomatoes',
  'ఉల్లిపాయలు': 'Onions',
  'తెనాలి': 'Tenali',
  'గుంటూరు': 'Guntur',
  'మంగళగిరి': 'Mangalagiri',
  'కర్నూలు': 'Kurnool',
  'నంద్యాల': 'Nandyal',
  'విజయవాడ': 'Vijayawada',
  'వరంగల్': 'Warangal',
  'ఖమ్మం': 'Khammam',
};

export function isSpeechRecognitionSupported() {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)
  );
}

export function extractTranscriptFromEvent(event) {
  const results = event?.results;
  if (!results || typeof results.length !== 'number' || results.length === 0) {
    return { transcript: '', isFinal: false };
  }

  let transcript = '';
  let isFinal = false;

  for (let i = 0; i < results.length; i += 1) {
    const result = results[i];
    const segment = result?.[0]?.transcript || '';
    if (segment) {
      transcript += (transcript ? ' ' : '') + segment.trim();
    }
    if (result?.isFinal) {
      isFinal = true;
    }
  }

  return {
    transcript: transcript.trim(),
    isFinal,
  };
}

export function getSpeechErrorMessage(errorCode, language = 'en') {
  if (language === 'te') {
    if (errorCode === 'not-allowed' || errorCode === 'service-not-allowed') {
      return 'మైక్రోఫోన్ అనుమతి నిరాకరించబడింది. దయచేసి క్రింద టైప్ చేయండి.';
    }
    if (errorCode === 'no-speech') {
      return 'మాట వినిపించలేదు. మళ్లీ ప్రయత్నించండి లేదా క్రింద టైప్ చేయండి.';
    }
    if (errorCode === 'audio-capture') {
      return 'మైక్రోఫోన్ కనుగొనబడలేదు. దయచేసి క్రింద టైప్ చేయండి.';
    }
    return 'స్పష్టంగా వినిపించలేదు. మళ్లీ ప్రయత్నించండి లేదా క్రింద టైప్ చేయండి.';
  }

  if (errorCode === 'not-allowed' || errorCode === 'service-not-allowed') {
    return 'Microphone permission was denied. You can type your command below.';
  }
  if (errorCode === 'no-speech') {
    return 'No speech was detected. Please try again or type below.';
  }
  if (errorCode === 'audio-capture') {
    return 'No microphone was found. Please check your device or type below.';
  }
  return 'Could not hear clearly. Please try again or type below.';
}

export function createSpeechRecognizer({
  lang = 'te-IN',
  interimResults = true,
  onInterim,
  onResult,
  onError,
  onEnd,
}) {
  const SpeechRecognition =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;
  if (!SpeechRecognition) return null;

  const recognition = new SpeechRecognition();
  recognition.lang = lang;
  recognition.interimResults = interimResults;
  recognition.continuous = false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    const { transcript, isFinal } = extractTranscriptFromEvent(event);
    if (!transcript) return;
    if (isFinal) {
      if (onResult) onResult(transcript);
    } else if (onInterim) {
      onInterim(transcript);
    }
  };

  recognition.onerror = (event) => {
    if (onError) onError(event?.error || 'speech_error');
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
  utterance.rate = 0.96;
  window.speechSynthesis.speak(utterance);
}

function normalizePlaceName(raw) {
  const clean = String(raw || '').replace(/[.!?]+$/, '').trim();
  return TELUGU_TO_ENGLISH_TERMS[clean] || clean;
}

/**
 * Context-aware voice command parser (strictly avoids guessing missing details).
 * Supports Telugu, English, and mixed natural phrases across all 3 GramaLink services.
 */
export function parseVoiceCommand(rawText, context = {}) {
  const text = String(rawText || '').trim();
  const lower = text.toLowerCase();

  if (!text) {
    return {
      type: 'CLARIFY',
      payload: { reason: 'empty' },
      summary: 'Please speak or type what you would like to do.',
    };
  }

  // 1. Navigation commands: Go back / Go home / Profile / Requests
  if (/^(go\s+back|back|previous\s+page)$/i.test(lower) || text.includes('వెనక్కి')) {
    return {
      type: 'NAVIGATE_BACK',
      payload: {},
      summary: 'Go back to the previous screen',
    };
  }
  if (/^(go\s+home|home|open\s+home)$/i.test(lower) || text.includes('హోమ్')) {
    return {
      type: 'NAVIGATE',
      payload: { page: 'home' },
      summary: 'Open Home screen',
    };
  }
  if (
    lower.includes('my active requests') ||
    lower.includes('my requests') ||
    lower.includes('my activity') ||
    text.includes('నా అభ్యర్థనలు')
  ) {
    return {
      type: 'NAVIGATE',
      payload: { page: 'activity' },
      summary: 'Open My Requests & Activity',
    };
  }
  if (lower.includes('open profile') || lower.includes('my profile') || text.includes('ప్రొఫైల్')) {
    return {
      type: 'NAVIGATE',
      payload: { page: 'profile' },
      summary: 'Open Profile & Saved Addresses',
    };
  }

  // 2. Independent Parcel Transportation
  if (
    lower.includes('send a parcel') ||
    lower.includes('send parcel') ||
    lower.includes('transport goods') ||
    lower.includes('independent transport') ||
    lower.includes('deliver a parcel') ||
    text.includes('పార్సెల్')
  ) {
    return {
      type: 'NAVIGATE',
      payload: { page: 'transport' },
      summary: 'Open Independent Parcel Transport',
    };
  }

  // 3. Shopping Assistance
  if (
    lower.includes('shopping assistance') ||
    lower.includes('buy these items') ||
    lower.includes('upload list') ||
    lower.includes('shopping list') ||
    lower.includes('personal shopper') ||
    text.includes('షాపింగ్')
  ) {
    return {
      type: 'NAVIGATE',
      payload: { page: 'shopping' },
      summary: 'Open Shopping Assistance (Upload & Fulfil List)',
    };
  }

  // 4. Driver Route & Corridor Discovery
  const routeToMatch = text.match(/(?:drivers?\s+travell?ing\s+to|trips?\s+to|route\s+to)\s+([^\s.,!?]+)/i);
  if (routeToMatch) {
    const destination = normalizePlaceName(routeToMatch[1]);
    return {
      type: 'SET_ROUTE',
      payload: { origin: '', destination },
      summary: `Show drivers & compatible requests heading to ${destination}`,
    };
  }

  const routeMatch = text.match(
    /(?:my\s+route\s+(?:is|:)?\s*|route\s+(?:is|:)?\s*)?([^\s,]+)\s+(?:to|నుండి)\s+([^\s.,!?]+)/i
  );
  if (routeMatch && (lower.includes('route') || lower.includes('driver') || text.includes('నుండి'))) {
    const origin = normalizePlaceName(routeMatch[1]);
    const destination = normalizePlaceName(routeMatch[2]);
    return {
      type: 'SET_ROUTE',
      payload: { origin, destination },
      summary: `Set driver route: ${origin} → ${destination}`,
    };
  }

  if (
    lower.includes('driver board') ||
    lower.includes('driver route') ||
    lower.includes('requests on my route') ||
    lower.includes('accepted deliveries') ||
    text.includes('డ్రైవర్')
  ) {
    return {
      type: 'NAVIGATE',
      payload: { page: 'driver' },
      summary: 'Open Driver Route Network',
    };
  }

  // 5. Seller Marketplace Studio
  if (
    lower.includes('sell my products') ||
    lower.includes('sell a product') ||
    lower.includes('list my product') ||
    lower.includes('my listed products') ||
    lower.includes('my listings') ||
    lower.includes('seller studio') ||
    text.includes('నా ఉత్పత్తులు') ||
    text.includes('అమ్మాలి')
  ) {
    return {
      type: 'NAVIGATE',
      payload: { page: 'marketplace', tab: 'seller' },
      summary: 'Open Marketplace Seller Studio',
    };
  }

  const addMatch = text.match(/^(?:add|sell|list)\s+(.+)/i);
  if (addMatch) {
    const draftName = addMatch[1].trim();
    return {
      type: 'PREFILL_ADD_PRODUCT',
      payload: { name: draftName },
      summary: `Open Seller Studio to list "${draftName}"`,
    };
  }

  const qtyMatch = lower.match(/(?:update\s*)?quantity\s*(?:to)?\s*(\d+)/i);
  if (qtyMatch) {
    return {
      type: 'UPDATE_SELLER_QTY',
      payload: { quantity: Number(qtyMatch[1]) },
      summary: `Update your latest listing quantity to ${qtyMatch[1]}`,
    };
  }

  // 6. Marketplace Buyer Discovery
  if (
    lower === 'open marketplace' ||
    lower === 'marketplace' ||
    lower.includes('available sellers near me') ||
    lower.includes('sellers near me') ||
    text.includes('మార్కెట్')
  ) {
    return {
      type: 'NAVIGATE',
      payload: { page: 'marketplace', tab: 'buyer' },
      summary: 'Open GramaLink Marketplace',
    };
  }

  // Search marketplace with Telugu or English term
  let searchTerm = text;
  for (const [teWord, enWord] of Object.entries(TELUGU_TO_ENGLISH_TERMS)) {
    if (text.includes(teWord)) {
      searchTerm = enWord;
      break;
    }
  }

  if (searchTerm === text) {
    searchTerm = text
      .replace(
        /^(i\s+want\s+to\s+buy|i\s+want|i\s+need|looking\s+for|search\s+for|find\s+nearby|find|buy|show\s+me)\s+(a|an|some|the)?\s*/i,
        ''
      )
      .replace(/[.!?]+$/, '')
      .trim();
  }

  if (!searchTerm || searchTerm.length < 2) {
    return {
      type: 'CLARIFY',
      payload: { activePage: context.activePage || 'home' },
      summary: 'Ask to specify product, shopping list, parcel, or route',
    };
  }

  return {
    type: 'SEARCH_PRODUCTS',
    payload: { query: searchTerm },
    structuredCommand: {
      intent: 'SEARCH_PRODUCT',
      product: searchTerm,
      buyer_location: null,
    },
    summary: `Search Marketplace for "${searchTerm}"`,
  };
}
