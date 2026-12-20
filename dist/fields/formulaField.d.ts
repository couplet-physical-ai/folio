import type { FieldFormulaPart } from "../layout-engine/types.js";
import type { Run } from "../types/document.js";
import type { FieldContext } from "./fieldContext.js";
/**
 * `=` formula fields (ECMA-376 Part 1, 17.16.1 and 17.16.3) whose operands
 * are the page fields PAGE, NUMPAGES and SECTIONPAGES, nested through
 * `w:fldChar`: `{ = { NUMPAGES } - 1 }`. Such a formula has a different value
 * on every page and in every layout, so its cached result is stale as soon as
 * the page count moves.
 *
 * The evaluated subset: constants with an optional `.` decimal point, unary
 * minus, `^` (a negative exponent included), `*`, `/`, `+`, `-`, the
 * comparisons `=`, `<>`, `<`, `<=`, `>`, `>=`, parentheses, and the functions
 * of 17.16.3.2 whose value depends on their numeric arguments alone (ABS,
 * AND, AVERAGE, COUNT, IF, MAX, MIN, NOT, OR, PRODUCT, SIGN, SUM), with `,`
 * between arguments. A result shows as a whole number, or through a `\#`
 * picture of digit placeholders with an optional `.` and fixed decimals,
 * rounded half away from zero.
 *
 * Anything else keeps the field's cached result: bookmark names, table cell
 * references, `%`, a chained `^`, the other functions, a division by zero, a
 * fraction with no picture to place its decimals, a value beyond
 * {@link MAX_MAGNITUDE}, and any formula without a page-field operand.
 *
 * Field codes come from the file, so every loop and recursion here is bounded
 * by {@link MAX_TOKENS} and {@link MAX_DEPTH}.
 */
/** The page facts a formula reads; every paint path can supply them. */
export type FormulaContext = Pick<FieldContext, "pageNumber" | "pageNumberFormat" | "totalPages" | "sectionPages">;
/**
 * Split an `=` field's code runs into its own text and the fields nested in
 * it, or `undefined` when the code holds anything this subset cannot read: a
 * field nested two levels deep, or content other than instruction text.
 * Only the nested fields' code matters; their cached results are ignored.
 */
export declare function fieldFormulaFromCode(runs: readonly Run[]): readonly FieldFormulaPart[] | undefined;
/**
 * The display text of an `=` formula field on the page `ctx` describes, or
 * `undefined` when the formula falls outside the evaluated subset (the caller
 * then keeps the cached result).
 */
export declare function evaluateFieldFormula(parts: readonly FieldFormulaPart[], ctx: FormulaContext): string | undefined;
