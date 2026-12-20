import type { DisplayListPagePainterFactory } from "./layoutPipelineExecution.js";
type DisplayListPainterLoaderOptions = {
    onReady: () => void;
    onError: (error: Error) => void;
};
/** Notify an editor once per in-flight load, regardless of how many layouts requested it. */
export declare const createDisplayListPainterLoader: ({ onReady, onError, }: DisplayListPainterLoaderOptions) => () => DisplayListPagePainterFactory | undefined;
export {};
