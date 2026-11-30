import { needsSafariFixes } from '../lib/detectBrowser.js';

const VIDEO_ID = 'qu4Tw7ocewc';
const API_URL = 'https://www.youtube.com/iframe_api';

let apiPromise = null;
let scriptRequested = false;

function loadYouTubeApi() {
  if (apiPromise) return apiPromise;

  apiPromise = new Promise((resolve, reject) => {
    if (window.YT?.Player) {
      resolve(window.YT);
      return;
    }

    const previous = window.onYouTubeIframeAPIReady;
    let settled = false;
    const timeout = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error('YouTube API timeout'));
    }, 12000);

    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      if (window.YT?.Player) resolve(window.YT);
      else reject(new Error('YouTube API unavailable'));
    };

    if (!scriptRequested) {
      scriptRequested = true;
      const existing = document.querySelector(`script[src="${API_URL}"]`);
      if (!existing) {
        const script = document.createElement('script');
        script.src = API_URL;
        script.async = true;
        document.head.appendChild(script);
      }
    }
  }).catch((error) => {
    apiPromise = null;
    scriptRequested = false;
    throw error;
  });

  return apiPromise;
}

const listeners = new Set();
const state = {
  isPlaying: false,
  isMuted: false,
  isReady: false,
  isUnavailable: false,
  isVisible: false,
  progress: 0,
};

let player = null;
let mount = null;
let progressTimer = null;
let reanudarTrasVelasPendiente = false;
let wantsToPlay = false;
let activationTimer = null;
let fallbackButton = null;

function getState() {
  return { ...state };
}

function ocultarBotonMusica() {
  if (fallbackButton) fallbackButton.hidden = true;
}

function mostrarBotonMusica() {
  if (!needsSafariFixes) return;
  if (!fallbackButton) {
    fallbackButton = document.createElement('button');
    fallbackButton.type = 'button';
    fallbackButton.className = 'activar-musica';
    fallbackButton.textContent = 'Activar música';
    fallbackButton.addEventListener('click', () => {
      ocultarBotonMusica();
      wantsToPlay = true;
      if (player) {
        try {
          player.playVideo();
        } catch {
          start();
        }
      } else {
        start();
      }
      programarVerificacionMusica();
    });
    document.body.appendChild(fallbackButton);
  }
  fallbackButton.hidden = false;
}

function programarVerificacionMusica() {
  if (!needsSafariFixes) return;
  if (activationTimer !== null) window.clearTimeout(activationTimer);
  activationTimer = window.setTimeout(() => {
    activationTimer = null;
    if (!wantsToPlay || state.isPlaying || state.isUnavailable) return;
    mostrarBotonMusica();
  }, 2200);
}

function notificar() {
  for (const listener of listeners) listener(getState());
}

function sincronizarProgreso() {
  if (state.isPlaying && progressTimer === null) {
    progressTimer = window.setInterval(() => {
      if (!player) return;
      try {
        const duration = player.getDuration();
        const current = player.getCurrentTime();
        if (duration > 0) {
          actualizar({ progress: Math.min(1, Math.max(0, current / duration)) });
        }
      } catch {
        return;
      }
    }, 500);
  } else if (!state.isPlaying && progressTimer !== null) {
    window.clearInterval(progressTimer);
    progressTimer = null;
  }
}

function actualizar(cambios) {
  let huboCambio = false;
  for (const [clave, valor] of Object.entries(cambios)) {
    if (state[clave] === valor) continue;
    state[clave] = valor;
    huboCambio = true;
  }
  if (!huboCambio) return;
  notificar();
  sincronizarProgreso();
}

function subscribe(listener) {
  listeners.add(listener);
  listener(getState());
  return () => listeners.delete(listener);
}

function crearPlayer() {
  if (player) return true;
  const YT = window.YT;
  if (!YT?.Player || !mount) return false;

  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  mount.appendChild(host);

  try {
    player = new YT.Player(host, {
      videoId: VIDEO_ID,
      playerVars: {
        autoplay: needsSafariFixes ? 0 : 1,
        loop: 1,
        playlist: VIDEO_ID,
        playsinline: 1,
        controls: 0,
        rel: 0,
        modestbranding: 1,
        disablekb: 1,
        fs: 0,
      },
      events: {
        onReady: (event) => {
          actualizar({ isReady: true });
          if (needsSafariFixes && !wantsToPlay) return;
          try {
            event.target.playVideo();
          } catch {
            return;
          }
          if (needsSafariFixes) programarVerificacionMusica();
        },
        onStateChange: (event) => {
          if (event.data === 1) {
            ocultarBotonMusica();
            actualizar({ isPlaying: true, isUnavailable: false });
          } else if (event.data === 2) {
            actualizar({ isPlaying: false });
          } else if (event.data === 0) {
            actualizar({ isPlaying: false });
            try {
              event.target.playVideo();
            } catch {
              return;
            }
          }
        },
        onError: () => {
          actualizar({ isPlaying: false, isUnavailable: true });
        },
      },
    });
    return true;
  } catch {
    actualizar({ isUnavailable: true });
    return false;
  }
}

function establecerVisible(visible) {
  actualizar({ isVisible: Boolean(visible) });
}

function start() {
  wantsToPlay = true;
  if (player) {
    try {
      player.playVideo();
    } catch {
      return;
    }
    if (needsSafariFixes) programarVerificacionMusica();
    return;
  }

  if (window.YT?.Player) {
    crearPlayer();
    if (needsSafariFixes) programarVerificacionMusica();
    return;
  }

  void loadYouTubeApi()
    .then(() => {
      crearPlayer();
      if (needsSafariFixes) programarVerificacionMusica();
    })
    .catch(() => actualizar({ isUnavailable: true }));
}

function toggle() {
  if (!player) {
    start();
    return;
  }
  try {
    if (state.isPlaying) {
      wantsToPlay = false;
      ocultarBotonMusica();
      player.pauseVideo();
      actualizar({ isPlaying: false });
    } else {
      wantsToPlay = true;
      player.playVideo();
      actualizar({ isPlaying: true });
      if (needsSafariFixes) programarVerificacionMusica();
    }
  } catch {
    start();
  }
}

function toggleMute() {
  if (!player) return;
  try {
    if (player.isMuted()) {
      player.unMute();
      actualizar({ isMuted: false });
    } else {
      player.mute();
      actualizar({ isMuted: true });
    }
  } catch {
    return;
  }
}

function pause() {
  if (!player) return;
  wantsToPlay = false;
  ocultarBotonMusica();
  if (activationTimer !== null) {
    window.clearTimeout(activationTimer);
    activationTimer = null;
  }
  try {
    player.pauseVideo();
    actualizar({ isPlaying: false });
  } catch {
    return;
  }
}

function resume() {
  if (!player) {
    start();
    return;
  }
  wantsToPlay = true;
  try {
    player.playVideo();
    actualizar({ isPlaying: true });
    if (needsSafariFixes) programarVerificacionMusica();
  } catch {
    start();
  }
}

function reiniciar() {
  if (!player) {
    start();
    return;
  }
  wantsToPlay = true;
  try {
    player.seekTo(0, true);
    player.playVideo();
    actualizar({ progress: 0, isPlaying: true });
    if (needsSafariFixes) programarVerificacionMusica();
  } catch {
    start();
  }
}

function reset() {
  reanudarTrasVelasPendiente = false;
  wantsToPlay = false;
  ocultarBotonMusica();
  if (activationTimer !== null) {
    window.clearTimeout(activationTimer);
    activationTimer = null;
  }
  if (player) {
    try {
      player.pauseVideo();
      player.seekTo(0, true);
    } catch {
      return;
    }
  }
  actualizar({
    isPlaying: false,
    isMuted: false,
    isReady: false,
    isUnavailable: false,
    isVisible: false,
    progress: 0,
  });
}

function pausarParaMicrofono() {
  reanudarTrasVelasPendiente = state.isPlaying;
  if (reanudarTrasVelasPendiente) pause();
}

function reanudarTrasVelas() {
  if (!reanudarTrasVelasPendiente) return;
  reanudarTrasVelasPendiente = false;
  resume();
}

function init() {
  if (mount) return;
  mount = document.createElement('div');
  mount.className = 'montaje-youtube';
  mount.setAttribute('aria-hidden', 'true');
  document.body.appendChild(mount);
  void loadYouTubeApi()
    .then(() => {
      if (needsSafariFixes && !player) crearPlayer();
    })
    .catch(() => {});
  window.addEventListener('pagehide', () => {
    if (progressTimer !== null) window.clearInterval(progressTimer);
    progressTimer = null;
    try {
      player?.destroy();
    } catch {
      return;
    }
    player = null;
  }, { once: true });
}

export const music = {
  init,
  subscribe,
  getState,
  start,
  toggle,
  toggleMute,
  pause,
  resume,
  reiniciar,
  reset,
  establecerVisible,
  pausarParaMicrofono,
  reanudarTrasVelas,
};
