/**
 * `true` when the document's compatibility mode forces every table-cell
 * anchor to lay out inside its cell, ignoring an authored
 * `layoutInCell="0"`. `false` means the authored attribute (or its
 * OOXML default of "confined to the cell") should be honoured as stated.
 */
export declare const resolveAnchorLayoutInCellCompatibility: (compatibilityMode: number | undefined) => boolean;
