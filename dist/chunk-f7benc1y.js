import {
  __MEMO_CACHE_SENTINEL,
  useFolioUI
} from "./chunk-39rhr2fe.js";
import {
  toast
} from "./chunk-mcprcw2g.js";

// src/components/ContentControlWidgetsOverlay.tsx
import {
  useCallback,
  useEffect,
  useMemo,
  useSyncExternalStore
} from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "use-intl";
import {
  contentControlRefusalMessageKey,
  ContentControlWidgetController
} from "@stll/folio-core/controller/contentControlWidgetController";
import { jsx, jsxs } from "react/jsx-runtime";
import { c as _c } from "react/compiler-runtime";
function _temp(event_0) {
  return event_0.stopPropagation();
}
function ContentControlWidgetsOverlay(t0) {
  let $ = _c(38);
  let { getEventRoot, getEditorView } = t0;
  let folioUI = useFolioUI();
  let { Root: Menu, Item: MenuItem } = folioUI.Menu;
  let DatePickerPopover = folioUI.DatePickerPopover;
  let t = useTranslations("folio");
  let t1;
  if ($[0] !== t)
    t1 = new ContentControlWidgetController({
      onRefused: (event) => toast(t(contentControlRefusalMessageKey(event)))
    }), $[0] = t, $[1] = t1;
  else
    t1 = $[1];
  let controller = t1;
  let snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot);
  let t2;
  if ($[2] !== getEditorView)
    t2 = getEditorView(), $[2] = getEditorView, $[3] = t2;
  else
    t2 = $[3];
  let view = t2;
  let t3, t4;
  if ($[4] !== controller || $[5] !== getEventRoot || $[6] !== view)
    t3 = () => {
      controller.bind(view, getEventRoot());
      return () => controller.destroy();
    }, t4 = [
      controller,
      getEventRoot,
      view
    ], $[4] = controller, $[5] = getEventRoot, $[6] = view, $[7] = t3, $[8] = t4;
  else
    t3 = $[7], t4 = $[8];
  useEffect(t3, t4);
  let t5;
  if ($[9] !== controller)
    t5 = (value) => controller.pickDropdown(value), $[9] = controller, $[10] = t5;
  else
    t5 = $[10];
  let onDropdownPick = t5;
  let t6;
  if ($[11] !== controller)
    t6 = (value_0) => value_0 ? controller.pickDate(value_0) : false, $[11] = controller, $[12] = t6;
  else
    t6 = $[12];
  let onDateChange = t6;
  if (snapshot.status === "closed") {
    return null;
  }
  const t7 = `${snapshot.position.y}px`;
  const t8 = `${snapshot.position.x}px`;
  let t9;
  if ($[13] !== t7 || $[14] !== t8)
    t9 = {
      position: "fixed",
      top: t7,
      insetInlineStart: t8,
      zIndex: 9999
    }, $[13] = t7, $[14] = t8, $[15] = t9;
  else
    t9 = $[15];
  let style = t9;
  let t10;
  if ($[16] === __MEMO_CACHE_SENTINEL)
    t10 = {
      display: "contents"
    }, $[16] = t10;
  else
    t10 = $[16];
  let t11;
  if ($[17] !== snapshot.status || $[18] !== t)
    t11 = snapshot.status === "dropdown" ? t("contentControlDropdownAriaLabel") : t("contentControlDateAriaLabel"), $[17] = snapshot.status, $[18] = t, $[19] = t11;
  else
    t11 = $[19];
  let t12;
  if ($[20] !== Menu || $[21] !== MenuItem || $[22] !== onDropdownPick || $[23] !== snapshot.items || $[24] !== snapshot.status || $[25] !== t)
    t12 = snapshot.status === "dropdown" && /* @__PURE__ */ jsx(Menu, {
      children: /* @__PURE__ */ jsx("div", {
        role: "menu",
        className: "flex flex-col",
        children: snapshot.items.length === 0 ? /* @__PURE__ */ jsx("div", {
          className: "text-muted-foreground px-2 py-1 text-sm",
          children: t("contentControlDropdownNoOptions")
        }) : snapshot.items.map((item) => /* @__PURE__ */ jsx(ContentControlDropdownItem, {
          item,
          MenuItem,
          onPick: onDropdownPick
        }, `${item.value}::${item.displayText}`))
      })
    }), $[20] = Menu, $[21] = MenuItem, $[22] = onDropdownPick, $[23] = snapshot.items, $[24] = snapshot.status, $[25] = t, $[26] = t12;
  else
    t12 = $[26];
  let t13;
  if ($[27] !== DatePickerPopover || $[28] !== onDateChange || $[29] !== snapshot.currentValue || $[30] !== snapshot.status || $[31] !== t)
    t13 = snapshot.status === "date" && /* @__PURE__ */ jsx(DatePickerPopover, {
      clearLabel: t("clearDate"),
      defaultOpen: true,
      onChange: onDateChange,
      showIcon: false,
      value: snapshot.currentValue
    }), $[27] = DatePickerPopover, $[28] = onDateChange, $[29] = snapshot.currentValue, $[30] = snapshot.status, $[31] = t, $[32] = t13;
  else
    t13 = $[32];
  let t14;
  if ($[33] !== style || $[34] !== t11 || $[35] !== t12 || $[36] !== t13)
    t14 = createPortal(/* @__PURE__ */ jsx("div", {
      className: "folio-root",
      style: t10,
      children: /* @__PURE__ */ jsxs("div", {
        role: "dialog",
        "aria-label": t11,
        style,
        className: "bg-popover text-popover-foreground min-w-[10rem] rounded-md border p-1 shadow-md",
        onPointerDown: _temp,
        children: [
          t12,
          t13
        ]
      })
    }), document.body), $[33] = style, $[34] = t11, $[35] = t12, $[36] = t13, $[37] = t14;
  else
    t14 = $[37];
  return t14;
}
function ContentControlDropdownItem(t0) {
  let $ = _c(7);
  let { item, MenuItem, onPick } = t0;
  let t1;
  if ($[0] !== item.value || $[1] !== onPick)
    t1 = () => onPick(item.value), $[0] = item.value, $[1] = onPick, $[2] = t1;
  else
    t1 = $[2];
  let handleClick = t1;
  let t2;
  if ($[3] !== MenuItem || $[4] !== handleClick || $[5] !== item.displayText)
    t2 = /* @__PURE__ */ jsx(MenuItem, {
      onClick: handleClick,
      children: item.displayText
    }), $[3] = MenuItem, $[4] = handleClick, $[5] = item.displayText, $[6] = t2;
  else
    t2 = $[6];
  return t2;
}
export {
  ContentControlWidgetsOverlay
};
