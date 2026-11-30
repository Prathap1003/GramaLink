// Bilingual Context-Aware AI Voice Service for GramaLink (Telugu te-IN, English en-IN & Mixed Tenglish)
// Combines fast local NLU + focused-field awareness + multi-turn workflow slots with server-side Gemini AI fallback.

const TELUGU_TO_ENGLISH_TERMS = {
  'బియ్యం': 'Rice',
  'కందిపప్పు': 'Toor Dal',
  'నూనె': 'Cooking Oil',
  'చక్కెర': 'Sugar',
  'ఉప్పు': 'Salt',
  'సిమెంట్': 'Cement',
  'డ్రిప్': 'Drip',
  'స్ప్రేయర్': 'Sprayer',
  'చీరలు': 'Cotton Sarees',
  'సోలార్': 'Solar Lantern',
  'మిర్చి': 'Red Chillies',
  'టమాటాలు': 'Tomatoes',
  'ఉల్లిపాయలు': 'Onions',
  'మామిడికాయలు': 'Mangoes',
  'తెనాలి': 'Tenali',
  'గుంటూరు': 'Guntur',
  'మంగళగిరి': 'Mangalagiri',
  'కర్నూలు': 'Kurnool',
  'నంద్యాల': 'Nandyal',
  'విజయవాడ': 'Vijayawada',
  'వరంగల్': 'Warangal',
  'ఖమ్మం': 'Khammam',
};

const KNOWN_ENGLISH_PRODUCTS = new Set([
  'rice',
  'sona masoori',
  'toor dal',
  'dal',
  'oil',
  'cooking oil',
  'sunflower oil',
  'sugar',
  'salt',
  'cement',
  'drip',
  'drip pipe',
  'pipe',
  'sprayer',
  'sarees',
  'saree',
  'cotton sarees',
  'solar',
  'lantern',
  'solar lantern',
  'chillies',
  'red chillies',
  'mirchi',
  'tomatoes',
  'onions',
  'turmeric',
  'paddy',
  'fertilizer',
  'seeds',
  'bulb',
  'mangoes',
]);

const NUMBER_WORDS = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  twelve: 12,
  fifteen: 15,
  twenty: 20,
  twentyfive: 25,
  fifty: 50,
  hundred: 100,
  half: 0.5,
  'ఒక': 1,
  'ఒకటి': 1,
  'రెండు': 2,
  'మూడు': 3,
  'నాలుగు': 4,
  'ఐదు': 5,
  'ఆరు': 6,
  'ఏడు': 7,
  'ఎనిమిది': 8,
  'తొమ్మిది': 9,
  'పది': 10,
};

const SPOKEN_UNIT_MAP = {
  kg: 'kg',
  kgs: 'kg',
  kilo: 'kg',
  kilos: 'kg',
  kilogram: 'kg',
  kilograms: 'kg',
  'కిలో': 'kg',
  'కిలోలు': 'kg',
  'కిలోల': 'kg',
  'కేజీ': 'kg',
  'కేజీలు': 'kg',
  g: 'g',
  gram: 'g',
  grams: 'g',
  l: 'litre',
  litre: 'litre',
  litres: 'litre',
  liter: 'litre',
  liters: 'litre',
  'లీటర్': 'litre',
  'లీటర్లు': 'litre',
  pack: 'pack',
  packs: 'pack',
  packet: 'pack',
  packets: 'pack',
  piece: 'piece',
  pieces: 'piece',
  bag: 'bag',
  bags: 'bag',
  box: 'box',
  boxes: 'box',
  carton: 'carton',
};

export const FIELD_CONTEXT_MAP = {
  'pcl-name': { form: 'parcel', fieldKey: 'parcelName', label: 'Parcel Name' },
  'pcl-desc': { form: 'parcel', fieldKey: 'description', label: 'Contents Description' },
  'pcl-size': { form: 'parcel', fieldKey: 'size', label: 'Parcel Size' },
  'pcl-weight': { form: 'parcel', fieldKey: 'weightKg', label: 'Weight (kg)' },
  'pcl-pickup': { form: 'parcel', fieldKey: 'pickupLocation', label: 'Pickup Location' },
  'pcl-dest': { form: 'parcel', fieldKey: 'destinationLocation', label: 'Destination Location' },
  'pcl-rcvr-name': { form: 'parcel', fieldKey: 'receiverName', label: 'Receiver Name' },
  'pcl-rcvr-phone': { form: 'parcel', fieldKey: 'receiverPhone', label: 'Receiver Phone' },
  'pcl-notes': { form: 'parcel', fieldKey: 'handlingNotes', label: 'Handling Notes' },

  'marketplace-search': { form: 'marketplace_search', fieldKey: 'query', label: 'Marketplace Search' },
  'ord-qty': { form: 'marketplace_order', fieldKey: 'quantity', label: 'Order Quantity' },
  'ord-drop': { form: 'marketplace_order', fieldKey: 'dropLocation', label: 'Delivery Village / Address' },
  'ord-notes': { form: 'marketplace_order', fieldKey: 'notes', label: 'Order Notes' },

  'sell-title': { form: 'seller_listing', fieldKey: 'title', label: 'Product Title' },
  'sell-title-te': { form: 'seller_listing', fieldKey: 'titleTelugu', label: 'Product Title (Telugu)' },
  'sell-biz': { form: 'seller_listing', fieldKey: 'businessName', label: 'Shop / Business Name' },
  'sell-category': { form: 'seller_listing', fieldKey: 'category', label: 'Product Category' },
  'sell-price': { form: 'seller_listing', fieldKey: 'price', label: 'Unit Price' },
  'sell-qty': { form: 'seller_listing', fieldKey: 'quantity', label: 'Available Quantity' },
  'sell-unit': { form: 'seller_listing', fieldKey: 'unit', label: 'Unit' },
  'sell-desc': { form: 'seller_listing', fieldKey: 'description', label: 'Product Description' },

  'shop-raw-text': { form: 'shopping', fieldKey: 'rawListText', label: 'Shopping List Text' },
  'shop-title': { form: 'shopping', fieldKey: 'title', label: 'Shopping Request Title' },
  'shop-loc': { form: 'shopping', fieldKey: 'shoppingLocation', label: 'Market Location' },
  'shop-delivery': { form: 'shopping', fieldKey: 'deliveryLocation', label: 'Delivery Location' },
  'shop-budget': { form: 'shopping', fieldKey: 'budgetCeiling', label: 'Budget Ceiling' },
  'shop-inst': { form: 'shopping', fieldKey: 'instructions', label: 'Special Instructions' },

  'drv-origin': { form: 'driver_route', fieldKey: 'origin', label: 'Route Origin' },
  'drv-dest': { form: 'driver_route', fieldKey: 'destination', label: 'Route Destination' },
  'drv-vehicle': { form: 'driver_route', fieldKey: 'vehicleType', label: 'Vehicle Type' },

  'prof-name': { form: 'profile', fieldKey: 'name', label: 'Full Name' },
  'prof-phone': { form: 'profile', fieldKey: 'phone', label: 'Phone Number' },
  'prof-lang': { form: 'profile', fieldKey: 'preferredLanguage', label: 'Preferred Language' },
};

function parseSpokenNumber(token) {
  if (token === undefined || token === null) return null;
  const clean = String(token).trim().toLowerCase();
  if (/^\d+(?:\.\d+)?$/.test(clean)) return Number(clean);
  if (NUMBER_WORDS[clean] !== undefined) return NUMBER_WORDS[clean];
  return null;
}

function normalizeSpokenUnit(token) {
  if (!token) return 'unit';
  const clean = String(token).trim().toLowerCase();
  return SPOKEN_UNIT_MAP[clean] || clean;
}

function normalizeItemLabel(rawName) {
  const clean = String(rawName || '')
    .replace(/^(?:of|the|some|a|an)\s+/i, '')
    .replace(/[.!?।,]+$/, '')
    .trim();
  const mapped = TELUGU_TO_ENGLISH_TERMS[clean] || clean;
  return mapped;
}

function titleCase(str) {
  return String(str || '')
    .trim()
    .split(/\s+/)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ');
}

function translateKnownTerms(raw) {
  let out = String(raw || '').trim();
  for (const [te, en] of Object.entries(TELUGU_TO_ENGLISH_TERMS)) {
    if (out.includes(te)) {
      out = out.replaceAll(te, en);
    }
  }
  // Common Tenglish / Telugu product terms
  out = out.replace(/\bbiyyam\b/gi, 'Rice');
  out = out.replace(/\bkandipappu\b/gi, 'Toor Dal');
  out = out.replace(/\bchakkera\b/gi, 'Sugar');
  out = out.replace(/\bnoone\b/gi, 'Cooking Oil');
  out = out.replace(/\buppu\b/gi, 'Salt');
  out = out.replace(/\bmirchi\b/gi, 'Red Chillies');
  return out.trim();
}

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
  if (errorCode === 'aborted') {
    return '';
  }

  if (language === 'te') {
    if (errorCode === 'not-allowed' || errorCode === 'service-not-allowed') {
      return 'మైక్రోఫోన్ అనుమతి నిరాకరించబడింది. బ్రౌజర్ సెట్టింగ్స్‌లో అనుమతించండి లేదా క్రింద టైప్ చేయండి.';
    }
    if (errorCode === 'no-speech') {
      return 'మాట వినిపించలేదు. మళ్లీ ప్రయత్నించండి లేదా క్రింద టైప్ చేయండి.';
    }
    if (errorCode === 'audio-capture') {
      return 'మైక్రోఫోన్ కనుగొనబడలేదు. దయచేసి క్రింద టైప్ చేయండి.';
    }
    if (errorCode === 'network') {
      return 'నెట్‌వర్క్ లోపం వల్ల వాయిస్ సేవ అందుబాటులో లేదు. దయచేసి క్రింద టైప్ చేయండి.';
    }
    return 'స్పష్టంగా వినిపించలేదు. మళ్లీ ప్రయత్నించండి లేదా క్రింద టైప్ చేయండి.';
  }

  if (errorCode === 'not-allowed' || errorCode === 'service-not-allowed') {
    return 'Microphone permission was denied. Allow mic access in your browser or type what you need below.';
  }
  if (errorCode === 'no-speech') {
    return 'No speech was detected. Please try again or type below.';
  }
  if (errorCode === 'audio-capture') {
    return 'No microphone was found on this device. You can type what you need below.';
  }
  if (errorCode === 'network') {
    return 'Speech recognition hit a network issue. Please try again or type below.';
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

  let hasEmittedFinal = false;

  recognition.onresult = (event) => {
    if (hasEmittedFinal) return;
    const { transcript, isFinal } = extractTranscriptFromEvent(event);
    if (!transcript) return;
    if (isFinal) {
      hasEmittedFinal = true;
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

let lastSpokenMessage = '';
let lastSpokenAt = 0;

export function stopSpeaking() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore speech synthesis cleanup failures
  }
}

export function speakText(text, lang = 'en-IN', { onStart, onEnd } = {}) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text) {
    if (onEnd) onEnd();
    return;
  }
  const normalized = String(text).trim();
  if (!normalized) {
    if (onEnd) onEnd();
    return;
  }
  const now = Date.now();
  if (normalized === lastSpokenMessage && now - lastSpokenAt < 1400) {
    if (onEnd) onEnd();
    return;
  }
  lastSpokenMessage = normalized;
  lastSpokenAt = now;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(normalized);
    utterance.lang = lang;
    utterance.rate = 0.96;
    if (onStart) utterance.onstart = onStart;
    if (onEnd) {
      utterance.onend = onEnd;
      utterance.onerror = onEnd;
    }
    window.speechSynthesis.speak(utterance);
  } catch {
    if (onEnd) onEnd();
  }
}

function normalizePlaceName(raw) {
  const clean = String(raw || '').replace(/[.!?।,]+$/, '').trim();
  return TELUGU_TO_ENGLISH_TERMS[clean] || clean;
}

function normalizeNavigationText(raw) {
  return String(raw || '')
    .trim()
    .replace(/[.!?।,]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\bmarket\s+place\b/gi, 'marketplace')
    .replace(/\bmarkett\b/gi, 'marketplace')
    .replace(/\bmar\s+ket\b/gi, 'marketplace')
    .replace(/\bshoping\b/gi, 'shopping')
    .replace(/\bshopping\s+assistence\b/gi, 'shopping assistance')
    .replace(/\bshopping\s+assistant\b/gi, 'shopping assistance')
    .replace(/\btrans\s+port\b/gi, 'transport')
    .replace(/\btransports\b/gi, 'transport')
    .replace(/\btransportation\b/gi, 'transport')
    .replace(/\bpro\s+file\b/gi, 'profile')
    .replace(/\bprofil\b/gi, 'profile')
    .replace(/\bordres\b/gi, 'orders')
    .replace(/\boders\b/gi, 'orders')
    .replace(/\bcheyi\b/gi, 'cheyyi')
    .replace(/\bchey\b/gi, 'cheyyi')
    .replace(/\bcheyandi\b/gi, 'cheyyandi')
    .replace(/\bvelu\b/gi, 'vellu')
    .replace(/\bvellu\b/gi, 'vellu')
    .replace(/\bkaavali\b/gi, 'kavali')
    .trim();
}

const ROUTE_TARGET_ALIASES = [
  {
    type: 'NAVIGATE_BACK',
    summary: 'Go back to the previous screen',
    summaryTe: 'మునుపటి పేజీకి వెళ్తున్నాను',
    aliases: ['back', 'previous', 'previous page', 'last page', 'వెనక్కి', 'వెనకకు', 'వెనుకకు'],
  },
  {
    type: 'NAVIGATE',
    page: 'home',
    summary: 'Opening Home',
    summaryTe: 'హోమ్ పేజీ తెరుస్తున్నాను',
    aliases: [
      'home',
      'home screen',
      'main',
      'main screen',
      'start',
      'start screen',
      'landing',
      'dashboard',
      'హోమ్',
      'హోం',
      'మొదటి పేజీ',
    ],
  },
  {
    type: 'NAVIGATE',
    page: 'marketplace',
    tab: 'seller',
    summary: 'Opening Marketplace Seller Studio',
    summaryTe: 'అమ్మకందారు స్టూడియో తెరుస్తున్నాను',
    aliases: [
      'seller studio',
      'seller',
      'sellers',
      'seller dashboard',
      'my listings',
      'my products',
      'sell products',
      'sell my products',
      'అమ్మకందారు స్టూడియో',
      'నా ఉత్పత్తులు',
    ],
  },
  {
    type: 'NAVIGATE',
    page: 'marketplace',
    tab: 'buyer',
    summary: 'Opening Marketplace',
    summaryTe: 'మార్కెట్ పేజీ తెరుస్తున్నాను',
    aliases: [
      'marketplace',
      'market',
      'rural marketplace',
      'local marketplace',
      'local market',
      'village market',
      'buyer marketplace',
      'shop',
      'bazaar',
      'మార్కెట్',
      'మార్కెట్ ప్లేస్',
      'గ్రామీణ మార్కెట్',
      'బజార్',
    ],
  },
  {
    type: 'NAVIGATE',
    page: 'shopping',
    summary: 'Opening Shopping Assistance',
    summaryTe: 'షాపింగ్ సహాయం పేజీ తెరుస్తున్నాను',
    aliases: [
      'shopping assistance',
      'shopping',
      'shopping list',
      'shopping helper',
      'shopping desk',
      'personal shopper',
      'buy list',
      'grocery assistance',
      'షాపింగ్ సహాయం',
      'షాపింగ్',
      'షాపింగ్ అసిస్టెన్స్',
      'షాపింగ్ జాబితా',
    ],
  },
  {
    type: 'NAVIGATE',
    page: 'transport',
    summary: 'Opening Transport',
    summaryTe: 'పార్సెల్ రవాణా పేజీ తెరుస్తున్నాను',
    aliases: [
      'transport',
      'independent transport',
      'parcel transport',
      'parcel',
      'parcels',
      'send parcel',
      'parcel delivery',
      'courier',
      'ట్రాన్స్పోర్ట్',
      'ట్రాన్స్‌పోర్ట్',
      'రవాణా',
      'స్వతంత్ర రవాణా',
      'పార్సెల్ రవాణా',
      'పార్సెల్',
    ],
  },
  {
    type: 'NAVIGATE',
    page: 'driver',
    summary: 'Opening Driver Route Board',
    summaryTe: 'డ్రైవర్ రూట్ బోర్డు తెరుస్తున్నాను',
    aliases: [
      'driver',
      'drivers',
      'driver board',
      'driver route',
      'driver routes',
      'driver route board',
      'driver network',
      'driver dashboard',
      'route board',
      'accepted deliveries',
      'డ్రైవర్',
      'డ్రైవర్ బోర్డు',
      'డ్రైవర్ రూట్',
      'రూట్ బోర్డు',
    ],
  },
  {
    type: 'NAVIGATE',
    page: 'activity',
    summary: 'Opening Orders & Requests',
    summaryTe: 'ఆర్డర్లు మరియు అభ్యర్థనలు తెరుస్తున్నాను',
    aliases: [
      'orders',
      'order',
      'my orders',
      'request',
      'requests',
      'request page',
      'requests page',
      'my request',
      'my requests',
      'active requests',
      'my active requests',
      'activity',
      'my activity',
      'orders & requests',
      'orders and requests',
      'requests and orders',
      'order history',
      'tracking',
      'ఆర్డర్లు',
      'ఆర్డర్స్',
      'నా అభ్యర్థనలు',
      'అభ్యర్థనలు',
      'అభ్యర్థన',
    ],
  },
  {
    type: 'NAVIGATE',
    page: 'profile',
    summary: 'Opening Profile',
    summaryTe: 'ప్రొఫైల్ పేజీ తెరుస్తున్నాను',
    aliases: [
      'profile',
      'my profile',
      'user profile',
      'account',
      'my account',
      'addresses',
      'saved addresses',
      'settings',
      'ప్రొఫైల్',
      'నా ప్రొఫైల్',
      'ఖాతా',
    ],
  },
];

function resolveRouteTarget(rawTarget) {
  const cleaned = normalizeNavigationText(rawTarget)
    .toLowerCase()
    .replace(/^(?:the|my|our|a|an)\s+/i, '')
    .replace(/\s+(?:page|screen|tab|section|view|board|పేజీ|స్క్రీన్)$/i, '')
    .trim();

  if (!cleaned) return null;

  for (const route of ROUTE_TARGET_ALIASES) {
    for (const alias of route.aliases) {
      if (cleaned === alias.toLowerCase()) {
        return route;
      }
    }
  }
  return null;
}

const CONVERSATIONAL_NARRATIVE_PATTERNS = [
  /^(?:yesterday|last\s+(?:week|month|year|night)|today\s+i|this\s+morning|earlier|when\s+i|while\s+i|because\s+)/i,
  /^(?:what\s+(?:is|was|are|were)\s+the\s+weather|why\s+did|who\s+is|when\s+was|how\s+(?:is|are|was|were)\s+(?:the\s+weather|your)|tell\s+me\s+(?:about|a\s+story|a\s+joke))/i,
  /\b(?:with\s+my\s+friend|was\s+late|was\s+very|went\s+to\s+the\s+(?:marketplace|market|shop)\s+with|bus\s+was|brother\s+is|uncle\s+is|weather|story|joke)\b/i,
];

function matchDirectNavigation(rawText) {
  const normalized = normalizeNavigationText(rawText);
  if (!normalized) return null;
  const lower = normalized.toLowerCase();

  for (const pattern of CONVERSATIONAL_NARRATIVE_PATTERNS) {
    if (pattern.test(lower)) {
      return null;
    }
  }

  if (
    /^(?:(?:hello|hi|hey|namaste|నమస్తే|please)\s+)?(?:go\s+back|back|previous\s+page|last\s+page)(?:\s+please)?$/i.test(lower) ||
    /^(?:దయచేసి\s+)?(?:వెనక్కి|వెనకకు|వెనుకకు)(?:\s*(?:వెళ్ళు|వెళ్లు|వెళ్ళండి|వెళ్ళాలి|పో))?$/.test(normalized) ||
    /^(?:venakki|venakaku)\s*(?:vellu|vellandi|vellali)?$/i.test(lower)
  ) {
    return ROUTE_TARGET_ALIASES[0];
  }

  if (
    /^(?:(?:hello|hi|hey|namaste|నమస్తే|please|ok|okay)\s+)?(?:(?:i\s+(?:want|need|would\s+like)\s+to|take\s+me|bring\s+me|let's|lets)\s+)?(?:go\s+|return\s+|back\s+|head\s+|take\s+me\s+|bring\s+me\s+)?home(?:\s+(?:page|screen|please|now))?$/i.test(
      lower
    )
  ) {
    return ROUTE_TARGET_ALIASES.find((r) => r.page === 'home');
  }

  const englishNav = normalized.match(
    /^(?:(?:hello|hi|hey|namaste|నమస్తే|greetings|dear|please|ok|okay|gramalink)\s+)?(?:(?:i\s+(?:want|need|would\s+like|'d\s+like)\s+to|can\s+you|could\s+you|let's|lets|let\s+me|please)\s+)?(?:go\s+(?:back\s+)?to|navigate\s+to|switch\s+to|head\s+to|take\s+me\s+to|bring\s+me\s+to|move\s+to|return\s+to|back\s+to|open(?:\s+up)?|show(?:\s+me)?|view|visit|launch|browse|explore|check|track|edit|manage)\s+(.+?)(?:\s+(?:please|now))?$/i
  );
  if (englishNav) {
    const matched = resolveRouteTarget(englishNav[1]);
    if (matched) return matched;
  }

  const tenglishSuffixNav = normalized.match(
    /^(?:(?:hello|hi|hey|namaste|నమస్తే|please|naku|naaku|దయచేసి|నాకు)\s+)?(.+?)(?:\s+(?:ki|ku)|\s*\u200c?(?:కి|కు))?\s*(?:vellu|vellali|vellandi|po|open\s+cheyyi|open\s+cheyyandi|open\s+chesuko|open\s+avvali|chupinchu|chupiyyi|chupinchandi|chudali|chudu|teeyyi|teruvu|teravandi|వెళ్ళు|వెళ్లు|వెళ్ళండి|వెళ్ళాలి|తెరవండి|తెరువు|ఓపెన్\s+చేయి|ఓపెన్\s+చేయండి|ఓపెన్\s+చెయ్యి|చూపించు|చూపించండి|చూడాలి)(?:\s+(?:please|now|అండి))?$/i
  );
  if (tenglishSuffixNav) {
    const matched = resolveRouteTarget(tenglishSuffixNav[1]);
    if (matched) return matched;
  }

  const tenglishPrefixNav = normalized.match(
    /^(?:(?:hello|hi|hey|namaste|నమస్తే|దయచేసి|please)\s+)?(?:open\s+cheyyi|open\s+cheyyandi|open\s+chesuko|vellu|vellandi|chupinchu|chupinchandi|తెరవండి|తెరువు|చూపించు|వెళ్ళు)\s+(.+?)(?:\s+(?:ki|ku|కి|కు))?$/i
  );
  if (tenglishPrefixNav) {
    const matched = resolveRouteTarget(tenglishPrefixNav[1]);
    if (matched) return matched;
  }

  const wordCount = normalized.split(/\s+/).length;
  if (wordCount <= 4) {
    const directTarget = resolveRouteTarget(normalized);
    if (directTarget) return directTarget;
  }

  return null;
}

export function getNavigationFeedbackMessage(intent, language = 'en') {
  if (!intent) return '';
  if (language === 'te') {
    if (intent.summaryTe) return intent.summaryTe;
    if (intent.type === 'NAVIGATE_BACK') return 'మునుపటి పేజీకి వెళ్తున్నాను.';
    return intent.summary || '';
  }
  return intent.summary || '';
}

export function getUnrecognizedFeedbackMessage(language = 'en') {
  if (language === 'te') {
    return 'ఆ కమాండ్ అర్థం కాలేదు. ఉదా: "Open Marketplace", "Transport page ki vellu", "Shopping assistance ki vellali", లేదా "బియ్యం కావాలి" అని ప్రయత్నించండి.';
  }
  return 'Command not understood. Try saying "Go to Transport page", "Open Marketplace", "Shopping assistance ki vellali", or "Orders open cheyyi".';
}

function getMissingParcelFields(draft = {}) {
  const missing = [];
  if (!String(draft.parcelName || '').trim()) missing.push({ key: 'parcelName', label: 'Parcel name' });
  if (!(Number(draft.weightKg) > 0)) missing.push({ key: 'weightKg', label: 'Weight (kg)' });
  if (!String(draft.pickupLocation || '').trim()) missing.push({ key: 'pickupLocation', label: 'Pickup location' });
  if (!String(draft.destinationLocation || '').trim()) missing.push({ key: 'destinationLocation', label: 'Destination location' });
  if (!String(draft.receiverName || '').trim()) missing.push({ key: 'receiverName', label: 'Receiver name' });
  if (String(draft.receiverPhone || '').trim().length < 7) missing.push({ key: 'receiverPhone', label: 'Receiver phone' });
  return missing;
}

function extractParcelSlots(text) {
  const fields = {};
  const clean = String(text || '').trim();

  // Weight: "5 kg", "five kilos", "3.5 kg", "5 కిలోల", "ఐదు కిలోలు"
  const weightMatch = clean.match(
    /(?:\bweight\s+(?:is\s+)?)?(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|fifty|half|ఒక|రెండు|మూడు|నాలుగు|ఐదు|ఆరు|పది)\s*(?:kg|kgs|kilo|kilos|kilogram|kilograms|కిలోల|కిలోలు|కిలో|కేజీల|కేజీలు|కేజీ)(?:\b|(?=\s|$))/i
  );
  if (weightMatch) {
    const n = parseSpokenNumber(weightMatch[1]);
    if (n && n > 0) fields.weightKg = String(n);
  }

  // Size: SMALL | MEDIUM | LARGE | BULK
  if (/\b(?:small|envelope|tiny|chinna)\b/i.test(clean)) fields.size = 'SMALL';
  else if (/\b(?:medium|carton|standard)\b/i.test(clean)) fields.size = 'MEDIUM';
  else if (/\b(?:large|big|crate|sack|pedda)\b/i.test(clean)) fields.size = 'LARGE';
  else if (/\b(?:bulk|heavy|equipment|multi-sack)\b/i.test(clean)) fields.size = 'BULK';

  // Phone number
  const phoneMatch = clean.match(/(?:phone|mobile|number|call)?\s*([6-9]\d{9}|\d{3}[-\s]?\d{3}[-\s]?\d{4}|\d{7,12})\b/i);
  if (phoneMatch) {
    const digits = phoneMatch[1].replace(/[^\d]/g, '');
    if (digits.length >= 7 && digits.length <= 15) {
      fields.receiverPhone = digits;
    }
  }

  // Pickup & Destination: "from X to Y" or "pickup X" / "destination Y"
  const fromToMatch = clean.match(/\bfrom\s+([A-Za-z\u0C00-\u0C7F\s]{2,30}?)\s+to\s+([A-Za-z\u0C00-\u0C7F\s]{2,30}?)(?=\s+(?:for|receiver|phone|weight|size|note|$)|[.,!?]|$)/i);
  if (fromToMatch) {
    fields.pickupLocation = titleCase(translateKnownTerms(fromToMatch[1]));
    fields.destinationLocation = titleCase(translateKnownTerms(fromToMatch[2]));
  } else {
    const pickupOnly = clean.match(/\b(?:pickup(?:\s+location)?|from)\s+(?:is\s+)?([A-Za-z\u0C00-\u0C7F]{2,30}(?:\s+[A-Za-z\u0C00-\u0C7F]{2,20})?)/i);
    if (pickupOnly && !/^(?:my|the|a|an)$/i.test(pickupOnly[1].trim())) {
      fields.pickupLocation = titleCase(translateKnownTerms(pickupOnly[1]));
    }
    const destOnly = clean.match(/\b(?:destination(?:\s+location)?|deliver(?:y)?\s+to)\s+(?:is\s+)?([A-Za-z\u0C00-\u0C7F]{2,30}(?:\s+[A-Za-z\u0C00-\u0C7F]{2,20})?)/i);
    if (destOnly) {
      fields.destinationLocation = titleCase(translateKnownTerms(destOnly[1]));
    }
  }

  // Telugu destination suffix: e.g. "తెనాలికి"
  if (!fields.destinationLocation) {
    const tePlaceMatch = clean.match(/([\u0C00-\u0C7F]{2,24}?)(?:కి|కు)(?=\s|$)/);
    if (tePlaceMatch) {
      const mappedPlace = TELUGU_TO_ENGLISH_TERMS[tePlaceMatch[1]] || tePlaceMatch[1];
      if (mappedPlace) fields.destinationLocation = titleCase(mappedPlace);
    }
  }

  // Receiver & destination phrasing: "to my friend Ramesh in Tenali" / "to Ramesh in Tenali" / "for Lakshmi"
  const friendInPlace =
    clean.match(
      /\b(?:to|for)\s+(?:my\s+friend|friend)\s+([A-Za-z]{2,24}(?:\s+[A-Za-z]{2,20})?)\s+(?:in|at)\s+([A-Za-z\u0C00-\u0C7F]{2,28})/i
    ) ||
    clean.match(
      /\b(?:to|for)\s+(?!(?:send|ship|dispatch|courier|transport|deliver|buy|order|open|go|my|the|a|an)\b)([A-Za-z]{2,24}(?:\s+[A-Za-z]{2,20})?)\s+(?:in|at)\s+([A-Za-z\u0C00-\u0C7F]{2,28})/i
    );
  if (friendInPlace) {
    const rName = titleCase(friendInPlace[1].trim());
    if (!/^(?:Transport|Parcel|Home|Marketplace|Send|Ship|Dispatch|Deliver)$/i.test(rName)) {
      fields.receiverName = rName;
    }
    if (!fields.destinationLocation) {
      fields.destinationLocation = titleCase(translateKnownTerms(friendInPlace[2]));
    }
  } else {
    const receiverMatch = clean.match(
      /\b(?:receiver(?:\s+name)?\s+(?:is\s+)?|for\s+(?:my\s+friend\s+)?)([A-Za-z]{2,24}(?:\s+[A-Za-z]{2,20})?)(?=\s+(?:in|at|phone|number|$)|[.,!?]|$)/i
    );
    if (receiverMatch) {
      const candidate = titleCase(receiverMatch[1]);
      if (!/^(?:Transport|Parcel|Delivery|Pickup|Small|Medium|Large|Send|Ship|Dispatch)$/i.test(candidate)) {
        fields.receiverName = candidate;
      }
    }
  }

  // Parcel name from natural "send X to ..."
  const sendItemMatch = clean.match(
    /(?:send|ship|dispatch|courier|transport)\s+(?:a\s+|an\s+|some\s+|(?:\d+(?:\.\d+)?|one|two|three|four|five|ten)\s*(?:kg|kgs|kilos|kilo|bags|bag|box|boxes|packets|packet)?\s*(?:of\s+)?)?([A-Za-z\u0C00-\u0C7F\s]{2,40}?)(?=\s+(?:to|for|in|from|with|at|weight|size|phone|$)|[.,!?]|$)/i
  );
  if (sendItemMatch) {
    const rawItem = sendItemMatch[1]
      .replace(/\s+\d+(?:\.\d+)?\s*(?:kg|kgs|kilo|kilos|g|grams|box|boxes|bag|bags)\b.*$/i, '')
      .trim();
    if (
      rawItem &&
      !/^(?:a\s+parcel|parcel|a\s+package|package|something|goods|item|it)$/i.test(rawItem)
    ) {
      fields.parcelName = titleCase(translateKnownTerms(rawItem));
    }
  }
  if (!fields.parcelName) {
    for (const [teWord, enWord] of Object.entries(TELUGU_TO_ENGLISH_TERMS)) {
      if (clean.includes(teWord) && !['Tenali', 'Guntur', 'Mangalagiri', 'Kurnool', 'Nandyal', 'Vijayawada', 'Warangal', 'Khammam'].includes(enWord)) {
        fields.parcelName = enWord;
        break;
      }
    }
  }

  const explicitNameMatch = clean.match(/\b(?:parcel\s+name|item\s+name)\s+(?:is\s+|to\s+)?(.+?)(?:[.,!?]|$)/i);
  if (explicitNameMatch) {
    fields.parcelName = titleCase(translateKnownTerms(explicitNameMatch[1]));
  }

  const notesMatch = clean.match(/\b(?:handling\s+notes?|notes?)\s*(?:is|are|:)?\s*(.+)$/i);
  if (notesMatch) {
    fields.handlingNotes = notesMatch[1].trim();
  } else if (/\b(?:fragile|handle\s+with\s+care|keep\s+dry|keep\s+upright)\b/i.test(clean)) {
    const found = clean.match(/\b(?:fragile|handle\s+with\s+care|keep\s+dry|keep\s+upright)[^.!]*/i);
    if (found) fields.handlingNotes = titleCase(found[0]);
  }

  const descMatch = clean.match(/\b(?:contents?|description)\s*(?:is|are|:)?\s*(.+)$/i);
  if (descMatch) {
    fields.description = descMatch[1].trim();
  }

  return fields;
}

function matchProductInCatalog(query, products = []) {
  const q = translateKnownTerms(query).toLowerCase().trim();
  if (!q || !Array.isArray(products) || products.length === 0) return null;
  return (
    products.find((p) => p.title.toLowerCase() === q) ||
    products.find((p) => p.title.toLowerCase().includes(q)) ||
    products.find((p) => q.split(/\s+/).every((tok) => p.title.toLowerCase().includes(tok)))
  );
}

const NON_PRODUCT_TERMS = new Set([
  'something',
  'anything',
  'everything',
  'nothing',
  'things',
  'stuff',
  'goods',
  'items',
  'item',
  'product',
  'products',
  'parcel',
  'parcels',
  'package',
  'order',
  'orders',
  'request',
  'requests',
  'route',
  'routes',
  'driver',
  'drivers',
  'marketplace',
  'market',
  'shopping',
  'transport',
  'profile',
  'home',
  'sellers',
  'seller',
  'shops',
  'shop',
  'vendors',
  'vendor',
  'near',
  'nearby',
  'me',
]);

function cleanExtractedProductTerm(raw) {
  if (!raw) return '';
  let s = translateKnownTerms(String(raw));
  s = s
    .replace(
      /(?:దగ్గరలో|దగ్గర|సమీపంలో|ఉన్న|అమ్మేవారు|అమ్మే|అమ్మకందారులు|అమ్మకందారులను|వ్యాపారులు|చూపించు|చూపించండి|ఎక్కడ|దొరుకుతాయి|దొరుకుతుంది|దొరుకుతుందా|దొరుకుతాయా|నాకు|కావాలి|కొనాలి|వెతుకు|ఎవరు)/g,
      ' '
    )
    .replace(/[.!?।,]+/g, ' ');
  s = s
    .replace(
      /\b(?:nearby|near\s+me|near\s+by|around\s+me|around\s+here|closest|nearest|local|in\s+my\s+(?:area|village|town)|from\s+nearby|sellers?|vendors?|shops?|stores?|available|please|now|for\s+me|to\s+buy|who\s+sell|selling)\b/gi,
      ' '
    )
    .replace(
      /\b(?:daggatalo|daggaralo|daggara|unna|unnaya|unnaru|chupinchu|chupinchandi|chupiyyi|ammey|ammevaru|kavali|kaavali|konali|naku|naaku|evaru)\b/gi,
      ' '
    )
    .replace(/^(?:a|an|some|the|any|for|of|fresh|good)\s+/i, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!s || s.length < 2) return '';
  const words = s.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.every((w) => NON_PRODUCT_TERMS.has(w))) return '';
  return /^[a-z0-9\s-]+$/i.test(s) ? titleCase(s) : s;
}

export function extractMarketplaceSearchQuery(rawText, { allowBareProduct = false } = {}) {
  const full = String(rawText || '').trim();
  if (!full) return '';

  // Reject shopping-assistance delegation / parcel / sell-listing phrases
  if (
    /\b(?:someone\s+to\s+(?:shop|buy)|help\s+me\s+shop|upload\s+(?:my\s+)?(?:shopping\s+)?list|send\s+(?:a\s+)?parcel|ship\s+|dispatch\s+|courier\s+)\b/i.test(
      full
    )
  ) {
    return '';
  }

  const withoutGreeting = full
    .replace(/^(?:hello|hi|hey|namaste|నమస్తే|ok|okay|please)[,!.\s]+/i, '')
    .trim();

  // Strip explicit "Open Marketplace and ..." preamble
  const withoutMktPreamble = withoutGreeting
    .replace(
      /^(?:(?:open|go\s+to|navigate\s+to|visit|show\s+me|browse)\s+(?:the\s+)?(?:rural\s+|local\s+)?market\s*place(?:\s+and)?\s+)/i,
      ''
    )
    .trim();

  const clauses = withoutMktPreamble
    .split(/[.!?।]+|\s+(?:and\s+)(?=(?:find|search|show|get|buy|check)\b)/i)
    .map((c) => c.trim())
    .filter(Boolean);

  for (const clause of clauses) {
    // 1. English product want/need/buy/find/search clauses
    const enMatch = clause.match(
      /^(?:i\s+(?:want|need|would\s+like|'d\s+like)\s+(?:to\s+(?:buy|get|find|purchase|order|search(?:\s+for)?)\s+)?|(?:can|could|would)\s+you\s+(?:please\s+)?(?:help\s+me\s+)?(?:find|search(?:\s+for)?|show(?:\s+me)?|get|buy)\s+|where\s+(?:can|do)\s+i\s+(?:buy|get|find)\s+|(?:i\s+am|i'm|im)\s+looking\s+for\s+|looking\s+for\s+|search(?:\s+for)?\s+|find\s+|buy\s+|get\s+(?:me\s+)?|show(?:\s+me)?\s+|need\s+|want\s+)(.+)$/i
    );
    if (enMatch) {
      const candidateRaw = enMatch[1].trim();
      // Guard: "I want to go/send/open..." is not a product query
      if (!/^to\s+(?!buy\b|get\b|find\b|purchase\b|search\b)/i.test(candidateRaw)) {
        const cleaned = cleanExtractedProductTerm(candidateRaw);
        if (cleaned) return cleaned;
      }
    }

    // 2. "sellers selling/for X"
    const sellerForMatch = clause.match(
      /^(?:nearby\s+)?(?:sellers?|shops?|vendors?|stores?)\s+(?:for|of|selling|with|having)\s+(.+)$/i
    );
    if (sellerForMatch) {
      const cleaned = cleanExtractedProductTerm(sellerForMatch[1]);
      if (cleaned) return cleaned;
    }

    // 3. Telugu & Tenglish need/search clauses
    const teMatch = clause.match(
      /^(?:నాకు\s+|naku\s+|naaku\s+)?(.+?)\s+(?:కావాలి|దొరుకుతుందా|దొరుకుతాయా|ఎక్కడ\s+దొరుకుతాయి|ఎక్కడ\s+దొరుకుతుంది|కొనాలి|kavali|kaavali|konali|dorukutunda|dorukutaya)(?:\s+.*)?$/i
    );
    if (teMatch) {
      const cleaned = cleanExtractedProductTerm(teMatch[1]);
      if (cleaned) return cleaned;
    }

    const teNearbyMatch = clause.match(/^(.+?)\s+(?:daggatalo|daggaralo|దగ్గరలో)\s+.*$/i);
    if (teNearbyMatch) {
      const cleaned = cleanExtractedProductTerm(teNearbyMatch[1]);
      if (cleaned) return cleaned;
    }
  }

  if (allowBareProduct) {
    const cleanSingle = withoutMktPreamble.replace(/[.!?।,]+$/, '').trim();
    for (const [teWord, enWord] of Object.entries(TELUGU_TO_ENGLISH_TERMS)) {
      if (
        cleanSingle === teWord ||
        (cleanSingle.includes(teWord) && cleanSingle.split(/\s+/).length <= 4)
      ) {
        return enWord;
      }
    }
    if (KNOWN_ENGLISH_PRODUCTS.has(cleanSingle.toLowerCase())) {
      return titleCase(cleanSingle);
    }
  }

  return '';
}

function isFocusedFieldActiveOnCurrentScreen(focusedField, activePage = 'home', activeTab = '', openModal = '') {
  if (!focusedField?.form) return false;
  switch (focusedField.form) {
    case 'parcel':
      return activePage === 'transport';
    case 'marketplace_search':
      return activePage === 'marketplace' && activeTab !== 'seller';
    case 'marketplace_order':
      return openModal === 'purchase';
    case 'seller_listing':
      return activePage === 'marketplace' && activeTab === 'seller';
    case 'shopping':
      return activePage === 'shopping';
    case 'driver_route':
      return activePage === 'driver';
    case 'profile':
      return activePage === 'profile';
    default:
      return true;
  }
}

function isPlausibleFocusedFieldValue(rawText, focusedField, uiContext = {}) {
  const clean = String(rawText || '').trim();
  if (!clean || !focusedField?.form || !focusedField?.fieldKey) return false;

  if (
    !isFocusedFieldActiveOnCurrentScreen(
      focusedField,
      uiContext.activePage || 'home',
      uiContext.activeTab || '',
      uiContext.openModal || ''
    )
  ) {
    return false;
  }

  const { form, fieldKey } = focusedField;
  if (form === 'marketplace_search') return true;

  // Multi-sentence utterances are never passive single-field dictation
  if (/[.!?।]\s+\S/.test(clean)) return false;

  // Reject utterances expressing application-level actions or questions
  if (
    /\b(?:want|need|buy|find|search|sellers?|nearby|near\s+me|around\s+me|open|go\s+to|navigate|show\s+me|send|ship|dispatch|parcel|order|orders|requests?|shopping|marketplace|transport|driver|profile|home|help|please|check|status|how|what|why|where|who|kavali|kaavali|chupinchu|vellu|vellali)\b/i.test(
      clean
    ) ||
    /(?:కావాలి|చూపించు|వెళ్ళు|వెళ్లండి|తెరవండి|పంపాలి|కొనాలి|అభ్యర్థనలు|ఆర్డర్లు)/.test(clean)
  ) {
    return false;
  }

  const shortFields = new Set([
    'origin',
    'destination',
    'pickupLocation',
    'destinationLocation',
    'dropLocation',
    'shoppingLocation',
    'deliveryLocation',
    'parcelName',
    'receiverName',
    'title',
    'titleTelugu',
    'businessName',
    'name',
    'unit',
  ]);
  if (shortFields.has(fieldKey) && clean.split(/\s+/).length > 5) {
    return false;
  }

  return true;
}

const EXPLICIT_FIELD_ALIASES = [
  { names: ['route origin', 'driver origin', 'origin'], form: 'driver_route', fieldKey: 'origin', label: 'Route Origin', page: 'driver' },
  { names: ['route destination', 'driver destination', 'destination'], form: 'driver_route', fieldKey: 'destination', label: 'Route Destination', page: 'driver' },
  { names: ['pickup location', 'pickup'], form: 'parcel', fieldKey: 'pickupLocation', label: 'Pickup Location', page: 'transport' },
  { names: ['destination location', 'delivery destination'], form: 'parcel', fieldKey: 'destinationLocation', label: 'Destination Location', page: 'transport' },
  { names: ['receiver name'], form: 'parcel', fieldKey: 'receiverName', label: 'Receiver Name', page: 'transport' },
  { names: ['receiver phone'], form: 'parcel', fieldKey: 'receiverPhone', label: 'Receiver Phone', page: 'transport' },
  { names: ['parcel name'], form: 'parcel', fieldKey: 'parcelName', label: 'Parcel Name', page: 'transport' },
  { names: ['market location', 'shopping location'], form: 'shopping', fieldKey: 'shoppingLocation', label: 'Market Location', page: 'shopping' },
  { names: ['delivery location'], form: 'shopping', fieldKey: 'deliveryLocation', label: 'Delivery Location', page: 'shopping' },
];

function matchExplicitFieldCommand(rawText, activePage = 'home') {
  const clean = String(rawText || '').trim().replace(/[.!?।]+$/, '').trim();
  if (!clean) return null;

  let fieldPhrase = '';
  let rawValue = '';

  const p1 = clean.match(
    /^(?:please\s+)?(?:put|set|make|enter|fill|type|update|change|assign)\s+(.+?)\s+(?:as|in|into|for)\s+(?:the\s+|my\s+)?([a-z\s]+)$/i
  );
  if (p1) {
    rawValue = p1[1].trim();
    fieldPhrase = p1[2].trim().toLowerCase();
  } else {
    const p2 = clean.match(
      /^(?:please\s+)?(?:put|set|make|enter|fill|type|update|change)\s+(?:the\s+|my\s+)?([a-z\s]+?)\s+(?:to|as|is|=)\s+(.+)$/i
    );
    if (p2) {
      fieldPhrase = p2[1].trim().toLowerCase();
      rawValue = p2[2].trim();
    }
  }

  if (!fieldPhrase || !rawValue) return null;

  for (const spec of EXPLICIT_FIELD_ALIASES) {
    if (spec.names.includes(fieldPhrase)) {
      let targetSpec = spec;
      if (fieldPhrase === 'destination' && activePage === 'transport') {
        targetSpec = {
          form: 'parcel',
          fieldKey: 'destinationLocation',
          label: 'Destination Location',
          page: 'transport',
        };
      }
      const value = titleCase(translateKnownTerms(rawValue));
      const actions = [];
      if (targetSpec.page && activePage !== targetSpec.page) {
        actions.push({ type: 'NAVIGATE', page: targetSpec.page });
      }
      actions.push({
        type: 'SET_FIELDS',
        targetForm: targetSpec.form,
        fields: { [targetSpec.fieldKey]: value },
      });
      return {
        actions,
        reply: `Updated ${targetSpec.label} to "${value}".`,
        replyTe: `${targetSpec.label} విలువ "${value}" గా మార్చబడింది.`,
        needsClarification: false,
        confidence: 0.94,
        workflow: targetSpec.form,
        source: 'local',
      };
    }
  }

  return null;
}

function mapFocusedFieldValue(rawText, focusedField) {
  const clean = String(rawText || '').trim();
  if (!clean || !focusedField?.form || !focusedField?.fieldKey) return null;
  const { form, fieldKey, label } = focusedField;

  if (form === 'marketplace_search') {
    const query = cleanExtractedProductTerm(
      clean.replace(/^(?:search(?:\s+for)?|find|show\s+me)\s+/i, '')
    ) || translateKnownTerms(clean.replace(/^(?:search(?:\s+for)?|find|show\s+me)\s+/i, ''));
    return {
      actions: [
        { type: 'NAVIGATE', page: 'marketplace', tab: 'buyer' },
        { type: 'SEARCH_PRODUCTS', query },
      ],
      reply: `Searching marketplace for "${query}".`,
      replyTe: `మార్కెట్‌లో "${query}" కోసం వెతుకుతున్నాను.`,
      confidence: 0.92,
      workflow: 'marketplace_search',
    };
  }

  let value = translateKnownTerms(clean);
  if (fieldKey === 'weightKg' || fieldKey === 'quantity' || fieldKey === 'price' || fieldKey === 'budgetCeiling') {
    const numMatch = clean.match(/(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|half|ఒక|రెండు|మూడు|నాలుగు|ఐదు|ఆరు|పది)/i);
    const num = numMatch ? parseSpokenNumber(numMatch[1]) : null;
    if (num === null) return null;
    value = String(num);
  } else if (fieldKey === 'size') {
    const upper = clean.toUpperCase();
    if (upper.includes('SMALL')) value = 'SMALL';
    else if (upper.includes('LARGE') || upper.includes('BIG')) value = 'LARGE';
    else if (upper.includes('BULK')) value = 'BULK';
    else value = 'MEDIUM';
  } else if (fieldKey === 'receiverPhone' || fieldKey === 'phone') {
    const digits = clean.replace(/[^\d]/g, '');
    if (digits.length < 7) return null;
    value = digits;
  } else if (fieldKey === 'preferredLanguage') {
    value = /telugu|తెలుగు/i.test(clean) ? 'te' : 'en';
  }

  return {
    actions: [{ type: 'SET_FIELDS', targetForm: form, fields: { [fieldKey]: value } }],
    reply: `Updated ${label || fieldKey} to "${value}".`,
    replyTe: `${label || fieldKey} విలువ "${value}" గా నవీకరించబడింది.`,
    confidence: 0.92,
    workflow: form,
  };
}

/**
 * Rich local natural-language interpreter returning a structured multi-action plan.
 */
export function interpretVoiceLocally(rawText, uiContext = {}) {
  const text = String(rawText || '').trim();
  const normalized = normalizeNavigationText(text);
  const lower = normalized.toLowerCase();
  const activePage = uiContext.activePage || 'home';
  const activeTab = uiContext.activeTab || '';
  const openModal = uiContext.openModal || '';
  const lastFocusedField = uiContext.lastFocusedField || null;

  if (!text) {
    return {
      actions: [{ type: 'CLARIFY', question: 'Please speak or type what you would like to do.' }],
      reply: 'I did not catch anything yet. Tell me what you want to do in GramaLink.',
      replyTe: 'మీరు ఏం చేయాలనుకుంటున్నారో చెప్పండి లేదా టైప్ చేయండి.',
      needsClarification: true,
      confidence: 1,
      source: 'local',
    };
  }

  // 1. Conversational greetings / help
  if (/^(?:hello|hi|hey|namaste|నమస్తే|help|what\s+can\s+you\s+do|సహాయం)(?:\s+gramalink)?$/i.test(lower)) {
    return {
      actions: [],
      reply:
        'Hi! Tell me naturally what you need — finding goods, sending a parcel, managing a shopping list, or checking your orders.',
      replyTe:
        'నమస్తే! మీకు ఏమి కావాలో సహజంగా చెప్పండి — వస్తువులు వెతకడం, పార్సెల్ పంపడం, షాపింగ్ జాబితా, లేదా మీ ఆర్డర్లు చూడటం.',
      needsClarification: false,
      confidence: 0.95,
      source: 'local',
    };
  }

  // 1b. Close active modal/popup
  if (/^(?:please\s+)?close\s+(?:the\s+)?(?:modal|popup|dialog|window)$/i.test(lower) || (openModal && /^(?:close|cancel|dismiss)$/i.test(lower))) {
    return {
      actions: [{ type: 'CLOSE_MODAL' }],
      reply: 'Closed the open dialog.',
      replyTe: 'తెరిచిన డైలాగ్‌ను మూసివేశాను.',
      needsClarification: false,
      confidence: 0.95,
      source: 'local',
    };
  }

  // 2. Language switching
  if (/(?:switch|change|set)(?:\s+language)?\s+to\s+telugu/i.test(lower) || /తెలుగు\s*(?:లోకి|లో)\s*మార్చు/.test(text)) {
    return {
      actions: [{ type: 'SWITCH_LANGUAGE', language: 'te' }],
      reply: 'Switched language to Telugu.',
      replyTe: 'భాషను తెలుగులోకి మార్చాను.',
      needsClarification: false,
      confidence: 0.96,
      source: 'local',
    };
  }
  if (/(?:switch|change|set)(?:\s+language)?\s+to\s+english/i.test(lower) || /ఇంగ్లీష్\s*(?:లోకి|లో)\s*మార్చు/.test(text)) {
    return {
      actions: [{ type: 'SWITCH_LANGUAGE', language: 'en' }],
      reply: 'Switched language to English.',
      replyTe: 'భాషను ఇంగ్లీషులోకి మార్చాను.',
      needsClarification: false,
      confidence: 0.96,
      source: 'local',
    };
  }

  // 3. Explicit Submission / Cancellation (Safety Gated!)
  if (
    /^(?:please\s+)?(?:submit|send|place|publish|confirm)\s+(?:the\s+|my\s+|this\s+)?(?:parcel|order|purchase\s+request|shopping\s+(?:list|request)|listing|product|request)?(?:\s+now)?$/i.test(lower) ||
    /^(?:confirm\s+and\s+submit|submit\s+it|send\s+it)$/i.test(lower)
  ) {
    if (activePage === 'transport' || lower.includes('parcel')) {
      const missing = getMissingParcelFields(uiContext?.drafts?.parcel || {});
      if (missing.length > 0) {
        return {
          actions: [{ type: 'NAVIGATE', page: 'transport' }, { type: 'CLARIFY', question: `Missing: ${missing.map((m) => m.label).join(', ')}` }],
          reply: `Before I can submit your parcel request, please provide: ${missing.map((m) => m.label).join(', ')}.`,
          replyTe: `పార్సెల్ పంపడానికి ముందు ఈ వివరాలు అవసరం: ${missing.map((m) => m.label).join(', ')}.`,
          needsClarification: true,
          confidence: 0.95,
          workflow: 'parcel',
          source: 'local',
        };
      }
      const d = uiContext.drafts.parcel;
      return {
        actions: [
          {
            type: 'REQUEST_CONFIRMATION',
            operation: 'submit_parcel',
            summary: `Submit parcel "${d.parcelName}" (${d.weightKg} kg, ${d.size}) from ${d.pickupLocation} to ${d.destinationLocation} for ${d.receiverName}?`,
          },
        ],
        reply: `Everything is filled for "${d.parcelName}". Please confirm to submit the parcel request.`,
        replyTe: `"${d.parcelName}" పార్సెల్ వివరాలు పూర్తయ్యాయి. దయచేసి నిర్ధారించండి.`,
        needsClarification: false,
        confidence: 0.96,
        workflow: 'parcel',
        source: 'local',
      };
    }

    if (openModal === 'purchase' || lower.includes('purchase') || lower.includes('order')) {
      const d = uiContext?.drafts?.marketplace_order || {};
      if (!(Number(d.quantity) > 0) || !String(d.dropLocation || '').trim()) {
        return {
          actions: [{ type: 'CLARIFY', question: 'Please provide quantity and delivery village first.' }],
          reply: 'Please tell me the quantity and delivery village before placing the order.',
          replyTe: 'ఆర్డర్ పంపే ముందు పరిమాణం మరియు డెలివరీ గ్రామం చెప్పండి.',
          needsClarification: true,
          confidence: 0.94,
          source: 'local',
        };
      }
      return {
        actions: [
          {
            type: 'REQUEST_CONFIRMATION',
            operation: 'submit_marketplace_order',
            summary: `Send purchase request for ${d.quantity} unit(s) to ${d.dropLocation}?`,
          },
        ],
        reply: 'Please confirm to send this marketplace purchase request.',
        replyTe: 'కొనుగోలు అభ్యర్థనను పంపడానికి నిర్ధారించండి.',
        needsClarification: false,
        confidence: 0.95,
        source: 'local',
      };
    }

    if (activePage === 'shopping' || lower.includes('shopping')) {
      const items = uiContext?.drafts?.shoppingItems || [];
      const sd = uiContext?.drafts?.shopping || {};
      if (items.length === 0 || !String(sd.shoppingLocation || '').trim() || !String(sd.deliveryLocation || '').trim()) {
        return {
          actions: [{ type: 'CLARIFY', question: 'Add at least one item and delivery location.' }],
          reply: 'Please make sure your shopping list has at least one item and both market and delivery locations.',
          replyTe: 'కనీసం ఒక వస్తువు మరియు మార్కెట్, డెలివరీ స్థానాలు ఉండేలా చూడండి.',
          needsClarification: true,
          confidence: 0.94,
          source: 'local',
        };
      }
      return {
        actions: [
          {
            type: 'REQUEST_CONFIRMATION',
            operation: 'submit_shopping',
            summary: `Submit shopping request "${sd.title || 'Shopping Errand'}" with ${items.length} item(s) to ${sd.deliveryLocation}?`,
          },
        ],
        reply: `Your shopping list has ${items.length} items ready. Please confirm to submit.`,
        replyTe: `మీ షాపింగ్ జాబితాలో ${items.length} వస్తువులు ఉన్నాయి. సమర్పించడానికి నిర్ధారించండి.`,
        needsClarification: false,
        confidence: 0.95,
        source: 'local',
      };
    }

    if ((activePage === 'marketplace' && activeTab === 'seller') || lower.includes('listing')) {
      const sl = uiContext?.drafts?.seller_listing || {};
      if (!String(sl.title || '').trim() || !(Number(sl.price) > 0) || !(Number(sl.quantity) > 0)) {
        return {
          actions: [{ type: 'CLARIFY', question: 'Product title, price, and quantity are required.' }],
          reply: 'Before publishing your listing, I need the product title, a positive price, and stock quantity.',
          replyTe: 'ఉత్పత్తిని ప్రచురించడానికి పేరు, ధర మరియు పరిమాణం అవసరం.',
          needsClarification: true,
          confidence: 0.94,
          source: 'local',
        };
      }
      return {
        actions: [
          {
            type: 'REQUEST_CONFIRMATION',
            operation: 'publish_product',
            summary: `Publish "${sl.title}" at ₹${sl.price} (${sl.quantity} available) on Marketplace?`,
          },
        ],
        reply: `Ready to publish "${sl.title}". Please confirm.`,
        replyTe: `"${sl.title}" ప్రచురించడానికి సిద్ధంగా ఉంది. నిర్ధారించండి.`,
        needsClarification: false,
        confidence: 0.95,
        source: 'local',
      };
    }
  }

  if (/^(?:cancel\s+(?:my\s+)?(?:last\s+|pending\s+)?parcel)$/i.test(lower)) {
    return {
      actions: [
        {
          type: 'REQUEST_CONFIRMATION',
          operation: 'cancel_parcel',
          summary: 'Cancel your latest pending parcel dispatch request?',
        },
      ],
      reply: 'Are you sure you want to cancel your latest pending parcel?',
      replyTe: 'మీ తాజా పెండింగ్ పార్సెల్‌ను రద్దు చేయాలా?',
      needsClarification: false,
      confidence: 0.93,
      source: 'local',
    };
  }

  // 4. Reject narrative/past-tense stories before command matching
  for (const pattern of CONVERSATIONAL_NARRATIVE_PATTERNS) {
    if (pattern.test(lower)) {
      return {
        actions: [{ type: 'CLARIFY', question: 'How can I help you in GramaLink?' }],
        reply: 'I heard a story or general question — let me know if you want to open a page, search goods, or send a parcel.',
        replyTe: 'మీకు ఏదైనా పేజీ తెరవడం, వస్తువులు వెతకడం లేదా పార్సెల్ పంపడం కావాలంటే చెప్పండి.',
        needsClarification: true,
        confidence: 0.85,
        source: 'local',
      };
    }
  }

  // 5. Shopping-list voice commands (Read, Remove, Update, Add)
  if (
    lower.includes('read my shopping list') ||
    lower.includes('read shopping list') ||
    lower.includes('read my list') ||
    text.includes('జాబితా చదువు')
  ) {
    return {
      actions: [{ type: 'READ_SUMMARY', scope: 'shopping_list' }],
      reply: 'Reading your current shopping list.',
      replyTe: 'మీ షాపింగ్ జాబితాను చదువుతున్నాను.',
      needsClarification: false,
      confidence: 0.95,
      source: 'local',
    };
  }

  if (/remove\s+(?:the\s+)?last\s+item/i.test(lower) || text.includes('చివరి వస్తువు తొలగించు')) {
    return {
      actions: [{ type: 'NAVIGATE', page: 'shopping', tab: 'customer' }, { type: 'REMOVE_SHOPPING_ITEM', target: 'last' }],
      reply: 'Removed the last item from your shopping list.',
      replyTe: 'షాపింగ్ జాబితాలోని చివరి వస్తువును తొలగించాను.',
      needsClarification: false,
      confidence: 0.95,
      source: 'local',
    };
  }

  const removeNamedMatch = text.match(/^(?:remove|delete)\s+(.+?)(?:\s+from\s+(?:the\s+)?(?:shopping\s+)?list)?$/i);
  if (removeNamedMatch && (activePage === 'shopping' || lower.includes('item') || lower.includes('list'))) {
    const itemName = normalizeItemLabel(removeNamedMatch[1]);
    return {
      actions: [
        { type: 'NAVIGATE', page: 'shopping', tab: 'customer' },
        { type: 'REMOVE_SHOPPING_ITEM', target: 'name', name: itemName },
      ],
      reply: `Removed "${itemName}" from your shopping list.`,
      replyTe: `"${itemName}" జాబితా నుండి తొలగించబడింది.`,
      needsClarification: false,
      confidence: 0.92,
      source: 'local',
    };
  }

  const changeQtyMatch = text.match(/^(?:change|update|set)\s+(.+?)\s+quantity\s+to\s+([^\s]+)(?:\s+([^\s.,!?]+))?/i);
  if (changeQtyMatch) {
    const itemName = normalizeItemLabel(changeQtyMatch[1]);
    const qty = parseSpokenNumber(changeQtyMatch[2]) ?? 1;
    const unit = changeQtyMatch[3] ? normalizeSpokenUnit(changeQtyMatch[3]) : undefined;
    return {
      actions: [
        { type: 'NAVIGATE', page: 'shopping', tab: 'customer' },
        { type: 'UPDATE_SHOPPING_ITEM', name: itemName, quantity: qty, ...(unit ? { unit } : {}) },
      ],
      reply: `Updated ${itemName} quantity to ${qty}${unit ? ` ${unit}` : ''}.`,
      replyTe: `${itemName} పరిమాణం ${qty} గా మార్చబడింది.`,
      needsClarification: false,
      confidence: 0.93,
      source: 'local',
    };
  }

  const mixedShoppingMatch = text.match(
    /^(?:naku|naaku)\s+(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|half)\s+(kg|kgs|kilo|kilos|g|grams|l|litre|litres|liter|liters|pack|packs|packet|packets|piece|pieces|bag|bags)\s+(.+?)\s+(?:kavali|kaavali)$/i
  );
  if (mixedShoppingMatch) {
    const qty = parseSpokenNumber(mixedShoppingMatch[1]) || 1;
    const unit = normalizeSpokenUnit(mixedShoppingMatch[2]);
    const name = normalizeItemLabel(mixedShoppingMatch[3]);
    return {
      actions: [
        { type: 'NAVIGATE', page: 'shopping', tab: 'customer' },
        { type: 'ADD_SHOPPING_ITEM', name, quantity: qty, unit },
      ],
      reply: `Added ${qty} ${unit} of ${name} to your shopping list.`,
      replyTe: `${qty} ${unit} ${name} షాపింగ్ జాబితాలో చేర్చబడింది.`,
      needsClarification: false,
      confidence: 0.94,
      source: 'local',
    };
  }

  const addShoppingMatch = text.match(
    /^(?:add|include)\s+(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|half)\s+(kg|kgs|kilo|kilos|kilogram|kilograms|g|grams|l|litre|litres|liter|liters|pack|packs|packet|packets|piece|pieces|bag|bags)\s+(?:of\s+)?(.+?)(?:\s+to\s+(?:my\s+)?(?:shopping\s+)?list)?$/i
  );
  if (addShoppingMatch) {
    const qty = parseSpokenNumber(addShoppingMatch[1]) || 1;
    const unit = normalizeSpokenUnit(addShoppingMatch[2]);
    const name = normalizeItemLabel(addShoppingMatch[3]);
    return {
      actions: [
        { type: 'NAVIGATE', page: 'shopping', tab: 'customer' },
        { type: 'ADD_SHOPPING_ITEM', name, quantity: qty, unit },
      ],
      reply: `Added ${qty} ${unit} of ${name} to your shopping list.`,
      replyTe: `${qty} ${unit} ${name} షాపింగ్ జాబితాలో చేర్చబడింది.`,
      needsClarification: false,
      confidence: 0.94,
      source: 'local',
    };
  }

  // 6. Direct Navigation Commands (English / Telugu / Tenglish / Back)
  const navMatch = matchDirectNavigation(text);
  if (navMatch) {
    if (navMatch.type === 'NAVIGATE_BACK') {
      return {
        actions: [{ type: 'NAVIGATE_BACK' }],
        reply: navMatch.summary,
        replyTe: navMatch.summaryTe || navMatch.summary,
        needsClarification: false,
        confidence: 0.97,
        isDirectNavigation: true,
        source: 'local',
      };
    }
    return {
      actions: [{ type: 'NAVIGATE', page: navMatch.page, ...(navMatch.tab ? { tab: navMatch.tab } : {}) }],
      reply: navMatch.summary,
      replyTe: navMatch.summaryTe || navMatch.summary,
      needsClarification: false,
      confidence: 0.97,
      isDirectNavigation: true,
      source: 'local',
    };
  }

  // 6b. Natural Shopping Assistance intent without memorized page name
  if (
    /(?:i\s+(?:need|want)\s+someone\s+to\s+(?:shop|buy)|help\s+me\s+(?:shop|buy)|upload\s+(?:my\s+)?(?:shopping\s+)?list|fulfill\s+(?:my\s+)?(?:shopping\s+)?list)/i.test(
      lower
    ) ||
    /షాపింగ్\s*(?:సహాయం|జాబితా\s*పంపాలి)/.test(text)
  ) {
    return {
      actions: [{ type: 'NAVIGATE', page: 'shopping', tab: 'customer' }],
      reply: 'Opening Shopping Assistance. Speak your list items, upload a list photo, or fill the form.',
      replyTe: 'షాపింగ్ సహాయం తెరిచాను. మీ జాబితా వస్తువులను చెప్పండి లేదా ఫోటో అప్‌లోడ్ చేయండి.',
      needsClarification: false,
      confidence: 0.94,
      workflow: 'shopping',
      source: 'local',
    };
  }

  // 7. Activity / Status Check Queries
  if (
    /\b(?:check|read|show|what\s+is|status\s+of|how\s+many)\b.*\b(?:orders?|parcels?|requests?|deliveries|shopping\s+requests?)\b/i.test(lower) ||
    /(?:నా\s+ఆర్డర్లు|పార్సెల్\s+స్థితి|అభ్యర్థనలు\s+చదువు)/.test(text)
  ) {
    const scope = lower.includes('parcel') ? 'parcels' : 'orders';
    return {
      actions: [
        { type: 'NAVIGATE', page: 'activity' },
        ...(scope === 'parcels' ? [{ type: 'SWITCH_TAB', tab: 'parcels' }] : []),
        { type: 'READ_SUMMARY', scope },
      ],
      reply: 'Opening your requests and checking the latest status.',
      replyTe: 'మీ అభ్యర్థనలు మరియు తాజా స్థితిని చూపుతున్నాను.',
      needsClarification: false,
      confidence: 0.92,
      source: 'local',
    };
  }

  // 8. Tab switching within current page
  if (/\b(?:switch\s+to|open|go\s+to)\s+(?:the\s+)?(buyer|seller|customer|driver)\s*(?:tab|mode|desk|view)?$/i.test(lower)) {
    const tabMatch = lower.match(/(buyer|seller|customer|driver)/);
    const tab = tabMatch[1];
    const targetPage =
      tab === 'buyer' || tab === 'seller'
        ? 'marketplace'
        : tab === 'customer'
          ? 'shopping'
          : activePage === 'shopping'
            ? 'shopping'
            : 'driver';
    return {
      actions: [
        { type: 'NAVIGATE', page: targetPage, ...(targetPage !== 'driver' ? { tab } : {}) },
        { type: 'SWITCH_TAB', tab },
      ],
      reply: `Switched to ${tab} view.`,
      replyTe: `${tab} విభాగానికి మారాను.`,
      needsClarification: false,
      confidence: 0.93,
      source: 'local',
    };
  }

  // 9. Multi-slot Natural Parcel Transport (even from Home or another page!)
  const wantsParcel =
    /(?:i\s+(?:want|need|would\s+like)\s+to\s+|can\s+you\s+|please\s+)?(?:send|ship|dispatch|courier|transport)\s+(?:a\s+|an\s+|some\s+)?/i.test(lower) ||
    /పార్సెల్\s*(?:పంపాలి|పంపు|పంపండి)/.test(text) ||
    /పంపాలి/.test(text);

  const inParcelContext = activePage === 'transport' || uiContext.activeWorkflow === 'parcel';

  if (wantsParcel || (inParcelContext && !lastFocusedField && /(?:kg|kilo|size|small|medium|large|bulk|from\s+|to\s+|receiver|phone|fragile|weight|pickup|destination|contents|note|బియ్యం|కిలో)/i.test(lower))) {
    const extracted = extractParcelSlots(text);
    const hasFields = Object.keys(extracted).length > 0;
    const merged = { ...(uiContext?.drafts?.parcel || {}), ...extracted };
    const missing = getMissingParcelFields(merged);
    const actions = [];
    if (activePage !== 'transport') {
      actions.push({ type: 'NAVIGATE', page: 'transport' });
    }
    if (hasFields) {
      actions.push({ type: 'SET_FIELDS', targetForm: 'parcel', fields: extracted });
    }

    const filledSummary = Object.entries(extracted)
      .map(([k, v]) => `${k}: ${v}`)
      .join(', ');
    const missingNames = missing.map((m) => m.label).join(', ');
    const reply = hasFields
      ? missing.length > 0
        ? `Opened Parcel Transport and filled ${filledSummary}. Still needed: ${missingNames}.`
        : `All parcel details are filled (${filledSummary}). Say "submit parcel" when you are ready to confirm.`
      : 'Opened Parcel Transport. Tell me what you are sending, its weight, destination, and receiver details.';
    const replyTe = hasFields
      ? missing.length > 0
        ? `పార్సెల్ వివరాలు నమోదు చేశాను (${filledSummary}). ఇంకా కావాల్సినవి: ${missingNames}.`
        : `పార్సెల్ వివరాలు పూర్తయ్యాయి. పంపడానికి "submit parcel" అని చెప్పండి.`
      : 'పార్సెల్ రవాణా తెరిచాను. వస్తువు పేరు, బరువు, చేరవలసిన ఊరు మరియు తీసుకునే వారి వివరాలు చెప్పండి.';

    return {
      actions,
      reply,
      replyTe,
      needsClarification: false,
      confidence: hasFields ? 0.91 : 0.88,
      workflow: 'parcel',
      source: 'local',
    };
  }

  // 10. Explicit Named Field Assignment (e.g., "Put Tenali as route origin")
  const explicitFieldPlan = matchExplicitFieldCommand(text, activePage);
  if (explicitFieldPlan) {
    return explicitFieldPlan;
  }

  // 11. Marketplace Modal Order Fields (when Purchase Request modal is open)
  if (openModal === 'purchase') {
    const orderFields = {};
    const qMatch = lower.match(/(?:quantity|qty|need|want|make\s+it)\s*(?:is|to)?\s*(\d+|one|two|three|four|five|ten)/i);
    if (qMatch) {
      const n = parseSpokenNumber(qMatch[1]);
      if (n && n > 0) orderFields.quantity = String(n);
    } else if (/^\d+$/.test(lower)) {
      orderFields.quantity = lower;
    }
    const dropMatch = text.match(/\b(?:deliver\s+to|drop(?:\s+location)?\s+(?:is\s+)?)\s*(.+)$/i);
    if (dropMatch) orderFields.dropLocation = titleCase(translateKnownTerms(dropMatch[1]));
    const noteMatch = text.match(/\b(?:note|notes)\s*(?:is|:)?\s*(.+)$/i);
    if (noteMatch) orderFields.notes = noteMatch[1].trim();
    if (/\bno\s+driver\b/i.test(lower)) orderFields.needsDriver = false;
    else if (/\bneed\s+driver\b/i.test(lower)) orderFields.needsDriver = true;

    if (Object.keys(orderFields).length > 0) {
      return {
        actions: [{ type: 'SET_FIELDS', targetForm: 'marketplace_order', fields: orderFields }],
        reply: 'Updated your purchase request details.',
        replyTe: 'మీ కొనుగోలు అభ్యర్థన వివరాలు నవీకరించబడ్డాయి.',
        needsClarification: false,
        confidence: 0.9,
        workflow: 'marketplace_order',
        source: 'local',
      };
    }
  }

  // 12. Driver Route & Corridor Discovery
  const routeToMatch = text.match(/(?:drivers?\s+travell?ing\s+to|trips?\s+to|route\s+to|driving\s+to)\s+([^\s.,!?]+)/i);
  if (routeToMatch) {
    const destination = normalizePlaceName(routeToMatch[1]);
    return {
      actions: [
        { type: 'NAVIGATE', page: 'driver' },
        { type: 'APPLY_DRIVER_ROUTE', origin: '', destination },
      ],
      reply: `Showing drivers and compatible requests heading to ${destination}.`,
      replyTe: `${destination} వెళ్ళే డ్రైవర్లు మరియు అభ్యర్థనలను చూపుతున్నాను.`,
      needsClarification: false,
      confidence: 0.92,
      workflow: 'driver_route',
      source: 'local',
    };
  }

  const routeMatch = text.match(/(?:my\s+route\s+(?:is|:)?\s*|route\s+(?:is|:)?\s*)?([^\s,]+)\s+(?:to|నుండి)\s+([^\s.,!?]+)/i);
  if (routeMatch && (lower.includes('route') || lower.includes('driver') || lower.includes('driving') || text.includes('నుండి'))) {
    const origin = normalizePlaceName(routeMatch[1]);
    const destination = normalizePlaceName(routeMatch[2]);
    return {
      actions: [
        { type: 'NAVIGATE', page: 'driver' },
        { type: 'APPLY_DRIVER_ROUTE', origin, destination },
      ],
      reply: `Updated driver corridor to ${origin} → ${destination}.`,
      replyTe: `డ్రైవర్ రూట్ ${origin} నుండి ${destination} కు మార్చబడింది.`,
      needsClarification: false,
      confidence: 0.93,
      workflow: 'driver_route',
      source: 'local',
    };
  }

  // 13. Marketplace Product Buy / Search / Nearby Seller Discovery (Intent takes priority over passive field focus!)
  if (/\b(?:reset\s+filters?|clear\s+(?:search|filters?)|show\s+all\s+products?)\b/i.test(lower)) {
    return {
      actions: [
        { type: 'NAVIGATE', page: 'marketplace', tab: 'buyer' },
        { type: 'SEARCH_PRODUCTS', query: '', category: 'All' },
      ],
      reply: 'Reset marketplace search and category filters.',
      replyTe: 'మార్కెట్ ఫిల్టర్లు తొలగించబడ్డాయి.',
      needsClarification: false,
      confidence: 0.94,
      source: 'local',
    };
  }

  // Open purchase modal directly when user says "order/purchase <product>" or "buy <qty> <product>"
  const orderProdMatch = text.match(
    /^(?:i\s+want\s+to\s+|please\s+)?(?:(?:order|purchase)\s+(?:(\d+|one|two|three|four|five)\s+(?:bags?|pieces?|units?|packs?)?\s*(?:of\s+)?)?|buy\s+(\d+|one|two|three|four|five)\s+(?:bags?|pieces?|units?|packs?)?\s*(?:of\s+)?)(.+)$/i
  );
  if (orderProdMatch) {
    const qtyRaw = orderProdMatch[1] || orderProdMatch[2];
    const qty = qtyRaw ? parseSpokenNumber(qtyRaw) : null;
    const prodQuery = translateKnownTerms(orderProdMatch[3].replace(/[.!?।,]+$/, '').trim());
    const catalogMatch = matchProductInCatalog(prodQuery, uiContext.availableProducts);
    if (catalogMatch) {
      const actions = [
        { type: 'NAVIGATE', page: 'marketplace', tab: 'buyer' },
        { type: 'OPEN_MODAL', modal: 'purchase', productQuery: catalogMatch.title },
      ];
      if (qty) {
        actions.push({ type: 'SET_FIELDS', targetForm: 'marketplace_order', fields: { quantity: String(qty) } });
      }
      return {
        actions,
        reply: `Opened purchase request for ${catalogMatch.title}${qty ? ` (quantity ${qty})` : ''}.`,
        replyTe: `${catalogMatch.title} కొనుగోలు ఫారం తెరిచాను.`,
        needsClarification: false,
        confidence: 0.91,
        workflow: 'marketplace_order',
        source: 'local',
      };
    }
  }

  // Seller Studio explicit product creation / prefill
  const sellMatch = text.match(/^(?:i\s+want\s+to\s+)?(?:sell|list)\s+(?:(\d+)\s+(?:bags?|pieces?|units?|kg|kgs)?\s*(?:of\s+)?)?(.+?)(?:\s+for\s+(\d+)\s*(?:rupees|rs|₹)?)?$/i);
  if (sellMatch && !/^(?:my\s+)?products?$/i.test(sellMatch[2].trim())) {
    const qty = sellMatch[1] ? String(sellMatch[1]) : undefined;
    const prodTitle = titleCase(translateKnownTerms(sellMatch[2]));
    const price = sellMatch[3] ? String(sellMatch[3]) : undefined;
    const fields = { title: prodTitle, ...(qty ? { quantity: qty } : {}), ...(price ? { price } : {}) };
    return {
      actions: [
        { type: 'NAVIGATE', page: 'marketplace', tab: 'seller' },
        { type: 'SET_FIELDS', targetForm: 'seller_listing', fields },
      ],
      reply: `Opened Seller Studio and prefilled "${prodTitle}".`,
      replyTe: `అమ్మకందారు స్టూడియోలో "${prodTitle}" వివరాలు నింపాను.`,
      needsClarification: false,
      confidence: 0.9,
      workflow: 'seller_listing',
      source: 'local',
    };
  }

  // Explicit natural-language product search & nearby-seller discovery (English, Telugu, Tenglish)
  const explicitSearchTerm = extractMarketplaceSearchQuery(text, { allowBareProduct: false });
  if (explicitSearchTerm && explicitSearchTerm.length >= 2) {
    return {
      actions: [
        { type: 'NAVIGATE', page: 'marketplace', tab: 'buyer' },
        { type: 'SEARCH_PRODUCTS', query: explicitSearchTerm },
      ],
      reply: `Searching Marketplace for "${explicitSearchTerm}".`,
      replyTe: `మార్కెట్‌లో "${explicitSearchTerm}" కోసం చూపిస్తున్నాను.`,
      needsClarification: false,
      confidence: 0.9,
      workflow: 'marketplace_search',
      source: 'local',
    };
  }

  if (
    /\b(?:nearby\s+sellers?|sellers?\s+near\s+me|local\s+sellers?|nearby\s+shops?)\b/i.test(lower) ||
    /(?:దగ్గరలో\s+ఉన్న\s+అమ్మకందారులు|దగ్గరలో\s+అమ్మేవారు)/.test(text)
  ) {
    return {
      actions: [
        { type: 'NAVIGATE', page: 'marketplace', tab: 'buyer' },
        { type: 'SEARCH_PRODUCTS', query: '' },
      ],
      reply: 'Showing nearby Marketplace sellers for your saved location.',
      replyTe: 'మీ ప్రాంతం దగ్గరలోని మార్కెట్ విక్రేతలను చూపిస్తున్నాను.',
      needsClarification: false,
      confidence: 0.89,
      workflow: 'marketplace_search',
      source: 'local',
    };
  }

  // 14. Shopping / Seller / Profile form fields when already on those pages
  if (activePage === 'shopping') {
    const shopFields = {};
    const mktMatch = text.match(/\b(?:market(?:\s+location)?|shopping\s+location|shop\s+(?:at|in|from))\s+(?:is\s+)?([A-Za-z\u0C00-\u0C7F]{2,28}(?:\s+[A-Za-z\u0C00-\u0C7F]{2,20})?)(?=\s*(?:,|and|delivery|budget|$))/i);
    if (mktMatch) shopFields.shoppingLocation = titleCase(translateKnownTerms(mktMatch[1]));
    const delMatch = text.match(/\b(?:deliver(?:y)?(?:\s+location)?\s+(?:to|is)?)\s+([A-Za-z\u0C00-\u0C7F]{2,28}(?:\s+[A-Za-z\u0C00-\u0C7F]{2,20})?)(?=\s*(?:,|and|budget|market|$))/i);
    if (delMatch) shopFields.deliveryLocation = titleCase(translateKnownTerms(delMatch[1]));
    const budMatch = text.match(/\bbudget(?:\s+ceiling)?\s*(?:is|of|:)?\s*(\d+(?:\.\d+)?)/i);
    if (budMatch) shopFields.budgetCeiling = budMatch[1];
    const titleMatch = text.match(/\b(?:title|request\s+name)\s*(?:is|:)?\s*(.+?)(?=\s*(?:,|market|delivery|budget|$))/i);
    if (titleMatch) shopFields.title = titleCase(translateKnownTerms(titleMatch[1]));
    if (Object.keys(shopFields).length > 0) {
      return {
        actions: [{ type: 'SET_FIELDS', targetForm: 'shopping', fields: shopFields }],
        reply: 'Updated your shopping request details.',
        replyTe: 'మీ షాపింగ్ అభ్యర్థన వివరాలు నవీకరించబడ్డాయి.',
        needsClarification: false,
        confidence: 0.9,
        workflow: 'shopping',
        source: 'local',
      };
    }
  }

  if (activePage === 'marketplace' && activeTab === 'seller') {
    const sellerFields = {};
    const priceMatch = text.match(/\bprice\s*(?:is|:)?\s*(\d+(?:\.\d+)?)/i);
    if (priceMatch) sellerFields.price = priceMatch[1];
    const qtyMatch = text.match(/\b(?:quantity|qty|stock)\s*(?:is|to|:)?\s*(\d+)/i);
    if (qtyMatch) sellerFields.quantity = qtyMatch[1];
    const titleMatch = text.match(/\b(?:title|product\s+name)\s*(?:is|:)?\s*([^,]+)/i);
    if (titleMatch) sellerFields.title = titleCase(translateKnownTerms(titleMatch[1]));
    if (Object.keys(sellerFields).length > 0) {
      return {
        actions: [{ type: 'SET_FIELDS', targetForm: 'seller_listing', fields: sellerFields }],
        reply: 'Updated your seller product draft.',
        replyTe: 'మీ విక్రేత ఉత్పత్తి వివరాలు నవీకరించబడ్డాయి.',
        needsClarification: false,
        confidence: 0.9,
        workflow: 'seller_listing',
        source: 'local',
      };
    }
  }

  if (activePage === 'profile') {
    const profFields = {};
    const phoneMatch = text.match(/\b([6-9]\d{9}|\d{10})\b/);
    if (phoneMatch) profFields.phone = phoneMatch[1];
    const nameMatch = text.match(/\b(?:my\s+name\s+is|set\s+name\s+to|name\s+is)\s+(.+)$/i);
    if (nameMatch) profFields.name = titleCase(nameMatch[1]);
    if (Object.keys(profFields).length > 0) {
      return {
        actions: [{ type: 'SET_FIELDS', targetForm: 'profile', fields: profFields }],
        reply: 'Updated your profile form fields. Click Save Profile when ready.',
        replyTe: 'మీ ప్రొఫైల్ వివరాలు నవీకరించబడ్డాయి.',
        needsClarification: false,
        confidence: 0.88,
        source: 'local',
      };
    }
  }

  // 15. Passive Focused Input Field Dictation (ONLY when no application intent matched AND text is plausible short field data for active screen)
  if (isPlausibleFocusedFieldValue(text, lastFocusedField, uiContext)) {
    const focusedPlan = mapFocusedFieldValue(text, lastFocusedField);
    if (focusedPlan) {
      return {
        ...focusedPlan,
        needsClarification: false,
        source: 'local',
      };
    }
  }

  // 16. Bare single-word product query when no focused field captured it
  const bareProductTerm = extractMarketplaceSearchQuery(text, { allowBareProduct: true });
  if (bareProductTerm && bareProductTerm.length >= 2) {
    return {
      actions: [
        { type: 'NAVIGATE', page: 'marketplace', tab: 'buyer' },
        { type: 'SEARCH_PRODUCTS', query: bareProductTerm },
      ],
      reply: `Searching Marketplace for "${bareProductTerm}".`,
      replyTe: `మార్కెట్‌లో "${bareProductTerm}" కోసం చూపిస్తున్నాను.`,
      needsClarification: false,
      confidence: 0.86,
      workflow: 'marketplace_search',
      source: 'local',
    };
  }

  // Low-confidence / natural fallback -> eligible for server Gemini NLU
  return {
    actions: [{ type: 'CLARIFY', question: 'What would you like to do next?' }],
    reply: 'Could you share a little more detail about what you want to do?',
    replyTe: 'మీరు ఏం చేయాలనుకుంటున్నారో కొంచెం స్పష్టంగా చెప్పండి.',
    needsClarification: true,
    confidence: 0.25,
    source: 'local',
  };
}

function shouldEscalateToGemini(text, localPlan, conversationHistory = [], uiContext = {}) {
  if (!localPlan) return true;
  if (localPlan.confidence < 0.75) return true;
  // Escalate multi-turn follow-up corrections ("actually", "instead", "change it") when there is conversation context
  const lower = String(text || '').toLowerCase();
  const hasHistory = Array.isArray(conversationHistory) && conversationHistory.length > 0;
  if (
    hasHistory &&
    !localPlan.isDirectNavigation &&
    /\b(?:actually|instead|change\s+it|make\s+it|not\s+that|correction|also\s+change|earlier)\b/i.test(lower)
  ) {
    return true;
  }
  // Escalate if local only triggered a CLARIFY narrative rejection on mixed conversational speech
  if (localPlan.actions?.length === 1 && localPlan.actions[0]?.type === 'CLARIFY' && !uiContext?.lastFocusedField) {
    return true;
  }
  return false;
}

/**
 * Full hybrid NLU pipeline: fast local contextual understanding for direct controls,
 * escalating to server-side Gemini AI (/api/voice/interpret) for natural human conversation,
 * Telugu/English/Tenglish nuance, corrections, and multi-turn intent.
 */
export async function interpretNaturalVoice({
  transcript,
  language = 'en',
  uiContext = {},
  conversationHistory = [],
  interpretRemote = null,
}) {
  const localPlan = interpretVoiceLocally(transcript, uiContext);
  if (!interpretRemote || !shouldEscalateToGemini(transcript, localPlan, conversationHistory, uiContext)) {
    return localPlan;
  }

  try {
    const remote = await interpretRemote({
      transcript,
      language,
      uiContext,
      conversationHistory,
    });
    const remotePlan = remote?.plan || (Array.isArray(remote?.actions) ? remote : null);
    if (remotePlan && Array.isArray(remotePlan.actions) && remotePlan.actions.length > 0) {
      return {
        ...remotePlan,
        confidence: 0.92,
        source: 'gemini',
      };
    }

    // If Gemini returned an empty action plan or needs clarification, check if direct navigation or local plan can fulfill it:
    const directNav = matchDirectNavigation(transcript);
    if (directNav) {
      return {
        actions: [
          {
            type: 'NAVIGATE',
            page: directNav.page,
            ...(directNav.tab ? { tab: directNav.tab } : {}),
          },
        ],
        reply: language === 'te' ? directNav.summaryTe : directNav.summary,
        replyTe: directNav.summaryTe,
        needsClarification: false,
        confidence: 0.95,
        source: 'local_fallback',
      };
    }
    if (localPlan && Array.isArray(localPlan.actions) && localPlan.actions.some((a) => a.type !== 'CLARIFY')) {
      return {
        ...localPlan,
        source: 'local_fallback',
      };
    }

    return {
      ...localPlan,
      reply: remotePlan?.reply || 'The AI service returned an unexpected response. Please try phrasing that again.',
      replyTe: remotePlan?.replyTe || 'AI సేవ నుండి సరైన స్పందన రాలేదు. దయచేసి మళ్లీ ప్రయత్నించండి.',
      needsClarification: true,
      aiUnavailable: true,
      aiErrorCode: 'GEMINI_INVALID_RESPONSE',
      source: 'local',
    };
  } catch (err) {
    // If Gemini fails (503, 429, 403, 502, network error, timeout), check if direct navigation can fulfill it:
    const directNav = matchDirectNavigation(transcript);
    if (directNav) {
      return {
        actions: [
          {
            type: 'NAVIGATE',
            page: directNav.page,
            ...(directNav.tab ? { tab: directNav.tab } : {}),
          },
        ],
        reply: language === 'te' ? directNav.summaryTe : directNav.summary,
        replyTe: directNav.summaryTe,
        needsClarification: false,
        confidence: 0.95,
        source: 'local_fallback',
      };
    }
    if (localPlan && Array.isArray(localPlan.actions) && localPlan.actions.some((a) => a.type !== 'CLARIFY')) {
      return {
        ...localPlan,
        source: 'local_fallback',
      };
    }

    const code = String(err?.code || '').toUpperCase();
    const status = Number(err?.status || 0);
    let honestReply =
      'AI voice understanding is temporarily unavailable right now. Basic navigation and form controls still work.';
    let honestReplyTe =
      'AI వాయిస్ సేవ తాత్కాలికంగా అందుబాటులో లేదు. సాధారణ నావిగేషన్ మరియు ఫారం ఫీల్డ్‌లు పనిచేస్తాయి.';

    if (code === 'QUOTA_EXCEEDED' || status === 429) {
      honestReply =
        'AI voice capacity is temporarily exhausted. Please try again shortly or use direct controls.';
      honestReplyTe =
        'AI వాయిస్ పరిమితి తాత్కాలికంగా పూర్తయింది. కొద్దిసేపటి తర్వాత మళ్లీ ప్రయత్నించండి.';
    } else if (
      code === 'GEMINI_NOT_CONFIGURED' ||
      code === 'GEMINI_AUTH_ERROR' ||
      status === 503 ||
      status === 403
    ) {
      honestReply =
        'AI voice understanding is not configured on the server right now. Direct navigation and form entry still work.';
      honestReplyTe =
        'సర్వర్‌లో AI వాయిస్ సేవ ప్రస్తుతం అందుబాటులో లేదు. నేరుగా నావిగేషన్ మరియు ఫారం ఫీల్డ్‌లు పనిచేస్తాయి.';
    } else if (code === 'TIMEOUT' || status === 504) {
      honestReply = 'The AI service took too long to respond. Please try again.';
      honestReplyTe = 'AI సేవ స్పందించడానికి ఎక్కువ సమయం తీసుకుంది. దయచేసి మళ్లీ ప్రయత్నించండి.';
    }

    return {
      ...localPlan,
      reply: honestReply,
      replyTe: honestReplyTe,
      needsClarification: true,
      aiUnavailable: true,
      aiErrorCode: code || (status ? `HTTP_${status}` : 'AI_UNAVAILABLE'),
      source: 'local',
    };
  }
}

/**
 * Backward-compatible synchronous parser used by existing unit tests and callers.
 */
export function parseVoiceCommand(rawText, context = {}) {
  const text = String(rawText || '').trim();
  const normalized = normalizeNavigationText(text);
  const lower = normalized.toLowerCase();

  if (!text) {
    return {
      type: 'CLARIFY',
      payload: { reason: 'empty' },
      summary: 'Please speak or type what you would like to do.',
    };
  }

  if (
    lower.includes('read my shopping list') ||
    lower.includes('read shopping list') ||
    lower.includes('read my list') ||
    text.includes('జాబితా చదువు')
  ) {
    return {
      type: 'READ_SHOPPING_LIST',
      payload: {},
      summary: 'Read all items in your current shopping list aloud',
    };
  }

  if (/remove\s+(?:the\s+)?last\s+item/i.test(lower) || text.includes('చివరి వస్తువు తొలగించు')) {
    return {
      type: 'REMOVE_SHOPPING_ITEM',
      payload: { target: 'last' },
      summary: 'Remove the last item from your shopping list',
    };
  }

  const removeNamedMatch = text.match(/^(?:remove|delete)\s+(.+?)(?:\s+from\s+(?:the\s+)?(?:shopping\s+)?list)?$/i);
  if (removeNamedMatch && (context.activePage === 'shopping' || lower.includes('item') || lower.includes('list'))) {
    const itemName = normalizeItemLabel(removeNamedMatch[1]);
    return {
      type: 'REMOVE_SHOPPING_ITEM',
      payload: { target: 'name', name: itemName },
      summary: `Remove "${itemName}" from your shopping list`,
    };
  }

  const changeQtyMatch = text.match(/^(?:change|update|set)\s+(.+?)\s+quantity\s+to\s+([^\s]+)(?:\s+([^\s.,!?]+))?/i);
  if (changeQtyMatch) {
    const itemName = normalizeItemLabel(changeQtyMatch[1]);
    const qty = parseSpokenNumber(changeQtyMatch[2]) ?? 1;
    const unit = changeQtyMatch[3] ? normalizeSpokenUnit(changeQtyMatch[3]) : undefined;
    return {
      type: 'UPDATE_SHOPPING_ITEM',
      payload: { name: itemName, quantity: qty, ...(unit ? { unit } : {}) },
      summary: `Update "${itemName}" quantity to ${qty}${unit ? ` ${unit}` : ''}`,
    };
  }

  const mixedShoppingMatch = text.match(
    /^(?:naku|naaku)\s+(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|half)\s+(kg|kgs|kilo|kilos|g|grams|l|litre|litres|liter|liters|pack|packs|packet|packets|piece|pieces|bag|bags)\s+(.+?)\s+(?:kavali|kaavali)$/i
  );
  if (mixedShoppingMatch) {
    const qty = parseSpokenNumber(mixedShoppingMatch[1]) || 1;
    const unit = normalizeSpokenUnit(mixedShoppingMatch[2]);
    const name = normalizeItemLabel(mixedShoppingMatch[3]);
    return {
      type: 'ADD_SHOPPING_ITEM',
      payload: { name, quantity: qty, unit },
      summary: `Add ${qty} ${unit} of ${name} to shopping list`,
    };
  }

  const addShoppingMatch = text.match(
    /^(?:add|include)\s+(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|half)\s+(kg|kgs|kilo|kilos|kilogram|kilograms|g|grams|l|litre|litres|liter|liters|pack|packs|packet|packets|piece|pieces|bag|bags)\s+(?:of\s+)?(.+?)(?:\s+to\s+(?:my\s+)?(?:shopping\s+)?list)?$/i
  );
  if (addShoppingMatch) {
    const qty = parseSpokenNumber(addShoppingMatch[1]) || 1;
    const unit = normalizeSpokenUnit(addShoppingMatch[2]);
    const name = normalizeItemLabel(addShoppingMatch[3]);
    return {
      type: 'ADD_SHOPPING_ITEM',
      payload: { name, quantity: qty, unit },
      summary: `Add ${qty} ${unit} of ${name} to shopping list`,
    };
  }

  const navMatch = matchDirectNavigation(text);
  if (navMatch) {
    if (navMatch.type === 'NAVIGATE_BACK') {
      return {
        type: 'NAVIGATE_BACK',
        payload: {},
        isDirectNavigation: true,
        summary: navMatch.summary,
        summaryTe: navMatch.summaryTe,
      };
    }
    return {
      type: 'NAVIGATE',
      payload: navMatch.tab ? { page: navMatch.page, tab: navMatch.tab } : { page: navMatch.page },
      isDirectNavigation: true,
      summary: navMatch.summary,
      summaryTe: navMatch.summaryTe,
    };
  }

  if (
    /^(?:i\s+(?:want|need)\s+to\s+|please\s+)?(?:send|dispatch|deliver)\s+(?:a\s+)?parcel/i.test(lower) ||
    /^(?:transport\s+goods|independent\s+transport)$/i.test(lower) ||
    /పార్సెల్\s*(?:పంపాలి|పంపు|పంపండి)/.test(text)
  ) {
    return {
      type: 'NAVIGATE',
      payload: { page: 'transport' },
      isDirectNavigation: true,
      summary: 'Opening Transport',
      summaryTe: 'పార్సెల్ రవాణా పేజీ తెరుస్తున్నాను',
    };
  }

  if (
    /^(?:i\s+(?:need|want)\s+someone\s+to\s+buy|help\s+me\s+buy|upload\s+(?:my\s+)?(?:shopping\s+)?list)/i.test(lower) ||
    /^(?:personal\s+shopper)$/i.test(lower) ||
    /షాపింగ్\s*(?:సహాయం|జాబితా\s*పంపాలి)/.test(text)
  ) {
    return {
      type: 'NAVIGATE',
      payload: { page: 'shopping' },
      isDirectNavigation: true,
      summary: 'Opening Shopping Assistance',
      summaryTe: 'షాపింగ్ సహాయం పేజీ తెరుస్తున్నాను',
    };
  }

  const routeToMatch = text.match(/(?:drivers?\s+travell?ing\s+to|trips?\s+to|route\s+to)\s+([^\s.,!?]+)/i);
  if (routeToMatch) {
    const destination = normalizePlaceName(routeToMatch[1]);
    return {
      type: 'SET_ROUTE',
      payload: { origin: '', destination },
      summary: `Show drivers & compatible requests heading to ${destination}`,
    };
  }

  const routeMatch = text.match(/(?:my\s+route\s+(?:is|:)?\s*|route\s+(?:is|:)?\s*)?([^\s,]+)\s+(?:to|నుండి)\s+([^\s.,!?]+)/i);
  if (routeMatch && (lower.includes('route') || lower.includes('driver') || text.includes('నుండి'))) {
    const origin = normalizePlaceName(routeMatch[1]);
    const destination = normalizePlaceName(routeMatch[2]);
    return {
      type: 'SET_ROUTE',
      payload: { origin, destination },
      summary: `Set driver route: ${origin} → ${destination}`,
    };
  }

  if (/^(?:show\s+)?requests\s+on\s+my\s+route$/i.test(lower)) {
    return {
      type: 'NAVIGATE',
      payload: { page: 'driver' },
      isDirectNavigation: true,
      summary: 'Opening Driver Route Board',
      summaryTe: 'డ్రైవర్ రూట్ బోర్డు తెరుస్తున్నాను',
    };
  }

  if (
    /^(?:i\s+(?:want|need)\s+to\s+)?(?:sell\s+(?:my\s+)?products?|list\s+my\s+product)$/i.test(lower) ||
    text.includes('నా ఉత్పత్తులు అమ్మాలి')
  ) {
    return {
      type: 'NAVIGATE',
      payload: { page: 'marketplace', tab: 'seller' },
      isDirectNavigation: true,
      summary: 'Opening Marketplace Seller Studio',
      summaryTe: 'అమ్మకందారు స్టూడియో తెరుస్తున్నాను',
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

  if (/^(?:show\s+)?(?:available\s+)?sellers\s+near\s+me$/i.test(lower)) {
    return {
      type: 'NAVIGATE',
      payload: { page: 'marketplace', tab: 'buyer' },
      isDirectNavigation: true,
      summary: 'Opening Marketplace',
      summaryTe: 'మార్కెట్ పేజీ తెరుస్తున్నాను',
    };
  }

  for (const pattern of CONVERSATIONAL_NARRATIVE_PATTERNS) {
    if (pattern.test(lower)) {
      return {
        type: 'CLARIFY',
        payload: { reason: 'unrelated', activePage: context.activePage || 'home' },
        summary: getUnrecognizedFeedbackMessage(context.language),
      };
    }
  }

  const searchTerm = extractMarketplaceSearchQuery(text, { allowBareProduct: true });

  if (!searchTerm || searchTerm.length < 2) {
    return {
      type: 'CLARIFY',
      payload: { reason: 'unrecognized', activePage: context.activePage || 'home' },
      summary: getUnrecognizedFeedbackMessage(context.language),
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
