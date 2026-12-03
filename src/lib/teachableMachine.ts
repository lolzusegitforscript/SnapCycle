import { MODEL_URL } from '../data/ecobotData';
import type { Prediction } from '../types/ecobot';

export interface TMImageModel {
  predict: (input: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement) => Promise<Prediction[]>;
  getClassLabels: () => string[];
}

interface TMImageGlobal {
  load: (modelUrl: string, metadataUrl: string) => Promise<TMImageModel>;
}

declare global {
  interface Window {
    tmImage?: TMImageGlobal;
  }
}

let cachedModel: TMImageModel | null = null;
let loadingPromise: Promise<TMImageModel> | null = null;

function waitForTmImage(timeoutMs = 12000): Promise<TMImageGlobal> {
  if (window.tmImage) {
    return Promise.resolve(window.tmImage);
  }
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const timer = window.setInterval(() => {
      if (window.tmImage) {
        window.clearInterval(timer);
        resolve(window.tmImage);
      } else if (Date.now() - start > timeoutMs) {
        window.clearInterval(timer);
        reject(new Error('Vision library is still loading or blocked. Check your connection and retry.'));
      }
    }, 100);
  });
}

export async function loadEcoModel(): Promise<TMImageModel> {
  if (cachedModel) return cachedModel;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    const tm = await waitForTmImage();
    const base = MODEL_URL.endsWith('/') ? MODEL_URL : `${MODEL_URL}/`;
    try {
      const loaded = await tm.load(`${base}model.json`, `${base}metadata.json`);
      cachedModel = loaded;
      return loaded;
    } catch {
      loadingPromise = null;
      throw new Error('Could not load the classification model. Check your internet connection and try again.');
    }
  })();

  return loadingPromise;
}
