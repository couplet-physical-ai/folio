type OwnedRowBottomBorderOffsetsOptions = {
    origin: number;
    rowHeights: readonly number[];
    /** Whether the row ending at this index owns a visible shared bottom edge. */
    snapAfterRow: readonly boolean[];
};
/**
 * Offset bottom-owned shared edges onto CSS pixel boundaries. Source row
 * geometry remains unchanged, so content floors and the final band edge stay
 * exact; only the independently painted border moves.
 */
export declare const ownedRowBottomBorderOffsets: ({ origin, rowHeights, snapAfterRow, }: OwnedRowBottomBorderOffsetsOptions) => number[];
export {};
