const ICONO_PLAY = '<svg class="icono icono-play" viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" /></svg>';
const ICONO_PAUSA = '<svg class="icono" viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>';
const ICONO_CORAZON = '<svg class="reproductor__corazon" viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1L12 21l7.7-7.6 1.1-1a5.5 5.5 0 0 0 0-7.8z" /></svg>';
const ICONO_VOLUMEN = '<svg class="icono" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5z" /><path d="M15.5 8.5a5 5 0 0 1 0 7" /><path d="M18.5 5.5a9 9 0 0 1 0 13" /></svg>';
const ICONO_SILENCIADO = '<svg class="icono" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5z" /><path d="m22 9-6 6" /><path d="m16 9 6 6" /></svg>';

const BARRAS = [
  { altura: 7, duracion: 0.9 },
  { altura: 12, duracion: 1.15 },
  { altura: 9, duracion: 0.75 },
  { altura: 14, duracion: 1.3 },
];

export function crearBarraMusica(music) {
  const raiz = document.createElement('div');
  raiz.className = 'reproductor';
  raiz.id = 'reproductor';
  raiz.innerHTML = `
    <div class="reproductor__vidrio">
      <button class="reproductor__play" type="button" aria-label="Reproducir">
        ${ICONO_PLAY}
      </button>
      <div class="reproductor__info">
        <div class="reproductor__fila">
          <span class="reproductor__eq" aria-hidden="true">
            ${BARRAS.map((barra, indice) => `<span style="height:${barra.altura}px;--dur:${barra.duracion}s;--retraso:${(indice * 0.12).toFixed(2)}s"></span>`).join('')}
          </span>
          <p class="reproductor__titulo">Canción Favorita</p>
          ${ICONO_CORAZON}
        </div>
        <div class="reproductor__meta">
          <div class="reproductor__pista"><span class="reproductor__relleno"></span></div>
          <span class="reproductor__artista">¡feliz cumpleaños!</span>
        </div>
      </div>
      <button class="reproductor__silencio" type="button" aria-label="Silenciar">
        ${ICONO_VOLUMEN}
      </button>
    </div>
  `;

  const botonPlay = raiz.querySelector('.reproductor__play');
  const botonSilencio = raiz.querySelector('.reproductor__silencio');
  const ecualizador = raiz.querySelector('.reproductor__eq');
  const corazon = raiz.querySelector('.reproductor__corazon');
  const relleno = raiz.querySelector('.reproductor__relleno');

  botonPlay.addEventListener('click', () => music.toggle());
  botonSilencio.addEventListener('click', () => music.toggleMute());

  function actualizar(estado) {
    const suena = estado.isPlaying && !estado.isMuted;
    const visible = estado.isReady || estado.isPlaying || estado.isUnavailable;

    raiz.classList.toggle('is-visible', visible);
    document.body.classList.toggle('musica-activa', visible);

    botonPlay.innerHTML = estado.isPlaying ? ICONO_PAUSA : ICONO_PLAY;
    botonPlay.setAttribute('aria-label', estado.isPlaying ? 'Pausar' : 'Reproducir');

    ecualizador.classList.toggle('is-sonando', suena);
    corazon.classList.toggle('is-lleno', suena);
    corazon.setAttribute('fill', suena ? 'currentColor' : 'none');

    relleno.style.transform = `scaleX(${Math.max(estado.progress, 0.015)})`;

    botonSilencio.innerHTML = estado.isMuted ? ICONO_SILENCIADO : ICONO_VOLUMEN;
    botonSilencio.setAttribute('aria-label', estado.isMuted ? 'Activar sonido' : 'Silenciar');
  }

  music.subscribe(actualizar);

  return raiz;
}
