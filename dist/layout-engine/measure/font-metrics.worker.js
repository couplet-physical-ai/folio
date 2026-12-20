// src/layout-engine/measure/font-metrics.worker.ts
import { TaggedError } from "better-result";
import {
  countCodePoints
} from "./measureWorkerProtocol.js";
var WorkerInitErrorBase = TaggedError("WorkerInitError");

class WorkerInitError extends WorkerInitErrorBase {
}
var ctx = null;
var initError = null;
var FONT_FINGERPRINT_EPSILON = 0.01;
function getCtx() {
  if (ctx !== null) {
    return ctx;
  }
  if (initError !== null) {
    throw new WorkerInitError({ message: initError });
  }
  if (typeof OffscreenCanvas === "undefined") {
    initError = "OffscreenCanvas not available in worker scope";
    throw new WorkerInitError({ message: initError });
  }
  const canvas = new OffscreenCanvas(1, 1);
  const next = canvas.getContext("2d");
  if (next === null) {
    initError = "Failed to acquire OffscreenCanvas 2D context";
    throw new WorkerInitError({ message: initError });
  }
  ctx = next;
  return ctx;
}
function measureEntry(entry) {
  const context = getCtx();
  context.font = entry.font;
  context.fontKerning = entry.fontKerning;
  const actualFingerprintWidth = context.measureText(entry.fontFingerprintText).width;
  if (Math.abs(actualFingerprintWidth - entry.fontFingerprintWidth) > FONT_FINGERPRINT_EPSILON) {
    return null;
  }
  const raw = context.measureText(entry.text).width;
  let width = raw;
  const codePoints = countCodePoints(entry.text);
  if (entry.letterSpacing !== 0 && codePoints > 1) {
    width += entry.letterSpacing * (codePoints - 1);
  }
  width *= entry.horizontalScale;
  return {
    text: entry.text,
    fontCacheKey: entry.fontCacheKey,
    letterSpacing: entry.letterSpacing,
    width
  };
}
function __resetWorkerCtxForTests() {
  ctx = null;
  initError = null;
}
function handleMeasureRequest(req) {
  try {
    const entries = [];
    for (const entry of req.entries) {
      const measured = measureEntry(entry);
      if (measured !== null) {
        entries.push(measured);
      }
    }
    return { type: "measure-result", id: req.id, ok: true, entries };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { type: "measure-result", id: req.id, ok: false, error: message };
  }
}
if (typeof self !== "undefined" && typeof addEventListener === "function") {
  const workerScope = self;
  addEventListener("message", (event) => {
    const reply = handleMeasureRequest(event.data);
    workerScope.postMessage(reply);
  });
}
export {
  __resetWorkerCtxForTests,
  handleMeasureRequest
};
