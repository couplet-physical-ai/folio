/**
 * Interactive content-control widget delegation.
 *
 * Painted blocks inside a typed SDT carry `data-sdt-type` (checkbox /
 * dropdown / date) and `data-sdt-tag` thanks to `applySdtDataAttrs`. This
 * plugin watches editor-region clicks: when the user clicks inside a typed
 * control it dispatches the appropriate `setContentControlValueTr` so the
 * mutation goes through the normal undo stack.
 *
 * The checkbox path is fully wired (a click toggles the modeled state and
 * the rendered glyph). Dropdown and date paths emit the dispatch hook so the
 * higher-level UI (a popover menu / date picker rendered by the editor
 * shell) can subscribe; the plugin does not own the menu/picker chrome.
 */
import { type EditorState, Plugin, type PluginKey } from "prosemirror-state";
import type { EditorView } from "prosemirror-view";
import { ContentControlBoundError, ContentControlLockedError, ContentControlTypeError } from "../../content-controls/index.js";
export type ContentControlWidgetAnchor = {
    getBoundingClientRect: () => {
        bottom: number;
        left: number;
    };
};
export type ContentControlWidgetEvent = {
    kind: "dropdownOpen";
    tag: string;
    /** PM position of the clicked SDT instance — disambiguates duplicates. */
    pmPos: number;
    sdtType: "dropdown" | "comboBox";
    anchor: ContentControlWidgetAnchor;
    listItemsJson: string | undefined;
} | {
    kind: "datePick";
    tag: string;
    pmPos: number;
    anchor: ContentControlWidgetAnchor;
    currentValue: string | undefined;
} | {
    /**
     * The plugin refused a click because the control's `w:lock` or type
     * forbade the interaction. The shell decides how to surface this —
     * toast, telemetry, or no-op. The plugin itself never logs.
     */
    kind: "refused";
    tag: string;
    pmPos: number;
    sdtType: string;
    anchor: ContentControlWidgetAnchor;
    error: ContentControlLockedError | ContentControlTypeError | ContentControlBoundError;
};
export type ContentControlWidgetCallback = (event: ContentControlWidgetEvent) => void;
type ContentControlWidgetClickEvent = {
    preventDefault: () => void;
    target: unknown;
};
type ContentControlWidgetView = EditorView;
type HandleContentControlWidgetClickOptions = {
    event: ContentControlWidgetClickEvent;
    onEvent: ContentControlWidgetCallback;
    view: ContentControlWidgetView;
};
export declare const contentControlWidgetsPluginKey: Readonly<{
    key: string;
    createKey: () => PluginKey<unknown>;
    owns: (plugin: Plugin<unknown>) => boolean;
    get: (state: EditorState) => Plugin<unknown> | undefined;
    getState: (state: EditorState) => unknown;
}>;
/**
 * CustomEvent name dispatched on the editor view DOM whenever the plugin
 * needs to surface a `ContentControlWidgetEvent` to an adapter shell. The
 * adapter subscribes via `addEventListener` and renders the matching chrome.
 *
 * Using a CustomEvent keeps the plugin framework-neutral and makes the
 * adapter's responsibility explicit: receive event → render UI →
 * call dispatchDropdownPick / dispatchDatePick.
 */
export declare const CONTENT_CONTROL_WIDGET_EVENT_NAME = "folio:content-control-widget";
/**
 * Interpret one click from either the live ProseMirror DOM or the painted page
 * tree. Both surfaces carry the same `data-sdt-*` projection, so adapters only
 * need to forward the click and render the resulting typed event.
 */
export declare const handleContentControlWidgetClick: ({ event, onEvent, view, }: HandleContentControlWidgetClickOptions) => boolean;
export declare function createContentControlWidgetsPlugin(onEvent?: ContentControlWidgetCallback): Plugin;
export declare function dispatchDropdownPick(view: EditorView, pmPos: number, value: string): boolean;
export declare function dispatchDatePick(view: EditorView, pmPos: number, date: string): boolean;
export {};
