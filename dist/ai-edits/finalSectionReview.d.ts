import type { SectionProperties } from "../types/document.js";
import type { FolioRevisionStamp } from "./applyTypes.js";
type StageFinalSectionPropertiesOptions = {
    target: SectionProperties;
    previous: SectionProperties;
    revision: FolioRevisionStamp;
    author: string;
};
/** The tracked final-section state both reviewer engines stage. */
export declare const stagedFinalSectionProperties: ({ target, previous, revision, author, }: StageFinalSectionPropertiesOptions) => SectionProperties | null;
export {};
