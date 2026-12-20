import type { ParagraphBlock, TextBoxBlock } from "../layout-engine/types.js";
export type ParagraphFrame = {
    width?: number;
    height?: number;
    hSpace?: number;
    vSpace?: number;
    hAnchor?: "text" | "margin" | "page";
    vAnchor?: "text" | "margin" | "page";
    x?: number;
    y?: number;
    xAlign?: "left" | "center" | "right" | "inside" | "outside";
    yAlign?: "top" | "center" | "bottom" | "inside" | "outside" | "inline";
    wrap?: "around" | "auto" | "none" | "notBeside" | "through" | "tight";
};
export declare const setParagraphFrame: (block: ParagraphBlock, frame: ParagraphFrame) => void;
export declare const getParagraphFrame: (block: ParagraphBlock) => ParagraphFrame | undefined;
export declare const markParagraphFrameTextBox: (block: TextBoxBlock) => void;
export declare const isParagraphFrameTextBox: (block: TextBoxBlock) => boolean;
