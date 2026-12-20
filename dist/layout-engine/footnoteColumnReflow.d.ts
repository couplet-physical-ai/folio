import type { Layout } from "./types.js";
type ReflowFootnoteColumnsOptions = {
    initialLayout: Layout;
    initialReserveFloors?: ReadonlyMap<number, number>;
    runLayout: (reserveFloors: Map<number, number>) => Layout;
};
/**
 * Re-run a multi-column layout until its body flow clears the shared footnote band.
 * Reserve floors follow the current page-to-footnote assignment. Repeated floor states
 * and persistent overlap use a stable fallback layout instead of throwing.
 */
export declare function reflowFootnoteColumns({ initialLayout, initialReserveFloors, runLayout, }: ReflowFootnoteColumnsOptions): Layout;
export {};
