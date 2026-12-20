import type { Image, MediaFile, RelationshipMap } from "../types/document.js";
import type { XmlElement } from "./xmlParser.js";
/**
 * Describe a chart: the marks of a supported cached chart, or an empty frame of
 * the same size. AlternateContent fallbacks are resolved by the run parser.
 */
export declare const parseChartPreview: (drawing: XmlElement, rels?: RelationshipMap, media?: Map<string, MediaFile>) => Image | null;
