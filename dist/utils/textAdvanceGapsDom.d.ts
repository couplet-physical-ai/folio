type TextAdvanceGap = {
    readonly offset: number;
    readonly advancePx: number;
};
export declare const applyTextAdvanceGaps: (host: HTMLElement, gaps: readonly TextAdvanceGap[]) => void;
export {};
