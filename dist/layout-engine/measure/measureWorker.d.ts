/**
 * Main-thread proxy for the off-main-thread font-measurement worker.
 *
 * Lifecycle:
 *   1. Caller enqueues a request via `prefetchMeasurement`.
 *   2. The proxy debounces and batches enqueued requests on a ~10 ms
 *      tick, deduping by cache key.
 *   3. The flushed batch is posted to the worker.
 *   4. The worker replies with widths; the proxy writes them into the
 *      main-thread LRU cache via `setCachedTextWidth`.
 *
 * The proxy is **never** on the critical path. `measureTextWidth` on
 * the main thread always returns synchronously from either the cache or
 * a direct canvas read. The worker only pre-warms entries so subsequent
 * re-layout passes (font-ready, page-resize, suggestion-mode toggles)
 * hit the cache instead of the main-thread canvas.
 *
 * Gating:
 *   - `isWorkerFontMetricsEnabled()` is checked on every enqueue. If
 *     the flag is OFF, the function is a no-op and no worker is ever
 *     constructed.
 *   - `OffscreenCanvas` and `Worker` are feature-detected at first
 *     enqueue. Missing either disables the proxy for the session.
 *   - Any worker construction or message-port error disables the proxy
 *     for the session; subsequent enqueues are no-ops.
 *
 * Tests inject a fake transport via `__setMeasureWorkerTransport`. In
 * production the transport is `null` and the real `Worker` is
 * constructed on demand.
 */
import type { MeasureRequestEntry, MeasureWorkerRequest, MeasureWorkerResponse } from "./measureWorkerProtocol.js";
/**
 * Minimal duck-typed transport so tests can supply a fake instead of a
 * real `Worker`. Mirrors the subset of `Worker` we use.
 */
export type MeasureWorkerTransport = {
    postMessage: (message: MeasureWorkerRequest) => void;
    addEventListener: {
        (type: "message", listener: (event: {
            data: MeasureWorkerResponse;
        }) => void): void;
        (type: "error", listener: (event: unknown) => void): void;
    };
    terminate: () => void;
};
type TransportFactory = () => MeasureWorkerTransport;
/**
 * Test-only: inject a transport factory in place of the real `Worker`
 * constructor. Pass `null` to restore production behaviour.
 */
export declare function __setMeasureWorkerTransport(factory: TransportFactory | null): void;
/**
 * Enqueue a measurement for asynchronous pre-warming. Returns
 * immediately. The caller has already filled the cache synchronously
 * for the *current* probe; this prefetch is only useful for *future*
 * probes (re-layouts triggered by font-ready, page-resize, or
 * suggestion-mode toggles, which all re-measure the same runs).
 *
 * No-op when the feature flag is OFF, when the host lacks
 * `OffscreenCanvas`/`Worker`, or when the proxy has been disabled by
 * a previous error.
 */
export declare function prefetchMeasurement(request: MeasureRequestEntry): void;
export declare function canPrefetchMeasurement(): boolean;
/**
 * Test-only: synchronously drain the pending queue. The caller is
 * expected to have already attached its assertions to the cache or to
 * the injected transport.
 */
export declare function __flushMeasureQueueForTests(): void;
/**
 * Test-only: dispose the proxy. Safe to call when nothing is live.
 */
export declare function __disposeMeasureProxyForTests(): void;
/**
 * Test-only: report whether the proxy considers itself alive. Useful
 * for asserting that flag/feature-detection gating actually short-
 * circuits worker construction.
 */
export declare function __isMeasureProxyLiveForTests(): boolean;
export {};
