import { createElement, formatDate, applyImageFallback, PLACEHOLDER_IMAGE } from '../utils/helpers.js';

let dialog;
let lastTrigger = null;

const appendMeta = (list, label, value) => {
  if (!value) return;
  const wrapper = createElement('div', { className: 'modal__meta-item' });
  wrapper.append(createElement('dt', { text: label }), createElement('dd', { text: value }));
  list.append(wrapper);
};

const fillModal = (item) => {
  const image = dialog.querySelector('#modal-image');
  image.classList.remove('is-fallback');
  image.src = item.large ?? PLACEHOLDER_IMAGE;
  image.alt = item.title;
  applyImageFallback(image);

  dialog.querySelector('#modal-title').textContent = item.title;
  dialog.querySelector('#modal-description').textContent = item.description || 'Sem descrição disponível.';

  const meta = dialog.querySelector('#modal-meta');
  meta.replaceChildren();
  appendMeta(meta, 'Data de criação', formatDate(item.dateCreated));
  appendMeta(meta, 'Autoria', item.author);
  appendMeta(meta, 'Centro NASA', item.center);
  appendMeta(meta, 'NASA ID', item.id);

  const link = dialog.querySelector('#modal-link');
  link.hidden = !item.original;
  if (item.original) link.href = item.original;
};

export const openModal = (item, trigger) => {
  lastTrigger = trigger ?? document.activeElement;
  fillModal(item);
  dialog.showModal();
  document.body.classList.add('has-modal');
  dialog.querySelector('[data-close]').focus();
};

export const initModal = (element) => {
  dialog = element;

  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());

  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });

  dialog.addEventListener('close', () => {
    document.body.classList.remove('has-modal');
    lastTrigger?.focus();
    lastTrigger = null;
  });
};
