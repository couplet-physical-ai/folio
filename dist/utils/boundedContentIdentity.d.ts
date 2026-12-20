type ContentIdentityLimits = {
    maxBytes: number;
    maxEntries: number;
};
export declare class BoundedContentIdentityCache {
    #private;
    constructor(limits: ContentIdentityLimits);
    intern(content: string): string;
}
export declare const boundedContentIdentity: (content: string) => string;
export {};
