import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSpeechRecognizer,
  extractMarketplaceSearchQuery,
  getNavigationFeedbackMessage,
  getSpeechErrorMessage,
  getUnrecognizedFeedbackMessage,
  interpretNaturalVoice,
  interpretVoiceLocally,
  parseVoiceCommand,
} from './voiceService.js';
import {
  EMPTY_LOCATION,
  isValidLocation,
  resolveSavedUserLocation,
  syncProfileBuyerLocation,
} from './locationService.js';
import { parseShoppingListText } from './ocrParserService.js';
import {
  discoverProductsByLocation,
  getStructuredProximityTier,
} from './productDiscoveryService.js';

test('parseVoiceCommand handles English & Telugu navigation, route, parcel, and shopping intents', () => {
  assert.deepEqual(parseVoiceCommand('Open marketplace').payload, {
    page: 'marketplace',
    tab: 'buyer',
  });
  assert.deepEqual(parseVoiceCommand('I want to sell my products').payload, {
    page: 'marketplace',
    tab: 'seller',
  });
  assert.deepEqual(parseVoiceCommand('I want to send a parcel').payload, {
    page: 'transport',
  });
  assert.deepEqual(parseVoiceCommand('I need someone to buy these items').payload, {
    page: 'shopping',
  });
  const routeRes = parseVoiceCommand('Show drivers travelling to Tenali');
  assert.equal(routeRes.type, 'SET_ROUTE');
  assert.equal(routeRes.payload.destination, 'Tenali');

  const teSearch = parseVoiceCommand('నాకు బియ్యం కావాలి');
  assert.equal(teSearch.type, 'SEARCH_PRODUCTS');
  assert.equal(teSearch.payload.query, 'Rice');

  const emptyRes = parseVoiceCommand('   ');
  assert.equal(emptyRes.type, 'CLARIFY');
});

test('parseVoiceCommand handles direct English, Telugu, and Tenglish navigation accurately', () => {
  const cases = [
    ['Go to Transport page', 'transport'],
    ['Open Marketplace', 'marketplace'],
    ['Go to Shopping Assistance', 'shopping'],
    ['Open Home', 'home'],
    ['Go to Orders', 'activity'],
    ['Go to request', 'activity'],
    ['Open Profile', 'profile'],
    ['Open Driver Route Board', 'driver'],
    ['Transport page ki vellu', 'transport'],
    ['Marketplace open cheyyi', 'marketplace'],
    ['Shopping assistance ki vellali', 'shopping'],
    ['Orders page open cheyyi', 'activity'],
    ['Profile ki vellu', 'profile'],
    ['Home page open chey', 'home'],
    ['మార్కెట్‌కి వెళ్ళు', 'marketplace'],
    ['హోమ్ తెరవండి', 'home'],
    ['షాపింగ్ సహాయం ఓపెన్ చేయండి', 'shopping'],
    ['పార్సెల్ రవాణా పేజీకి వెళ్ళండి', 'transport'],
    ['ఆర్డర్లు చూపించు', 'activity'],
    ['ప్రొఫైల్ తెరవండి', 'profile'],
    ['Open market place', 'marketplace'],
    ['Go to transports page', 'transport'],
    ['Ordres open cheyi', 'activity'],
    ['Take me home', 'home'],
    ['Explore marketplace', 'marketplace'],
    ['Check my orders', 'activity'],
    ['Edit my profile', 'profile'],
    ['I need someone to buy these items', 'shopping'],
    ['I want to send a parcel', 'transport'],
    ['hello open request page', 'activity'],
    ['hello open requests', 'activity'],
    ['hi open transport', 'transport'],
    ['namaste open marketplace', 'marketplace'],
  ];

  for (const [phrase, expectedPage] of cases) {
    const parsed = parseVoiceCommand(phrase);
    assert.equal(parsed.type, 'NAVIGATE', `Expected NAVIGATE for "${phrase}", got ${parsed.type}`);
    assert.equal(parsed.payload.page, expectedPage, `Wrong page for "${phrase}"`);
    assert.equal(parsed.isDirectNavigation, true, `Expected isDirectNavigation for "${phrase}"`);
    assert.ok(getNavigationFeedbackMessage(parsed, 'en'));
    assert.ok(getNavigationFeedbackMessage(parsed, 'te'));
  }

  const backCmd = parseVoiceCommand('Go back');
  assert.equal(backCmd.type, 'NAVIGATE_BACK');
  assert.equal(backCmd.isDirectNavigation, true);
});

test('parseVoiceCommand rejects unrelated conversation and unrecognized commands without navigation', () => {
  const nonNavigationPhrases = [
    'Yesterday I went to the marketplace with my friend',
    'The transport bus was very late today',
    'My brother is a driver in Guntur',
    'How is the weather in Tenali today',
    'Tell me a story about village life',
    'Open magic unicorn page',
    'Do something completely unknown',
  ];

  for (const phrase of nonNavigationPhrases) {
    const parsed = parseVoiceCommand(phrase, { activePage: 'transport', language: 'en' });
    assert.equal(parsed.type, 'CLARIFY', `Expected CLARIFY for "${phrase}", got ${parsed.type}`);
  }

  assert.match(getUnrecognizedFeedbackMessage('en'), /Try saying/i);
  assert.match(getUnrecognizedFeedbackMessage('te'), /ప్రయత్నించండి/);
});

test('createSpeechRecognizer emits final result once and handles mic/abort errors cleanly', () => {
  const originalWindow = globalThis.window;
  let emitted = 0;
  let errorCaptured = '';

  class FakeSpeechRecognition {
    start() {}
    stop() {}
    abort() {}
  }

  globalThis.window = { SpeechRecognition: FakeSpeechRecognition };
  try {
    const rec = createSpeechRecognizer({
      lang: 'en-IN',
      onResult: () => {
        emitted += 1;
      },
      onError: (err) => {
        errorCaptured = err;
      },
    });
    const fakeEvent = {
      results: [{ 0: { transcript: 'Open Marketplace' }, isFinal: true }],
    };
    rec.onresult(fakeEvent);
    rec.onresult(fakeEvent);
    assert.equal(emitted, 1);

    rec.onerror({ error: 'not-allowed' });
    assert.equal(errorCaptured, 'not-allowed');
    assert.match(getSpeechErrorMessage('not-allowed', 'en'), /Microphone permission was denied/i);
    assert.equal(getSpeechErrorMessage('aborted', 'en'), '');
  } finally {
    globalThis.window = originalWindow;
  }
});

test('parseShoppingListText extracts bilingual Telugu and English shopping list items', () => {
  const sample = `
    2 kg Toor Dal
    Sunflower Cooking Oil - 2 litre
    బియ్యం 5 కిలోలు
    4 piece LED Bulb
  `;
  const parsed = parseShoppingListText(sample);
  assert.equal(parsed.length, 4);
  assert.equal(parsed[0].name, 'Toor Dal');
  assert.equal(parsed[0].quantity, 2);
  assert.equal(parsed[0].unit, 'kg');

  assert.equal(parsed[1].name, 'Sunflower Cooking Oil');
  assert.equal(parsed[1].quantity, 2);
  assert.equal(parsed[1].unit, 'litre');

  assert.match(parsed[2].name, /Rice/);
  assert.equal(parsed[2].quantity, 5);
  assert.equal(parsed[2].unit, 'kg');

  assert.equal(parsed[3].name, 'LED Bulb');
  assert.equal(parsed[3].quantity, 4);
  assert.equal(parsed[3].unit, 'piece');
});

test('discoverProductsByLocation ranks Same Village -> Same Mandal -> Same District -> Same State', () => {
  const buyer = { state: 'Andhra Pradesh', district: 'Guntur', mandal: 'Tenali', village: 'Tenali' };
  assert.equal(
    getStructuredProximityTier(buyer, { state: 'Andhra Pradesh', district: 'Guntur', mandal: 'Tenali', village: 'Tenali' }).key,
    'SAME_VILLAGE'
  );
  assert.equal(
    getStructuredProximityTier(buyer, { state: 'Andhra Pradesh', district: 'Guntur', mandal: 'Tenali', village: 'Kolluru' }).key,
    'SAME_MANDAL'
  );
  assert.equal(
    getStructuredProximityTier(buyer, { state: 'Andhra Pradesh', district: 'Guntur', mandal: 'Mangalagiri', village: 'Mangalagiri' }).key,
    'SAME_DISTRICT'
  );

  const products = [
    { id: '1', title: 'Cement', category: 'Building Materials', isAvailable: true, state: 'Andhra Pradesh', district: 'Guntur', mandal: 'Guntur', village: 'Guntur' },
    { id: '2', title: 'Handloom Sarees', category: 'Clothing & Textiles', isAvailable: true, state: 'Andhra Pradesh', district: 'Guntur', mandal: 'Tenali', village: 'Tenali' },
  ];
  const { results } = discoverProductsByLocation({ buyerLocation: buyer, products });
  assert.equal(results[0].product.id, '2');
  assert.equal(results[0].proximityTier, 'SAME_VILLAGE');
  assert.equal(results[1].proximityTier, 'SAME_DISTRICT');
});

test('parseVoiceCommand handles bilingual shopping list add, update, remove, and read commands', () => {
  const addEn = parseVoiceCommand('Add two kilos of rice', { activePage: 'shopping' });
  assert.equal(addEn.type, 'ADD_SHOPPING_ITEM');
  assert.equal(addEn.payload.quantity, 2);
  assert.equal(addEn.payload.unit, 'kg');
  assert.equal(addEn.payload.name, 'rice');

  const addMix = parseVoiceCommand('Naku one kg sugar kavali', { activePage: 'shopping' });
  assert.equal(addMix.type, 'ADD_SHOPPING_ITEM');
  assert.equal(addMix.payload.quantity, 1);
  assert.equal(addMix.payload.unit, 'kg');
  assert.equal(addMix.payload.name, 'sugar');

  const updateCmd = parseVoiceCommand('Change rice quantity to five kilos', { activePage: 'shopping' });
  assert.equal(updateCmd.type, 'UPDATE_SHOPPING_ITEM');
  assert.equal(updateCmd.payload.name, 'rice');
  assert.equal(updateCmd.payload.quantity, 5);
  assert.equal(updateCmd.payload.unit, 'kg');

  const removeLast = parseVoiceCommand('Remove the last item', { activePage: 'shopping' });
  assert.equal(removeLast.type, 'REMOVE_SHOPPING_ITEM');
  assert.equal(removeLast.payload.target, 'last');

  const readList = parseVoiceCommand('Read my shopping list', { activePage: 'shopping' });
  assert.equal(readList.type, 'READ_SHOPPING_LIST');
});

test('parseShoppingListText handles Telugu numerals and preserves unrecognized text', () => {
  const parsed = parseShoppingListText('చక్కెర ౨ కిలోలు\nUnknown Brand Masala Mix');
  assert.equal(parsed.length, 2);
  assert.match(parsed[0].name, /Sugar/);
  assert.equal(parsed[0].quantity, 2);
  assert.equal(parsed[0].unit, 'kg');
  assert.equal(parsed[1].name, 'Unknown Brand Masala Mix');
  assert.equal(parsed[1].quantity, 1);
});

test('interpretVoiceLocally extracts multi-step parcel workflows, focused fields, and gates incomplete submissions', async () => {
  // 0. Natural navigation/browse without memorized page names
  const buyRice = interpretVoiceLocally('I want to buy rice', {
    activePage: 'home',
    availableProducts: [{ id: 'p1', title: 'Sona Masoori Rice' }],
  });
  assert.equal(buyRice.actions[0].type, 'NAVIGATE');
  assert.equal(buyRice.actions[0].page, 'marketplace');
  assert.equal(buyRice.actions[1].type, 'SEARCH_PRODUCTS');
  assert.match(buyRice.actions[1].query, /rice/i);

  const shopHelp = interpretVoiceLocally('I need someone to shop for me', { activePage: 'home' });
  assert.equal(shopHelp.actions[0].type, 'NAVIGATE');
  assert.equal(shopHelp.actions[0].page, 'shopping');

  // 1. Natural intent from Home -> navigates to transport and fills extracted slots
  const step1 = interpretVoiceLocally('I want to send rice to my friend Ramesh in Tenali', {
    activePage: 'home',
  });
  assert.equal(step1.actions[0].type, 'NAVIGATE');
  assert.equal(step1.actions[0].page, 'transport');
  assert.equal(step1.actions[1].type, 'SET_FIELDS');
  assert.equal(step1.actions[1].targetForm, 'parcel');
  assert.equal(step1.actions[1].fields.parcelName, 'Rice');
  assert.equal(step1.actions[1].fields.receiverName, 'Ramesh');
  assert.equal(step1.actions[1].fields.destinationLocation, 'Tenali');

  // 2. Follow-up parcel attributes fill remaining slots
  const step2 = interpretVoiceLocally('5 kg in a large box phone 9848011223 fragile keep dry', {
    activePage: 'transport',
    activeWorkflow: 'parcel',
  });
  assert.equal(step2.actions[0].type, 'SET_FIELDS');
  assert.equal(step2.actions[0].fields.weightKg, '5');
  assert.equal(step2.actions[0].fields.size, 'LARGE');
  assert.equal(step2.actions[0].fields.receiverPhone, '9848011223');
  assert.match(step2.actions[0].fields.handlingNotes, /Fragile/i);

  // 3. Focused field injection overrides generic fallback
  const focused = interpretVoiceLocally('Biyyam', {
    activePage: 'transport',
    lastFocusedField: { id: 'pcl-name', form: 'parcel', fieldKey: 'parcelName', label: 'Parcel Name' },
  });
  assert.equal(focused.actions[0].type, 'SET_FIELDS');
  assert.equal(focused.actions[0].targetForm, 'parcel');
  assert.equal(focused.actions[0].fields.parcelName, 'Rice');

  // 4. Incomplete parcel submission NEVER triggers REQUEST_CONFIRMATION
  const incompleteSubmit = interpretVoiceLocally('Submit parcel', {
    activePage: 'transport',
    drafts: { parcel: { parcelName: 'Rice', weightKg: '5', pickupLocation: 'Mangalagiri', destinationLocation: 'Tenali', receiverName: '', receiverPhone: '' } },
  });
  assert.equal(incompleteSubmit.needsClarification, true);
  assert.ok(!incompleteSubmit.actions.some((a) => a.type === 'REQUEST_CONFIRMATION'));

  // 5. Complete parcel submission triggers REQUEST_CONFIRMATION
  const completeSubmit = interpretVoiceLocally('Submit parcel', {
    activePage: 'transport',
    drafts: {
      parcel: {
        parcelName: 'Rice',
        weightKg: '5',
        size: 'LARGE',
        pickupLocation: 'Mangalagiri',
        destinationLocation: 'Tenali',
        receiverName: 'Ramesh',
        receiverPhone: '9848011223',
      },
    },
  });
  assert.equal(completeSubmit.actions[0].type, 'REQUEST_CONFIRMATION');
  assert.equal(completeSubmit.actions[0].operation, 'submit_parcel');

  // 6. Escalation to Gemini remote interpreter on low-confidence natural utterance & graceful fallback
  const remotePlan = await interpretNaturalVoice({
    transcript: 'Can you help arrange a farmer tool purchase?',
    language: 'en',
    uiContext: { activePage: 'home' },
    interpretRemote: async () => ({
      plan: {
        actions: [{ type: 'NAVIGATE', page: 'marketplace', tab: 'buyer' }, { type: 'FILTER_CATEGORY', category: 'Farm Equipment' }],
        reply: 'Showing Farm Equipment on Marketplace.',
        replyTe: 'వ్యవసాయ పరికరాలను చూపిస్తున్నాను.',
        needsClarification: false,
      },
    }),
  });
  assert.equal(remotePlan.source, 'gemini');
  assert.equal(remotePlan.actions[0].page, 'marketplace');

  const fallbackPlan = await interpretNaturalVoice({
    transcript: 'Something ambiguous here',
    language: 'en',
    uiContext: { activePage: 'home' },
    interpretRemote: async () => {
      const err = new Error('Quota exhausted');
      err.status = 429;
      err.code = 'QUOTA_EXCEEDED';
      throw err;
    },
  });
  assert.equal(fallbackPlan.source, 'local');
  assert.equal(fallbackPlan.needsClarification, true);
  assert.equal(fallbackPlan.aiUnavailable, true);
  assert.equal(fallbackPlan.aiErrorCode, 'QUOTA_EXCEEDED');
  assert.match(fallbackPlan.reply, /exhausted/i);

  // 7. Conversational & Tenglish utterances ("Hello, I want rice.", "Rice kavali daggatalo unna sellers chupinchu") & corrections escalate to Gemini
  const escalatedTranscripts = [];
  await interpretNaturalVoice({
    transcript: 'Hello, I want rice.',
    language: 'en',
    uiContext: { activePage: 'home' },
    interpretRemote: async ({ transcript }) => {
      escalatedTranscripts.push(transcript);
      return {
        plan: {
          actions: [
            { type: 'NAVIGATE', page: 'marketplace', tab: 'buyer' },
            { type: 'SEARCH_PRODUCTS', query: 'rice' },
          ],
          reply: 'Showing rice sellers nearby.',
          replyTe: 'బియ్యం విక్రేతలను చూపిస్తున్నాను.',
          needsClarification: false,
        },
      };
    },
  });
  await interpretNaturalVoice({
    transcript: 'Rice kavali daggatalo unna sellers chupinchu',
    language: 'te',
    uiContext: { activePage: 'home' },
    interpretRemote: async ({ transcript }) => {
      escalatedTranscripts.push(transcript);
      return {
        plan: {
          actions: [
            { type: 'NAVIGATE', page: 'marketplace', tab: 'buyer' },
            { type: 'SEARCH_PRODUCTS', query: 'rice' },
          ],
          reply: 'Finding nearby rice sellers.',
          replyTe: 'దగ్గరలోని బియ్యం విక్రేతలను చూపిస్తున్నాను.',
          needsClarification: false,
        },
      };
    },
  });
  await interpretNaturalVoice({
    transcript: 'Actually make it 3 kg instead',
    language: 'en',
    uiContext: { activePage: 'transport', activeWorkflow: 'parcel' },
    conversationHistory: [{ role: 'user', text: 'Send 5 kg rice to Tenali' }],
    interpretRemote: async ({ transcript }) => {
      escalatedTranscripts.push(transcript);
      return {
        plan: {
          actions: [{ type: 'SET_FIELDS', targetForm: 'parcel', fields: { weightKg: '3' } }],
          reply: 'Updated weight to 3 kg.',
          replyTe: 'బరువును 3 కిలోలకు మార్చాను.',
          needsClarification: false,
        },
      };
    },
  });
  // 8. "hello open request page" works with both direct local navigation and graceful fallback
  const helloReqLocal = parseVoiceCommand('hello open request page');
  assert.equal(helloReqLocal.type, 'NAVIGATE');
  assert.equal(helloReqLocal.payload.page, 'activity');
  assert.equal(helloReqLocal.isDirectNavigation, true);

  // When remote is unavailable or local matches directly, interpretNaturalVoice navigates without error
  const helloReqFallback = await interpretNaturalVoice({
    transcript: 'hello open request page',
    language: 'en',
    uiContext: { activePage: 'home' },
    interpretRemote: async () => {
      const err = new Error('503 Service Unavailable');
      err.status = 503;
      err.code = 'GEMINI_NOT_CONFIGURED';
      throw err;
    },
  });
  assert.ok(['local', 'local_fallback'].includes(helloReqFallback.source));
  assert.equal(helloReqFallback.actions[0].type, 'NAVIGATE');
  assert.equal(helloReqFallback.actions[0].page, 'activity');
  assert.equal(helloReqFallback.needsClarification, false);
  assert.equal(Boolean(helloReqFallback.aiUnavailable), false);

  // When remote returns structured action JSON directly (top-level actions array)
  const helloReqDirectRemote = await interpretNaturalVoice({
    transcript: 'I wonder if you could open request page now',
    language: 'en',
    uiContext: { activePage: 'home' },
    interpretRemote: async () => ({
      actions: [{ type: 'NAVIGATE', page: 'activity' }],
      reply: 'Opening Orders & Requests.',
      replyTe: 'ఆర్డర్లు మరియు అభ్యర్థనలు తెరుస్తున్నాను.',
      needsClarification: false,
    }),
  });
  assert.equal(helloReqDirectRemote.source, 'gemini');
  assert.equal(helloReqDirectRemote.actions[0].page, 'activity');
  assert.equal(helloReqDirectRemote.needsClarification, false);
});

test('Intent-over-dictation priority: Driver Route Origin focus never swallows product search, parcel, or navigation intents', () => {
  const driverFocusedOrigin = {
    activePage: 'driver',
    lastFocusedField: { id: 'drv-origin', form: 'driver_route', fieldKey: 'origin', label: 'Route Origin' },
  };

  // 1. Main scenario: "I want rice. Find nearby sellers." on Driver page with Route Origin focused
  const ricePlan = interpretVoiceLocally('I want rice. Find nearby sellers.', driverFocusedOrigin);
  assert.equal(ricePlan.actions[0].type, 'NAVIGATE');
  assert.equal(ricePlan.actions[0].page, 'marketplace');
  assert.equal(ricePlan.actions[0].tab, 'buyer');
  assert.equal(ricePlan.actions[1].type, 'SEARCH_PRODUCTS');
  assert.equal(ricePlan.actions[1].query, 'Rice');

  // 2. Short dictation into focused Route Origin updates origin cleanly
  const shortDictation = interpretVoiceLocally('Tenali', driverFocusedOrigin);
  assert.equal(shortDictation.actions.length, 1);
  assert.equal(shortDictation.actions[0].type, 'SET_FIELDS');
  assert.equal(shortDictation.actions[0].targetForm, 'driver_route');
  assert.equal(shortDictation.actions[0].fields.origin, 'Tenali');

  // 3. Explicit field command updates Route Origin even when another field (or none) is focused
  const explicitOrigin = interpretVoiceLocally('Put Tenali as route origin', {
    activePage: 'driver',
    lastFocusedField: { id: 'drv-dest', form: 'driver_route', fieldKey: 'destination', label: 'Route Destination' },
  });
  assert.equal(explicitOrigin.actions[0].type, 'SET_FIELDS');
  assert.equal(explicitOrigin.actions[0].targetForm, 'driver_route');
  assert.equal(explicitOrigin.actions[0].fields.origin, 'Tenali');

  // 4. Vegetables search strips nearby/filler words
  const vegPlan = interpretVoiceLocally('I want to buy vegetables nearby.', driverFocusedOrigin);
  assert.equal(vegPlan.actions[0].type, 'NAVIGATE');
  assert.equal(vegPlan.actions[0].page, 'marketplace');
  assert.equal(vegPlan.actions[1].type, 'SEARCH_PRODUCTS');
  assert.equal(vegPlan.actions[1].query, 'Vegetables');

  // 5. Open Marketplace + search compound phrase
  const openAndSearch = interpretVoiceLocally('Open Marketplace and search for rice', { activePage: 'shopping' });
  assert.equal(openAndSearch.actions[0].type, 'NAVIGATE');
  assert.equal(openAndSearch.actions[0].page, 'marketplace');
  assert.equal(openAndSearch.actions[1].type, 'SEARCH_PRODUCTS');
  assert.equal(openAndSearch.actions[1].query, 'Rice');

  // 6. Parcel intent while Driver origin is focused still opens Transport
  const parcelPlan = interpretVoiceLocally('I want to send a parcel', driverFocusedOrigin);
  assert.equal(parcelPlan.actions[0].type, 'NAVIGATE');
  assert.equal(parcelPlan.actions[0].page, 'transport');

  // 7. Telugu & Tenglish natural product search expressions
  assert.equal(extractMarketplaceSearchQuery('బియ్యం కావాలి'), 'Rice');
  assert.equal(extractMarketplaceSearchQuery('Rice kavali daggatalo unna sellers chupinchu'), 'Rice');
  assert.equal(extractMarketplaceSearchQuery('నాకు బియ్యం కావాలి దగ్గరలో అమ్మేవారు ఎవరు'), 'Rice');
  assert.equal(extractMarketplaceSearchQuery('Find chillies nearby'), 'Chillies');
  assert.equal(extractMarketplaceSearchQuery('I want to send a parcel'), '');

  // 8. Stale focused field from Driver page is ignored on Home page
  const staleFocus = interpretVoiceLocally('Tenali', {
    activePage: 'home',
    lastFocusedField: { id: 'drv-origin', form: 'driver_route', fieldKey: 'origin', label: 'Route Origin' },
  });
  assert.ok(!staleFocus.actions.some((a) => a.type === 'SET_FIELDS'));
});

test('Saved user location resolution uses profile/default address and never treats Unassigned as valid', () => {
  const sureshProfile = {
    id: 'user_suresh',
    village: 'Tenali',
    mandal: 'Tenali',
    district: 'Guntur',
    state: 'Andhra Pradesh',
    savedAddresses: [
      { id: 'addr_1', village: 'Tenali', mandal: 'Tenali', district: 'Guntur', state: 'Andhra Pradesh', isDefault: true },
    ],
  };

  assert.deepEqual(syncProfileBuyerLocation(sureshProfile), {
    state: 'Andhra Pradesh',
    district: 'Guntur',
    mandal: 'Tenali',
    village: 'Tenali',
  });

  // Unassigned user profile returns EMPTY_LOCATION
  const unassignedProfile = {
    id: 'user_new',
    village: 'Unassigned',
    mandal: '',
    district: '',
    state: 'Andhra Pradesh',
    savedAddresses: [],
  };
  assert.equal(isValidLocation(syncProfileBuyerLocation(unassignedProfile)), false);
  assert.deepEqual(resolveSavedUserLocation(unassignedProfile, EMPTY_LOCATION), EMPTY_LOCATION);

  // When current buyerLocation is empty, falls back to user's saved address
  assert.equal(resolveSavedUserLocation(sureshProfile, EMPTY_LOCATION).village, 'Tenali');
});


