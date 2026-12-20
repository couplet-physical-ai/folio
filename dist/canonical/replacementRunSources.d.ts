import type { Node as PMNode } from "prosemirror-model";
import type { EditorIntent } from "@stll/docx-core/ops";
import type { TextChange } from "../ai-edits/minimal-replacement.js";
import type { CanonicalProjection } from "./canonicalSession.js";
type Sources = NonNullable<Extract<EditorIntent, {
    type: "replaceText";
}>["formattingSources"]>;
type PlacedChange = TextChange & {
    from: number;
    to: number;
};
type ReplacementRunSourcesOptions = {
    paragraph: PMNode;
    paragraphStart: number;
    offsets: readonly number[];
    start: number;
    end: number;
    direct: readonly PlacedChange[];
    tracked: readonly PlacedChange[];
    projection: Pick<CanonicalProjection, "addressAt">;
};
/**
 * Both plans write the same replacement. For every tracked insertion, read
 * its run sources from the corresponding output span of the direct plan.
 * Text the direct plan keeps retains its own run, and new text inherits at
 * that direct edit's range or caret.
 */
export declare const replacementRunSources: ({ paragraph, paragraphStart, offsets, start, end, direct, tracked, projection, }: ReplacementRunSourcesOptions) => (Sources | undefined)[] | undefined;
export {};
