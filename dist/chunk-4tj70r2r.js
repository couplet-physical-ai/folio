import {
  __MEMO_CACHE_SENTINEL,
  cn
} from "./chunk-39rhr2fe.js";

// src/ui/defaults/checkbox.tsx
import { Checkbox as CheckboxPrimitive } from "@base-ui/react/checkbox";
import { jsx } from "react/jsx-runtime";
import { c as _c } from "react/compiler-runtime";
function DefaultCheckbox(t0) {
  let $ = _c(9);
  let className, props;
  if ($[0] !== t0)
    ({
      className,
      ...props
    } = t0), $[0] = t0, $[1] = className, $[2] = props;
  else
    className = $[1], props = $[2];
  let t1;
  if ($[3] !== className)
    t1 = cn("folio-default-checkbox", className), $[3] = className, $[4] = t1;
  else
    t1 = $[4];
  let t2;
  if ($[5] === __MEMO_CACHE_SENTINEL)
    t2 = /* @__PURE__ */ jsx(CheckboxPrimitive.Indicator, {
      className: "folio-default-checkbox-indicator",
      children: /* @__PURE__ */ jsx("svg", {
        "aria-hidden": "true",
        fill: "none",
        height: "14",
        stroke: "currentColor",
        strokeLinecap: "round",
        strokeLinejoin: "round",
        strokeWidth: "3",
        viewBox: "0 0 24 24",
        width: "14",
        xmlns: "http://www.w3.org/2000/svg",
        children: /* @__PURE__ */ jsx("path", {
          d: "M5.252 12.7 10.2 18.63 18.748 5.37"
        })
      })
    }), $[5] = t2;
  else
    t2 = $[5];
  let t3;
  if ($[6] !== props || $[7] !== t1)
    t3 = /* @__PURE__ */ jsx(CheckboxPrimitive.Root, {
      className: t1,
      ...props,
      children: t2
    }), $[6] = props, $[7] = t1, $[8] = t3;
  else
    t3 = $[8];
  return t3;
}
// src/ui/defaults/color-picker.tsx
import { useCallback, useMemo } from "react";
import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { useTranslations } from "use-intl";
import { jsx as jsx2, jsxs } from "react/jsx-runtime";
import { c as _c2 } from "react/compiler-runtime";
const swatchColor = (preset) => preset.color ?? `#${preset.value}`;
const normalizeHex = (hex) => hex.replace(/^#/u, "").toUpperCase();
const EMPTY_PRESETS = [];
function DefaultColorPicker(t0) {
  let $ = _c2(39);
  let { value, onSelect, onClear, presets: t1, columns: t2, trigger } = t0;
  let presets = t1 === undefined ? EMPTY_PRESETS : t1;
  let columns = t2 === undefined ? 8 : t2;
  let t = useTranslations("folio");
  let t3;
  if ($[0] !== trigger)
    t3 = /* @__PURE__ */ jsx2(PopoverPrimitive.Trigger, {
      render: trigger
    }), $[0] = trigger, $[1] = t3;
  else
    t3 = $[1];
  let t4;
  if ($[2] !== onClear || $[3] !== t)
    t4 = onClear && /* @__PURE__ */ jsx2(PopoverPrimitive.Close, {
      className: "folio-default-color-picker-clear",
      onClick: onClear,
      children: t("colorPicker.noColor")
    }), $[2] = onClear, $[3] = t, $[4] = t4;
  else
    t4 = $[4];
  const t5 = `repeat(${columns}, 1fr)`;
  let t6;
  if ($[5] !== t5)
    t6 = {
      gridTemplateColumns: t5
    }, $[5] = t5, $[6] = t6;
  else
    t6 = $[6];
  let t7;
  if ($[7] !== onSelect || $[8] !== presets || $[9] !== value) {
    let t8;
    if ($[11] !== onSelect || $[12] !== value)
      t8 = (preset) => /* @__PURE__ */ jsx2(ColorSwatch, {
        onSelect,
        preset,
        selected: value === preset.value
      }, preset.value), $[11] = onSelect, $[12] = value, $[13] = t8;
    else
      t8 = $[13];
    t7 = presets.map(t8);
    $[7] = onSelect, $[8] = presets, $[9] = value, $[10] = t7;
  } else
    t7 = $[10];
  let t8;
  if ($[14] !== t6 || $[15] !== t7)
    t8 = /* @__PURE__ */ jsx2("div", {
      className: "folio-default-color-picker-swatches",
      style: t6,
      children: t7
    }), $[14] = t6, $[15] = t7, $[16] = t8;
  else
    t8 = $[16];
  let t9;
  if ($[17] !== t)
    t9 = t("colorPicker.custom"), $[17] = t, $[18] = t9;
  else
    t9 = $[18];
  let t10;
  if ($[19] !== t)
    t10 = t("colorPicker.customColor"), $[19] = t, $[20] = t10;
  else
    t10 = $[20];
  let t11;
  if ($[21] !== onSelect)
    t11 = (event) => onSelect?.(normalizeHex(event.target.value)), $[21] = onSelect, $[22] = t11;
  else
    t11 = $[22];
  let t12;
  if ($[23] !== value)
    t12 = value ? `#${normalizeHex(value)}` : "#000000", $[23] = value, $[24] = t12;
  else
    t12 = $[24];
  let t13;
  if ($[25] !== t10 || $[26] !== t11 || $[27] !== t12)
    t13 = /* @__PURE__ */ jsx2("input", {
      "aria-label": t10,
      onChange: t11,
      type: "color",
      value: t12
    }), $[25] = t10, $[26] = t11, $[27] = t12, $[28] = t13;
  else
    t13 = $[28];
  let t14;
  if ($[29] !== t13 || $[30] !== t9)
    t14 = /* @__PURE__ */ jsxs("label", {
      className: "folio-default-color-picker-custom",
      children: [
        t9,
        t13
      ]
    }), $[29] = t13, $[30] = t9, $[31] = t14;
  else
    t14 = $[31];
  let t15;
  if ($[32] !== t14 || $[33] !== t4 || $[34] !== t8)
    t15 = /* @__PURE__ */ jsx2(PopoverPrimitive.Portal, {
      children: /* @__PURE__ */ jsx2(PopoverPrimitive.Positioner, {
        align: "start",
        className: "folio-default-popover-positioner folio-root",
        side: "bottom",
        sideOffset: 4,
        children: /* @__PURE__ */ jsxs(PopoverPrimitive.Popup, {
          className: "folio-default-color-picker-popup",
          children: [
            t4,
            t8,
            t14
          ]
        })
      })
    }), $[32] = t14, $[33] = t4, $[34] = t8, $[35] = t15;
  else
    t15 = $[35];
  let t16;
  if ($[36] !== t15 || $[37] !== t3)
    t16 = /* @__PURE__ */ jsxs(PopoverPrimitive.Root, {
      children: [
        t3,
        t15
      ]
    }), $[36] = t15, $[37] = t3, $[38] = t16;
  else
    t16 = $[38];
  return t16;
}
function ColorSwatch(t0) {
  let $ = _c2(14);
  let { onSelect, preset, selected } = t0;
  let t1;
  if ($[0] !== onSelect || $[1] !== preset.value)
    t1 = () => onSelect?.(preset.value), $[0] = onSelect, $[1] = preset.value, $[2] = t1;
  else
    t1 = $[2];
  let handleClick = t1;
  let t2;
  if ($[3] !== preset)
    t2 = swatchColor(preset), $[3] = preset, $[4] = t2;
  else
    t2 = $[4];
  let t3;
  if ($[5] !== t2)
    t3 = {
      backgroundColor: t2
    }, $[5] = t2, $[6] = t3;
  else
    t3 = $[6];
  let style = t3;
  const t4 = preset.label;
  const t5 = selected && "folio-default-color-picker-swatch--selected";
  let t6;
  if ($[7] !== t5)
    t6 = cn("folio-default-color-picker-swatch", t5), $[7] = t5, $[8] = t6;
  else
    t6 = $[8];
  let t7;
  if ($[9] !== handleClick || $[10] !== preset.label || $[11] !== style || $[12] !== t6)
    t7 = /* @__PURE__ */ jsx2(PopoverPrimitive.Close, {
      "aria-label": t4,
      className: t6,
      onClick: handleClick,
      style,
      title: preset.label
    }), $[9] = handleClick, $[10] = preset.label, $[11] = style, $[12] = t6, $[13] = t7;
  else
    t7 = $[13];
  return t7;
}
// src/ui/defaults/dialog.tsx
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { jsx as jsx3 } from "react/jsx-runtime";
import { c as _c3 } from "react/compiler-runtime";
function DefaultDialogRoot(props) {
  let $ = _c3(2);
  let t0;
  if ($[0] !== props)
    t0 = /* @__PURE__ */ jsx3(DialogPrimitive.Root, {
      ...props
    }), $[0] = props, $[1] = t0;
  else
    t0 = $[1];
  return t0;
}
function DefaultDialogPortal(t0) {
  let $ = _c3(9);
  let children, props;
  if ($[0] !== t0)
    ({
      children,
      ...props
    } = t0), $[0] = t0, $[1] = children, $[2] = props;
  else
    children = $[1], props = $[2];
  let t1;
  if ($[3] === __MEMO_CACHE_SENTINEL)
    t1 = {
      display: "contents"
    }, $[3] = t1;
  else
    t1 = $[3];
  let t2;
  if ($[4] !== children)
    t2 = /* @__PURE__ */ jsx3("div", {
      className: "folio-root",
      style: t1,
      children
    }), $[4] = children, $[5] = t2;
  else
    t2 = $[5];
  let t3;
  if ($[6] !== props || $[7] !== t2)
    t3 = /* @__PURE__ */ jsx3(DialogPrimitive.Portal, {
      ...props,
      children: t2
    }), $[6] = props, $[7] = t2, $[8] = t3;
  else
    t3 = $[8];
  return t3;
}
function DefaultDialogBackdrop(t0) {
  let $ = _c3(8);
  let className, props;
  if ($[0] !== t0)
    ({
      className,
      ...props
    } = t0), $[0] = t0, $[1] = className, $[2] = props;
  else
    className = $[1], props = $[2];
  let t1;
  if ($[3] !== className)
    t1 = cn("folio-default-dialog-backdrop", className), $[3] = className, $[4] = t1;
  else
    t1 = $[4];
  let t2;
  if ($[5] !== props || $[6] !== t1)
    t2 = /* @__PURE__ */ jsx3(DialogPrimitive.Backdrop, {
      className: t1,
      ...props
    }), $[5] = props, $[6] = t1, $[7] = t2;
  else
    t2 = $[7];
  return t2;
}
function DefaultDialogPopup(t0) {
  let $ = _c3(8);
  let className, props;
  if ($[0] !== t0)
    ({
      className,
      ...props
    } = t0), $[0] = t0, $[1] = className, $[2] = props;
  else
    className = $[1], props = $[2];
  let t1;
  if ($[3] !== className)
    t1 = cn("folio-default-dialog-popup", className), $[3] = className, $[4] = t1;
  else
    t1 = $[4];
  let t2;
  if ($[5] !== props || $[6] !== t1)
    t2 = /* @__PURE__ */ jsx3(DialogPrimitive.Popup, {
      className: t1,
      ...props
    }), $[5] = props, $[6] = t1, $[7] = t2;
  else
    t2 = $[7];
  return t2;
}
function DefaultDialogTitle(t0) {
  let $ = _c3(8);
  let className, props;
  if ($[0] !== t0)
    ({
      className,
      ...props
    } = t0), $[0] = t0, $[1] = className, $[2] = props;
  else
    className = $[1], props = $[2];
  let t1;
  if ($[3] !== className)
    t1 = cn("folio-default-dialog-title", className), $[3] = className, $[4] = t1;
  else
    t1 = $[4];
  let t2;
  if ($[5] !== props || $[6] !== t1)
    t2 = /* @__PURE__ */ jsx3(DialogPrimitive.Title, {
      className: t1,
      ...props
    }), $[5] = props, $[6] = t1, $[7] = t2;
  else
    t2 = $[7];
  return t2;
}
function DefaultDialogClose(t0) {
  let $ = _c3(8);
  let className, props;
  if ($[0] !== t0)
    ({
      className,
      ...props
    } = t0), $[0] = t0, $[1] = className, $[2] = props;
  else
    className = $[1], props = $[2];
  let t1;
  if ($[3] !== className)
    t1 = cn("folio-default-dialog-close", className), $[3] = className, $[4] = t1;
  else
    t1 = $[4];
  let t2;
  if ($[5] !== props || $[6] !== t1)
    t2 = /* @__PURE__ */ jsx3(DialogPrimitive.Close, {
      className: t1,
      ...props
    }), $[5] = props, $[6] = t1, $[7] = t2;
  else
    t2 = $[7];
  return t2;
}
const DefaultDialog = {
  Root: DefaultDialogRoot,
  Portal: DefaultDialogPortal,
  Backdrop: DefaultDialogBackdrop,
  Popup: DefaultDialogPopup,
  Title: DefaultDialogTitle,
  Close: DefaultDialogClose
};
// src/ui/defaults/input.tsx
import { Input as InputPrimitive } from "@base-ui/react/input";
import { jsx as jsx4 } from "react/jsx-runtime";
import { c as _c4 } from "react/compiler-runtime";
function DefaultInput(t0) {
  let $ = _c4(17);
  let className, props, t1, t2;
  if ($[0] !== t0)
    ({
      className,
      size: t1,
      nativeInput: t2,
      ...props
    } = t0), $[0] = t0, $[1] = className, $[2] = props, $[3] = t1, $[4] = t2;
  else
    className = $[1], props = $[2], t1 = $[3], t2 = $[4];
  let size = t1 === undefined ? "default" : t1;
  let nativeInput = t2 === undefined ? false : t2;
  let t3;
  if ($[5] !== className)
    t3 = cn("folio-default-input", className), $[5] = className, $[6] = t3;
  else
    t3 = $[6];
  let inputClassName = t3;
  let numericSize = typeof size === "number" ? size : undefined;
  if (nativeInput) {
    const t4 = typeof size === "string" ? size : undefined;
    let t5;
    if ($[7] !== inputClassName || $[8] !== numericSize || $[9] !== props || $[10] !== t4)
      t5 = /* @__PURE__ */ jsx4("input", {
        className: inputClassName,
        "data-size": t4,
        size: numericSize,
        ...props
      }), $[7] = inputClassName, $[8] = numericSize, $[9] = props, $[10] = t4, $[11] = t5;
    else
      t5 = $[11];
    return t5;
  }
  const t4 = typeof size === "string" ? size : undefined;
  let t5;
  if ($[12] !== inputClassName || $[13] !== numericSize || $[14] !== props || $[15] !== t4)
    t5 = /* @__PURE__ */ jsx4(InputPrimitive, {
      className: inputClassName,
      "data-size": t4,
      size: numericSize,
      ...props
    }), $[12] = inputClassName, $[13] = numericSize, $[14] = props, $[15] = t4, $[16] = t5;
  else
    t5 = $[16];
  return t5;
}
// src/ui/defaults/menu.tsx
import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import { jsx as jsx5, jsxs as jsxs2 } from "react/jsx-runtime";
import { c as _c5 } from "react/compiler-runtime";
function DefaultMenuRoot(props) {
  let $ = _c5(2);
  let t0;
  if ($[0] !== props)
    t0 = /* @__PURE__ */ jsx5(MenuPrimitive.Root, {
      ...props
    }), $[0] = props, $[1] = t0;
  else
    t0 = $[1];
  return t0;
}
function DefaultMenuTrigger(t0) {
  let $ = _c5(6);
  let props, t1;
  if ($[0] !== t0)
    ({
      nativeButton: t1,
      ...props
    } = t0), $[0] = t0, $[1] = props, $[2] = t1;
  else
    props = $[1], t1 = $[2];
  let nativeButton = t1 === undefined ? true : t1;
  let t2;
  if ($[3] !== nativeButton || $[4] !== props)
    t2 = /* @__PURE__ */ jsx5(MenuPrimitive.Trigger, {
      nativeButton,
      ...props
    }), $[3] = nativeButton, $[4] = props, $[5] = t2;
  else
    t2 = $[5];
  return t2;
}
function DefaultMenuPopup(t0) {
  let $ = _c5(20);
  let alignOffset, children, className, props, t1, t2, t3;
  if ($[0] !== t0)
    ({
      className,
      children,
      align: t1,
      side: t2,
      sideOffset: t3,
      alignOffset,
      ...props
    } = t0), $[0] = t0, $[1] = alignOffset, $[2] = children, $[3] = className, $[4] = props, $[5] = t1, $[6] = t2, $[7] = t3;
  else
    alignOffset = $[1], children = $[2], className = $[3], props = $[4], t1 = $[5], t2 = $[6], t3 = $[7];
  let align = t1 === undefined ? "center" : t1;
  let side = t2 === undefined ? "bottom" : t2;
  let sideOffset = t3 === undefined ? 4 : t3;
  let t4;
  if ($[8] !== className)
    t4 = cn("folio-default-menu-popup", className), $[8] = className, $[9] = t4;
  else
    t4 = $[9];
  let t5;
  if ($[10] !== children || $[11] !== props || $[12] !== t4)
    t5 = /* @__PURE__ */ jsx5(MenuPrimitive.Popup, {
      className: t4,
      ...props,
      children
    }), $[10] = children, $[11] = props, $[12] = t4, $[13] = t5;
  else
    t5 = $[13];
  let t6;
  if ($[14] !== align || $[15] !== alignOffset || $[16] !== side || $[17] !== sideOffset || $[18] !== t5)
    t6 = /* @__PURE__ */ jsx5(MenuPrimitive.Portal, {
      children: /* @__PURE__ */ jsx5(MenuPrimitive.Positioner, {
        align,
        alignOffset,
        className: "folio-default-menu-positioner folio-root",
        side,
        sideOffset,
        children: t5
      })
    }), $[14] = align, $[15] = alignOffset, $[16] = side, $[17] = sideOffset, $[18] = t5, $[19] = t6;
  else
    t6 = $[19];
  return t6;
}
function DefaultMenuItem(t0) {
  let $ = _c5(8);
  let className, props;
  if ($[0] !== t0)
    ({
      className,
      ...props
    } = t0), $[0] = t0, $[1] = className, $[2] = props;
  else
    className = $[1], props = $[2];
  let t1;
  if ($[3] !== className)
    t1 = cn("folio-default-menu-item", className), $[3] = className, $[4] = t1;
  else
    t1 = $[4];
  let t2;
  if ($[5] !== props || $[6] !== t1)
    t2 = /* @__PURE__ */ jsx5(MenuPrimitive.Item, {
      className: t1,
      ...props
    }), $[5] = props, $[6] = t1, $[7] = t2;
  else
    t2 = $[7];
  return t2;
}
function DefaultMenuCheckboxItem(t0) {
  let $ = _c5(13);
  let children, className, props;
  if ($[0] !== t0)
    ({
      className,
      children,
      ...props
    } = t0), $[0] = t0, $[1] = children, $[2] = className, $[3] = props;
  else
    children = $[1], className = $[2], props = $[3];
  let t1;
  if ($[4] !== className)
    t1 = cn("folio-default-menu-checkbox-item", className), $[4] = className, $[5] = t1;
  else
    t1 = $[5];
  let t2;
  if ($[6] === __MEMO_CACHE_SENTINEL)
    t2 = /* @__PURE__ */ jsx5(MenuPrimitive.CheckboxItemIndicator, {
      className: "folio-default-menu-checkbox-indicator",
      children: /* @__PURE__ */ jsx5("svg", {
        "aria-hidden": "true",
        fill: "none",
        height: "14",
        stroke: "currentColor",
        strokeLinecap: "round",
        strokeLinejoin: "round",
        strokeWidth: "3",
        viewBox: "0 0 24 24",
        width: "14",
        xmlns: "http://www.w3.org/2000/svg",
        children: /* @__PURE__ */ jsx5("path", {
          d: "M5.252 12.7 10.2 18.63 18.748 5.37"
        })
      })
    }), $[6] = t2;
  else
    t2 = $[6];
  let t3;
  if ($[7] !== children)
    t3 = /* @__PURE__ */ jsx5("span", {
      children
    }), $[7] = children, $[8] = t3;
  else
    t3 = $[8];
  let t4;
  if ($[9] !== props || $[10] !== t1 || $[11] !== t3)
    t4 = /* @__PURE__ */ jsxs2(MenuPrimitive.CheckboxItem, {
      className: t1,
      ...props,
      children: [
        t2,
        t3
      ]
    }), $[9] = props, $[10] = t1, $[11] = t3, $[12] = t4;
  else
    t4 = $[12];
  return t4;
}
function DefaultMenuGroup(props) {
  let $ = _c5(2);
  let t0;
  if ($[0] !== props)
    t0 = /* @__PURE__ */ jsx5(MenuPrimitive.Group, {
      ...props
    }), $[0] = props, $[1] = t0;
  else
    t0 = $[1];
  return t0;
}
function DefaultMenuGroupLabel(t0) {
  let $ = _c5(8);
  let className, props;
  if ($[0] !== t0)
    ({
      className,
      ...props
    } = t0), $[0] = t0, $[1] = className, $[2] = props;
  else
    className = $[1], props = $[2];
  let t1;
  if ($[3] !== className)
    t1 = cn("folio-default-menu-group-label", className), $[3] = className, $[4] = t1;
  else
    t1 = $[4];
  let t2;
  if ($[5] !== props || $[6] !== t1)
    t2 = /* @__PURE__ */ jsx5(MenuPrimitive.GroupLabel, {
      className: t1,
      ...props
    }), $[5] = props, $[6] = t1, $[7] = t2;
  else
    t2 = $[7];
  return t2;
}
function DefaultMenuSeparator(t0) {
  let $ = _c5(8);
  let className, props;
  if ($[0] !== t0)
    ({
      className,
      ...props
    } = t0), $[0] = t0, $[1] = className, $[2] = props;
  else
    className = $[1], props = $[2];
  let t1;
  if ($[3] !== className)
    t1 = cn("folio-default-menu-separator", className), $[3] = className, $[4] = t1;
  else
    t1 = $[4];
  let t2;
  if ($[5] !== props || $[6] !== t1)
    t2 = /* @__PURE__ */ jsx5(MenuPrimitive.Separator, {
      className: t1,
      ...props
    }), $[5] = props, $[6] = t1, $[7] = t2;
  else
    t2 = $[7];
  return t2;
}
const DefaultMenu = {
  Root: DefaultMenuRoot,
  Trigger: DefaultMenuTrigger,
  Popup: DefaultMenuPopup,
  Item: DefaultMenuItem,
  CheckboxItem: DefaultMenuCheckboxItem,
  Group: DefaultMenuGroup,
  GroupLabel: DefaultMenuGroupLabel,
  Separator: DefaultMenuSeparator
};
// src/ui/defaults/popover.tsx
import { Popover as PopoverPrimitive2 } from "@base-ui/react/popover";
import { jsx as jsx6 } from "react/jsx-runtime";
import { c as _c6 } from "react/compiler-runtime";
function DefaultPopoverRoot(props) {
  let $ = _c6(2);
  let t0;
  if ($[0] !== props)
    t0 = /* @__PURE__ */ jsx6(PopoverPrimitive2.Root, {
      ...props
    }), $[0] = props, $[1] = t0;
  else
    t0 = $[1];
  return t0;
}
function DefaultPopoverTrigger(props) {
  let $ = _c6(2);
  let t0;
  if ($[0] !== props)
    t0 = /* @__PURE__ */ jsx6(PopoverPrimitive2.Trigger, {
      ...props
    }), $[0] = props, $[1] = t0;
  else
    t0 = $[1];
  return t0;
}
function DefaultPopoverPopup(t0) {
  let $ = _c6(20);
  let children, className, props, t1, t2, t3, t4;
  if ($[0] !== t0)
    ({
      className,
      children,
      side: t1,
      align: t2,
      sideOffset: t3,
      alignOffset: t4,
      ...props
    } = t0), $[0] = t0, $[1] = children, $[2] = className, $[3] = props, $[4] = t1, $[5] = t2, $[6] = t3, $[7] = t4;
  else
    children = $[1], className = $[2], props = $[3], t1 = $[4], t2 = $[5], t3 = $[6], t4 = $[7];
  let side = t1 === undefined ? "bottom" : t1;
  let align = t2 === undefined ? "center" : t2;
  let sideOffset = t3 === undefined ? 4 : t3;
  let alignOffset = t4 === undefined ? 0 : t4;
  let t5;
  if ($[8] !== className)
    t5 = cn("folio-default-popover-popup", className), $[8] = className, $[9] = t5;
  else
    t5 = $[9];
  let t6;
  if ($[10] !== children || $[11] !== props || $[12] !== t5)
    t6 = /* @__PURE__ */ jsx6(PopoverPrimitive2.Popup, {
      className: t5,
      ...props,
      children
    }), $[10] = children, $[11] = props, $[12] = t5, $[13] = t6;
  else
    t6 = $[13];
  let t7;
  if ($[14] !== align || $[15] !== alignOffset || $[16] !== side || $[17] !== sideOffset || $[18] !== t6)
    t7 = /* @__PURE__ */ jsx6(PopoverPrimitive2.Portal, {
      children: /* @__PURE__ */ jsx6(PopoverPrimitive2.Positioner, {
        align,
        alignOffset,
        className: "folio-default-popover-positioner folio-root",
        side,
        sideOffset,
        children: t6
      })
    }), $[14] = align, $[15] = alignOffset, $[16] = side, $[17] = sideOffset, $[18] = t6, $[19] = t7;
  else
    t7 = $[19];
  return t7;
}
function DefaultPopoverClose(props) {
  let $ = _c6(2);
  let t0;
  if ($[0] !== props)
    t0 = /* @__PURE__ */ jsx6(PopoverPrimitive2.Close, {
      ...props
    }), $[0] = props, $[1] = t0;
  else
    t0 = $[1];
  return t0;
}
const DefaultPopover = {
  Root: DefaultPopoverRoot,
  Trigger: DefaultPopoverTrigger,
  Popup: DefaultPopoverPopup,
  Close: DefaultPopoverClose
};
// src/ui/defaults/select.tsx
import { Select as SelectPrimitive } from "@base-ui/react/select";
import { jsx as jsx7, jsxs as jsxs3 } from "react/jsx-runtime";
import { c as _c7 } from "react/compiler-runtime";
function DefaultSelectRoot(props) {
  let $ = _c7(2);
  let t0;
  if ($[0] !== props)
    t0 = /* @__PURE__ */ jsx7(SelectPrimitive.Root, {
      ...props
    }), $[0] = props, $[1] = t0;
  else
    t0 = $[1];
  return t0;
}
function DefaultSelectTrigger(t0) {
  let $ = _c7(13);
  let children, className, props, size;
  if ($[0] !== t0)
    ({
      className,
      children,
      size,
      ...props
    } = t0), $[0] = t0, $[1] = children, $[2] = className, $[3] = props, $[4] = size;
  else
    children = $[1], className = $[2], props = $[3], size = $[4];
  let t1;
  if ($[5] !== className)
    t1 = cn("folio-default-select-trigger", className), $[5] = className, $[6] = t1;
  else
    t1 = $[6];
  let t2;
  if ($[7] === __MEMO_CACHE_SENTINEL)
    t2 = /* @__PURE__ */ jsx7(SelectPrimitive.Icon, {
      className: "folio-default-select-icon",
      children: /* @__PURE__ */ jsx7("svg", {
        "aria-hidden": "true",
        fill: "none",
        height: "16",
        stroke: "currentColor",
        strokeLinecap: "round",
        strokeLinejoin: "round",
        strokeWidth: "2",
        viewBox: "0 0 24 24",
        width: "16",
        xmlns: "http://www.w3.org/2000/svg",
        children: /* @__PURE__ */ jsx7("path", {
          d: "m7 15 5 5 5-5M7 9l5-5 5 5"
        })
      })
    }), $[7] = t2;
  else
    t2 = $[7];
  let t3;
  if ($[8] !== children || $[9] !== props || $[10] !== size || $[11] !== t1)
    t3 = /* @__PURE__ */ jsxs3(SelectPrimitive.Trigger, {
      className: t1,
      "data-size": size,
      ...props,
      children: [
        children,
        t2
      ]
    }), $[8] = children, $[9] = props, $[10] = size, $[11] = t1, $[12] = t3;
  else
    t3 = $[12];
  return t3;
}
function DefaultSelectValue(t0) {
  let $ = _c7(8);
  let className, props;
  if ($[0] !== t0)
    ({
      className,
      ...props
    } = t0), $[0] = t0, $[1] = className, $[2] = props;
  else
    className = $[1], props = $[2];
  let t1;
  if ($[3] !== className)
    t1 = cn("folio-default-select-value", className), $[3] = className, $[4] = t1;
  else
    t1 = $[4];
  let t2;
  if ($[5] !== props || $[6] !== t1)
    t2 = /* @__PURE__ */ jsx7(SelectPrimitive.Value, {
      className: t1,
      ...props
    }), $[5] = props, $[6] = t1, $[7] = t2;
  else
    t2 = $[7];
  return t2;
}
function DefaultSelectPopup(t0) {
  let $ = _c7(12);
  let children, className, props;
  if ($[0] !== t0)
    ({
      className,
      children,
      ...props
    } = t0), $[0] = t0, $[1] = children, $[2] = className, $[3] = props;
  else
    children = $[1], className = $[2], props = $[3];
  let t1;
  if ($[4] !== className)
    t1 = cn("folio-default-select-popup", className), $[4] = className, $[5] = t1;
  else
    t1 = $[5];
  let t2;
  if ($[6] !== children)
    t2 = /* @__PURE__ */ jsx7(SelectPrimitive.List, {
      children
    }), $[6] = children, $[7] = t2;
  else
    t2 = $[7];
  let t3;
  if ($[8] !== props || $[9] !== t1 || $[10] !== t2)
    t3 = /* @__PURE__ */ jsx7(SelectPrimitive.Portal, {
      children: /* @__PURE__ */ jsx7(SelectPrimitive.Positioner, {
        align: "start",
        className: "folio-default-select-positioner folio-root",
        side: "bottom",
        sideOffset: 4,
        children: /* @__PURE__ */ jsx7(SelectPrimitive.Popup, {
          className: t1,
          ...props,
          children: t2
        })
      })
    }), $[8] = props, $[9] = t1, $[10] = t2, $[11] = t3;
  else
    t3 = $[11];
  return t3;
}
function DefaultSelectItem(t0) {
  let $ = _c7(12);
  let children, className, props;
  if ($[0] !== t0)
    ({
      className,
      children,
      ...props
    } = t0), $[0] = t0, $[1] = children, $[2] = className, $[3] = props;
  else
    children = $[1], className = $[2], props = $[3];
  let t1;
  if ($[4] !== className)
    t1 = cn("folio-default-select-item", className), $[4] = className, $[5] = t1;
  else
    t1 = $[5];
  let t2;
  if ($[6] !== children)
    t2 = /* @__PURE__ */ jsx7(SelectPrimitive.ItemText, {
      children
    }), $[6] = children, $[7] = t2;
  else
    t2 = $[7];
  let t3;
  if ($[8] !== props || $[9] !== t1 || $[10] !== t2)
    t3 = /* @__PURE__ */ jsx7(SelectPrimitive.Item, {
      className: t1,
      ...props,
      children: t2
    }), $[8] = props, $[9] = t1, $[10] = t2, $[11] = t3;
  else
    t3 = $[11];
  return t3;
}
const DefaultSelect = {
  Root: DefaultSelectRoot,
  Trigger: DefaultSelectTrigger,
  Value: DefaultSelectValue,
  Popup: DefaultSelectPopup,
  Item: DefaultSelectItem
};
export {
  DefaultCheckbox,
  DefaultColorPicker,
  DefaultDialog,
  DefaultInput,
  DefaultMenu,
  DefaultPopover,
  DefaultSelect
};
