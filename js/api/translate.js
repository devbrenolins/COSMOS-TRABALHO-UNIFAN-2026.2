/**
 * Tradução automática EN → PT-BR das legendas da NASA, sem servidor próprio.
 * Ordem: tradutor embutido do navegador (Translator API, local e sem limite) →
 * MyMemory (gratuito, com cota diária por usuário) → texto original em inglês.
 * Nunca lança erro: na falha, devolve o original e `translated: false`.
 */

const SOURCE = 'en';
const TARGET = 'pt';
const MYMEMORY_URL = 'https://api.mymemory.translated.net/get';
const MYMEMORY_CHUNK = 450; // limite da API: 500 bytes por consulta
const MAX_PARALLEL = 3;
const CACHE_PREFIX = 'cosmos:pt:';
const QUOTA_FLAG = 'cosmos:mymemory-quota';
const BROWSER_SETUP_TIMEOUT = 4000;
const BROWSER_TRANSLATE_TIMEOUT = 8000;

const memoryCache = new Map();
let browserTranslator = null;
let browserTranslatorPromise = null;
let browserTranslatorBroken = false;
let active = 0;
const waiting = [];

/* ---------- Cache (memória + localStorage, quando disponível) ---------- */

const hash = (text) => {
  let h = 5381;
  for (let i = 0; i < text.length; i += 1) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return `${(h >>> 0).toString(36)}${text.length}`;
};

const readCache = (key) => {
  if (memoryCache.has(key)) return memoryCache.get(key);
  try {
    return localStorage.getItem(CACHE_PREFIX + key);
  } catch {
    return null;
  }
};

const writeCache = (key, value) => {
  memoryCache.set(key, value);
  try {
    localStorage.setItem(CACHE_PREFIX + key, value);
  } catch {
    /* armazenamento cheio ou bloqueado: o cache em memória basta */
  }
};

const quotaExhausted = () => {
  try {
    return sessionStorage.getItem(QUOTA_FLAG) === '1';
  } catch {
    return false;
  }
};

const markQuotaExhausted = () => {
  try {
    sessionStorage.setItem(QUOTA_FLAG, '1');
  } catch {
    /* ignora */
  }
};

/** Algumas versões expõem a API mas nunca respondem; o tempo limite evita travar as legendas. */
const withTimeout = (promise, ms) => Promise.race([
  promise,
  new Promise((_, reject) => { setTimeout(() => reject(new Error('Tempo esgotado')), ms); }),
]);

/* ---------- Provedor 1: Translator API do navegador ---------- */

const createBrowserTranslator = async () => {
  if (!('Translator' in self)) return null;
  const availability = await withTimeout(Translator.availability({ sourceLanguage: SOURCE, targetLanguage: TARGET }), BROWSER_SETUP_TIMEOUT);
  if (availability === 'unavailable') return null;
  // Se o modelo ainda precisa ser baixado, o navegador exige um gesto do usuário (tratado em initTranslation).
  if (availability !== 'available' && !navigator.userActivation?.isActive) return null;
  return withTimeout(Translator.create({ sourceLanguage: SOURCE, targetLanguage: TARGET }), BROWSER_SETUP_TIMEOUT * 4);
};

const getBrowserTranslator = () => {
  if (browserTranslator || browserTranslatorBroken) return Promise.resolve(browserTranslator);
  if (!browserTranslatorPromise) {
    browserTranslatorPromise = createBrowserTranslator()
      .then((translator) => { browserTranslator = translator; return translator; })
      .catch(() => { browserTranslatorBroken = true; return null; })
      .finally(() => { browserTranslatorPromise = null; });
  }
  return browserTranslatorPromise;
};

/* ---------- Provedor 2: MyMemory ---------- */

const splitIntoChunks = (text) => {
  const sentences = text.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) ?? [text];
  const chunks = [];
  let current = '';
  sentences.forEach((sentence) => {
    if ((current + sentence).length <= MYMEMORY_CHUNK) {
      current += sentence;
      return;
    }
    if (current) chunks.push(current.trim());
    if (sentence.length <= MYMEMORY_CHUNK) {
      current = sentence;
      return;
    }
    // Frase muito longa: corta em limites de palavra.
    let rest = sentence;
    while (rest.length > MYMEMORY_CHUNK) {
      const cut = rest.lastIndexOf(' ', MYMEMORY_CHUNK);
      const at = cut > 0 ? cut : MYMEMORY_CHUNK;
      chunks.push(rest.slice(0, at).trim());
      rest = rest.slice(at);
    }
    current = rest;
  });
  if (current.trim()) chunks.push(current.trim());
  return chunks;
};

const withSlot = async (task) => {
  if (active >= MAX_PARALLEL) await new Promise((resolve) => waiting.push(resolve));
  active += 1;
  try {
    return await task();
  } finally {
    active -= 1;
    waiting.shift()?.();
  }
};

const translateChunkWithMyMemory = (chunk) => withSlot(async () => {
  if (quotaExhausted()) throw new Error('Cota diária de tradução esgotada');
  const params = new URLSearchParams({ q: chunk, langpair: `${SOURCE}|pt-BR` });
  const response = await fetch(`${MYMEMORY_URL}?${params}`);
  const data = await response.json().catch(() => null);
  const text = data?.responseData?.translatedText;
  const isWarning = typeof text === 'string' && /MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(text);

  if (response.status === 429 || data?.quotaFinished || isWarning) {
    markQuotaExhausted();
    throw new Error('Cota diária de tradução esgotada');
  }
  if (!response.ok || Number(data?.responseStatus) !== 200 || typeof text !== 'string' || !text.trim()) {
    throw new Error('Resposta de tradução inválida');
  }
  return text;
});

const translateWithMyMemory = async (text) => {
  if (quotaExhausted()) throw new Error('Cota diária de tradução esgotada');
  const parts = await Promise.all(splitIntoChunks(text).map(translateChunkWithMyMemory));
  return parts.join(' ');
};

/* ---------- API pública ---------- */

/** Traduz um texto; em qualquer falha devolve o original. */
export const translateText = async (text) => {
  if (typeof text !== 'string' || !text.trim()) return { text, translated: false };
  const key = hash(text);
  const cached = readCache(key);
  if (cached) return { text: cached, translated: true };

  try {
    const translator = await getBrowserTranslator();
    let translated = null;
    if (translator) {
      translated = await withTimeout(translator.translate(text), BROWSER_TRANSLATE_TIMEOUT).catch(() => null);
    }
    if (!translated) translated = await translateWithMyMemory(text);
    if (!translated?.trim()) throw new Error('Tradução vazia');
    writeCache(key, translated);
    return { text: translated, translated: true };
  } catch {
    return { text, translated: false };
  }
};

/** Prepara o tradutor do navegador no primeiro gesto do usuário (necessário para baixar o modelo). */
export const initTranslation = () => {
  if (!('Translator' in self)) return;
  const warmUp = () => { getBrowserTranslator(); };
  ['pointerdown', 'keydown'].forEach((type) => document.addEventListener(type, warmUp, { once: true, capture: true }));
};

/** Recorte para os cards: frases completas até ~limite, para não traduzir textos longos sem necessidade. */
export const leadingSentences = (text, limit = 260) => {
  if (!text || text.length <= limit) return text;
  const slice = text.slice(0, limit);
  const end = Math.max(slice.lastIndexOf('. '), slice.lastIndexOf('! '), slice.lastIndexOf('? '));
  return end > 60 ? slice.slice(0, end + 1) : `${slice.slice(0, slice.lastIndexOf(' ')).trimEnd()}…`;
};
