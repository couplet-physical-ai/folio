/**
 * Selection Tracker Extension — wraps createSelectionTrackerPlugin
 */
import type { SelectionChangeCallback } from "../../plugins/selectionTracker.js";
import type { Extension } from "../types.js";
type SelectionTrackerOptions = {
    onSelectionChange?: SelectionChangeCallback;
};
export declare const SelectionTrackerExtension: (options?: Partial<SelectionTrackerOptions> | undefined) => Extension;
export {};
