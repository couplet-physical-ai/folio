import type { CounterFormat } from "../types/document.js";
/** Zero-pad a counter to `width` digits (the `decimalZero` family). */
export declare const padDecimal: (value: number, width: number) => string;
/** Format one OOXML numbering counter using Microsoft Word display semantics. */
export declare const formatOoxmlCounter: (value: number, format: CounterFormat | undefined) => string;
