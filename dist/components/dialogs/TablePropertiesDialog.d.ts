/**
 * Table Properties Dialog — width type, width value, alignment.
 */
import { type JSX } from "react";
import { type TablePropertiesCommand } from "@stll/folio-core/utils/tableOperations";
export type TableProperties = TablePropertiesCommand;
export type TablePropertiesDialogProps = {
    isOpen: boolean;
    onClose: () => void;
    onApply: (props: TableProperties) => void;
    currentProps?: TableProperties;
};
export declare function TablePropertiesDialog(props: TablePropertiesDialogProps): JSX.Element | null;
