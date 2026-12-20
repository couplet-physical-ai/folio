import { type JSX } from "react";
export type InsertTableDialogData = {
    rows: number;
    columns: number;
    autofit: boolean;
    styleId?: string;
};
export type InsertTableStyleOption = {
    id: string;
    name: string;
};
export type InsertTableDialogProps = {
    isOpen: boolean;
    onClose: () => void;
    onInsert: (data: InsertTableDialogData) => void;
    defaultRows?: number;
    defaultColumns?: number;
    styleOptions?: readonly InsertTableStyleOption[];
};
export declare function InsertTableDialog(props: InsertTableDialogProps): JSX.Element | null;
