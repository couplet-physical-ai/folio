/**
 * Footnote & Endnote Properties Dialog
 *
 * Edits position, numbering format, start number, and restart rules.
 */
import { type JSX } from "react";
import type { EndnoteProperties, FootnoteProperties } from "@stll/folio-core/types/document";
import type { DeepReadonly } from "@stll/folio-core/types/documentModel";
export type FootnotePropertiesDialogProps = {
    isOpen: boolean;
    onClose: () => void;
    onApply: (footnoteProps: FootnoteProperties, endnoteProps: EndnoteProperties) => void;
    footnotePr?: DeepReadonly<FootnoteProperties>;
    endnotePr?: DeepReadonly<EndnoteProperties>;
};
export declare function FootnotePropertiesDialog({ isOpen, onClose, onApply, footnotePr, endnotePr, }: FootnotePropertiesDialogProps): JSX.Element;
