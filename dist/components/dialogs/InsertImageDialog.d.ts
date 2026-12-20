import { type JSX } from "react";
export type InsertImageDialogData = {
    file: File;
    alt?: string;
    width?: number;
    height?: number;
};
export type InsertImageDialogProps = {
    isOpen: boolean;
    onClose: () => void;
    onInsert: (data: InsertImageDialogData) => void;
    accept?: string;
};
export declare function InsertImageDialog(props: InsertImageDialogProps): JSX.Element | null;
