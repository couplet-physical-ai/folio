import type { TableBlock } from "./types.js";
export declare const resolveTableIndentCompatibility: (compatibilityMode: number | undefined) => NonNullable<TableBlock["indentCompatibility"]> | undefined;
/**
 * Resolve vertical side-border alignment from `compatibilityMode`.
 * From mode 15 onward, simple collapsed side rules on `dxa`/`auto` tables
 * center on column grid lines.
 */
export declare const resolveTableSideBorderAlignment: (compatibilityMode: number | undefined) => NonNullable<TableBlock["sideBorderAlignment"]> | undefined;
