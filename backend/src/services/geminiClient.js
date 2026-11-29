const { GoogleGenAI } = require('@google/genai');

function getGeminiClient({ apiKey, customClient } = {}) {
  if (customClient) return customClient;
  if (!apiKey) {
    const err = new Error('Gemini API key is not configured on the server.');
    err.statusCode = 503;
    err.code = 'GEMINI_NOT_CONFIGURED';
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isRetryableGeminiError(err) {
  if (!err) return false;
  const status = Number(err?.status || err?.statusCode || 0);
  if (status === 400 || status === 401 || status === 403 || status === 404 || status === 429 || status === 504) {
    return false;
  }
  if (status >= 500 && status < 600) return true;
  const msg = String(err?.message || '').toLowerCase();
  return (
    msg.includes('econnreset') ||
    msg.includes('etimedout') ||
    msg.includes('network') ||
    msg.includes('temporarily unavailable') ||
    msg.includes('fetch failed')
  );
}

async function callGeminiWithRetry(fn, { retries = 2, baseDelayMs = 250 } = {}) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt >= retries || !isRetryableGeminiError(err)) {
        throw err;
      }
      const delay = baseDelayMs * 2 ** attempt;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  throw lastErr;
}

function withGeminiTimeout(promise, timeoutMs = 25000, message = 'Gemini API request timed out.') {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error(message);
      err.statusCode = 504;
      err.code = 'TIMEOUT';
      reject(err);
    }, timeoutMs);
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    clearTimeout(timer);
  });
}

function classifyGeminiError(err, fallbackCode = 'GEMINI_FAILED') {
  const rawStatus = Number(err?.status || err?.statusCode || 0);
  const rawMsg = String(err?.message || 'Gemini request failed.');
  const upperMsg = rawMsg.toUpperCase();

  if (err?.code === 'GEMINI_NOT_CONFIGURED' || rawStatus === 503) {
    return {
      status: 503,
      code: 'GEMINI_NOT_CONFIGURED',
      message: rawMsg,
    };
  }
  if (rawStatus === 504 || err?.code === 'TIMEOUT') {
    return {
      status: 504,
      code: 'TIMEOUT',
      message: 'The AI service took too long to respond. Please try again.',
    };
  }
  if (
    rawStatus === 429 ||
    upperMsg.includes('RESOURCE_EXHAUSTED') ||
    upperMsg.includes('QUOTA')
  ) {
    return {
      status: 429,
      code: 'QUOTA_EXCEEDED',
      message: 'Gemini API quota has been exceeded. Please try again shortly or upgrade your API tier.',
    };
  }
  if (
    rawStatus === 401 ||
    rawStatus === 403 ||
    upperMsg.includes('PERMISSION_DENIED') ||
    upperMsg.includes('API_KEY_INVALID') ||
    upperMsg.includes('API KEY NOT VALID')
  ) {
    return {
      status: 403,
      code: 'GEMINI_AUTH_ERROR',
      message: 'Gemini API authentication failed. Please check the server GEMINI_API_KEY configuration.',
    };
  }
  if (rawStatus === 404 || upperMsg.includes('NOT_FOUND')) {
    return {
      status: 502,
      code: 'GEMINI_MODEL_ERROR',
      message: 'Configured Gemini model was not found or is unsupported.',
    };
  }
  if (err?.code === 'GEMINI_INVALID_RESPONSE') {
    return {
      status: 502,
      code: 'GEMINI_INVALID_RESPONSE',
      message: rawMsg,
    };
  }

  const boundedStatus = rawStatus >= 400 && rawStatus < 600 ? rawStatus : 500;
  return {
    status: boundedStatus,
    code: err?.code || fallbackCode,
    message: rawMsg,
  };
}

module.exports = {
  getGeminiClient,
  callGeminiWithRetry,
  withGeminiTimeout,
  classifyGeminiError,
};
