import { type JSX } from "react";
import { type Watermark } from "@stll/folio-core/watermark";
export type WatermarkDialogProps = {
    isOpen: boolean;
    onClose: () => void;
    onApply: (watermark: Watermark | undefined) => void;
    currentWatermark?: Watermark;
};
export declare function WatermarkDialog(props: WatermarkDialogProps): JSX.Element | null;
