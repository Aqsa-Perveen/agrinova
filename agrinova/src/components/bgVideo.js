// Background video for the sign-in and registration brand panels.
// Same rules as the homepage hero: no clip for reduced motion, Data Saver or
// phones, a visible pause control, and the still photograph underneath.
import { icon } from '../utils/icons.js';
import { PHOTOS } from '../config/constants.js';
import { t } from '../services/language.js';

export function videoLayer() {
  return `<video class="auth-video" data-bg-video muted loop playsinline preload="none"
    tabindex="-1" aria-hidden="true"></video>`;
}

export function videoToggle() {
  return `<button class="hero-video-toggle auth-video-toggle" type="button" data-video-toggle hidden aria-pressed="false">
    <span data-video-icon>${icon('pause', 'w-4 h-4')}</span>
    <span data-video-label>${t('Pause background video')}</span>
  </button>`;
}

let detachVideo = () => {};

export function mountBgVideo(root, { src = PHOTOS.authVideo, poster = '', minWidth = 1024 } = {}) {
  detachVideo();
  detachVideo = () => {};

  const panel = root.querySelector('[data-video-panel]');
  const video = root.querySelector('[data-bg-video]');
  const toggle = root.querySelector('[data-video-toggle]');
  if (!panel || !video || !toggle) return;

  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  // The panel itself is only shown from 1024px, so a narrower viewport keeps
  // the still photograph and never spends data on the clip.
  const smallScreen = window.matchMedia?.(`(max-width: ${minWidth - 1}px)`).matches;
  const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  const saveData = Boolean(connection?.saveData) || /(^|-)2g$/.test(connection?.effectiveType || '');
  if (reduceMotion || saveData || smallScreen) {
    panel.classList.add('video-static');
    toggle.hidden = true;
    return;
  }

  let userPaused = false;
  let disposed = false;

  const paint = (playing) => {
    toggle.setAttribute('aria-pressed', playing ? 'false' : 'true');
    toggle.querySelector('[data-video-label]').textContent = playing ? t('Pause background video') : t('Play background video');
    toggle.querySelector('[data-video-icon]').innerHTML = playing ? icon('pause', 'w-4 h-4') : icon('play', 'w-4 h-4');
  };

  const tryPlay = () => {
    if (disposed || userPaused) return;
    video.play?.().catch(() => panel.classList.add('video-static'));
  };

  const onPlaying = () => { panel.classList.add('video-on'); toggle.hidden = false; paint(true); };
  const onPause = () => paint(false);
  const onError = () => { panel.classList.add('video-static'); toggle.hidden = true; };
  const onVisibility = () => {
    if (document.hidden) video.pause();
    else tryPlay();
  };
  const onClick = () => {
    if (video.paused) { userPaused = false; tryPlay(); }
    else { userPaused = true; video.pause(); }
  };

  video.addEventListener('playing', onPlaying);
  video.addEventListener('pause', onPause);
  video.addEventListener('error', onError);
  document.addEventListener('visibilitychange', onVisibility);
  toggle.addEventListener('click', onClick);

  detachVideo = () => {
    disposed = true;
    video.pause();
    video.removeAttribute('src');
    video.load?.();
    video.removeEventListener('playing', onPlaying);
    video.removeEventListener('pause', onPause);
    video.removeEventListener('error', onError);
    document.removeEventListener('visibilitychange', onVisibility);
    toggle.removeEventListener('click', onClick);
  };

  // Let the form and the still photograph paint first; the clip is decoration.
  let startTimer = null;
  const start = () => {
    if (disposed) return;
    // The poster is only requested once the clip is actually used.
    if (poster) video.poster = poster;
    video.src = src;
    video.load?.();
    video.addEventListener('canplay', tryPlay, { once: true });
    tryPlay();
  };
  const schedule = () => { startTimer = setTimeout(start, 1400); };
  const onLoad = () => schedule();
  if (document.readyState === 'complete') schedule();
  else window.addEventListener('load', onLoad, { once: true });

  const stopTimer = () => {
    clearTimeout(startTimer);
    window.removeEventListener('load', onLoad);
  };
  const previousDetach = detachVideo;
  detachVideo = () => { stopTimer(); previousDetach(); };
}

export function unmountBgVideo() {
  detachVideo();
}
