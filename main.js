import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { music } from './src/hooks/useMusic.js';
import { crearBarraMusica } from './src/components/MusicPlayerBar.js';
import { needsSafariFixes } from './src/lib/detectBrowser.js';

music.init();
document.body.appendChild(crearBarraMusica(music));

let primeAudioContext = null;
if (needsSafariFixes) {
  document.body.classList.add('safari-ios');
  void import('./src/hooks/useBlowDetector.js')
    .then(({ primeAudioContext: prime }) => {
      primeAudioContext = prime;
    })
    .catch(() => {});
}

const cargaRegalo = document.querySelector('#carga-regalo');
const cargaPastel = document.querySelector('#carga-pastel');
const microPermiso = document.querySelector('#micro-permiso');
const microFlotante = document.querySelector('#micro-flotante');
const soplaGuia = document.querySelector('#sopla-guia');
let microPastelPermitido = false;

try {
  microPastelPermitido = window.sessionStorage.getItem('mic-permiso') === 'granted';
} catch {
  microPastelPermitido = false;
}

function actualizarGuiaPastel(conPermiso) {
  microPastelPermitido = Boolean(conPermiso);
  document.body.classList.toggle('micro-habilitado', microPastelPermitido);
  soplaGuia?.classList.toggle('is-tacto', !microPastelPermitido);
  if (microFlotante) microFlotante.hidden = microPastelPermitido;
  const texto = soplaGuia?.querySelector('.sopla-guia__texto');
  if (texto) {
    texto.textContent = 'Intenta apagar las velas soplando como a unas velas 😉';
  }
}

microFlotante?.addEventListener('click', () => {
  window.dispatchEvent(new CustomEvent('pastel:activar-micro'));
});

actualizarGuiaPastel(microPastelPermitido);

function mostrarCarga(elemento) {
  elemento?.classList.add('is-visible');
}

function ocultarCarga(elemento) {
  elemento?.classList.remove('is-visible');
}

async function pedirMicrofono() {
  if (!navigator.mediaDevices?.getUserMedia || !(window.AudioContext || window.webkitAudioContext)) {
    if (microPermiso) microPermiso.textContent = 'Toca cada vela para apagarla';
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });
    stream.getTracks().forEach((pista) => pista.stop());
    try {
      window.sessionStorage.setItem('mic-permiso', 'granted');
    } catch {
      return;
    }
    if (microPermiso) {
      microPermiso.textContent = 'Micrófono listo para la sorpresa';
      microPermiso.classList.add('is-listo');
    }
    actualizarGuiaPastel(true);
  } catch {
    if (microPermiso) {
      microPermiso.textContent = 'Activa tu micrófono, será para una sorpresa adelante';
      microPermiso.classList.remove('is-listo');
    }
    let yaPermitido = false;
    try {
      yaPermitido = window.sessionStorage.getItem('mic-permiso') === 'granted';
    } catch {
      yaPermitido = false;
    }
    actualizarGuiaPastel(yaPermitido);
  }
}

microPermiso?.addEventListener('click', () => {
  if (microPermiso.classList.contains('is-listo')) return;
  void pedirMicrofono();
});

void pedirMicrofono();

function burstWish(cantidad = 28) {
  const cont = document.createElement('div');
  cont.className = 'pastel-burst';
  cont.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < cantidad; i++) {
    const p = document.createElement('span');
    const a = (i / cantidad) * Math.PI * 2;
    const r = 60 + Math.random() * 120;
    p.style.setProperty('--dx', `${Math.cos(a) * r}px`);
    p.style.setProperty('--dy', `${Math.sin(a) * r - 40}px`);
    p.style.setProperty('--d', `${700 + Math.random() * 500}ms`);
    cont.appendChild(p);
  }
  document.body.appendChild(cont);
  setTimeout(() => cont.remove(), 1400);
}

function starShower(cantidad = 42) {
  const cont = document.createElement('div');
  cont.className = 'pastel-star-shower';
  cont.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < cantidad; i++) {
    const s = document.createElement('span');
    s.style.left = `${Math.random() * 100}%`;
    s.style.animationDelay = `${Math.random() * 900}ms`;
    s.style.animationDuration = `${1800 + Math.random() * 1400}ms`;
    s.style.setProperty('--s', `${4 + Math.random() * 7}px`);
    cont.appendChild(s);
  }
  document.body.appendChild(cont);
  setTimeout(() => cont.remove(), 3600);
}

function confetiExplosion(cantidad = 72) {
  const cont = document.createElement('div');
  cont.className = 'carta-confeti-burst';
  cont.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < cantidad; i++) {
    const pieza = document.createElement('span');
    const angulo = Math.random() * Math.PI * 2;
    const alcance = 80 + Math.random() * Math.min(340, window.innerWidth * 0.72);
    pieza.style.setProperty('--dx', `${Math.cos(angulo) * alcance}px`);
    pieza.style.setProperty('--dy', `${Math.sin(angulo) * alcance - 80}px`);
    pieza.style.setProperty('--giro', `${Math.round(Math.random() * 900 - 450)}deg`);
    pieza.style.setProperty('--d', `${900 + Math.random() * 700}ms`);
    pieza.style.setProperty('--retraso', `${Math.round(Math.random() * 160)}ms`);
    cont.appendChild(pieza);
  }
  document.body.appendChild(cont);
  window.setTimeout(() => cont.remove(), 2200);
}

window.addEventListener('pastel:celebrar', () => {
  burstWish(48);
  starShower(64);
  confetiExplosion();
  soplaGuia?.classList.add('is-oculto');
  if (microFlotante) microFlotante.hidden = true;
});

window.addEventListener('pastel:error', () => ocultarCarga(cargaPastel));

window.addEventListener('pastel:micro-listo', () => {
  actualizarGuiaPastel(true);
});

window.addEventListener('pastel:micro-denegado', () => {
  actualizarGuiaPastel(false);
});

window.addEventListener('pastel:fallback', () => {
  actualizarGuiaPastel(microPastelPermitido);
});

let pastel = null;
async function obtenerPastel() {
  if (pastel) return pastel;
  const { crearCakeBlowStage } = await import('./src/components/CakeBlowStage.js');
  pastel = crearCakeBlowStage({
    music,
    onReady: () => {
      ocultarCarga(cargaPastel);
      actualizarGuiaPastel(microPastelPermitido);
      soplaGuia?.classList.remove('is-oculto');
    },
    onComplete: () => {
      pantalla3.classList.add('is-completa');
      window.dispatchEvent(new CustomEvent('pastel:completo'));
    },
  });
  return pastel;
}

let carta = null;
async function obtenerCarta() {
  if (carta) return carta;
  const { crearFinalLetterStage } = await import('./src/components/FinalLetterStage.js');
  carta = crearFinalLetterStage();
  return carta;
}

const canvas = document.querySelector('#scene');
const respaldo = document.querySelector('#regalo-fallback');
const boton = document.querySelector('#abrir-regalo');
const escena = document.querySelector('.escena');
const destello = document.querySelector('#destello');
const DURACION_TRANSICION = 1;
const reduceMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const pantalla2 = document.querySelector('#recuerdos');
const recuerdos = [...document.querySelectorAll('.recuerdo')];
const botonVolver = document.querySelector('#volver-recuerdos');
const barraProgreso = document.querySelector('#progreso-recuerdos');
const pantalla3 = document.querySelector('#pastel');
const pantalla4 = document.querySelector('#carta-final');
const aro = document.querySelector('#aro-transicion');
const botonVolverCarta = document.querySelector('#volver-a-ver');
const DURACION_FUNDIDO = 0.45;
const temporizadoresTransicion = [];
let volverAlRegalo = () => {};
let galeriaPreparada = false;
let musicaIniciada = false;

function iniciarMusica() {
  if (musicaIniciada) return;
  musicaIniciada = true;
  if (needsSafariFixes && typeof primeAudioContext === 'function') {
    void primeAudioContext();
  }
  music.start();
}

async function mostrarPantalla3() {
  cancelarAvancePastel();
  detenerAutoScroll();
  pantalla2.style.transitionDuration = `${DURACION_FUNDIDO}s`;
  pantalla3.style.transitionDuration = `${DURACION_FUNDIDO}s`;
  pantalla2.classList.remove('is-visible');
  pantalla2.setAttribute('aria-hidden', 'true');
  pantalla3.classList.add('is-visible');
  pantalla3.removeAttribute('aria-hidden');
  music.establecerVisible(false);
  soplaGuia?.classList.add('is-oculto');
  actualizarGuiaPastel(microPastelPermitido);
  mostrarCarga(cargaPastel);
  window.setTimeout(() => {
    pantalla2.style.transitionDuration = '';
    pantalla3.style.transitionDuration = '';
  }, DURACION_FUNDIDO * 1000);
  try {
    const [stage, cartaStage] = await Promise.all([obtenerPastel(), obtenerCarta()]);
    stage.preparar();
    void cartaStage.preparar();
  } catch (error) {
    console.error('No se pudo iniciar el pastel:', error);
    ocultarCarga(cargaPastel);
  }
}

function programarTransicion(funcion, demora) {
  temporizadoresTransicion.push(window.setTimeout(funcion, demora));
}

function limpiarTransicion() {
  for (const temporizador of temporizadoresTransicion) window.clearTimeout(temporizador);
  temporizadoresTransicion.length = 0;
  aro.classList.remove('is-activo');
  destello.classList.remove('is-activo');
}

function animarAroYDestello() {
  aro.classList.remove('is-activo');
  destello.classList.remove('is-activo');
  void aro.offsetWidth;
  aro.classList.add('is-activo');
  programarTransicion(() => destello.classList.add('is-activo'), 220);
}

function mostrarPantalla4() {
  if (pantalla4.classList.contains('is-visible')) return;
  detenerAutoScroll();
  document.body.classList.remove('en-pastel');
  pantalla3.style.transitionDuration = `${DURACION_FUNDIDO}s`;
  pantalla4.style.transitionDuration = `${DURACION_FUNDIDO}s`;
  pantalla3.classList.remove('is-visible');
  pantalla3.setAttribute('aria-hidden', 'true');
  pantalla4.scrollTop = 0;
  pantalla4.classList.add('is-visible');
  pantalla4.removeAttribute('aria-hidden');
  animarAroYDestello();
  starShower(56);
  iniciarAutoScrollCarta();
  programarTransicion(() => {
    pantalla3.style.transitionDuration = '';
    pantalla4.style.transitionDuration = '';
    try {
      pastel?.reiniciar();
    } catch (error) {
      console.error('No se pudo liberar el pastel:', error);
    }
  }, DURACION_FUNDIDO * 1000);
}

window.addEventListener('pastel:completo', mostrarPantalla4);

function volverAlInicio() {
  limpiarTransicion();
  cancelarAvancePastel();
  detenerAutoScroll();
  pantalla4.classList.remove('is-visible');
  pantalla4.setAttribute('aria-hidden', 'true');
  pantalla4.scrollTop = 0;
  pantalla3.classList.remove('is-visible', 'is-completa');
  pantalla3.setAttribute('aria-hidden', 'true');
  pantalla2.scrollTop = 0;
  pantalla2.style.transitionDuration = '';
  pantalla3.style.transitionDuration = '';
  pantalla4.style.transitionDuration = '';
  barraProgreso.style.transform = 'scaleX(0)';
  recuerdos.forEach((recuerdo) => recuerdo.classList.remove('is-visible'));
  galeriaPreparada = false;
  musicaIniciada = false;
  soplaGuia?.classList.add('is-oculto');
  actualizarGuiaPastel(false);
  ocultarCarga(cargaPastel);
  document.body.classList.remove('en-pastel', 'musica-activa');
  try {
    pastel?.reiniciar();
  } catch (error) {
    console.error('No se pudo reiniciar el pastel:', error);
  }
  try {
    carta?.reiniciar();
  } catch (error) {
    console.error('No se pudo reiniciar la carta:', error);
  }
  volverAlRegalo();
  music.reset();
  void import('./src/hooks/useBlowDetector.js')
    .then(({ resetMicrophone }) => resetMicrophone())
    .finally(() => void pedirMicrofono());
}

botonVolverCarta?.addEventListener('click', volverAlInicio);

function actualizarProgreso() {
  const recorrido = pantalla2.scrollHeight - pantalla2.clientHeight;
  const avance = recorrido > 0 ? Math.min(pantalla2.scrollTop / recorrido, 1) : 0;
  barraProgreso.style.transform = `scaleX(${avance})`;
}

pantalla2.addEventListener('scroll', actualizarProgreso, { passive: true });
window.addEventListener('resize', actualizarProgreso, { passive: true });

let avancePastel = false;
let temporizadorAvancePastel = 0;

function cancelarAvancePastel() {
  window.clearTimeout(temporizadorAvancePastel);
  temporizadorAvancePastel = 0;
  avancePastel = false;
}

function verificarFinalGaleria() {
  if (avancePastel || !pantalla2.classList.contains('is-visible')) return;
  const recorrido = pantalla2.scrollHeight - pantalla2.clientHeight;
  if (recorrido <= 0 || pantalla2.scrollTop < recorrido - 24) return;
  avancePastel = true;
  temporizadorAvancePastel = window.setTimeout(() => {
    temporizadorAvancePastel = 0;
    if (pantalla2.classList.contains('is-visible')) {
      void mostrarPantalla3();
    } else {
      avancePastel = false;
    }
  }, 600);
}

pantalla2.addEventListener('scroll', verificarFinalGaleria, { passive: true });

const pistaScroll = document.querySelector('#pista-scroll');
const eventosInteraccion = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
const VELOCIDAD_AUTO_SCROLL = 38;
const VELOCIDAD_AUTO_SCROLL_CARTA = 18;
const RETARDO_REANUDAR = 1200;

function crearAutoScroll({ elemento, pista = null, velocidad, retardoInicio = 850, alAvanzar, alLlegarAlFinal }) {
  let cuadro = 0;
  let temporizador = 0;
  let temporizadorReanudacion = 0;
  let interrumpido = false;
  let activo = false;

  function enFinal() {
    const recorrido = elemento.scrollHeight - elemento.clientHeight;
    return recorrido <= 0 || elemento.scrollTop >= recorrido - 2;
  }

  function cancelarReanudacion() {
    window.clearTimeout(temporizadorReanudacion);
    temporizadorReanudacion = 0;
  }

  function programarReanudacion() {
    cancelarReanudacion();
    if (!activo || !elemento.classList.contains('is-visible')) return;
    if (reduceMovimiento || cuadro || temporizador) return;
    if (enFinal()) return;
    temporizadorReanudacion = window.setTimeout(() => {
      temporizadorReanudacion = 0;
      if (!activo || !elemento.classList.contains('is-visible')) return;
      if (reduceMovimiento || enFinal()) return;
      arrancar();
    }, RETARDO_REANUDAR);
  }

  function pausar() {
    if (!activo) return;
    window.clearTimeout(temporizador);
    temporizador = 0;
    if (cuadro) window.cancelAnimationFrame(cuadro);
    cuadro = 0;
    interrumpido = true;
    pista?.classList.add('is-oculto');
    programarReanudacion();
  }

  function parar() {
    activo = false;
    window.clearTimeout(temporizador);
    temporizador = 0;
    cancelarReanudacion();
    if (cuadro) window.cancelAnimationFrame(cuadro);
    cuadro = 0;
    interrumpido = false;
    pista?.classList.add('is-oculto');
    for (const evento of eventosInteraccion) elemento.removeEventListener(evento, pausar);
  }

  function arrancar() {
    cancelarReanudacion();
    if (!activo || cuadro || temporizador) return;
    if (!elemento.classList.contains('is-visible')) return;
    if (reduceMovimiento || elemento.scrollHeight <= elemento.clientHeight + 8) {
      parar();
      return;
    }
    interrumpido = false;
    let ultimo = performance.now();
    let posicion = elemento.scrollTop;
    const paso = (ahora) => {
      const delta = Math.min((ahora - ultimo) / 1000, 0.05);
      ultimo = ahora;
      posicion += velocidad * delta;
      const recorrido = elemento.scrollHeight - elemento.clientHeight;
      if (posicion >= recorrido - 1) {
        elemento.scrollTop = recorrido;
        cuadro = 0;
        alAvanzar?.();
        alLlegarAlFinal?.();
        return;
      }
      elemento.scrollTop = posicion;
      alAvanzar?.();
      cuadro = window.requestAnimationFrame(paso);
    };
    cuadro = window.requestAnimationFrame(paso);
  }

  function iniciar() {
    parar();
    if (reduceMovimiento) return;
    activo = true;
    pista?.classList.remove('is-oculto');
    for (const evento of eventosInteraccion) {
      elemento.addEventListener(evento, pausar, { passive: true });
    }
    temporizador = window.setTimeout(() => {
      temporizador = 0;
      arrancar();
    }, retardoInicio);
  }

  elemento.addEventListener('scroll', () => {
    if (interrumpido) programarReanudacion();
  }, { passive: true });

  return { iniciar, parar };
}

const autoScrollRecuerdos = crearAutoScroll({
  elemento: pantalla2,
  pista: pistaScroll,
  velocidad: VELOCIDAD_AUTO_SCROLL,
  retardoInicio: 850,
  alAvanzar: actualizarProgreso,
  alLlegarAlFinal: verificarFinalGaleria,
});

const autoScrollCarta = crearAutoScroll({
  elemento: pantalla4,
  velocidad: VELOCIDAD_AUTO_SCROLL_CARTA,
  retardoInicio: 1600,
});

function detenerAutoScroll() {
  autoScrollRecuerdos.parar();
  autoScrollCarta.parar();
}

function iniciarAutoScroll() {
  autoScrollRecuerdos.iniciar();
}

function iniciarAutoScrollCarta() {
  autoScrollCarta.iniciar();
}

function mostrarPantalla2() {
  cancelarAvancePastel();
  pantalla2.scrollTop = 0;
  if (!galeriaPreparada) prepararGaleria();
  music.establecerVisible(true);
  pantalla2.classList.add('is-visible');
  pantalla2.removeAttribute('aria-hidden');
  escena.classList.add('is-oculta');
  escena.setAttribute('aria-hidden', 'true');
  actualizarProgreso();
  iniciarAutoScroll();
}

function ocultarPantalla2() {
  cancelarAvancePastel();
  detenerAutoScroll();
  music.establecerVisible(false);
  pantalla2.classList.remove('is-visible');
  pantalla2.setAttribute('aria-hidden', 'true');
  escena.classList.remove('is-oculta');
  escena.removeAttribute('aria-hidden');
}

function activarRespaldo() {
  let abierto = false;
  let temporizador = null;

  function abrir() {
    if (abierto) return;
    abierto = true;
    boton.disabled = true;
    iniciarMusica();
    if (reduceMovimiento) {
      mostrarPantalla2();
      return;
    }
    destello.classList.add('is-activo');
    temporizador = window.setTimeout(() => {
      mostrarPantalla2();
      temporizador = null;
    }, 700);
  }

  function volver() {
    if (temporizador !== null) {
      window.clearTimeout(temporizador);
      temporizador = null;
    }
    destello.classList.remove('is-activo');
    ocultarPantalla2();
    abierto = false;
    boton.disabled = false;
  }

  boton.addEventListener('click', abrir);
  botonVolver.addEventListener('click', volver);
  volverAlRegalo = volver;
}

function prepararGaleria() {
  galeriaPreparada = true;
  if (reduceMovimiento) {
    recuerdos.forEach((recuerdo) => recuerdo.classList.add('is-visible'));
    return;
  }

  const observador = new IntersectionObserver((entradas) => {
    for (const entrada of entradas) {
      if (!entrada.isIntersecting) continue;
      entrada.target.classList.add('is-visible');
      observador.unobserve(entrada.target);
    }
  }, { root: pantalla2, threshold: 0.25, rootMargin: '0px 0px -6% 0px' });
  recuerdos.forEach((recuerdo) => observador.observe(recuerdo));
}

function mostrarRespaldo(error) {
  if (error) console.error('No se pudo cargar el regalo 3D:', error);
  canvas.style.display = 'none';
  respaldo.classList.add('is-visible');
  boton.textContent = 'Ver tu regalo';
  boton.disabled = false;
  ocultarCarga(cargaRegalo);
}

function liberar(raiz) {
  raiz.traverse((objeto) => {
    if (!objeto.geometry) return;
    objeto.geometry.dispose();
    for (const material of [objeto.material].flat()) {
      for (const valor of Object.values(material)) {
        if (valor instanceof THREE.Texture) valor.dispose();
      }
      material.dispose();
    }
  });
}

function encuadrar(raiz, camara, controles) {
  const caja = new THREE.Box3().setFromObject(raiz);
  const tamano = caja.getSize(new THREE.Vector3());
  const centro = caja.getCenter(new THREE.Vector3());
  raiz.position.sub(centro);
  const maximo = Math.max(tamano.x, tamano.y, tamano.z) || 1;
  const fov = THREE.MathUtils.degToRad(camara.fov);
  const distancia = (maximo / (2 * Math.tan(fov / 2))) * 1.93;
  camara.near = Math.max(0.01, distancia / 100);
  camara.far = distancia * 10;
  camara.position.set(0, distancia * 0.18, distancia);
  camara.updateProjectionMatrix();
  controles.target.set(0, 0, 0);
  controles.minDistance = distancia * 0.6;
  controles.maxDistance = distancia * 2;
  controles.update();
  return maximo;
}

function texturaSuave() {
  const lienzo = document.createElement('canvas');
  lienzo.width = 64;
  lienzo.height = 64;
  const contexto = lienzo.getContext('2d');
  const degradado = contexto.createRadialGradient(32, 32, 0, 32, 32, 32);
  degradado.addColorStop(0, 'rgba(255,255,255,1)');
  degradado.addColorStop(0.3, 'rgba(255,255,255,0.72)');
  degradado.addColorStop(1, 'rgba(255,255,255,0)');
  contexto.fillStyle = degradado;
  contexto.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(lienzo);
}

function texturaConfeti() {
  const lienzo = document.createElement('canvas');
  lienzo.width = 32;
  lienzo.height = 64;
  const contexto = lienzo.getContext('2d');
  contexto.fillStyle = '#FFFFFF';
  contexto.beginPath();
  contexto.moveTo(7, 2);
  contexto.lineTo(25, 2);
  contexto.quadraticCurveTo(30, 2, 30, 7);
  contexto.lineTo(30, 57);
  contexto.quadraticCurveTo(30, 62, 25, 62);
  contexto.lineTo(7, 62);
  contexto.quadraticCurveTo(2, 62, 2, 57);
  contexto.lineTo(2, 7);
  contexto.quadraticCurveTo(2, 2, 7, 2);
  contexto.closePath();
  contexto.fill();
  return new THREE.CanvasTexture(lienzo);
}

function crearEfectos(escena, camara, escala, esMovil) {
  const radio = escala * 0.72;
  const grupo = new THREE.Group();
  const suave = texturaSuave();
  const temporal = new THREE.Object3D();
  const aleatorio = (min, max) => min + Math.random() * (max - min);
  const factorParticulas = needsSafariFixes ? 0.5 : 1;
  escena.add(grupo);

  const cantidadChispas = Math.max(1, Math.round((esMovil ? 80 : 140) * factorParticulas));
  const posicionesChispas = new Float32Array(cantidadChispas * 3);
  const coloresChispas = new Float32Array(cantidadChispas * 3);
  const chispas = [];
  const paletaChispas = [0xE8C87A, 0xC9A227, 0xFFF8F0];
  for (let i = 0; i < cantidadChispas; i++) {
    chispas.push({
      x: aleatorio(-radio * 0.85, radio * 0.85),
      y: aleatorio(-radio, radio),
      z: aleatorio(-radio * 0.55, radio * 0.55),
      velocidad: radio * aleatorio(0.14, 0.34),
      fase: aleatorio(0, Math.PI * 2),
      frecuencia: aleatorio(0.7, 1.6),
    });
    new THREE.Color(paletaChispas[i % paletaChispas.length])
      .multiplyScalar(aleatorio(0.75, 1.2))
      .toArray(coloresChispas, i * 3);
  }
  const geometriaChispas = new THREE.BufferGeometry();
  geometriaChispas.setAttribute('position', new THREE.BufferAttribute(posicionesChispas, 3));
  geometriaChispas.setAttribute('color', new THREE.BufferAttribute(coloresChispas, 3));
  const puntosChispas = new THREE.Points(geometriaChispas, new THREE.PointsMaterial({
    size: radio * 0.05,
    map: suave,
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  puntosChispas.frustumCulled = false;
  grupo.add(puntosChispas);

  const hebras = 3;
  const puntosPorHebra = Math.max(1, Math.round((esMovil ? 48 : 76) * factorParticulas));
  const totalEspiral = hebras * puntosPorHebra;
  const posicionesEspiral = new Float32Array(totalEspiral * 3);
  const coloresEspiral = new Float32Array(totalEspiral * 3);
  const paletaEspiral = [0xE8C87A, 0xC9A227, 0xFFF8F0];
  for (let h = 0; h < hebras; h++) {
    for (let i = 0; i < puntosPorHebra; i++) {
      const t = i / (puntosPorHebra - 1);
      const indice = (h * puntosPorHebra + i) * 3;
      new THREE.Color(paletaEspiral[h % paletaEspiral.length])
        .multiplyScalar(0.12 + 0.88 * t)
        .toArray(coloresEspiral, indice);
    }
  }
  const geometriaEspiral = new THREE.BufferGeometry();
  geometriaEspiral.setAttribute('position', new THREE.BufferAttribute(posicionesEspiral, 3));
  geometriaEspiral.setAttribute('color', new THREE.BufferAttribute(coloresEspiral, 3));
  const puntosEspiral = new THREE.Points(geometriaEspiral, new THREE.PointsMaterial({
    size: radio * 0.035,
    map: suave,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  puntosEspiral.frustumCulled = false;
  grupo.add(puntosEspiral);

  const mapaConfeti = texturaConfeti();
  const cantidadConfeti = Math.max(1, Math.round((esMovil ? 48 : 84) * factorParticulas));
  const confeti = [];
  const paletaConfeti = [0xE8C87A, 0xC9A227, 0xF9EEDD, 0xEFB98A];
  const mallaConfeti = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(radio * 0.055, radio * 0.1),
    new THREE.MeshBasicMaterial({
      map: mapaConfeti,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    cantidadConfeti,
  );
  for (let i = 0; i < cantidadConfeti; i++) {
    confeti.push({
      x: aleatorio(-radio * 1.05, radio * 1.05),
      y: aleatorio(-radio, radio),
      z: aleatorio(-radio * 0.35, radio * 0.45),
      velocidad: radio * aleatorio(0.05, 0.12),
      fase: aleatorio(0, Math.PI * 2),
      giroX: aleatorio(0.4, 1.2),
      giroY: aleatorio(0.3, 0.9),
      escala: aleatorio(0.7, 1.25),
    });
    mallaConfeti.setColorAt(i, new THREE.Color(paletaConfeti[i % paletaConfeti.length]));
  }
  mallaConfeti.instanceColor.needsUpdate = true;
  mallaConfeti.frustumCulled = false;
  grupo.add(mallaConfeti);

  const cantidadBokeh = Math.max(1, Math.round((esMovil ? 20 : 34) * factorParticulas));
  const posicionesBokeh = new Float32Array(cantidadBokeh * 3);
  const coloresBokeh = new Float32Array(cantidadBokeh * 3);
  const bokeh = [];
  const paletaBokeh = [0xE8C87A, 0xD9A08C, 0xF3D9B8];
  for (let i = 0; i < cantidadBokeh; i++) {
    bokeh.push({
      x: aleatorio(-radio * 1.25, radio * 1.25),
      y: aleatorio(-radio * 1.1, radio * 1.1),
      z: aleatorio(-radio * 1.5, -radio * 0.9),
      velocidad: radio * aleatorio(0.01, 0.035),
      fase: aleatorio(0, Math.PI * 2),
    });
    new THREE.Color(paletaBokeh[i % paletaBokeh.length])
      .multiplyScalar(aleatorio(0.35, 0.7))
      .toArray(coloresBokeh, i * 3);
  }
  const geometriaBokeh = new THREE.BufferGeometry();
  geometriaBokeh.setAttribute('position', new THREE.BufferAttribute(posicionesBokeh, 3));
  geometriaBokeh.setAttribute('color', new THREE.BufferAttribute(coloresBokeh, 3));
  const puntosBokeh = new THREE.Points(geometriaBokeh, new THREE.PointsMaterial({
    size: radio * 0.3,
    map: suave,
    vertexColors: true,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  puntosBokeh.frustumCulled = false;
  grupo.add(puntosBokeh);

  const aro = { activo: false, tiempo: 0 };
  const grupoAro = new THREE.Group();
  const materialAroDorado = new THREE.MeshBasicMaterial({
    color: 0xE8C87A,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
  });
  const materialAroBlanco = new THREE.MeshBasicMaterial({
    color: 0xFFFDF8,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
  });
  grupoAro.add(new THREE.Mesh(new THREE.RingGeometry(0.84, 1, 96), materialAroDorado));
  grupoAro.add(new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 96), materialAroBlanco));
  grupoAro.visible = false;
  grupo.add(grupoAro);

  function destellar() {
    aro.activo = true;
    aro.tiempo = 0;
    grupoAro.visible = true;
    materialAroDorado.opacity = 0;
    materialAroBlanco.opacity = 0;
  }

  function actualizar(delta, tiempo) {
    for (let i = 0; i < cantidadChispas; i++) {
      const chispa = chispas[i];
      chispa.y += chispa.velocidad * delta;
      if (chispa.y > radio * 1.05) {
        chispa.y = -radio * 1.05;
        chispa.x = aleatorio(-radio * 0.85, radio * 0.85);
        chispa.z = aleatorio(-radio * 0.55, radio * 0.55);
      }
      const indice = i * 3;
      posicionesChispas[indice] = chispa.x + Math.sin(tiempo * chispa.frecuencia + chispa.fase) * radio * 0.04;
      posicionesChispas[indice + 1] = chispa.y;
      posicionesChispas[indice + 2] = chispa.z + Math.cos(tiempo * chispa.frecuencia * 0.7 + chispa.fase) * radio * 0.03;
    }
    geometriaChispas.attributes.position.needsUpdate = true;

    for (let h = 0; h < hebras; h++) {
      for (let i = 0; i < puntosPorHebra; i++) {
        const t = i / (puntosPorHebra - 1);
        const angulo = t * Math.PI * 3.4 + h * (Math.PI * 2 / hebras) + tiempo * 0.6;
        const giro = radio * (0.5 + 0.22 * Math.sin(t * Math.PI));
        const indice = (h * puntosPorHebra + i) * 3;
        posicionesEspiral[indice] = Math.cos(angulo) * giro;
        posicionesEspiral[indice + 1] = -radio * 0.9 + t * radio * 1.8;
        posicionesEspiral[indice + 2] = Math.sin(angulo) * giro * 0.72;
      }
    }
    geometriaEspiral.attributes.position.needsUpdate = true;

    for (let i = 0; i < cantidadConfeti; i++) {
      const pieza = confeti[i];
      pieza.y -= pieza.velocidad * delta;
      if (pieza.y < -radio * 1.15) {
        pieza.y = radio * 1.15;
        pieza.x = aleatorio(-radio * 1.05, radio * 1.05);
      }
      temporal.position.set(
        pieza.x + Math.sin(tiempo * 0.8 + pieza.fase) * radio * 0.07,
        pieza.y,
        pieza.z,
      );
      temporal.rotation.set(tiempo * pieza.giroX + pieza.fase, tiempo * pieza.giroY, pieza.fase);
      temporal.scale.setScalar(pieza.escala);
      temporal.updateMatrix();
      mallaConfeti.setMatrixAt(i, temporal.matrix);
    }
    mallaConfeti.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < cantidadBokeh; i++) {
      const burbuja = bokeh[i];
      burbuja.y += burbuja.velocidad * delta;
      if (burbuja.y > radio * 1.2) burbuja.y = -radio * 1.2;
      const indice = i * 3;
      posicionesBokeh[indice] = burbuja.x + Math.sin(tiempo * 0.2 + burbuja.fase) * radio * 0.05;
      posicionesBokeh[indice + 1] = burbuja.y;
      posicionesBokeh[indice + 2] = burbuja.z;
    }
    geometriaBokeh.attributes.position.needsUpdate = true;

    if (aro.activo) {
      aro.tiempo += delta;
      const progreso = Math.min(aro.tiempo / DURACION_TRANSICION, 1);
      const avance = 1 - Math.pow(1 - progreso, 3);
      const brillo = Math.sin(progreso * Math.PI);
      grupoAro.quaternion.copy(camara.quaternion);
      grupoAro.scale.setScalar(radio * (0.45 + avance * 2.3));
      materialAroDorado.opacity = brillo * 0.95;
      materialAroBlanco.opacity = brillo * 0.8;
      if (progreso >= 1) {
        aro.activo = false;
        grupoAro.visible = false;
      }
    }
  }

  actualizar(0, 0);

  return { actualizar, destellar };
}

async function iniciar() {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch (error) {
    mostrarRespaldo(error);
    activarRespaldo();
    return;
  }

  const esMovil = window.matchMedia('(max-width: 600px)').matches;
  const dprMaximo = needsSafariFixes ? 1.5 : esMovil ? 1.5 : 2;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, dprMaximo));
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  scene.background = null;

  const camara = new THREE.PerspectiveCamera(
    42,
    canvas.clientWidth / canvas.clientHeight,
    0.1,
    100,
  );
  camara.position.set(0, 0.4, 6);

  const generador = new THREE.PMREMGenerator(renderer);
  const entorno = generador.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = entorno;
  generador.dispose();

  const luz = new THREE.DirectionalLight(0xF9EEDD, 2.4);
  luz.position.set(3, 5, 4);
  scene.add(luz);

  const relleno = new THREE.DirectionalLight(0xD9A08C, 1.2);
  relleno.position.set(-4, 2, -3);
  scene.add(relleno);

  scene.add(new THREE.HemisphereLight(0xF9EEDD, 0xD9A08C, 0.7));

  const controles = new OrbitControls(camara, canvas);
  controles.enableDamping = true;
  controles.enablePan = false;
  controles.enableZoom = false;

  const draco = new DRACOLoader().setDecoderPath(
    'https://unpkg.com/three@0.186.0/examples/jsm/libs/draco/gltf/',
  );
  const cargador = new GLTFLoader().setDRACOLoader(draco);

  window.addEventListener('pagehide', () => {
    detenerLoop();
    controles.dispose();
    draco.dispose();
    liberar(scene);
    entorno.dispose();
    renderer.dispose();
  }, { once: true });

  let modelo;
  let efectos;
  let escalaModelo;
  let sinModelo = false;
  let animando = false;
  try {
    const gltf = await cargador.loadAsync('./assets/regalo.glb');
    modelo = gltf.scene;
    scene.add(modelo);
    escalaModelo = encuadrar(modelo, camara, controles);
    efectos = crearEfectos(scene, camara, escalaModelo, esMovil);
    boton.disabled = false;
    ocultarCarga(cargaRegalo);
  } catch (error) {
    mostrarRespaldo(error);
    sinModelo = true;
  }

  const posicionBase = sinModelo ? null : modelo.position.clone();
  const raycaster = new THREE.Raycaster();
  const puntero = new THREE.Vector2();
  let abierto = false;
  let inicioToque = null;
  const transicion = { activo: false, tiempo: 0, destello: false };
  let temporizadorParada = null;

  function dosPixeles() {
    const distancia = camara.position.length();
    const alturaMundo = 2 * distancia * Math.tan(THREE.MathUtils.degToRad(camara.fov) / 2);
    return (2 / canvas.clientHeight) * alturaMundo;
  }

  function mostrarPantalla1() {
    if (temporizadorParada !== null) {
      window.clearTimeout(temporizadorParada);
      temporizadorParada = null;
    }
    ocultarPantalla2();
    destello.classList.remove('is-activo');
    transicion.activo = false;
    abierto = false;
    boton.disabled = false;
    if (!sinModelo) {
      controles.enabled = true;
      modelo.scale.setScalar(1);
      modelo.position.copy(posicionBase);
      iniciarLoop();
    }
  }

  botonVolver.addEventListener('click', mostrarPantalla1);
  volverAlRegalo = mostrarPantalla1;

  function abrir() {
    if (abierto) return;
    abierto = true;
    boton.disabled = true;
    iniciarMusica();
    if (!sinModelo) {
      modelo.position.copy(posicionBase);
      modelo.rotation.y = 0;
      modelo.scale.setScalar(1);
      controles.enabled = false;
    }

    if (reduceMovimiento) {
      mostrarPantalla2();
      if (!sinModelo) {
        temporizadorParada = window.setTimeout(() => {
          detenerLoop();
          temporizadorParada = null;
        }, 50);
      }
      return;
    }

    if (sinModelo) {
      destello.classList.add('is-activo');
      temporizadorParada = window.setTimeout(() => {
        mostrarPantalla2();
        temporizadorParada = null;
      }, 420);
      return;
    }

    efectos.destellar();
    transicion.activo = true;
    transicion.tiempo = 0;
    transicion.destello = false;
  }

  boton.addEventListener('click', abrir);

  canvas.addEventListener('pointerdown', (evento) => {
    inicioToque = { x: evento.clientX, y: evento.clientY };
  });

  canvas.addEventListener('pointerup', (evento) => {
    if (sinModelo || !inicioToque || abierto) return;
    const movimiento = Math.hypot(evento.clientX - inicioToque.x, evento.clientY - inicioToque.y);
    inicioToque = null;
    if (movimiento > 8) return;
    const rect = canvas.getBoundingClientRect();
    puntero.set(
      ((evento.clientX - rect.left) / rect.width) * 2 - 1,
      -((evento.clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(puntero, camara);
    if (raycaster.intersectObject(modelo, true).length > 0) abrir();
  });

  function redimensionar() {
    const ancho = canvas.clientWidth;
    const alto = canvas.clientHeight;
    const dpr = renderer.getPixelRatio();
    if (canvas.width === Math.floor(ancho * dpr) && canvas.height === Math.floor(alto * dpr)) return;
    renderer.setSize(ancho, alto, false);
    camara.aspect = ancho / alto;
    camara.updateProjectionMatrix();
  }

  const temporizador = new THREE.Timer();

  function cuadro(tiempo) {
    if (sinModelo) return;
    temporizador.update(tiempo);
    const delta = temporizador.getDelta();
    const transcurrido = temporizador.getElapsed();
    redimensionar();
    controles.update(delta);
    if (!abierto && !reduceMovimiento) {
      modelo.rotation.y = Math.sin(transcurrido * 2.1) * THREE.MathUtils.degToRad(1);
      const desplazamiento = dosPixeles();
      modelo.position.set(
        posicionBase.x + Math.sin(transcurrido * 2.7) * desplazamiento,
        posicionBase.y + Math.cos(transcurrido * 3.1) * desplazamiento,
        posicionBase.z,
      );
    }
    if (transicion.activo) {
      transicion.tiempo += delta;
      const avance = Math.min(transicion.tiempo / DURACION_TRANSICION, 1);
      const suave = 1 - Math.pow(1 - avance, 3);
      modelo.scale.setScalar(1 + 0.16 * suave);
      modelo.position.set(
        posicionBase.x,
        posicionBase.y,
        posicionBase.z + escalaModelo * 0.12 * suave,
      );
      if (!transicion.destello && avance >= 0.8) {
        transicion.destello = true;
        destello.classList.add('is-activo');
        mostrarPantalla2();
      }
      if (avance >= 1) {
        transicion.activo = false;
        temporizadorParada = window.setTimeout(() => {
          detenerLoop();
          temporizadorParada = null;
        }, 700);
      }
    }
    if (!reduceMovimiento || abierto) efectos.actualizar(delta, transcurrido);
    renderer.render(scene, camara);
  }

  function iniciarLoop() {
    if (animando || sinModelo) return;
    animando = true;
    renderer.setAnimationLoop(cuadro);
  }

  function detenerLoop() {
    animando = false;
    renderer.setAnimationLoop(null);
  }

  if (needsSafariFixes) {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        detenerLoop();
      } else if (!escena.classList.contains('is-oculta')) {
        iniciarLoop();
      }
    });
  }

  iniciarLoop();
}

iniciar();
