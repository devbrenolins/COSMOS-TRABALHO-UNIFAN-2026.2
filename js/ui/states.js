import { createElement, formatNumber } from '../utils/helpers.js';

const statusEl = () => document.getElementById('status');

const setStatus = (variant, nodes) => {
  const el = statusEl();
  el.className = `status status--${variant}`;
  el.replaceChildren(...nodes);
};

export const showLoading = (message = 'Explorando o universo…') => {
  setStatus('loading', [createElement('span', { className: 'spinner', attrs: { 'aria-hidden': 'true' } }), createElement('span', { text: message })]);
};

export const showEmpty = (query) => {
  setStatus('empty', [
    createElement('p', { className: 'status__title', text: `Nenhuma imagem encontrada para “${query}”.` }),
    createElement('p', { text: 'Tente outro termo, de preferência em inglês, ou escolha um dos temas acima.' }),
  ]);
};

export const showError = (message, onRetry) => {
  const nodes = [
    createElement('p', { className: 'status__title', text: 'Algo deu errado' }),
    createElement('p', { text: message }),
  ];
  if (onRetry) {
    const retry = createElement('button', { className: 'btn btn--ghost', text: 'Tentar novamente', attrs: { type: 'button' } });
    retry.addEventListener('click', onRetry, { once: true });
    nodes.push(retry);
  }
  setStatus('error', nodes);
};

export const clearStatus = () => setStatus('idle', []);

export const announce = (message) => setStatus('idle', [createElement('span', { className: 'visually-hidden', text: message })]);

export const setSummary = (text) => {
  document.getElementById('results-summary').textContent = text;
};

export const describeResults = (query, total) => `${formatNumber(total)} ${total === 1 ? 'imagem' : 'imagens'} para “${query}”`;

export const setLoadMoreState = ({ visible, loading = false, ended = false }) => {
  const button = document.getElementById('load-more');
  const endMessage = document.getElementById('end-message');
  button.hidden = !visible;
  button.disabled = loading;
  button.setAttribute('aria-busy', String(loading));
  button.textContent = loading ? 'Carregando…' : 'Carregar mais';
  endMessage.hidden = !ended;
};
