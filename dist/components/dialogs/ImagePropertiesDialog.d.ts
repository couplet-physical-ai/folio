/**
 * Image Properties Dialog
 *
 * Modal for editing image properties:
 * - Alt text for accessibility
 * - Border/outline style, color, and width
 */
import { type JSX } from "react";
export type ImagePropertiesData = {
    alt?: string;
    borderWidth?: number;
    borderColor?: string;
    borderStyle?: string;
};
export type ImagePropertiesDialogProps = {
    isOpen: boolean;
    onClose: () => void;
    onApply: (data: ImagePropertiesData) => void;
    currentData?: ImagePropertiesData;
};
export declare function ImagePropertiesDialog(props: ImagePropertiesDialogProps): JSX.Element | null;
