import { useCallback, useEffect, useRef, useState } from 'react';
import { needsSafariFixes } from '../lib/detectBrowser.js';

export const getBlowMetrics = () => lastMetrics;

const SAFARI_MIC_GAIN = 2.5;

const debugBlow =
  typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('debug') === 'blow';

let lastMetrics = null;

const BLOW_TUNING = {
  gain: 1,
  fftSize: 2048,
  smoothing: 0.55,
  minDb: -95,
  maxDb: -25,
  calibrationFrames: 30,
  calibrationPercentile: 0.2,
  noiseFloorMin: 0.008,
  noiseFloorInitial: 0.02,
  loudFloor: 0.034,
  noiseFloorMultiplier: 2.5,
  flatnessFloor: 0.27,
  highRatioFloor: 0.02,
  zcrFloor: 0.03,
  sustainMs: 280,
  cooldownMs: 700,
  lowFromHz: 80,
  lowToHz: 400,
  midFromHz: 400,
  midToHz: 2000,
  highFromHz: 2000,
  highToHz: 8000,
  flatnessFromHz: 350,
  flatnessToHz: 6500,
  noiseQuietAdaptation: 0.18,
  noiseLoudAdaptation: 0.001,
};

const audioConstraints = {
  echoCancellation: false,
  noiseSuppression: false,
  autoGainControl: false,
};

const AudioContextClass =
  typeof window !== 'undefined'
    ? window.AudioContext || window.webkitAudioContext
    : undefined;

let sharedStream = null;
let sharedCtx = null;
let permissionState = 'unknown';
let pending = null;

const isSupported = () =>
  typeof window !== 'undefined' &&
  Boolean(AudioContextClass && navigator.mediaDevices?.getUserMedia);

const ensureContext = () => {
  if (!AudioContextClass) return null;
  if (sharedCtx && sharedCtx.state !== 'closed') return sharedCtx;
  try {
    sharedCtx = new AudioContextClass({ latencyHint: 'interactive' });
  } catch {
    sharedCtx = null;
  }
  return sharedCtx;
};

const resumeContext = (context) => {
  if (context && context.state === 'suspended') void context.resume().catch(() => {});
};

const liveStream = () => {
  if (sharedStream?.getAudioTracks().some((track) => track.readyState === 'live')) return sharedStream;
  if (sharedStream) {
    sharedStream.getTracks().forEach((track) => track.stop());
    sharedStream = null;
  }
  return null;
};

const releaseStream = () => {
  if (sharedStream) {
    sharedStream.getTracks().forEach((track) => track.stop());
    sharedStream = null;
  }
};

const closeContext = (context) => {
  if (context && context.state !== 'closed') void context.close().catch(() => {});
  if (sharedCtx === context) sharedCtx = null;
};

export function getMicPermission() {
  if (permissionState !== 'unknown') return permissionState;
  try {
    return window.sessionStorage?.getItem('mic-permiso') || permissionState;
  } catch {
    return permissionState;
  }
}

export function armMicrophone() {
  if (permissionState !== 'granted') return;
  resumeContext(ensureContext());
}

export function primeAudioContext() {
  const context = ensureContext();
  if (!context) return Promise.resolve();
  if (context.state === 'suspended') return context.resume().catch(() => {});
  return Promise.resolve();
}

export function releaseMicrophone() {
  releaseStream();
  closeContext(sharedCtx);
}

export function resetMicrophone() {
  releaseMicrophone();
  permissionState = 'unknown';
  pending = null;
  lastMetrics = null;
  try {
    window.sessionStorage?.removeItem('mic-permiso');
  } catch {
    return;
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', releaseMicrophone);
}

export async function preflightMicrophone() {
  if (permissionState === 'granted' || permissionState === 'denied' || permissionState === 'unsupported') {
    return permissionState;
  }
  if (!isSupported()) {
    permissionState = 'unsupported';
    return permissionState;
  }
  if (pending) return pending;

  permissionState = 'preparing';
  const context = ensureContext();
  resumeContext(context);

  pending = navigator.mediaDevices
    .getUserMedia({ audio: audioConstraints })
    .then((stream) => {
      stream.getTracks().forEach((track) => track.stop());
      permissionState = 'granted';
      if (context && context.state === 'running') void context.suspend().catch(() => {});
      return permissionState;
    })
    .catch(() => {
      permissionState = 'denied';
      closeContext(context);
      return permissionState;
    })
    .finally(() => {
      pending = null;
    });

  return pending;
}

export async function prepareMicrophone() {
  if (!isSupported()) {
    permissionState = 'unsupported';
    return permissionState;
  }
  if (liveStream()) {
    permissionState = 'granted';
    return permissionState;
  }
  if (pending) await pending;
  if (liveStream()) {
    permissionState = 'granted';
    return permissionState;
  }

  permissionState = 'preparing';
  const context = ensureContext();
  resumeContext(context);

  pending = navigator.mediaDevices
    .getUserMedia({ audio: audioConstraints })
    .then((stream) => {
      sharedStream = stream;
      permissionState = 'granted';
      stream.getAudioTracks().forEach((track) => {
        track.addEventListener('ended', () => {
          if (sharedStream === stream) sharedStream = null;
        });
      });
      return permissionState;
    })
    .catch(() => {
      permissionState = 'denied';
      closeContext(context);
      return permissionState;
    })
    .finally(() => {
      pending = null;
    });

  return pending;
}

export function useMicPermission() {
  const [permission, setPermission] = useState(permissionState);

  const request = useCallback(async () => {
    setPermission('preparing');
    const result = await preflightMicrophone();
    setPermission(result);
    return result;
  }, []);

  return { permission, request };
}

export function useBlowDetector(onBlow) {
  const [status, setStatus] = useState('idle');
  const onBlowRef = useRef(onBlow);
  const mountedRef = useRef(true);
  const refs = useRef({ cancelled: false });
  const statusRef = useRef('idle');

  const updateStatus = useCallback((next) => {
    statusRef.current = next;
    if (mountedRef.current) setStatus(next);
  }, []);

  useEffect(() => {
    onBlowRef.current = onBlow;
  }, [onBlow]);

  const stop = useCallback(() => {
    const current = refs.current;
    current.cancelled = true;
    if (current.raf) cancelAnimationFrame(current.raf);
    try {
      current.analyser?.disconnect();
      current.gain?.disconnect();
      current.source?.disconnect();
    } catch {}
    refs.current = { cancelled: false };
    releaseStream();
    updateStatus('idle');
  }, [updateStatus]);

  const start = useCallback(async () => {
    const isRunning = () =>
      Boolean(refs.current.analyser) ||
      statusRef.current === 'calibrating' ||
      statusRef.current === 'listening';

    if (isRunning()) return;

    const permission = await prepareMicrophone();
    if (!mountedRef.current) return;
    if (permission !== 'granted') {
      updateStatus(permission === 'unsupported' ? 'unsupported' : 'denied');
      return;
    }
    if (isRunning()) return;

    const stream = liveStream();
    const context = ensureContext();
    if (!stream || !context) {
      updateStatus('denied');
      return;
    }

    try {
      if (context.state === 'suspended') await context.resume();
    } catch {}
    if (!mountedRef.current) return;
    if (context.state !== 'running') {
      updateStatus('idle');
      return;
    }

    const source = context.createMediaStreamSource(stream);
    const gain = context.createGain();
    gain.gain.value = needsSafariFixes ? SAFARI_MIC_GAIN : BLOW_TUNING.gain;
    const analyser = context.createAnalyser();
    analyser.fftSize = BLOW_TUNING.fftSize;
    analyser.smoothingTimeConstant = BLOW_TUNING.smoothing;
    analyser.minDecibels = BLOW_TUNING.minDb;
    analyser.maxDecibels = BLOW_TUNING.maxDb;
    source.connect(gain);
    gain.connect(analyser);
    refs.current = { source, gain, analyser, cancelled: false };

    const frequencyData = new Uint8Array(analyser.frequencyBinCount);
    const timeData = new Uint8Array(analyser.fftSize);
    const binHz = context.sampleRate / analyser.fftSize;

    const binIndex = (hz) =>
      Math.min(frequencyData.length - 1, Math.max(1, Math.round(hz / binHz)));

    const bandAverage = (fromHz, toHz) => {
      const from = binIndex(fromHz);
      const to = Math.max(from + 1, binIndex(toHz));
      let sum = 0;
      for (let index = from; index < to; index += 1) sum += frequencyData[index];
      return sum / (to - from) / 255;
    };

    const spectralFlatness = () => {
      const from = binIndex(BLOW_TUNING.flatnessFromHz);
      const to = Math.max(from + 1, binIndex(BLOW_TUNING.flatnessToHz));
      const range = analyser.maxDecibels - analyser.minDecibels;
      let logSum = 0;
      let linearSum = 0;
      let count = 0;
      for (let index = from; index < to; index += 1) {
        const db = analyser.minDecibels + (frequencyData[index] / 255) * range;
        const magnitude = Math.pow(10, db / 20);
        logSum += Math.log(magnitude + 1e-9);
        linearSum += magnitude;
        count += 1;
      }
      if (count === 0 || linearSum === 0) return 0;
      return Math.exp(logSum / count) / (linearSum / count);
    };

    const calibration = [];
    let noiseFloor = BLOW_TUNING.noiseFloorInitial;
    let calibrated = false;
    let candidateSince = 0;
    let lastTrigger = 0;

    updateStatus('calibrating');

    const tick = () => {
      const current = refs.current;
      if (current.cancelled || !current.analyser) return;

      current.analyser.getByteTimeDomainData(timeData);
      current.analyser.getByteFrequencyData(frequencyData);

      let sumSquares = 0;
      let crossings = 0;
      let previousSign = 0;
      for (let index = 0; index < timeData.length; index += 1) {
        const sample = (timeData[index] - 128) / 128;
        sumSquares += sample * sample;
        const sign = sample >= 0 ? 1 : -1;
        if (index > 0 && sign !== previousSign) crossings += 1;
        previousSign = sign;
      }

      const rms = Math.sqrt(sumSquares / timeData.length);
      const zcr = crossings / timeData.length;

      const low = bandAverage(BLOW_TUNING.lowFromHz, BLOW_TUNING.lowToHz);
      const mid = bandAverage(BLOW_TUNING.midFromHz, BLOW_TUNING.midToHz);
      const high = bandAverage(BLOW_TUNING.highFromHz, BLOW_TUNING.highToHz);
      const total = low + mid + high + 1e-5;
      const highRatio = high / total;
      const flatness = spectralFlatness();

      let loud = false;
      let noisy = false;
      let hissy = false;
      let unvoiced = false;
      let blowing = false;

      if (!calibrated) {
        calibration.push(rms);
        if (calibration.length >= BLOW_TUNING.calibrationFrames) {
          calibration.sort((a, b) => a - b);
          noiseFloor = Math.max(
            BLOW_TUNING.noiseFloorMin,
            calibration[Math.floor(calibration.length * BLOW_TUNING.calibrationPercentile)],
          );
          calibrated = true;
          updateStatus('listening');
        }
      } else {
        const now = performance.now();
        loud = rms > Math.max(BLOW_TUNING.loudFloor, noiseFloor * BLOW_TUNING.noiseFloorMultiplier);
        noisy = flatness > BLOW_TUNING.flatnessFloor;
        hissy = highRatio > BLOW_TUNING.highRatioFloor;
        unvoiced = zcr > BLOW_TUNING.zcrFloor;
        blowing = loud && noisy && hissy && unvoiced;

        if (blowing) {
          if (candidateSince === 0) candidateSince = now;
          if (
            now - candidateSince >= BLOW_TUNING.sustainMs &&
            now - lastTrigger > BLOW_TUNING.cooldownMs
          ) {
            lastTrigger = now;
            candidateSince = 0;
            onBlowRef.current();
          }
        } else {
          candidateSince = 0;
        }

        if (!blowing) {
          if (rms < noiseFloor) {
            noiseFloor =
              noiseFloor * (1 - BLOW_TUNING.noiseQuietAdaptation) +
              rms * BLOW_TUNING.noiseQuietAdaptation;
          } else {
            noiseFloor =
              noiseFloor * (1 - BLOW_TUNING.noiseLoudAdaptation) +
              rms * BLOW_TUNING.noiseLoudAdaptation;
          }
        }
      }

      if (debugBlow) {
        lastMetrics = {
          calibrated,
          rms,
          zcr,
          low,
          mid,
          high,
          highRatio,
          flatness,
          noiseFloor,
          loud,
          noisy,
          hissy,
          unvoiced,
          blowing,
        };
      }

      current.raf = requestAnimationFrame(tick);
    };

    tick();
  }, [updateStatus]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      const current = refs.current;
      current.cancelled = true;
      if (current.raf) cancelAnimationFrame(current.raf);
      try {
        current.analyser?.disconnect();
        current.gain?.disconnect();
        current.source?.disconnect();
      } catch {}
      refs.current = { cancelled: false };
      releaseStream();
    };
  }, []);

  return { status, start, stop };
}
