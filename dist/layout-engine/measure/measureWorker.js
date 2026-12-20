// src/layout-engine/measure/measureWorker.ts
import { getTextWidthCacheGeneration, setCachedTextWidth } from "./cache.js";
import { isWorkerFontMetricsEnabled } from "./featureFlags.js";
var injectedTransportFactory = null;
function __setMeasureWorkerTransport(factory) {
  injectedTransportFactory = factory;
  disposeProxy();
  isDead = false;
}
function isWorkerMeasurementSupported() {
  if (injectedTransportFactory !== null) {
    return true;
  }
  return typeof Worker !== "undefined" && typeof OffscreenCanvas !== "undefined" && typeof URL !== "undefined";
}
var state = null;
var isDead = false;
function disposeProxy(unrecoverable = false) {
  if (state === null) {
    if (unrecoverable) {
      isDead = true;
    }
    return;
  }
  state.dead = true;
  if (state.flushTimer !== null) {
    clearTimeout(state.flushTimer);
  }
  try {
    state.transport.terminate();
  } catch {}
  state = null;
  if (unrecoverable) {
    isDead = true;
  }
}
function makeKey(text, fontCacheKey, letterSpacing) {
  return `${letterSpacing}:${fontCacheKey.length}:${fontCacheKey}${text}`;
}
function createTransport() {
  if (injectedTransportFactory !== null) {
    try {
      return injectedTransportFactory();
    } catch {
      return null;
    }
  }
  try {
    const worker = new Worker(new URL("font-metrics.worker.js", import.meta.url), {
      type: "module"
    });
    return worker;
  } catch {
    return null;
  }
}
function ensureProxy() {
  if (isDead) {
    return null;
  }
  if (state !== null) {
    return state.dead ? null : state;
  }
  if (!isWorkerMeasurementSupported()) {
    isDead = true;
    return null;
  }
  const transport = createTransport();
  if (transport === null) {
    isDead = true;
    return null;
  }
  const next = {
    transport,
    pending: new Map,
    inFlightGenerations: new Map,
    flushTimer: null,
    nextRequestId: 0,
    dead: false
  };
  transport.addEventListener("message", (event) => {
    handleResponse(next, event.data);
  });
  transport.addEventListener("error", () => {
    disposeProxy(true);
  });
  state = next;
  return state;
}
var FLUSH_INTERVAL_MS = 10;
var MAX_BATCH_SIZE = 256;
function scheduleFlush(current) {
  if (current.flushTimer !== null) {
    return;
  }
  current.flushTimer = setTimeout(() => {
    current.flushTimer = null;
    flush(current);
  }, FLUSH_INTERVAL_MS);
}
function flush(current) {
  if (current.pending.size === 0 || current.dead) {
    return;
  }
  const cacheGeneration = getTextWidthCacheGeneration();
  const entries = [];
  for (const entry of current.pending.values()) {
    if (entries.length >= MAX_BATCH_SIZE) {
      break;
    }
    const { cacheGeneration: entryGeneration, ...request } = entry;
    current.pending.delete(makeKey(request.text, request.fontCacheKey, request.letterSpacing));
    if (entryGeneration !== cacheGeneration) {
      continue;
    }
    entries.push(request);
  }
  if (entries.length === 0) {
    if (current.pending.size > 0) {
      scheduleFlush(current);
    }
    return;
  }
  const id = current.nextRequestId;
  current.nextRequestId += 1;
  current.inFlightGenerations.set(id, cacheGeneration);
  try {
    current.transport.postMessage({ type: "measure", id, entries });
  } catch {
    current.inFlightGenerations.delete(id);
    disposeProxy(true);
    return;
  }
  if (current.pending.size > 0) {
    scheduleFlush(current);
  }
}
function handleResponse(current, message) {
  if (state !== current || current.dead) {
    return;
  }
  const requestGeneration = current.inFlightGenerations.get(message.id);
  current.inFlightGenerations.delete(message.id);
  if (requestGeneration === undefined) {
    return;
  }
  if (!message.ok) {
    disposeProxy(true);
    return;
  }
  if (requestGeneration !== getTextWidthCacheGeneration()) {
    return;
  }
  for (const entry of message.entries) {
    setCachedTextWidth(entry.text, entry.fontCacheKey, entry.letterSpacing, entry.width);
  }
}
function prefetchMeasurement(request) {
  if (!isWorkerFontMetricsEnabled()) {
    return;
  }
  if (!request.text) {
    return;
  }
  const current = ensureProxy();
  if (current === null) {
    return;
  }
  const key = makeKey(request.text, request.fontCacheKey, request.letterSpacing);
  if (current.pending.has(key)) {
    return;
  }
  current.pending.set(key, {
    ...request,
    cacheGeneration: getTextWidthCacheGeneration()
  });
  scheduleFlush(current);
}
function canPrefetchMeasurement() {
  return isWorkerFontMetricsEnabled() && !isDead && isWorkerMeasurementSupported();
}
function __flushMeasureQueueForTests() {
  if (state === null) {
    return;
  }
  if (state.flushTimer !== null) {
    clearTimeout(state.flushTimer);
    state.flushTimer = null;
  }
  flush(state);
}
function __disposeMeasureProxyForTests() {
  disposeProxy();
  isDead = false;
}
function __isMeasureProxyLiveForTests() {
  return state !== null && !state.dead;
}
export {
  __disposeMeasureProxyForTests,
  __flushMeasureQueueForTests,
  __isMeasureProxyLiveForTests,
  __setMeasureWorkerTransport,
  canPrefetchMeasurement,
  prefetchMeasurement
};
