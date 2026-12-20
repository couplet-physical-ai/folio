import type { StrokeDashCycle } from "../display-list/types.js";
type RepeatingStrokeGradientOptions = {
    color: string;
    direction: string;
    dashArrayPx: StrokeDashCycle;
};
export declare function repeatingStrokeGradient({ color, direction, dashArrayPx, }: RepeatingStrokeGradientOptions): string;
export {};
