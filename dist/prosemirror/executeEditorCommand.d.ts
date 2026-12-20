import type { Command } from "prosemirror-state";
import type { EditorView } from "prosemirror-view";
/** The view's controller owns canonical command interpretation. */
export declare const registerEditorCommandOwner: (view: EditorView, execute: (command: Command) => boolean | undefined) => () => void;
export declare const hasEditorCommandOwner: (view: EditorView) => boolean;
/** Keep commands on their selected view; a handled refusal must not fall through. */
export declare const executeEditorCommand: (view: EditorView, command: Command) => boolean;
/** Legacy command chains stop at the first owner decision, including refusal. */
export declare const executeFirstEditorCommand: (view: EditorView, commands: readonly Command[]) => boolean;
