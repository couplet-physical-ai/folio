type RebindDrawingImageRelationshipOptions = {
    xml: string;
    previousId: string;
    nextId: string;
};
/** Only a single embedded image can travel without importing other package resources. */
export declare const rebindDrawingImageRelationship: ({ xml, previousId, nextId, }: RebindDrawingImageRelationshipOptions) => string | null;
export {};
