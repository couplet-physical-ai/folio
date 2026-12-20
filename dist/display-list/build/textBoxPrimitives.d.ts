/**
 * Text-box fragments → primitives: fill, outline, then the inner block story.
 *
 * The box's own content flow is `layoutTextBoxContent`, the same helper the
 * measurer used, so the paragraphs land where their heights were reserved.
 */
import type { TextBoxBlock, TextBoxFragment, TextBoxMeasure } from "../../layout-engine/types.js";
import type { BuildContext } from "./buildContext.js";
import { type PageComposer } from "./regions.js";
export type TextBoxPaintOptions = {
    readonly composer: PageComposer;
    readonly fragment: TextBoxFragment;
    readonly block: TextBoxBlock;
    readonly measure: TextBoxMeasure;
    readonly context: BuildContext;
};
export declare const paintTextBoxFragment: ({ composer, fragment, block, measure, context, }: TextBoxPaintOptions) => void;
