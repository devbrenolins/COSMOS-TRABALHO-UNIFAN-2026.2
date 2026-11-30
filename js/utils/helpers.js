export const PLACEHOLDER_IMAGE = 'assets/images/placeholder.svg';

const ALLOWED_IMAGE_HOSTS = ['images-assets.nasa.gov', 'images.nasa.gov'];

export const isNonEmptyString = (value) => typeof value === 'string' && value.trim() !== '';

export const cleanText = (value, fallback = '') =>
  isNonEmptyString(value) ? value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() : fallback;

export const toSafeImageUrl = (value) => {
  if (!isNonEmptyString(value)) return null;
  try {
    const url = new URL(value);
    if (!ALLOWED_IMAGE_HOSTS.includes(url.hostname)) return null;
    url.protocol = 'https:';
    return url.href;
  } catch {
    return null;
  }
};

export const formatDate = (isoString) => {
  if (!isNonEmptyString(isoString)) return null;
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
};

export const formatNumber = (value) => new Intl.NumberFormat('pt-BR').format(value);

export const createElement = (tag, { className, text, attrs = {} } = {}) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  Object.entries(attrs).forEach(([name, value]) => element.setAttribute(name, value));
  return element;
};

export const applyImageFallback = (img) => {
  img.addEventListener('error', () => {
    if (img.src.endsWith(PLACEHOLDER_IMAGE)) return;
    img.src = PLACEHOLDER_IMAGE;
    img.alt = img.alt ? `${img.alt} (imagem indisponível)` : 'Imagem indisponível';
    img.classList.add('is-fallback');
  }, { once: true });
};
