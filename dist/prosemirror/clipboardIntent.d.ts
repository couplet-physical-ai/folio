import type { Slice } from "prosemirror-model";
import type { EditorView } from "prosemirror-view";
export declare const registerClipboardIntentHandler: (view: EditorView, handler: (slice: Slice, plain: boolean) => boolean) => void;
export declare const dispatchClipboardIntent: (view: EditorView, slice: Slice) => boolean | undefined;
