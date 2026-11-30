import { prefersReducedMotion } from '../scene/quality.js';

const EASE_TRAVEL = 'cubic-bezier(0.7, 0, 0.2, 1)';
const EASE_RETURN = 'cubic-bezier(0.5, 0, 0.3, 1)';
const OPEN_DURATION = 1100;
const CLOSE_DURATION = 700;

const isVisibleInViewport = (rect) => rect.width > 0 && rect.bottom > 0 && rect.top < window.innerHeight;

/** Retângulo ocupado pela foto com object-fit: contain dentro de `box`. */
export const containRect = (box, naturalWidth, naturalHeight) => {
  if (!naturalWidth || !naturalHeight) return box;
  const scale = Math.min(box.width / naturalWidth, box.height / naturalHeight);
  const width = naturalWidth * scale;
  const height = naturalHeight * scale;
  return { left: box.left + (box.width - width) / 2, top: box.top + (box.height - height) / 2, width, height };
};

/**
 * Keyframes que levam a foto do recorte do card (object-fit: cover) até seu tamanho final.
 * A escala inicial cobre o card e um clip-path reproduz o recorte, então a imagem "sai" do card sem distorção.
 */
const flightKeyframes = (cardRect, target) => {
  const k = Math.max(cardRect.width / target.width, cardRect.height / target.height);
  const dx = cardRect.left + cardRect.width / 2 - (target.left + target.width / 2);
  const dy = cardRect.top + cardRect.height / 2 - (target.top + target.height / 2);
  const insetX = Math.max(0, (target.width * k - cardRect.width) / (2 * k));
  const insetY = Math.max(0, (target.height * k - cardRect.height) / (2 * k));
  const radius = 10 / k;
  return [
    { transform: `translate(${dx}px, ${dy}px) scale(${k})`, clipPath: `inset(${insetY}px ${insetX}px round ${radius}px)`, filter: 'brightness(0.9)' },
    { transform: 'translate(0, 0) scale(1)', clipPath: 'inset(0px 0px round 0px)', filter: 'brightness(1)' },
  ];
};

const createFlight = (host, src, rect) => {
  const flight = document.createElement('img');
  flight.className = 'flight';
  flight.src = src;
  flight.alt = '';
  flight.setAttribute('aria-hidden', 'true');
  Object.assign(flight.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` });
  host.append(flight);
  return flight;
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

  const animation = flight.animate(flightKeyframes(cardRect, target), { duration: OPEN_DURATION, easing: EASE_TRAVEL, fill: 'both' });
  await finished(animation);

  dialog.classList.remove('is-flying');
  dialog.classList.add('is-revealed');
  requestAnimationFrame(() => flight.remove());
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
  const animation = flight.animate(flightKeyframes(cardRect, target).reverse(), { duration: CLOSE_DURATION, easing: EASE_RETURN, fill: 'both' });
  await finished(animation);
  flight.remove();
  dialog.classList.remove('is-flying', 'is-leaving');
};
