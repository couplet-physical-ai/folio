import type { EditorView } from "prosemirror-view";
/** Shared by timer producers and browser diagnostics, regardless of bundling. */
export declare const CANONICAL_INPUT_TIMER_OWNER = "folio.canonical-input-timer";
/** Delay after native composition end before the canonical session settles it. */
export declare const CANONICAL_COMPOSITION_FLUSH_DELAY_MS = 25;
/** Mark the scheduled wrapper, never the caller's potentially shared callback. */
export declare const setCanonicalInputTimer: (callback: () => void, delay: number) => NodeJS.Timeout;
/**
 * Run `retry` once the view's canonical composition has settled. The session
 * settles on an equal-delay timer armed at native composition end, so a retry
 * armed at or after that point runs after it. Returns a disposer.
 */
export declare const afterCanonicalCompositionSettles: (view: EditorView, retry: () => void) => (() => void);
