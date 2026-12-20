import type { DisplayMode } from "./EditorModeManager.js";
/** The host's reading of pending revisions; it never changes the saved document. */
export declare const REVIEW_DISPLAY_MODES: readonly ["all-markup", "final", "original"];
export type ReviewDisplayMode = (typeof REVIEW_DISPLAY_MODES)[number];
export declare const reviewDisplayModeToDisplayMode: (mode: ReviewDisplayMode) => DisplayMode;
