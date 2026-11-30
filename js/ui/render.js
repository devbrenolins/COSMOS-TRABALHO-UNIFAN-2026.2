import { createElement, formatDate, applyImageFallback, PLACEHOLDER_IMAGE } from '../utils/helpers.js';

const DESCRIPTION_LIMIT = 220;

const summarize = (text) => {
  if (!text) return 'Sem descrição disponível.';
  return text.length > DESCRIPTION_LIMIT ? `${text.slice(0, DESCRIPTION_LIMIT).trimEnd()}…` : text;
};

const createCardImage = (item) => {
  const img = createElement('img', {
    className: 'card__image',
    attrs: { src: item.thumbnail ?? PLACEHOLDER_IMAGE, alt: item.title, loading: 'lazy', decoding: 'async', width: '640', height: '480' },
  });
  if (!item.thumbnail) img.classList.add('is-fallback');
  applyImageFallback(img);
  return img;
};

const createCard = (item, index) => {
  const card = createElement('article', { className: 'card' });
  const media = createElement('div', { className: 'card__media' });
  media.append(createCardImage(item));

  const body = createElement('div', { className: 'card__body' });
  const title = createElement('h3', { className: 'card__title', text: item.title });
  const date = formatDate(item.dateCreated);
  if (date) {
    body.append(createElement('time', { className: 'card__date', text: date, attrs: { datetime: item.dateCreated } }));
  }
  const description = createElement('p', { className: 'card__description', text: summarize(item.description) });
  const button = createElement('button', {
    className: 'card__action',
    text: 'Ver detalhes',
    attrs: { type: 'button', 'data-index': String(index), 'aria-label': `Ver detalhes: ${item.title}` },
  });

  body.prepend(title);
  body.append(description, button);
  card.append(media, body);
  return card;
};

export const renderCards = (container, items, startIndex = 0) => {
  const fragment = document.createDocumentFragment();
  items.forEach((item, offset) => fragment.append(createCard(item, startIndex + offset)));
  container.append(fragment);
};

export const clearCards = (container) => container.replaceChildren();

export const renderSkeletons = (container, count = 8) => {
  const fragment = document.createDocumentFragment();
  for (let i = 0; i < count; i += 1) {
    fragment.append(createElement('div', { className: 'card card--skeleton', attrs: { 'aria-hidden': 'true' } }));
  }
  container.replaceChildren(fragment);
};
