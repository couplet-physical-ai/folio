// src/utils/tiffConverter.ts
import { base64ToBytes } from "./textEncoding.js";
import {
  decodeFirstTiffImage,
  isDecodedTiff,
  tiffDecoderOf
} from "./tiffDecode.js";
var MAX_TIFF_PIXELS = 64000000;
var MAX_PACKAGE_TIFF_PIXELS = 256000000;
var TIFF_WORKER_TIMEOUT_MS = 30000;
var decodingOptions = {};
var configureTiffDecoding = (options) => {
  decodingOptions = options;
};
var canConvertTiff = () => typeof document !== "undefined" && typeof document.createElement === "function";
var decodeInWorker = (tiff, maxPixels) => {
  if (typeof Worker === "undefined") {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    let worker;
    try {
      worker = new Worker(new URL("tiffDecoder.worker.js", import.meta.url), {
        type: "module"
      });
    } catch {
      resolve(null);
      return;
    }
    const settle = (decoded) => {
      clearTimeout(timer);
      worker.terminate();
      resolve(decoded);
    };
    const timer = setTimeout(() => settle(null), TIFF_WORKER_TIMEOUT_MS);
    worker.addEventListener("message", (event) => {
      settle(isDecodedTiff(event.data) ? event.data : null);
    });
    worker.addEventListener("error", () => settle(null));
    worker.addEventListener("messageerror", () => settle(null));
    worker.postMessage({ tiff, maxPixels });
  });
};
var decodeOnThisThread = (supplied, tiff, maxPixels) => {
  const decoder = tiffDecoderOf(supplied);
  if (decoder === undefined) {
    return null;
  }
  try {
    return decodeFirstTiffImage(decoder, tiff, maxPixels);
  } catch {
    return null;
  }
};
var decodeTiff = (tiff, maxPixels) => {
  const supplied = decodingOptions.decoder;
  return supplied === undefined ? decodeInWorker(tiff, maxPixels) : Promise.resolve(decodeOnThisThread(supplied, tiff, maxPixels));
};
async function convertTiffToPngDataUrl(tiffData, maxPixels = MAX_TIFF_PIXELS) {
  if (!canConvertTiff()) {
    return null;
  }
  try {
    const decoded = await decodeTiff(tiffData, Math.min(maxPixels, MAX_TIFF_PIXELS));
    if (decoded === null) {
      return null;
    }
    const { width, height, rgba } = decoded;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return null;
    }
    const clamped = new Uint8ClampedArray(rgba.length);
    clamped.set(rgba);
    const imageData = new ImageData(clamped, width, height);
    ctx.putImageData(imageData, 0, 0);
    const dataUrl = canvas.toDataURL("image/png");
    const data = dataUrlToArrayBuffer(dataUrl);
    if (!data) {
      return null;
    }
    return { dataUrl, data, pixels: width * height };
  } catch {
    return null;
  }
}
function dataUrlToArrayBuffer(dataUrl) {
  const base64 = dataUrl.split(",", 2)[1];
  if (!base64) {
    return null;
  }
  try {
    return base64ToBytes(base64).buffer;
  } catch {
    return null;
  }
}
export {
  MAX_PACKAGE_TIFF_PIXELS,
  configureTiffDecoding,
  convertTiffToPngDataUrl
};
