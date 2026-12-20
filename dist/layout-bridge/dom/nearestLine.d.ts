type LineBox = {
    getBoundingClientRect(): Pick<DOMRect, "top" | "bottom">;
};
export declare function nearestLine<T extends LineBox>(lines: readonly T[], y: number): T | null;
export {};
