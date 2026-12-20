import type { XmlElement } from "../../xmlParser.js";
import type { TemplatePlanSectionPage } from "./types.js";
import { type PartPrefixes, type RawPart, type XmlSplice } from "./xml.js";
/**
 * A hidden bookmark name in the form a cross-reference target takes: `_Ref`
 * and nine digits, derived from `seed` and stepped past the names in `taken`.
 * The name is added to `taken`.
 */
export declare const mintRefBookmarkName: (seed: string, taken: Set<string>) => string;
/** The `w:id` values `w:bookmarkStart` elements under `root` already use. */
export declare const bookmarkIdsOf: (root: XmlElement) => number[];
export type BookmarkWrap = {
    id: number;
    name: string;
};
type BookmarkMarkupOptions = BookmarkWrap & {
    prefix: string;
};
export declare const bookmarkStartXml: ({ prefix, id, name, }: BookmarkMarkupOptions) => string;
export declare const bookmarkEndXml: ({ prefix, id, }: Pick<BookmarkMarkupOptions, "prefix" | "id">) => string;
type WrapParagraphOptions = BookmarkWrap & {
    /** One serialized `w:p`. */
    paragraphXml: string;
    prefixes: PartPrefixes;
};
/**
 * `paragraphXml` with its content, everything after `w:pPr`, inside a
 * bookmark. Null when the markup is not one paragraph.
 */
export declare const wrapParagraphContentInBookmark: ({ paragraphXml, prefixes, id, name, }: WrapParagraphOptions) => string | null;
type ComplexFieldOptions = {
    prefix: string;
    /** The field code between the field characters, e.g. ` REF _Ref000000001 \n \h `. */
    instruction: string;
    /** Serialized runs holding the cached result. */
    resultRunsXml: string;
    /** A serialized `w:rPr` the field's own runs carry, or the empty string. */
    runPropertiesXml: string;
};
/** A complex field: begin, instruction, separate, the cached result, end. */
export declare const complexFieldXml: ({ prefix, instruction, resultRunsXml, runPropertiesXml, }: ComplexFieldOptions) => string;
/** The letter case a REF instruction asks for its result in, or null. */
export declare const refCaseFormat: (instruction: string) => "lower" | "upper" | "firstcap" | null;
/** `text` in the letter case a `\*` switch names, as a field result has it. */
export declare const applyRefCaseFormat: (text: string, format: ReturnType<typeof refCaseFormat>) => string;
/**
 * The field code of a REF to `bookmark` with `switches` (`\n \t \h`,
 * `\n \* lower \h`). Null when the switches hold anything but
 * single-letter switches, one letter-case format and one format that
 * keeps the result's look.
 */
export declare const refFieldInstruction: (bookmark: string, switches: string) => string | null;
/**
 * The field code of a PAGEREF to `bookmark` with `switches`. Null when the
 * switches hold anything else.
 */
export declare const pagerefFieldInstruction: (bookmark: string, switches: string) => string | null;
/** The bookmark a REF, PAGEREF or NOTEREF instruction names. */
export declare const fieldBookmarkOf: (instruction: string) => string | null;
/**
 * `settingsXml` with `w:updateFields` set (`true`) or absent (`false`), at its
 * place in the schema's child order. Null when the part is not a settings part.
 */
export declare const setUpdateFieldsOnOpen: (settingsXml: string, enabled: boolean) => string | null;
/**
 * `settingsXml` without `w:trackRevisions`: a document that carries tracked
 * changes of its source records no new ones until its reader switches
 * tracking on. Null when the part is not a settings part.
 */
export declare const setTrackingOff: (settingsXml: string) => string | null;
/**
 * Whether a document's paragraphs take its automatic hyphenation: neither
 * the paragraph defaults nor the default paragraph style suppress it (a
 * document that switches hyphenation on and suppresses it there, as some
 * converters write, hyphenates nothing).
 */
export declare const paragraphsHyphenate: (stylesXml: string | null) => boolean;
/**
 * `settingsXml` (the template's) with the source's automatic hyphenation:
 * where the source hyphenates its paragraphs and the template states
 * nothing of it, the output hyphenates too, with the source's word on
 * capitals unless the template states its own. The template's hyphenation
 * zone stays. The part unchanged where the source does not hyphenate; null
 * when either part is not a settings part.
 */
export declare const withSourceHyphenation: (settingsXml: string, sourceSettingsXml: string, sourceStylesXml: string | null) => string | null;
/** Whether a settings part keeps the spacing of a justified line that ends
 *  in a manual line break (`w:compat/w:doNotExpandShiftReturn`). */
export declare const keepsShiftReturnSpacing: (settingsXml: string) => boolean;
/**
 * `settingsXml` with `w:doNotExpandShiftReturn` switched on in `w:compat`,
 * each at its place in the schema's child order; every other byte of the
 * part stays. Null when the part is not a settings part or gives the setting
 * no certain place.
 */
export declare const setKeepShiftReturnSpacing: (settingsXml: string) => string | null;
export type SectionRewrite = {
    /**
     * Whether the section begins the document. Every later one loses the
     * first-page header and a page-number start: they belong to the
     * document's first page, not to each part of it.
     */
    first: boolean;
    /** The page to put in place of the template's, or undefined. */
    page: TemplatePlanSectionPage | undefined;
    /** How the section begins; null keeps what the template states. */
    start: string | null;
    /**
     * Header and footer references the section takes over from the sections
     * in front of it and does not state itself, as markup. Left out, the
     * section is written with its own alone.
     */
    inherited?: readonly string[];
    /**
     * Header and footer references (`headerReference:default`, …) given in
     * `inherited` in place of the section's own: its own of those kinds are
     * left out.
     */
    replaced?: ReadonlySet<string>;
};
/**
 * The header and footer references a body's last section takes over from
 * the sections in front of it: a section that states no header of a kind
 * shows the one of the section before. An output built from the last
 * section alone would lose them, so they are stated on it. Each is the
 * reference of the nearest earlier section that states that kind, as it is
 * written in `xml`; kinds the last section states itself are left out.
 */
export declare const inheritedReferencesXml: (xml: string, body: XmlElement, last: XmlElement) => string[];
/**
 * A `w:sectPr` built from the template's: the same children in the same
 * order, with the page, the start and the first-section properties changed
 * as `rewrite` says. `xml` is the part `sectPr` was read from. Null when a
 * child cannot be read back.
 */
export declare const sectionPropertiesXml: (xml: string, sectPr: XmlElement, w: string, { first, page, start, inherited, replaced }: SectionRewrite) => string | null;
export type FrozenFieldCount = {
    kind: string;
    count: number;
};
export type FreezeFieldsResult = {
    /** Splices that remove the field machinery and keep the cached result. */
    splices: XmlSplice[];
    frozen: FrozenFieldCount[];
};
/** Drop splices that lie inside an earlier one, so none overlap. */
export declare const withoutContained: (splices: readonly XmlSplice[]) => XmlSplice[];
/**
 * Replace every field of the given kinds under `part` by its cached result:
 * a simple field keeps its runs, a complex field loses its field characters
 * and its code. A field nested in a kept result is judged on its own; one
 * nested in another field's code is part of that code.
 */
export declare const freezeFields: (part: RawPart, kinds: ReadonlySet<string>) => FreezeFieldsResult;
export {};
