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
  DIALOG_INPUT_CLASS,
  DIALOG_SECONDARY_BUTTON_CLASS,
  DIALOG_PRIMARY_BUTTON_CLASS
} from "./chunk-jmmkrs57.js";

// src/components/dialogs/InsertSymbolDialog.tsx
import { useState } from "react";
import { useTranslations } from "use-intl";
import {
  filterSymbols,
  SYMBOL_CATEGORIES
} from "@stll/folio-core/symbols";

// src/components/dialogs/recentSymbols.ts
const RECENT_LIMIT = 10;
var recentSymbols = [];
const getRecentSymbols = () => recentSymbols;
const rememberRecentSymbol = (symbol) => {
  recentSymbols = [
    symbol,
    ...recentSymbols.filter((recent) => recent !== symbol)
  ].slice(0, RECENT_LIMIT);
  return recentSymbols;
};

// src/components/dialogs/InsertSymbolDialog.tsx
import { jsx, jsxs } from "react/jsx-runtime";
import { c as _c } from "react/compiler-runtime";
function codePointLabel(char) {
  return `U+${(char.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, "0")}`;
}
function InsertSymbolDialog2(t0) {
  let $ = _c(107);
  let { isOpen, onClose, onInsert } = t0;
  let { Root: Dialog, Portal: DialogPortal, Backdrop: DialogBackdrop, Popup: DialogPopup, Title: DialogTitle } = useFolioUI().Dialog;
  let handleOpenChange = useCloseOnDialogOpenChange(onClose);
  let t = useTranslations("folio");
  let [search, setSearch] = useState("");
  let [activeCategory, setActiveCategory] = useState("Common");
  let [selectedSymbol, setSelectedSymbol] = useState("");
  let [recentSymbols, setRecentSymbols] = useState(getRecentSymbols);
  let T0, T1, T2, activeSymbols, insertSymbol, t1, t10, t2, t3, t4, t5, t6, t7, t8, t9;
  if ($[0] !== Dialog || $[1] !== DialogBackdrop || $[2] !== DialogPopup || $[3] !== DialogPortal || $[4] !== DialogTitle || $[5] !== activeCategory || $[6] !== handleOpenChange || $[7] !== isOpen || $[8] !== onClose || $[9] !== onInsert || $[10] !== search || $[11] !== selectedSymbol || $[12] !== t) {
    activeSymbols = search ? filterSymbols(search) : SYMBOL_CATEGORIES.find((category) => category.name === activeCategory)?.symbols.map((symbol) => Object.assign({}, symbol, {
      category: activeCategory
    })) ?? [];
    let t11;
    if ($[28] !== onInsert)
      t11 = (symbol_0) => {
        if (!symbol_0) {
          return;
        }
        setRecentSymbols(rememberRecentSymbol(symbol_0));
        onInsert(symbol_0);
      }, $[28] = onInsert, $[29] = t11;
    else
      t11 = $[29];
    insertSymbol = t11;
    T2 = Dialog;
    t9 = isOpen;
    t10 = handleOpenChange;
    T1 = DialogPortal;
    if ($[30] !== DialogBackdrop)
      t8 = /* @__PURE__ */ jsx(DialogBackdrop, {
        className: DIALOG_BACKDROP_CLASS
      }), $[30] = DialogBackdrop, $[31] = t8;
    else
      t8 = $[31];
    T0 = DialogPopup;
    t6 = DIALOG_POPUP_CLASS;
    let t12;
    if ($[32] !== t)
      t12 = t("dialogs.insertSymbol.title"), $[32] = t, $[33] = t12;
    else
      t12 = $[33];
    if ($[34] !== DialogTitle || $[35] !== t12)
      t7 = /* @__PURE__ */ jsx(DialogTitle, {
        className: DIALOG_TITLE_CLASS,
        children: t12
      }), $[34] = DialogTitle, $[35] = t12, $[36] = t7;
    else
      t7 = $[36];
    t3 = DIALOG_BODY_CLASS;
    let t13;
    if ($[37] === __MEMO_CACHE_SENTINEL)
      t13 = (event) => setSearch(event.target.value), $[37] = t13;
    else
      t13 = $[37];
    let t14;
    if ($[38] !== onClose)
      t14 = (event_0) => {
        if (event_0.key === "Escape")
          onClose();
      }, $[38] = onClose, $[39] = t14;
    else
      t14 = $[39];
    let t15;
    if ($[40] !== t)
      t15 = t("dialogs.insertSymbol.searchPlaceholder"), $[40] = t, $[41] = t15;
    else
      t15 = $[41];
    if ($[42] !== search || $[43] !== t14 || $[44] !== t15)
      t4 = /* @__PURE__ */ jsx("input", {
        autoFocus: true,
        value: search,
        onChange: t13,
        onKeyDown: t14,
        placeholder: t15,
        className: `${DIALOG_INPUT_CLASS} focus:border-primary w-full`
      }), $[42] = search, $[43] = t14, $[44] = t15, $[45] = t4;
    else
      t4 = $[45];
    if ($[46] !== activeCategory || $[47] !== search || $[48] !== t)
      t5 = !search && /* @__PURE__ */ jsx("div", {
        className: "flex flex-wrap gap-0.5",
        children: SYMBOL_CATEGORIES.map((category_0) => {
          let active = activeCategory === category_0.name;
          return /* @__PURE__ */ jsx("button", {
            type: "button",
            onClick: () => setActiveCategory(category_0.name),
            className: `rounded px-2 py-1 text-[11px] ${active ? "bg-accent text-accent-foreground font-semibold" : "text-muted-foreground hover:bg-muted"}`,
            children: t(category_0.nameKey)
          }, category_0.name);
        })
      }), $[46] = activeCategory, $[47] = search, $[48] = t, $[49] = t5;
    else
      t5 = $[49];
    t1 = "grid max-h-60 grid-cols-[repeat(auto-fill,minmax(2.25rem,1fr))] gap-0.5 overflow-y-auto rounded border p-1";
    let t16;
    if ($[50] !== insertSymbol || $[51] !== selectedSymbol)
      t16 = (symbol_1) => {
        let selected = selectedSymbol === symbol_1.char;
        return /* @__PURE__ */ jsx("button", {
          type: "button",
          title: symbol_1.name,
          onClick: () => setSelectedSymbol(symbol_1.char),
          onDoubleClick: () => insertSymbol(symbol_1.char),
          className: `flex h-9 w-9 items-center justify-center rounded border text-lg ${selected ? "border-primary bg-primary/20" : "hover:bg-muted border-transparent"}`,
          children: symbol_1.char
        }, symbol_1.char);
      }, $[50] = insertSymbol, $[51] = selectedSymbol, $[52] = t16;
    else
      t16 = $[52];
    t2 = activeSymbols.map(t16);
    $[0] = Dialog, $[1] = DialogBackdrop, $[2] = DialogPopup, $[3] = DialogPortal, $[4] = DialogTitle, $[5] = activeCategory, $[6] = handleOpenChange, $[7] = isOpen, $[8] = onClose, $[9] = onInsert, $[10] = search, $[11] = selectedSymbol, $[12] = t, $[13] = T0, $[14] = T1, $[15] = T2, $[16] = activeSymbols, $[17] = insertSymbol, $[18] = t1, $[19] = t10, $[20] = t2, $[21] = t3, $[22] = t4, $[23] = t5, $[24] = t6, $[25] = t7, $[26] = t8, $[27] = t9;
  } else
    T0 = $[13], T1 = $[14], T2 = $[15], activeSymbols = $[16], insertSymbol = $[17], t1 = $[18], t10 = $[19], t2 = $[20], t3 = $[21], t4 = $[22], t5 = $[23], t6 = $[24], t7 = $[25], t8 = $[26], t9 = $[27];
  let t11;
  if ($[53] !== activeSymbols.length || $[54] !== search || $[55] !== t)
    t11 = activeSymbols.length === 0 && /* @__PURE__ */ jsx("div", {
      className: "text-muted-foreground col-span-full p-6 text-center text-[13px]",
      children: search ? t("dialogs.insertSymbol.noResults", {
        query: search
      }) : t("dialogs.insertSymbol.noResultsEmpty")
    }), $[53] = activeSymbols.length, $[54] = search, $[55] = t, $[56] = t11;
  else
    t11 = $[56];
  let t12;
  if ($[57] !== t1 || $[58] !== t11 || $[59] !== t2)
    t12 = /* @__PURE__ */ jsxs("div", {
      className: t1,
      children: [
        t2,
        t11
      ]
    }), $[57] = t1, $[58] = t11, $[59] = t2, $[60] = t12;
  else
    t12 = $[60];
  let t13;
  if ($[61] !== selectedSymbol)
    t13 = selectedSymbol && /* @__PURE__ */ jsxs("div", {
      className: "bg-muted flex items-center gap-3 rounded px-3 py-2",
      children: [
        /* @__PURE__ */ jsx("span", {
          className: "text-3xl leading-none",
          children: selectedSymbol
        }),
        /* @__PURE__ */ jsx("span", {
          className: "text-muted-foreground font-mono text-xs",
          children: codePointLabel(selectedSymbol)
        })
      ]
    }), $[61] = selectedSymbol, $[62] = t13;
  else
    t13 = $[62];
  let t14;
  if ($[63] !== insertSymbol || $[64] !== recentSymbols || $[65] !== search || $[66] !== t)
    t14 = recentSymbols.length > 0 && !search && /* @__PURE__ */ jsxs("div", {
      className: "flex flex-wrap items-center gap-1",
      children: [
        /* @__PURE__ */ jsx("span", {
          className: "text-muted-foreground mr-1 text-[11px]",
          children: t("dialogs.insertSymbol.recent")
        }),
        recentSymbols.map((symbol_2) => /* @__PURE__ */ jsx("button", {
          type: "button",
          title: codePointLabel(symbol_2),
          onClick: () => setSelectedSymbol(symbol_2),
          onDoubleClick: () => insertSymbol(symbol_2),
          className: "hover:bg-muted flex h-7 w-7 items-center justify-center rounded border border-transparent text-sm",
          children: symbol_2
        }, symbol_2))
      ]
    }), $[63] = insertSymbol, $[64] = recentSymbols, $[65] = search, $[66] = t, $[67] = t14;
  else
    t14 = $[67];
  let t15;
  if ($[68] !== t12 || $[69] !== t13 || $[70] !== t14 || $[71] !== t3 || $[72] !== t4 || $[73] !== t5)
    t15 = /* @__PURE__ */ jsxs("div", {
      className: t3,
      children: [
        t4,
        t5,
        t12,
        t13,
        t14
      ]
    }), $[68] = t12, $[69] = t13, $[70] = t14, $[71] = t3, $[72] = t4, $[73] = t5, $[74] = t15;
  else
    t15 = $[74];
  let t16;
  if ($[75] !== t)
    t16 = t("common.cancel"), $[75] = t, $[76] = t16;
  else
    t16 = $[76];
  let t17;
  if ($[77] !== onClose || $[78] !== t16)
    t17 = /* @__PURE__ */ jsx("button", {
      type: "button",
      className: DIALOG_SECONDARY_BUTTON_CLASS,
      onClick: onClose,
      children: t16
    }), $[77] = onClose, $[78] = t16, $[79] = t17;
  else
    t17 = $[79];
  const t18 = !selectedSymbol;
  let t19;
  if ($[80] !== insertSymbol || $[81] !== selectedSymbol)
    t19 = () => insertSymbol(selectedSymbol), $[80] = insertSymbol, $[81] = selectedSymbol, $[82] = t19;
  else
    t19 = $[82];
  let t20;
  if ($[83] !== t)
    t20 = t("common.insert"), $[83] = t, $[84] = t20;
  else
    t20 = $[84];
  let t21;
  if ($[85] !== t18 || $[86] !== t19 || $[87] !== t20)
    t21 = /* @__PURE__ */ jsx("button", {
      type: "button",
      className: DIALOG_PRIMARY_BUTTON_CLASS,
      disabled: t18,
      onClick: t19,
      children: t20
    }), $[85] = t18, $[86] = t19, $[87] = t20, $[88] = t21;
  else
    t21 = $[88];
  let t22;
  if ($[89] !== t17 || $[90] !== t21)
    t22 = /* @__PURE__ */ jsxs("div", {
      className: DIALOG_FOOTER_CLASS,
      children: [
        t17,
        t21
      ]
    }), $[89] = t17, $[90] = t21, $[91] = t22;
  else
    t22 = $[91];
  let t23;
  if ($[92] !== T0 || $[93] !== t15 || $[94] !== t22 || $[95] !== t6 || $[96] !== t7)
    t23 = /* @__PURE__ */ jsxs(T0, {
      className: t6,
      children: [
        t7,
        t15,
        t22
      ]
    }), $[92] = T0, $[93] = t15, $[94] = t22, $[95] = t6, $[96] = t7, $[97] = t23;
  else
    t23 = $[97];
  let t24;
  if ($[98] !== T1 || $[99] !== t23 || $[100] !== t8)
    t24 = /* @__PURE__ */ jsxs(T1, {
      children: [
        t8,
        t23
      ]
    }), $[98] = T1, $[99] = t23, $[100] = t8, $[101] = t24;
  else
    t24 = $[101];
  let t25;
  if ($[102] !== T2 || $[103] !== t10 || $[104] !== t24 || $[105] !== t9)
    t25 = /* @__PURE__ */ jsx(T2, {
      open: t9,
      onOpenChange: t10,
      children: t24
    }), $[102] = T2, $[103] = t10, $[104] = t24, $[105] = t9, $[106] = t25;
  else
    t25 = $[106];
  return t25;
}

export { InsertSymbolDialog2 };
