import {
  __MEMO_CACHE_SENTINEL
} from "./chunk-39rhr2fe.js";

// src/components/ui/HorizontalRuler.tsx
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from "react";
import { useTranslations } from "use-intl";
import {
  clampRulerValue,
  createRulerControl,
  getHorizontalRulerBounds,
  HORIZONTAL_RULER_HEIGHT_PX
} from "@stll/folio-core/utils/rulerControl";
import {
  formatPx,
  pixelsToTwips,
  twipsToPixels
} from "@stll/folio-core/utils/units";
import { jsx, jsxs, Fragment } from "react/jsx-runtime";
import { c as _c } from "react/compiler-runtime";
function _temp(tick, i) {
  return /* @__PURE__ */ jsx(RulerTick, {
    tick
  }, i);
}
const DEFAULT_PAGE_WIDTH_TWIPS = 12240;
const DEFAULT_MARGIN_TWIPS = 1440;
const TWIPS_PER_INCH = 1440;
const TWIPS_PER_CM = 567;
const RULER_TEXT_COLOR = "var(--doc-text-muted)";
const RULER_TICK_COLOR = "var(--doc-text-subtle)";
const MARGIN_ZONE_COLOR = "var(--doc-shadow-subtle)";
const INDENT_COLOR = "var(--doc-primary)";
const INDENT_HOVER_COLOR = "var(--doc-primary-hover)";
const INDENT_ACTIVE_COLOR = "var(--doc-primary-hover)";
const TRI_SIZE = 5;
function resolveIndentColor(isDragging, isHovered) {
  if (isDragging)
    return INDENT_ACTIVE_COLOR;
  if (isHovered)
    return INDENT_HOVER_COLOR;
  return INDENT_COLOR;
}
function formatValueForTooltip(twips, unit) {
  if (unit === "inch") {
    return (twips / TWIPS_PER_INCH).toFixed(2) + '"';
  }
  return (twips / TWIPS_PER_CM).toFixed(1) + " cm";
}
function HorizontalRuler(t0) {
  let $ = _c(153);
  let { sectionProps, zoom: t1, editable: t2, onLeftMarginChange, onRightMarginChange, onFirstLineIndentChange, showFirstLineIndent: t3, firstLineIndent: t4, hangingIndent: t5, indentLeft: t6, indentRight: t7, onIndentLeftChange, onIndentRightChange, unit: t8, className: t9, style, tabStops, onTabStopRemove } = t0;
  let zoom = t1 === undefined ? 1 : t1;
  let editable = t2 === undefined ? false : t2;
  let showFirstLineIndent = t3 === undefined ? false : t3;
  let firstLineIndent = t4 === undefined ? 0 : t4;
  let hangingIndent = t5 === undefined ? false : t5;
  let indentLeft = t6 === undefined ? 0 : t6;
  let indentRight = t7 === undefined ? 0 : t7;
  let unit = t8 === undefined ? "inch" : t8;
  let className = t9 === undefined ? "" : t9;
  let t = useTranslations("folio");
  let [dragging, setDragging] = useState(null);
  let [hoveredMarker, setHoveredMarker] = useState(null);
  let [dragValue, setDragValue] = useState(null);
  let [dragPositionPx, setDragPositionPx] = useState(null);
  let rulerRef = useRef(null);
  let pageWidthTwips = sectionProps?.pageWidth ?? DEFAULT_PAGE_WIDTH_TWIPS;
  let leftMarginTwips = sectionProps?.marginLeft ?? DEFAULT_MARGIN_TWIPS;
  let rightMarginTwips = sectionProps?.marginRight ?? DEFAULT_MARGIN_TWIPS;
  let bounds, t10, t11, t12, t13, t14;
  if ($[0] !== editable || $[1] !== firstLineIndent || $[2] !== hangingIndent || $[3] !== indentLeft || $[4] !== indentRight || $[5] !== leftMarginTwips || $[6] !== onFirstLineIndentChange || $[7] !== onIndentLeftChange || $[8] !== onIndentRightChange || $[9] !== onLeftMarginChange || $[10] !== onRightMarginChange || $[11] !== pageWidthTwips || $[12] !== rightMarginTwips || $[13] !== unit)
    bounds = getHorizontalRulerBounds({
      pageWidth: pageWidthTwips,
      leftMargin: leftMarginTwips,
      rightMargin: rightMarginTwips,
      leftIndent: indentLeft,
      rightIndent: indentRight
    }), t10 = createRulerControl({
      value: leftMarginTwips,
      ...bounds.leftMargin,
      unit,
      onChange: editable ? onLeftMarginChange : undefined
    }), t11 = createRulerControl({
      value: rightMarginTwips,
      ...bounds.rightMargin,
      unit,
      onChange: editable ? onRightMarginChange : undefined
    }), t12 = createRulerControl({
      value: hangingIndent ? -firstLineIndent : firstLineIndent,
      ...bounds.firstLineIndent,
      unit,
      onChange: editable ? onFirstLineIndentChange : undefined
    }), t13 = createRulerControl({
      value: indentLeft,
      ...bounds.leftIndent,
      unit,
      onChange: editable ? onIndentLeftChange : undefined
    }), t14 = createRulerControl({
      value: indentRight,
      ...bounds.rightIndent,
      unit,
      onChange: editable ? onIndentRightChange : undefined
    }), $[0] = editable, $[1] = firstLineIndent, $[2] = hangingIndent, $[3] = indentLeft, $[4] = indentRight, $[5] = leftMarginTwips, $[6] = onFirstLineIndentChange, $[7] = onIndentLeftChange, $[8] = onIndentRightChange, $[9] = onLeftMarginChange, $[10] = onRightMarginChange, $[11] = pageWidthTwips, $[12] = rightMarginTwips, $[13] = unit, $[14] = bounds, $[15] = t10, $[16] = t11, $[17] = t12, $[18] = t13, $[19] = t14;
  else
    bounds = $[14], t10 = $[15], t11 = $[16], t12 = $[17], t13 = $[18], t14 = $[19];
  let t15;
  if ($[20] !== t10 || $[21] !== t11 || $[22] !== t12 || $[23] !== t13 || $[24] !== t14)
    t15 = {
      leftMargin: t10,
      rightMargin: t11,
      firstLineIndent: t12,
      leftIndent: t13,
      rightIndent: t14
    }, $[20] = t10, $[21] = t11, $[22] = t12, $[23] = t13, $[24] = t14, $[25] = t15;
  else
    t15 = $[25];
  let controls = t15;
  let pageWidthPx = twipsToPixels(pageWidthTwips) * zoom;
  let leftMarginPx = twipsToPixels(leftMarginTwips) * zoom;
  let rightMarginPx = twipsToPixels(rightMarginTwips) * zoom;
  let indentLeftPx = twipsToPixels(indentLeft) * zoom;
  let indentRightPx = twipsToPixels(indentRight) * zoom;
  let effectiveFirstLineIndent = hangingIndent ? -firstLineIndent : firstLineIndent;
  let firstLineIndentPx = twipsToPixels(effectiveFirstLineIndent) * zoom;
  let leftIndentPosPx = leftMarginPx + indentLeftPx;
  let rightIndentPosPx = pageWidthPx - rightMarginPx - indentRightPx;
  let firstLinePosPx = leftMarginPx + indentLeftPx + firstLineIndentPx;
  let t16;
  if ($[26] !== bounds || $[27] !== dragging || $[28] !== indentLeft || $[29] !== indentRight || $[30] !== leftMarginTwips || $[31] !== onFirstLineIndentChange || $[32] !== onIndentLeftChange || $[33] !== onIndentRightChange || $[34] !== onLeftMarginChange || $[35] !== onRightMarginChange || $[36] !== pageWidthTwips || $[37] !== rightMarginTwips || $[38] !== zoom)
    t16 = {
      dragging,
      zoom,
      pageWidthTwips,
      leftMarginTwips,
      rightMarginTwips,
      bounds,
      indentLeft,
      indentRight,
      onLeftMarginChange,
      onRightMarginChange,
      onFirstLineIndentChange,
      onIndentLeftChange,
      onIndentRightChange
    }, $[26] = bounds, $[27] = dragging, $[28] = indentLeft, $[29] = indentRight, $[30] = leftMarginTwips, $[31] = onFirstLineIndentChange, $[32] = onIndentLeftChange, $[33] = onIndentRightChange, $[34] = onLeftMarginChange, $[35] = onRightMarginChange, $[36] = pageWidthTwips, $[37] = rightMarginTwips, $[38] = zoom, $[39] = t16;
  else
    t16 = $[39];
  let dragParams = t16;
  let dragParamsRef = useRef(dragParams);
  let t17;
  if ($[40] !== dragParams)
    t17 = () => {
      dragParamsRef.current = dragParams;
    }, $[40] = dragParams, $[41] = t17;
  else
    t17 = $[41];
  useLayoutEffect(t17);
  let t18;
  if ($[42] !== editable)
    t18 = (e, marker) => {
      if (!editable) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      setDragging(marker);
    }, $[42] = editable, $[43] = t18;
  else
    t18 = $[43];
  let handleDragStart = t18;
  let t19;
  if ($[44] === __MEMO_CACHE_SENTINEL)
    t19 = (e_0) => {
      let params = dragParamsRef.current;
      if (!params.dragging || !rulerRef.current) {
        return;
      }
      let rect = rulerRef.current.getBoundingClientRect();
      let x = e_0.clientX - rect.left;
      setDragPositionPx(x);
      let positionTwips = pixelsToTwips(x / params.zoom);
      if (params.dragging === "leftMargin") {
        let rounded = clampRulerValue(positionTwips, params.bounds.leftMargin);
        setDragValue(rounded);
        params.onLeftMarginChange?.(rounded);
      } else if (params.dragging === "rightMargin") {
        let fromRight = params.pageWidthTwips - positionTwips;
        let rounded_0 = clampRulerValue(fromRight, params.bounds.rightMargin);
        setDragValue(rounded_0);
        params.onRightMarginChange?.(rounded_0);
      } else if (params.dragging === "firstLineIndent") {
        let base = params.leftMarginTwips + params.indentLeft;
        let indentFromBase = positionTwips - base;
        let rounded_1 = clampRulerValue(indentFromBase, params.bounds.firstLineIndent);
        setDragValue(rounded_1);
        params.onFirstLineIndentChange?.(rounded_1);
      } else if (params.dragging === "leftIndent") {
        let indentFromMargin = positionTwips - params.leftMarginTwips;
        let rounded_2 = clampRulerValue(indentFromMargin, params.bounds.leftIndent);
        setDragValue(rounded_2);
        params.onIndentLeftChange?.(rounded_2);
      } else if (params.dragging === "rightIndent") {
        let rightEdge = params.pageWidthTwips - params.rightMarginTwips;
        let indentFromRight = rightEdge - positionTwips;
        let rounded_3 = clampRulerValue(indentFromRight, params.bounds.rightIndent);
        setDragValue(rounded_3);
        params.onIndentRightChange?.(rounded_3);
      }
    }, $[44] = t19;
  else
    t19 = $[44];
  let handleDrag = t19;
  let t20;
  if ($[45] === __MEMO_CACHE_SENTINEL)
    t20 = () => {
      setDragging(null);
      setDragValue(null);
      setDragPositionPx(null);
    }, $[45] = t20;
  else
    t20 = $[45];
  let handleDragEnd = t20;
  let t21, t22;
  if ($[46] !== dragging)
    t21 = () => {
      if (dragging) {
        document.addEventListener("mousemove", handleDrag);
        document.addEventListener("mouseup", handleDragEnd);
        return () => {
          document.removeEventListener("mousemove", handleDrag);
          document.removeEventListener("mouseup", handleDragEnd);
        };
      }
    }, t22 = [
      dragging,
      handleDrag,
      handleDragEnd
    ], $[46] = dragging, $[47] = t21, $[48] = t22;
  else
    t21 = $[47], t22 = $[48];
  useEffect(t21, t22);
  let t23;
  if ($[49] !== pageWidthTwips || $[50] !== unit || $[51] !== zoom)
    t23 = generateTicks(pageWidthTwips, zoom, unit), $[49] = pageWidthTwips, $[50] = unit, $[51] = zoom, $[52] = t23;
  else
    t23 = $[52];
  let ticks = t23;
  const t24 = `docx-horizontal-ruler ${className}`;
  let t25;
  if ($[53] !== pageWidthPx)
    t25 = formatPx(pageWidthPx), $[53] = pageWidthPx, $[54] = t25;
  else
    t25 = $[54];
  const t26 = dragging ? "ew-resize" : "default";
  let t27;
  if ($[55] !== style || $[56] !== t25 || $[57] !== t26)
    t27 = {
      position: "relative",
      width: t25,
      height: HORIZONTAL_RULER_HEIGHT_PX,
      backgroundColor: "transparent",
      overflow: "visible",
      userSelect: "none",
      cursor: t26,
      ...style
    }, $[55] = style, $[56] = t25, $[57] = t26, $[58] = t27;
  else
    t27 = $[58];
  let t28;
  if ($[59] !== t)
    t28 = t("ruler.horizontal"), $[59] = t, $[60] = t28;
  else
    t28 = $[60];
  const t29 = controls.leftMargin.attributes;
  let t30;
  if ($[61] !== controls.leftMargin.attributes.role || $[62] !== t)
    t30 = controls.leftMargin.attributes.role ? `${t("dialogs.pageSetup.margins")}: ${t("dialogs.pageSetup.left")}` : undefined, $[61] = controls.leftMargin.attributes.role, $[62] = t, $[63] = t30;
  else
    t30 = $[63];
  const t31 = controls.leftMargin.attributes.role ? "horizontal" : undefined;
  const t32 = controls.leftMargin.onKeyDown;
  let t33;
  if ($[64] !== leftMarginPx)
    t33 = formatPx(leftMarginPx), $[64] = leftMarginPx, $[65] = t33;
  else
    t33 = $[65];
  const t34 = editable ? "ew-resize" : "default";
  let t35;
  if ($[66] !== t33 || $[67] !== t34)
    t35 = {
      position: "absolute",
      top: 0,
      left: 0,
      width: t33,
      height: HORIZONTAL_RULER_HEIGHT_PX,
      backgroundColor: MARGIN_ZONE_COLOR,
      borderRight: "1px solid var(--doc-shadow-subtle)",
      cursor: t34,
      zIndex: 1
    }, $[66] = t33, $[67] = t34, $[68] = t35;
  else
    t35 = $[68];
  let t36;
  if ($[69] !== editable || $[70] !== handleDragStart || $[71] !== onLeftMarginChange)
    t36 = editable && onLeftMarginChange ? (e_1) => handleDragStart(e_1, "leftMargin") : undefined, $[69] = editable, $[70] = handleDragStart, $[71] = onLeftMarginChange, $[72] = t36;
  else
    t36 = $[72];
  let t37;
  if ($[73] !== controls.leftMargin.attributes || $[74] !== controls.leftMargin.onKeyDown || $[75] !== t30 || $[76] !== t31 || $[77] !== t35 || $[78] !== t36)
    t37 = /* @__PURE__ */ jsx("div", {
      ...t29,
      "aria-label": t30,
      "aria-orientation": t31,
      onKeyDown: t32,
      style: t35,
      onMouseDown: t36
    }), $[73] = controls.leftMargin.attributes, $[74] = controls.leftMargin.onKeyDown, $[75] = t30, $[76] = t31, $[77] = t35, $[78] = t36, $[79] = t37;
  else
    t37 = $[79];
  const t38 = controls.rightMargin.attributes;
  let t39;
  if ($[80] !== controls.rightMargin.attributes.role || $[81] !== t)
    t39 = controls.rightMargin.attributes.role ? `${t("dialogs.pageSetup.margins")}: ${t("dialogs.pageSetup.right")}` : undefined, $[80] = controls.rightMargin.attributes.role, $[81] = t, $[82] = t39;
  else
    t39 = $[82];
  const t40 = controls.rightMargin.attributes.role ? "horizontal" : undefined;
  const t41 = controls.rightMargin.onKeyDown;
  let t42;
  if ($[83] !== rightMarginPx)
    t42 = formatPx(rightMarginPx), $[83] = rightMarginPx, $[84] = t42;
  else
    t42 = $[84];
  const t43 = editable ? "ew-resize" : "default";
  let t44;
  if ($[85] !== t42 || $[86] !== t43)
    t44 = {
      position: "absolute",
      top: 0,
      right: 0,
      width: t42,
      height: HORIZONTAL_RULER_HEIGHT_PX,
      backgroundColor: MARGIN_ZONE_COLOR,
      borderLeft: "1px solid var(--doc-shadow-subtle)",
      cursor: t43,
      zIndex: 1
    }, $[85] = t42, $[86] = t43, $[87] = t44;
  else
    t44 = $[87];
  let t45;
  if ($[88] !== editable || $[89] !== handleDragStart || $[90] !== onRightMarginChange)
    t45 = editable && onRightMarginChange ? (e_2) => handleDragStart(e_2, "rightMargin") : undefined, $[88] = editable, $[89] = handleDragStart, $[90] = onRightMarginChange, $[91] = t45;
  else
    t45 = $[91];
  let t46;
  if ($[92] !== controls.rightMargin.attributes || $[93] !== controls.rightMargin.onKeyDown || $[94] !== t39 || $[95] !== t40 || $[96] !== t44 || $[97] !== t45)
    t46 = /* @__PURE__ */ jsx("div", {
      ...t38,
      "aria-label": t39,
      "aria-orientation": t40,
      onKeyDown: t41,
      style: t44,
      onMouseDown: t45
    }), $[92] = controls.rightMargin.attributes, $[93] = controls.rightMargin.onKeyDown, $[94] = t39, $[95] = t40, $[96] = t44, $[97] = t45, $[98] = t46;
  else
    t46 = $[98];
  let t47;
  if ($[99] === __MEMO_CACHE_SENTINEL)
    t47 = {
      position: "absolute",
      inset: 0,
      pointerEvents: "none"
    }, $[99] = t47;
  else
    t47 = $[99];
  let t48;
  if ($[100] !== ticks)
    t48 = ticks.map(_temp), $[100] = ticks, $[101] = t48;
  else
    t48 = $[101];
  let t49;
  if ($[102] !== t48)
    t49 = /* @__PURE__ */ jsx("div", {
      style: t47,
      children: t48
    }), $[102] = t48, $[103] = t49;
  else
    t49 = $[103];
  let t50;
  if ($[104] !== controls.firstLineIndent || $[105] !== dragging || $[106] !== editable || $[107] !== firstLinePosPx || $[108] !== handleDragStart || $[109] !== hoveredMarker || $[110] !== showFirstLineIndent || $[111] !== t)
    t50 = showFirstLineIndent && /* @__PURE__ */ jsx(IndentTriangle, {
      direction: "down",
      positionPx: firstLinePosPx,
      editable,
      isDragging: dragging === "firstLineIndent",
      isHovered: hoveredMarker === "firstLineIndent",
      marker: "firstLineIndent",
      control: controls.firstLineIndent,
      onDragStart: handleDragStart,
      onHoverChange: setHoveredMarker,
      label: t("ruler.firstLineIndent")
    }), $[104] = controls.firstLineIndent, $[105] = dragging, $[106] = editable, $[107] = firstLinePosPx, $[108] = handleDragStart, $[109] = hoveredMarker, $[110] = showFirstLineIndent, $[111] = t, $[112] = t50;
  else
    t50 = $[112];
  let t51;
  if ($[113] !== controls.leftIndent || $[114] !== dragging || $[115] !== editable || $[116] !== handleDragStart || $[117] !== hoveredMarker || $[118] !== leftIndentPosPx || $[119] !== onIndentLeftChange || $[120] !== t)
    t51 = editable && onIndentLeftChange && /* @__PURE__ */ jsx(IndentTriangle, {
      direction: "up",
      positionPx: leftIndentPosPx,
      editable,
      isDragging: dragging === "leftIndent",
      isHovered: hoveredMarker === "leftIndent",
      marker: "leftIndent",
      control: controls.leftIndent,
      onDragStart: handleDragStart,
      onHoverChange: setHoveredMarker,
      label: t("ruler.leftIndent")
    }), $[113] = controls.leftIndent, $[114] = dragging, $[115] = editable, $[116] = handleDragStart, $[117] = hoveredMarker, $[118] = leftIndentPosPx, $[119] = onIndentLeftChange, $[120] = t, $[121] = t51;
  else
    t51 = $[121];
  let t52;
  if ($[122] !== controls.rightIndent || $[123] !== dragging || $[124] !== editable || $[125] !== handleDragStart || $[126] !== hoveredMarker || $[127] !== onIndentRightChange || $[128] !== rightIndentPosPx || $[129] !== t)
    t52 = editable && onIndentRightChange && /* @__PURE__ */ jsx(IndentTriangle, {
      direction: "down",
      positionPx: rightIndentPosPx,
      editable,
      isDragging: dragging === "rightIndent",
      isHovered: hoveredMarker === "rightIndent",
      marker: "rightIndent",
      control: controls.rightIndent,
      onDragStart: handleDragStart,
      onHoverChange: setHoveredMarker,
      label: t("ruler.rightIndent")
    }), $[122] = controls.rightIndent, $[123] = dragging, $[124] = editable, $[125] = handleDragStart, $[126] = hoveredMarker, $[127] = onIndentRightChange, $[128] = rightIndentPosPx, $[129] = t, $[130] = t52;
  else
    t52 = $[130];
  let t53;
  if ($[131] !== leftMarginTwips || $[132] !== onTabStopRemove || $[133] !== tabStops || $[134] !== zoom)
    t53 = tabStops?.map((tab) => /* @__PURE__ */ jsx(TabStopMarker, {
      tabStop: tab,
      positionPx: twipsToPixels(leftMarginTwips + tab.position) * zoom,
      onRemove: onTabStopRemove
    }, tab.position)), $[131] = leftMarginTwips, $[132] = onTabStopRemove, $[133] = tabStops, $[134] = zoom, $[135] = t53;
  else
    t53 = $[135];
  let t54;
  if ($[136] !== dragPositionPx || $[137] !== dragValue || $[138] !== dragging || $[139] !== unit)
    t54 = dragging && dragValue !== null && dragPositionPx !== null && /* @__PURE__ */ jsx(DragTooltip, {
      value: formatValueForTooltip(dragValue, unit),
      positionPx: dragPositionPx
    }), $[136] = dragPositionPx, $[137] = dragValue, $[138] = dragging, $[139] = unit, $[140] = t54;
  else
    t54 = $[140];
  let t55;
  if ($[141] !== t24 || $[142] !== t27 || $[143] !== t28 || $[144] !== t37 || $[145] !== t46 || $[146] !== t49 || $[147] !== t50 || $[148] !== t51 || $[149] !== t52 || $[150] !== t53 || $[151] !== t54)
    t55 = /* @__PURE__ */ jsxs("div", {
      ref: rulerRef,
      className: t24,
      style: t27,
      role: "group",
      "aria-label": t28,
      children: [
        t37,
        t46,
        t49,
        t50,
        t51,
        t52,
        t53,
        t54
      ]
    }), $[141] = t24, $[142] = t27, $[143] = t28, $[144] = t37, $[145] = t46, $[146] = t49, $[147] = t50, $[148] = t51, $[149] = t52, $[150] = t53, $[151] = t54, $[152] = t55;
  else
    t55 = $[152];
  return t55;
}
function RulerTick(t0) {
  let $ = _c(11);
  let { tick } = t0;
  let t1;
  if ($[0] !== tick.position)
    t1 = formatPx(tick.position), $[0] = tick.position, $[1] = t1;
  else
    t1 = $[1];
  let t2;
  if ($[2] !== t1 || $[3] !== tick.height)
    t2 = /* @__PURE__ */ jsx("div", {
      style: {
        position: "absolute",
        left: t1,
        bottom: 0,
        width: 1,
        height: tick.height,
        backgroundColor: RULER_TICK_COLOR
      }
    }), $[2] = t1, $[3] = tick.height, $[4] = t2;
  else
    t2 = $[4];
  let t3;
  if ($[5] !== tick.label || $[6] !== tick.position)
    t3 = tick.label && /* @__PURE__ */ jsx("div", {
      style: {
        position: "absolute",
        left: formatPx(tick.position),
        top: 3,
        transform: "translateX(-50%)",
        fontSize: "9px",
        color: RULER_TEXT_COLOR,
        fontFamily: "sans-serif",
        whiteSpace: "nowrap"
      },
      children: tick.label
    }), $[5] = tick.label, $[6] = tick.position, $[7] = t3;
  else
    t3 = $[7];
  let t4;
  if ($[8] !== t2 || $[9] !== t3)
    t4 = /* @__PURE__ */ jsxs(Fragment, {
      children: [
        t2,
        t3
      ]
    }), $[8] = t2, $[9] = t3, $[10] = t4;
  else
    t4 = $[10];
  return t4;
}
function IndentTriangle(t0) {
  let $ = _c(35);
  let { direction, positionPx, editable, isDragging, isHovered, marker, onDragStart, onHoverChange, label, control } = t0;
  let t1;
  if ($[0] !== isDragging || $[1] !== isHovered)
    t1 = resolveIndentColor(isDragging, isHovered), $[0] = isDragging, $[1] = isHovered, $[2] = t1;
  else
    t1 = $[2];
  let color = t1;
  let triHeight = Math.round(TRI_SIZE * 1.6);
  let t2;
  if ($[3] !== marker || $[4] !== onHoverChange)
    t2 = () => onHoverChange(marker), $[3] = marker, $[4] = onHoverChange, $[5] = t2;
  else
    t2 = $[5];
  let handleMouseEnter = t2;
  let t3;
  if ($[6] !== onHoverChange)
    t3 = () => onHoverChange(null), $[6] = onHoverChange, $[7] = t3;
  else
    t3 = $[7];
  let handleMouseLeave = t3;
  let t4;
  if ($[8] !== marker || $[9] !== onDragStart)
    t4 = (event) => onDragStart(event, marker), $[8] = marker, $[9] = onDragStart, $[10] = t4;
  else
    t4 = $[10];
  let handleMouseDown = t4;
  const t5 = positionPx - TRI_SIZE;
  let t6;
  if ($[11] !== t5)
    t6 = formatPx(t5), $[11] = t5, $[12] = t6;
  else
    t6 = $[12];
  const t7 = editable ? "ew-resize" : "default";
  const t8 = isDragging ? 10 : 4;
  let t9;
  if ($[13] !== direction)
    t9 = direction === "down" ? {
      top: 0
    } : {
      bottom: 0
    }, $[13] = direction, $[14] = t9;
  else
    t9 = $[14];
  let t10;
  if ($[15] !== t6 || $[16] !== t7 || $[17] !== t8 || $[18] !== t9)
    t10 = {
      position: "absolute",
      left: t6,
      width: TRI_SIZE * 2,
      height: triHeight + 2,
      cursor: t7,
      zIndex: t8,
      ...t9
    }, $[15] = t6, $[16] = t7, $[17] = t8, $[18] = t9, $[19] = t10;
  else
    t10 = $[19];
  let containerStyle = t10;
  let t11;
  if ($[20] !== color || $[21] !== direction)
    t11 = direction === "down" ? {
      position: "absolute",
      top: 1,
      left: 0,
      width: 0,
      height: 0,
      borderLeft: `${TRI_SIZE}px solid transparent`,
      borderRight: `${TRI_SIZE}px solid transparent`,
      borderTop: `${triHeight}px solid ${color}`,
      transition: "border-top-color 0.1s"
    } : {
      position: "absolute",
      bottom: 1,
      left: 0,
      width: 0,
      height: 0,
      borderLeft: `${TRI_SIZE}px solid transparent`,
      borderRight: `${TRI_SIZE}px solid transparent`,
      borderBottom: `${triHeight}px solid ${color}`,
      transition: "border-bottom-color 0.1s"
    }, $[20] = color, $[21] = direction, $[22] = t11;
  else
    t11 = $[22];
  let triangleStyle = t11;
  const t12 = control.attributes.role ? label : undefined;
  const t13 = control.attributes.role ? "horizontal" : undefined;
  let t14;
  if ($[23] !== triangleStyle)
    t14 = /* @__PURE__ */ jsx("div", {
      style: triangleStyle
    }), $[23] = triangleStyle, $[24] = t14;
  else
    t14 = $[24];
  let t15;
  if ($[25] !== containerStyle || $[26] !== control.attributes || $[27] !== control.onKeyDown || $[28] !== handleMouseDown || $[29] !== handleMouseEnter || $[30] !== handleMouseLeave || $[31] !== t12 || $[32] !== t13 || $[33] !== t14)
    t15 = /* @__PURE__ */ jsx("div", {
      className: "docx-ruler-indent",
      style: containerStyle,
      onMouseEnter: handleMouseEnter,
      onMouseLeave: handleMouseLeave,
      onMouseDown: handleMouseDown,
      ...control.attributes,
      onKeyDown: control.onKeyDown,
      "aria-label": t12,
      "aria-orientation": t13,
      children: t14
    }), $[25] = containerStyle, $[26] = control.attributes, $[27] = control.onKeyDown, $[28] = handleMouseDown, $[29] = handleMouseEnter, $[30] = handleMouseLeave, $[31] = t12, $[32] = t13, $[33] = t14, $[34] = t15;
  else
    t15 = $[34];
  return t15;
}
function DragTooltip(t0) {
  let $ = _c(7);
  let { value, positionPx } = t0;
  let t1;
  if ($[0] !== positionPx)
    t1 = formatPx(positionPx), $[0] = positionPx, $[1] = t1;
  else
    t1 = $[1];
  let t2;
  if ($[2] !== t1)
    t2 = {
      position: "absolute",
      left: t1,
      top: -22,
      transform: "translateX(-50%)",
      backgroundColor: "var(--doc-text)",
      color: "var(--doc-on-primary)",
      fontSize: "10px",
      fontFamily: "sans-serif",
      padding: "2px 6px",
      borderRadius: 3,
      whiteSpace: "nowrap",
      pointerEvents: "none",
      zIndex: 20
    }, $[2] = t1, $[3] = t2;
  else
    t2 = $[3];
  let t3;
  if ($[4] !== t2 || $[5] !== value)
    t3 = /* @__PURE__ */ jsx("div", {
      style: t2,
      children: value
    }), $[4] = t2, $[5] = value, $[6] = t3;
  else
    t3 = $[6];
  return t3;
}
const TAB_SYMBOLS = {
  left: "L",
  center: "C",
  right: "R",
  decimal: "D",
  bar: "|"
};
function TabStopMarker(t0) {
  let $ = _c(14);
  let { tabStop, positionPx, onRemove } = t0;
  let t1;
  if ($[0] !== onRemove || $[1] !== tabStop.position)
    t1 = (event) => {
      event.stopPropagation();
      onRemove?.(tabStop.position);
    }, $[0] = onRemove, $[1] = tabStop.position, $[2] = t1;
  else
    t1 = $[2];
  let handleDoubleClick = t1;
  const t2 = positionPx - 5;
  let t3;
  if ($[3] !== t2)
    t3 = formatPx(t2), $[3] = t2, $[4] = t3;
  else
    t3 = $[4];
  let t4;
  if ($[5] !== t3)
    t4 = {
      position: "absolute",
      left: t3,
      bottom: 0,
      width: 10,
      height: 12,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontSize: 8,
      fontWeight: 700,
      color: "var(--doc-text-muted)",
      cursor: "pointer",
      userSelect: "none"
    }, $[5] = t3, $[6] = t4;
  else
    t4 = $[6];
  const t5 = tabStop.alignment;
  const t6 = tabStop.position / 1440;
  let t7;
  if ($[7] !== t6)
    t7 = t6.toFixed(2), $[7] = t6, $[8] = t7;
  else
    t7 = $[8];
  const t8 = `${t5} tab at ${t7}"`;
  const t9 = TAB_SYMBOLS[tabStop.alignment] || "L";
  let t10;
  if ($[9] !== handleDoubleClick || $[10] !== t4 || $[11] !== t8 || $[12] !== t9)
    t10 = /* @__PURE__ */ jsx("div", {
      style: t4,
      onDoubleClick: handleDoubleClick,
      title: t8,
      children: t9
    }), $[9] = handleDoubleClick, $[10] = t4, $[11] = t8, $[12] = t9, $[13] = t10;
  else
    t10 = $[13];
  return t10;
}
function generateTicks(pageWidthTwips, zoom, unit) {
  const ticks = [];
  if (unit === "inch") {
    const eighthInchTwips = TWIPS_PER_INCH / 8;
    const totalEighths = Math.ceil(pageWidthTwips / eighthInchTwips);
    for (let i = 0;i <= totalEighths; i++) {
      const twipsPos = i * eighthInchTwips;
      if (twipsPos > pageWidthTwips)
        break;
      const pxPos = twipsToPixels(twipsPos) * zoom;
      if (i % 8 === 0) {
        ticks.push({
          position: pxPos,
          height: 10,
          label: i / 8 > 0 ? String(i / 8) : undefined
        });
      } else if (i % 4 === 0) {
        ticks.push({ position: pxPos, height: 6 });
      } else if (i % 2 === 0) {
        ticks.push({ position: pxPos, height: 4 });
      } else {
        ticks.push({ position: pxPos, height: 2 });
      }
    }
  } else {
    const mmTwips = TWIPS_PER_CM / 10;
    const totalMm = Math.ceil(pageWidthTwips / mmTwips);
    for (let i = 0;i <= totalMm; i++) {
      const twipsPos = i * mmTwips;
      if (twipsPos > pageWidthTwips)
        break;
      const pxPos = twipsToPixels(twipsPos) * zoom;
      if (i % 10 === 0) {
        ticks.push({
          position: pxPos,
          height: 10,
          label: i / 10 > 0 ? String(i / 10) : undefined
        });
      } else if (i % 5 === 0) {
        ticks.push({ position: pxPos, height: 6 });
      } else {
        ticks.push({ position: pxPos, height: 3 });
      }
    }
  }
  return ticks;
}
export {
  HorizontalRuler
};
