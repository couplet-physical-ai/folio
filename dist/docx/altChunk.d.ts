export declare const ALT_CHUNK_READER_DIAGNOSTIC = "[Unsupported w:altChunk content]";
export declare const ALT_CHUNK_PLAIN_TEXT_LIMIT_BYTES = 1000000;
/** The captured fragment's expanded name, not its source prefix, identifies w:altChunk. */
export declare const isAltChunkMarkup: (xml: string) => boolean;
export declare const getAltChunkRelationshipId: (xml: string) => string | undefined;
