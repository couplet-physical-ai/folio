type ResourceReferenceClassificationOptions = {
    kind: "style";
    id: string;
    sourceDefines: (id: string) => boolean;
    destinationDefines: (id: string) => boolean;
} | {
    kind: "numbering";
    id: number;
    sourceDefines: (id: number) => boolean;
    destinationDefines: (id: number) => boolean;
};
declare const REFERENCE_DISPOSITIONS: {
    readonly sourceDefined: "sourceDefined";
    readonly destinationCollision: "destinationCollision";
    readonly unknown: "unknown";
};
type ReferenceDisposition = (typeof REFERENCE_DISPOSITIONS)[keyof typeof REFERENCE_DISPOSITIONS];
/** A missing source reference may stay dangling, but cannot acquire destination meaning. */
export declare const classifyResourceReference: (reference: ResourceReferenceClassificationOptions) => ReferenceDisposition;
export {};
