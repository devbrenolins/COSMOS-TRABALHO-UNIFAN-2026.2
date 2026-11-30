import { createElement, formatDate, applyImageFallback, PLACEHOLDER_IMAGE } from '../utils/helpers.js';
import { playOpen, playClose } from './transition.js';
import { createDepthEffect } from './depth.js';

let dialog;
let stage;
let photo;
let image;
let depth;
let universe = null;
let session = null;

const appendMeta = (list, label, value) => {
  if (!value) return;
  const wrapper = createElement('div', { className: 'viewer__meta-item' });
  wrapper.append(createElement('dt', { text: label }), createElement('dd', { text: value }));
  list.append(wrapper);
};

const fillInfo = (item) => {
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

/** Mostra primeiro a miniatura já em cache e troca pela versão maior assim que ela carregar. */
const loadPhoto = (item, sourceImg) => {
  const preview = sourceImg && !sourceImg.classList.contains('is-fallback') ? (sourceImg.currentSrc || sourceImg.src) : null;
  image.classList.remove('is-fallback', 'is-sharp');
  image.alt = item.title;
  image.src = preview ?? item.large ?? PLACEHOLDER_IMAGE;
  applyImageFallback(image);

  if (item.large && item.large !== preview) {
    const hiRes = new Image();
    hiRes.decoding = 'async';
    hiRes.onload = () => {
      if (session?.item !== item) return;
      image.src = item.large;
      image.classList.add('is-sharp');
    };
    hiRes.src = item.large;
  }
};

const naturalSizeOf = (sourceImg) => ({
  width: sourceImg?.naturalWidth || image.naturalWidth,
  height: sourceImg?.naturalHeight || image.naturalHeight,
});

export const openModal = async (item, trigger, sourceImg) => {
  if (session) return;
  session = { item, trigger, sourceImg, closing: false };

  fillInfo(item);
  loadPhoto(item, sourceImg);
  dialog.classList.remove('is-revealed');
  dialog.showModal();
  document.body.classList.add('has-modal');
  dialog.querySelector('[data-close]').focus({ preventScroll: true });

  universe?.setWarp(true);
  depth.start();
  await playOpen({ dialog, sourceImg, frame: photo, naturalSize: naturalSizeOf(sourceImg) });
};

const requestClose = async () => {
  if (!session || session.closing) return;
  session.closing = true;
  universe?.setWarp(false);
  depth.stop();
  await playClose({ dialog, sourceImg: session.sourceImg, frame: photo, naturalSize: naturalSizeOf(session.sourceImg) });
  dialog.close();
};

export const initModal = (element) => {
  dialog = element;
  stage = dialog.querySelector('#viewer-stage');
  photo = dialog.querySelector('#viewer-photo');
  image = dialog.querySelector('#modal-image');
  depth = createDepthEffect({
    stage,
    photo,
    dust: dialog.querySelector('#viewer-dust'),
    toggle: dialog.querySelector('#depth-toggle'),
  });

  dialog.querySelector('[data-close]').addEventListener('click', requestClose);
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    requestClose();
  });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog || event.target === stage) requestClose();
  });

  dialog.addEventListener('close', () => {
    const trigger = session?.trigger;
    document.body.classList.remove('has-modal', 'is-traveling');
    dialog.classList.remove('is-revealed', 'is-flying', 'is-leaving');
    dialog.getAnimations().forEach((animation) => animation.cancel());
    session = null;
    trigger?.focus({ preventScroll: true });
  });
};

export const connectUniverse = (instance) => {
  universe = instance;
};
