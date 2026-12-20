import { Plugin } from "prosemirror-state";
/** Retain the copy and paste transforms a view can use independently of an editor plugin. */
export declare const clipboardTransformPlugin: ({ transformPastedHTML, transformPasted, transformCopied, clipboardTextSerializer, }: Plugin["props"]) => Plugin<any>[];
