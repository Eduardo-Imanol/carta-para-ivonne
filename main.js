import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const canvas = document.querySelector('#scene');
const respaldo = document.querySelector('#regalo-fallback');
const boton = document.querySelector('#abrir-regalo');
const escena = document.querySelector('.escena');

function prepararPantalla2() {
  const pantalla = document.createElement('section');
  pantalla.id = 'recuerdos';
  pantalla.className = 'pantalla-recuerdos';
  pantalla.setAttribute('aria-hidden', 'true');
  const titulo = document.createElement('h2');
  titulo.textContent = 'Tiempo de Recuerdos';
  pantalla.append(titulo);
  document.body.append(pantalla);
  return pantalla;
}

function mostrarRespaldo(error) {
  if (error) console.error('No se pudo cargar el regalo 3D:', error);
  canvas.style.display = 'none';
  respaldo.classList.add('is-visible');
  boton.textContent = 'Ver tu regalo';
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

function crearEfectos(escena, escala, esMovil) {
  const radio = escala * 0.72;
  const grupo = new THREE.Group();
  const suave = texturaSuave();
  const temporal = new THREE.Object3D();
  const aleatorio = (min, max) => min + Math.random() * (max - min);
  escena.add(grupo);

  const cantidadChispas = esMovil ? 80 : 140;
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
  const puntosPorHebra = esMovil ? 48 : 76;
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
  const cantidadConfeti = esMovil ? 48 : 84;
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

  const cantidadBokeh = esMovil ? 20 : 34;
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

  const explosion = { activa: false, tiempo: 0, duracion: 1.5 };

  const cantidadExplosion = esMovil ? 64 : 110;
  const piezasExplosion = [];
  const mallaExplosion = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(radio * 0.06, radio * 0.11),
    new THREE.MeshBasicMaterial({
      map: mapaConfeti,
      transparent: true,
      opacity: 1,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    cantidadExplosion,
  );
  for (let i = 0; i < cantidadExplosion; i++) {
    piezasExplosion.push({
      posicion: new THREE.Vector3(),
      velocidad: new THREE.Vector3(),
      giro: new THREE.Vector3(aleatorio(-6, 6), aleatorio(-6, 6), aleatorio(-3, 3)),
      fase: aleatorio(0, Math.PI * 2),
      escala: aleatorio(0.8, 1.4),
    });
    mallaExplosion.setColorAt(i, new THREE.Color(paletaConfeti[i % 2]));
  }
  mallaExplosion.instanceColor.needsUpdate = true;
  mallaExplosion.frustumCulled = false;
  mallaExplosion.visible = false;
  grupo.add(mallaExplosion);

  const cantidadLuz = esMovil ? 70 : 120;
  const posicionesLuz = new Float32Array(cantidadLuz * 3);
  const coloresLuz = new Float32Array(cantidadLuz * 3);
  const luces = [];
  const paletaLuz = [0xE8C87A, 0xFFF8F0, 0xC9A227];
  for (let i = 0; i < cantidadLuz; i++) {
    luces.push({ posicion: new THREE.Vector3(), velocidad: new THREE.Vector3() });
    new THREE.Color(paletaLuz[i % paletaLuz.length])
      .multiplyScalar(aleatorio(0.8, 1.2))
      .toArray(coloresLuz, i * 3);
  }
  const geometriaLuz = new THREE.BufferGeometry();
  geometriaLuz.setAttribute('position', new THREE.BufferAttribute(posicionesLuz, 3));
  geometriaLuz.setAttribute('color', new THREE.BufferAttribute(coloresLuz, 3));
  const puntosLuz = new THREE.Points(geometriaLuz, new THREE.PointsMaterial({
    size: radio * 0.07,
    map: suave,
    vertexColors: true,
    transparent: true,
    opacity: 1,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  puntosLuz.frustumCulled = false;
  puntosLuz.visible = false;
  grupo.add(puntosLuz);

  function explotar() {
    explosion.activa = true;
    explosion.tiempo = 0;
    mallaExplosion.visible = true;
    puntosLuz.visible = true;
    mallaExplosion.material.opacity = 1;
    puntosLuz.material.opacity = 1;
    for (const pieza of piezasExplosion) {
      pieza.posicion.set(
        aleatorio(-radio * 0.08, radio * 0.08),
        aleatorio(-radio * 0.08, radio * 0.08),
        aleatorio(-radio * 0.08, radio * 0.08),
      );
      const angulo = aleatorio(0, Math.PI * 2);
      const fuerza = radio * aleatorio(0.9, 2.2);
      pieza.velocidad.set(
        Math.cos(angulo) * fuerza,
        aleatorio(-0.35, 1) * fuerza + radio * 0.6,
        Math.sin(angulo) * fuerza * 0.6,
      );
    }
    for (const luz of luces) {
      luz.posicion.set(0, 0, 0);
      luz.velocidad.set(aleatorio(-1, 1), aleatorio(-1, 1), aleatorio(-1, 1))
        .normalize()
        .multiplyScalar(radio * aleatorio(1.4, 3.2));
    }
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

    if (explosion.activa) {
      explosion.tiempo += delta;
      const progreso = Math.min(explosion.tiempo / explosion.duracion, 1);
      for (let i = 0; i < cantidadExplosion; i++) {
        const pieza = piezasExplosion[i];
        pieza.velocidad.y -= radio * 1.8 * delta;
        pieza.posicion.addScaledVector(pieza.velocidad, delta);
        temporal.position.copy(pieza.posicion);
        temporal.rotation.set(
          explosion.tiempo * pieza.giro.x + pieza.fase,
          explosion.tiempo * pieza.giro.y,
          explosion.tiempo * pieza.giro.z + pieza.fase,
        );
        temporal.scale.setScalar(pieza.escala);
        temporal.updateMatrix();
        mallaExplosion.setMatrixAt(i, temporal.matrix);
      }
      mallaExplosion.instanceMatrix.needsUpdate = true;
      mallaExplosion.material.opacity = 1 - progreso;

      for (let i = 0; i < cantidadLuz; i++) {
        const luz = luces[i];
        luz.posicion.addScaledVector(luz.velocidad, delta);
        luz.posicion.toArray(posicionesLuz, i * 3);
      }
      geometriaLuz.attributes.position.needsUpdate = true;
      puntosLuz.material.opacity = (1 - progreso) * 0.95;

      if (progreso >= 1) {
        explosion.activa = false;
        mallaExplosion.visible = false;
        puntosLuz.visible = false;
      }
    }
  }

  actualizar(0, 0);

  return { actualizar, explotar };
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
    return;
  }

  const esMovil = window.matchMedia('(max-width: 600px)').matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, esMovil ? 1.5 : 2));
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
    renderer.setAnimationLoop(null);
    controles.dispose();
    draco.dispose();
    liberar(scene);
    entorno.dispose();
    renderer.dispose();
  }, { once: true });

  let modelo;
  let efectos;
  try {
    const gltf = await cargador.loadAsync('./assets/regalo.glb');
    modelo = gltf.scene;
    scene.add(modelo);
    const escala = encuadrar(modelo, camara, controles);
    efectos = crearEfectos(scene, escala, esMovil);
  } catch (error) {
    mostrarRespaldo(error);
    return;
  }

  const pantalla2 = prepararPantalla2();
  const posicionBase = modelo.position.clone();
  const raycaster = new THREE.Raycaster();
  const puntero = new THREE.Vector2();
  let abierto = false;
  let inicioToque = null;

  function dosPixeles() {
    const distancia = camara.position.length();
    const alturaMundo = 2 * distancia * Math.tan(THREE.MathUtils.degToRad(camara.fov) / 2);
    return (2 / canvas.clientHeight) * alturaMundo;
  }

  function abrir() {
    if (abierto) return;
    abierto = true;
    modelo.position.copy(posicionBase);
    modelo.rotation.y = 0;
    controles.enabled = false;
    boton.disabled = true;
    efectos.explotar();
    window.setTimeout(() => {
      pantalla2.classList.add('is-visible');
      pantalla2.removeAttribute('aria-hidden');
      escena.classList.add('is-oculta');
      escena.setAttribute('aria-hidden', 'true');
      window.setTimeout(() => renderer.setAnimationLoop(null), 800);
    }, 1500);
  }

  boton.addEventListener('click', abrir);

  canvas.addEventListener('pointerdown', (evento) => {
    inicioToque = { x: evento.clientX, y: evento.clientY };
  });

  canvas.addEventListener('pointerup', (evento) => {
    if (!inicioToque || abierto) return;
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

  const reduceMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const temporizador = new THREE.Timer();

  renderer.setAnimationLoop((tiempo) => {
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
    if (!reduceMovimiento || abierto) efectos.actualizar(delta, transcurrido);
    renderer.render(scene, camara);
  });
}

iniciar();
