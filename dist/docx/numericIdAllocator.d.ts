type NumericIdAllocatorOptions = {
    space: string;
    firstId: 0 | 1;
};
/** Each OOXML id space owns one instance, retaining loaded and minted ids through rollover. */
export declare const createNumericIdAllocator: ({ space, firstId, }: NumericIdAllocatorOptions) => {
    reserve: (ids: Iterable<number>) => void;
    next: () => number;
};
export {};
