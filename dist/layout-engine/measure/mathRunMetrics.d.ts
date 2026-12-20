import type { MathRun } from "../types.js";
import { measureTextWidth } from "./measureProvider.js";
import type { FontStyle } from "./measureTypes.js";
type MathFontStyle = FontStyle & {
    fontFamily: string;
    fontSize: number;
};
export declare const mathRunFontStyle: (run: MathRun) => MathFontStyle;
export declare const measureMathRun: (run: MathRun, glyphWidth?: typeof measureTextWidth) => {
    height: number;
    naturalWidth: number;
    width: number;
};
export {};
