/**
 * Image Position Dialog
 *
 * Modal for editing image positioning settings:
 * - Horizontal: alignment or offset, relative to page/column/margin/paragraph
 * - Vertical: alignment or offset, relative to page/margin/paragraph/line
 * - Distance from text (top/bottom/left/right)
 */
import { type JSX } from "react";
export type ImagePositionData = {
    horizontal?: {
        relativeTo?: string;
        posOffset?: number;
        align?: string;
    };
    vertical?: {
        relativeTo?: string;
        posOffset?: number;
        align?: string;
    };
    distTop?: number;
    distBottom?: number;
    distLeft?: number;
    distRight?: number;
};
export type ImagePositionDialogProps = {
    isOpen: boolean;
    onClose: () => void;
    onApply: (data: ImagePositionData) => void;
    currentData?: ImagePositionData;
};
export declare function ImagePositionDialog(props: ImagePositionDialogProps): JSX.Element | null;
