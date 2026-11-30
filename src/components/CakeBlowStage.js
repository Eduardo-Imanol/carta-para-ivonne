import React, { createElement as h, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, useGLTF } from '@react-three/drei';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { getMicPermission, releaseMicrophone, useBlowDetector } from '../hooks/useBlowDetector.js';
import { needsSafariFixes } from '../lib/detectBrowser.js';

const CANDLE_COUNT = 8;
const FLAME_W = 20 / 320;
const FLAME_H = 30 / 320;
const HALO_SIZE = 30 / 320;
const TEX_SIZE = 512;
const DEG = Math.PI / 180;

function clamp(v, min, max) { return Math.min(max, Math.max(min, v)); }

function makeRadialTexture(inner = 'rgba(255,255,255,1)', mid = 'rgba(255,197,98,0.55)', outer = 'rgba(255,197,98,0)') {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner);
  g.addColorStop(0.35, mid);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function makeHaloTexture() {
  return makeRadialTexture('rgba(255,197,98,0.35)', 'rgba(255,197,98,0.16)', 'rgba(255,197,98,0)');
}

function makeFlameTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 96;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 64, 96);
  ctx.beginPath();
  ctx.moveTo(32, 6);
  ctx.bezierCurveTo(47, 30, 55, 56, 32, 90);
  ctx.bezierCurveTo(9, 56, 17, 30, 32, 6);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function detectCandleTops(root) {
  let mesh = null;
  root.traverse((obj) => { if (obj.isMesh && !mesh) mesh = obj; });
  if (!mesh?.geometry?.attributes?.position) return [];
  const pos = mesh.geometry.attributes.position;
  const v = new THREE.Vector3();
  let maxY = -Infinity;
  for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); if (v.y > maxY) maxY = v.y; }
  const threshold = maxY - 0.08;
  const groups = [];
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    if (v.y < threshold || Math.hypot(v.x, v.z) > 0.45) continue;
    let g = groups.find((gg) => Math.hypot(v.x - gg.cx, v.z - gg.cz) < 0.08);
    if (!g) { g = { sx: 0, sz: 0, n: 0, cx: v.x, cz: v.z, maxY: v.y }; groups.push(g); }
    g.sx += v.x; g.sz += v.z; g.n += 1; g.cx = g.sx / g.n; g.cz = g.sz / g.n; g.maxY = Math.max(g.maxY, v.y);
  }
  return groups
    .filter((g) => g.n >= 20)
    .sort((a, b) => b.n - a.n)
    .slice(0, CANDLE_COUNT)
    .map((g) => new THREE.Vector3(g.cx, g.maxY, g.cz))
    .sort((a, b) => (Math.atan2(a.z, a.x) - Math.atan2(b.z, b.x)));
}

function muestrearTextura(textura) {
  const imagen = textura?.image;
  if (!imagen) return null;
  const c = document.createElement('canvas');
  c.width = TEX_SIZE;
  c.height = TEX_SIZE;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(imagen, 0, 0, TEX_SIZE, TEX_SIZE);
  return ctx.getImageData(0, 0, TEX_SIZE, TEX_SIZE).data;
}

function marcarPartesOcultas(posicion, indices) {
  const n = posicion.count;
  const padre = new Int32Array(n);
  for (let i = 0; i < n; i++) padre[i] = i;
  const raizDe = (i) => {
    while (padre[i] !== i) { padre[i] = padre[padre[i]]; i = padre[i]; }
    return i;
  };
  for (let i = 0; i < indices.length; i += 3) {
    const a = raizDe(indices[i]);
    const b = raizDe(indices[i + 1]);
    const c = raizDe(indices[i + 2]);
    if (a !== b) padre[b] = a;
    if (a !== c) padre[c] = a;
  }
  const stats = new Map();
  for (let i = 0; i < n; i++) {
    const r = raizDe(i);
    let s = stats.get(r);
    if (!s) { s = { n: 0, minY: Infinity, maxY: -Infinity, sx: 0, sz: 0 }; stats.set(r, s); }
    s.n += 1;
    const y = posicion.getY(i);
    s.minY = Math.min(s.minY, y);
    s.maxY = Math.max(s.maxY, y);
    s.sx += posicion.getX(i);
    s.sz += posicion.getZ(i);
  }
  const ocultas = new Set();
  for (const [r, s] of stats) {
    const radio = Math.hypot(s.sx / s.n, s.sz / s.n);
    if (s.maxY > 1.04 && radio > 0.4 && s.maxY - s.minY > 0.15) ocultas.add(r);
  }
  const oculto = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (ocultas.has(raizDe(i))) oculto[i] = 1;
  return oculto;
}

function categoriaTriangulo(cx, cy, cz, u, v, metalico, oculto, a, b, c) {
  if (oculto[a] || oculto[b] || oculto[c]) return -1;
  const radio = Math.hypot(cx, cz);
  if (cy > 1.02 && radio > 0.4) return -1;
  if (metalico) {
    const x = Math.min(TEX_SIZE - 1, Math.max(0, Math.round(u * TEX_SIZE - 0.5)));
    const y = Math.min(TEX_SIZE - 1, Math.max(0, Math.round(v * TEX_SIZE - 0.5)));
    if (metalico[(y * TEX_SIZE + x) * 4 + 2] > 140) return 2;
  }
  if (cy < 0.06) return radio > 0.93 ? 2 : 3;
  if (cy > 0.9 && radio < 0.4) return 2;
  if (cy >= 0.82 && radio >= 0.4) return 1;
  if (cy >= 0.1 && cy < 0.82 && radio >= 0.84) return 1;
  return 0;
}

function prepararPastel(gltf) {
  const raiz = gltf.scene.clone(true);
  let normalMap = null;
  let metalico = null;
  raiz.traverse((obj) => {
    if (!obj.isMesh) return;
    const mat = [obj.material].flat()[0];
    normalMap = normalMap || mat?.normalMap || null;
    metalico = metalico || muestrearTextura(mat?.metalnessMap);
  });

  const materiales = [
    new THREE.MeshPhysicalMaterial({ color: '#FAF0E4', roughness: 0.45, clearcoat: 0.15, normalMap, envMapIntensity: 0.55 }),
    new THREE.MeshPhysicalMaterial({ color: '#E8B4B8', roughness: 0.5, clearcoat: 0.1, normalMap, envMapIntensity: 0.55 }),
    new THREE.MeshPhysicalMaterial({ color: '#F5C869', roughness: 0.18, metalness: 0.95, normalMap, envMapIntensity: 1.6 }),
    new THREE.MeshPhysicalMaterial({ color: '#FFFFFF', roughness: 0.28, clearcoat: 0.2, normalMap, envMapIntensity: 0.5 }),
  ];

  raiz.traverse((obj) => {
    if (!obj.isMesh) return;
    const geo = obj.geometry.clone();
    const posicion = geo.attributes.position;
    const uv = geo.attributes.uv;
    const indices = geo.index?.array;
    if (!posicion || !indices) return;
    const oculto = marcarPartesOcultas(posicion, indices);

    const grupos = [[], [], [], []];
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i];
      const b = indices[i + 1];
      const c = indices[i + 2];
      const cx = (posicion.getX(a) + posicion.getX(b) + posicion.getX(c)) / 3;
      const cy = (posicion.getY(a) + posicion.getY(b) + posicion.getY(c)) / 3;
      const cz = (posicion.getZ(a) + posicion.getZ(b) + posicion.getZ(c)) / 3;
      const u = uv ? (uv.getX(a) + uv.getX(b) + uv.getX(c)) / 3 : 0;
      const v = uv ? (uv.getY(a) + uv.getY(b) + uv.getY(c)) / 3 : 0;
      const categoria = categoriaTriangulo(cx, cy, cz, u, v, metalico, oculto, a, b, c);
      if (categoria >= 0) grupos[categoria].push(a, b, c);
    }

    const ordenados = [];
    geo.clearGroups();
    grupos.forEach((grupo, material) => {
      if (!grupo.length) return;
      geo.addGroup(ordenados.length, grupo.length, material);
      for (const indice of grupo) ordenados.push(indice);
    });
    geo.setIndex(ordenados);
    obj.geometry = geo;
    obj.material = materiales;
  });

  raiz.userData.materiales = materiales;
  return raiz;
}

function CakeModel({ onReady }) {
  const gltf = useGLTF('./assets/pastel.glb', 'https://unpkg.com/three@0.186.0/examples/jsm/libs/draco/gltf/');
  const { scene, candleTops } = useMemo(() => {
    const modelo = prepararPastel(gltf);
    return { scene: modelo, candleTops: detectCandleTops(modelo) };
  }, [gltf.scene]);

  useEffect(() => () => {
    scene.traverse((obj) => { if (obj.isMesh) obj.geometry.dispose(); });
    scene.userData.materiales?.forEach((mat) => mat.dispose());
  }, [scene]);

  const adjustedTops = useMemo(() => candleTops.map((t) => t.clone()), [candleTops]);

  useEffect(() => {
    const box = new THREE.Box3().setFromObject(scene);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    scene.position.sub(center);
    scene.position.y += (box.max.y - box.min.y) / 2 - center.y;
    const offset = new THREE.Vector3().sub(center);
    offset.y += (box.max.y - box.min.y) / 2 - center.y;
    adjustedTops.forEach((t, i) => t.copy(candleTops[i]).add(offset));
    onReady({ candleTops: adjustedTops, size });
  }, [scene, candleTops, adjustedTops, onReady]);

  return h('primitive', { object: scene });
}

function Flame({ index, lit, top }) {
  const group = useRef();
  const light = useRef();
  const haloMat = useRef();
  const outerMat = useRef();
  const midMat = useRef();
  const coreMat = useRef();
  const state = useRef({ t: index * 0.37, out: 0, dead: false });
  const textures = useMemo(() => ({
    halo: makeHaloTexture(),
    llama: makeFlameTexture(),
  }), []);

  useEffect(() => () => { Object.values(textures).forEach((t) => t.dispose()); }, [textures]);

  useFrame((_, delta) => {
    const s = state.current;
    if (s.dead) return;
    s.t += delta;
    const flicker = 1 + Math.sin(s.t * 3.59) * 0.04 + Math.sin(s.t * 8.7) * 0.015;
    const rot = Math.sin(s.t * 1.8 + index) * (2.5 * DEG);
    const sy = (0.94 + ((Math.sin(s.t * (Math.PI * 2 / 1.75) + index * 0.9) + 1) / 2) * 0.13) * flicker;

    if (!lit) s.out += delta;
    const outP = clamp(s.out / 0.32, 0, 1);
    const rise = outP * 0.08;
    const fade = 1 - outP;

    if (group.current) {
      group.current.position.set(top.x, top.y + 0.018 + rise, top.z);
      group.current.rotation.z = rot * fade;
      group.current.scale.set(1, sy * (1 - outP * 0.55), 1);
    }
    const op = fade;
    if (outerMat.current) outerMat.current.opacity = op;
    if (midMat.current) midMat.current.opacity = op;
    if (coreMat.current) coreMat.current.opacity = op;
    if (haloMat.current) haloMat.current.opacity = fade * flicker;
    if (light.current) light.current.intensity = 0.35 * fade * flicker;
    if (outP >= 1) { s.dead = true; if (group.current) group.current.visible = false; }
  });

  const capa = (color, escala, z, ref) => h('sprite', { scale: [escala[0], escala[1], 1], position: [0, FLAME_H * 0.42, z] },
    h('spriteMaterial', { ref, map: textures.llama, color, transparent: true, opacity: 1, depthWrite: false, toneMapped: false })
  );

  return h('group', { ref: group, position: [top.x, top.y + 0.018, top.z] },
    h('sprite', { scale: [HALO_SIZE, HALO_SIZE, 1], position: [0, FLAME_H * 0.4, 0] },
      h('spriteMaterial', { ref: haloMat, map: textures.halo, transparent: true, opacity: 1, depthWrite: false, toneMapped: false })
    ),
    capa('#F0AE4E', [FLAME_W, FLAME_H], 0, outerMat),
    capa('#FFDD8C', [FLAME_W * 0.68, FLAME_H * 0.72], 0.001, midMat),
    capa('#FFFCF0', [FLAME_W * 0.36, FLAME_H * 0.42], 0.002, coreMat),
    h('pointLight', { ref: light, color: '#FFBE6B', intensity: 0.35, distance: 0.9, decay: 2, position: [0, FLAME_H * 0.5, 0] })
  );
}

function SmokePuff({ origin, delay }) {
  const ref = useRef();
  const mat = useRef();
  const t0 = useRef(null);
  const tex = useMemo(() => makeRadialTexture('rgba(255,246,221,0.85)', 'rgba(229,193,88,0.22)', 'rgba(229,193,88,0)'), []);
  useEffect(() => () => tex.dispose(), [tex]);
  useFrame(({ clock }) => {
    if (t0.current == null) t0.current = clock.elapsedTime + delay;
    const p = clamp((clock.elapsedTime - t0.current) / 1.8, 0, 1);
    if (ref.current) {
      ref.current.position.set(origin.x + Math.sin(p * 3 + delay) * 0.01, origin.y + p * 0.094, origin.z);
      const s = 0.025 + p * 0.045;
      ref.current.scale.set(s, s, 1);
    }
    if (mat.current) mat.current.opacity = Math.sin(p * Math.PI) * 0.42;
    if (p >= 1 && ref.current) ref.current.visible = false;
  });
  return h('sprite', { ref, position: [origin.x, origin.y, origin.z] },
    h('spriteMaterial', { ref: mat, map: tex, transparent: true, opacity: 0, depthWrite: false })
  );
}

function SparkleColumn({ active, topY }) {
  const count = needsSafariFixes ? 18 : 36;
  const refs = useRef([...Array(count)].map(() => ({ y: Math.random(), x: (Math.random() - 0.5) * 0.22, z: (Math.random() - 0.5) * 0.22, s: 0.008 + Math.random() * 0.012, v: 0.22 + Math.random() * 0.25 })));
  const group = useRef();
  const tex = useMemo(() => makeRadialTexture('rgba(255,255,245,1)', 'rgba(232,200,122,0.85)', 'rgba(232,200,122,0)'), []);
  useEffect(() => () => tex.dispose(), [tex]);
  useFrame((_, delta) => {
    if (!group.current) return;
    group.current.visible = active;
    if (!active) return;
    group.current.children.forEach((sprite, i) => {
      const p = refs.current[i];
      p.y += delta * p.v;
      if (p.y > 1.2) { p.y = 0; p.x = (Math.random() - 0.5) * 0.22; p.z = (Math.random() - 0.5) * 0.22; }
      sprite.position.set(p.x, topY + p.y * 0.9, p.z);
      sprite.material.opacity = (1 - p.y / 1.2) * 0.9;
    });
  });
  return h('group', { ref: group, visible: false },
    refs.current.map((p, i) => h('sprite', { key: i, scale: [p.s, p.s, 1] },
      h('spriteMaterial', { map: tex, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending })
    ))
  );
}

function CandleInteraction({ tops, lit, onExtinguish }) {
  const { camera, gl } = useThree();
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const zones = useMemo(() => tops.map((top, i) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.28, 8), new THREE.MeshBasicMaterial({ visible: false }));
    m.position.set(top.x, top.y - 0.08, top.z);
    m.userData.index = i;
    return m;
  }), [tops]);

  useEffect(() => {
    const dom = gl.domElement;
    let down = null;
    const onDown = (e) => { down = { x: e.clientX, y: e.clientY }; };
    const onUp = (e) => {
      if (!down) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      down = null;
      if (moved > 10) return;
      const rect = dom.getBoundingClientRect();
      const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      const hit = raycaster.intersectObjects(zones, false)
        .find((item) => lit[item.object.userData.index]);
      if (hit) onExtinguish(hit.object.userData.index);
    };
    dom.addEventListener('pointerdown', onDown);
    dom.addEventListener('pointerup', onUp);
    return () => { dom.removeEventListener('pointerdown', onDown); dom.removeEventListener('pointerup', onUp); };
  }, [camera, gl, raycaster, zones, lit, onExtinguish]);

  return h('group', null, zones.map((z, i) => h('primitive', { key: i, object: z })));
}

function CakeEnvironment() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const entorno = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = entorno.texture;
    scene.environmentIntensity = 0.35;
    return () => {
      scene.environment = null;
      entorno.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
}

function BloomComposer() {
  const { gl, scene, camera, size } = useThree();
  const composer = useRef(null);

  useEffect(() => {
    const c = new EffectComposer(gl);
    const bloom = new UnrealBloomPass(new THREE.Vector2(size.width, size.height), 0.45, 0.7, 0.9);
    const salida = new OutputPass();
    c.addPass(new RenderPass(scene, camera, null, 0x000000, 0));
    c.addPass(bloom);
    c.addPass(salida);
    composer.current = c;
    return () => {
      c.dispose();
      bloom.dispose();
      salida.dispose();
      composer.current = null;
    };
  }, [gl, scene, camera]);

  useEffect(() => {
    if (!composer.current) return;
    composer.current.setSize(size.width, size.height);
    composer.current.setPixelRatio(gl.getPixelRatio());
  }, [size, gl]);

  useFrame(() => {
    composer.current?.render();
  }, 1);

  return null;
}

function Scene({ lit, onExtinguish, onReady, onError }) {
  const { camera, gl, scene } = useThree();
  const controls = useRef();
  const [model, setModel] = useState(null);
  const fitted = useRef(false);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;

  const handleReady = useCallback(({ candleTops, size: s }) => {
    setModel({ candleTops, size: s });
    onReadyRef.current?.({ candleTops, size: s });
  }, []);

  useEffect(() => {
    gl.setClearColor(0x000000, 0);
    scene.background = null;
  }, [gl, scene]);

  useEffect(() => {
    if (!model || fitted.current) return;
    const maxDim = Math.max(model.size.x, model.size.y, model.size.z) || 1;
    const fov = (camera.fov * Math.PI) / 180;
    const dist = (maxDim / (2 * Math.tan(fov / 2))) * 1.93;
    camera.position.set(0, dist * 0.18, dist);
    camera.near = Math.max(0.01, dist / 100);
    camera.far = dist * 12;
    camera.updateProjectionMatrix();
    if (controls.current) {
      controls.current.target.set(0, 0, 0);
      controls.current.minDistance = dist * 0.6;
      controls.current.maxDistance = dist * 2;
      controls.current.enablePan = false;
      controls.current.enableZoom = false;
      controls.current.enableDamping = true;
      controls.current.dampingFactor = 0.06;
      controls.current.update();
    }
    fitted.current = true;
  }, [model, camera]);

  useFrame((_, delta) => { controls.current?.update(); });

  const topY = model?.candleTops?.[0]?.y ?? 0.8;
  const allOut = lit.length > 0 && lit.every((v) => !v);

  return h('group', null,
    h(CakeEnvironment),
    h('ambientLight', { intensity: 0.4, color: '#FFF1DD' }),
    h('directionalLight', { position: [0, 3.5, 6], intensity: 0.45, color: '#FFF3DC' }),
    h(CanvasErrorBoundary, { onError: (e) => { onError?.(e); window.dispatchEvent(new CustomEvent('pastel:error',{detail:e})); } },
      h(Suspense, { fallback: null },
      h(CakeModel, { onReady: handleReady }),
      model && h(CandleInteraction, { tops: model.candleTops, lit, onExtinguish }),
      model && model.candleTops.map((top, i) => h(Flame, { key: i, index: i, lit: lit[i], top })),
      model && model.candleTops.map((top, i) => !lit[i] ? [0,1,2].map((p) => h(SmokePuff, { key: `${i}-${p}`, origin: top, delay: p * 0.14 })) : null),
      h(SparkleColumn, { active: allOut, topY })
    )),
    h(OrbitControls, { ref: controls, makeDefault: true, enablePan: false, enableZoom: false, enableDamping: true, dampingFactor: 0.06 }),
    h(BloomComposer)
  );
}

class CanvasErrorBoundary extends React.Component {
  constructor(props){ super(props); this.state={err:false}; }
  static getDerivedStateFromError(){ return {err:true}; }
  componentDidCatch(err){ this.props.onError?.(err); }
  render(){ return this.state.err ? null : this.props.children; }
}

function CakeCanvas({ lit, onExtinguish, onReady, onError, frameActive }) {
  return h(CanvasErrorBoundary, { onError },
    h(Canvas, {
      dpr: [1, needsSafariFixes ? 1.5 : window.innerWidth <= 768 ? 1.5 : 2],
      frameloop: needsSafariFixes && !frameActive ? 'never' : 'always',
      camera: { fov: 42, near: 0.1, far: 100, position: [0, 0.8, 4.8] },
      gl: { antialias: true, alpha: true, powerPreference: 'high-performance' },
      style: { width: '100%', height: '100%', display: 'block', touchAction: 'none' },
      onCreated: ({ gl }) => {
        gl.outputColorSpace = THREE.SRGBColorSpace;
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 0.8;
        gl.setClearColor(0x000000, 0);
      },
    },
    h(Scene, { lit, onExtinguish, onReady, onError })
  ));
}

function Overlay({ status, onStart, allOut }) {
  const statusText = 'Sopla fuerte al micrófono';

  return h('button', {
    className: `pastel-pill backdrop-blur-md border-t border-white/80 border-x border-b border-amber-200/50 ${status === 'listening' ? 'is-escuchando' : ''} ${status === 'calibrating' ? 'is-pidiendo' : ''} ${status === 'denied' || status === 'unsupported' ? 'is-sin-micro' : ''} ${allOut ? 'is-listo' : ''}`.trim(),
    id: 'microfono-pastel',
    type: 'button',
    'aria-pressed': status === 'listening' ? 'true' : 'false',
    onClick: onStart,
  },
    h('svg', { className: 'pastel-pill__micro', viewBox: '0 0 24 24', width: 18, height: 18, fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' },
      h('rect', { x: 9, y: 2.5, width: 6, height: 11, rx: 3 }),
      h('path', { d: 'M5.5 11a6.5 6.5 0 0 0 13 0' }),
      h('path', { d: 'M12 17.5V21' }),
      h('path', { d: 'M9 21h6' })
    ),
    h('span', { className: 'pastel-pill__eq', 'aria-hidden': 'true' },
      [0,1,2,3,4].map((i) => h('span', { key: i }))
    ),
    h('span', { className: 'pastel-pill__texto' }, statusText)
  );
}

function CakeStageApp({ music, onComplete, onError, onReady }) {
  const [lit, setLit] = useState(() => Array.from({ length: CANDLE_COUNT }, () => true));
  const litRef = useRef(lit);
  const blowTimers = useRef([]);
  const completeTimer = useRef(null);
  const celebratedRef = useRef(false);
  const blowingRef = useRef(false);
  const musicPausedRef = useRef(false);
  const isPlayingRef = useRef(false);
  const autoStartedRef = useRef(false);
  const wrapRef = useRef(null);
  const [frameActive, setFrameActive] = useState(true);
  const allOut = lit.every((v) => !v);
  const onCanvasError = useCallback((e) => { console.error(e); onError?.(e); }, [onError]);

  useEffect(() => { litRef.current = lit; }, [lit]);

  useEffect(() => {
    if (!needsSafariFixes) return;
    const node = wrapRef.current;
    let visible = !document.hidden;
    let intersecting = true;
    const actualizar = () => setFrameActive(visible && intersecting);
    const alCambiarVisibilidad = () => {
      visible = !document.hidden;
      actualizar();
    };
    const observador = node
      ? new IntersectionObserver(([entrada]) => {
          intersecting = entrada.isIntersecting;
          actualizar();
        }, { threshold: 0.05 })
      : null;
    if (node && observador) observador.observe(node);
    document.addEventListener('visibilitychange', alCambiarVisibilidad);
    return () => {
      observador?.disconnect();
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
    };
  }, []);
  useEffect(() => {
    const unsub = music.subscribe((s) => { isPlayingRef.current = s.isPlaying; });
    return unsub;
  }, [music]);

  const pauseMusic = useCallback(() => {
    if (musicPausedRef.current || !isPlayingRef.current) return;
    musicPausedRef.current = true;
    music.pause();
  }, [music]);

  const resumeMusic = useCallback(() => {
    if (!musicPausedRef.current) return;
    musicPausedRef.current = false;
    music.resume();
  }, [music]);

  const extinguish = useCallback((index) => {
    setLit((current) => {
      if (!current[index]) return current;
      const next = [...current];
      next[index] = false;
      return next;
    });
  }, []);

  const handleBlow = useCallback(() => {
    if (blowingRef.current) return;
    blowingRef.current = true;
    const indexes = litRef.current
      .map((isLit, index) => (isLit ? index : -1))
      .filter((index) => index >= 0);

    indexes.forEach((index, order) => {
      const timer = window.setTimeout(() => {
        setLit((current) => {
          if (!current[index]) return current;
          const next = [...current];
          next[index] = false;
          return next;
        });
      }, order * 140);
      blowTimers.current.push(timer);
    });
  }, []);

  const { status, start, stop } = useBlowDetector(handleBlow);

  useEffect(() => {
    if (status === 'listening' || status === 'calibrating') {
      try {
        window.sessionStorage.setItem('mic-permiso', 'granted');
      } catch {
        return;
      }
      window.dispatchEvent(new CustomEvent('pastel:micro-listo'));
    } else if (status === 'denied' || status === 'unsupported') {
      window.dispatchEvent(new CustomEvent('pastel:micro-denegado'));
    }
  }, [status]);

  const beginListening = useCallback(() => {
    pauseMusic();
    void start();
  }, [pauseMusic, start]);

  useEffect(() => {
    const activar = () => {
      if (!allOut) beginListening();
    };
    window.addEventListener('pastel:activar-micro', activar);
    return () => window.removeEventListener('pastel:activar-micro', activar);
  }, [allOut, beginListening]);

  useEffect(() => { pauseMusic(); }, [pauseMusic]);

  useEffect(() => {
    if (autoStartedRef.current || allOut) return;
    if (getMicPermission() !== 'granted') return;
    autoStartedRef.current = true;
    const timer = window.setTimeout(beginListening, 480);
    return () => window.clearTimeout(timer);
  }, [allOut, beginListening]);

  useEffect(() => {
    if (!allOut || celebratedRef.current) return;
    celebratedRef.current = true;
    stop();
    if (needsSafariFixes) releaseMicrophone();
    resumeMusic();
    window.dispatchEvent(new CustomEvent('pastel:celebrar'));
    completeTimer.current = window.setTimeout(() => onComplete?.(), 1600);
  }, [allOut, stop, resumeMusic, onComplete]);

  useEffect(() => () => {
    blowTimers.current.forEach((t) => window.clearTimeout(t));
    if (completeTimer.current) window.clearTimeout(completeTimer.current);
    if (musicPausedRef.current) { musicPausedRef.current = false; music.resume(); }
  }, [music]);

  return h('div', { className: 'pastel-stage-r3f', ref: wrapRef },
    h('div', { className: 'pastel-canvas-wrap' },
      h(CakeCanvas, { lit, onExtinguish: extinguish, onReady, onError: onCanvasError, frameActive })
    ),
    h(Overlay, { status, onStart: beginListening, allOut })
  );
}

export function crearCakeBlowStage({ music, onComplete, onReady }) {
  const mount = document.querySelector('#pastel-canvas-mount');
  const fallback = document.querySelector('#pastel-fallback');
  let root = null;
  let preparado = false;

  function mostrarFallback(error) {
    if (error) console.error('No se pudo cargar el pastel 3D:', error);
    if (mount) mount.style.display = 'none';
    fallback?.classList.add('is-visible');
    window.dispatchEvent(new CustomEvent('pastel:fallback'));
  }

  window.addEventListener('pastel:error', (e) => mostrarFallback(e.detail));

  function preparar() {
    document.body.classList.add('en-pastel');
    if (preparado) return;
    preparado = true;
    requestAnimationFrame(() => {
      try {
        if (!mount) throw new Error('No existe #pastel-canvas-mount');
        root = createRoot(mount);
        root.render(h(CakeStageApp, { music, onComplete, onError: mostrarFallback, onReady }));
      } catch (error) {
        mostrarFallback(error);
      }
    });
  }

  function reiniciar() {
    document.body.classList.remove('en-pastel');
    releaseMicrophone();
    if (root) {
      try { root.unmount(); } catch {}
      root = null;
    }
    preparado = false;
    if (mount) mount.style.display = '';
    fallback?.classList.remove('is-visible');
  }

  window.addEventListener('pagehide', () => {
    try { root?.unmount(); } catch {}
  }, { once: true });

  return { preparar, reiniciar };
}
