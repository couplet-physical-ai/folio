/**
 * List formatting buttons: bullet, numbered, indent, outdent.
 */
import type { JSX } from "react/jsx-runtime";
import { type ListState } from "@stll/folio-core/prosemirror";
import { type ReadOnlyGate } from "../toolbarReadOnly.js";
export type { ListState, ListType } from "@stll/folio-core/prosemirror";
export type ListButtonsProps = {
    listState?: ListState;
    onBulletList?: () => void;
    onNumberedList?: () => void;
    onIndent?: () => void;
    onOutdent?: () => void;
    readOnlyGate?: ReadOnlyGate | null | undefined;
    showIndentButtons?: boolean;
    compact?: boolean;
    hasIndent?: boolean;
};
export declare const createDefaultListState: () => ListState;
export declare function ListButtons({ listState, onBulletList, onNumberedList, onIndent, onOutdent, readOnlyGate, showIndentButtons, compact, hasIndent, }: ListButtonsProps): JSX.Element;
