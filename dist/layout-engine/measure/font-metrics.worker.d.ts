/**
 * Web Worker entry for off-main-thread text-width measurement.
 *
 * The worker holds a single `OffscreenCanvas` 2D context and answers
 * batched `measure` requests. It is a pure function over its inputs —
 * no cache and no font-loading orchestration. The main thread owns all
 * of that.
 *
 * On any failure (no `OffscreenCanvas`, no 2D context), it replies with
 * `ok: false` so the proxy disables itself for the session and every
 * future read falls back to the main-thread canvas.
 *
 * NOTE: this file runs in worker scope. It must not import anything
 * that touches `document`, `window`, or React. The protocol module is
 * deliberately dependency-free.
 */
import { type MeasureWorkerRequest, type MeasureWorkerResponse } from "./measureWorkerProtocol.js";
/**
 * Test-only: reset the cached OffscreenCanvas context. Used by unit
 * tests that toggle the global `OffscreenCanvas` between cases. The
 * worker itself never needs this — its lifetime is one tab.
 */
export declare function __resetWorkerCtxForTests(): void;
/**
 * Pure-function entry point. Exported so tests can exercise the worker
 * contract without spawning a real `Worker`. Production code only
 * reaches this via `postMessage`.
 */
export declare function handleMeasureRequest(req: MeasureWorkerRequest): MeasureWorkerResponse;
