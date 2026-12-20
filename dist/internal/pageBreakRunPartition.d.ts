type PositionedRun = {
    pmStart?: number;
    pmEnd?: number;
};
type PositionedPageBreak = {
    pmStart: number;
    pmEnd: number;
};
export type PageBreakRunPartition<TRun, TPageBreak> = {
    before: TRun[];
    pageBreak: TPageBreak;
};
export type PageBreakRunPartitionResult<TRun, TPageBreak> = {
    type: "partitioned";
    partitions: PageBreakRunPartition<TRun, TPageBreak>[];
    remaining: TRun[];
} | {
    type: "overlap";
    pageBreak: TPageBreak;
    run: TRun;
};
/** Partition ordered runs with one monotonic cursor; each run is consumed once and peeked once. */
export declare const partitionRunsAtPageBreaks: <TRun extends PositionedRun, TPageBreak extends PositionedPageBreak>(runs: readonly TRun[], pageBreaks: readonly TPageBreak[]) => PageBreakRunPartitionResult<TRun, TPageBreak>;
export {};
