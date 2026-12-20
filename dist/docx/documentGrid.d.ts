type DocumentGrid = {
    type?: "default" | "lines" | "linesAndChars" | "snapToChars";
    linePitch?: number;
};
export declare function resolveDocumentGridLinePitch(grid: DocumentGrid | undefined): number | undefined;
export {};
