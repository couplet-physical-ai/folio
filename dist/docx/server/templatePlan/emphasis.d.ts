/**
 * Character emphasis as a reader sees it, and the part of it a run states over
 * its paragraph's style. Only that part travels onto a template: fonts, sizes
 * and colours are the template's to decide.
 */
import type { Style } from "../../../types/document.js";
import type { XmlElement } from "../../xmlParser.js";
/**
 * In `CT_RPr` order. Bold and italic for complex scripts are properties of
 * their own: a run may state one and not the other.
 */
declare const TOGGLES: readonly ["b", "bCs", "i", "iCs", "caps", "smallCaps", "strike", "dstrike", "vanish"];
type Toggle = (typeof TOGGLES)[number];
export type Emphasis = Record<Toggle, boolean> & {
    u: string | null;
    vertAlign: "superscript" | "subscript" | null;
    highlight: string | null;
    /** The text colour as RGB hex; null for automatic. */
    color: string | null;
    /** The run's shading fill as RGB hex; null for none. */
    shd: string | null;
};
/** What a run states: a toggle on or off, a value, or `null` for "cleared". */
export type EmphasisOverride = Partial<Record<Toggle, boolean>> & {
    u?: string | null;
    vertAlign?: "superscript" | "subscript" | null;
    highlight?: string | null;
    color?: string | null;
    shd?: string | null;
};
export declare const NO_EMPHASIS: Emphasis;
type RunFormatting = Style["rPr"];
/** The emphasis the document defaults give every run. */
export declare const defaultsBaseline: (rPr: RunFormatting) => Emphasis;
/**
 * The emphasis every run of a paragraph starts from: the document defaults
 * under the paragraph's style.
 */
export declare const paragraphBaseline: (style: Style | undefined, defaults: Emphasis) => Emphasis;
/** `base` under a character style. */
export declare const withCharacterStyle: (base: Emphasis, style: Style | undefined) => Emphasis;
/** What a `w:rPr` states directly. */
export declare const readDirectEmphasis: (rPr: XmlElement | null | undefined) => EmphasisOverride;
export declare const withOverride: (base: Emphasis, override: EmphasisOverride) => Emphasis;
/** The part of `effective` that differs from `baseline`, stated explicitly. */
export declare const emphasisDeviation: (effective: Emphasis, baseline: Emphasis) => EmphasisOverride;
/** One canonical string per override; the empty string states nothing. */
export declare const emphasisSignature: (override: EmphasisOverride) => string;
/** The highlight a signature states, or null when it states none. */
export declare const signatureHighlight: (signature: string) => string | null;
/** A signature without its highlight entry. */
export declare const signatureWithoutHighlight: (signature: string) => string;
/** Whether a signature states anything besides a highlight. */
export declare const signatureHasEmphasis: (signature: string) => boolean;
export declare const withSignatureHighlight: (signature: string, color: string) => string;
export type RunPropertiesXmlOptions = {
    prefix: string;
    signature: string;
    /** A character style of the template, written first. */
    rStyle?: string | null;
    escapeAttribute: (value: string) => string;
};
/**
 * The `w:rPr` for a signature, children in `CT_RPr` order; the empty string
 * when there is nothing to state.
 */
export declare const runPropertiesXml: ({ prefix, signature, rStyle, escapeAttribute, }: RunPropertiesXmlOptions) => string;
export {};
