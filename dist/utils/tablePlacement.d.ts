import type { TableAlignment } from "../types/formatting.js";
export type PhysicalTableAlignment = "left" | "center" | "right";
/** Resolve an OOXML table placement to a physical inline alignment. */
export declare const resolveTablePlacementAlignment: (placement: TableAlignment, rightToLeft: boolean) => PhysicalTableAlignment;
