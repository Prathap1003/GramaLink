const { z } = require('zod');

const ALLOWED_PAGES = ['home', 'marketplace', 'shopping', 'transport', 'driver', 'activity', 'profile'];
const ALLOWED_TABS = ['buyer', 'seller', 'customer', 'driver', 'all', 'marketplace', 'shopping', 'parcels'];
const ALLOWED_MODALS = ['purchase', 'seller_info', 'location', 'shopping_confirm'];
const ALLOWED_SCOPES = ['shopping_list', 'orders', 'parcels', 'marketplace', 'driver', 'page'];
const ALLOWED_CONFIRM_OPS = [
  'submit_parcel',
  'submit_shopping',
  'submit_marketplace_order',
  'publish_product',
  'cancel_parcel',
  'cancel_shopping',
];

const FORM_FIELD_ALLOWLIST = {
  parcel: new Set([
    'parcelName',
    'description',
    'size',
    'weightKg',
    'handlingNotes',
    'pickupLocation',
    'destinationLocation',
    'receiverName',
    'receiverPhone',
  ]),
  marketplace_order: new Set(['quantity', 'dropLocation', 'notes', 'needsDriver']),
  seller_listing: new Set([
    'title',
    'titleTelugu',
    'businessName',
    'description',
    'category',
    'price',
    'unit',
    'quantity',
  ]),
  shopping: new Set([
    'title',
    'shoppingLocation',
    'deliveryLocation',
    'budgetCeiling',
    'instructions',
    'allowSubstitutions',
    'rawListText',
  ]),
  driver_route: new Set(['origin', 'destination', 'vehicleType', 'serviceType', 'includeAll']),
  profile: new Set(['name', 'phone', 'preferredLanguage', 'village', 'mandal', 'district', 'state']),
};

const PAGE_NORMALIZATION_MAP = {
  home: 'home',
  marketplace: 'marketplace',
  market: 'marketplace',
  shop: 'marketplace',
  shopping_cart: 'marketplace',
  products: 'marketplace',
  shopping: 'shopping',
  'shopping assistance': 'shopping',
  shopping_assistance: 'shopping',
  assistance: 'shopping',
  list: 'shopping',
  groceries: 'shopping',
  transport: 'transport',
  parcel: 'transport',
  parcels: 'transport',
  courier: 'transport',
  driver: 'driver',
  routes: 'driver',
  route: 'driver',
  activity: 'activity',
  orders: 'activity',
  order: 'activity',
  requests: 'activity',
  request: 'activity',
  'request page': 'activity',
  'requests page': 'activity',
  history: 'activity',
  my_orders: 'activity',
  my_requests: 'activity',
  tracking: 'activity',
  profile: 'profile',
  account: 'profile',
  settings: 'profile',
  addresses: 'profile',
};

const TAB_NORMALIZATION_MAP = {
  buyer: 'buyer',
  seller: 'seller',
  customer: 'customer',
  driver: 'driver',
  all: 'all',
  marketplace: 'marketplace',
  shopping: 'shopping',
  parcels: 'parcels',
  parcel: 'parcels',
  orders: 'marketplace',
  requests: 'all',
};

function extractJsonObject(rawText) {
  if (!rawText || typeof rawText !== 'string') return null;
  const trimmed = rawText.trim();
  const cleaned = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch (_) {
    // Search for outermost { ... }
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
      } catch (_) {
        // Continue to array check
      }
    }
    // Search for outermost [ ... ]
    const firstBracket = cleaned.indexOf('[');
    const lastBracket = cleaned.lastIndexOf(']');
    if (firstBracket !== -1 && lastBracket > firstBracket) {
      try {
        return JSON.parse(cleaned.slice(firstBracket, lastBracket + 1));
      } catch (_) {
        // Continue
      }
    }
  }
  return null;
}

const interpretRequestSchema = z
  .object({
    transcript: z.string().trim().max(600).optional(),
    text: z.string().trim().max(600).optional(),
    prompt: z.string().trim().max(600).optional(),
    message: z.string().trim().max(600).optional(),
    language: z.enum(['en', 'te']).optional().default('en'),
    uiContext: z
      .object({
        activePage: z.string().optional().default('home'),
        activeTab: z.string().optional().default(''),
        openModal: z.string().optional().default(''),
        activeWorkflow: z.string().optional().default(''),
        lastFocusedField: z
          .object({
            id: z.string().optional(),
            form: z.string().optional(),
            fieldKey: z.string().optional(),
            label: z.string().optional(),
            type: z.string().optional(),
          })
          .nullable()
          .optional(),
        drafts: z.record(z.string(), z.unknown()).optional(),
        buyerLocation: z
          .object({
            village: z.string().optional(),
            mandal: z.string().optional(),
            district: z.string().optional(),
            state: z.string().optional(),
          })
          .optional(),
        availableActions: z.array(z.string()).max(30).optional(),
        availableProducts: z
          .array(
            z.object({
              id: z.string(),
              title: z.string(),
              category: z.string().optional(),
              price: z.number().optional(),
              unit: z.string().optional(),
            })
          )
          .max(40)
          .optional(),
        summaryCounts: z.record(z.string(), z.unknown()).optional(),
      })
      .optional()
      .default({}),
    conversationHistory: z
      .array(
        z.object({
          role: z.enum(['user', 'assistant']),
          text: z.string().max(400),
        })
      )
      .max(8)
      .optional()
      .default([]),
  })
  .transform((data) => ({
    ...data,
    transcript: (data.transcript || data.text || data.prompt || data.message || '').trim(),
  }))
  .refine((data) => data.transcript.length > 0, {
    message: 'Transcript is required',
    path: ['transcript'],
  });

function sanitizeFieldValue(form, key, rawVal) {
  if (rawVal === undefined || rawVal === null) return undefined;
  if (form === 'parcel' && key === 'size') {
    const upper = String(rawVal).trim().toUpperCase();
    return ['SMALL', 'MEDIUM', 'LARGE', 'BULK'].includes(upper) ? upper : undefined;
  }
  if (
    (form === 'parcel' && key === 'weightKg') ||
    (form === 'marketplace_order' && key === 'quantity') ||
    (form === 'seller_listing' && (key === 'price' || key === 'quantity')) ||
    (form === 'shopping' && key === 'budgetCeiling')
  ) {
    const num = Number(rawVal);
    return Number.isFinite(num) && num >= 0 ? String(num) : undefined;
  }
  if (
    (form === 'marketplace_order' && key === 'needsDriver') ||
    (form === 'shopping' && key === 'allowSubstitutions') ||
    (form === 'driver_route' && key === 'includeAll')
  ) {
    if (typeof rawVal === 'boolean') return rawVal;
    return String(rawVal).toLowerCase() === 'true';
  }
  if (form === 'profile' && key === 'preferredLanguage') {
    const lower = String(rawVal).toLowerCase();
    if (lower.startsWith('te')) return 'te';
    if (lower.startsWith('en')) return 'en';
    return undefined;
  }
  return String(rawVal).trim().slice(0, 300);
}

function sanitizeVoicePlan(rawPlan, uiContext = {}) {
  const safeActions = [];

  // Extract raw actions whether provided as array, singular action, or top-level action
  let rawActions = [];
  if (Array.isArray(rawPlan?.actions)) {
    rawActions = rawPlan.actions;
  } else if (rawPlan?.action && typeof rawPlan.action === 'object') {
    rawActions = [rawPlan.action];
  } else if (Array.isArray(rawPlan)) {
    rawActions = rawPlan;
  } else if (rawPlan?.type) {
    rawActions = [rawPlan];
  }
  rawActions = rawActions.slice(0, 6);

  for (const act of rawActions) {
    if (!act || typeof act !== 'object') continue;
    const type = String(act.type || '').toUpperCase();

    if (type === 'NAVIGATE') {
      const rawPage = String(act.page || '')
        .toLowerCase()
        .trim();
      const normalizedPage =
        PAGE_NORMALIZATION_MAP[rawPage] ||
        PAGE_NORMALIZATION_MAP[rawPage.replace(/[\s_-]+/g, '_')] ||
        PAGE_NORMALIZATION_MAP[rawPage.replace(/\s+(?:page|screen|view)$/i, '')] ||
        rawPage;

      if (ALLOWED_PAGES.includes(normalizedPage)) {
        const rawTab = act.tab ? String(act.tab).toLowerCase().trim() : undefined;
        const normalizedTab = rawTab ? TAB_NORMALIZATION_MAP[rawTab] || rawTab : undefined;
        safeActions.push({
          type: 'NAVIGATE',
          page: normalizedPage,
          ...(normalizedTab && ALLOWED_TABS.includes(normalizedTab) ? { tab: normalizedTab } : {}),
        });
      }
    } else if (type === 'NAVIGATE_BACK') {
      safeActions.push({ type: 'NAVIGATE_BACK' });
    } else if (type === 'SWITCH_TAB') {
      const rawTab = String(act.tab || '').toLowerCase().trim();
      const normalizedTab = TAB_NORMALIZATION_MAP[rawTab] || rawTab;
      if (ALLOWED_TABS.includes(normalizedTab)) {
        safeActions.push({ type: 'SWITCH_TAB', tab: normalizedTab });
      }
    } else if (type === 'OPEN_MODAL') {
      const modal = String(act.modal || '').toLowerCase().trim();
      if (ALLOWED_MODALS.includes(modal)) {
        safeActions.push({
          type: 'OPEN_MODAL',
          modal,
          ...(act.productQuery ? { productQuery: String(act.productQuery).trim().slice(0, 120) } : {}),
        });
      }
    } else if (type === 'CLOSE_MODAL') {
      safeActions.push({ type: 'CLOSE_MODAL' });
    } else if (type === 'SEARCH_PRODUCTS') {
      safeActions.push({
        type: 'SEARCH_PRODUCTS',
        query: String(act.query || '').trim().slice(0, 120),
        ...(act.category ? { category: String(act.category).trim().slice(0, 80) } : {}),
      });
    } else if (type === 'FILTER_CATEGORY') {
      safeActions.push({
        type: 'FILTER_CATEGORY',
        category: String(act.category || 'All').trim().slice(0, 80),
      });
    } else if (type === 'SET_FIELDS') {
      let targetForm = String(act.targetForm || '').toLowerCase().trim();
      if (targetForm === 'focused' && uiContext?.lastFocusedField?.form) {
        targetForm = String(uiContext.lastFocusedField.form).toLowerCase();
      }
      const allowlist = FORM_FIELD_ALLOWLIST[targetForm];
      if (!allowlist) continue;

      const entries = Array.isArray(act.fields)
        ? act.fields
        : act.fields && typeof act.fields === 'object'
          ? Object.entries(act.fields).map(([key, value]) => ({ key, value }))
          : [];

      const sanitizedFields = {};
      for (const entry of entries) {
        const key = String(entry?.key || '').trim();
        if (!allowlist.has(key)) continue;
        const cleanVal = sanitizeFieldValue(targetForm, key, entry.value);
        if (cleanVal !== undefined) {
          sanitizedFields[key] = cleanVal;
        }
      }
      if (Object.keys(sanitizedFields).length > 0) {
        safeActions.push({
          type: 'SET_FIELDS',
          targetForm,
          fields: sanitizedFields,
        });
      }
    } else if (type === 'ADD_SHOPPING_ITEM') {
      const name = String(act.name || '').trim().slice(0, 140);
      if (name) {
        safeActions.push({
          type: 'ADD_SHOPPING_ITEM',
          name,
          quantity: Number(act.quantity) > 0 ? Number(act.quantity) : 1,
          unit: String(act.unit || 'unit').trim().slice(0, 30) || 'unit',
        });
      }
    } else if (type === 'UPDATE_SHOPPING_ITEM') {
      const name = String(act.name || '').trim().slice(0, 140);
      if (name) {
        safeActions.push({
          type: 'UPDATE_SHOPPING_ITEM',
          name,
          ...(Number(act.quantity) > 0 ? { quantity: Number(act.quantity) } : {}),
          ...(act.unit ? { unit: String(act.unit).trim().slice(0, 30) } : {}),
        });
      }
    } else if (type === 'REMOVE_SHOPPING_ITEM') {
      safeActions.push({
        type: 'REMOVE_SHOPPING_ITEM',
        target: act.target === 'last' ? 'last' : 'name',
        ...(act.name ? { name: String(act.name).trim().slice(0, 140) } : {}),
      });
    } else if (type === 'APPLY_DRIVER_ROUTE') {
      safeActions.push({
        type: 'APPLY_DRIVER_ROUTE',
        ...(act.origin !== undefined ? { origin: String(act.origin).trim().slice(0, 100) } : {}),
        ...(act.destination !== undefined
          ? { destination: String(act.destination).trim().slice(0, 100) }
          : {}),
        ...(act.vehicleType ? { vehicleType: String(act.vehicleType).trim().slice(0, 80) } : {}),
        ...(act.serviceType ? { serviceType: String(act.serviceType).trim().toUpperCase() } : {}),
        ...(act.includeAll !== undefined ? { includeAll: Boolean(act.includeAll) } : {}),
      });
    } else if (type === 'READ_SUMMARY') {
      const scope = String(act.scope || 'page').toLowerCase().trim();
      if (ALLOWED_SCOPES.includes(scope)) {
        safeActions.push({ type: 'READ_SUMMARY', scope });
      }
    } else if (type === 'REQUEST_CONFIRMATION') {
      const operation = String(act.operation || '').toLowerCase().trim();
      if (ALLOWED_CONFIRM_OPS.includes(operation)) {
        safeActions.push({
          type: 'REQUEST_CONFIRMATION',
          operation,
          ...(act.targetId ? { targetId: String(act.targetId).trim().slice(0, 80) } : {}),
          summary: String(act.summary || 'Confirm this action').trim().slice(0, 240),
        });
      }
    } else if (type === 'CLARIFY') {
      safeActions.push({
        type: 'CLARIFY',
        question: String(act.question || '').trim().slice(0, 240),
      });
    }
  }

  // Synthesize concise replies if the model didn't provide one
  let synthesizedReply = String(rawPlan?.reply || '').trim().slice(0, 320);
  let synthesizedReplyTe = String(rawPlan?.replyTe || '').trim().slice(0, 320);

  if (!synthesizedReply && safeActions.length > 0) {
    const first = safeActions[0];
    if (first.type === 'NAVIGATE') {
      const p = first.page;
      if (p === 'activity') {
        synthesizedReply = 'Opening Orders & Requests.';
        synthesizedReplyTe = 'ఆర్డర్లు మరియు అభ్యర్థనలు తెరుస్తున్నాను.';
      } else if (p === 'marketplace') {
        synthesizedReply = 'Opening Marketplace.';
        synthesizedReplyTe = 'మార్కెట్ పేజీ తెరుస్తున్నాను.';
      } else if (p === 'transport') {
        synthesizedReply = 'Opening Transport.';
        synthesizedReplyTe = 'రవాణా పేజీ తెరుస్తున్నాను.';
      } else if (p === 'shopping') {
        synthesizedReply = 'Opening Shopping Assistance.';
        synthesizedReplyTe = 'షాపింగ్ సహాయ పేజీ తెరుస్తున్నాను.';
      } else if (p === 'driver') {
        synthesizedReply = 'Opening Driver Network.';
        synthesizedReplyTe = 'డ్రైవర్ నెట్‌వర్క్ తెరుస్తున్నాను.';
      } else if (p === 'profile') {
        synthesizedReply = 'Opening Profile.';
        synthesizedReplyTe = 'ప్రొఫైల్ పేజీ తెరుస్తున్నాను.';
      } else {
        synthesizedReply = 'Opening Home.';
        synthesizedReplyTe = 'హోమ్ పేజీ తెరుస్తున్నాను.';
      }
    } else if (first.type === 'NAVIGATE_BACK') {
      synthesizedReply = 'Going back.';
      synthesizedReplyTe = 'వెనక్కి వెళ్తున్నాను.';
    } else {
      synthesizedReply = 'Action completed.';
      synthesizedReplyTe = 'పూర్తయింది.';
    }
  }

  return {
    actions: safeActions,
    reply: synthesizedReply,
    replyTe: synthesizedReplyTe,
    needsClarification: Boolean(rawPlan?.needsClarification) || safeActions.length === 0,
    workflow: String(rawPlan?.workflow || uiContext?.activeWorkflow || '').trim().slice(0, 40),
  };
}

async function interpretVoiceWithGemini({
  transcript,
  language = 'en',
  uiContext = {},
  conversationHistory = [],
  geminiClient,
  apiKey,
}) {
  const { Type, ThinkingLevel } = require('@google/genai');
  const { getGeminiClient, callGeminiWithRetry } = require('./geminiClient');
  const env = require('../config/env');
  const ai = getGeminiClient({ apiKey, customClient: geminiClient });

  const systemPrompt = [
    'You are the built-in conversational AI voice assistant for GramaLink, a bilingual (English, Telugu, mixed Tenglish) rural commerce, shopping assistance, parcel transport, and driver route web application.',
    'Understand unrestricted human speech naturally — including informal phrasing, greetings mixed with requests (e.g. "hello open request page" or "hi show marketplace"), Telugu script, Romanized Telugu (Tenglish), minor grammatical errors, speech-to-text typos, follow-up statements, and mid-flow corrections.',
    'NEVER instruct users to repeat memorized or example command phrases.',
    'App Structure & Page Mapping:',
    '- home: Home page',
    '- marketplace (tabs: buyer, seller): Local marketplace, buying/selling goods',
    '- shopping (tabs: customer, driver): Shopping assistance, grocery lists',
    '- transport: Parcel and courier transportation',
    '- driver: Driver route board, ride/trip claims',
    '- activity: Orders & Requests page (all user orders, purchase requests, parcel dispatches, and shopping requests are viewed here)',
    '- profile: User settings, language preference, and addresses',
    '',
    'CRITICAL NAVIGATION RULES:',
    '- "request", "requests", "request page", "orders", "order history", "tracking" -> page: "activity"',
    '- "marketplace", "market", "shop", "products" -> page: "marketplace"',
    '- "shopping", "shopping assistance", "groceries" -> page: "shopping"',
    '- "transport", "parcel", "parcels", "courier" -> page: "transport"',
    '- "driver", "route board" -> page: "driver"',
    '- "profile", "account", "settings" -> page: "profile"',
    '- "home" -> page: "home"',
    '- For navigation commands (e.g. "hello open request page", "go to transport", "market open cheyyi"), IMMEDIATELY emit NAVIGATE with needsClarification: false. Never ask confirmation for navigation.',
    '',
    'Forms & allowed field keys for SET_FIELDS:',
    '- parcel (on transport): parcelName, description, size (SMALL|MEDIUM|LARGE|BULK), weightKg, handlingNotes, pickupLocation, destinationLocation, receiverName, receiverPhone',
    '- marketplace_order (modal on marketplace): quantity, dropLocation, notes, needsDriver',
    '- seller_listing (marketplace seller tab): title, titleTelugu, businessName, description, category, price, unit, quantity',
    '- shopping (shopping customer tab): title, shoppingLocation, deliveryLocation, budgetCeiling, instructions, allowSubstitutions, rawListText',
    '- driver_route (on driver): origin, destination, vehicleType, serviceType (ALL|MARKETPLACE|SHOPPING|PARCEL), includeAll',
    '- profile (on profile): name, phone, preferredLanguage (en|te), village, mandal, district, state',
    '',
    'Reasoning Rules:',
    '- If the user expresses interest in finding/buying goods casually (e.g. "Hello, I want rice." or "Rice kavali daggatalo unna sellers chupinchu"), emit NAVIGATE (page: "marketplace", tab: "buyer") and SEARCH_PRODUCTS with the normalized product term (e.g. "rice").',
    '- If the user wants to send/courier/deliver something to someone (e.g. "I want to send something to my friend"), emit NAVIGATE (page: "transport") and SET_FIELDS (targetForm: "parcel") for any details already mentioned. Never ask again for fields already populated in uiContext.drafts.parcel.',
    '- For follow-up corrections ("Actually make it 3 kg", "Change destination to Guntur"), emit SET_FIELDS updating only the changed fields in the active workflow.',
    '- If uiContext.lastFocusedField is set and the user provides a direct field value without requesting a different page/action, apply SET_FIELDS to that focused form field.',
    '- Never emit REQUEST_CONFIRMATION for incomplete required fields. If user wants to submit and required fields are missing, tell them concisely what is still needed.',
    '- Only emit REQUEST_CONFIRMATION when the user explicitly requests final submission/publish/cancellation AND required details are present.',
    '- Always provide concise natural responses in both reply (English) and replyTe (Telugu).',
  ].join('\n');

  const userPayload = JSON.stringify({
    transcript,
    preferredLanguage: language,
    uiContext,
    conversationHistory,
  });

  const config = {
    responseMimeType: 'application/json',
    ...(ThinkingLevel?.LOW ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        reply: { type: Type.STRING, description: 'Short friendly English assistant reply' },
        replyTe: { type: Type.STRING, description: 'Short friendly Telugu assistant reply' },
        needsClarification: { type: Type.BOOLEAN },
        workflow: {
          type: Type.STRING,
          description: 'parcel | shopping | marketplace_order | seller_listing | driver_route | none',
        },
        actions: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              type: {
                type: Type.STRING,
                description:
                  'NAVIGATE | NAVIGATE_BACK | SWITCH_TAB | OPEN_MODAL | CLOSE_MODAL | SEARCH_PRODUCTS | FILTER_CATEGORY | SET_FIELDS | ADD_SHOPPING_ITEM | UPDATE_SHOPPING_ITEM | REMOVE_SHOPPING_ITEM | APPLY_DRIVER_ROUTE | READ_SUMMARY | REQUEST_CONFIRMATION | CLARIFY',
              },
              page: { type: Type.STRING },
              tab: { type: Type.STRING },
              modal: { type: Type.STRING },
              productQuery: { type: Type.STRING },
              query: { type: Type.STRING },
              category: { type: Type.STRING },
              targetForm: { type: Type.STRING },
              fields: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    key: { type: Type.STRING },
                    value: { type: Type.STRING },
                  },
                  required: ['key', 'value'],
                },
              },
              name: { type: Type.STRING },
              quantity: { type: Type.NUMBER },
              unit: { type: Type.STRING },
              target: { type: Type.STRING },
              origin: { type: Type.STRING },
              destination: { type: Type.STRING },
              vehicleType: { type: Type.STRING },
              serviceType: { type: Type.STRING },
              includeAll: { type: Type.BOOLEAN },
              scope: { type: Type.STRING },
              operation: { type: Type.STRING },
              targetId: { type: Type.STRING },
              summary: { type: Type.STRING },
              question: { type: Type.STRING },
            },
            required: ['type'],
          },
        },
      },
      required: ['reply', 'actions', 'needsClarification'],
    },
  };

  const modelName = env.GEMINI_MODEL || 'gemini-4-hydrogen';

  const response = await callGeminiWithRetry(() =>
    ai.models.generateContent({
      model: modelName,
      contents: [
        { role: 'user', parts: [{ text: `${systemPrompt}\n\nINPUT CONTEXT:\n${userPayload}` }] },
      ],
      config,
    })
  );

  const rawText = String(response?.text || '');
  const parsed = extractJsonObject(rawText);

  if (!parsed || typeof parsed !== 'object') {
    const parseErr = new Error('AI returned an unexpected response format.');
    parseErr.statusCode = 502;
    parseErr.code = 'GEMINI_INVALID_RESPONSE';
    throw parseErr;
  }

  return sanitizeVoicePlan(parsed, uiContext);
}

module.exports = {
  interpretRequestSchema,
  sanitizeVoicePlan,
  interpretVoiceWithGemini,
};
