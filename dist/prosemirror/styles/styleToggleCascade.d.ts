import type { TextFormatting } from "../../types/document.js";
import type { DeepReadonly } from "../../types/documentModel.js";
import { STYLE_TOGGLE_KEYS } from "../../utils/textFormattingMerge.js";
export type StyleToggleKey = (typeof STYLE_TOGGLE_KEYS)[number];
type ToggleState = {
    value: boolean;
    defaultsActive: boolean;
};
/**
 * Internal formatting value whose toggle history survives copying and separate
 * cascade passes. Its formatting shares nested values with the levels it read
 * (a style resolver's results among them), so it is read-only; TypeScript lets
 * a readonly literal match a writable parameter, so there is no writable
 * variant to fall into.
 */
type StyleTextFormattingCascade<Formatting extends DeepReadonly<TextFormatting> = DeepReadonly<TextFormatting>> = {
    formatting: Formatting | undefined;
    toggleStates: ReadonlyMap<StyleToggleKey, ToggleState>;
    type: "styleToggleCascade";
};
type StyleToggleLevel<Formatting extends DeepReadonly<TextFormatting> = DeepReadonly<TextFormatting>> = {
    formatting: Formatting | undefined;
    type: "defaults" | "style" | "direct";
} | {
    cascade: StyleTextFormattingCascade<Formatting>;
    type: "carried";
};
type StyleToggleCascadeOptions<Formatting extends DeepReadonly<TextFormatting> = DeepReadonly<TextFormatting>> = {
    /** Existing ordinary-property merge whose toggle fields this cascade replaces. */
    ordinaryFormatting: Formatting | undefined;
};
type CascadeStyleFromResolvedBaseOptions = {
    baseFormatting: DeepReadonly<TextFormatting> | undefined;
    defaultsActiveProperties: readonly StyleToggleKey[] | undefined;
    styleFormatting: DeepReadonly<TextFormatting> | undefined;
};
/** Continue a style cascade from a compact resolved paragraph snapshot. */
export declare const cascadeStyleFromResolvedBase: ({ baseFormatting, defaultsActiveProperties, styleFormatting, }: CascadeStyleFromResolvedBaseOptions) => DeepReadonly<TextFormatting> | undefined;
/**
 * Resolve run formatting across OOXML style hierarchy levels.
 *
 * Ordinary properties retain Folio's existing low-to-high, last-defined merge. Toggle
 * properties reverse inherited state when a style level states `true`; `false` leaves inherited
 * style state unchanged, while direct formatting remains an absolute value. The returned value
 * carries its toggle history explicitly, so paragraph and character style resolution may happen
 * in separate passes without an object-identity contract.
 */
export declare function cascadeStyleTextFormatting(levels: readonly StyleToggleLevel[], options?: StyleToggleCascadeOptions): StyleTextFormattingCascade;
export {};
