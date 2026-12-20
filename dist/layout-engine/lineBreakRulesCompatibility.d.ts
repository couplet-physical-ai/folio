import type { DocumentSettings } from "../types/document.js";
import type { ParagraphAttrs } from "./types.js";
/** The document's line-breaking rules: its custom line-edge lists and the
 *  line-breaking behaviour its compatibility mode selects. */
export declare const resolveLineBreakRules: (settings: Pick<DocumentSettings, "compatibilityMode" | "lineBreakRules"> | undefined) => ParagraphAttrs["lineBreakRules"] | undefined;
