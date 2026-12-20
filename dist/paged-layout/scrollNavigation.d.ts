import type { Layout } from "../layout-engine/types.js";
export type PageScrollTarget = {
    type: "position";
    pmPos: number;
} | {
    type: "pageShell";
    pageIndex: number;
};
export declare const isValidPmScrollPosition: (pmPos: number) => boolean;
/**
 * Pick a `scrollIntoView` / `scrollTo` `behavior` that respects the
 * user's `prefers-reduced-motion` setting. Chrome silently no-ops
 * `behavior: "smooth"` when reduced motion is on (instead of falling
 * back to instant), so a stale "smooth" call from scroll-to-block
 * leaves the user wondering why the chip "doesn't work". Use the
 * helper everywhere we'd otherwise hard-code `"smooth"`.
 */
export declare const prefersReducedMotionBehavior: () => ScrollBehavior;
export declare const getPageScrollTarget: (layout: Layout | null, pageNumber: number) => PageScrollTarget | null;
