import { type JSX } from "react";
export type InsertSymbolDialogProps = {
    isOpen: boolean;
    onClose: () => void;
    onInsert: (symbol: string) => void;
};
export declare function InsertSymbolDialog({ isOpen, onClose, onInsert, }: InsertSymbolDialogProps): JSX.Element;
