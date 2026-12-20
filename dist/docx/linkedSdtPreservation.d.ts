import { type TaggedErrorClass } from "better-result";
import type { PreservedInline } from "../types/document.js";
import { type XmlElement } from "./xmlParser.js";
declare const UnrepresentableLinkedSdtRevisionErrorBase: TaggedErrorClass<"UnrepresentableLinkedSdtRevisionError">;
export declare class UnrepresentableLinkedSdtRevisionError extends UnrepresentableLinkedSdtRevisionErrorBase<{
    message: string;
}> {
}
/** Capture only the unsupported hyperlink child, never its enclosing revision. */
export declare const preserveLinkedSdt: (root: XmlElement) => PreservedInline;
export {};
