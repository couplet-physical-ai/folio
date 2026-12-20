import type { NumberingDefinitions, StyleDefinitions, Theme } from "../../types/document.js";
import type { DeepReadonly } from "../../types/documentModel.js";
import type { ToProseDocOptions } from "./toProseDoc.js";
/** The package parts a header, footer or note is converted against. */
export type StoryConversionInputs = {
    styles: DeepReadonly<StyleDefinitions> | null | undefined;
    theme: DeepReadonly<Theme> | null | undefined;
    numbering: NumberingDefinitions | null | undefined;
};
/**
 * The options every view of a header, footer or note converts the story with,
 * so the canonical session's projection and the story editors read the same
 * package: its styles, its theme and its lists. A story converted without its
 * numbering keeps its cached markers but loses the indentation its levels give.
 */
export declare const storyConversionOptions: ({ styles, theme, numbering, }: StoryConversionInputs) => ToProseDocOptions;
