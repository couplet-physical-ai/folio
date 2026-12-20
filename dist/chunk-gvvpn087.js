import {
  __MEMO_CACHE_SENTINEL
} from "./chunk-39rhr2fe.js";

// src/components/ui/VerticalRuler.tsx
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";
import { useTranslations } from "use-intl";
import {
  clampRulerValue,
  createRulerControl,
  getVerticalRulerBounds
} from "@stll/folio-core/utils/rulerControl";
import {
  formatPx,
  pixelsToTwips,
  twipsToPixels
} from "@stll/folio-core/utils/units";
import { jsx, jsxs, Fragment } from "react/jsx-runtime";
import { c as _c } from "react/compiler-runtime";
function _temp(tick, index) {
  return /* @__PURE__ */ jsx(VerticalTick, {
    tick
  }, index);
}
const DEFAULT_PAGE_HEIGHT_TWIPS = 15840;
const DEFAULT_MARGIN_TWIPS = 1440;
const TWIPS_PER_INCH = 1440;
const TWIPS_PER_CM = 567;
const RULER_WIDTH = 20;
const RULER_TEXT_COLOR = "var(--doc-text-muted)";
const RULER_TICK_COLOR = "var(--doc-text-subtle)";
const MARKER_COLOR = "var(--doc-primary)";
const MARKER_HOVER_COLOR = "var(--doc-primary)";
const MARKER_ACTIVE_COLOR = "var(--doc-primary-hover)";
function resolveMarkerColor(isDragging, isHovered) {
  if (isDragging)
    return MARKER_ACTIVE_COLOR;
  if (isHovered)
    return MARKER_HOVER_COLOR;
  return MARKER_COLOR;
}
function VerticalRuler(t0) {
  let $ = _c(72);
  let { sectionProps, zoom: t1, editable: t2, onTopMarginChange, onBottomMarginChange, unit: t3, className: t4, style } = t0;
  let zoom = t1 === undefined ? 1 : t1;
  let editable = t2 === undefined ? false : t2;
  let unit = t3 === undefined ? "inch" : t3;
  let className = t4 === undefined ? "" : t4;
  let t = useTranslations("folio");
  let [dragging, setDragging] = useState(null);
  let [hoveredMarker, setHoveredMarker] = useState(null);
  let rulerRef = useRef(null);
  let pageHeightTwips = sectionProps?.pageHeight ?? DEFAULT_PAGE_HEIGHT_TWIPS;
  let topMarginTwips = sectionProps?.marginTop ?? DEFAULT_MARGIN_TWIPS;
  let bottomMarginTwips = sectionProps?.marginBottom ?? DEFAULT_MARGIN_TWIPS;
  let t5, t6;
  if ($[0] !== bottomMarginTwips || $[1] !== editable || $[2] !== onBottomMarginChange || $[3] !== onTopMarginChange || $[4] !== pageHeightTwips || $[5] !== topMarginTwips || $[6] !== unit) {
    let bounds = getVerticalRulerBounds({
      pageHeight: pageHeightTwips,
      topMargin: topMarginTwips,
      bottomMargin: bottomMarginTwips
    });
    t5 = createRulerControl({
      value: topMarginTwips,
      ...bounds.topMargin,
      unit,
      onChange: editable ? onTopMarginChange : undefined
    });
    t6 = createRulerControl({
      value: bottomMarginTwips,
      ...bounds.bottomMargin,
      unit,
      onChange: editable ? onBottomMarginChange : undefined
    });
    $[0] = bottomMarginTwips, $[1] = editable, $[2] = onBottomMarginChange, $[3] = onTopMarginChange, $[4] = pageHeightTwips, $[5] = topMarginTwips, $[6] = unit, $[7] = t5, $[8] = t6;
  } else
    t5 = $[7], t6 = $[8];
  let t7;
  if ($[9] !== t5 || $[10] !== t6)
    t7 = {
      topMargin: t5,
      bottomMargin: t6
    }, $[9] = t5, $[10] = t6, $[11] = t7;
  else
    t7 = $[11];
  let controls = t7;
  let pageHeightPx = twipsToPixels(pageHeightTwips) * zoom;
  let topMarginPx = twipsToPixels(topMarginTwips) * zoom;
  let bottomMarginPx = twipsToPixels(bottomMarginTwips) * zoom;
  let t8;
  if ($[12] !== bottomMarginTwips || $[13] !== pageHeightTwips || $[14] !== topMarginTwips)
    t8 = getVerticalRulerBounds({
      pageHeight: pageHeightTwips,
      topMargin: topMarginTwips,
      bottomMargin: bottomMarginTwips
    }), $[12] = bottomMarginTwips, $[13] = pageHeightTwips, $[14] = topMarginTwips, $[15] = t8;
  else
    t8 = $[15];
  let t9;
  if ($[16] !== dragging || $[17] !== onBottomMarginChange || $[18] !== onTopMarginChange || $[19] !== pageHeightTwips || $[20] !== t8 || $[21] !== topMarginTwips || $[22] !== zoom)
    t9 = {
      dragging,
      zoom,
      pageHeightTwips,
      topMarginTwips,
      bounds: t8,
      onTopMarginChange,
      onBottomMarginChange
    }, $[16] = dragging, $[17] = onBottomMarginChange, $[18] = onTopMarginChange, $[19] = pageHeightTwips, $[20] = t8, $[21] = topMarginTwips, $[22] = zoom, $[23] = t9;
  else
    t9 = $[23];
  let dragParams = t9;
  let dragParamsRef = useRef(dragParams);
  let t10, t11;
  if ($[24] !== dragParams)
    t10 = () => {
      dragParamsRef.current = dragParams;
    }, t11 = [
      dragParams
    ], $[24] = dragParams, $[25] = t10, $[26] = t11;
  else
    t10 = $[25], t11 = $[26];
  useEffect(t10, t11);
  let t12;
  if ($[27] !== editable)
    t12 = (e, marker) => {
      if (!editable) {
        return;
      }
      e.preventDefault();
      setDragging(marker);
    }, $[27] = editable, $[28] = t12;
  else
    t12 = $[28];
  let handleDragStart = t12;
  let t13;
  if ($[29] === __MEMO_CACHE_SENTINEL)
    t13 = (e_0) => {
      let params = dragParamsRef.current;
      if (!params.dragging || !rulerRef.current) {
        return;
      }
      let rect = rulerRef.current.getBoundingClientRect();
      let y = e_0.clientY - rect.top;
      let positionTwips = pixelsToTwips(y / params.zoom);
      if (params.dragging === "topMargin")
        params.onTopMarginChange?.(clampRulerValue(positionTwips, params.bounds.topMargin));
      else if (params.dragging === "bottomMargin") {
        let fromBottom = params.pageHeightTwips - positionTwips;
        params.onBottomMarginChange?.(clampRulerValue(fromBottom, params.bounds.bottomMargin));
      }
    }, $[29] = t13;
  else
    t13 = $[29];
  let handleDrag = t13;
  let t14;
  if ($[30] === __MEMO_CACHE_SENTINEL)
    t14 = () => {
      setDragging(null);
    }, $[30] = t14;
  else
    t14 = $[30];
  let handleDragEnd = t14;
  let t15, t16;
  if ($[31] !== dragging)
    t15 = () => {
      if (dragging) {
        document.addEventListener("mousemove", handleDrag);
        document.addEventListener("mouseup", handleDragEnd);
        return () => {
          document.removeEventListener("mousemove", handleDrag);
          document.removeEventListener("mouseup", handleDragEnd);
        };
      }
    }, t16 = [
      dragging,
      handleDrag,
      handleDragEnd
    ], $[31] = dragging, $[32] = t15, $[33] = t16;
  else
    t15 = $[32], t16 = $[33];
  useEffect(t15, t16);
  let t17;
  if ($[34] !== pageHeightTwips || $[35] !== unit || $[36] !== zoom)
    t17 = generateVerticalTicks(pageHeightTwips, zoom, unit), $[34] = pageHeightTwips, $[35] = unit, $[36] = zoom, $[37] = t17;
  else
    t17 = $[37];
  let ticks = t17;
  let t18;
  if ($[38] !== pageHeightPx)
    t18 = formatPx(pageHeightPx), $[38] = pageHeightPx, $[39] = t18;
  else
    t18 = $[39];
  const t19 = dragging ? "ns-resize" : "default";
  let t20;
  if ($[40] !== style || $[41] !== t18 || $[42] !== t19)
    t20 = {
      position: "relative",
      width: RULER_WIDTH,
      height: t18,
      backgroundColor: "transparent",
      overflow: "visible",
      userSelect: "none",
      cursor: t19,
      ...style
    }, $[40] = style, $[41] = t18, $[42] = t19, $[43] = t20;
  else
    t20 = $[43];
  let rulerStyle = t20;
  const t21 = `docx-vertical-ruler ${className}`;
  let t22;
  if ($[44] !== t)
    t22 = t("ruler.vertical"), $[44] = t, $[45] = t22;
  else
    t22 = $[45];
  let t23;
  if ($[46] === __MEMO_CACHE_SENTINEL)
    t23 = {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      pointerEvents: "none"
    }, $[46] = t23;
  else
    t23 = $[46];
  let t24;
  if ($[47] !== ticks)
    t24 = ticks.map(_temp), $[47] = ticks, $[48] = t24;
  else
    t24 = $[48];
  let t25;
  if ($[49] !== t24)
    t25 = /* @__PURE__ */ jsx("div", {
      style: t23,
      children: t24
    }), $[49] = t24, $[50] = t25;
  else
    t25 = $[50];
  const t26 = dragging === "topMargin";
  const t27 = hoveredMarker === "topMargin";
  let t28;
  if ($[51] !== controls.topMargin || $[52] !== editable || $[53] !== handleDragStart || $[54] !== t26 || $[55] !== t27 || $[56] !== topMarginPx)
    t28 = /* @__PURE__ */ jsx(VerticalMarginMarker, {
      type: "topMargin",
      control: controls.topMargin,
      position: topMarginPx,
      editable,
      isDragging: t26,
      isHovered: t27,
      onDragStart: handleDragStart,
      onHoverChange: setHoveredMarker
    }), $[51] = controls.topMargin, $[52] = editable, $[53] = handleDragStart, $[54] = t26, $[55] = t27, $[56] = topMarginPx, $[57] = t28;
  else
    t28 = $[57];
  const t29 = pageHeightPx - bottomMarginPx;
  const t30 = dragging === "bottomMargin";
  const t31 = hoveredMarker === "bottomMargin";
  let t32;
  if ($[58] !== controls.bottomMargin || $[59] !== editable || $[60] !== handleDragStart || $[61] !== t29 || $[62] !== t30 || $[63] !== t31)
    t32 = /* @__PURE__ */ jsx(VerticalMarginMarker, {
      type: "bottomMargin",
      control: controls.bottomMargin,
      position: t29,
      editable,
      isDragging: t30,
      isHovered: t31,
      onDragStart: handleDragStart,
      onHoverChange: setHoveredMarker
    }), $[58] = controls.bottomMargin, $[59] = editable, $[60] = handleDragStart, $[61] = t29, $[62] = t30, $[63] = t31, $[64] = t32;
  else
    t32 = $[64];
  let t33;
  if ($[65] !== rulerStyle || $[66] !== t21 || $[67] !== t22 || $[68] !== t25 || $[69] !== t28 || $[70] !== t32)
    t33 = /* @__PURE__ */ jsxs("div", {
      ref: rulerRef,
      className: t21,
      style: rulerStyle,
      role: "group",
      "aria-label": t22,
      children: [
        t25,
        t28,
        t32
      ]
    }), $[65] = rulerStyle, $[66] = t21, $[67] = t22, $[68] = t25, $[69] = t28, $[70] = t32, $[71] = t33;
  else
    t33 = $[71];
  return t33;
}
function VerticalTick(t0) {
  let $ = _c(17);
  let { tick } = t0;
  let t1;
  if ($[0] !== tick.position)
    t1 = formatPx(tick.position), $[0] = tick.position, $[1] = t1;
  else
    t1 = $[1];
  let t2;
  if ($[2] !== t1 || $[3] !== tick.width)
    t2 = {
      position: "absolute",
      top: t1,
      right: 0,
      height: 1,
      width: tick.width,
      backgroundColor: RULER_TICK_COLOR
    }, $[2] = t1, $[3] = tick.width, $[4] = t2;
  else
    t2 = $[4];
  let tickStyle = t2;
  let t3;
  if ($[5] !== tick.position)
    t3 = formatPx(tick.position), $[5] = tick.position, $[6] = t3;
  else
    t3 = $[6];
  let t4;
  if ($[7] !== t3)
    t4 = {
      position: "absolute",
      top: t3,
      left: 2,
      transform: "translateY(-50%)",
      fontSize: "9px",
      color: RULER_TEXT_COLOR,
      fontFamily: "sans-serif",
      whiteSpace: "nowrap"
    }, $[7] = t3, $[8] = t4;
  else
    t4 = $[8];
  let labelStyle = t4;
  let t5;
  if ($[9] !== tickStyle)
    t5 = /* @__PURE__ */ jsx("div", {
      style: tickStyle
    }), $[9] = tickStyle, $[10] = t5;
  else
    t5 = $[10];
  let t6;
  if ($[11] !== labelStyle || $[12] !== tick.label)
    t6 = tick.label && /* @__PURE__ */ jsx("div", {
      style: labelStyle,
      children: tick.label
    }), $[11] = labelStyle, $[12] = tick.label, $[13] = t6;
  else
    t6 = $[13];
  let t7;
  if ($[14] !== t5 || $[15] !== t6)
    t7 = /* @__PURE__ */ jsxs(Fragment, {
      children: [
        t5,
        t6
      ]
    }), $[14] = t5, $[15] = t6, $[16] = t7;
  else
    t7 = $[16];
  return t7;
}
function VerticalMarginMarker(t0) {
  let $ = _c(35);
  let { type, position, editable, isDragging, isHovered, onDragStart, onHoverChange, control } = t0;
  let t = useTranslations("folio");
  let t1;
  if ($[0] !== t || $[1] !== type)
    t1 = type === "topMargin" ? t("ruler.topMargin") : t("ruler.bottomMargin"), $[0] = t, $[1] = type, $[2] = t1;
  else
    t1 = $[2];
  let label = t1;
  let t2;
  if ($[3] !== isDragging || $[4] !== isHovered)
    t2 = resolveMarkerColor(isDragging, isHovered), $[3] = isDragging, $[4] = isHovered, $[5] = t2;
  else
    t2 = $[5];
  let color = t2;
  let t3;
  if ($[6] !== onHoverChange || $[7] !== type)
    t3 = () => onHoverChange(type), $[6] = onHoverChange, $[7] = type, $[8] = t3;
  else
    t3 = $[8];
  let handleMouseEnter = t3;
  let t4;
  if ($[9] !== onHoverChange)
    t4 = () => onHoverChange(null), $[9] = onHoverChange, $[10] = t4;
  else
    t4 = $[10];
  let handleMouseLeave = t4;
  let t5;
  if ($[11] !== onDragStart || $[12] !== type)
    t5 = (event) => onDragStart(event, type), $[11] = onDragStart, $[12] = type, $[13] = t5;
  else
    t5 = $[13];
  let handleMouseDown = t5;
  const t6 = position - 5;
  let t7;
  if ($[14] !== t6)
    t7 = formatPx(t6), $[14] = t6, $[15] = t7;
  else
    t7 = $[15];
  const t8 = editable ? "ns-resize" : "default";
  const t9 = isDragging ? 10 : 1;
  let t10;
  if ($[16] !== t7 || $[17] !== t8 || $[18] !== t9)
    t10 = {
      position: "absolute",
      top: t7,
      right: 0,
      width: RULER_WIDTH,
      height: 10,
      cursor: t8,
      zIndex: t9
    }, $[16] = t7, $[17] = t8, $[18] = t9, $[19] = t10;
  else
    t10 = $[19];
  let markerStyle = t10;
  const t11 = `8px solid ${color}`;
  let t12;
  if ($[20] !== t11)
    t12 = {
      position: "absolute",
      top: 0,
      right: 2,
      width: 0,
      height: 0,
      borderTop: "5px solid transparent",
      borderBottom: "5px solid transparent",
      borderRight: t11,
      transition: "border-right-color 0.1s"
    }, $[20] = t11, $[21] = t12;
  else
    t12 = $[21];
  let triangleStyle = t12;
  const t13 = `docx-ruler-marker docx-ruler-marker-${type}`;
  const t14 = control.attributes.role ? label : undefined;
  const t15 = control.attributes.role ? "vertical" : undefined;
  let t16;
  if ($[22] !== triangleStyle)
    t16 = /* @__PURE__ */ jsx("div", {
      style: triangleStyle
    }), $[22] = triangleStyle, $[23] = t16;
  else
    t16 = $[23];
  let t17;
  if ($[24] !== control.attributes || $[25] !== control.onKeyDown || $[26] !== handleMouseDown || $[27] !== handleMouseEnter || $[28] !== handleMouseLeave || $[29] !== markerStyle || $[30] !== t13 || $[31] !== t14 || $[32] !== t15 || $[33] !== t16)
    t17 = /* @__PURE__ */ jsx("div", {
      className: t13,
      style: markerStyle,
      onMouseEnter: handleMouseEnter,
      onMouseLeave: handleMouseLeave,
      onMouseDown: handleMouseDown,
      ...control.attributes,
      onKeyDown: control.onKeyDown,
      "aria-label": t14,
      "aria-orientation": t15,
      children: t16
    }), $[24] = control.attributes, $[25] = control.onKeyDown, $[26] = handleMouseDown, $[27] = handleMouseEnter, $[28] = handleMouseLeave, $[29] = markerStyle, $[30] = t13, $[31] = t14, $[32] = t15, $[33] = t16, $[34] = t17;
  else
    t17 = $[34];
  return t17;
}
function generateVerticalTicks(pageHeightTwips, zoom, unit) {
  const ticks = [];
  if (unit === "inch") {
    const eighthInchTwips = TWIPS_PER_INCH / 8;
    const totalEighths = Math.ceil(pageHeightTwips / eighthInchTwips);
    for (let i = 0;i <= totalEighths; i++) {
      const twipsPos = i * eighthInchTwips;
      if (twipsPos > pageHeightTwips)
        break;
      const pxPos = twipsToPixels(twipsPos) * zoom;
      if (i % 8 === 0) {
        const inches = i / 8;
        ticks.push({
          position: pxPos,
          width: 10,
          label: inches > 0 ? String(inches) : undefined
        });
      } else if (i % 4 === 0) {
        ticks.push({ position: pxPos, width: 6 });
      } else if (i % 2 === 0) {
        ticks.push({ position: pxPos, width: 4 });
      } else {
        ticks.push({ position: pxPos, width: 2 });
      }
    }
  } else {
    const mmTwips = TWIPS_PER_CM / 10;
    const totalMm = Math.ceil(pageHeightTwips / mmTwips);
    for (let i = 0;i <= totalMm; i++) {
      const twipsPos = i * mmTwips;
      if (twipsPos > pageHeightTwips)
        break;
      const pxPos = twipsToPixels(twipsPos) * zoom;
      if (i % 10 === 0) {
        const cm = i / 10;
        ticks.push({
          position: pxPos,
          width: 10,
          label: cm > 0 ? String(cm) : undefined
        });
      } else if (i % 5 === 0) {
        ticks.push({ position: pxPos, width: 6 });
      } else {
        ticks.push({ position: pxPos, width: 3 });
      }
    }
  }
  return ticks;
}
export {
  VerticalRuler
};
