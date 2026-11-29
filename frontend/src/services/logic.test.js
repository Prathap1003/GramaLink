import test from 'node:test';
import assert from 'node:assert/strict';
import { parseVoiceCommand } from './voiceService.js';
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
