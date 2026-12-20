/**
 * Font Picker — uses Stella's Select component.
 * Each item rendered in its own font for preview.
 */
import { type JSX } from "react";
import type { ReadOnlyGate } from "../toolbarReadOnly.js";
export type FontOption = {
    name: string;
    fontFamily: string;
    category?: "sans-serif" | "serif" | "monospace" | "other";
};
export type FontPickerProps = {
    value?: string;
    onChange?: (fontFamily: string) => void;
    fonts?: FontOption[] | undefined;
    readOnlyGate?: ReadOnlyGate | null | undefined;
    className?: string;
    placeholder?: string;
    width?: number | string;
    showPreview?: boolean;
};
export declare function FontPicker({ value, onChange, fonts, readOnlyGate, placeholder, width, }: FontPickerProps): JSX.Element;
