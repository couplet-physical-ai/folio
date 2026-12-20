import { type XmlElement } from "./xmlParser.js";
export type VmlPreviewResult = {
    type: "rendered";
    svg: string;
    widthPx: number;
    heightPx: number;
    style: Record<string, string>;
} | {
    type: "empty";
} | {
    type: "invalid";
};
/** Parse a VML/CSS length into CSS pixels without accepting partial numbers. */
export declare const vmlCssLengthToPx: (raw: string | undefined) => number | undefined;
/** Read a VML `style` attribute into a prototype-free lowercased record. */
export declare const parseVmlStyle: (style: string | null) => Record<string, string>;
/** Parse a finite VML number without exponent or partial-number coercion. */
export declare const parseVmlNumber: (raw: string | null | undefined) => number | undefined;
/** Check a physical preview dimension against the retained SVG layout bound. */
export declare const isValidVmlPreviewDimension: (value: number | undefined) => value is number;
/** Whether a generated, already-sanitized SVG is within the output cap a preview may retain. */
export declare const fitsVmlSvgCap: (svg: string) => boolean;
/** Render a bounded standalone VML rectangle or oval preview. */
export declare const renderStandaloneVmlPreview: (shape: XmlElement) => VmlPreviewResult;
/** Render a VML group through bounded, non-clipping local-coordinate transforms. */
export declare const renderVmlGroupPreview: (group: XmlElement) => VmlPreviewResult;
