// Bilingual Telugu-English Shopping List Parser + Gemini Vision Backend OCR + Tesseract.js Fallback

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);
const MAX_IMAGE_FILE_BYTES = 5 * 1024 * 1024;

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
  'టమాటాలు': 'Tomatoes',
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

export function normalizeUnit(rawUnit) {
  if (!rawUnit) return 'unit';
  const cleaned = String(rawUnit).toLowerCase().replace(/[.,]/g, '').trim();
  return UNIT_ALIASES[cleaned] || cleaned;
}

function translateKnownTeluguItem(name) {
  const resolved = String(name || '').trim();
  for (const [te, en] of Object.entries(TELUGU_ITEM_GLOSSARY)) {
    if (resolved === te) {
      return `${en} (${te})`;
    }
  }
  return resolved;
}

export function validateOcrFile(file) {
  if (!file) {
    throw new Error('No file selected.');
  }
  const fileName = (file.name || '').toLowerCase();
  const mime = (file.type || '').toLowerCase();

  const isText = mime.startsWith('text/') || /\.(txt|csv|md)$/i.test(fileName);
  const isPdf = mime === 'application/pdf' || fileName.endsWith('.pdf');
  const isAllowedImage =
    ALLOWED_IMAGE_MIME_TYPES.has(mime) ||
    (!mime && /\.(jpe?g|png|webp|gif)$/i.test(fileName));

  if (!isText && !isPdf && !isAllowedImage) {
    throw new Error(
      'Unsupported file format. Upload a photo (JPG, PNG, WEBP, GIF), PDF, or TXT/CSV list.'
    );
  }

  if (isAllowedImage && typeof file.size === 'number' && file.size > MAX_IMAGE_FILE_BYTES) {
    throw new Error('Image exceeds the 5MB maximum size limit. Please choose a smaller photo.');
  }

  return { isText, isPdf, isAllowedImage, mime };
}

/**
 * Pure parser converting raw OCR / text lines into structured shopping list items.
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
    if (/^(shopping list|items|list|date|note|total)[:\s]*$/i.test(line)) continue;

    // Pattern A: "<qty> <unit>? <name>" e.g. "2 kg Toor Dal"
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
 * Extracts text from uploaded text, CSV, PDF text stream, or image via Gemini Vision API
 * with Tesseract.js offline fallback when Gemini Vision is unavailable.
 */
export async function extractShoppingItemsFromFile(file, onProgress) {
  if (!file) {
    return { sourceType: 'manual', rawText: '', items: [] };
  }

  const { isText, isPdf, mime } = validateOcrFile(file);

  if (isText) {
    if (onProgress) onProgress({ stage: 'reading', progress: 0.6 });
    const rawText = await file.text();
    if (onProgress) onProgress({ stage: 'done', progress: 1 });
    return {
      sourceType: 'text',
      rawText,
      items: parseShoppingListText(rawText),
    };
  }

  if (isPdf) {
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

  if (onProgress) onProgress({ stage: 'uploading_gemini', progress: 0.15 });
  let fallbackReason = '';
  try {
    const base64 = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

    const res = await fetch('/api/shopping/ocr', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: base64, mimeType: mime || 'image/jpeg' }),
    });
    const data = await res.json().catch(() => null);

    if (res.status === 400) {
      throw new Error(data?.message || 'Invalid shopping list image.');
    }

    if (res.ok && data?.success && Array.isArray(data.items)) {
      if (onProgress) onProgress({ stage: 'done', progress: 1 });
      let seq = 1;
      const items = data.items.map((it) => ({
        id: `ocr_${seq++}`,
        name: it.name || 'Item',
        quantity: Number(it.quantity) || 1,
        unit: normalizeUnit(it.unit || 'unit'),
        note: it.note || '',
      }));
      return {
        sourceType: 'image_gemini',
        unclear: Boolean(data.unclear || items.length === 0),
        rawText: items.map((i) => `${i.name} - ${i.quantity} ${i.unit}`).join('\n'),
        items,
      };
    }

    fallbackReason = data?.message || `Gemini Vision returned HTTP ${res.status}`;
  } catch (err) {
    if (err.message && /invalid|unsupported|maximum|exceeds/i.test(err.message)) {
      throw err;
    }
    fallbackReason = err.message || 'Gemini Vision unavailable';
  }

  if (onProgress) onProgress({ stage: 'initializing_tesseract', progress: 0.3 });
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
  const items = parseShoppingListText(rawText);
  return {
    sourceType: 'image_tesseract_fallback',
    fallbackReason,
    unclear: items.length === 0,
    rawText,
    items,
  };
}
