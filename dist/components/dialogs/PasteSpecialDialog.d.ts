import { type JSX } from "react";
export type PasteSpecialMode = "keepFormatting" | "mergeFormatting" | "plainText";
export type PasteSpecialDialogProps = {
    isOpen: boolean;
    onClose: () => void;
    onPaste: (mode: PasteSpecialMode) => void;
    defaultMode?: PasteSpecialMode;
};
export declare function PasteSpecialDialog(props: PasteSpecialDialogProps): JSX.Element | null;
