/**
 * Page Setup Dialog
 *
 * Modal for editing page layout properties:
 * - Page size (Letter, A4, Legal, etc.)
 * - Orientation (portrait/landscape)
 * - Margins (top, bottom, left, right) in inches
 */
import { type JSX } from "react";
import type { SectionProperties } from "@stll/folio-core/types/document";
import type { DeepReadonly } from "@stll/folio-core/types/documentModel";
export type PageSetupDialogProps = {
    isOpen: boolean;
    onClose: () => void;
    onApply: (props: Partial<SectionProperties>) => void;
    currentProps?: DeepReadonly<SectionProperties>;
};
export declare function PageSetupDialog(props: PageSetupDialogProps): JSX.Element | null;
