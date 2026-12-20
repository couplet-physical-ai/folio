/**
 * Document-wide settings translated into flow conversion and pagination options.
 *
 * Both the interactive editor pipeline (`controller/layoutPipelineExecution.ts`)
 * and headless pagination (`headless-layout.ts`) read from this one helper so
 * body flow, non-body stories (headers, footers, footnotes, endnotes), and
 * pagination compatibility policies stay aligned.
 */
import type { ConvertFootnoteOptions } from "../layout-bridge/convert/footnoteLayout.js";
import type { ConvertHeaderFooterOptions } from "../layout-bridge/convert/headerFooterLayout.js";
import type { ToFlowBlocksOptions } from "../layout-bridge/convert/toFlowBlocks.js";
import type { LayoutOptions } from "../layout-engine/types.js";
import type { DocumentSettings } from "../types/document.js";
type SharedStoryFlowOptionKey = keyof ConvertHeaderFooterOptions & keyof ConvertFootnoteOptions & keyof ToFlowBlocksOptions;
type StoryFlowOptionKey = "defaultTabStopTwips" | "lineBreakRules" | "doNotUseHTMLParagraphAutoSpacing" | "justificationCompatibility" | "tableIndentCompatibility" | "tableSideBorderAlignment" | "forceAnchorLayoutInCell" | "automaticHyphenation";
type DocumentStoryFlowSettings = Pick<Pick<ConvertHeaderFooterOptions & ConvertFootnoteOptions & ToFlowBlocksOptions, SharedStoryFlowOptionKey>, StoryFlowOptionKey>;
type DocumentBodyFlowSettings = Pick<ToFlowBlocksOptions, StoryFlowOptionKey | "splitPageBreakAndParagraphMark" | "gutterAtTop">;
type DocumentPaginationLayoutSettings = Required<Pick<LayoutOptions, "columnBalancing" | "tableHeaderGroupStart" | "keepNextOverflow" | "paragraphStartBreakSpacing">>;
export type DocumentLayoutSettings = {
    readonly bodyFlowOptions: Readonly<DocumentBodyFlowSettings>;
    readonly storyFlowOptions: Readonly<DocumentStoryFlowSettings>;
    readonly layoutOptions: Readonly<DocumentPaginationLayoutSettings>;
};
type ResolveDocumentLayoutSettingsOptions = {
    /**
     * Explicit `w:defaultTabStop` value supplied outside `settings` (for example
     * by an editor adapter dependency). Falls back to `settings?.defaultTabStop`
     * when omitted or `undefined`.
     */
    readonly defaultTabStopTwips?: number | undefined;
};
/**
 * Derive shared body-flow, story-flow, and pagination compatibility options
 * from `word/settings.xml`. Absent or `false` flags remain omitted on optional
 * flow fields so downstream defaults stay intact.
 */
export declare const resolveDocumentLayoutSettings: (settings: DocumentSettings | null | undefined, options?: ResolveDocumentLayoutSettingsOptions) => DocumentLayoutSettings;
export {};
