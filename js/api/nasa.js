import { cleanText, toSafeImageUrl, isNonEmptyString } from '../utils/helpers.js';

const API_URL = 'https://images-api.nasa.gov/search';
export const PAGE_SIZE = 24;
const MAX_DISPLAY_WIDTH = 2600;

export class ApiError extends Error {
  constructor(type, message) {
    super(message);
    this.name = 'ApiError';
    this.type = type; // 'network' | 'http' | 'invalid'
  }
}

const findLink = (links, predicate) => links.find((link) => predicate(link) && toSafeImageUrl(link.href));

const resolveImages = (links) => {
  const imageLinks = Array.isArray(links) ? links.filter((link) => link && isNonEmptyString(link.href)) : [];
  const preview = findLink(imageLinks, (l) => l.rel === 'preview') ?? findLink(imageLinks, () => true);
  const original = findLink(imageLinks, (l) => l.rel === 'canonical') ?? findLink(imageLinks, (l) => l.href.includes('~orig'));

  // Para a visualização ampliada, a maior versão com até MAX_DISPLAY_WIDTH px: nitidez sem baixar originais gigantes.
  const sized = imageLinks.filter((l) => Number(l.width) > 0 && toSafeImageUrl(l.href)).sort((a, b) => b.width - a.width);
  const display = sized.find((l) => l.width <= MAX_DISPLAY_WIDTH) ?? sized.at(-1)
    ?? findLink(imageLinks, (l) => l.href.includes('~large')) ?? findLink(imageLinks, (l) => l.href.includes('~medium'));

  const thumbnail = preview ? toSafeImageUrl(preview.href) : null;
  return {
    thumbnail,
    large: display ? toSafeImageUrl(display.href) : thumbnail,
    original: original ? toSafeImageUrl(original.href) : null,
  };
};

const normalizeItem = (item) => {
  const data = Array.isArray(item?.data) ? item.data[0] : null;
  if (!data) return null;

  return {
    id: cleanText(data.nasa_id) || null,
    title: cleanText(data.title, 'Imagem sem título'),
    description: cleanText(data.description) || cleanText(data.description_508),
    dateCreated: isNonEmptyString(data.date_created) ? data.date_created : null,
    author: cleanText(data.photographer) || cleanText(data.secondary_creator) || null,
    center: cleanText(data.center) || null,
    ...resolveImages(item.links),
  };
};

export const searchImages = async ({ query, page = 1, signal }) => {
  const params = new URLSearchParams({ q: query, media_type: 'image', page: String(page), page_size: String(PAGE_SIZE) });

  let response;
  try {
    response = await fetch(`${API_URL}?${params}`, { signal });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError('network', 'Não foi possível conectar à NASA. Verifique sua conexão e tente novamente.');
  }

  if (!response.ok) {
    throw new ApiError('http', `A NASA respondeu com um erro (${response.status}). Tente novamente em instantes.`);
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new ApiError('invalid', 'A NASA retornou uma resposta inválida. Tente novamente.');
  }

  const collection = payload?.collection;
  if (!collection || !Array.isArray(collection.items)) {
    throw new ApiError('invalid', 'A resposta da NASA veio em um formato inesperado. Tente novamente.');
  }

  const items = collection.items.map(normalizeItem).filter(Boolean);
  const totalHits = Number(collection.metadata?.total_hits) || items.length;
  const hasNext = Array.isArray(collection.links) && collection.links.some((link) => link?.rel === 'next');

  return { items, totalHits, hasMore: hasNext && collection.items.length > 0 };
};
