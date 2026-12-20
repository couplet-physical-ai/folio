import type { Document } from "../types/document.js";
import { type XmlElement } from "./xmlParser.js";
export declare const POINT_ANCHOR_ATTRIBUTE = "pointAnchor";
export declare const hasPointHistory: (element: XmlElement) => boolean;
export declare const coveredRoots: (document: Document) => Set<number>;
