import { prefersReducedMotion } from '../scene/quality.js';

const OPEN_DURATION = 950;
const CLOSE_DURATION = 600;

const isVisibleInViewport = (rect) => rect.width > 0 && rect.bottom > 0 && rect.top < window.innerHeight;

/** Retângulo ocupado pela foto com object-fit: contain dentro de `box`. */
export const containRect = (box, naturalWidth, naturalHeight) => {
  if (!naturalWidth || !naturalHeight) return box;
  const scale = Math.min(box.width / naturalWidth, box.height / naturalHeight);
  const width = naturalWidth * scale;
  const height = naturalHeight * scale;
  return { left: box.left + (box.width - width) / 2, top: box.top + (box.height - height) / 2, width, height };
};

/* Curva cinematográfica (ease-in-out forte), aplicada manualmente para manter moldura e foto sincronizadas. */
const easeTravel = (t) => (t < 0.5 ? 16 * t ** 5 : 1 - (-2 * t + 2) ** 5 / 2);
const easeReturn = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const STEPS = 36;

/**
 * Voo da foto usando apenas `transform` (acelerado pela GPU):
 * a moldura (overflow: hidden) vai do retângulo do card ao retângulo final, e a foto
 * recebe a escala inversa — assim o recorte do card (object-fit: cover) se abre sem distorção.
 */
const flightFrames = (cardRect, target, ease) => {
  const k0 = Math.max(cardRect.width / target.width, cardRect.height / target.height);
  const lerp = (a, b, t) => a + (b - a) * t;
  const frame = [];
  const photo = [];
  for (let i = 0; i <= STEPS; i += 1) {
    const t = ease(i / STEPS);
    const width = lerp(cardRect.width, target.width, t);
    const height = lerp(cardRect.height, target.height, t);
    const left = lerp(cardRect.left, target.left, t);
    const top = lerp(cardRect.top, target.top, t);
    const sx = width / target.width;
    const sy = height / target.height;
    const k = lerp(k0, 1, t);
    frame.push({ transform: `translate(${left - target.left}px, ${top - target.top}px) scale(${sx}, ${sy})` });
    photo.push({ transform: `scale(${k / sx}, ${k / sy})`, opacity: lerp(0.85, 1, t) });
  }
  return { frame, photo };
};

const createFlight = (host, src, rect) => {
  const frame = document.createElement('div');
  frame.className = 'flight';
  frame.setAttribute('aria-hidden', 'true');
  Object.assign(frame.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` });
  const photo = document.createElement('img');
  photo.className = 'flight__photo';
  photo.src = src;
  photo.alt = '';
  frame.append(photo);
  host.append(frame);
  return { frame, photo };
};

const fly = async (flight, keyframes, duration) => {
  const options = { duration, easing: 'linear', fill: 'both' };
  await Promise.all([
    finished(flight.frame.animate(keyframes.frame, options)),
    finished(flight.photo.animate(keyframes.photo, options)),
  ]);
};

const finished = (animation) => animation.finished.catch(() => undefined);

export const playOpen = async ({ dialog, sourceImg, frame, naturalSize }) => {
  document.body.classList.add('is-traveling');
  if (prefersReducedMotion() || !sourceImg) {
    dialog.classList.add('is-revealed');
    return;
  }
  const cardRect = sourceImg.getBoundingClientRect();
  if (!isVisibleInViewport(cardRect)) {
    dialog.classList.add('is-revealed');
    return;
  }

  const target = containRect(frame.getBoundingClientRect(), naturalSize.width, naturalSize.height);
  const flight = createFlight(dialog, sourceImg.currentSrc || sourceImg.src, target);
  dialog.classList.add('is-flying');
  await fly(flight, flightFrames(cardRect, target, easeTravel), OPEN_DURATION);

  dialog.classList.remove('is-flying');
  dialog.classList.add('is-revealed');
  requestAnimationFrame(() => flight.frame.remove());
};

export const playClose = async ({ dialog, sourceImg, frame, naturalSize }) => {
  dialog.classList.remove('is-revealed');
  document.body.classList.remove('is-traveling');

  const cardRect = sourceImg?.getBoundingClientRect();
  if (prefersReducedMotion() || !cardRect || !isVisibleInViewport(cardRect)) {
    await finished(dialog.animate([{ opacity: 1 }, { opacity: 0 }], { duration: prefersReducedMotion() ? 1 : 260, fill: 'both' }));
    return;
  }

  const target = containRect(frame.getBoundingClientRect(), naturalSize.width, naturalSize.height);
  const flight = createFlight(dialog, sourceImg.currentSrc || sourceImg.src, target);
  dialog.classList.add('is-flying', 'is-leaving');
  const keyframes = flightFrames(cardRect, target, easeReturn);
  await fly(flight, { frame: keyframes.frame.reverse(), photo: keyframes.photo.reverse() }, CLOSE_DURATION);
  flight.frame.remove();
  dialog.classList.remove('is-flying', 'is-leaving');
};
