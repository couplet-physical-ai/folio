import type { Node as PMNode } from "prosemirror-model";
import type { NumberingMap } from "../../docx/numberingParser.js";
import { type RunStyleResolver } from "../runStyleFormatting.js";
type ResolveParagraphPropertiesOptions = {
    node: PMNode;
    boundaryCovered: boolean;
    mode: "accept" | "reject";
    revisionSet: ReadonlySet<number> | null;
    styleResolver: RunStyleResolver | null;
    numbering: NumberingMap | null;
};
/** Resolve paragraph and section property records before resolving their inline content. */
export declare const resolveParagraphChangeAttrs: ({ node, boundaryCovered, mode, revisionSet, styleResolver, numbering, }: ResolveParagraphPropertiesOptions) => Record<string, unknown> | null;
export {};
