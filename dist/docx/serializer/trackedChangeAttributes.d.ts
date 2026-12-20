import type { PropertyChangeInfo, TrackedChangeInfo } from "../../types/document.js";
type SerializableTrackedChangeInfo = TrackedChangeInfo | PropertyChangeInfo;
export declare const serializedTrackedChangeAuthor: (author: unknown) => string;
/** Normalized, unescaped attributes in schema order for an XML element or string serializer. */
export declare const trackedChangeAttributeEntries: (info: SerializableTrackedChangeInfo) => readonly (readonly [string, string])[];
export declare const trackedChangeAttributeRecord: (info: SerializableTrackedChangeInfo) => Record<string, string>;
export declare const serializeTrackedChangeAttributes: (info: SerializableTrackedChangeInfo) => string;
export {};
