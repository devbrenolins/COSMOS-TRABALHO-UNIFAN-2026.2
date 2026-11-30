import { prefersReducedMotion } from '../scene/quality.js';

/**
 * Efeito 2.5D sobre uma fotografia 2D: inclinação em perspectiva, luz que acompanha o ponteiro
 * e uma camada de poeira em parallax. É um efeito visual — a foto não ganha volume real.
 */
export const createDepthEffect = ({ stage, photo, light, dust, toggle }) => {
  // Em telas de toque começa desligado (economia de bateria); o usuário pode ativar.
  const touchFirst = window.matchMedia('(hover: none)').matches;
  const state = { x: 0, y: 0, tx: 0, ty: 0, enabled: !prefersReducedMotion() && !touchFirst, frame: null, lastInput: 0 };

  const apply = () => {
    const { x, y } = state;
    photo.style.setProperty('--tilt-x', `${(-y * 5).toFixed(3)}deg`);
    photo.style.setProperty('--tilt-y', `${(x * 7).toFixed(3)}deg`);
    light.style.transform = `translate3d(${(x * 18).toFixed(2)}%, ${(y * 18).toFixed(2)}%, 0)`;
    dust.style.transform = `translate3d(${(-x * 26).toFixed(2)}px, ${(-y * 18).toFixed(2)}px, 0)`;
  };

  const tick = (now) => {
    state.frame = requestAnimationFrame(tick);
    if (now - state.lastInput > 2200) {
      // Sem interação (ex.: telas de toque): deriva lenta e contínua.
      state.tx = Math.sin(now / 3100) * 0.45;
      state.ty = Math.cos(now / 3900) * 0.3;
    }
    state.x += (state.tx - state.x) * 0.06;
    state.y += (state.ty - state.y) * 0.06;
    apply();
  };

  const onPointerMove = (event) => {
    const rect = stage.getBoundingClientRect();
    state.tx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    state.ty = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    state.lastInput = performance.now();
  };

  const render = () => {
    stage.classList.toggle('has-depth', state.enabled);
    toggle.setAttribute('aria-pressed', String(state.enabled));
    if (!state.enabled) {
      Object.assign(state, { x: 0, y: 0, tx: 0, ty: 0 });
      apply();
    }
  };

  const start = () => {
    if (!state.enabled || state.frame !== null) return;
    state.frame = requestAnimationFrame(tick);
  };

  const stop = () => {
    if (state.frame !== null) cancelAnimationFrame(state.frame);
    state.frame = null;
  };

  stage.addEventListener('pointermove', onPointerMove);
  toggle.addEventListener('click', () => {
    state.enabled = !state.enabled;
    render();
    if (state.enabled) start(); else stop();
  });

  render();

  return { start, stop };
};
