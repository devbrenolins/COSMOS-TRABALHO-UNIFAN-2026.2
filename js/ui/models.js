import { MODELS, NASA_3D_SOURCE } from '../data/models.js';
import { createElement } from '../utils/helpers.js';
import { supportsWebGL } from '../scene/quality.js';

let dialog;
let viewer = null;
let lastTrigger = null;
let currentModel = null;

const $ = (selector) => dialog.querySelector(selector);

const formatSize = (mb) => `${mb.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} MB`;

const createModelCard = (model) => {
  const card = createElement('article', { className: 'model-card' });
  const orbit = createElement('div', { className: 'model-card__visual', attrs: { 'aria-hidden': 'true' } });
  orbit.append(createElement('span', { className: 'model-card__ring' }), createElement('span', { className: 'model-card__core' }));
  const body = createElement('div', { className: 'model-card__body' });
  body.append(
    createElement('p', { className: 'model-card__category', text: model.category }),
    createElement('h3', { className: 'model-card__title', text: model.name }),
    createElement('p', { className: 'model-card__summary', text: model.summary }),
    createElement('p', { className: 'model-card__meta', text: `Modelo 3D real · ${formatSize(model.sizeMb)}` }),
    createElement('button', {
      className: 'model-card__action',
      text: 'Explorar em 3D',
      attrs: { type: 'button', 'data-model': model.id, 'aria-label': `Explorar em 3D: ${model.name}` },
    }),
  );
  card.append(orbit, body);
  return card;
};

const setViewerState = (state, message = '') => {
  const status = $('#model-status');
  $('#model-stage').dataset.state = state;
  status.textContent = message;
  $('#model-retry').hidden = state !== 'error';
  dialog.querySelectorAll('[data-model-control]').forEach((button) => { button.disabled = state !== 'ready'; });
};

const fillInfo = (model) => {
  $('#model-title').textContent = model.name;
  $('#model-category').textContent = model.category;
  $('#model-summary').textContent = model.summary;
  const facts = $('#model-facts');
  facts.replaceChildren(...model.facts.map(([label, value]) => {
    const item = createElement('div', { className: 'viewer__meta-item' });
    item.append(createElement('dt', { text: label }), createElement('dd', { text: value }));
    return item;
  }));
  $('#model-source').textContent = `NASA 3D Resources — “${model.sourceName}”`;
};

const loadModel = async (model) => {
  setViewerState('loading', 'Carregando modelo 3D… 0%');
  try {
    if (!viewer) {
      const { createModelViewer } = await import('../scene/model-viewer.js');
      viewer = createModelViewer($('#model-canvas'));
    }
    await viewer.load(model.file, (progress) => {
      setViewerState('loading', `Carregando modelo 3D… ${Math.round(progress * 100)}%`);
    });
    if (currentModel !== model) return;
    viewer.resume();
    setViewerState('ready', `${model.name} carregado. Arraste para girar e use a roda do mouse ou os botões para aproximar.`);
    $('#model-autorotate').setAttribute('aria-pressed', String(viewer.isAutoRotating()));
  } catch (error) {
    console.error(error);
    setViewerState('error', 'Não foi possível carregar este modelo 3D. Verifique sua conexão e tente novamente.');
  }
};

const open = (model, trigger) => {
  lastTrigger = trigger;
  currentModel = model;
  fillInfo(model);
  dialog.showModal();
  document.body.classList.add('has-modal');
  $('[data-close]').focus();

  if (!supportsWebGL()) {
    setViewerState('error', 'Seu navegador ou dispositivo não suporta WebGL, necessário para exibir modelos 3D.');
    $('#model-retry').hidden = true;
    return;
  }
  loadModel(model);
};

const bindControls = () => {
  const actions = {
    'rotate-left': () => viewer.rotate(-Math.PI / 8),
    'rotate-right': () => viewer.rotate(Math.PI / 8),
    'zoom-in': () => viewer.zoom(0.8),
    'zoom-out': () => viewer.zoom(1.25),
    reset: () => viewer.reset(),
  };
  dialog.querySelectorAll('[data-model-control]').forEach((button) => {
    button.addEventListener('click', () => viewer && actions[button.dataset.modelControl]?.());
  });
  $('#model-autorotate').addEventListener('click', (event) => {
    if (!viewer) return;
    const enabled = !viewer.isAutoRotating();
    viewer.setAutoRotate(enabled);
    event.currentTarget.setAttribute('aria-pressed', String(enabled));
  });
  $('#model-retry').addEventListener('click', () => currentModel && loadModel(currentModel));
};

export const initModels = ({ list, modal }) => {
  dialog = modal;
  list.replaceChildren(...MODELS.map(createModelCard));
  list.addEventListener('click', (event) => {
    const button = event.target.closest('[data-model]');
    const model = button && MODELS.find((entry) => entry.id === button.dataset.model);
    if (model) open(model, button);
  });

  $('#model-source-link').href = NASA_3D_SOURCE;
  bindControls();
  $('[data-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => {
    viewer?.pause();
    currentModel = null;
    document.body.classList.remove('has-modal');
    lastTrigger?.focus();
  });
};
