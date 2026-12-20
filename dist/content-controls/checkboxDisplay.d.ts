import type { RunContent } from "../types/document.js";
type CheckboxDisplayContent = Extract<RunContent, {
    type: "symbol";
} | {
    type: "text";
}>;
/**
 * Resolve the authored checkbox state into the run payload Word expects.
 *
 * @param checkboxXml the preserved `w14:checkbox` element, from
 *   `SdtProperties.preserved`. A control that carries none — one built in
 *   code, or one whose author wrote no glyphs — gets Word's own defaults.
 */
export declare const checkboxDisplayContent: (checkboxXml: string | undefined, checked: boolean) => CheckboxDisplayContent;
export {};
