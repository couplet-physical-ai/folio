import { type JSX } from "react";
export type HyperlinkBookmarkOption = {
    name: string;
    label?: string;
};
export type HyperlinkDialogData = {
    href: string;
    displayText: string;
    tooltip?: string;
};
export type HyperlinkDialogProps = {
    isOpen: boolean;
    onClose: () => void;
    onSubmit: (data: HyperlinkDialogData) => void;
    onRemove?: () => void;
    currentData?: Partial<HyperlinkDialogData>;
    selectedText?: string;
    bookmarks?: readonly HyperlinkBookmarkOption[];
};
export declare function HyperlinkDialog(props: HyperlinkDialogProps): JSX.Element | null;
