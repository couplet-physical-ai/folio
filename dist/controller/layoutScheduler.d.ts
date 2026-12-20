import { type LayoutRunOptions } from "./layoutRunOptions.js";
export type RunLayout<TState> = (state: TState, options: LayoutRunOptions) => void;
export type SchedulerClock = {
    requestFrame: (callback: () => void) => number;
    cancelFrame: (id: number) => void;
    setTimer: (callback: () => void, delayMs: number) => number;
    clearTimer: (id: number) => void;
    now: () => number;
};
export declare const browserClock: SchedulerClock;
export type LayoutSchedulerConfig<TState> = {
    /**
     * The editor's current state, read when a pass runs; `null` (no editor)
     * skips the pass.
     */
    readState: () => TState | null;
    runLayout: RunLayout<TState>;
    /** Quiet-window debounce before an interactive layout pass. */
    debounceMs: number;
    /** Run the first edit after a max-delay-sized idle period on the next frame. */
    leadingFrame?: boolean;
    /** Hard cap on latency from the first edit in a burst. */
    maxDelayMs: number;
    /**
     * Timing source. Pass `browserClock` in the browser; a host injects its own
     * for desktop/headless. Required (no browser default) so the scheduler never
     * silently depends on `window`.
     */
    clock: SchedulerClock;
};
/** Interactive transaction layout timing shared by framework adapters. */
export declare const TRANSACTION_LAYOUT_TIMING: {
    readonly debounceMs: 32;
    readonly maxDelayMs: 96;
    readonly leadingFrame: true;
};
export type LayoutScheduler = {
    /**
     * Request an incremental layout pass after a short coalescing window.
     * Repeated calls in the window join the pending request, so a typing burst
     * paints once while still honoring the max-latency cap.
     */
    schedule: (paint?: () => (() => void) | undefined) => void;
    /** Cancel any pending timer/frame. Call on teardown. */
    dispose: () => void;
};
export declare const createLayoutScheduler: <TState>(config: LayoutSchedulerConfig<TState>) => LayoutScheduler;
