import type { Slice } from "prosemirror-model";
import { type Transaction } from "prosemirror-state";
import type { EditorView } from "prosemirror-view";
import type { OpStory } from "@stll/docx-core/ops";
import { type CanonicalRefusalGround } from "../types/canonicalCapabilities.js";
import type { HiddenEditorApi } from "./hiddenEditorApi.js";
type CanonicalStoryEditorOptions = {
    story: OpStory;
    getView: () => EditorView;
    getApi: () => HiddenEditorApi | null;
    onSelectionChange: () => void;
    onRefusal: ((reason: string, ground: CanonicalRefusalGround) => void) | undefined;
};
/**
 * Show the story's current projection in its open editor, with the selection
 * the session holds for the story: the one the editor last reported, moved
 * over every edit since. A peer's edit can move it without changing what the
 * story shows, so it is restored then too. An editor that never reported one
 * keeps its position, within the new content.
 */
export declare const refreshCanonicalStoryView: ({ view, story, api, }: {
    view: EditorView;
    story: OpStory;
    api: HiddenEditorApi | null | undefined;
}) => void;
/** Secondary views compile classified native input into the shared Document journal. */
export declare const createCanonicalStoryEditor: ({ story, getView, getApi, onRefusal, onSelectionChange, }: CanonicalStoryEditorOptions) => {
    dispatch: (transaction: Transaction) => void;
    props: {
        handleKeyDown: (view: EditorView, event: KeyboardEvent) => boolean;
        handleTextInput: (view: EditorView, from: number, to: number, text: string) => boolean;
        handleKeyPress: (view: EditorView, event: KeyboardEvent) => boolean;
        handlePaste: (view: EditorView, event: ClipboardEvent, slice: Slice) => boolean;
        handleDOMEvents: {
            keydown: (view: EditorView, event: KeyboardEvent) => boolean;
            keyup: (view: EditorView, event: KeyboardEvent) => boolean;
            mouseup: (view: EditorView) => boolean;
            beforeinput: (view: EditorView, event: InputEvent) => boolean;
            mousedown: (view: EditorView) => boolean;
            compositionstart: (view: EditorView) => boolean;
            compositionend: (view: EditorView, event: Event) => boolean;
            input: (view: EditorView) => boolean;
            blur: (view: EditorView) => boolean;
            paste: (view: EditorView, event: ClipboardEvent) => boolean;
            cut: (view: EditorView, event: ClipboardEvent) => boolean;
            drop: (view: EditorView, event: Event) => boolean;
        };
    };
};
export {};
