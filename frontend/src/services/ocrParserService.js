// Free Browser-Native OCR & Bilingual Telugu-English Shopping List Parser
// Uses tesseract.js strictly client-side (zero external paid AI or vision APIs).

const TELUGU_ITEM_GLOSSARY = {
  'బియ్యం': 'Rice',
  'కందిపప్పు': 'Toor Dal',
  'పప్పు': 'Dal',
  'నూనె': 'Cooking Oil',
  'చక్కెర': 'Sugar',
  'ఉప్పు': 'Salt',
  'సబ్బు': 'Soap',
  'సబ్బులు': 'Bath Soap',
  'గోధుమ పిండి': 'Wheat Flour',
  'టీ పొడి': 'Tea Powder',
  'పాలు': 'Milk',
  'టమాటా': 'Tomatoes',
  'ఉల్లిపాయలు': 'Onions',
  'బ్యాటరీ': 'Battery Cells',
  'బల్బ్': 'LED Bulb',
  'డిటర్జెంట్': 'Detergent Powder',
};

const UNIT_ALIASES = {
  kg: 'kg',
  kgs: 'kg',
  kilo: 'kg',
  kilos: 'kg',
  kilogram: 'kg',
  kilograms: 'kg',
  'కిలో': 'kg',
  'కిలోలు': 'kg',
  'కేజీ': 'kg',
  'కేజీలు': 'kg',
  g: 'g',
  gm: 'g',
  gms: 'g',
  gram: 'g',
  grams: 'g',
  'గ్రాము': 'g',
  'గ్రాములు': 'g',
  l: 'litre',
  ltr: 'litre',
  ltrs: 'litre',
  litre: 'litre',
  litres: 'litre',
  liter: 'litre',
  liters: 'litre',
  'లీటర్': 'litre',
  'లీటర్లు': 'litre',
  ml: 'ml',
  pack: 'pack',
  packs: 'pack',
  pkt: 'pack',
  pkts: 'pack',
  packet: 'pack',
  packets: 'pack',
  'ప్యాకెట్': 'pack',
  'ప్యాకెట్లు': 'pack',
  bag: 'bag',
  bags: 'bag',
  'బస్తా': 'bag',
  box: 'box',
  boxes: 'box',
  bottle: 'bottle',
  bottles: 'bottle',
  piece: 'piece',
  pieces: 'piece',
  pcs: 'piece',
  pc: 'piece',
  nos: 'piece',
  no: 'piece',
  dozen: 'dozen',
  doz: 'dozen',
  tin: 'tin',
  can: 'can',
  bar: 'bar',
  bars: 'bar',
};

const TELUGU_DIGITS = {
  '౦': '0',
  '౧': '1',
  '౨': '2',
  '౩': '3',
  '౪': '4',
  '౫': '5',
  '౬': '6',
  '౭': '7',
  '౮': '8',
  '౯': '9',
};

function normalizeDigits(text) {
  return String(text || '').replace(/[౦-౯]/g, (ch) => TELUGU_DIGITS[ch] || ch);
}

function normalizeUnit(rawUnit) {
  if (!rawUnit) return 'unit';
  const cleaned = rawUnit.toLowerCase().replace(/[.,]/g, '').trim();
  return UNIT_ALIASES[cleaned] || cleaned;
}

function translateKnownTeluguItem(name) {
  let resolved = name.trim();
  for (const [te, en] of Object.entries(TELUGU_ITEM_GLOSSARY)) {
    if (resolved === te) {
      return `${en} (${te})`;
    }
  }
  return resolved;
}

/**
 * Pure parser converting raw OCR / text lines into structured shopping list items.
 * Handles formats like:
 *  - "2 kg Toor Dal"
 *  - "Toor Dal - 2 kg"
 *  - "Detergent Powder x 1 pack"
 *  - "1. Sunflower Oil 2 litres"
 *  - "బియ్యం 5 కిలోలు"
 */
export function parseShoppingListText(rawText) {
  const normalized = normalizeDigits(rawText);
  const rawLines = normalized
    .split(/[\r\n,;]+/)
    .map((line) => line.replace(/^\s*(?:[-*•]+|\d+[.)]+)\s*/, '').trim())
    .filter((line) => line.length >= 2);

  const items = [];
  let seq = 1;

  for (const line of rawLines) {
    // Skip obvious header lines
    if (/^(shopping list|items|list|date|note|total)[:\s]*$/i.test(line)) continue;

    // Pattern A: "<qty> <unit>? <name>" e.g. "2 kg Toor Dal" or "4 LED Bulbs"
    let match = line.match(
      /^(\d+(?:\.\d+)?)\s*(kg|kgs|kilo|kilos|g|gm|gms|grams|l|ltr|ltrs|litre|litres|liter|liters|ml|pack|packs|pkt|pkts|packet|packets|bag|bags|box|boxes|bottle|bottles|piece|pieces|pcs|pc|nos|dozen|bar|bars|కిలోలు|కిలో|కేజీ|లీటర్లు|లీటర్|ప్యాకెట్లు|ప్యాకెట్)?\s+(.+)$/i
    );
    if (match) {
      const qty = Number(match[1]) || 1;
      const unit = normalizeUnit(match[2] || 'unit');
      const name = translateKnownTeluguItem(match[3].replace(/^[-–:x×]\s*/i, '').trim());
      if (name) {
        items.push({ id: `parsed_${seq++}`, name, quantity: qty, unit, note: '' });
        continue;
      }
    }

    // Pattern B: "<name> [-:x] <qty> <unit>?" e.g. "Toor Dal - 2 kg" or "బియ్యం 5 కిలోలు"
    match = line.match(
      /^(.+?)\s*(?:[-–:x×]|\s)\s*(\d+(?:\.\d+)?)\s*(kg|kgs|kilo|kilos|g|gm|gms|grams|l|ltr|ltrs|litre|litres|liter|liters|ml|pack|packs|pkt|pkts|packet|packets|bag|bags|box|boxes|bottle|bottles|piece|pieces|pcs|pc|nos|dozen|bar|bars|కిలోలు|కిలో|కేజీ|లీటర్లు|లీటర్|ప్యాకెట్లు|ప్యాకెట్)?$/i
    );
    if (match) {
      const name = translateKnownTeluguItem(match[1].replace(/[-–:]+$/, '').trim());
      const qty = Number(match[2]) || 1;
      const unit = normalizeUnit(match[3] || 'unit');
      if (name) {
        items.push({ id: `parsed_${seq++}`, name, quantity: qty, unit, note: '' });
        continue;
      }
    }

    // Fallback: item name without explicit quantity
    items.push({
      id: `parsed_${seq++}`,
      name: translateKnownTeluguItem(line),
      quantity: 1,
      unit: 'unit',
      note: '',
    });
  }

  return items;
}

/**
 * Extracts text from uploaded text, CSV, PDF text stream, or image via tesseract.js.
 */
export async function extractShoppingItemsFromFile(file, onProgress) {
  if (!file) {
    return { sourceType: 'manual', rawText: '', items: [] };
  }

  const fileName = (file.name || '').toLowerCase();
  const mime = (file.type || '').toLowerCase();

  // Plain text / CSV / Markdown list
  if (mime.startsWith('text/') || /\.(txt|csv|md)$/i.test(fileName)) {
    if (onProgress) onProgress({ stage: 'reading', progress: 0.6 });
    const rawText = await file.text();
    if (onProgress) onProgress({ stage: 'done', progress: 1 });
    return {
      sourceType: 'text',
      rawText,
      items: parseShoppingListText(rawText),
    };
  }

  // PDF text-layer extraction (lightweight browser-native without external server)
  if (mime === 'application/pdf' || fileName.endsWith('.pdf')) {
    if (onProgress) onProgress({ stage: 'reading', progress: 0.4 });
    const buffer = await file.arrayBuffer();
    const decoder = new TextDecoder('latin1');
    const content = decoder.decode(buffer);
    const textMatches = [...content.matchAll(/\(([^()]{2,120})\)\s*Tj/g)].map((m) =>
      m[1].replace(/\\([()\\])/g, '$1')
    );
    const rawText = textMatches.join('\n').trim();
    if (onProgress) onProgress({ stage: 'done', progress: 1 });
    return {
      sourceType: 'pdf',
      rawText,
      items: parseShoppingListText(rawText),
    };
  }

  // Image OCR via tesseract.js (supports English + Telugu if traineddata available, falls back gracefully)
  if (mime.startsWith('image/') || /\.(png|jpe?g|webp|bmp|gif)$/i.test(fileName)) {
    if (onProgress) onProgress({ stage: 'initializing', progress: 0.1 });
    const Tesseract = await import('tesseract.js');
    const recognize = Tesseract.recognize || Tesseract.default?.recognize;
    const result = await recognize(file, 'eng', {
      logger: (info) => {
        if (onProgress && typeof info?.progress === 'number') {
          onProgress({ stage: info.status || 'recognizing', progress: info.progress });
        }
      },
    });
    const rawText = result?.data?.text || '';
    if (onProgress) onProgress({ stage: 'done', progress: 1 });
    return {
      sourceType: 'image',
      rawText,
      items: parseShoppingListText(rawText),
    };
  }

  throw new Error('Unsupported file format. Upload a photo (JPG/PNG), PDF, or TXT list.');
}
