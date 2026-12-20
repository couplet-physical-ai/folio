import type { PropertyChangeInfo, TrackedChangeInfo } from "../types/document.js";
import { type XmlElement } from "./xmlParser.js";
export declare const DATE_UTC_NAMESPACE_URI = "http://schemas.microsoft.com/office/word/2023/wordml/word16du";
export declare const DATE_UTC_ATTRIBUTE = "w16du:dateUtc";
/** Parse the metadata shared by every WordprocessingML tracked-change element. */
export declare const parseTrackedChangeInfo: (node: XmlElement) => TrackedChangeInfo;
/** Parse the shared metadata plus the optional property-change revision session. */
export declare const parsePropertyChangeInfo: (node: XmlElement) => PropertyChangeInfo;
