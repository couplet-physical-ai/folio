/**
 * Field extensions — atomic inline fields (PAGE, NUMPAGES, REF, etc.).
 *
 * Ordinary fields are true ProseMirror leaves, so `textContent`, `textBetween`,
 * and the default plain-text clipboard serializer can use `leafText`.
 * Fields that preserve run metadata or inline structure use a distinct atomic
 * node with inline children; their visible text comes from those children.
 */
import type { NodeExtension } from "../types.js";
type FieldOptions = {
    getInternalClipboardToken?: () => string;
};
export declare const FieldExtension: (options?: Partial<FieldOptions> | undefined) => NodeExtension;
export declare const StructuredFieldExtension: (options?: Partial<FieldOptions> | undefined) => NodeExtension;
export {};
