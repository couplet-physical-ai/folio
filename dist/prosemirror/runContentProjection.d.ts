import type { RunContent } from "../types/document.js";
export declare const RUN_CONTENT_INLINE_NODE_NAMES: readonly string[];
export declare const isRunContentInlineNodeName: (name: string) => boolean;
export declare const isRunContentProjectionNode: (sourceType: RunContent["type"], nodeName: string) => boolean;
