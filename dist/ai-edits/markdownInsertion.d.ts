import { Result } from "better-result";
import type { Paragraph, Run, RunContent } from "../types/document.js";
import type { FolioAIListKind } from "./types.js";
type MarkdownInline = Extract<RunContent, {
    type: "text" | "break";
}>;
type MarkdownRun = Omit<Run, "content"> & {
    content: MarkdownInline[];
};
export type MarkdownParagraph = Omit<Paragraph, "content"> & {
    content: MarkdownRun[];
};
type MarkdownInsertion = {
    type: "unsupported";
    message: string;
} | {
    type: "paragraphs";
    paragraphs: MarkdownParagraph[];
    listKind?: FolioAIListKind;
};
export declare const compileMarkdownInsertion: (text: string) => MarkdownInsertion;
export declare const markdownRunText: (run: MarkdownRun) => string;
/** Plain Markdown table rows share the ordinary insertTable execution path. */
export declare const compileMarkdownTableRows: (text: string) => Result<string[][], string>;
export {};
