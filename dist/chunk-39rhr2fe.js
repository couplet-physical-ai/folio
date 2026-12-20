var __MEMO_CACHE_SENTINEL = /* @__PURE__ */ Symbol.for("react.memo_cache_sentinel");
var __EARLY_RETURN_SENTINEL = /* @__PURE__ */ Symbol.for("react.early_return_sentinel");

// src/ui/folio-ui-context.tsx
import { createContext, useContext } from "react";

// src/lib/utils.ts
function cn(...inputs) {
  return inputs.filter(Boolean).join(" ");
}

// src/ui/control-reason-hint.tsx
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { attachControlReasonHint } from "@stll/folio-core/paged-layout/controlReasonHint";
import { jsx, jsxs, Fragment } from "react/jsx-runtime";
import { c as _c } from "react/compiler-runtime";
const stopAtHint = (event) => event.stopPropagation();
function ControlReasonHint(t0) {
  let $ = _c(14);
  let { reason, label } = t0;
  let reasonId = useId();
  let markerRef = useRef(null);
  let hintRef = useRef(null);
  let [body, setBody] = useState(null);
  let t1, t2;
  if ($[0] === __MEMO_CACHE_SENTINEL)
    t1 = () => {
      setBody(markerRef.current?.ownerDocument.body ?? null);
    }, t2 = [], $[0] = t1, $[1] = t2;
  else
    t1 = $[0], t2 = $[1];
  useEffect(t1, t2);
  let t3, t4;
  if ($[2] !== body || $[3] !== reasonId)
    t3 = () => {
      let control = markerRef.current?.parentElement;
      let hint = hintRef.current;
      if (body === null || control === null || control === undefined) {
        return;
      }
      if (hint === null) {
        return;
      }
      return attachControlReasonHint({
        control,
        hint,
        reasonId
      });
    }, t4 = [
      body,
      reasonId
    ], $[2] = body, $[3] = reasonId, $[4] = t3, $[5] = t4;
  else
    t3 = $[4], t4 = $[5];
  useEffect(t3, t4);
  let t5;
  if ($[6] === __MEMO_CACHE_SENTINEL)
    t5 = /* @__PURE__ */ jsx("span", {
      ref: markerRef,
      hidden: true
    }), $[6] = t5;
  else
    t5 = $[6];
  let t6;
  if ($[7] !== body || $[8] !== label || $[9] !== reason || $[10] !== reasonId)
    t6 = body !== null && createPortal(/* @__PURE__ */ jsx("span", {
      className: "folio-root",
      style: {
        display: "contents"
      },
      onClick: stopAtHint,
      onMouseDown: stopAtHint,
      onPointerDown: stopAtHint,
      children: /* @__PURE__ */ jsxs("span", {
        ref: hintRef,
        className: "folio-control-reason",
        "aria-hidden": "true",
        hidden: true,
        children: [
          label !== undefined && label !== "" && /* @__PURE__ */ jsx("span", {
            className: "folio-control-reason__label",
            children: label
          }),
          /* @__PURE__ */ jsx("span", {
            id: reasonId,
            children: reason
          })
        ]
      })
    }), body), $[7] = body, $[8] = label, $[9] = reason, $[10] = reasonId, $[11] = t6;
  else
    t6 = $[11];
  let t7;
  if ($[12] !== t6)
    t7 = /* @__PURE__ */ jsxs(Fragment, {
      children: [
        t5,
        t6
      ]
    }), $[12] = t6, $[13] = t7;
  else
    t7 = $[13];
  return t7;
}

// src/ui/defaults/button.tsx
import { jsx as jsx2, jsxs as jsxs2 } from "react/jsx-runtime";
import { c as _c2 } from "react/compiler-runtime";
function DefaultButton(t0) {
  let $ = _c2(18);
  let children, className, disabledReason, props, t1, t2;
  if ($[0] !== t0)
    ({
      variant: t1,
      size: t2,
      className,
      children,
      disabledReason,
      ...props
    } = t0), $[0] = t0, $[1] = children, $[2] = className, $[3] = disabledReason, $[4] = props, $[5] = t1, $[6] = t2;
  else
    children = $[1], className = $[2], disabledReason = $[3], props = $[4], t1 = $[5], t2 = $[6];
  let variant = t1 === undefined ? "default" : t1;
  let size = t2 === undefined ? "sm" : t2;
  const t3 = `folio-default-button--${variant}`;
  const t4 = `folio-default-button--${size}`;
  let t5;
  if ($[7] !== className || $[8] !== t3 || $[9] !== t4)
    t5 = cn("folio-default-button", t3, t4, className), $[7] = className, $[8] = t3, $[9] = t4, $[10] = t5;
  else
    t5 = $[10];
  let t6;
  if ($[11] !== disabledReason)
    t6 = disabledReason !== undefined && /* @__PURE__ */ jsx2(ControlReasonHint, {
      reason: disabledReason
    }), $[11] = disabledReason, $[12] = t6;
  else
    t6 = $[12];
  let t7;
  if ($[13] !== children || $[14] !== props || $[15] !== t5 || $[16] !== t6)
    t7 = /* @__PURE__ */ jsxs2("button", {
      type: "button",
      className: t5,
      ...props,
      children: [
        children,
        t6
      ]
    }), $[13] = children, $[14] = props, $[15] = t5, $[16] = t6, $[17] = t7;
  else
    t7 = $[17];
  return t7;
}

// src/ui/defaults/outline-rail.tsx
import {
  useCallback,
  useEffect as useEffect2,
  useLayoutEffect,
  useRef as useRef2,
  useState as useState2
} from "react";
import { jsx as jsx3, jsxs as jsxs3, Fragment as Fragment2 } from "react/jsx-runtime";
import { c as _c3 } from "react/compiler-runtime";
function DefaultOutlineRail(t0) {
  let $ = _c3(44);
  let { items, scrollContainerRef, resolvePct, onJump, activeId, ariaLabel: t1, presentation: t2 } = t0;
  let ariaLabel = t1 === undefined ? "Outline" : t1;
  let presentation = t2 === undefined ? "panel" : t2;
  let listRef = useRef2(null);
  let t3;
  if ($[0] !== activeId)
    t3 = (item) => item.id === activeId, $[0] = activeId, $[1] = t3;
  else
    t3 = $[1];
  let activeIndex = items.findIndex(t3);
  const t4 = Math.max(0, activeIndex);
  let t5;
  if ($[2] !== t4)
    t5 = {
      type: "outside",
      fallbackIndex: t4
    }, $[2] = t4, $[3] = t5;
  else
    t5 = $[3];
  let [focus, setFocus] = useState2(t5);
  let t6;
  bb0:
    switch (focus.type) {
      case "outside": {
        t6 = activeIndex >= 0 ? activeIndex : focus.fallbackIndex;
        break bb0;
      }
      case "inside": {
        t6 = focus.index;
        break bb0;
      }
      default: {
        let exhaustive = focus;
        t6 = exhaustive;
      }
    }
  let focusIndex = t6;
  let lastIndex = items.length - 1;
  let clampedFocusIndex = Math.max(0, Math.min(lastIndex, focusIndex));
  let minLevel;
  if ($[4] !== items) {
    minLevel = Infinity;
    for (const item_0 of items)
      minLevel = Math.min(minLevel, item_0.level);
    $[4] = items, $[5] = minLevel;
  } else
    minLevel = $[5];
  let t7, t8;
  if ($[6] !== activeIndex || $[7] !== presentation)
    t7 = () => {
      let list = listRef.current;
      if (!list || presentation !== "panel" || activeIndex < 0) {
        return;
      }
      let entry = list.children.item(activeIndex);
      if (!(entry instanceof HTMLElement)) {
        return;
      }
      let top = entry.offsetTop;
      let bottom = top + entry.offsetHeight;
      if (top < list.scrollTop)
        list.scrollTop = top;
      else if (bottom > list.scrollTop + list.clientHeight)
        list.scrollTop = bottom - list.clientHeight;
    }, t8 = [
      activeIndex,
      presentation
    ], $[6] = activeIndex, $[7] = presentation, $[8] = t7, $[9] = t8;
  else
    t7 = $[8], t8 = $[9];
  useEffect2(t7, t8);
  let t9;
  if ($[10] !== onJump || $[11] !== scrollContainerRef)
    t9 = (item_1) => {
      let container = scrollContainerRef.current;
      if (container)
        onJump(item_1.id, container);
    }, $[10] = onJump, $[11] = scrollContainerRef, $[12] = t9;
  else
    t9 = $[12];
  let jump = t9;
  let t10;
  if ($[13] !== clampedFocusIndex || $[14] !== lastIndex)
    t10 = (event) => {
      let next = (() => {
        switch (event.key) {
          case "ArrowDown": {
            return Math.min(lastIndex, clampedFocusIndex + 1);
          }
          case "ArrowUp": {
            return Math.max(0, clampedFocusIndex - 1);
          }
          case "Home": {
            return 0;
          }
          case "End": {
            return lastIndex;
          }
          default: {
            return null;
          }
        }
      })();
      if (next === null) {
        return;
      }
      event.preventDefault();
      setFocus({
        type: "inside",
        index: next
      });
      let buttons = listRef.current?.querySelectorAll("button");
      if (buttons)
        [
          ...buttons
        ].at(next)?.focus();
    }, $[13] = clampedFocusIndex, $[14] = lastIndex, $[15] = t10;
  else
    t10 = $[15];
  let handleKeyDown = t10;
  const t11 = presentation === "rail";
  let t12;
  if ($[16] !== items || $[17] !== resolvePct || $[18] !== scrollContainerRef || $[19] !== t11)
    t12 = {
      enabled: t11,
      items,
      listRef,
      resolvePct,
      scrollContainerRef
    }, $[16] = items, $[17] = resolvePct, $[18] = scrollContainerRef, $[19] = t11, $[20] = t12;
  else
    t12 = $[20];
  let tickTops = useRailTickTops(t12);
  if (items.length < 2) {
    return null;
  }
  let rail = presentation === "rail";
  const t13 = rail ? "folio-outline-ticks" : "folio-outline-list";
  let t14;
  if ($[21] !== clampedFocusIndex)
    t14 = (event_0) => {
      let next_0 = event_0.relatedTarget;
      if (!(next_0 instanceof Node && event_0.currentTarget.contains(next_0)))
        setFocus({
          type: "outside",
          fallbackIndex: clampedFocusIndex
        });
    }, $[21] = clampedFocusIndex, $[22] = t14;
  else
    t14 = $[22];
  let t15;
  if ($[23] !== activeId || $[24] !== clampedFocusIndex || $[25] !== items || $[26] !== jump || $[27] !== minLevel || $[28] !== rail || $[29] !== tickTops) {
    let t16;
    if ($[31] !== activeId || $[32] !== clampedFocusIndex || $[33] !== jump || $[34] !== minLevel || $[35] !== rail || $[36] !== tickTops)
      t16 = (item_2, index) => {
        let isActive = item_2.id === activeId;
        let depth = Math.min(4, item_2.level - minLevel);
        return /* @__PURE__ */ jsx3("li", {
          className: rail ? "folio-outline-tick-slot" : undefined,
          style: rail ? {
            top: tickTops[index] ?? 0
          } : undefined,
          children: /* @__PURE__ */ jsx3("button", {
            "aria-current": isActive ? "true" : undefined,
            "aria-label": rail ? item_2.label : undefined,
            className: cn(rail ? "folio-outline-tick" : "folio-outline-item", isActive && (rail ? "folio-outline-tick--active" : "folio-outline-item--active")),
            "data-depth": depth,
            onClick: () => jump(item_2),
            onFocus: () => {
              setFocus((previous) => previous.type === "inside" && previous.index === index ? previous : {
                type: "inside",
                index
              });
            },
            tabIndex: index === clampedFocusIndex ? 0 : -1,
            title: rail ? undefined : item_2.label,
            type: "button",
            children: rail ? /* @__PURE__ */ jsxs3(Fragment2, {
              children: [
                /* @__PURE__ */ jsx3("span", {
                  "aria-hidden": "true",
                  className: "folio-outline-tick-mark"
                }),
                /* @__PURE__ */ jsx3("span", {
                  "aria-hidden": "true",
                  className: "folio-outline-tick-label",
                  children: item_2.label
                })
              ]
            }) : /* @__PURE__ */ jsx3("span", {
              className: "folio-outline-item-label",
              children: item_2.label
            })
          })
        }, item_2.id);
      }, $[31] = activeId, $[32] = clampedFocusIndex, $[33] = jump, $[34] = minLevel, $[35] = rail, $[36] = tickTops, $[37] = t16;
    else
      t16 = $[37];
    t15 = items.map(t16);
    $[23] = activeId, $[24] = clampedFocusIndex, $[25] = items, $[26] = jump, $[27] = minLevel, $[28] = rail, $[29] = tickTops, $[30] = t15;
  } else
    t15 = $[30];
  let t16;
  if ($[38] !== ariaLabel || $[39] !== handleKeyDown || $[40] !== t13 || $[41] !== t14 || $[42] !== t15)
    t16 = /* @__PURE__ */ jsx3("ol", {
      ref: listRef,
      "aria-label": ariaLabel,
      className: t13,
      onKeyDown: handleKeyDown,
      onBlur: t14,
      children: t15
    }), $[38] = ariaLabel, $[39] = handleKeyDown, $[40] = t13, $[41] = t14, $[42] = t15, $[43] = t16;
  else
    t16 = $[43];
  return t16;
}
const TICK_PITCH_PX = 12;
function useRailTickTops(t0) {
  let $ = _c3(22);
  let { enabled, items, listRef, resolvePct, scrollContainerRef } = t0;
  let t1;
  if ($[0] === __MEMO_CACHE_SENTINEL)
    t1 = {
      height: 0,
      percentages: []
    }, $[0] = t1;
  else
    t1 = $[0];
  let [measurement, setMeasurement] = useState2(t1);
  let t2, t3;
  if ($[1] !== enabled || $[2] !== items || $[3] !== listRef || $[4] !== resolvePct || $[5] !== scrollContainerRef)
    t2 = () => {
      let list = listRef.current;
      if (!enabled || !list) {
        return;
      }
      let update = () => {
        let container = scrollContainerRef.current;
        let height = list.clientHeight;
        let percentages = items.map((item) => container ? resolvePct(item.id, container) : null);
        setMeasurement((previous) => previous.height === height && previous.percentages.length === percentages.length && previous.percentages.every((value, index) => value === percentages.at(index)) ? previous : {
          height,
          percentages
        });
      };
      update();
      let observer = new ResizeObserver(update);
      observer.observe(list);
      return () => observer.disconnect();
    }, t3 = [
      enabled,
      items,
      listRef,
      resolvePct,
      scrollContainerRef
    ], $[1] = enabled, $[2] = items, $[3] = listRef, $[4] = resolvePct, $[5] = scrollContainerRef, $[6] = t2, $[7] = t3;
  else
    t2 = $[6], t3 = $[7];
  useLayoutEffect(t2, t3);
  let { height: height_0, percentages: percentages_0 } = measurement;
  if (!enabled || height_0 === 0) {
    let t4;
    if ($[8] === __MEMO_CACHE_SENTINEL)
      t4 = [], $[8] = t4;
    else
      t4 = $[8];
    return t4;
  }
  let span = Math.max(0, height_0 - TICK_PITCH_PX);
  if (items.length * TICK_PITCH_PX > height_0) {
    let step = items.length > 1 ? span / (items.length - 1) : 0;
    let t4;
    if ($[9] !== items || $[10] !== step) {
      let t5;
      if ($[12] !== step)
        t5 = (_, index_0) => index_0 * step, $[12] = step, $[13] = t5;
      else
        t5 = $[13];
      t4 = items.map(t5);
      $[9] = items, $[10] = step, $[11] = t4;
    } else
      t4 = $[11];
    return t4;
  }
  let tops;
  if ($[14] !== items || $[15] !== percentages_0 || $[16] !== span) {
    let t4;
    if ($[18] !== items.length || $[19] !== percentages_0 || $[20] !== span)
      t4 = (__0, index_1) => {
        let pct = percentages_0.at(index_1) ?? null;
        let fraction = pct === null ? index_1 / Math.max(1, items.length - 1) : pct / 100;
        return fraction * span;
      }, $[18] = items.length, $[19] = percentages_0, $[20] = span, $[21] = t4;
    else
      t4 = $[21];
    tops = items.map(t4);
    for (let index_2 = 1;index_2 < tops.length; index_2++)
      tops[index_2] = Math.max(tops[index_2] ?? 0, (tops[index_2 - 1] ?? 0) + TICK_PITCH_PX);
    for (let index_3 = tops.length - 1;index_3 >= 0; index_3--) {
      let limit = index_3 === tops.length - 1 ? span : (tops[index_3 + 1] ?? span) - TICK_PITCH_PX;
      tops[index_3] = Math.min(tops[index_3] ?? 0, limit);
    }
    $[14] = items, $[15] = percentages_0, $[16] = span, $[17] = tops;
  } else
    tops = $[17];
  return tops;
}

// src/ui/folio-ui-context.tsx
import { jsx as jsx4 } from "react/jsx-runtime";
import { c as _c4 } from "react/compiler-runtime";
const FolioUIOverridesContext = createContext(undefined);
function FolioUIOverridesProvider(t0) {
  let $ = _c4(3);
  let { components, children } = t0;
  let t1;
  if ($[0] !== children || $[1] !== components)
    t1 = /* @__PURE__ */ jsx4(FolioUIOverridesContext.Provider, {
      value: components,
      children
    }), $[0] = children, $[1] = components, $[2] = t1;
  else
    t1 = $[2];
  return t1;
}
function FolioButton(props) {
  let $ = _c4(3);
  let overrides = useContext(FolioUIOverridesContext);
  let Resolved = overrides?.Button ?? DefaultButton;
  let t0;
  if ($[0] !== Resolved || $[1] !== props)
    t0 = /* @__PURE__ */ jsx4(Resolved, {
      ...props
    }), $[0] = Resolved, $[1] = props, $[2] = t0;
  else
    t0 = $[2];
  return t0;
}
function FolioOutlineRail(props) {
  let $ = _c4(3);
  let overrides = useContext(FolioUIOverridesContext);
  let Resolved = overrides?.OutlineRail ?? DefaultOutlineRail;
  let t0;
  if ($[0] !== Resolved || $[1] !== props)
    t0 = /* @__PURE__ */ jsx4(Resolved, {
      ...props
    }), $[0] = Resolved, $[1] = props, $[2] = t0;
  else
    t0 = $[2];
  return t0;
}

// src/ui/lazy-defaults.tsx
import { lazy } from "react";
const LAZY_KEYS = [
  "Dialog",
  "Select",
  "Menu",
  "Popover",
  "Input",
  "Checkbox",
  "ColorPicker"
];
var loaded;
var loading;
const loadDefaultPrimitives = () => {
  loading ??= import("./chunk-4tj70r2r.js").then((primitives) => {
    loaded = primitives;
    return primitives;
  }, (error) => {
    loading = undefined;
    throw error;
  });
  return loading;
};
const preloadDefaultPrimitives = (components) => {
  if (loaded !== undefined || LAZY_KEYS.every((key) => components?.[key]))
    return;
  loadDefaultPrimitives().catch(() => {
    return;
  });
};
const lazyPart = (pick) => lazy(() => {
  const ready = loaded;
  if (ready === undefined)
    return loadDefaultPrimitives().then((primitives) => ({
      default: pick(primitives)
    }));
  const module = { default: pick(ready) };
  const settled = {
    then: (resolve) => resolve(module)
  };
  return settled;
});

// src/components/editorIcons.ts
import { createElement } from "react";
function icon(classes, shapes) {
  return function EditorIcon({ size = 24, className, ...props }) {
    return createElement("svg", {
      xmlns: "http://www.w3.org/2000/svg",
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 2,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      className: className ? classes + " " + className : classes,
      "aria-hidden": true,
      ...props
    }, ...shapes.map(([tag, attributes]) => createElement(tag, attributes)));
  };
}
const AlertCircleIcon = /* @__PURE__ */ icon("lucide lucide-circle-exclamation-point lucide-alert-circle lucide-circle-alert", [
  ["circle", { cx: "12", cy: "12", r: "10" }],
  ["line", { x1: "12", x2: "12", y1: "8", y2: "12" }],
  ["line", { x1: "12", x2: "12.01", y1: "16", y2: "16" }]
]);
const AlertTriangleIcon = /* @__PURE__ */ icon("lucide lucide-triangle-exclamation-point lucide-alert-triangle lucide-triangle-alert", [
  [
    "path",
    {
      d: "m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"
    }
  ],
  ["path", { d: "M12 9v4" }],
  ["path", { d: "M12 17h.01" }]
]);
const AlignCenterIcon = /* @__PURE__ */ icon("lucide lucide-text-align-center lucide-align-center", [
  ["path", { d: "M21 5H3" }],
  ["path", { d: "M17 12H7" }],
  ["path", { d: "M19 19H5" }]
]);
const AlignJustifyIcon = /* @__PURE__ */ icon("lucide lucide-text-align-justify lucide-align-justify", [
  ["path", { d: "M3 5h18" }],
  ["path", { d: "M3 12h18" }],
  ["path", { d: "M3 19h18" }]
]);
const AlignLeftIcon = /* @__PURE__ */ icon("lucide lucide-text-align-start lucide-text lucide-align-left", [
  ["path", { d: "M21 5H3" }],
  ["path", { d: "M15 12H3" }],
  ["path", { d: "M17 19H3" }]
]);
const AlignRightIcon = /* @__PURE__ */ icon("lucide lucide-text-align-end lucide-align-right", [
  ["path", { d: "M21 5H3" }],
  ["path", { d: "M21 12H9" }],
  ["path", { d: "M21 19H7" }]
]);
const ArrowDownToLine = /* @__PURE__ */ icon("lucide lucide-arrow-down-to-line", [
  ["path", { d: "M12 17V3" }],
  ["path", { d: "m6 11 6 6 6-6" }],
  ["path", { d: "M19 21H5" }]
]);
const ArrowLeftToLine = /* @__PURE__ */ icon("lucide lucide-arrow-left-to-line", [
  ["path", { d: "M3 19V5" }],
  ["path", { d: "m13 6-6 6 6 6" }],
  ["path", { d: "M7 12h14" }]
]);
const ArrowRightToLine = /* @__PURE__ */ icon("lucide lucide-arrow-right-to-line", [
  ["path", { d: "M17 12H3" }],
  ["path", { d: "m11 18 6-6-6-6" }],
  ["path", { d: "M21 5v14" }]
]);
const ArrowUpToLine = /* @__PURE__ */ icon("lucide lucide-arrow-up-to-line", [
  ["path", { d: "M5 3h14" }],
  ["path", { d: "m18 13-6-6-6 6" }],
  ["path", { d: "M12 7v14" }]
]);
const BaselineIcon = /* @__PURE__ */ icon("lucide lucide-baseline", [
  ["path", { d: "M4 20h16" }],
  ["path", { d: "m6 16 6-12 6 12" }],
  ["path", { d: "M8 12h8" }]
]);
const BoldIcon = /* @__PURE__ */ icon("lucide lucide-letter-b lucide-bold", [
  [
    "path",
    {
      d: "M6 12h9a4 4 0 0 1 0 8H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7a4 4 0 0 1 0 8"
    }
  ]
]);
const CheckIcon = /* @__PURE__ */ icon("lucide lucide-check", [
  ["path", { d: "M20 6 9 17l-5-5" }]
]);
const ChevronDownIcon = /* @__PURE__ */ icon("lucide lucide-chevron-down", [["path", { d: "m6 9 6 6 6-6" }]]);
const ChevronLeftIcon = /* @__PURE__ */ icon("lucide lucide-chevron-left", [["path", { d: "m15 18-6-6 6-6" }]]);
const ChevronRightIcon = /* @__PURE__ */ icon("lucide lucide-chevron-right", [["path", { d: "m9 18 6-6-6-6" }]]);
const ChevronUpIcon = /* @__PURE__ */ icon("lucide lucide-chevron-up", [
  ["path", { d: "m18 15-6-6-6 6" }]
]);
const ClipboardCopyIcon = /* @__PURE__ */ icon("lucide lucide-clipboard-copy", [
  ["path", { d: "m15 11-3 3 3 3" }],
  ["path", { d: "M16 4h2a2 2 0 0 1 2 2v4" }],
  ["path", { d: "M20 14h-8" }],
  [
    "path",
    { d: "M8 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" }
  ],
  ["rect", { x: "8", y: "2", width: "8", height: "4", rx: "1" }]
]);
const ClipboardPaste = /* @__PURE__ */ icon("lucide lucide-clipboard-paste", [
  ["path", { d: "M12 14h8" }],
  ["path", { d: "M16 4h2a2 2 0 0 1 2 2v2.37" }],
  ["path", { d: "m17 17 3-3-3-3" }],
  [
    "path",
    { d: "M8 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-.37" }
  ],
  ["rect", { x: "8", y: "2", width: "8", height: "4", rx: "1" }]
]);
const Copy = /* @__PURE__ */ icon("lucide lucide-copy", [
  ["rect", { width: "14", height: "14", x: "8", y: "8", rx: "2", ry: "2" }],
  ["path", { d: "M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" }]
]);
const EyeIcon = /* @__PURE__ */ icon("lucide lucide-eye", [
  [
    "path",
    {
      d: "M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"
    }
  ],
  ["circle", { cx: "12", cy: "12", r: "3" }]
]);
const FileIcon = /* @__PURE__ */ icon("lucide lucide-file", [
  [
    "path",
    {
      d: "M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"
    }
  ],
  ["path", { d: "M14 2v5a1 1 0 0 0 1 1h5" }]
]);
const GlobeIcon = /* @__PURE__ */ icon("lucide lucide-globe", [
  ["circle", { cx: "12", cy: "12", r: "10" }],
  ["path", { d: "M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" }],
  ["path", { d: "M2 12h20" }]
]);
const Grid3x3 = /* @__PURE__ */ icon("lucide lucide-grid-3x3 lucide-grid lucide-grid-3-x-3", [
  ["rect", { width: "18", height: "18", x: "3", y: "3", rx: "2" }],
  ["path", { d: "M3 9h18" }],
  ["path", { d: "M3 15h18" }],
  ["path", { d: "M9 3v18" }],
  ["path", { d: "M15 3v18" }]
]);
const ImageIcon = /* @__PURE__ */ icon("lucide lucide-image", [
  ["rect", { width: "18", height: "18", x: "3", y: "3", rx: "2", ry: "2" }],
  ["circle", { cx: "9", cy: "9", r: "2" }],
  ["path", { d: "m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" }]
]);
const IndentDecreaseIcon = /* @__PURE__ */ icon("lucide lucide-list-indent-decrease lucide-outdent lucide-indent-decrease", [
  ["path", { d: "M21 5H11" }],
  ["path", { d: "M21 12H11" }],
  ["path", { d: "M21 19H11" }],
  ["path", { d: "m7 8-4 4 4 4" }]
]);
const IndentIncreaseIcon = /* @__PURE__ */ icon("lucide lucide-list-indent-increase lucide-indent lucide-indent-increase", [
  ["path", { d: "M21 5H11" }],
  ["path", { d: "M21 12H11" }],
  ["path", { d: "M21 19H11" }],
  ["path", { d: "m3 8 4 4-4 4" }]
]);
const InfoIcon = /* @__PURE__ */ icon("lucide lucide-info", [
  ["circle", { cx: "12", cy: "12", r: "10" }],
  ["path", { d: "M12 16v-4" }],
  ["path", { d: "M12 8h.01" }]
]);
const ItalicIcon = /* @__PURE__ */ icon("lucide lucide-italic", [
  ["line", { x1: "19", x2: "10", y1: "4", y2: "4" }],
  ["line", { x1: "14", x2: "5", y1: "20", y2: "20" }],
  ["line", { x1: "15", x2: "9", y1: "4", y2: "20" }]
]);
const LinkIcon = /* @__PURE__ */ icon("lucide lucide-link", [
  [
    "path",
    { d: "m11 6 1.5-1.5a5 5 0 0 1 8.415 3.51A5 5 0 0 1 19.5 11.5L18 13" }
  ],
  [
    "path",
    { d: "m13 18-1.5 1.5a5 5 0 0 1-8.415-3.51A5 5 0 0 1 4.5 12.5L6 11" }
  ],
  ["path", { d: "m9 15 6-6" }]
]);
const ListIcon = /* @__PURE__ */ icon("lucide lucide-list", [
  ["path", { d: "M3 5h.01" }],
  ["path", { d: "M3 12h.01" }],
  ["path", { d: "M3 19h.01" }],
  ["path", { d: "M8 5h13" }],
  ["path", { d: "M8 12h13" }],
  ["path", { d: "M8 19h13" }]
]);
const ListOrderedIcon = /* @__PURE__ */ icon("lucide lucide-list-ordered", [
  ["path", { d: "M11 5h10" }],
  ["path", { d: "M11 12h10" }],
  ["path", { d: "M11 19h10" }],
  ["path", { d: "M4 4h1v5" }],
  ["path", { d: "M4 9h2" }],
  ["path", { d: "M6.5 20H3.4c0-1 2.6-1.925 2.6-3.5a1.5 1.5 0 0 0-2.6-1.02" }]
]);
const ListTreeIcon = /* @__PURE__ */ icon("lucide lucide-list-tree", [
  ["path", { d: "M8 5h13" }],
  ["path", { d: "M13 12h8" }],
  ["path", { d: "M13 19h8" }],
  ["path", { d: "M3 10a2 2 0 0 0 2 2h3" }],
  ["path", { d: "M3 5v12a2 2 0 0 0 2 2h3" }]
]);
const MessageSquarePlus = /* @__PURE__ */ icon("lucide lucide-message-square-plus", [
  [
    "path",
    {
      d: "M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z"
    }
  ],
  ["path", { d: "M12 8v6" }],
  ["path", { d: "M9 11h6" }]
]);
const MessageSquareTextIcon = /* @__PURE__ */ icon("lucide lucide-message-square-text", [
  [
    "path",
    {
      d: "M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z"
    }
  ],
  ["path", { d: "M7 11h10" }],
  ["path", { d: "M7 15h6" }],
  ["path", { d: "M7 7h8" }]
]);
const MoreHorizontalIcon = /* @__PURE__ */ icon("lucide lucide-ellipsis lucide-more-horizontal", [
  ["circle", { cx: "12", cy: "12", r: "1" }],
  ["circle", { cx: "19", cy: "12", r: "1" }],
  ["circle", { cx: "5", cy: "12", r: "1" }]
]);
const MoreVerticalIcon = /* @__PURE__ */ icon("lucide lucide-ellipsis-vertical lucide-more-vertical", [
  ["circle", { cx: "12", cy: "12", r: "1" }],
  ["circle", { cx: "12", cy: "5", r: "1" }],
  ["circle", { cx: "12", cy: "19", r: "1" }]
]);
const OmegaIcon = /* @__PURE__ */ icon("lucide lucide-omega", [
  [
    "path",
    {
      d: "M3 20h4.5a.5.5 0 0 0 .5-.5v-.282a.52.52 0 0 0-.247-.437 8 8 0 1 1 8.494-.001.52.52 0 0 0-.247.438v.282a.5.5 0 0 0 .5.5H21"
    }
  ]
]);
const PaintbrushIcon = /* @__PURE__ */ icon("lucide lucide-paintbrush", [
  ["path", { d: "m14.622 17.897-10.68-2.913" }],
  [
    "path",
    {
      d: "M18.376 2.622a1 1 0 1 1 3.002 3.002L17.36 9.643a.5.5 0 0 0 0 .707l.944.944a2.41 2.41 0 0 1 0 3.408l-.944.944a.5.5 0 0 1-.707 0L8.354 7.348a.5.5 0 0 1 0-.707l.944-.944a2.41 2.41 0 0 1 3.408 0l.944.944a.5.5 0 0 0 .707 0z"
    }
  ],
  [
    "path",
    {
      d: "M9 8c-1.804 2.71-3.97 3.46-6.583 3.948a.507.507 0 0 0-.302.819l7.32 8.883a1 1 0 0 0 1.185.204C12.735 20.405 16 16.792 16 15"
    }
  ]
]);
const PanelLeftOpenIcon = /* @__PURE__ */ icon("lucide lucide-panel-left-open lucide-sidebar-open", [
  ["rect", { width: "18", height: "18", x: "3", y: "3", rx: "2" }],
  ["path", { d: "M9 3v18" }],
  ["path", { d: "m14 9 3 3-3 3" }]
]);
const PenLineIcon = /* @__PURE__ */ icon("lucide lucide-pen-line lucide-edit-3", [
  ["path", { d: "M13 21h8" }],
  [
    "path",
    {
      d: "M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"
    }
  ]
]);
const PencilIcon = /* @__PURE__ */ icon("lucide lucide-pencil", [
  [
    "path",
    {
      d: "M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"
    }
  ],
  ["path", { d: "m15 5 4 4" }]
]);
const PilcrowIcon = /* @__PURE__ */ icon("lucide lucide-pilcrow", [
  ["path", { d: "M13 4v16" }],
  ["path", { d: "M17 4v16" }],
  ["path", { d: "M19 4H9.5a4.5 4.5 0 0 0 0 9H13" }]
]);
const Redo2Icon = /* @__PURE__ */ icon("lucide lucide-redo-2", [
  ["path", { d: "m15 14 5-5-5-5" }],
  ["path", { d: "M20 9H9.5A5.5 5.5 0 0 0 4 14.5 5.5 5.5 0 0 0 9.5 20H13" }]
]);
const RulerIcon = /* @__PURE__ */ icon("lucide lucide-ruler", [
  [
    "path",
    {
      d: "M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z"
    }
  ],
  ["path", { d: "m14.5 12.5 2-2" }],
  ["path", { d: "m11.5 9.5 2-2" }],
  ["path", { d: "m8.5 6.5 2-2" }],
  ["path", { d: "m17.5 15.5 2-2" }]
]);
const Scissors = /* @__PURE__ */ icon("lucide lucide-scissors", [
  ["circle", { cx: "6", cy: "6", r: "3" }],
  ["path", { d: "M8.12 8.12 12 12" }],
  ["path", { d: "M20 4 8.12 15.88" }],
  ["circle", { cx: "6", cy: "18", r: "3" }],
  ["path", { d: "M14.8 14.8 20 20" }]
]);
const SearchIcon = /* @__PURE__ */ icon("lucide lucide-search", [
  ["path", { d: "m21 21-4.34-4.34" }],
  ["circle", { cx: "11", cy: "11", r: "8" }]
]);
const SeparatorHorizontalIcon = /* @__PURE__ */ icon("lucide lucide-separator-horizontal", [
  ["path", { d: "m16 16-4 4-4-4" }],
  ["path", { d: "M3 12h18" }],
  ["path", { d: "m8 8 4-4 4 4" }]
]);
const SquareDashed = /* @__PURE__ */ icon("lucide lucide-square-dashed lucide-box-select", [
  ["path", { d: "M5 3a2 2 0 0 0-2 2" }],
  ["path", { d: "M19 3a2 2 0 0 1 2 2" }],
  ["path", { d: "M21 19a2 2 0 0 1-2 2" }],
  ["path", { d: "M5 21a2 2 0 0 1-2-2" }],
  ["path", { d: "M9 3h1" }],
  ["path", { d: "M9 21h1" }],
  ["path", { d: "M14 3h1" }],
  ["path", { d: "M14 21h1" }],
  ["path", { d: "M3 9v1" }],
  ["path", { d: "M21 9v1" }],
  ["path", { d: "M3 14v1" }],
  ["path", { d: "M21 14v1" }]
]);
const SquarePenIcon = /* @__PURE__ */ icon("lucide lucide-square-pen lucide-pen-box lucide-edit lucide-pen-square", [
  [
    "path",
    { d: "M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" }
  ],
  [
    "path",
    {
      d: "M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z"
    }
  ]
]);
const StickyNoteIcon = /* @__PURE__ */ icon("lucide lucide-sticky-note", [
  [
    "path",
    {
      d: "M21 9a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2z"
    }
  ],
  ["path", { d: "M15 3v5a1 1 0 0 0 1 1h5" }]
]);
const TableIcon = /* @__PURE__ */ icon("lucide lucide-table", [
  ["path", { d: "M12 3v18" }],
  ["rect", { width: "18", height: "18", x: "3", y: "3", rx: "2" }],
  ["path", { d: "M3 9h18" }],
  ["path", { d: "M3 15h18" }]
]);
const TableOfContentsIcon = /* @__PURE__ */ icon("lucide lucide-table-of-contents", [
  ["path", { d: "M16 5H3" }],
  ["path", { d: "M16 12H3" }],
  ["path", { d: "M16 19H3" }],
  ["path", { d: "M21 5h.01" }],
  ["path", { d: "M21 12h.01" }],
  ["path", { d: "M21 19h.01" }]
]);
const TextSelect = /* @__PURE__ */ icon("lucide lucide-square-dashed-text lucide-text-selection lucide-text-select", [
  ["path", { d: "M14 21h1" }],
  ["path", { d: "M14 3h1" }],
  ["path", { d: "M19 3a2 2 0 0 1 2 2" }],
  ["path", { d: "M21 14v1" }],
  ["path", { d: "M21 19a2 2 0 0 1-2 2" }],
  ["path", { d: "M21 9v1" }],
  ["path", { d: "M3 14v1" }],
  ["path", { d: "M3 9v1" }],
  ["path", { d: "M5 21a2 2 0 0 1-2-2" }],
  ["path", { d: "M5 3a2 2 0 0 0-2 2" }],
  ["path", { d: "M7 12h10" }],
  ["path", { d: "M7 16h6" }],
  ["path", { d: "M7 8h8" }],
  ["path", { d: "M9 21h1" }],
  ["path", { d: "M9 3h1" }]
]);
const Trash2 = /* @__PURE__ */ icon("lucide lucide-trash lucide-trash-2", [
  ["path", { d: "M10 11v6" }],
  ["path", { d: "M14 11v6" }],
  ["path", { d: "M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" }],
  ["path", { d: "M3 6h18" }],
  ["path", { d: "M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" }]
]);
const TypeIcon = /* @__PURE__ */ icon("lucide lucide-type", [
  ["path", { d: "M12 4v16" }],
  ["path", { d: "M4 7V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v2" }],
  ["path", { d: "M9 20h6" }]
]);
const UnderlineIcon = /* @__PURE__ */ icon("lucide lucide-underline", [
  ["path", { d: "M6 4v6a6 6 0 0 0 12 0V4" }],
  ["line", { x1: "4", x2: "20", y1: "20", y2: "20" }]
]);
const Undo2Icon = /* @__PURE__ */ icon("lucide lucide-undo-2", [
  ["path", { d: "M9 14 4 9l5-5" }],
  ["path", { d: "M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5 5.5 5.5 0 0 1-5.5 5.5H11" }]
]);
const UnlinkIcon = /* @__PURE__ */ icon("lucide lucide-link-broken lucide-unlink", [
  [
    "path",
    { d: "m11 6 1.5-1.5a5 5 0 0 1 8.415 3.51A5 5 0 0 1 19.5 11.5L18 13" }
  ],
  [
    "path",
    { d: "m13 18-1.5 1.5a5 5 0 0 1-8.415-3.51A5 5 0 0 1 4.5 12.5L6 11" }
  ],
  ["path", { d: "M17 20v2" }],
  ["path", { d: "M2 7h2" }],
  ["path", { d: "M20 17h2" }],
  ["path", { d: "M7 2v2" }]
]);
const XIcon = /* @__PURE__ */ icon("lucide lucide-x", [
  ["path", { d: "M18 6 6 18" }],
  ["path", { d: "m6 6 12 12" }]
]);

// src/ui/folio-ui.tsx
import { useContext as useContext2 } from "react";

// src/ui/defaults/date-picker-popover.tsx
import { sliceText } from "@stll/folio-core/utils/sliceText";
import { jsx as jsx5 } from "react/jsx-runtime";
import { c as _c5 } from "react/compiler-runtime";
const toISODate = (value) => {
  if (value === null) {
    return "";
  }
  if (value instanceof Date) {
    const year = value.getFullYear().toString().padStart(4, "0");
    const month = (value.getMonth() + 1).toString().padStart(2, "0");
    const day = value.getDate().toString().padStart(2, "0");
    return `${year}-${month}-${day}`;
  }
  return value.length >= 10 ? sliceText({ text: value, units: "codeUnits", end: 10 }) : value;
};
function DefaultDatePickerPopover(t0) {
  let $ = _c5(8);
  let { value, onChange, defaultOpen: t1 } = t0;
  let defaultOpen = t1 === undefined ? false : t1;
  let t2;
  if ($[0] !== onChange)
    t2 = (event) => onChange(event.target.value || null), $[0] = onChange, $[1] = t2;
  else
    t2 = $[1];
  let t3;
  if ($[2] !== value)
    t3 = toISODate(value), $[2] = value, $[3] = t3;
  else
    t3 = $[3];
  let t4;
  if ($[4] !== defaultOpen || $[5] !== t2 || $[6] !== t3)
    t4 = /* @__PURE__ */ jsx5("input", {
      autoFocus: defaultOpen,
      className: "folio-default-date-input",
      onChange: t2,
      type: "date",
      value: t3
    }), $[4] = defaultOpen, $[5] = t2, $[6] = t3, $[7] = t4;
  else
    t4 = $[7];
  return t4;
}

// src/ui/folio-ui.tsx
import { jsx as jsx6 } from "react/jsx-runtime";
import { c as _c6 } from "react/compiler-runtime";
const DEFAULT_COMPONENTS = {
  Button: DefaultButton,
  Dialog: {
    Root: lazyPart(({ DefaultDialog }) => DefaultDialog.Root),
    Portal: lazyPart(({ DefaultDialog }) => DefaultDialog.Portal),
    Backdrop: lazyPart(({ DefaultDialog }) => DefaultDialog.Backdrop),
    Popup: lazyPart(({ DefaultDialog }) => DefaultDialog.Popup),
    Title: lazyPart(({ DefaultDialog }) => DefaultDialog.Title),
    Close: lazyPart(({ DefaultDialog }) => DefaultDialog.Close)
  },
  Select: {
    Root: lazyPart(({ DefaultSelect }) => DefaultSelect.Root),
    Trigger: lazyPart(({ DefaultSelect }) => DefaultSelect.Trigger),
    Value: lazyPart(({ DefaultSelect }) => DefaultSelect.Value),
    Popup: lazyPart(({ DefaultSelect }) => DefaultSelect.Popup),
    Item: lazyPart(({ DefaultSelect }) => DefaultSelect.Item)
  },
  Menu: {
    Root: lazyPart(({ DefaultMenu }) => DefaultMenu.Root),
    Trigger: lazyPart(({ DefaultMenu }) => DefaultMenu.Trigger),
    Popup: lazyPart(({ DefaultMenu }) => DefaultMenu.Popup),
    Item: lazyPart(({ DefaultMenu }) => DefaultMenu.Item),
    CheckboxItem: lazyPart(({ DefaultMenu }) => DefaultMenu.CheckboxItem),
    Group: lazyPart(({ DefaultMenu }) => DefaultMenu.Group),
    GroupLabel: lazyPart(({ DefaultMenu }) => DefaultMenu.GroupLabel),
    Separator: lazyPart(({ DefaultMenu }) => DefaultMenu.Separator)
  },
  Popover: {
    Root: lazyPart(({ DefaultPopover }) => DefaultPopover.Root),
    Trigger: lazyPart(({ DefaultPopover }) => DefaultPopover.Trigger),
    Popup: lazyPart(({ DefaultPopover }) => DefaultPopover.Popup),
    Close: lazyPart(({ DefaultPopover }) => DefaultPopover.Close)
  },
  Input: lazyPart(({ DefaultInput }) => DefaultInput),
  Checkbox: lazyPart(({ DefaultCheckbox }) => DefaultCheckbox),
  ColorPicker: lazyPart(({ DefaultColorPicker }) => DefaultColorPicker),
  DatePickerPopover: DefaultDatePickerPopover,
  OutlineRail: DefaultOutlineRail
};
function resolveFolioComponents(components) {
  return components ? { ...DEFAULT_COMPONENTS, ...components } : DEFAULT_COMPONENTS;
}
function FolioUIProvider2(t0) {
  let $ = _c6(3);
  let { components, children } = t0;
  let t1;
  if ($[0] !== children || $[1] !== components)
    t1 = /* @__PURE__ */ jsx6(FolioUIOverridesProvider, {
      components,
      children
    }), $[0] = children, $[1] = components, $[2] = t1;
  else
    t1 = $[2];
  return t1;
}
function useFolioUI() {
  let $ = _c6(2);
  let overrides = useContext2(FolioUIOverridesContext);
  let t0;
  if ($[0] !== overrides)
    t0 = resolveFolioComponents(overrides), $[0] = overrides, $[1] = t0;
  else
    t0 = $[1];
  return t0;
}

export { __MEMO_CACHE_SENTINEL, __EARLY_RETURN_SENTINEL, cn, ControlReasonHint, FolioUIOverridesProvider, FolioButton, FolioOutlineRail, preloadDefaultPrimitives, AlertCircleIcon, AlertTriangleIcon, AlignCenterIcon, AlignJustifyIcon, AlignLeftIcon, AlignRightIcon, ArrowDownToLine, ArrowLeftToLine, ArrowRightToLine, ArrowUpToLine, BaselineIcon, BoldIcon, CheckIcon, ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, ChevronUpIcon, ClipboardCopyIcon, ClipboardPaste, Copy, EyeIcon, FileIcon, GlobeIcon, Grid3x3, ImageIcon, IndentDecreaseIcon, IndentIncreaseIcon, InfoIcon, ItalicIcon, LinkIcon, ListIcon, ListOrderedIcon, ListTreeIcon, MessageSquarePlus, MessageSquareTextIcon, MoreHorizontalIcon, MoreVerticalIcon, OmegaIcon, PaintbrushIcon, PanelLeftOpenIcon, PenLineIcon, PencilIcon, PilcrowIcon, Redo2Icon, RulerIcon, Scissors, SearchIcon, SeparatorHorizontalIcon, SquareDashed, SquarePenIcon, StickyNoteIcon, TableIcon, TableOfContentsIcon, TextSelect, Trash2, TypeIcon, UnderlineIcon, Undo2Icon, UnlinkIcon, XIcon, FolioUIProvider2, useFolioUI };
