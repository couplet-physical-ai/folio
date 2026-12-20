/**
 * Zoom Control
 *
 * A compact dropdown for choosing the editor's document zoom level. Renders the
 * injectable folio Select primitive (so a consumer's design-system Select can
 * override it), mirroring FontSizePicker. Opt-in: folio chrome renders this only
 * when both a zoom value and an onChange handler are supplied (see
 * FormattingBar).
 */
import { type JSX } from "react";
export type ZoomLevel = {
    value: number;
    label: string;
};
export type ZoomControlProps = {
    /** Current zoom (1 = 100%). */
    value?: number;
    /** Called with the chosen zoom level. */
    onChange?: (zoom: number) => void;
    /** Override the preset levels offered in the dropdown. */
    levels?: ZoomLevel[];
    disabled?: boolean;
    className?: string;
    /** Render the trigger at the smaller toolbar-chrome size. */
    compact?: boolean;
};
export declare function ZoomControl({ value, onChange, levels, disabled, className, compact, }: ZoomControlProps): JSX.Element;
