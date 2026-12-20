/**
 * Numbering/List Parser for DOCX
 *
 * Parses numbering.xml to extract:
 * - Abstract numbering definitions (templates with levels)
 * - Numbering instances (concrete references with optional overrides)
 *
 * OOXML Structure:
 * - w:abstractNum - Template definitions with 9 levels (0-8)
 * - w:num - Instances that reference abstractNum and can override levels
 * - w:lvl - Level definition with start, format, text pattern, etc.
 */
import { numberingLevelHasMarkerSlot } from "@stll/docx-core/model";
import type { AbstractNumbering, CounterFormat, ListLevel, ListMarkerFormatting, ListRendering, NumberingDefinitions, NumberingInstance, ParagraphAlignment, TextFormatting } from "../types/document.js";
export { formatOoxmlCounter as formatNumber, padDecimal, } from "./ooxmlCounterFormatter.js";
/**
 * Map of rId to numbering definitions
 */
export type NumberingMap = {
    definitions: NumberingDefinitions;
    /** Get level info for a numId and ilvl */
    getLevel: (numId: number, ilvl: number) => ListLevel | null;
    /** Get the abstract numbering ID referenced by a numId */
    getAbstractNumId: (numId: number) => number | null;
    /** Get abstract numbering by ID */
    getAbstract: (abstractNumId: number) => AbstractNumbering | null;
    /** Get the concrete numbering instance for a numId */
    getInstance: (numId: number) => NumberingInstance | null;
    /** Check if numId exists */
    hasNumbering: (numId: number) => boolean;
};
/**
 * Parse numbering.xml into NumberingDefinitions
 *
 * @param numberingXml - Raw XML string from word/numbering.xml (or null if not present)
 * @returns NumberingMap with definitions and helper functions
 */
export declare function parseNumbering(numberingXml: string | null): NumberingMap;
/** A `w:numFmt` as the model holds it: its token and authored format metadata. */
type ResolvedNumFmt = Pick<ListLevel, "numFmt" | "numFmtFormat">;
/**
 * The width a `custom` format's zero-padded first token counts to, or
 * `undefined` for a pattern folio does not render.
 *
 * ECMA-376 §17.9.17: `@w:format` is an XSLT token list like
 * "0001, 0002, 0003, ...". Word only emits zero-padded decimal customs this
 * way; the width is the digit count of the first token, clamped to five.
 */
export declare const customNumberFormatPadWidth: (format: string | undefined) => number | undefined;
/** What the marker renderer counts a level in; `custom` decides by pad width. */
export declare const counterFormatOf: (level: ResolvedNumFmt) => CounterFormat;
/** {@link MARKER_ALIGNMENT} for a level that may not state a justification. */
export declare const markerAlignmentForLevel: (lvlJc: ParagraphAlignment | undefined) => ListRendering["markerAlignment"];
export declare const markerFormattingFromLevel: (formatting: TextFormatting | undefined) => ListMarkerFormatting | undefined;
export declare function getCachedNumberingMap(definitions: NumberingDefinitions): NumberingMap;
/**
 * Create a NumberingMap with helper functions
 */
export declare function createNumberingMap(definitions: NumberingDefinitions): NumberingMap;
/**
 * Resolve a paragraph's `numPr` against the numbering definitions into the
 * base `ListRendering` the layout pipeline needs (marker template, per-level
 * numFmts, counter key, start override). Returns null when the numPr doesn't
 * name a real level — including `numId === 0`, "no numbering" per ECMA-376.
 *
 * Shared by the style picker (`listAttrsFromResolvedStyle`) so a style-attached
 * list renders the same marker the document loader produces. The loader's
 * `parseParagraph` block additionally folds inline LISTNUM markers and computes
 * the second-slot offset from the paragraph's content; those fields are absent
 * here because the picker has no paragraph content to inspect.
 */
export declare function computeListRendering(numPr: {
    numId?: number;
    ilvl?: number;
}, numbering: NumberingMap): ListRendering | null;
/**
 * Render list marker text by replacing placeholders with formatted numbers
 *
 * @param lvlText - The level text pattern (e.g., "%1.", "%1.%2")
 * @param counters - Array of counter values for each level (index 0 = level 0, etc.)
 * @param formats - Array of number formats for each level
 * @returns Rendered marker text
 */
export declare function renderListMarker(lvlText: string, counters: number[], formats: CounterFormat[]): string;
/**
 * Get the bullet character for a bullet list level
 *
 * @param level - The list level definition
 * @returns The bullet character to display
 */
export declare function getBulletCharacter(level: ListLevel): string;
/**
 * Check if a list level is a bullet (not numbered)
 */
export declare function isBulletLevel(level: ListLevel): boolean;
/** Whether a numbering definition uses a bullet marker rather than a numeric or hidden one. */
export declare const numberingLevelUsesBulletMarker: (level: Pick<ListLevel, "numFmt"> | null | undefined) => boolean;
/** Whether a numbering level reserves horizontal space for a visible marker. */
export { numberingLevelHasMarkerSlot };
