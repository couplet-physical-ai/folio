import type { TextFormatting } from "../types/document.js";
import type { DeepReadonly } from "../types/documentModel.js";
type FontFamily = NonNullable<TextFormatting["fontFamily"]>;
export declare function mergeFontFamily(target: DeepReadonly<FontFamily> | undefined, source: DeepReadonly<FontFamily>): FontFamily;
export {};
