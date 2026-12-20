import type { HeaderFooterType } from "../types/document.js";
import { type XmlElement } from "./xmlParser.js";
export type LetterheadSectionRef = {
    readonly family: "header" | "footer";
    readonly type: HeaderFooterType;
    readonly rId: string;
};
export type ApplyLetterheadSectionOptions = {
    readonly targetDocXml: string;
    readonly targetBody: XmlElement;
    readonly targetSectPr: XmlElement | undefined;
    readonly lhDocXml: string;
    readonly lhSectPr: XmlElement;
    readonly refs: readonly LetterheadSectionRef[];
};
export declare const captureLetterheadFragment: (element: XmlElement, target: XmlElement) => string;
export declare const letterheadRelationshipNamespace: (target: XmlElement) => "http://purl.oclc.org/ooxml/officeDocument/relationships" | "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
export declare const applyLetterheadSection: ({ targetDocXml, targetBody, targetSectPr, lhDocXml, lhSectPr, refs, }: ApplyLetterheadSectionOptions) => string | undefined;
