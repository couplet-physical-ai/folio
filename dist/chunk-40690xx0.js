import {
  __MEMO_CACHE_SENTINEL,
  useFolioUI
} from "./chunk-39rhr2fe.js";
import {
  useCloseOnDialogOpenChange,
  DIALOG_BACKDROP_CLASS,
  DIALOG_POPUP_CLASS,
  DIALOG_TITLE_CLASS,
  DIALOG_BODY_CLASS,
  DIALOG_FOOTER_CLASS,
  DIALOG_LABEL_CLASS,
  DIALOG_INPUT_CLASS,
  DIALOG_SECONDARY_BUTTON_CLASS,
  DIALOG_PRIMARY_BUTTON_CLASS
} from "./chunk-jmmkrs57.js";

// src/components/dialogs/SetNumberingValueDialog.tsx
import { useId, useState } from "react";
import { useTranslations } from "use-intl";
import { jsx, jsxs } from "react/jsx-runtime";
import { c as _c } from "react/compiler-runtime";
const MIN_VALUE = 0;
const MAX_VALUE = 32767;
const DEFAULT_VALUE = 1;
function SetNumberingValueDialog(props) {
  let $ = _c(2);
  if (!props.isOpen) {
    return null;
  }
  let t0;
  if ($[0] !== props)
    t0 = /* @__PURE__ */ jsx(SetNumberingValueDialogForm, {
      ...props
    }), $[0] = props, $[1] = t0;
  else
    t0 = $[1];
  return t0;
}
function SetNumberingValueDialogForm(t0) {
  let $ = _c(59);
  let { isOpen, onClose, onApply } = t0;
  let { Root: Dialog, Portal: DialogPortal, Backdrop: DialogBackdrop, Popup: DialogPopup, Title: DialogTitle, Close: DialogClose } = useFolioUI().Dialog;
  let handleOpenChange = useCloseOnDialogOpenChange(onClose);
  let t = useTranslations("folio");
  let id = useId();
  let [text, setText] = useState(String(DEFAULT_VALUE));
  let inputId = `${id}-numbering-value`;
  let t1;
  if ($[0] !== text)
    t1 = text.trim() === "" ? Number.NaN : Number(text), $[0] = text, $[1] = t1;
  else
    t1 = $[1];
  let parsed = t1;
  let t2;
  if ($[2] !== parsed)
    t2 = Number.isFinite(parsed), $[2] = parsed, $[3] = t2;
  else
    t2 = $[3];
  let valid = t2;
  let t3;
  if ($[4] !== onApply || $[5] !== onClose || $[6] !== parsed || $[7] !== valid)
    t3 = () => {
      if (!valid) {
        return;
      }
      onApply(Math.min(MAX_VALUE, Math.max(MIN_VALUE, Math.trunc(parsed))));
      onClose();
    }, $[4] = onApply, $[5] = onClose, $[6] = parsed, $[7] = valid, $[8] = t3;
  else
    t3 = $[8];
  let apply = t3;
  let t4;
  if ($[9] !== DialogBackdrop)
    t4 = /* @__PURE__ */ jsx(DialogBackdrop, {
      className: DIALOG_BACKDROP_CLASS
    }), $[9] = DialogBackdrop, $[10] = t4;
  else
    t4 = $[10];
  let t5;
  if ($[11] !== t)
    t5 = t("dialogs.setNumberingValue.title"), $[11] = t, $[12] = t5;
  else
    t5 = $[12];
  let t6;
  if ($[13] !== DialogTitle || $[14] !== t5)
    t6 = /* @__PURE__ */ jsx(DialogTitle, {
      className: DIALOG_TITLE_CLASS,
      children: t5
    }), $[13] = DialogTitle, $[14] = t5, $[15] = t6;
  else
    t6 = $[15];
  let t7;
  if ($[16] !== t)
    t7 = t("dialogs.setNumberingValue.valueLabel"), $[16] = t, $[17] = t7;
  else
    t7 = $[17];
  let t8;
  if ($[18] !== t7)
    t8 = /* @__PURE__ */ jsx("span", {
      className: DIALOG_LABEL_CLASS,
      children: t7
    }), $[18] = t7, $[19] = t8;
  else
    t8 = $[19];
  let t9;
  if ($[20] === __MEMO_CACHE_SENTINEL)
    t9 = (event) => setText(event.target.value), $[20] = t9;
  else
    t9 = $[20];
  let t10;
  if ($[21] !== apply)
    t10 = (event_0) => {
      if (event_0.key === "Enter") {
        event_0.preventDefault();
        apply();
      }
    }, $[21] = apply, $[22] = t10;
  else
    t10 = $[22];
  let t11;
  if ($[23] !== inputId || $[24] !== t10 || $[25] !== text)
    t11 = /* @__PURE__ */ jsx("input", {
      className: DIALOG_INPUT_CLASS,
      id: inputId,
      max: MAX_VALUE,
      min: MIN_VALUE,
      onChange: t9,
      onKeyDown: t10,
      type: "number",
      value: text
    }), $[23] = inputId, $[24] = t10, $[25] = text, $[26] = t11;
  else
    t11 = $[26];
  let t12;
  if ($[27] !== inputId || $[28] !== t11 || $[29] !== t8)
    t12 = /* @__PURE__ */ jsx("div", {
      className: DIALOG_BODY_CLASS,
      children: /* @__PURE__ */ jsxs("label", {
        className: "flex flex-col gap-1",
        htmlFor: inputId,
        children: [
          t8,
          t11
        ]
      })
    }), $[27] = inputId, $[28] = t11, $[29] = t8, $[30] = t12;
  else
    t12 = $[30];
  let t13;
  if ($[31] !== t)
    t13 = t("common.cancel"), $[31] = t, $[32] = t13;
  else
    t13 = $[32];
  let t14;
  if ($[33] !== DialogClose || $[34] !== t13)
    t14 = /* @__PURE__ */ jsx(DialogClose, {
      className: DIALOG_SECONDARY_BUTTON_CLASS,
      children: t13
    }), $[33] = DialogClose, $[34] = t13, $[35] = t14;
  else
    t14 = $[35];
  const t15 = !valid;
  let t16;
  if ($[36] !== t)
    t16 = t("common.apply"), $[36] = t, $[37] = t16;
  else
    t16 = $[37];
  let t17;
  if ($[38] !== apply || $[39] !== t15 || $[40] !== t16)
    t17 = /* @__PURE__ */ jsx("button", {
      className: DIALOG_PRIMARY_BUTTON_CLASS,
      disabled: t15,
      onClick: apply,
      type: "button",
      children: t16
    }), $[38] = apply, $[39] = t15, $[40] = t16, $[41] = t17;
  else
    t17 = $[41];
  let t18;
  if ($[42] !== t14 || $[43] !== t17)
    t18 = /* @__PURE__ */ jsxs("div", {
      className: DIALOG_FOOTER_CLASS,
      children: [
        t14,
        t17
      ]
    }), $[42] = t14, $[43] = t17, $[44] = t18;
  else
    t18 = $[44];
  let t19;
  if ($[45] !== DialogPopup || $[46] !== t12 || $[47] !== t18 || $[48] !== t6)
    t19 = /* @__PURE__ */ jsxs(DialogPopup, {
      className: DIALOG_POPUP_CLASS,
      children: [
        t6,
        t12,
        t18
      ]
    }), $[45] = DialogPopup, $[46] = t12, $[47] = t18, $[48] = t6, $[49] = t19;
  else
    t19 = $[49];
  let t20;
  if ($[50] !== DialogPortal || $[51] !== t19 || $[52] !== t4)
    t20 = /* @__PURE__ */ jsxs(DialogPortal, {
      children: [
        t4,
        t19
      ]
    }), $[50] = DialogPortal, $[51] = t19, $[52] = t4, $[53] = t20;
  else
    t20 = $[53];
  let t21;
  if ($[54] !== Dialog || $[55] !== handleOpenChange || $[56] !== isOpen || $[57] !== t20)
    t21 = /* @__PURE__ */ jsx(Dialog, {
      open: isOpen,
      onOpenChange: handleOpenChange,
      children: t20
    }), $[54] = Dialog, $[55] = handleOpenChange, $[56] = isOpen, $[57] = t20, $[58] = t21;
  else
    t21 = $[58];
  return t21;
}
export {
  SetNumberingValueDialog
};
