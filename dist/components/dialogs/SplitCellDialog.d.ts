import { type JSX } from "react";
export type SplitCellDialogData = {
    rows: number;
    columns: number;
    mergeBeforeSplit: boolean;
};
export type SplitCellDialogProps = {
    isOpen: boolean;
    onClose: () => void;
    onSplit: (data: SplitCellDialogData) => void;
    defaultRows?: number;
    defaultColumns?: number;
};
export declare function SplitCellDialog(props: SplitCellDialogProps): JSX.Element | null;
