import { type TaggedErrorClass } from "better-result";
import type { SectionProperties, SectionPropertyChange } from "../types/document.js";
import { type XmlElement } from "./xmlParser.js";
type PreviousReferences = NonNullable<SectionPropertyChange["previousReferences"]>;
declare const InvalidSectionReferenceHistoryErrorBase: TaggedErrorClass<"InvalidSectionReferenceHistoryError">;
export declare class InvalidSectionReferenceHistoryError extends InvalidSectionReferenceHistoryErrorBase<{
    message: string;
}> {
}
export declare const parseSectionReferenceHistory: (change: XmlElement) => PreviousReferences | undefined;
export declare const serializeSectionReferenceHistory: (references: PreviousReferences | undefined) => string;
export declare const sectionReferenceSelection: (properties: SectionProperties) => PreviousReferences;
export declare const sectionReferenceHistory: ({ previous, target, }: {
    previous: SectionProperties;
    target: SectionProperties;
}) => PreviousReferences | undefined;
export {};
