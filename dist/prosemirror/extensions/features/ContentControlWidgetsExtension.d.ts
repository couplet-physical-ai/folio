/**
 * Content-Control Widgets Extension — wires the interactive widget plugin
 * into the editor so clicking inside a typed content control invokes the
 * appropriate transaction.
 *
 * The plugin owns checkbox toggling outright; dropdown / date picker chrome
 * is delegated to the editor shell via the `onWidgetEvent` callback (the
 * shell renders the menu / picker and dispatches via `dispatchDropdownPick`
 * / `dispatchDatePick`).
 */
import type { Extension } from "../types.js";
export declare const ContentControlWidgetsExtension: (options?: Partial<Record<string, unknown>> | undefined) => Extension;
