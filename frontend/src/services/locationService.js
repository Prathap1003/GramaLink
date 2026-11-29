// ===========================================================================
// GramaLink — locationService.js
// DEMONSTRATION DATA — covers selected districts in Andhra Pradesh & Telangana.
// This is NOT a complete or officially verified Indian village dataset.
// Replace with official API (e.g., India's LGD API or India Post Pincode API)
// for production deployment.
// ===========================================================================

export const LOCATION_DATA = {
  'Andhra Pradesh': {
    Guntur: {
      Tenali: ['Tenali', 'Kolluru', 'Duggirala', 'Vemuru', 'Repalle'],
      Mangalagiri: ['Mangalagiri', 'Tadepalle', 'Thulluru', 'Nuzividu'],
      Guntur: ['Guntur', 'Narasaraopet', 'Bapatla', 'Ponnur'],
      Sattenapalle: ['Sattenapalle', 'Piduguralla', 'Macherla'],
    },
    Kurnool: {
      Nandyal: ['Nandyal', 'Sirvel', 'Dhone', 'Allagadda'],
      Kurnool: ['Kurnool', 'Adoni', 'Yemmiganur', 'Gudur'],
      'Pattikonda': ['Pattikonda', 'Koilkuntla', 'Alur'],
    },
    Krishna: {
      Vijayawada: ['Vijayawada', 'Ibrahimpatnam', 'Gannavaram'],
      Machilipatnam: ['Machilipatnam', 'Gudivada', 'Vuyyuru'],
      Nuzvid: ['Nuzvid', 'Nandigama', 'Jaggayyapeta'],
    },
    'West Godavari': {
      Bhimavaram: ['Bhimavaram', 'Narsapur', 'Palakol'],
      Eluru: ['Eluru', 'Kovvur', 'Tanuku'],
    },
    'East Godavari': {
      Rajahmundry: ['Rajahmundry', 'Ramachandrapuram', 'Amalapuram'],
      Kakinada: ['Kakinada', 'Pithapuram', 'Samarlakota'],
    },
    Prakasam: {
      Ongole: ['Ongole', 'Kandukur', 'Chirala'],
      Markapur: ['Markapur', 'Giddalur', 'Podili'],
    },
    Nellore: {
      Nellore: ['Nellore', 'Kavali', 'Gudur'],
      Atmakur: ['Atmakur', 'Podalakur', 'Sydapuram'],
    },
  },
  Telangana: {
    Hyderabad: {
      Secunderabad: ['Secunderabad', 'Trimulgherry', 'Malkajgiri'],
      Hyderabad: ['Hyderabad', 'Kukatpally', 'Madhapur', 'Miyapur'],
      LB_Nagar: ['LB Nagar', 'Saroor Nagar', 'Vanasthalipuram'],
    },
    Warangal: {
      Warangal: ['Warangal', 'Hanamkonda', 'Kazipet'],
      Narsampet: ['Narsampet', 'Rayaparthy', 'Regonda'],
      Jangaon: ['Jangaon', 'Devaruppula', 'Palakurthi'],
    },
    Khammam: {
      Khammam: ['Khammam', 'Wyra', 'Madhira'],
      Kothagudem: ['Kothagudem', 'Palvoncha', 'Bhadrachalam'],
    },
    Nalgonda: {
      Nalgonda: ['Nalgonda', 'Suryapet', 'Miryalaguda'],
      Bhongir: ['Bhongir', 'Ramannapeta', 'Mothkur'],
    },
    Mahbubnagar: {
      Mahbubnagar: ['Mahbubnagar', 'Jadcherla', 'Narayanpet'],
      Wanaparthy: ['Wanaparthy', 'Atmakur', 'Makthal'],
    },
  },
};

/** Returns all state names */
export const STATES = Object.keys(LOCATION_DATA);

/** Returns district names for a given state, or [] if none */
export function getDistricts(state) {
  return state ? Object.keys(LOCATION_DATA[state] || {}) : [];
}

/** Returns mandal names for a given state + district, or [] */
export function getMandals(state, district) {
  if (!state || !district) return [];
  return Object.keys((LOCATION_DATA[state] || {})[district] || {});
}

/** Returns village names for a given state + district + mandal, or [] */
export function getVillages(state, district, mandal) {
  if (!state || !district || !mandal) return [];
  return ((LOCATION_DATA[state] || {})[district] || {})[mandal] || [];
}

/**
 * Convert structured location to a short display string.
 * Falls back gracefully if fields are missing.
 * Example output: "Tenali"
 */
export function locationToString(loc) {
  if (!loc) return '';
  return loc.village || loc.mandal || loc.district || loc.state || '';
}

/**
 * Convert structured location to a full label string.
 * Example output: "Tenali, Guntur, Andhra Pradesh"
 */
export function locationToFullLabel(loc) {
  if (!loc) return '';
  return [loc.village, loc.mandal, loc.district, loc.state]
    .filter((part, idx, arr) => Boolean(part) && arr.indexOf(part) === idx)
    .join(', ');
}

/** Empty/blank location object constant */
export const EMPTY_LOCATION = { state: '', district: '', mandal: '', village: '' };

/** Default seller location for demonstration */
export const DEFAULT_SELLER_LOCATION = {
  state: 'Andhra Pradesh',
  district: 'Guntur',
  mandal: 'Tenali',
  village: 'Tenali',
};

/** Default buyer location for demonstration */
export const DEFAULT_BUYER_LOCATION = {
  state: 'Andhra Pradesh',
  district: 'Guntur',
  mandal: 'Guntur',
  village: 'Guntur',
};
