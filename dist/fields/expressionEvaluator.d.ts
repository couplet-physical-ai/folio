export type TableCellContext = {
    /** Row-major grid of visible text in each cell (undefined for empty/missing). */
    readonly grid: readonly (readonly (string | undefined)[])[];
    readonly row: number;
    readonly col: number;
};
export type ExpressionEvalContext = {
    /** Bookmark name (original or lowercase) -> visible text for numeric refs. */
    readonly bookmarkText: ReadonlyMap<string, string>;
    /** Present when the field sits inside a table cell. */
    readonly table?: TableCellContext;
};
/**
 * Parse a numeric value from table cell or bookmark text.
 * Recognizes optional currency symbols, thousand-grouping commas, accounting
 * parentheses `(12.50)` -> `-12.5`, and trailing `%` -> `/ 100`.
 */
export declare function parseNumericText(raw: string | undefined): number | undefined;
/** Apply ECMA-376 general text-casing switches (`\* UPPER`, `LOWER`, `FIRSTCAP`, `CAPS`). */
export declare function applyTextFormatSwitch(value: string, format: string | undefined): string;
/**
 * Evaluate a full `=` formula instruction (without the leading `=`).
 * Returns `undefined` if the expression is malformed or overflows.
 */
export declare function evaluateFormulaExpression(formulaBodyWithSwitches: string, ctx: ExpressionEvalContext): string | undefined;
/**
 * Evaluate a `COMPARE` field body (everything after `COMPARE`).
 * Returns `"1"` if the comparison holds, `"0"` otherwise, or `undefined` if malformed.
 */
export declare function evaluateCompareField(body: string): string | undefined;
/**
 * Evaluate an `IF` field body (everything after `IF`).
 * Returns the selected branch text (with `\*` casing switch applied), or `undefined` if malformed.
 */
export declare function evaluateIfField(body: string): string | undefined;
