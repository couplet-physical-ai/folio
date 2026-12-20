import {
  __MEMO_CACHE_SENTINEL,
  useFolioUI
} from "./chunk-39rhr2fe.js";
import {
  FindReplaceDialog2
} from "./chunk-zs8f6r5d.js";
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
import {
  FootnotePropertiesDialog2
} from "./chunk-v3zqrdjp.js";
import {
  ImagePositionDialog2
} from "./chunk-dqgnfd0w.js";
import {
  ImagePropertiesDialog2
} from "./chunk-793d42t8.js";
import {
  InsertSymbolDialog2
} from "./chunk-hdn7vs5f.js";
import {
  PageSetupDialog2
} from "./chunk-pz6tshvm.js";
import {
  TablePropertiesDialog2
} from "./chunk-3bw0x9h4.js";
// src/components/dialogs/HyperlinkDialog.tsx
import { useId, useState } from "react";
import { useTranslations } from "use-intl";
import { jsx, jsxs } from "react/jsx-runtime";
import { c as _c } from "react/compiler-runtime";
function _temp(option) {
  return /* @__PURE__ */ jsx("option", {
    value: option.name,
    children: option.label ?? option.name
  }, option.name);
}
function HyperlinkDialog(props) {
  let $ = _c(6);
  if (!props.isOpen) {
    return null;
  }
  let t0;
  if ($[0] !== props.currentData || $[1] !== props.selectedText)
    t0 = JSON.stringify([
      props.currentData,
      props.selectedText
    ]), $[0] = props.currentData, $[1] = props.selectedText, $[2] = t0;
  else
    t0 = $[2];
  let t1;
  if ($[3] !== props || $[4] !== t0)
    t1 = /* @__PURE__ */ jsx(HyperlinkDialogForm, {
      ...props
    }, t0), $[3] = props, $[4] = t0, $[5] = t1;
  else
    t1 = $[5];
  return t1;
}
function HyperlinkDialogForm(t0) {
  let $ = _c(118);
  let { isOpen, onClose, onSubmit, onRemove, currentData, selectedText, bookmarks: t1 } = t0;
  let t2;
  if ($[0] !== t1)
    t2 = t1 === undefined ? [] : t1, $[0] = t1, $[1] = t2;
  else
    t2 = $[1];
  let bookmarks = t2;
  let { Root: Dialog, Portal: DialogPortal, Backdrop: DialogBackdrop, Popup: DialogPopup, Title: DialogTitle, Close: DialogClose } = useFolioUI().Dialog;
  let handleOpenChange = useCloseOnDialogOpenChange(onClose);
  let t = useTranslations("folio");
  let id = useId();
  let [targetType, setTargetType] = useState(currentData?.href?.startsWith("#") ? "bookmark" : "url");
  let [url, setUrl] = useState(currentData?.href?.startsWith("#") ? "" : currentData?.href ?? "");
  let t3;
  if ($[2] !== currentData)
    t3 = currentData?.href?.startsWith("#") ? currentData.href.slice(1) : "", $[2] = currentData, $[3] = t3;
  else
    t3 = $[3];
  let [bookmark, setBookmark] = useState(t3);
  let [displayText, setDisplayText] = useState(currentData?.displayText ?? selectedText ?? "");
  let [tooltip, setTooltip] = useState(currentData?.tooltip ?? "");
  let [touched, setTouched] = useState(false);
  let t4;
  if ($[4] !== targetType || $[5] !== url)
    t4 = targetType === "url" ? getUrlError(url) : "", $[4] = targetType, $[5] = url, $[6] = t4;
  else
    t4 = $[6];
  let urlError = t4;
  let t5;
  if ($[7] !== bookmark || $[8] !== targetType || $[9] !== url || $[10] !== urlError)
    t5 = targetType === "bookmark" ? bookmark.trim().length > 0 : url.trim().length > 0 && urlError.length === 0, $[7] = bookmark, $[8] = targetType, $[9] = url, $[10] = urlError, $[11] = t5;
  else
    t5 = $[11];
  let canSubmit = t5;
  let isEditing = Boolean(currentData?.href);
  const t6 = `${id}-hyperlink-target-type`;
  const t7 = `${id}-hyperlink-url`;
  const t8 = `${id}-hyperlink-bookmark`;
  const t9 = `${id}-hyperlink-display-text`;
  const t10 = `${id}-hyperlink-tooltip`;
  let t11;
  if ($[12] !== t10 || $[13] !== t6 || $[14] !== t7 || $[15] !== t8 || $[16] !== t9)
    t11 = {
      targetType: t6,
      url: t7,
      bookmark: t8,
      displayText: t9,
      tooltip: t10
    }, $[12] = t10, $[13] = t6, $[14] = t7, $[15] = t8, $[16] = t9, $[17] = t11;
  else
    t11 = $[17];
  let fieldIds = t11;
  let t12;
  if ($[18] !== bookmark || $[19] !== canSubmit || $[20] !== displayText || $[21] !== onClose || $[22] !== onSubmit || $[23] !== targetType || $[24] !== tooltip || $[25] !== url)
    t12 = () => {
      setTouched(true);
      if (!canSubmit) {
        return;
      }
      let href = targetType === "bookmark" ? `#${bookmark.trim()}` : normalizeUrl(url);
      onSubmit({
        href,
        displayText: displayText.trim() || href,
        ...tooltip.trim() ? {
          tooltip: tooltip.trim()
        } : {}
      });
      onClose();
    }, $[18] = bookmark, $[19] = canSubmit, $[20] = displayText, $[21] = onClose, $[22] = onSubmit, $[23] = targetType, $[24] = tooltip, $[25] = url, $[26] = t12;
  else
    t12 = $[26];
  let handleSubmit = t12;
  let t13;
  if ($[27] !== onClose || $[28] !== onRemove)
    t13 = () => {
      onRemove?.();
      onClose();
    }, $[27] = onClose, $[28] = onRemove, $[29] = t13;
  else
    t13 = $[29];
  let handleRemove = t13;
  let t14;
  if ($[30] !== DialogBackdrop)
    t14 = /* @__PURE__ */ jsx(DialogBackdrop, {
      className: DIALOG_BACKDROP_CLASS
    }), $[30] = DialogBackdrop, $[31] = t14;
  else
    t14 = $[31];
  const t15 = isEditing ? "Edit Hyperlink" : "Insert Hyperlink";
  let t16;
  if ($[32] !== DialogTitle || $[33] !== t15)
    t16 = /* @__PURE__ */ jsx(DialogTitle, {
      className: DIALOG_TITLE_CLASS,
      children: t15
    }), $[32] = DialogTitle, $[33] = t15, $[34] = t16;
  else
    t16 = $[34];
  let t17;
  if ($[35] !== bookmarks.length || $[36] !== fieldIds.targetType || $[37] !== t || $[38] !== targetType)
    t17 = (bookmarks.length > 0 || targetType === "bookmark") && /* @__PURE__ */ jsxs("label", {
      className: "flex flex-col gap-1",
      htmlFor: fieldIds.targetType,
      children: [
        /* @__PURE__ */ jsx("span", {
          className: DIALOG_LABEL_CLASS,
          children: t("dialogs.hyperlink.linkTo")
        }),
        /* @__PURE__ */ jsxs("select", {
          className: DIALOG_INPUT_CLASS,
          id: fieldIds.targetType,
          onChange: (e) => setTargetType(toTargetType(e.target.value)),
          value: targetType,
          children: [
            /* @__PURE__ */ jsx("option", {
              value: "url",
              children: t("dialogs.hyperlink.tabWebAddress")
            }),
            /* @__PURE__ */ jsx("option", {
              value: "bookmark",
              children: t("dialogs.hyperlink.tabBookmark")
            })
          ]
        })
      ]
    }), $[35] = bookmarks.length, $[36] = fieldIds.targetType, $[37] = t, $[38] = targetType, $[39] = t17;
  else
    t17 = $[39];
  let t18;
  if ($[40] !== fieldIds.url || $[41] !== t || $[42] !== targetType || $[43] !== touched || $[44] !== url || $[45] !== urlError)
    t18 = targetType === "url" && /* @__PURE__ */ jsxs("label", {
      className: "flex flex-col gap-1",
      htmlFor: fieldIds.url,
      children: [
        /* @__PURE__ */ jsx("span", {
          className: DIALOG_LABEL_CLASS,
          children: t("dialogs.hyperlink.addressLabel")
        }),
        /* @__PURE__ */ jsx("input", {
          "aria-invalid": touched && urlError.length > 0,
          className: DIALOG_INPUT_CLASS,
          id: fieldIds.url,
          onBlur: () => setTouched(true),
          onChange: (e_0) => setUrl(e_0.target.value),
          placeholder: "https://example.com",
          value: url
        }),
        touched && urlError.length > 0 && /* @__PURE__ */ jsx("span", {
          className: "text-destructive text-xs",
          children: urlError
        })
      ]
    }), $[40] = fieldIds.url, $[41] = t, $[42] = targetType, $[43] = touched, $[44] = url, $[45] = urlError, $[46] = t18;
  else
    t18 = $[46];
  let t19;
  if ($[47] !== bookmark || $[48] !== bookmarks || $[49] !== fieldIds.bookmark || $[50] !== t || $[51] !== targetType)
    t19 = targetType === "bookmark" && /* @__PURE__ */ jsxs("label", {
      className: "flex flex-col gap-1",
      htmlFor: fieldIds.bookmark,
      children: [
        /* @__PURE__ */ jsx("span", {
          className: DIALOG_LABEL_CLASS,
          children: t("dialogs.hyperlink.bookmarkLabel")
        }),
        /* @__PURE__ */ jsxs("select", {
          className: DIALOG_INPUT_CLASS,
          id: fieldIds.bookmark,
          onChange: (e_1) => setBookmark(e_1.target.value),
          value: bookmark,
          children: [
            /* @__PURE__ */ jsx("option", {
              value: "",
              children: t("dialogs.hyperlink.bookmarkPlaceholder")
            }),
            bookmarks.map(_temp)
          ]
        })
      ]
    }), $[47] = bookmark, $[48] = bookmarks, $[49] = fieldIds.bookmark, $[50] = t, $[51] = targetType, $[52] = t19;
  else
    t19 = $[52];
  const t20 = fieldIds.displayText;
  let t21;
  if ($[53] !== t)
    t21 = t("dialogs.hyperlink.displayTextPlaceholder"), $[53] = t, $[54] = t21;
  else
    t21 = $[54];
  let t22;
  if ($[55] !== t21)
    t22 = /* @__PURE__ */ jsx("span", {
      className: DIALOG_LABEL_CLASS,
      children: t21
    }), $[55] = t21, $[56] = t22;
  else
    t22 = $[56];
  let t23;
  if ($[57] === __MEMO_CACHE_SENTINEL)
    t23 = (e_2) => setDisplayText(e_2.target.value), $[57] = t23;
  else
    t23 = $[57];
  let t24;
  if ($[58] !== displayText || $[59] !== fieldIds.displayText)
    t24 = /* @__PURE__ */ jsx("input", {
      className: DIALOG_INPUT_CLASS,
      id: fieldIds.displayText,
      onChange: t23,
      value: displayText
    }), $[58] = displayText, $[59] = fieldIds.displayText, $[60] = t24;
  else
    t24 = $[60];
  let t25;
  if ($[61] !== fieldIds.displayText || $[62] !== t22 || $[63] !== t24)
    t25 = /* @__PURE__ */ jsxs("label", {
      className: "flex flex-col gap-1",
      htmlFor: t20,
      children: [
        t22,
        t24
      ]
    }), $[61] = fieldIds.displayText, $[62] = t22, $[63] = t24, $[64] = t25;
  else
    t25 = $[64];
  const t26 = fieldIds.tooltip;
  let t27;
  if ($[65] !== t)
    t27 = t("dialogs.hyperlink.screenTipLabel"), $[65] = t, $[66] = t27;
  else
    t27 = $[66];
  let t28;
  if ($[67] !== t27)
    t28 = /* @__PURE__ */ jsx("span", {
      className: DIALOG_LABEL_CLASS,
      children: t27
    }), $[67] = t27, $[68] = t28;
  else
    t28 = $[68];
  let t29;
  if ($[69] === __MEMO_CACHE_SENTINEL)
    t29 = (e_3) => setTooltip(e_3.target.value), $[69] = t29;
  else
    t29 = $[69];
  let t30;
  if ($[70] !== fieldIds.tooltip || $[71] !== tooltip)
    t30 = /* @__PURE__ */ jsx("input", {
      className: DIALOG_INPUT_CLASS,
      id: fieldIds.tooltip,
      onChange: t29,
      value: tooltip
    }), $[70] = fieldIds.tooltip, $[71] = tooltip, $[72] = t30;
  else
    t30 = $[72];
  let t31;
  if ($[73] !== fieldIds.tooltip || $[74] !== t28 || $[75] !== t30)
    t31 = /* @__PURE__ */ jsxs("label", {
      className: "flex flex-col gap-1",
      htmlFor: t26,
      children: [
        t28,
        t30
      ]
    }), $[73] = fieldIds.tooltip, $[74] = t28, $[75] = t30, $[76] = t31;
  else
    t31 = $[76];
  let t32;
  if ($[77] !== t17 || $[78] !== t18 || $[79] !== t19 || $[80] !== t25 || $[81] !== t31)
    t32 = /* @__PURE__ */ jsxs("div", {
      className: DIALOG_BODY_CLASS,
      children: [
        t17,
        t18,
        t19,
        t25,
        t31
      ]
    }), $[77] = t17, $[78] = t18, $[79] = t19, $[80] = t25, $[81] = t31, $[82] = t32;
  else
    t32 = $[82];
  let t33;
  if ($[83] !== handleRemove || $[84] !== isEditing || $[85] !== onRemove || $[86] !== t)
    t33 = isEditing && onRemove && /* @__PURE__ */ jsx("button", {
      className: "text-destructive me-auto rounded px-4 py-1.5 text-[13px]",
      onClick: handleRemove,
      type: "button",
      children: t("common.remove")
    }), $[83] = handleRemove, $[84] = isEditing, $[85] = onRemove, $[86] = t, $[87] = t33;
  else
    t33 = $[87];
  let t34;
  if ($[88] !== t)
    t34 = t("common.cancel"), $[88] = t, $[89] = t34;
  else
    t34 = $[89];
  let t35;
  if ($[90] !== DialogClose || $[91] !== t34)
    t35 = /* @__PURE__ */ jsx(DialogClose, {
      className: DIALOG_SECONDARY_BUTTON_CLASS,
      children: t34
    }), $[90] = DialogClose, $[91] = t34, $[92] = t35;
  else
    t35 = $[92];
  const t36 = !canSubmit;
  let t37;
  if ($[93] !== isEditing || $[94] !== t)
    t37 = isEditing ? t("common.update") : t("common.insert"), $[93] = isEditing, $[94] = t, $[95] = t37;
  else
    t37 = $[95];
  let t38;
  if ($[96] !== handleSubmit || $[97] !== t36 || $[98] !== t37)
    t38 = /* @__PURE__ */ jsx("button", {
      className: DIALOG_PRIMARY_BUTTON_CLASS,
      disabled: t36,
      onClick: handleSubmit,
      type: "button",
      children: t37
    }), $[96] = handleSubmit, $[97] = t36, $[98] = t37, $[99] = t38;
  else
    t38 = $[99];
  let t39;
  if ($[100] !== t33 || $[101] !== t35 || $[102] !== t38)
    t39 = /* @__PURE__ */ jsxs("div", {
      className: DIALOG_FOOTER_CLASS,
      children: [
        t33,
        t35,
        t38
      ]
    }), $[100] = t33, $[101] = t35, $[102] = t38, $[103] = t39;
  else
    t39 = $[103];
  let t40;
  if ($[104] !== DialogPopup || $[105] !== t16 || $[106] !== t32 || $[107] !== t39)
    t40 = /* @__PURE__ */ jsxs(DialogPopup, {
      className: DIALOG_POPUP_CLASS,
      children: [
        t16,
        t32,
        t39
      ]
    }), $[104] = DialogPopup, $[105] = t16, $[106] = t32, $[107] = t39, $[108] = t40;
  else
    t40 = $[108];
  let t41;
  if ($[109] !== DialogPortal || $[110] !== t14 || $[111] !== t40)
    t41 = /* @__PURE__ */ jsxs(DialogPortal, {
      children: [
        t14,
        t40
      ]
    }), $[109] = DialogPortal, $[110] = t14, $[111] = t40, $[112] = t41;
  else
    t41 = $[112];
  let t42;
  if ($[113] !== Dialog || $[114] !== handleOpenChange || $[115] !== isOpen || $[116] !== t41)
    t42 = /* @__PURE__ */ jsx(Dialog, {
      open: isOpen,
      onOpenChange: handleOpenChange,
      children: t41
    }), $[113] = Dialog, $[114] = handleOpenChange, $[115] = isOpen, $[116] = t41, $[117] = t42;
  else
    t42 = $[117];
  return t42;
}
function toTargetType(value) {
  return value === "bookmark" ? "bookmark" : "url";
}
function getUrlError(value) {
  const trimmed = value.trim();
  if (!trimmed) {
    return "Enter an address.";
  }
  if (/^(mailto:|tel:)/iu.test(trimmed)) {
    return trimmed.replace(/^(mailto:|tel:)/iu, "").length > 0 ? "" : "Enter an address.";
  }
  if (/^ftp:\/\//iu.test(trimmed)) {
    return trimmed.length > "ftp://".length ? "" : "Enter an address.";
  }
  try {
    const parsed = new URL(/^https?:\/\//iu.test(trimmed) ? trimmed : `https://${trimmed}`);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? "" : "Use a web address.";
  } catch {
    return "Enter a valid address.";
  }
}
function normalizeUrl(value) {
  const trimmed = value.trim();
  if (/^(https?:\/\/|mailto:|tel:|ftp:\/\/)/iu.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}
// src/components/dialogs/InsertImageDialog.tsx
import { useId as useId2, useState as useState2 } from "react";
import { useTranslations as useTranslations2 } from "use-intl";
import { jsx as jsx2, jsxs as jsxs2 } from "react/jsx-runtime";
import { c as _c2 } from "react/compiler-runtime";
function InsertImageDialog(props) {
  let $ = _c2(2);
  if (!props.isOpen) {
    return null;
  }
  let t0;
  if ($[0] !== props)
    t0 = /* @__PURE__ */ jsx2(InsertImageDialogForm, {
      ...props
    }), $[0] = props, $[1] = t0;
  else
    t0 = $[1];
  return t0;
}
function InsertImageDialogForm(t0) {
  let $ = _c2(103);
  let { isOpen, onClose, onInsert, accept: t1 } = t0;
  let accept = t1 === undefined ? "image/png,image/jpeg,image/gif,image/webp" : t1;
  let { Root: Dialog, Portal: DialogPortal, Backdrop: DialogBackdrop, Popup: DialogPopup, Title: DialogTitle, Close: DialogClose } = useFolioUI().Dialog;
  let handleOpenChange = useCloseOnDialogOpenChange(onClose);
  let t = useTranslations2("folio");
  let id = useId2();
  let [file, setFile] = useState2(null);
  let [alt, setAlt] = useState2("");
  let [width, setWidth] = useState2("");
  let [height, setHeight] = useState2("");
  const t2 = `${id}-insert-image-file`;
  const t3 = `${id}-insert-image-alt`;
  const t4 = `${id}-insert-image-width`;
  const t5 = `${id}-insert-image-height`;
  let t6;
  if ($[0] !== t2 || $[1] !== t3 || $[2] !== t4 || $[3] !== t5)
    t6 = {
      file: t2,
      alt: t3,
      width: t4,
      height: t5
    }, $[0] = t2, $[1] = t3, $[2] = t4, $[3] = t5, $[4] = t6;
  else
    t6 = $[4];
  let fieldIds = t6;
  let t7;
  if ($[5] !== alt || $[6] !== file || $[7] !== height || $[8] !== onClose || $[9] !== onInsert || $[10] !== width)
    t7 = () => {
      if (!file) {
        return;
      }
      let parsedWidth = toPositiveNumber(width);
      let parsedHeight = toPositiveNumber(height);
      onInsert({
        file,
        ...alt.trim() ? {
          alt: alt.trim()
        } : {},
        ...parsedWidth ? {
          width: parsedWidth
        } : {},
        ...parsedHeight ? {
          height: parsedHeight
        } : {}
      });
      onClose();
    }, $[5] = alt, $[6] = file, $[7] = height, $[8] = onClose, $[9] = onInsert, $[10] = width, $[11] = t7;
  else
    t7 = $[11];
  let handleInsert = t7;
  let t8;
  if ($[12] !== DialogBackdrop)
    t8 = /* @__PURE__ */ jsx2(DialogBackdrop, {
      className: DIALOG_BACKDROP_CLASS
    }), $[12] = DialogBackdrop, $[13] = t8;
  else
    t8 = $[13];
  let t9;
  if ($[14] !== t)
    t9 = t("dialogs.insertImage.title"), $[14] = t, $[15] = t9;
  else
    t9 = $[15];
  let t10;
  if ($[16] !== DialogTitle || $[17] !== t9)
    t10 = /* @__PURE__ */ jsx2(DialogTitle, {
      className: DIALOG_TITLE_CLASS,
      children: t9
    }), $[16] = DialogTitle, $[17] = t9, $[18] = t10;
  else
    t10 = $[18];
  const t11 = fieldIds.file;
  let t12;
  if ($[19] !== t)
    t12 = t("dialogs.insertImage.imageFile"), $[19] = t, $[20] = t12;
  else
    t12 = $[20];
  let t13;
  if ($[21] !== t12)
    t13 = /* @__PURE__ */ jsx2("span", {
      className: DIALOG_LABEL_CLASS,
      children: t12
    }), $[21] = t12, $[22] = t13;
  else
    t13 = $[22];
  let t14;
  if ($[23] === __MEMO_CACHE_SENTINEL)
    t14 = (e) => setFile(e.target.files?.[0] ?? null), $[23] = t14;
  else
    t14 = $[23];
  let t15;
  if ($[24] !== accept || $[25] !== fieldIds.file)
    t15 = /* @__PURE__ */ jsx2("input", {
      accept,
      className: DIALOG_INPUT_CLASS,
      id: fieldIds.file,
      onChange: t14,
      type: "file"
    }), $[24] = accept, $[25] = fieldIds.file, $[26] = t15;
  else
    t15 = $[26];
  let t16;
  if ($[27] !== fieldIds.file || $[28] !== t13 || $[29] !== t15)
    t16 = /* @__PURE__ */ jsxs2("label", {
      className: "flex flex-col gap-1",
      htmlFor: t11,
      children: [
        t13,
        t15
      ]
    }), $[27] = fieldIds.file, $[28] = t13, $[29] = t15, $[30] = t16;
  else
    t16 = $[30];
  const t17 = fieldIds.alt;
  let t18;
  if ($[31] !== t)
    t18 = t("dialogs.insertImage.altText"), $[31] = t, $[32] = t18;
  else
    t18 = $[32];
  let t19;
  if ($[33] !== t18)
    t19 = /* @__PURE__ */ jsx2("span", {
      className: DIALOG_LABEL_CLASS,
      children: t18
    }), $[33] = t18, $[34] = t19;
  else
    t19 = $[34];
  let t20;
  if ($[35] === __MEMO_CACHE_SENTINEL)
    t20 = (e_0) => setAlt(e_0.target.value), $[35] = t20;
  else
    t20 = $[35];
  const t21 = file?.name ?? "";
  let t22;
  if ($[36] !== alt || $[37] !== fieldIds.alt || $[38] !== t21)
    t22 = /* @__PURE__ */ jsx2("input", {
      className: DIALOG_INPUT_CLASS,
      id: fieldIds.alt,
      onChange: t20,
      placeholder: t21,
      value: alt
    }), $[36] = alt, $[37] = fieldIds.alt, $[38] = t21, $[39] = t22;
  else
    t22 = $[39];
  let t23;
  if ($[40] !== fieldIds.alt || $[41] !== t19 || $[42] !== t22)
    t23 = /* @__PURE__ */ jsxs2("label", {
      className: "flex flex-col gap-1",
      htmlFor: t17,
      children: [
        t19,
        t22
      ]
    }), $[40] = fieldIds.alt, $[41] = t19, $[42] = t22, $[43] = t23;
  else
    t23 = $[43];
  const t24 = fieldIds.width;
  let t25;
  if ($[44] !== t)
    t25 = t("dialogs.imageProperties.widthLabel"), $[44] = t, $[45] = t25;
  else
    t25 = $[45];
  let t26;
  if ($[46] !== t25)
    t26 = /* @__PURE__ */ jsx2("span", {
      className: DIALOG_LABEL_CLASS,
      children: t25
    }), $[46] = t25, $[47] = t26;
  else
    t26 = $[47];
  let t27;
  if ($[48] === __MEMO_CACHE_SENTINEL)
    t27 = (e_1) => setWidth(e_1.target.value), $[48] = t27;
  else
    t27 = $[48];
  let t28;
  if ($[49] !== fieldIds.width || $[50] !== width)
    t28 = /* @__PURE__ */ jsx2("input", {
      className: DIALOG_INPUT_CLASS,
      id: fieldIds.width,
      min: 1,
      onChange: t27,
      placeholder: "Auto",
      type: "number",
      value: width
    }), $[49] = fieldIds.width, $[50] = width, $[51] = t28;
  else
    t28 = $[51];
  let t29;
  if ($[52] !== fieldIds.width || $[53] !== t26 || $[54] !== t28)
    t29 = /* @__PURE__ */ jsxs2("label", {
      className: "flex flex-col gap-1",
      htmlFor: t24,
      children: [
        t26,
        t28
      ]
    }), $[52] = fieldIds.width, $[53] = t26, $[54] = t28, $[55] = t29;
  else
    t29 = $[55];
  const t30 = fieldIds.height;
  let t31;
  if ($[56] !== t)
    t31 = t("dialogs.imageProperties.heightLabel"), $[56] = t, $[57] = t31;
  else
    t31 = $[57];
  let t32;
  if ($[58] !== t31)
    t32 = /* @__PURE__ */ jsx2("span", {
      className: DIALOG_LABEL_CLASS,
      children: t31
    }), $[58] = t31, $[59] = t32;
  else
    t32 = $[59];
  let t33;
  if ($[60] === __MEMO_CACHE_SENTINEL)
    t33 = (e_2) => setHeight(e_2.target.value), $[60] = t33;
  else
    t33 = $[60];
  let t34;
  if ($[61] !== fieldIds.height || $[62] !== height)
    t34 = /* @__PURE__ */ jsx2("input", {
      className: DIALOG_INPUT_CLASS,
      id: fieldIds.height,
      min: 1,
      onChange: t33,
      placeholder: "Auto",
      type: "number",
      value: height
    }), $[61] = fieldIds.height, $[62] = height, $[63] = t34;
  else
    t34 = $[63];
  let t35;
  if ($[64] !== fieldIds.height || $[65] !== t32 || $[66] !== t34)
    t35 = /* @__PURE__ */ jsxs2("label", {
      className: "flex flex-col gap-1",
      htmlFor: t30,
      children: [
        t32,
        t34
      ]
    }), $[64] = fieldIds.height, $[65] = t32, $[66] = t34, $[67] = t35;
  else
    t35 = $[67];
  let t36;
  if ($[68] !== t29 || $[69] !== t35)
    t36 = /* @__PURE__ */ jsxs2("div", {
      className: "grid grid-cols-2 gap-3",
      children: [
        t29,
        t35
      ]
    }), $[68] = t29, $[69] = t35, $[70] = t36;
  else
    t36 = $[70];
  let t37;
  if ($[71] !== t16 || $[72] !== t23 || $[73] !== t36)
    t37 = /* @__PURE__ */ jsxs2("div", {
      className: DIALOG_BODY_CLASS,
      children: [
        t16,
        t23,
        t36
      ]
    }), $[71] = t16, $[72] = t23, $[73] = t36, $[74] = t37;
  else
    t37 = $[74];
  let t38;
  if ($[75] !== t)
    t38 = t("common.cancel"), $[75] = t, $[76] = t38;
  else
    t38 = $[76];
  let t39;
  if ($[77] !== DialogClose || $[78] !== t38)
    t39 = /* @__PURE__ */ jsx2(DialogClose, {
      className: DIALOG_SECONDARY_BUTTON_CLASS,
      children: t38
    }), $[77] = DialogClose, $[78] = t38, $[79] = t39;
  else
    t39 = $[79];
  const t40 = !file;
  let t41;
  if ($[80] !== t)
    t41 = t("common.insert"), $[80] = t, $[81] = t41;
  else
    t41 = $[81];
  let t42;
  if ($[82] !== handleInsert || $[83] !== t40 || $[84] !== t41)
    t42 = /* @__PURE__ */ jsx2("button", {
      className: DIALOG_PRIMARY_BUTTON_CLASS,
      disabled: t40,
      onClick: handleInsert,
      type: "button",
      children: t41
    }), $[82] = handleInsert, $[83] = t40, $[84] = t41, $[85] = t42;
  else
    t42 = $[85];
  let t43;
  if ($[86] !== t39 || $[87] !== t42)
    t43 = /* @__PURE__ */ jsxs2("div", {
      className: DIALOG_FOOTER_CLASS,
      children: [
        t39,
        t42
      ]
    }), $[86] = t39, $[87] = t42, $[88] = t43;
  else
    t43 = $[88];
  let t44;
  if ($[89] !== DialogPopup || $[90] !== t10 || $[91] !== t37 || $[92] !== t43)
    t44 = /* @__PURE__ */ jsxs2(DialogPopup, {
      className: DIALOG_POPUP_CLASS,
      children: [
        t10,
        t37,
        t43
      ]
    }), $[89] = DialogPopup, $[90] = t10, $[91] = t37, $[92] = t43, $[93] = t44;
  else
    t44 = $[93];
  let t45;
  if ($[94] !== DialogPortal || $[95] !== t44 || $[96] !== t8)
    t45 = /* @__PURE__ */ jsxs2(DialogPortal, {
      children: [
        t8,
        t44
      ]
    }), $[94] = DialogPortal, $[95] = t44, $[96] = t8, $[97] = t45;
  else
    t45 = $[97];
  let t46;
  if ($[98] !== Dialog || $[99] !== handleOpenChange || $[100] !== isOpen || $[101] !== t45)
    t46 = /* @__PURE__ */ jsx2(Dialog, {
      open: isOpen,
      onOpenChange: handleOpenChange,
      children: t45
    }), $[98] = Dialog, $[99] = handleOpenChange, $[100] = isOpen, $[101] = t45, $[102] = t46;
  else
    t46 = $[102];
  return t46;
}
function toPositiveNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}
// src/components/dialogs/InsertTableDialog.tsx
import { useId as useId3, useState as useState3 } from "react";
import { useTranslations as useTranslations3 } from "use-intl";
import { jsx as jsx3, jsxs as jsxs3 } from "react/jsx-runtime";
import { c as _c3 } from "react/compiler-runtime";
function _temp2(style) {
  return /* @__PURE__ */ jsx3("option", {
    value: style.id,
    children: style.name
  }, style.id);
}
const GRID_ROWS = 8;
const GRID_COLUMNS = 10;
const MIN_ROWS = 1;
const MAX_ROWS = 100;
const MIN_COLUMNS = 1;
const MAX_COLUMNS = 20;
const DEFAULT_STYLE_OPTIONS = [
  { id: "TableGrid", name: "Table Grid" },
  { id: "TableNormal", name: "Normal Table" },
  { id: "TableGridLight", name: "Grid Table Light" }
];
function InsertTableDialog(props) {
  let $ = _c3(6);
  if (!props.isOpen) {
    return null;
  }
  let t0;
  if ($[0] !== props.defaultColumns || $[1] !== props.defaultRows)
    t0 = JSON.stringify([
      props.defaultRows,
      props.defaultColumns
    ]), $[0] = props.defaultColumns, $[1] = props.defaultRows, $[2] = t0;
  else
    t0 = $[2];
  let t1;
  if ($[3] !== props || $[4] !== t0)
    t1 = /* @__PURE__ */ jsx3(InsertTableDialogForm, {
      ...props
    }, t0), $[3] = props, $[4] = t0, $[5] = t1;
  else
    t1 = $[5];
  return t1;
}
function InsertTableDialogForm(t0) {
  let $ = _c3(112);
  let { isOpen, onClose, onInsert, defaultRows: t1, defaultColumns: t2, styleOptions: t3 } = t0;
  let defaultRows = t1 === undefined ? 3 : t1;
  let defaultColumns = t2 === undefined ? 3 : t2;
  let styleOptions = t3 === undefined ? DEFAULT_STYLE_OPTIONS : t3;
  let { Root: Dialog, Portal: DialogPortal, Backdrop: DialogBackdrop, Popup: DialogPopup, Title: DialogTitle, Close: DialogClose } = useFolioUI().Dialog;
  let handleOpenChange = useCloseOnDialogOpenChange(onClose);
  let t = useTranslations3("folio");
  let id = useId3();
  let [rows, setRows] = useState3(defaultRows);
  let [columns, setColumns] = useState3(defaultColumns);
  let [hoverRows, setHoverRows] = useState3(0);
  let [hoverColumns, setHoverColumns] = useState3(0);
  let [autofit, setAutofit] = useState3(false);
  let [styleId, setStyleId] = useState3("");
  let t4;
  if ($[0] !== rows)
    t4 = clampInteger(rows, MIN_ROWS, MAX_ROWS), $[0] = rows, $[1] = t4;
  else
    t4 = $[1];
  let normalizedRows = t4;
  let t5;
  if ($[2] !== columns)
    t5 = clampInteger(columns, MIN_COLUMNS, MAX_COLUMNS), $[2] = columns, $[3] = t5;
  else
    t5 = $[3];
  let normalizedColumns = t5;
  let t6;
  if ($[4] !== columns || $[5] !== rows)
    t6 = Number.isFinite(rows) && Number.isFinite(columns), $[4] = columns, $[5] = rows, $[6] = t6;
  else
    t6 = $[6];
  let canInsert = t6;
  const t7 = `${id}-insert-table-rows`;
  const t8 = `${id}-insert-table-columns`;
  const t9 = `${id}-insert-table-autofit`;
  const t10 = `${id}-insert-table-style`;
  let t11;
  if ($[7] !== t10 || $[8] !== t7 || $[9] !== t8 || $[10] !== t9)
    t11 = {
      rows: t7,
      columns: t8,
      autofit: t9,
      style: t10
    }, $[7] = t10, $[8] = t7, $[9] = t8, $[10] = t9, $[11] = t11;
  else
    t11 = $[11];
  let fieldIds = t11;
  let t12;
  if ($[12] !== autofit || $[13] !== canInsert || $[14] !== normalizedColumns || $[15] !== normalizedRows || $[16] !== onClose || $[17] !== onInsert || $[18] !== styleId)
    t12 = () => {
      if (!canInsert) {
        return;
      }
      onInsert({
        rows: normalizedRows,
        columns: normalizedColumns,
        autofit,
        ...styleId ? {
          styleId
        } : {}
      });
      onClose();
    }, $[12] = autofit, $[13] = canInsert, $[14] = normalizedColumns, $[15] = normalizedRows, $[16] = onClose, $[17] = onInsert, $[18] = styleId, $[19] = t12;
  else
    t12 = $[19];
  let handleInsert = t12;
  let t13;
  if ($[20] !== DialogBackdrop)
    t13 = /* @__PURE__ */ jsx3(DialogBackdrop, {
      className: DIALOG_BACKDROP_CLASS
    }), $[20] = DialogBackdrop, $[21] = t13;
  else
    t13 = $[21];
  let t14;
  if ($[22] !== t)
    t14 = t("dialogs.insertTable.title"), $[22] = t, $[23] = t14;
  else
    t14 = $[23];
  let t15;
  if ($[24] !== DialogTitle || $[25] !== t14)
    t15 = /* @__PURE__ */ jsx3(DialogTitle, {
      className: DIALOG_TITLE_CLASS,
      children: t14
    }), $[24] = DialogTitle, $[25] = t14, $[26] = t15;
  else
    t15 = $[26];
  let t16, t17;
  if ($[27] === __MEMO_CACHE_SENTINEL)
    t16 = () => {
      setHoverRows(0);
      setHoverColumns(0);
    }, t17 = Array.from({
      length: GRID_ROWS
    }), $[27] = t16, $[28] = t17;
  else
    t16 = $[27], t17 = $[28];
  let t18;
  if ($[29] !== hoverColumns || $[30] !== hoverRows)
    t18 = /* @__PURE__ */ jsx3("div", {
      className: "grid w-max grid-cols-10 gap-1",
      onMouseLeave: t16,
      children: t17.map((_, rowIndex) => Array.from({
        length: GRID_COLUMNS
      }).map((__, columnIndex) => {
        let row = rowIndex + 1;
        let column = columnIndex + 1;
        let active = row <= hoverRows && column <= hoverColumns;
        return /* @__PURE__ */ jsx3("button", {
          "aria-label": `${row} by ${column} table`,
          className: `h-5 w-5 rounded-sm border ${active ? "border-primary bg-primary/20" : "border-input bg-background"}`,
          onClick: () => {
            setRows(row);
            setColumns(column);
          },
          onMouseEnter: () => {
            setHoverRows(row);
            setHoverColumns(column);
          },
          type: "button"
        }, `${row}-${column}`);
      }))
    }), $[29] = hoverColumns, $[30] = hoverRows, $[31] = t18;
  else
    t18 = $[31];
  const t19 = hoverRows > 0 ? `${hoverColumns} columns x ${hoverRows} rows` : `${normalizedColumns} columns x ${normalizedRows} rows`;
  let t20;
  if ($[32] !== t19)
    t20 = /* @__PURE__ */ jsx3("div", {
      className: "text-muted-foreground text-xs",
      children: t19
    }), $[32] = t19, $[33] = t20;
  else
    t20 = $[33];
  const t21 = fieldIds.rows;
  let t22;
  if ($[34] !== t)
    t22 = t("dialogs.insertTable.rowsLabel"), $[34] = t, $[35] = t22;
  else
    t22 = $[35];
  let t23;
  if ($[36] !== t22)
    t23 = /* @__PURE__ */ jsx3("span", {
      className: DIALOG_LABEL_CLASS,
      children: t22
    }), $[36] = t22, $[37] = t23;
  else
    t23 = $[37];
  let t24;
  if ($[38] === __MEMO_CACHE_SENTINEL)
    t24 = (e) => setRows(Number(e.target.value) || MIN_ROWS), $[38] = t24;
  else
    t24 = $[38];
  let t25;
  if ($[39] !== fieldIds.rows || $[40] !== rows)
    t25 = /* @__PURE__ */ jsx3("input", {
      className: DIALOG_INPUT_CLASS,
      id: fieldIds.rows,
      max: MAX_ROWS,
      min: MIN_ROWS,
      onChange: t24,
      type: "number",
      value: rows
    }), $[39] = fieldIds.rows, $[40] = rows, $[41] = t25;
  else
    t25 = $[41];
  let t26;
  if ($[42] !== fieldIds.rows || $[43] !== t23 || $[44] !== t25)
    t26 = /* @__PURE__ */ jsxs3("label", {
      className: "flex flex-col gap-1",
      htmlFor: t21,
      children: [
        t23,
        t25
      ]
    }), $[42] = fieldIds.rows, $[43] = t23, $[44] = t25, $[45] = t26;
  else
    t26 = $[45];
  const t27 = fieldIds.columns;
  let t28;
  if ($[46] !== t)
    t28 = t("dialogs.insertTable.columnsLabel"), $[46] = t, $[47] = t28;
  else
    t28 = $[47];
  let t29;
  if ($[48] !== t28)
    t29 = /* @__PURE__ */ jsx3("span", {
      className: DIALOG_LABEL_CLASS,
      children: t28
    }), $[48] = t28, $[49] = t29;
  else
    t29 = $[49];
  let t30;
  if ($[50] === __MEMO_CACHE_SENTINEL)
    t30 = (e_0) => setColumns(Number(e_0.target.value) || MIN_COLUMNS), $[50] = t30;
  else
    t30 = $[50];
  let t31;
  if ($[51] !== columns || $[52] !== fieldIds.columns)
    t31 = /* @__PURE__ */ jsx3("input", {
      className: DIALOG_INPUT_CLASS,
      id: fieldIds.columns,
      max: MAX_COLUMNS,
      min: MIN_COLUMNS,
      onChange: t30,
      type: "number",
      value: columns
    }), $[51] = columns, $[52] = fieldIds.columns, $[53] = t31;
  else
    t31 = $[53];
  let t32;
  if ($[54] !== fieldIds.columns || $[55] !== t29 || $[56] !== t31)
    t32 = /* @__PURE__ */ jsxs3("label", {
      className: "flex flex-col gap-1",
      htmlFor: t27,
      children: [
        t29,
        t31
      ]
    }), $[54] = fieldIds.columns, $[55] = t29, $[56] = t31, $[57] = t32;
  else
    t32 = $[57];
  let t33;
  if ($[58] !== t26 || $[59] !== t32)
    t33 = /* @__PURE__ */ jsxs3("div", {
      className: "grid grid-cols-2 gap-3",
      children: [
        t26,
        t32
      ]
    }), $[58] = t26, $[59] = t32, $[60] = t33;
  else
    t33 = $[60];
  const t34 = fieldIds.autofit;
  let t35;
  if ($[61] === __MEMO_CACHE_SENTINEL)
    t35 = (e_1) => setAutofit(e_1.target.checked), $[61] = t35;
  else
    t35 = $[61];
  let t36;
  if ($[62] !== autofit || $[63] !== fieldIds.autofit)
    t36 = /* @__PURE__ */ jsx3("input", {
      checked: autofit,
      id: fieldIds.autofit,
      onChange: t35,
      type: "checkbox"
    }), $[62] = autofit, $[63] = fieldIds.autofit, $[64] = t36;
  else
    t36 = $[64];
  let t37;
  if ($[65] !== t)
    t37 = t("dialogs.insertTable.autofit"), $[65] = t, $[66] = t37;
  else
    t37 = $[66];
  let t38;
  if ($[67] !== t37)
    t38 = /* @__PURE__ */ jsx3("span", {
      className: DIALOG_LABEL_CLASS,
      children: t37
    }), $[67] = t37, $[68] = t38;
  else
    t38 = $[68];
  let t39;
  if ($[69] !== fieldIds.autofit || $[70] !== t36 || $[71] !== t38)
    t39 = /* @__PURE__ */ jsxs3("label", {
      className: "flex items-center gap-2",
      htmlFor: t34,
      children: [
        t36,
        t38
      ]
    }), $[69] = fieldIds.autofit, $[70] = t36, $[71] = t38, $[72] = t39;
  else
    t39 = $[72];
  let t40;
  if ($[73] !== fieldIds.style || $[74] !== styleId || $[75] !== styleOptions || $[76] !== t)
    t40 = styleOptions.length > 0 && /* @__PURE__ */ jsxs3("label", {
      className: "flex flex-col gap-1",
      htmlFor: fieldIds.style,
      children: [
        /* @__PURE__ */ jsx3("span", {
          className: DIALOG_LABEL_CLASS,
          children: t("dialogs.insertTable.style")
        }),
        /* @__PURE__ */ jsxs3("select", {
          className: DIALOG_INPUT_CLASS,
          id: fieldIds.style,
          onChange: (e_2) => setStyleId(e_2.target.value),
          value: styleId,
          children: [
            /* @__PURE__ */ jsx3("option", {
              value: "",
              children: t("dialogs.insertTable.plainTable")
            }),
            styleOptions.map(_temp2)
          ]
        })
      ]
    }), $[73] = fieldIds.style, $[74] = styleId, $[75] = styleOptions, $[76] = t, $[77] = t40;
  else
    t40 = $[77];
  let t41;
  if ($[78] !== t18 || $[79] !== t20 || $[80] !== t33 || $[81] !== t39 || $[82] !== t40)
    t41 = /* @__PURE__ */ jsxs3("div", {
      className: DIALOG_BODY_CLASS,
      children: [
        t18,
        t20,
        t33,
        t39,
        t40
      ]
    }), $[78] = t18, $[79] = t20, $[80] = t33, $[81] = t39, $[82] = t40, $[83] = t41;
  else
    t41 = $[83];
  let t42;
  if ($[84] !== t)
    t42 = t("common.cancel"), $[84] = t, $[85] = t42;
  else
    t42 = $[85];
  let t43;
  if ($[86] !== DialogClose || $[87] !== t42)
    t43 = /* @__PURE__ */ jsx3(DialogClose, {
      className: DIALOG_SECONDARY_BUTTON_CLASS,
      children: t42
    }), $[86] = DialogClose, $[87] = t42, $[88] = t43;
  else
    t43 = $[88];
  const t44 = !canInsert;
  let t45;
  if ($[89] !== t)
    t45 = t("common.insert"), $[89] = t, $[90] = t45;
  else
    t45 = $[90];
  let t46;
  if ($[91] !== handleInsert || $[92] !== t44 || $[93] !== t45)
    t46 = /* @__PURE__ */ jsx3("button", {
      className: DIALOG_PRIMARY_BUTTON_CLASS,
      disabled: t44,
      onClick: handleInsert,
      type: "button",
      children: t45
    }), $[91] = handleInsert, $[92] = t44, $[93] = t45, $[94] = t46;
  else
    t46 = $[94];
  let t47;
  if ($[95] !== t43 || $[96] !== t46)
    t47 = /* @__PURE__ */ jsxs3("div", {
      className: DIALOG_FOOTER_CLASS,
      children: [
        t43,
        t46
      ]
    }), $[95] = t43, $[96] = t46, $[97] = t47;
  else
    t47 = $[97];
  let t48;
  if ($[98] !== DialogPopup || $[99] !== t15 || $[100] !== t41 || $[101] !== t47)
    t48 = /* @__PURE__ */ jsxs3(DialogPopup, {
      className: DIALOG_POPUP_CLASS,
      children: [
        t15,
        t41,
        t47
      ]
    }), $[98] = DialogPopup, $[99] = t15, $[100] = t41, $[101] = t47, $[102] = t48;
  else
    t48 = $[102];
  let t49;
  if ($[103] !== DialogPortal || $[104] !== t13 || $[105] !== t48)
    t49 = /* @__PURE__ */ jsxs3(DialogPortal, {
      children: [
        t13,
        t48
      ]
    }), $[103] = DialogPortal, $[104] = t13, $[105] = t48, $[106] = t49;
  else
    t49 = $[106];
  let t50;
  if ($[107] !== Dialog || $[108] !== handleOpenChange || $[109] !== isOpen || $[110] !== t49)
    t50 = /* @__PURE__ */ jsx3(Dialog, {
      open: isOpen,
      onOpenChange: handleOpenChange,
      children: t49
    }), $[107] = Dialog, $[108] = handleOpenChange, $[109] = isOpen, $[110] = t49, $[111] = t50;
  else
    t50 = $[111];
  return t50;
}
function clampInteger(value, min, max) {
  return Math.min(max, Math.max(min, Math.trunc(value)));
}
// src/components/dialogs/PasteSpecialDialog.tsx
import { useId as useId4, useState as useState4 } from "react";
import { useTranslations as useTranslations4 } from "use-intl";
import { jsx as jsx4, jsxs as jsxs4 } from "react/jsx-runtime";
import { c as _c4 } from "react/compiler-runtime";
const PASTE_MODES = [
  {
    value: "keepFormatting",
    label: "Keep source formatting",
    description: "Preserve styles, links, and inline formatting from the clipboard."
  },
  {
    value: "mergeFormatting",
    label: "Merge formatting",
    description: "Keep useful inline formatting while matching the destination paragraph."
  },
  {
    value: "plainText",
    label: "Unformatted text",
    description: "Paste text only and use the destination formatting."
  }
];
function PasteSpecialDialog(props) {
  let $ = _c4(5);
  if (!props.isOpen) {
    return null;
  }
  let t0;
  if ($[0] !== props.defaultMode)
    t0 = JSON.stringify(props.defaultMode), $[0] = props.defaultMode, $[1] = t0;
  else
    t0 = $[1];
  let t1;
  if ($[2] !== props || $[3] !== t0)
    t1 = /* @__PURE__ */ jsx4(PasteSpecialDialogForm, {
      ...props
    }, t0), $[2] = props, $[3] = t0, $[4] = t1;
  else
    t1 = $[4];
  return t1;
}
function PasteSpecialDialogForm(t0) {
  let $ = _c4(48);
  let { isOpen, onClose, onPaste, defaultMode: t1 } = t0;
  let defaultMode = t1 === undefined ? "plainText" : t1;
  let { Root: Dialog, Portal: DialogPortal, Backdrop: DialogBackdrop, Popup: DialogPopup, Title: DialogTitle, Close: DialogClose } = useFolioUI().Dialog;
  let handleOpenChange = useCloseOnDialogOpenChange(onClose);
  let t = useTranslations4("folio");
  let id = useId4();
  let [mode, setMode] = useState4(defaultMode);
  let t2;
  if ($[0] !== mode || $[1] !== onClose || $[2] !== onPaste)
    t2 = () => {
      onPaste(mode);
      onClose();
    }, $[0] = mode, $[1] = onClose, $[2] = onPaste, $[3] = t2;
  else
    t2 = $[3];
  let handlePaste = t2;
  let t3;
  if ($[4] !== DialogBackdrop)
    t3 = /* @__PURE__ */ jsx4(DialogBackdrop, {
      className: DIALOG_BACKDROP_CLASS
    }), $[4] = DialogBackdrop, $[5] = t3;
  else
    t3 = $[5];
  let t4;
  if ($[6] !== t)
    t4 = t("dialogs.pasteSpecial.title"), $[6] = t, $[7] = t4;
  else
    t4 = $[7];
  let t5;
  if ($[8] !== DialogTitle || $[9] !== t4)
    t5 = /* @__PURE__ */ jsx4(DialogTitle, {
      className: DIALOG_TITLE_CLASS,
      children: t4
    }), $[8] = DialogTitle, $[9] = t4, $[10] = t5;
  else
    t5 = $[10];
  let t6;
  if ($[11] !== t)
    t6 = t("dialogs.pasteSpecial.pasteMode"), $[11] = t, $[12] = t6;
  else
    t6 = $[12];
  let t7;
  if ($[13] !== t6)
    t7 = /* @__PURE__ */ jsx4("legend", {
      className: DIALOG_LABEL_CLASS,
      children: t6
    }), $[13] = t6, $[14] = t7;
  else
    t7 = $[14];
  let t8;
  if ($[15] !== id || $[16] !== mode)
    t8 = PASTE_MODES.map((option) => {
      let optionId = `${id}-paste-special-${option.value}`;
      return /* @__PURE__ */ jsxs4("label", {
        className: "flex items-start gap-3",
        htmlFor: optionId,
        children: [
          /* @__PURE__ */ jsx4("input", {
            checked: mode === option.value,
            id: optionId,
            onChange: () => setMode(option.value),
            type: "radio"
          }),
          /* @__PURE__ */ jsxs4("span", {
            className: "flex flex-col gap-1",
            children: [
              /* @__PURE__ */ jsx4("span", {
                className: "text-foreground text-[13px] font-medium",
                children: option.label
              }),
              /* @__PURE__ */ jsx4("span", {
                className: "text-muted-foreground text-xs",
                children: option.description
              })
            ]
          })
        ]
      }, option.value);
    }), $[15] = id, $[16] = mode, $[17] = t8;
  else
    t8 = $[17];
  let t9;
  if ($[18] !== t7 || $[19] !== t8)
    t9 = /* @__PURE__ */ jsx4("div", {
      className: DIALOG_BODY_CLASS,
      children: /* @__PURE__ */ jsxs4("fieldset", {
        className: "flex flex-col gap-3",
        children: [
          t7,
          t8
        ]
      })
    }), $[18] = t7, $[19] = t8, $[20] = t9;
  else
    t9 = $[20];
  let t10;
  if ($[21] !== t)
    t10 = t("common.cancel"), $[21] = t, $[22] = t10;
  else
    t10 = $[22];
  let t11;
  if ($[23] !== DialogClose || $[24] !== t10)
    t11 = /* @__PURE__ */ jsx4(DialogClose, {
      className: DIALOG_SECONDARY_BUTTON_CLASS,
      children: t10
    }), $[23] = DialogClose, $[24] = t10, $[25] = t11;
  else
    t11 = $[25];
  let t12;
  if ($[26] !== t)
    t12 = t("paste"), $[26] = t, $[27] = t12;
  else
    t12 = $[27];
  let t13;
  if ($[28] !== handlePaste || $[29] !== t12)
    t13 = /* @__PURE__ */ jsx4("button", {
      className: DIALOG_PRIMARY_BUTTON_CLASS,
      onClick: handlePaste,
      type: "button",
      children: t12
    }), $[28] = handlePaste, $[29] = t12, $[30] = t13;
  else
    t13 = $[30];
  let t14;
  if ($[31] !== t11 || $[32] !== t13)
    t14 = /* @__PURE__ */ jsxs4("div", {
      className: DIALOG_FOOTER_CLASS,
      children: [
        t11,
        t13
      ]
    }), $[31] = t11, $[32] = t13, $[33] = t14;
  else
    t14 = $[33];
  let t15;
  if ($[34] !== DialogPopup || $[35] !== t14 || $[36] !== t5 || $[37] !== t9)
    t15 = /* @__PURE__ */ jsxs4(DialogPopup, {
      className: DIALOG_POPUP_CLASS,
      children: [
        t5,
        t9,
        t14
      ]
    }), $[34] = DialogPopup, $[35] = t14, $[36] = t5, $[37] = t9, $[38] = t15;
  else
    t15 = $[38];
  let t16;
  if ($[39] !== DialogPortal || $[40] !== t15 || $[41] !== t3)
    t16 = /* @__PURE__ */ jsxs4(DialogPortal, {
      children: [
        t3,
        t15
      ]
    }), $[39] = DialogPortal, $[40] = t15, $[41] = t3, $[42] = t16;
  else
    t16 = $[42];
  let t17;
  if ($[43] !== Dialog || $[44] !== handleOpenChange || $[45] !== isOpen || $[46] !== t16)
    t17 = /* @__PURE__ */ jsx4(Dialog, {
      open: isOpen,
      onOpenChange: handleOpenChange,
      children: t16
    }), $[43] = Dialog, $[44] = handleOpenChange, $[45] = isOpen, $[46] = t16, $[47] = t17;
  else
    t17 = $[47];
  return t17;
}
// src/components/dialogs/SplitCellDialog.tsx
import { useId as useId5, useState as useState5 } from "react";
import { useTranslations as useTranslations5 } from "use-intl";
import { jsx as jsx5, jsxs as jsxs5 } from "react/jsx-runtime";
import { c as _c5 } from "react/compiler-runtime";
const MIN_PARTS = 1;
const MAX_PARTS = 63;
function SplitCellDialog(props) {
  let $ = _c5(6);
  if (!props.isOpen) {
    return null;
  }
  let t0;
  if ($[0] !== props.defaultColumns || $[1] !== props.defaultRows)
    t0 = JSON.stringify([
      props.defaultRows,
      props.defaultColumns
    ]), $[0] = props.defaultColumns, $[1] = props.defaultRows, $[2] = t0;
  else
    t0 = $[2];
  let t1;
  if ($[3] !== props || $[4] !== t0)
    t1 = /* @__PURE__ */ jsx5(SplitCellDialogForm, {
      ...props
    }, t0), $[3] = props, $[4] = t0, $[5] = t1;
  else
    t1 = $[5];
  return t1;
}
function SplitCellDialogForm(t0) {
  let $ = _c5(88);
  let { isOpen, onClose, onSplit, defaultRows: t1, defaultColumns: t2 } = t0;
  let defaultRows = t1 === undefined ? 1 : t1;
  let defaultColumns = t2 === undefined ? 2 : t2;
  let { Root: Dialog, Portal: DialogPortal, Backdrop: DialogBackdrop, Popup: DialogPopup, Title: DialogTitle, Close: DialogClose } = useFolioUI().Dialog;
  let handleOpenChange = useCloseOnDialogOpenChange(onClose);
  let t = useTranslations5("folio");
  let id = useId5();
  let [rows, setRows] = useState5(defaultRows);
  let [columns, setColumns] = useState5(defaultColumns);
  let [mergeBeforeSplit, setMergeBeforeSplit] = useState5(false);
  let normalizedRows = clampInteger2(rows);
  let normalizedColumns = clampInteger2(columns);
  let canSplit = normalizedRows > 1 || normalizedColumns > 1;
  const t3 = `${id}-split-cell-rows`;
  const t4 = `${id}-split-cell-columns`;
  const t5 = `${id}-split-cell-merge-before-split`;
  let t6;
  if ($[0] !== t3 || $[1] !== t4 || $[2] !== t5)
    t6 = {
      rows: t3,
      columns: t4,
      mergeBeforeSplit: t5
    }, $[0] = t3, $[1] = t4, $[2] = t5, $[3] = t6;
  else
    t6 = $[3];
  let fieldIds = t6;
  let t7;
  if ($[4] !== canSplit || $[5] !== mergeBeforeSplit || $[6] !== normalizedColumns || $[7] !== normalizedRows || $[8] !== onClose || $[9] !== onSplit)
    t7 = () => {
      if (!canSplit) {
        return;
      }
      onSplit({
        rows: normalizedRows,
        columns: normalizedColumns,
        mergeBeforeSplit
      });
      onClose();
    }, $[4] = canSplit, $[5] = mergeBeforeSplit, $[6] = normalizedColumns, $[7] = normalizedRows, $[8] = onClose, $[9] = onSplit, $[10] = t7;
  else
    t7 = $[10];
  let handleSplit = t7;
  let t8;
  if ($[11] !== DialogBackdrop)
    t8 = /* @__PURE__ */ jsx5(DialogBackdrop, {
      className: DIALOG_BACKDROP_CLASS
    }), $[11] = DialogBackdrop, $[12] = t8;
  else
    t8 = $[12];
  let t9;
  if ($[13] !== t)
    t9 = t("dialogs.splitCell.title"), $[13] = t, $[14] = t9;
  else
    t9 = $[14];
  let t10;
  if ($[15] !== DialogTitle || $[16] !== t9)
    t10 = /* @__PURE__ */ jsx5(DialogTitle, {
      className: DIALOG_TITLE_CLASS,
      children: t9
    }), $[15] = DialogTitle, $[16] = t9, $[17] = t10;
  else
    t10 = $[17];
  const t11 = fieldIds.columns;
  let t12;
  if ($[18] !== t)
    t12 = t("dialogs.insertTable.columnsLabel"), $[18] = t, $[19] = t12;
  else
    t12 = $[19];
  let t13;
  if ($[20] !== t12)
    t13 = /* @__PURE__ */ jsx5("span", {
      className: DIALOG_LABEL_CLASS,
      children: t12
    }), $[20] = t12, $[21] = t13;
  else
    t13 = $[21];
  let t14;
  if ($[22] === __MEMO_CACHE_SENTINEL)
    t14 = (e) => setColumns(Number(e.target.value) || MIN_PARTS), $[22] = t14;
  else
    t14 = $[22];
  let t15;
  if ($[23] !== columns || $[24] !== fieldIds.columns)
    t15 = /* @__PURE__ */ jsx5("input", {
      className: DIALOG_INPUT_CLASS,
      id: fieldIds.columns,
      max: MAX_PARTS,
      min: MIN_PARTS,
      onChange: t14,
      type: "number",
      value: columns
    }), $[23] = columns, $[24] = fieldIds.columns, $[25] = t15;
  else
    t15 = $[25];
  let t16;
  if ($[26] !== fieldIds.columns || $[27] !== t13 || $[28] !== t15)
    t16 = /* @__PURE__ */ jsxs5("label", {
      className: "flex flex-col gap-1",
      htmlFor: t11,
      children: [
        t13,
        t15
      ]
    }), $[26] = fieldIds.columns, $[27] = t13, $[28] = t15, $[29] = t16;
  else
    t16 = $[29];
  const t17 = fieldIds.rows;
  let t18;
  if ($[30] !== t)
    t18 = t("dialogs.insertTable.rowsLabel"), $[30] = t, $[31] = t18;
  else
    t18 = $[31];
  let t19;
  if ($[32] !== t18)
    t19 = /* @__PURE__ */ jsx5("span", {
      className: DIALOG_LABEL_CLASS,
      children: t18
    }), $[32] = t18, $[33] = t19;
  else
    t19 = $[33];
  let t20;
  if ($[34] === __MEMO_CACHE_SENTINEL)
    t20 = (e_0) => setRows(Number(e_0.target.value) || MIN_PARTS), $[34] = t20;
  else
    t20 = $[34];
  let t21;
  if ($[35] !== fieldIds.rows || $[36] !== rows)
    t21 = /* @__PURE__ */ jsx5("input", {
      className: DIALOG_INPUT_CLASS,
      id: fieldIds.rows,
      max: MAX_PARTS,
      min: MIN_PARTS,
      onChange: t20,
      type: "number",
      value: rows
    }), $[35] = fieldIds.rows, $[36] = rows, $[37] = t21;
  else
    t21 = $[37];
  let t22;
  if ($[38] !== fieldIds.rows || $[39] !== t19 || $[40] !== t21)
    t22 = /* @__PURE__ */ jsxs5("label", {
      className: "flex flex-col gap-1",
      htmlFor: t17,
      children: [
        t19,
        t21
      ]
    }), $[38] = fieldIds.rows, $[39] = t19, $[40] = t21, $[41] = t22;
  else
    t22 = $[41];
  let t23;
  if ($[42] !== t16 || $[43] !== t22)
    t23 = /* @__PURE__ */ jsxs5("div", {
      className: "grid grid-cols-2 gap-3",
      children: [
        t16,
        t22
      ]
    }), $[42] = t16, $[43] = t22, $[44] = t23;
  else
    t23 = $[44];
  const t24 = fieldIds.mergeBeforeSplit;
  let t25;
  if ($[45] === __MEMO_CACHE_SENTINEL)
    t25 = (e_1) => setMergeBeforeSplit(e_1.target.checked), $[45] = t25;
  else
    t25 = $[45];
  let t26;
  if ($[46] !== fieldIds.mergeBeforeSplit || $[47] !== mergeBeforeSplit)
    t26 = /* @__PURE__ */ jsx5("input", {
      checked: mergeBeforeSplit,
      id: fieldIds.mergeBeforeSplit,
      onChange: t25,
      type: "checkbox"
    }), $[46] = fieldIds.mergeBeforeSplit, $[47] = mergeBeforeSplit, $[48] = t26;
  else
    t26 = $[48];
  let t27;
  if ($[49] !== t)
    t27 = t("dialogs.splitCell.mergeBeforeSplit"), $[49] = t, $[50] = t27;
  else
    t27 = $[50];
  let t28;
  if ($[51] !== t27)
    t28 = /* @__PURE__ */ jsx5("span", {
      className: DIALOG_LABEL_CLASS,
      children: t27
    }), $[51] = t27, $[52] = t28;
  else
    t28 = $[52];
  let t29;
  if ($[53] !== fieldIds.mergeBeforeSplit || $[54] !== t26 || $[55] !== t28)
    t29 = /* @__PURE__ */ jsxs5("label", {
      className: "flex items-center gap-2",
      htmlFor: t24,
      children: [
        t26,
        t28
      ]
    }), $[53] = fieldIds.mergeBeforeSplit, $[54] = t26, $[55] = t28, $[56] = t29;
  else
    t29 = $[56];
  let t30;
  if ($[57] !== t23 || $[58] !== t29)
    t30 = /* @__PURE__ */ jsxs5("div", {
      className: DIALOG_BODY_CLASS,
      children: [
        t23,
        t29
      ]
    }), $[57] = t23, $[58] = t29, $[59] = t30;
  else
    t30 = $[59];
  let t31;
  if ($[60] !== t)
    t31 = t("common.cancel"), $[60] = t, $[61] = t31;
  else
    t31 = $[61];
  let t32;
  if ($[62] !== DialogClose || $[63] !== t31)
    t32 = /* @__PURE__ */ jsx5(DialogClose, {
      className: DIALOG_SECONDARY_BUTTON_CLASS,
      children: t31
    }), $[62] = DialogClose, $[63] = t31, $[64] = t32;
  else
    t32 = $[64];
  const t33 = !canSplit;
  let t34;
  if ($[65] !== t)
    t34 = t("dialogs.splitCell.splitButton"), $[65] = t, $[66] = t34;
  else
    t34 = $[66];
  let t35;
  if ($[67] !== handleSplit || $[68] !== t33 || $[69] !== t34)
    t35 = /* @__PURE__ */ jsx5("button", {
      className: DIALOG_PRIMARY_BUTTON_CLASS,
      disabled: t33,
      onClick: handleSplit,
      type: "button",
      children: t34
    }), $[67] = handleSplit, $[68] = t33, $[69] = t34, $[70] = t35;
  else
    t35 = $[70];
  let t36;
  if ($[71] !== t32 || $[72] !== t35)
    t36 = /* @__PURE__ */ jsxs5("div", {
      className: DIALOG_FOOTER_CLASS,
      children: [
        t32,
        t35
      ]
    }), $[71] = t32, $[72] = t35, $[73] = t36;
  else
    t36 = $[73];
  let t37;
  if ($[74] !== DialogPopup || $[75] !== t10 || $[76] !== t30 || $[77] !== t36)
    t37 = /* @__PURE__ */ jsxs5(DialogPopup, {
      className: DIALOG_POPUP_CLASS,
      children: [
        t10,
        t30,
        t36
      ]
    }), $[74] = DialogPopup, $[75] = t10, $[76] = t30, $[77] = t36, $[78] = t37;
  else
    t37 = $[78];
  let t38;
  if ($[79] !== DialogPortal || $[80] !== t37 || $[81] !== t8)
    t38 = /* @__PURE__ */ jsxs5(DialogPortal, {
      children: [
        t8,
        t37
      ]
    }), $[79] = DialogPortal, $[80] = t37, $[81] = t8, $[82] = t38;
  else
    t38 = $[82];
  let t39;
  if ($[83] !== Dialog || $[84] !== handleOpenChange || $[85] !== isOpen || $[86] !== t38)
    t39 = /* @__PURE__ */ jsx5(Dialog, {
      open: isOpen,
      onOpenChange: handleOpenChange,
      children: t38
    }), $[83] = Dialog, $[84] = handleOpenChange, $[85] = isOpen, $[86] = t38, $[87] = t39;
  else
    t39 = $[87];
  return t39;
}
function clampInteger2(value) {
  return Math.min(MAX_PARTS, Math.max(MIN_PARTS, Math.trunc(value)));
}
// src/components/dialogs/WatermarkDialog.tsx
import { useId as useId6, useState as useState6 } from "react";
import { useTranslations as useTranslations6 } from "use-intl";
import {
  isAllowedExternalWatermarkImageUrl
} from "@stll/folio-core/watermark";
import { jsx as jsx6, jsxs as jsxs6 } from "react/jsx-runtime";
import { c as _c6 } from "react/compiler-runtime";
const DEFAULT_TEXT_COLOR = "#C0C0C0";
function WatermarkDialog(props) {
  let $ = _c6(5);
  if (!props.isOpen) {
    return null;
  }
  let t0;
  if ($[0] !== props.currentWatermark)
    t0 = JSON.stringify(props.currentWatermark), $[0] = props.currentWatermark, $[1] = t0;
  else
    t0 = $[1];
  let t1;
  if ($[2] !== props || $[3] !== t0)
    t1 = /* @__PURE__ */ jsx6(WatermarkDialogForm, {
      ...props
    }, t0), $[2] = props, $[3] = t0, $[4] = t1;
  else
    t1 = $[4];
  return t1;
}
function WatermarkDialogForm(t0) {
  let $ = _c6(135);
  let { isOpen, onClose, onApply, currentWatermark } = t0;
  let { Root: Dialog, Portal: DialogPortal, Backdrop: DialogBackdrop, Popup: DialogPopup, Title: DialogTitle, Close: DialogClose } = useFolioUI().Dialog;
  let handleOpenChange = useCloseOnDialogOpenChange(onClose);
  let t = useTranslations6("folio");
  let id = useId6();
  let [mode, setMode] = useState6(currentWatermark?.kind ?? "text");
  let [text, setText] = useState6(currentWatermark?.kind === "text" ? currentWatermark.text : "CONFIDENTIAL");
  let [font, setFont] = useState6(currentWatermark?.kind === "text" ? currentWatermark.font ?? "Calibri" : "Calibri");
  let t1;
  if ($[0] !== currentWatermark)
    t1 = currentWatermark?.kind === "text" ? toColorInputValue(currentWatermark.color) : DEFAULT_TEXT_COLOR, $[0] = currentWatermark, $[1] = t1;
  else
    t1 = $[1];
  let [color, setColor] = useState6(t1);
  let [diagonal, setDiagonal] = useState6(currentWatermark?.kind === "text" ? currentWatermark.diagonal ?? true : true);
  let t2;
  if ($[2] !== currentWatermark)
    t2 = currentWatermark?.kind === "text" ? Math.round((currentWatermark.opacity ?? 0.5) * 100) : 50, $[2] = currentWatermark, $[3] = t2;
  else
    t2 = $[3];
  let [opacityPercent, setOpacityPercent] = useState6(t2);
  let [imageRId, setImageRId] = useState6(currentWatermark?.kind === "picture" ? currentWatermark.imageRId ?? "" : "");
  let [imageTarget, setImageTarget] = useState6(currentWatermark?.kind === "picture" ? currentWatermark.imageTarget ?? "" : "");
  let [imageTargetExternal, setImageTargetExternal] = useState6(currentWatermark?.kind === "picture" ? currentWatermark.imageTargetExternal ?? false : false);
  let t3;
  if ($[4] !== currentWatermark)
    t3 = currentWatermark?.kind === "picture" ? Math.round((currentWatermark.scale ?? 1) * 100) : 100, $[4] = currentWatermark, $[5] = t3;
  else
    t3 = $[5];
  let [scalePercent, setScalePercent] = useState6(t3);
  let [washout, setWashout] = useState6(currentWatermark?.kind === "picture" ? currentWatermark.washout ?? true : true);
  const t4 = `${id}-watermark-mode`;
  const t5 = `${id}-watermark-text`;
  const t6 = `${id}-watermark-font`;
  const t7 = `${id}-watermark-color`;
  const t8 = `${id}-watermark-diagonal`;
  const t9 = `${id}-watermark-opacity`;
  const t10 = `${id}-watermark-image-rid`;
  const t11 = `${id}-watermark-image-target`;
  const t12 = `${id}-watermark-image-external`;
  const t13 = `${id}-watermark-scale`;
  const t14 = `${id}-watermark-washout`;
  let t15;
  if ($[6] !== t10 || $[7] !== t11 || $[8] !== t12 || $[9] !== t13 || $[10] !== t14 || $[11] !== t4 || $[12] !== t5 || $[13] !== t6 || $[14] !== t7 || $[15] !== t8 || $[16] !== t9)
    t15 = {
      mode: t4,
      text: t5,
      font: t6,
      color: t7,
      diagonal: t8,
      opacity: t9,
      imageRId: t10,
      imageTarget: t11,
      imageTargetExternal: t12,
      scale: t13,
      washout: t14
    }, $[6] = t10, $[7] = t11, $[8] = t12, $[9] = t13, $[10] = t14, $[11] = t4, $[12] = t5, $[13] = t6, $[14] = t7, $[15] = t8, $[16] = t9, $[17] = t15;
  else
    t15 = $[17];
  let fieldIds = t15;
  let t16;
  if ($[18] !== imageTarget || $[19] !== imageTargetExternal || $[20] !== mode)
    t16 = mode === "picture" && imageTargetExternal && imageTarget.trim().length > 0 ? getExternalImageTargetError(imageTarget.trim()) : "", $[18] = imageTarget, $[19] = imageTargetExternal, $[20] = mode, $[21] = t16;
  else
    t16 = $[21];
  let imageTargetError = t16;
  let t17;
  if ($[22] !== imageRId || $[23] !== imageTargetError || $[24] !== mode || $[25] !== text)
    t17 = mode === "none" || mode === "text" && text.trim().length > 0 || mode === "picture" && imageRId.trim().length > 0 && imageTargetError.length === 0, $[22] = imageRId, $[23] = imageTargetError, $[24] = mode, $[25] = text, $[26] = t17;
  else
    t17 = $[26];
  let canApply = t17;
  let t18;
  if ($[27] !== canApply || $[28] !== color || $[29] !== diagonal || $[30] !== font || $[31] !== imageRId || $[32] !== imageTarget || $[33] !== imageTargetExternal || $[34] !== mode || $[35] !== onApply || $[36] !== onClose || $[37] !== opacityPercent || $[38] !== scalePercent || $[39] !== text || $[40] !== washout)
    t18 = () => {
      if (!canApply) {
        return;
      }
      if (mode === "none") {
        onApply(undefined);
        onClose();
        return;
      }
      if (mode === "text") {
        onApply({
          kind: "text",
          text: text.trim(),
          ...font.trim() ? {
            font: font.trim()
          } : {},
          color: stripHash(color),
          diagonal,
          opacity: clampPercent(opacityPercent) / 100
        });
        onClose();
        return;
      }
      onApply({
        kind: "picture",
        imageRId: imageRId.trim(),
        ...imageTarget.trim() ? {
          imageTarget: imageTarget.trim()
        } : {},
        ...imageTarget.trim() ? {
          imageTargetExternal
        } : {},
        scale: clampScalePercent(scalePercent) / 100,
        washout
      });
      onClose();
    }, $[27] = canApply, $[28] = color, $[29] = diagonal, $[30] = font, $[31] = imageRId, $[32] = imageTarget, $[33] = imageTargetExternal, $[34] = mode, $[35] = onApply, $[36] = onClose, $[37] = opacityPercent, $[38] = scalePercent, $[39] = text, $[40] = washout, $[41] = t18;
  else
    t18 = $[41];
  let handleApply = t18;
  let t19;
  if ($[42] !== DialogBackdrop)
    t19 = /* @__PURE__ */ jsx6(DialogBackdrop, {
      className: DIALOG_BACKDROP_CLASS
    }), $[42] = DialogBackdrop, $[43] = t19;
  else
    t19 = $[43];
  let t20;
  if ($[44] !== t)
    t20 = t("dialogs.watermark.title"), $[44] = t, $[45] = t20;
  else
    t20 = $[45];
  let t21;
  if ($[46] !== DialogTitle || $[47] !== t20)
    t21 = /* @__PURE__ */ jsx6(DialogTitle, {
      className: DIALOG_TITLE_CLASS,
      children: t20
    }), $[46] = DialogTitle, $[47] = t20, $[48] = t21;
  else
    t21 = $[48];
  const t22 = fieldIds.mode;
  let t23;
  if ($[49] !== t)
    t23 = t("dialogs.watermark.type"), $[49] = t, $[50] = t23;
  else
    t23 = $[50];
  let t24;
  if ($[51] !== t23)
    t24 = /* @__PURE__ */ jsx6("span", {
      className: DIALOG_LABEL_CLASS,
      children: t23
    }), $[51] = t23, $[52] = t24;
  else
    t24 = $[52];
  const t25 = fieldIds.mode;
  let t26;
  if ($[53] === __MEMO_CACHE_SENTINEL)
    t26 = (e) => setMode(toWatermarkMode(e.target.value)), $[53] = t26;
  else
    t26 = $[53];
  let t27;
  if ($[54] !== t)
    t27 = t("dialogs.watermark.textWatermark"), $[54] = t, $[55] = t27;
  else
    t27 = $[55];
  let t28;
  if ($[56] !== t27)
    t28 = /* @__PURE__ */ jsx6("option", {
      value: "text",
      children: t27
    }), $[56] = t27, $[57] = t28;
  else
    t28 = $[57];
  let t29;
  if ($[58] !== t)
    t29 = t("dialogs.watermark.pictureWatermark"), $[58] = t, $[59] = t29;
  else
    t29 = $[59];
  let t30;
  if ($[60] !== t29)
    t30 = /* @__PURE__ */ jsx6("option", {
      value: "picture",
      children: t29
    }), $[60] = t29, $[61] = t30;
  else
    t30 = $[61];
  let t31;
  if ($[62] !== t)
    t31 = t("dialogs.watermark.noWatermark"), $[62] = t, $[63] = t31;
  else
    t31 = $[63];
  let t32;
  if ($[64] !== t31)
    t32 = /* @__PURE__ */ jsx6("option", {
      value: "none",
      children: t31
    }), $[64] = t31, $[65] = t32;
  else
    t32 = $[65];
  let t33;
  if ($[66] !== fieldIds.mode || $[67] !== mode || $[68] !== t28 || $[69] !== t30 || $[70] !== t32)
    t33 = /* @__PURE__ */ jsxs6("select", {
      className: DIALOG_INPUT_CLASS,
      id: t25,
      onChange: t26,
      value: mode,
      children: [
        t28,
        t30,
        t32
      ]
    }), $[66] = fieldIds.mode, $[67] = mode, $[68] = t28, $[69] = t30, $[70] = t32, $[71] = t33;
  else
    t33 = $[71];
  let t34;
  if ($[72] !== fieldIds.mode || $[73] !== t24 || $[74] !== t33)
    t34 = /* @__PURE__ */ jsxs6("label", {
      className: "flex flex-col gap-1",
      htmlFor: t22,
      children: [
        t24,
        t33
      ]
    }), $[72] = fieldIds.mode, $[73] = t24, $[74] = t33, $[75] = t34;
  else
    t34 = $[75];
  let t35;
  if ($[76] !== color || $[77] !== diagonal || $[78] !== fieldIds.color || $[79] !== fieldIds.diagonal || $[80] !== fieldIds.font || $[81] !== fieldIds.opacity || $[82] !== fieldIds.text || $[83] !== font || $[84] !== mode || $[85] !== opacityPercent || $[86] !== t || $[87] !== text)
    t35 = mode === "text" && /* @__PURE__ */ jsxs6("div", {
      className: "grid grid-cols-2 gap-3",
      children: [
        /* @__PURE__ */ jsxs6("label", {
          className: "col-span-2 flex flex-col gap-1",
          htmlFor: fieldIds.text,
          children: [
            /* @__PURE__ */ jsx6("span", {
              className: DIALOG_LABEL_CLASS,
              children: t("dialogs.watermark.text")
            }),
            /* @__PURE__ */ jsx6("input", {
              className: DIALOG_INPUT_CLASS,
              id: fieldIds.text,
              onChange: (e_0) => setText(e_0.target.value),
              value: text
            })
          ]
        }),
        /* @__PURE__ */ jsxs6("label", {
          className: "flex flex-col gap-1",
          htmlFor: fieldIds.font,
          children: [
            /* @__PURE__ */ jsx6("span", {
              className: DIALOG_LABEL_CLASS,
              children: t("dialogs.watermark.font")
            }),
            /* @__PURE__ */ jsx6("input", {
              className: DIALOG_INPUT_CLASS,
              id: fieldIds.font,
              onChange: (e_1) => setFont(e_1.target.value),
              value: font
            })
          ]
        }),
        /* @__PURE__ */ jsxs6("label", {
          className: "flex flex-col gap-1",
          htmlFor: fieldIds.color,
          children: [
            /* @__PURE__ */ jsx6("span", {
              className: DIALOG_LABEL_CLASS,
              children: t("dialogs.watermark.color")
            }),
            /* @__PURE__ */ jsx6("input", {
              className: `${DIALOG_INPUT_CLASS} h-[34px]`,
              id: fieldIds.color,
              onChange: (e_2) => setColor(e_2.target.value),
              type: "color",
              value: color
            })
          ]
        }),
        /* @__PURE__ */ jsxs6("label", {
          className: "flex flex-col gap-1",
          htmlFor: fieldIds.opacity,
          children: [
            /* @__PURE__ */ jsx6("span", {
              className: DIALOG_LABEL_CLASS,
              children: t("dialogs.watermark.opacity")
            }),
            /* @__PURE__ */ jsx6("input", {
              className: DIALOG_INPUT_CLASS,
              id: fieldIds.opacity,
              max: 100,
              min: 0,
              onChange: (e_3) => setOpacityPercent(Number(e_3.target.value) || 0),
              type: "number",
              value: opacityPercent
            })
          ]
        }),
        /* @__PURE__ */ jsxs6("label", {
          className: "flex items-center gap-2 pt-6",
          htmlFor: fieldIds.diagonal,
          children: [
            /* @__PURE__ */ jsx6("input", {
              checked: diagonal,
              id: fieldIds.diagonal,
              onChange: (e_4) => setDiagonal(e_4.target.checked),
              type: "checkbox"
            }),
            /* @__PURE__ */ jsx6("span", {
              className: DIALOG_LABEL_CLASS,
              children: t("dialogs.watermark.diagonal")
            })
          ]
        })
      ]
    }), $[76] = color, $[77] = diagonal, $[78] = fieldIds.color, $[79] = fieldIds.diagonal, $[80] = fieldIds.font, $[81] = fieldIds.opacity, $[82] = fieldIds.text, $[83] = font, $[84] = mode, $[85] = opacityPercent, $[86] = t, $[87] = text, $[88] = t35;
  else
    t35 = $[88];
  let t36;
  if ($[89] !== fieldIds.imageRId || $[90] !== fieldIds.imageTarget || $[91] !== fieldIds.imageTargetExternal || $[92] !== fieldIds.scale || $[93] !== fieldIds.washout || $[94] !== imageRId || $[95] !== imageTarget || $[96] !== imageTargetError || $[97] !== imageTargetExternal || $[98] !== mode || $[99] !== scalePercent || $[100] !== t || $[101] !== washout)
    t36 = mode === "picture" && /* @__PURE__ */ jsxs6("div", {
      className: "grid grid-cols-2 gap-3",
      children: [
        /* @__PURE__ */ jsxs6("label", {
          className: "col-span-2 flex flex-col gap-1",
          htmlFor: fieldIds.imageRId,
          children: [
            /* @__PURE__ */ jsx6("span", {
              className: DIALOG_LABEL_CLASS,
              children: t("dialogs.watermark.imageRelationshipId")
            }),
            /* @__PURE__ */ jsx6("input", {
              className: DIALOG_INPUT_CLASS,
              id: fieldIds.imageRId,
              onChange: (e_5) => setImageRId(e_5.target.value),
              placeholder: "rId12",
              value: imageRId
            })
          ]
        }),
        /* @__PURE__ */ jsxs6("label", {
          className: "col-span-2 flex flex-col gap-1",
          htmlFor: fieldIds.imageTarget,
          children: [
            /* @__PURE__ */ jsx6("span", {
              className: DIALOG_LABEL_CLASS,
              children: t("dialogs.watermark.imageTarget")
            }),
            /* @__PURE__ */ jsx6("input", {
              "aria-invalid": imageTargetError.length > 0,
              className: DIALOG_INPUT_CLASS,
              id: fieldIds.imageTarget,
              onChange: (e_6) => setImageTarget(e_6.target.value),
              placeholder: "word/media/image1.png",
              value: imageTarget
            }),
            imageTargetError.length > 0 && /* @__PURE__ */ jsx6("span", {
              className: "text-destructive text-xs",
              children: imageTargetError
            })
          ]
        }),
        /* @__PURE__ */ jsxs6("label", {
          className: "flex flex-col gap-1",
          htmlFor: fieldIds.scale,
          children: [
            /* @__PURE__ */ jsx6("span", {
              className: DIALOG_LABEL_CLASS,
              children: t("dialogs.watermark.scale")
            }),
            /* @__PURE__ */ jsx6("input", {
              className: DIALOG_INPUT_CLASS,
              id: fieldIds.scale,
              max: 300,
              min: 1,
              onChange: (e_7) => setScalePercent(Number(e_7.target.value) || 1),
              type: "number",
              value: scalePercent
            })
          ]
        }),
        /* @__PURE__ */ jsxs6("label", {
          className: "flex items-center gap-2 pt-6",
          htmlFor: fieldIds.washout,
          children: [
            /* @__PURE__ */ jsx6("input", {
              checked: washout,
              id: fieldIds.washout,
              onChange: (e_8) => setWashout(e_8.target.checked),
              type: "checkbox"
            }),
            /* @__PURE__ */ jsx6("span", {
              className: DIALOG_LABEL_CLASS,
              children: t("dialogs.watermark.washout")
            })
          ]
        }),
        /* @__PURE__ */ jsxs6("label", {
          className: "col-span-2 flex items-center gap-2",
          htmlFor: fieldIds.imageTargetExternal,
          children: [
            /* @__PURE__ */ jsx6("input", {
              checked: imageTargetExternal,
              id: fieldIds.imageTargetExternal,
              onChange: (e_9) => setImageTargetExternal(e_9.target.checked),
              type: "checkbox"
            }),
            /* @__PURE__ */ jsx6("span", {
              className: DIALOG_LABEL_CLASS,
              children: t("dialogs.watermark.targetIsExternalUrl")
            })
          ]
        })
      ]
    }), $[89] = fieldIds.imageRId, $[90] = fieldIds.imageTarget, $[91] = fieldIds.imageTargetExternal, $[92] = fieldIds.scale, $[93] = fieldIds.washout, $[94] = imageRId, $[95] = imageTarget, $[96] = imageTargetError, $[97] = imageTargetExternal, $[98] = mode, $[99] = scalePercent, $[100] = t, $[101] = washout, $[102] = t36;
  else
    t36 = $[102];
  let t37;
  if ($[103] !== t34 || $[104] !== t35 || $[105] !== t36)
    t37 = /* @__PURE__ */ jsxs6("div", {
      className: DIALOG_BODY_CLASS,
      children: [
        t34,
        t35,
        t36
      ]
    }), $[103] = t34, $[104] = t35, $[105] = t36, $[106] = t37;
  else
    t37 = $[106];
  let t38;
  if ($[107] !== t)
    t38 = t("common.cancel"), $[107] = t, $[108] = t38;
  else
    t38 = $[108];
  let t39;
  if ($[109] !== DialogClose || $[110] !== t38)
    t39 = /* @__PURE__ */ jsx6(DialogClose, {
      className: DIALOG_SECONDARY_BUTTON_CLASS,
      children: t38
    }), $[109] = DialogClose, $[110] = t38, $[111] = t39;
  else
    t39 = $[111];
  const t40 = !canApply;
  let t41;
  if ($[112] !== t)
    t41 = t("common.apply"), $[112] = t, $[113] = t41;
  else
    t41 = $[113];
  let t42;
  if ($[114] !== handleApply || $[115] !== t40 || $[116] !== t41)
    t42 = /* @__PURE__ */ jsx6("button", {
      className: DIALOG_PRIMARY_BUTTON_CLASS,
      disabled: t40,
      onClick: handleApply,
      type: "button",
      children: t41
    }), $[114] = handleApply, $[115] = t40, $[116] = t41, $[117] = t42;
  else
    t42 = $[117];
  let t43;
  if ($[118] !== t39 || $[119] !== t42)
    t43 = /* @__PURE__ */ jsxs6("div", {
      className: DIALOG_FOOTER_CLASS,
      children: [
        t39,
        t42
      ]
    }), $[118] = t39, $[119] = t42, $[120] = t43;
  else
    t43 = $[120];
  let t44;
  if ($[121] !== DialogPopup || $[122] !== t21 || $[123] !== t37 || $[124] !== t43)
    t44 = /* @__PURE__ */ jsxs6(DialogPopup, {
      className: DIALOG_POPUP_CLASS,
      children: [
        t21,
        t37,
        t43
      ]
    }), $[121] = DialogPopup, $[122] = t21, $[123] = t37, $[124] = t43, $[125] = t44;
  else
    t44 = $[125];
  let t45;
  if ($[126] !== DialogPortal || $[127] !== t19 || $[128] !== t44)
    t45 = /* @__PURE__ */ jsxs6(DialogPortal, {
      children: [
        t19,
        t44
      ]
    }), $[126] = DialogPortal, $[127] = t19, $[128] = t44, $[129] = t45;
  else
    t45 = $[129];
  let t46;
  if ($[130] !== Dialog || $[131] !== handleOpenChange || $[132] !== isOpen || $[133] !== t45)
    t46 = /* @__PURE__ */ jsx6(Dialog, {
      open: isOpen,
      onOpenChange: handleOpenChange,
      children: t45
    }), $[130] = Dialog, $[131] = handleOpenChange, $[132] = isOpen, $[133] = t45, $[134] = t46;
  else
    t46 = $[134];
  return t46;
}
function toWatermarkMode(value) {
  if (value === "none" || value === "picture" || value === "text") {
    return value;
  }
  return "text";
}
function clampPercent(value) {
  return Math.min(100, Math.max(0, value));
}
function clampScalePercent(value) {
  return Math.min(300, Math.max(1, value));
}
function stripHash(value) {
  return value.startsWith("#") ? value.slice(1) : value;
}
function getExternalImageTargetError(value) {
  return isAllowedExternalWatermarkImageUrl(value) ? "" : "Use a web address (http/https).";
}
function toColorInputValue(value) {
  if (!value || value === "auto") {
    return DEFAULT_TEXT_COLOR;
  }
  return value.startsWith("#") ? value : `#${value}`;
}
export {
  FindReplaceDialog2 as FindReplaceDialog,
  FootnotePropertiesDialog2 as FootnotePropertiesDialog,
  HyperlinkDialog,
  ImagePositionDialog2 as ImagePositionDialog,
  ImagePropertiesDialog2 as ImagePropertiesDialog,
  InsertImageDialog,
  InsertSymbolDialog2 as InsertSymbolDialog,
  InsertTableDialog,
  PageSetupDialog2 as PageSetupDialog,
  PasteSpecialDialog,
  SplitCellDialog,
  TablePropertiesDialog2 as TablePropertiesDialog,
  WatermarkDialog
};
