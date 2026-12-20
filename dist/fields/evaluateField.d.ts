import type { ParsedFieldInstruction } from "../docx/fieldParser.js";
import type { FieldFormulaPart } from "../layout-engine/types.js";
import type { FieldContext } from "./fieldContext.js";
type EvaluateFieldOptions = {
    /** Shown for unsupported field types and unresolved references. */
    fallback?: string;
    /** Run identity (`pmStart`) used to look up a precomputed SEQ value. */
    instanceId?: number;
    /** Locked fields preserve their cached result instead of recalculating. */
    locked?: boolean;
    /** An `=` field's code with its nested fields apart (`FieldRun.formula`). */
    formula?: readonly FieldFormulaPart[];
};
/**
 * Evaluate a parsed field instruction to its display string for `ctx`.
 *
 * Returns `options.fallback` (default empty) for field types this engine does
 * not compute and for references that do not resolve in the current layout, so
 * an unsupported or dangling field keeps its last-known cached text rather than
 * vanishing. Pure: all position-dependent inputs come from `ctx`.
 */
export declare function evaluateField(parsed: ParsedFieldInstruction, ctx: FieldContext, options?: EvaluateFieldOptions): string;
/** Parse `instruction` then evaluate it; convenience for callers holding the
 *  raw instruction string rather than a pre-parsed instruction. */
export declare function evaluateFieldInstruction(instruction: string, ctx: FieldContext, options?: EvaluateFieldOptions): string;
export {};
