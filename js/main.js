import { searchImages } from './api/nasa.js';
import { translateText, initTranslation, leadingSentences } from './api/translate.js';
import { renderCards, clearCards, renderSkeletons, applyCardTranslation } from './ui/render.js';
import { initModal, openModal, connectUniverse } from './ui/modal.js';
import { initModels } from './ui/models.js';
import { supportsWebGL } from './scene/quality.js';
import { showLoading, showEmpty, showError, clearStatus, announce, setSummary, describeResults, setLoadMoreState } from './ui/states.js';

const INITIAL_QUERY = 'nebula';

const state = {
  query: '',
  page: 0,
  items: [],
  totalHits: 0,
  isLoading: false,
  controller: null,
};

const elements = {
  form: document.getElementById('search-form'),
  input: document.getElementById('search-input'),
  error: document.getElementById('search-error'),
  categories: document.getElementById('category-list'),
  grid: document.getElementById('results-grid'),
  loadMore: document.getElementById('load-more'),
};

const setActiveCategory = (query) => {
  elements.categories.querySelectorAll('.chip').forEach((chip) => {
    chip.setAttribute('aria-pressed', String(chip.dataset.query === query.toLowerCase()));
  });
};

const setFieldError = (message) => {
  elements.error.textContent = message;
  elements.error.hidden = !message;
  elements.input.setAttribute('aria-invalid', String(Boolean(message)));
};

/** Traduz títulos e resumos em segundo plano; os cards já aparecem em inglês e são atualizados ao chegar a tradução. */
const translateCards = (items, startIndex) => {
  items.forEach(async (item, offset) => {
    const excerptSource = leadingSentences(item.description);
    const [title, excerpt] = await Promise.all([translateText(item.title), translateText(excerptSource)]);
    item.pt = { ...item.pt, title: title.translated ? title.text : null };
    if (state.items[startIndex + offset] !== item) return;
    applyCardTranslation(elements.grid, startIndex + offset, {
      title: item.pt.title,
      excerpt: excerpt.translated ? excerpt.text : null,
    });
  });
};

const setBusy = (busy) => {
  state.isLoading = busy;
  elements.grid.setAttribute('aria-busy', String(busy));
};

const handleFailure = (error, retry) => {
  if (error.name === 'AbortError') return;
  if (error.name !== 'ApiError') console.error(error);
  const message = error.name === 'ApiError' ? error.message : 'Ocorreu um erro inesperado ao exibir os resultados.';
  showError(message, retry);
};

const runSearch = async (query) => {
  state.controller?.abort();
  const controller = new AbortController();
  state.controller = controller;

  Object.assign(state, { query, page: 1, items: [], totalHits: 0 });
  setBusy(true);
  setSummary('');
  setLoadMoreState({ visible: false });
  renderSkeletons(elements.grid);
  showLoading(`Explorando o universo em busca de “${query}”…`);

  try {
    const { items, totalHits, hasMore } = await searchImages({ query, page: 1, signal: controller.signal });
    clearCards(elements.grid);
    state.items = items;
    state.totalHits = totalHits;

    if (items.length === 0) {
      showEmpty(query);
      return;
    }

    renderCards(elements.grid, items);
    translateCards(items, 0);
    setSummary(describeResults(query, totalHits));
    announce(`${describeResults(query, totalHits)}. Exibindo ${items.length}.`);
    setLoadMoreState({ visible: hasMore, ended: !hasMore });
  } catch (error) {
    if (error.name === 'AbortError') return;
    clearCards(elements.grid);
    handleFailure(error, () => runSearch(query));
  } finally {
    if (state.controller === controller) {
      setBusy(false);
      state.controller = null;
    }
  }
};

const loadMore = async () => {
  if (state.isLoading || !state.query) return;
  const controller = new AbortController();
  state.controller = controller;
  const nextPage = state.page + 1;

  setBusy(true);
  setLoadMoreState({ visible: true, loading: true });
  showLoading('Carregando mais imagens…');

  try {
    const { items, hasMore } = await searchImages({ query: state.query, page: nextPage, signal: controller.signal });
    const startIndex = state.items.length;
    state.items.push(...items);
    state.page = nextPage;
    renderCards(elements.grid, items, startIndex);
    translateCards(items, startIndex);
    const more = hasMore && items.length > 0;
    setLoadMoreState({ visible: more, ended: !more });
    announce(`${items.length} novas imagens carregadas. Total exibido: ${state.items.length}.`);
    elements.grid.querySelector(`[data-index="${startIndex}"]`)?.focus({ preventScroll: true });
  } catch (error) {
    if (error.name === 'AbortError') return;
    setLoadMoreState({ visible: true });
    handleFailure(error, loadMore);
  } finally {
    if (state.controller === controller) {
      setBusy(false);
      state.controller = null;
    }
  }
};

const handleSubmit = (event) => {
  event.preventDefault();
  const query = elements.input.value.trim();
  if (!query) {
    setFieldError('Digite um termo para pesquisar, por exemplo “galaxy”.');
    elements.input.focus();
    return;
  }
  setFieldError('');
  setActiveCategory(query);
  runSearch(query);
};

const handleCategoryClick = (event) => {
  const chip = event.target.closest('.chip');
  if (!chip) return;
  const { query } = chip.dataset;
  elements.input.value = query;
  setFieldError('');
  setActiveCategory(query);
  runSearch(query);
};

const handleGridClick = (event) => {
  const button = event.target.closest('.card__action');
  if (!button) return;
  const item = state.items[Number(button.dataset.index)];
  if (item) openModal(item, button, button.closest('.card').querySelector('.card__image'));
};

/** O universo 3D é carregado sob demanda, depois do conteúdo principal, e nunca bloqueia a navegação. */
const startUniverse = async () => {
  if (!supportsWebGL()) return;
  try {
    const { createUniverse } = await import('./scene/universe.js');
    const universe = createUniverse(document.getElementById('universe'));
    document.documentElement.classList.add('has-universe');
    document.documentElement.dataset.quality = universe.quality;
    connectUniverse(universe);
  } catch (error) {
    console.error('Universo 3D indisponível; mantendo o fundo estático.', error);
  }
};

const whenIdle = (callback) => ('requestIdleCallback' in window ? requestIdleCallback(callback, { timeout: 1500 }) : setTimeout(callback, 300));

const init = () => {
  initModal(document.getElementById('detail-modal'));
  elements.form.addEventListener('submit', handleSubmit);
  elements.input.addEventListener('input', () => setFieldError(''));
  elements.categories.addEventListener('click', handleCategoryClick);
  elements.grid.addEventListener('click', handleGridClick);
  elements.loadMore.addEventListener('click', loadMore);

  initTranslation();
  initModels({ list: document.getElementById('model-list'), modal: document.getElementById('model-modal') });

  clearStatus();
  setActiveCategory(INITIAL_QUERY);
  runSearch(INITIAL_QUERY);
  whenIdle(startUniverse);
};

init();
