// src/components/dialogs/dialogChrome.ts
import { useCallback } from "react";
function useCloseOnDialogOpenChange(onClose) {
  return useCallback((open) => {
    if (!open) {
      onClose();
    }
  }, [onClose]);
}
const DIALOG_BACKDROP_CLASS = "fixed inset-0 z-[10000] bg-black/50";
const DIALOG_POPUP_CLASS = "bg-popover fixed start-1/2 top-1/2 z-[10001] w-full max-w-[520px] min-w-[360px] -translate-x-1/2 -translate-y-1/2 rounded-lg border shadow-xl";
const DIALOG_TITLE_CLASS = "border-b px-5 py-3 text-base font-semibold";
const DIALOG_BODY_CLASS = "flex flex-col gap-4 px-5 py-4";
const DIALOG_FOOTER_CLASS = "flex justify-end gap-2 border-t px-5 py-3";
const DIALOG_LABEL_CLASS = "text-muted-foreground text-[13px]";
const DIALOG_INPUT_CLASS = "border-input bg-background text-foreground rounded border px-2 py-1.5 text-[13px] outline-none";
const DIALOG_SECONDARY_BUTTON_CLASS = "border-input rounded border px-4 py-1.5 text-[13px]";
const DIALOG_PRIMARY_BUTTON_CLASS = "bg-primary text-primary-foreground rounded px-4 py-1.5 text-[13px] font-medium disabled:cursor-not-allowed disabled:opacity-50";

export { useCloseOnDialogOpenChange, DIALOG_BACKDROP_CLASS, DIALOG_POPUP_CLASS, DIALOG_TITLE_CLASS, DIALOG_BODY_CLASS, DIALOG_FOOTER_CLASS, DIALOG_LABEL_CLASS, DIALOG_INPUT_CLASS, DIALOG_SECONDARY_BUTTON_CLASS, DIALOG_PRIMARY_BUTTON_CLASS };
