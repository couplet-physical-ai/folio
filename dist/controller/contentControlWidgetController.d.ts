/**
 * Framework-neutral lifecycle and state owner for typed content-control pickers.
 *
 * The ProseMirror plugin owns widget interpretation and document transactions.
 * This controller binds both the plugin's DOM event and the painted body click
 * surface to a stable, discriminated snapshot that any adapter can render, then
 * routes a selection back through the same transaction helpers. Framework
 * adapters only subscribe, provide the painted root, and render chrome.
 */
import type { EditorView } from "prosemirror-view";
import { Subscribable } from "../managers/Subscribable.js";
import type { ContentControlWidgetEvent } from "../prosemirror/plugins/contentControlWidgets.js";
export type ContentControlListItem = {
    displayText: string;
    value: string;
};
export type ContentControlPickerPosition = {
    x: number;
    y: number;
};
export type ContentControlWidgetSnapshot = {
    status: "closed";
} | {
    status: "dropdown";
    items: readonly ContentControlListItem[];
    pmPos: number;
    position: ContentControlPickerPosition;
} | {
    status: "date";
    currentValue: string | null;
    pmPos: number;
    position: ContentControlPickerPosition;
};
export type ContentControlWidgetControllerOptions = {
    onRefused?: ((event: Extract<ContentControlWidgetEvent, {
        kind: "refused";
    }>) => void) | undefined;
};
/**
 * The catalog message a refused widget shows: a lock says the control is
 * locked; a type or binding refusal says the change can't be made here.
 */
export declare const contentControlRefusalMessageKey: (event: Extract<ContentControlWidgetEvent, {
    kind: "refused";
}>) => "editor.contentLocked" | "editor.changeUnavailable";
/**
 * The picker's choices: one per stored value, the first item that has it. A
 * pick is applied by value, and the value names its first item, so a later
 * item sharing that value would show one label and write another.
 */
export declare const parseContentControlListItems: (raw: string | undefined) => ContentControlListItem[];
export declare class ContentControlWidgetController extends Subscribable<ContentControlWidgetSnapshot> {
    private readonly options;
    private view;
    private viewDom;
    private eventRoot;
    private ownerWindow;
    constructor(options?: ContentControlWidgetControllerOptions);
    bind(view: EditorView | null, eventRoot?: HTMLElement | null): void;
    handleWidgetEvent(event: ContentControlWidgetEvent): void;
    pickDropdown(value: string): boolean;
    pickDate(value: string): boolean;
    close(): void;
    destroy(): void;
    private readonly onDomEvent;
    private readonly onPaintedClick;
    private readonly onKeyDown;
    private readonly onScroll;
    private readonly onPointerDown;
    private open;
    private removeDismissListeners;
    private unbindView;
}
