// src/controller/layoutScheduler.ts
import { LAYOUT_MEASURE } from "./layoutRunOptions.js";
var browserClock = {
  requestFrame: (callback) => window.requestAnimationFrame(callback),
  cancelFrame: (id) => window.cancelAnimationFrame(id),
  setTimer: (callback, delayMs) => window.setTimeout(callback, delayMs),
  clearTimer: (id) => window.clearTimeout(id),
  now: () => window.performance.now()
};
var TRANSACTION_LAYOUT_TIMING = {
  debounceMs: 32,
  maxDelayMs: 96,
  leadingFrame: true
};
var createLayoutScheduler = (config) => {
  const clock = config.clock;
  let lastRunAt = null;
  let pending = null;
  const flushPending = () => {
    if (!pending || pending.rafId !== null) {
      return;
    }
    pending.timerId = null;
    const request = pending;
    const run = () => {
      pending = null;
      request.paint?.clear();
      lastRunAt = clock.now();
      const state = config.readState();
      if (state === null) {
        return;
      }
      config.runLayout(state, {
        reason: "transaction",
        measure: LAYOUT_MEASURE.incremental
      });
    };
    request.rafId = clock.requestFrame(() => {
      if (request.paint?.phase === "current")
        request.rafId = clock.requestFrame(run);
      else
        run();
    });
  };
  const armTimer = (request) => {
    if (request.rafId !== null) {
      return;
    }
    if (request.timerId !== null) {
      clock.clearTimer(request.timerId);
    }
    const elapsedMs = clock.now() - request.firstScheduledAt;
    const delayMs = elapsedMs >= config.maxDelayMs ? 0 : Math.min(config.debounceMs, config.maxDelayMs - elapsedMs);
    request.timerId = clock.setTimer(flushPending, delayMs);
  };
  return {
    schedule(paint) {
      if (pending) {
        if (pending.paint)
          pending.paint.phase = "superseded";
        armTimer(pending);
        return;
      }
      const next = {
        firstScheduledAt: clock.now(),
        rafId: null,
        timerId: null
      };
      pending = next;
      if (config.leadingFrame && (lastRunAt === null || clock.now() - lastRunAt >= config.maxDelayMs)) {
        flushPending();
        const clear = paint?.();
        if (clear)
          next.paint = { clear, phase: "current" };
        return;
      }
      armTimer(next);
    },
    dispose() {
      if (!pending) {
        return;
      }
      if (pending.timerId !== null) {
        clock.clearTimer(pending.timerId);
      }
      if (pending.rafId !== null) {
        clock.cancelFrame(pending.rafId);
      }
      const { paint } = pending;
      pending = null;
      paint?.clear();
    }
  };
};
export {
  TRANSACTION_LAYOUT_TIMING,
  browserClock,
  createLayoutScheduler
};
