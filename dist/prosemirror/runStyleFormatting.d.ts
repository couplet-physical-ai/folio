import type { Mark, Node as PMNode } from "prosemirror-model";
import type { StyleEngine } from "../style-engine/index.js";
import type { TextFormatting } from "../types/document.js";
import type { DeepReadonly } from "../types/documentModel.js";
import { cascadeStyleTextFormatting } from "./styles/styleToggleCascade.js";
/**
 * Run formatting read from the document's styles or from a paragraph's
 * attributes: shared with the document, the style resolver's cache or the
 * editor state, so these readers never write it.
 */
type ReadonlyTextFormatting = DeepReadonly<TextFormatting>;
export declare const hasDirectRunFormatting: (formatting: ReadonlyTextFormatting | undefined) => boolean;
export declare function stripParagraphMarkOnlyFormatting(formatting: TextFormatting): TextFormatting | undefined;
export declare function stripParagraphMarkOnlyFormatting(formatting: ReadonlyTextFormatting): ReadonlyTextFormatting | undefined;
/**
 * What a paragraph lends its body runs. The paragraph mark's own run
 * properties format the mark alone and lend nothing.
 */
export type ParagraphRunStyleContext = {
    baseParagraphFormatting: ReadonlyTextFormatting | undefined;
    paragraphFormatting: ReadonlyTextFormatting | undefined;
};
export type RunStyleResolver = Pick<StyleEngine, "builtInStyles" | "getDefaultCharacterStyle" | "getDefaultParagraphStyle" | "getDocDefaults" | "getRunStyleOwnProperties" | "getStyle" | "resolveParagraphStyle">;
type ResolveParagraphBodyRunFormattingOptions = {
    styleId: string | undefined;
    styleResolver?: RunStyleResolver | null | undefined;
    tableRunFormatting?: ReadonlyTextFormatting | undefined;
};
type StyleToggleCascade = ReturnType<typeof cascadeStyleTextFormatting>;
/** A paragraph's body-run cascade, read from the document's styles. */
type ParagraphBodyRunFormatting = {
    baseFormatting: ReadonlyTextFormatting | undefined;
    baseToggleCascade: StyleToggleCascade;
    defaultFormatting: ReadonlyTextFormatting | undefined;
    defaultToggleCascade: StyleToggleCascade;
};
/** Resolve the table, paragraph and character style cascade for body runs. */
export declare const resolveParagraphBodyRunFormatting: ({ styleId, styleResolver, tableRunFormatting, }: ResolveParagraphBodyRunFormattingOptions) => ParagraphBodyRunFormatting;
type ParagraphInheritedRunFormatting = ParagraphBodyRunFormatting & {
    inheritedFormatting: ReadonlyTextFormatting | undefined;
    inheritedToggleCascade: StyleToggleCascade;
};
/**
 * The formatting a paragraph's runs inherit, with the toggles of the style
 * cascade resolved as they stand: what a run that states nothing shows.
 */
export declare const resolveParagraphInheritedRunFormatting: (options: ResolveParagraphBodyRunFormattingOptions) => ParagraphInheritedRunFormatting;
export declare const paragraphRunStyleContext: (paragraph: PMNode, styleResolver?: RunStyleResolver | null) => ParagraphRunStyleContext;
type ParagraphFormattingForRunOptions = {
    context: ParagraphRunStyleContext;
    marks: readonly Mark[];
};
/**
 * What a run inherits from its paragraph: the caret defaults for a run with
 * no stated formatting, the paragraph style cascade for one that states some.
 */
export declare const paragraphFormattingForRun: ({ context, marks, }: ParagraphFormattingForRunOptions) => ReadonlyTextFormatting | undefined;
type ParagraphRunStyleContextAtOptions = {
    doc: PMNode;
    pos: number;
    styleResolver?: RunStyleResolver | null;
};
export declare const paragraphRunStyleContextAt: ({ doc, pos, styleResolver, }: ParagraphRunStyleContextAtOptions) => ParagraphRunStyleContext;
/**
 * {@link paragraphRunStyleContextAt} for a caller that already knows the
 * nearest paragraph, or that there is none. A document walk knows it for free,
 * where `doc.resolve` re-descends from the root once per run.
 */
export declare const nearestParagraphRunStyleContext: (paragraph: PMNode | null, styleResolver?: RunStyleResolver | null) => ParagraphRunStyleContext;
type ResolveEffectiveRunStyleFormattingOptions = {
    marks: readonly Mark[];
    paragraphFormatting: ReadonlyTextFormatting | undefined;
    styleResolver?: RunStyleResolver | null;
};
/** Resolve the non-direct run cascade from shared document styles and the current paragraph. */
export declare const resolveEffectiveRunStyleFormatting: ({ marks, paragraphFormatting, styleResolver, }: ResolveEffectiveRunStyleFormattingOptions) => ReadonlyTextFormatting | undefined;
export {};
