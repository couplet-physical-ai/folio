import {
  __MEMO_CACHE_SENTINEL,
  cn,
  ControlReasonHint,
  AlignCenterIcon,
  AlignJustifyIcon,
  AlignLeftIcon,
  AlignRightIcon,
  BaselineIcon,
  BoldIcon,
  ChevronDownIcon,
  ImageIcon,
  IndentDecreaseIcon,
  IndentIncreaseIcon,
  ItalicIcon,
  ListIcon,
  ListOrderedIcon,
  MoreHorizontalIcon,
  OmegaIcon,
  PaintbrushIcon,
  PilcrowIcon,
  Redo2Icon,
  RulerIcon,
  SeparatorHorizontalIcon,
  TableIcon,
  TableOfContentsIcon,
  UnderlineIcon,
  Undo2Icon,
  useFolioUI
} from "./chunk-39rhr2fe.js";

// src/utils/contained-handler.ts
const containedHandler = (handler) => (event) => {
  if (handler === undefined) {
    return;
  }
  if (event.target instanceof Node && !event.currentTarget.contains(event.target)) {
    return;
  }
  handler(event);
};

// src/components/panelDrawer.tsx
import { useEffect, useRef } from "react";
import { jsx } from "react/jsx-runtime";
import { c as _c } from "react/compiler-runtime";
const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
const LIST_TAB_STOP = ':is(ol, ul) :is(button, [href], [tabindex]):not([tabindex="-1"])';
const initialFocusTarget = (container, initial) => {
  if (initial === "container") {
    return container;
  }
  return container.querySelector('[aria-current="true"]') ?? container.querySelector(LIST_TAB_STOP) ?? container.querySelector(FOCUSABLE) ?? container;
};
const useDrawerFocus = (options) => {
  let $ = _c(9);
  let { container, onClose, returnFocusTarget } = options;
  let initial = options.initial ?? "item";
  let onCloseRef = useRef(onClose);
  let t0, t1;
  if ($[0] !== onClose)
    t0 = () => {
      onCloseRef.current = onClose;
    }, t1 = [
      onClose
    ], $[0] = onClose, $[1] = t0, $[2] = t1;
  else
    t0 = $[1], t1 = $[2];
  useEffect(t0, t1);
  let active = onClose !== null;
  let t2, t3;
  if ($[3] !== active || $[4] !== container || $[5] !== initial || $[6] !== returnFocusTarget)
    t2 = () => {
      if (!active) {
        return;
      }
      let previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      let element = container.current;
      if (element)
        initialFocusTarget(element, initial).focus({
          preventScroll: true
        });
      let handleKeyDown = (event) => {
        if (event.key !== "Escape" || event.defaultPrevented) {
          return;
        }
        event.preventDefault();
        onCloseRef.current?.();
      };
      document.addEventListener("keydown", handleKeyDown);
      return () => {
        document.removeEventListener("keydown", handleKeyDown);
        let returnTarget = returnFocusTarget?.();
        let target = returnTarget?.isConnected ? returnTarget : previous;
        if (target?.isConnected)
          target.focus({
            preventScroll: true
          });
      };
    }, t3 = [
      active,
      container,
      initial,
      returnFocusTarget
    ], $[3] = active, $[4] = container, $[5] = initial, $[6] = returnFocusTarget, $[7] = t2, $[8] = t3;
  else
    t2 = $[7], t3 = $[8];
  useEffect(t2, t3);
};
const PanelScrim = (t0) => {
  let $ = _c(2);
  let { onDismiss } = t0;
  let t1;
  if ($[0] !== onDismiss)
    t1 = /* @__PURE__ */ jsx("div", {
      "aria-hidden": "true",
      className: "folio-panel-scrim",
      "data-testid": "folio-panel-scrim",
      onMouseDown: (event) => {
        event.preventDefault();
        onDismiss();
      }
    }), $[0] = onDismiss, $[1] = t1;
  else
    t1 = $[1];
  return t1;
};

// src/components/toast.ts
const toast = (msg) => {
  const existing = document.querySelector("[data-folio-toast]");
  if (existing) {
    return;
  }
  const el = document.createElement("div");
  el.dataset["folioToast"] = "";
  el.textContent = msg;
  Object.assign(el.style, {
    position: "fixed",
    bottom: "24px",
    left: "50%",
    transform: "translateX(-50%)",
    padding: "10px 20px",
    borderRadius: "8px",
    background: "var(--popover, #1f1f1f)",
    color: "var(--popover-foreground, #fff)",
    fontSize: "13px",
    boxShadow: "0 4px 12px var(--doc-shadow-lg, rgba(0,0,0,0.25))",
    zIndex: "9999",
    pointerEvents: "none",
    opacity: "0",
    transition: "opacity 200ms"
  });
  document.body.append(el);
  requestAnimationFrame(() => {
    el.style.opacity = "1";
  });
  setTimeout(() => {
    el.style.opacity = "0";
    setTimeout(() => el.remove(), 200);
  }, 3000);
};

// src/components/ui/ListButtons.tsx
import { useTranslations as useTranslations2 } from "use-intl";
import {
  listStateLevel,
  NO_LIST_STATE
} from "@stll/folio-core/prosemirror";

// src/components/toolbarReadOnly.ts
import { useMemo } from "react";
import { useTranslations } from "use-intl";
import {
  READ_ONLY_REASON_MESSAGE_KEY
} from "@stll/folio-core/managers/EditorModeManager";
import {
  isButtonActivationKey,
  refuseReadOnlyKey
} from "@stll/folio-core/paged-layout/readOnlyEditAttempt";
const useReadOnlyGate = (readOnly) => {
  const t = useTranslations("folio");
  const reason = readOnly?.reason;
  const onEditAttempt = readOnly?.onEditAttempt;
  return useMemo(() => reason === undefined || onEditAttempt === undefined ? null : {
    description: t(READ_ONLY_REASON_MESSAGE_KEY[reason]),
    onEditAttempt
  }, [onEditAttempt, reason, t]);
};
const INERT_CONTROL_CLASS = "cursor-not-allowed text-[var(--doc-text-subtle)] opacity-[0.16] disabled:hover:bg-transparent disabled:hover:text-[var(--doc-text-subtle)] aria-disabled:hover:bg-transparent aria-disabled:hover:text-[var(--doc-text-subtle)]";
const readOnlyButtonProps = (gate) => ({
  "aria-disabled": true,
  disabledReason: gate.description,
  onClick: (event) => {
    if (event.detail > 1)
      return;
    gate.onEditAttempt();
  },
  onKeyDown: (event) => {
    if (isButtonActivationKey(event)) {
      refuseReadOnlyKey(event, gate.onEditAttempt);
    }
  }
});

// src/components/ui/ListButtons.tsx
import { jsx as jsx2, jsxs, Fragment } from "react/jsx-runtime";
import { c as _c2 } from "react/compiler-runtime";
const createDefaultListState = () => NO_LIST_STATE;
const ICON_SIZE = 16;
const btnCls = (active, inert, compact) => cn("flex items-center justify-center rounded transition-colors", compact ? "size-7" : "size-8", active ? "bg-[var(--doc-primary-light)] text-[var(--doc-text)]" : "text-[var(--doc-text-muted)] hover:bg-[var(--doc-primary-light)]", inert && INERT_CONTROL_CLASS);
const preventMouseDownDefault = (event) => event.preventDefault();
function ListButton(t0) {
  let $ = _c2(21);
  let { label, pressed, active, compact, onClick, unavailable, readOnlyGate, children } = t0;
  let gate = unavailable ? null : readOnlyGate ?? null;
  let t1;
  if ($[0] !== gate)
    t1 = gate === null ? null : readOnlyButtonProps(gate), $[0] = gate, $[1] = t1;
  else
    t1 = $[1];
  let gated = t1;
  let t2;
  if ($[2] !== gated || $[3] !== label || $[4] !== onClick || $[5] !== unavailable)
    t2 = gated === null ? {
      disabled: unavailable,
      onClick,
      title: label
    } : {
      "aria-disabled": gated["aria-disabled"],
      onClick: gated.onClick,
      onKeyDown: gated.onKeyDown
    }, $[2] = gated, $[3] = label, $[4] = onClick, $[5] = unavailable, $[6] = t2;
  else
    t2 = $[6];
  let stateProps = t2;
  const t3 = gated !== null || unavailable;
  let t4;
  if ($[7] !== active || $[8] !== compact || $[9] !== t3)
    t4 = btnCls(active, t3, compact), $[7] = active, $[8] = compact, $[9] = t3, $[10] = t4;
  else
    t4 = $[10];
  let t5;
  if ($[11] !== gated || $[12] !== label)
    t5 = gated !== null && /* @__PURE__ */ jsx2(ControlReasonHint, {
      reason: gated.disabledReason,
      label
    }), $[11] = gated, $[12] = label, $[13] = t5;
  else
    t5 = $[13];
  let t6;
  if ($[14] !== children || $[15] !== label || $[16] !== pressed || $[17] !== stateProps || $[18] !== t4 || $[19] !== t5)
    t6 = /* @__PURE__ */ jsxs("button", {
      type: "button",
      "aria-label": label,
      "aria-pressed": pressed,
      className: t4,
      onMouseDown: preventMouseDownDefault,
      ...stateProps,
      children: [
        children,
        t5
      ]
    }), $[14] = children, $[15] = label, $[16] = pressed, $[17] = stateProps, $[18] = t4, $[19] = t5, $[20] = t6;
  else
    t6 = $[20];
  return t6;
}
function ListButtons(t0) {
  let $ = _c2(33);
  let { listState, onBulletList, onNumberedList, onIndent, onOutdent, readOnlyGate, showIndentButtons: t1, compact: t2, hasIndent: t3 } = t0;
  let showIndentButtons = t1 === undefined ? true : t1;
  let compact = t2 === undefined ? false : t2;
  let hasIndent = t3 === undefined ? false : t3;
  let t = useTranslations2("folio");
  let isBullet = listState?.type === "bullet";
  let isNumbered = listState?.type === "numbered";
  let canOutdent = listStateLevel(listState) > 0 || hasIndent;
  let t4;
  if ($[0] !== t)
    t4 = t("listFormatting"), $[0] = t, $[1] = t4;
  else
    t4 = $[1];
  let t5;
  if ($[2] !== t)
    t5 = t("bulletList"), $[2] = t, $[3] = t5;
  else
    t5 = $[3];
  let t6;
  if ($[4] === __MEMO_CACHE_SENTINEL)
    t6 = /* @__PURE__ */ jsx2(ListIcon, {
      size: ICON_SIZE
    }), $[4] = t6;
  else
    t6 = $[4];
  let t7;
  if ($[5] !== compact || $[6] !== isBullet || $[7] !== onBulletList || $[8] !== readOnlyGate || $[9] !== t5)
    t7 = /* @__PURE__ */ jsx2(ListButton, {
      label: t5,
      pressed: isBullet,
      active: isBullet,
      compact,
      onClick: onBulletList,
      unavailable: false,
      readOnlyGate,
      children: t6
    }), $[5] = compact, $[6] = isBullet, $[7] = onBulletList, $[8] = readOnlyGate, $[9] = t5, $[10] = t7;
  else
    t7 = $[10];
  let t8;
  if ($[11] !== t)
    t8 = t("numberedList"), $[11] = t, $[12] = t8;
  else
    t8 = $[12];
  let t9;
  if ($[13] === __MEMO_CACHE_SENTINEL)
    t9 = /* @__PURE__ */ jsx2(ListOrderedIcon, {
      size: ICON_SIZE
    }), $[13] = t9;
  else
    t9 = $[13];
  let t10;
  if ($[14] !== compact || $[15] !== isNumbered || $[16] !== onNumberedList || $[17] !== readOnlyGate || $[18] !== t8)
    t10 = /* @__PURE__ */ jsx2(ListButton, {
      label: t8,
      pressed: isNumbered,
      active: isNumbered,
      compact,
      onClick: onNumberedList,
      unavailable: false,
      readOnlyGate,
      children: t9
    }), $[14] = compact, $[15] = isNumbered, $[16] = onNumberedList, $[17] = readOnlyGate, $[18] = t8, $[19] = t10;
  else
    t10 = $[19];
  let t11;
  if ($[20] !== canOutdent || $[21] !== compact || $[22] !== onIndent || $[23] !== onOutdent || $[24] !== readOnlyGate || $[25] !== showIndentButtons || $[26] !== t)
    t11 = showIndentButtons && /* @__PURE__ */ jsxs(Fragment, {
      children: [
        /* @__PURE__ */ jsx2("span", {
          className: "mx-1.5 h-5 w-px bg-[var(--doc-border)]",
          role: "separator"
        }),
        /* @__PURE__ */ jsx2(ListButton, {
          label: t("decreaseIndent"),
          active: false,
          compact,
          onClick: onOutdent,
          unavailable: !canOutdent,
          readOnlyGate,
          children: /* @__PURE__ */ jsx2(IndentDecreaseIcon, {
            size: ICON_SIZE
          })
        }),
        /* @__PURE__ */ jsx2(ListButton, {
          label: t("increaseIndent"),
          active: false,
          compact,
          onClick: onIndent,
          unavailable: false,
          readOnlyGate,
          children: /* @__PURE__ */ jsx2(IndentIncreaseIcon, {
            size: ICON_SIZE
          })
        })
      ]
    }), $[20] = canOutdent, $[21] = compact, $[22] = onIndent, $[23] = onOutdent, $[24] = readOnlyGate, $[25] = showIndentButtons, $[26] = t, $[27] = t11;
  else
    t11 = $[27];
  let t12;
  if ($[28] !== t10 || $[29] !== t11 || $[30] !== t4 || $[31] !== t7)
    t12 = /* @__PURE__ */ jsxs("div", {
      className: "inline-flex items-center gap-1",
      role: "group",
      "aria-label": t4,
      children: [
        t7,
        t10,
        t11
      ]
    }), $[28] = t10, $[29] = t11, $[30] = t4, $[31] = t7, $[32] = t12;
  else
    t12 = $[32];
  return t12;
}

// src/components/FormattingBar.tsx
import {
  useCallback as useCallback6,
  useEffect as useEffect2,
  useLayoutEffect,
  useMemo as useMemo7,
  useRef as useRef2,
  useState
} from "react";
import { useTranslations as useTranslations6 } from "use-intl";
import { isFocusInInputLike } from "@stll/folio-core/managers/editorShortcuts";
import { refuseReadOnlyKey as refuseReadOnlyKey2 } from "@stll/folio-core/paged-layout/readOnlyEditAttempt";

// src/components/formattingShortcutPolicy.ts
const shouldClaimRightAlignmentShortcut = ({
  ctrlKey,
  metaKey
}) => ctrlKey && !metaKey;

// src/components/toolbarPrimitives.tsx
import React from "react";
import { jsx as jsx3, jsxs as jsxs2, Fragment as Fragment2 } from "react/jsx-runtime";
import { c as _c3 } from "react/compiler-runtime";
function ToolbarButton(t0) {
  let $ = _c3(46);
  let active, ariaLabel, children, className, disabledReason, onClick, onDoubleClick, onMouseDown, passThrough, readOnlyGate, t1, testId, title;
  if ($[0] !== t0)
    ({
      active,
      disabled: t1,
      disabledReason,
      readOnlyGate,
      title,
      onClick,
      onDoubleClick,
      children,
      className,
      ariaLabel,
      testId,
      onMouseDown,
      ...passThrough
    } = t0), $[0] = t0, $[1] = active, $[2] = ariaLabel, $[3] = children, $[4] = className, $[5] = disabledReason, $[6] = onClick, $[7] = onDoubleClick, $[8] = onMouseDown, $[9] = passThrough, $[10] = readOnlyGate, $[11] = t1, $[12] = testId, $[13] = title;
  else
    active = $[1], ariaLabel = $[2], children = $[3], className = $[4], disabledReason = $[5], onClick = $[6], onDoubleClick = $[7], onMouseDown = $[8], passThrough = $[9], readOnlyGate = $[10], t1 = $[11], testId = $[12], title = $[13];
  let disabled = t1 === undefined ? false : t1;
  let t2;
  if ($[14] !== ariaLabel || $[15] !== title)
    t2 = toToolbarTestId(ariaLabel) || toToolbarTestId(title, {
      stripParentheses: true
    }), $[14] = ariaLabel, $[15] = title, $[16] = t2;
  else
    t2 = $[16];
  let derivedTestId = t2;
  let resolvedTestId = testId ?? (derivedTestId ? `toolbar-${derivedTestId}` : undefined);
  let t3;
  if ($[17] !== onMouseDown)
    t3 = (e) => {
      e.preventDefault();
      onMouseDown?.(e);
    }, $[17] = onMouseDown, $[18] = t3;
  else
    t3 = $[18];
  let handleMouseDown = t3;
  let gate = disabled || disabledReason !== undefined ? null : readOnlyGate ?? null;
  let t4;
  if ($[19] !== gate)
    t4 = gate === null ? null : readOnlyButtonProps(gate), $[19] = gate, $[20] = t4;
  else
    t4 = $[20];
  let gated = t4;
  let reason = disabled ? undefined : disabledReason ?? gated?.disabledReason;
  let inert = disabled || reason !== undefined;
  let t5;
  if ($[21] !== reason || $[22] !== title)
    t5 = reason === undefined && title ? {
      title
    } : {}, $[21] = reason, $[22] = title, $[23] = t5;
  else
    t5 = $[23];
  let nameHint = t5;
  const t6 = active && "bg-[var(--doc-primary-light)] text-[var(--doc-text)] hover:bg-[var(--doc-primary-light)]";
  const t7 = inert && INERT_CONTROL_CLASS;
  let t8;
  if ($[24] !== className || $[25] !== t6 || $[26] !== t7)
    t8 = cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-md", "transition-colors duration-100", "antialiased", "text-[var(--doc-text-muted)] hover:bg-[var(--doc-primary-light)] hover:text-[var(--doc-text)]", t6, t7, className), $[24] = className, $[25] = t6, $[26] = t7, $[27] = t8;
  else
    t8 = $[27];
  const t9 = gated?.onClick ?? (inert ? undefined : onClick);
  const t10 = gated?.onKeyDown ?? passThrough.onKeyDown;
  const t11 = inert ? undefined : onDoubleClick;
  const t12 = reason === undefined ? undefined : true;
  const t13 = ariaLabel || title;
  let t14;
  if ($[28] !== reason || $[29] !== title)
    t14 = reason !== undefined && /* @__PURE__ */ jsx3(ControlReasonHint, {
      reason,
      label: title
    }), $[28] = reason, $[29] = title, $[30] = t14;
  else
    t14 = $[30];
  let t15;
  if ($[31] !== active || $[32] !== children || $[33] !== disabled || $[34] !== handleMouseDown || $[35] !== nameHint || $[36] !== passThrough || $[37] !== resolvedTestId || $[38] !== t10 || $[39] !== t11 || $[40] !== t12 || $[41] !== t13 || $[42] !== t14 || $[43] !== t8 || $[44] !== t9)
    t15 = /* @__PURE__ */ jsxs2("button", {
      ...passThrough,
      ...nameHint,
      type: "button",
      className: t8,
      onMouseDown: handleMouseDown,
      onClick: t9,
      onKeyDown: t10,
      onDoubleClick: t11,
      disabled,
      "aria-disabled": t12,
      "aria-pressed": active,
      "aria-label": t13,
      "data-testid": resolvedTestId,
      children: [
        children,
        t14
      ]
    }), $[31] = active, $[32] = children, $[33] = disabled, $[34] = handleMouseDown, $[35] = nameHint, $[36] = passThrough, $[37] = resolvedTestId, $[38] = t10, $[39] = t11, $[40] = t12, $[41] = t13, $[42] = t14, $[43] = t8, $[44] = t9, $[45] = t15;
  else
    t15 = $[45];
  return t15;
}
function ReadOnlyPicker(t0) {
  let $ = _c3(23);
  let { gate, ariaLabel, children, valueLabel, width, labelStyle, className, testId } = t0;
  let purposeId = React.useId();
  let valueId = React.useId();
  let t1;
  if ($[0] !== width)
    t1 = width === undefined ? undefined : {
      width
    }, $[0] = width, $[1] = t1;
  else
    t1 = $[1];
  let style = t1;
  const t2 = `${purposeId} ${valueId}`;
  const t3 = width !== undefined && "px-2";
  let t4;
  if ($[2] !== className || $[3] !== t3)
    t4 = cn("gap-0.5", t3, className), $[2] = className, $[3] = t3, $[4] = t4;
  else
    t4 = $[4];
  let t5;
  if ($[5] !== ariaLabel || $[6] !== purposeId)
    t5 = /* @__PURE__ */ jsx3("span", {
      id: purposeId,
      hidden: true,
      children: ariaLabel
    }), $[5] = ariaLabel, $[6] = purposeId, $[7] = t5;
  else
    t5 = $[7];
  let t6;
  if ($[8] !== children || $[9] !== labelStyle || $[10] !== valueId || $[11] !== valueLabel)
    t6 = valueLabel === undefined ? /* @__PURE__ */ jsx3("span", {
      id: valueId,
      className: "min-w-0 truncate text-sm",
      style: labelStyle,
      children
    }) : /* @__PURE__ */ jsxs2(Fragment2, {
      children: [
        /* @__PURE__ */ jsx3("span", {
          id: valueId,
          hidden: true,
          children: valueLabel
        }),
        children
      ]
    }), $[8] = children, $[9] = labelStyle, $[10] = valueId, $[11] = valueLabel, $[12] = t6;
  else
    t6 = $[12];
  let t7;
  if ($[13] === __MEMO_CACHE_SENTINEL)
    t7 = /* @__PURE__ */ jsx3(ChevronDownIcon, {
      size: 12,
      className: "shrink-0"
    }), $[13] = t7;
  else
    t7 = $[13];
  let t8;
  if ($[14] !== ariaLabel || $[15] !== gate || $[16] !== style || $[17] !== t2 || $[18] !== t4 || $[19] !== t5 || $[20] !== t6 || $[21] !== testId)
    t8 = /* @__PURE__ */ jsxs2(ToolbarButton, {
      readOnlyGate: gate,
      ariaLabel,
      "aria-labelledby": t2,
      testId,
      className: t4,
      style,
      children: [
        t5,
        t6,
        t7
      ]
    }), $[14] = ariaLabel, $[15] = gate, $[16] = style, $[17] = t2, $[18] = t4, $[19] = t5, $[20] = t6, $[21] = testId, $[22] = t8;
  else
    t8 = $[22];
  return t8;
}

class KeepFocusAcrossSwap extends React.Component {
  scopeRef = React.createRef();
  getSnapshotBeforeUpdate(prevProps) {
    const scope = this.scopeRef.current;
    return prevProps.swapped !== this.props.swapped && scope !== null && scope.contains(document.activeElement);
  }
  componentDidUpdate(_prevProps, _prevState, hadFocus) {
    if (!hadFocus)
      return;
    this.scopeRef.current?.querySelector('button, [role="combobox"]')?.focus();
  }
  render() {
    return /* @__PURE__ */ jsx3("span", {
      ref: this.scopeRef,
      className: "contents",
      children: this.props.children
    });
  }
}
function toToolbarTestId(value, options = {}) {
  if (!value) {
    return;
  }
  const normalized = options.stripParentheses ? stripParentheticalText(value) : value;
  return normalized.trim().toLowerCase().split(/\s+/u).join("-");
}
function stripParentheticalText(value) {
  let result = "";
  let depth = 0;
  for (const char of value) {
    if (char === "(") {
      depth++;
      continue;
    }
    if (char === ")") {
      depth = Math.max(0, depth - 1);
      continue;
    }
    if (depth === 0) {
      result += char;
    }
  }
  return result;
}
function ToolbarGroup(t0) {
  let $ = _c3(6);
  let { label, children, className } = t0;
  let t1;
  if ($[0] !== className)
    t1 = cn("flex items-center gap-0.5", className), $[0] = className, $[1] = t1;
  else
    t1 = $[1];
  let t2;
  if ($[2] !== children || $[3] !== label || $[4] !== t1)
    t2 = /* @__PURE__ */ jsx3("div", {
      className: t1,
      role: "group",
      "aria-label": label,
      children
    }), $[2] = children, $[3] = label, $[4] = t1, $[5] = t2;
  else
    t2 = $[5];
  return t2;
}
function ToolbarSeparator() {
  let $ = _c3(1);
  let t0;
  if ($[0] === __MEMO_CACHE_SENTINEL)
    t0 = /* @__PURE__ */ jsx3("div", {
      className: "mx-1 h-6 w-px shrink-0 bg-[var(--doc-border)] sm:mx-2",
      role: "separator"
    }), $[0] = t0;
  else
    t0 = $[0];
  return t0;
}

// src/components/ui/AlignmentButtons.tsx
import { useCallback, useMemo as useMemo2 } from "react";
import { panic } from "better-result";
import { useTranslations as useTranslations3 } from "use-intl";
import { jsx as jsx4, jsxs as jsxs3 } from "react/jsx-runtime";
import { c as _c4 } from "react/compiler-runtime";
function _temp(event) {
  return event.preventDefault();
}
const ICON_SIZE2 = 16;
const stopMouseDownPropagation = (event) => event.stopPropagation();
const OPTIONS = [
  {
    value: "left",
    label: "Align Left",
    shortcut: "Ctrl+L",
    Icon: AlignLeftIcon
  },
  {
    value: "center",
    label: "Center",
    shortcut: "Ctrl+E",
    Icon: AlignCenterIcon
  },
  {
    value: "right",
    label: "Align Right",
    shortcut: "Ctrl+R",
    Icon: AlignRightIcon
  },
  {
    value: "both",
    label: "Justify",
    shortcut: "Ctrl+J",
    Icon: AlignJustifyIcon
  }
];
const OPTION_LABEL_KEY = {
  left: "alignLeft",
  center: "alignCenter",
  right: "alignRight",
  both: "justify"
};
function AlignmentButtons(t0) {
  let $ = _c4(35);
  let { value: t1, onChange, readOnlyGate } = t0;
  let value = t1 === undefined ? "left" : t1;
  let t = useTranslations3("folio");
  let { Root: Popover, Trigger: PopoverTrigger, Popup: PopoverPopup, Close: PopoverClose } = useFolioUI().Popover;
  let defaultOption = OPTIONS[0];
  if (!defaultOption)
    panic("AlignmentButtons: OPTIONS is empty");
  let t2;
  if ($[0] !== value)
    t2 = OPTIONS.find((o) => o.value === value) ?? defaultOption, $[0] = value, $[1] = t2;
  else
    t2 = $[1];
  let current = t2;
  if (readOnlyGate) {
    let t3;
    if ($[2] !== t)
      t3 = t("alignmentGroup"), $[2] = t, $[3] = t3;
    else
      t3 = $[3];
    const t4 = OPTION_LABEL_KEY[current.value];
    let t5;
    if ($[4] !== t || $[5] !== t4)
      t5 = t(t4), $[4] = t, $[5] = t4, $[6] = t5;
    else
      t5 = $[6];
    let t6;
    if ($[7] !== current.Icon)
      t6 = /* @__PURE__ */ jsx4(current.Icon, {
        size: ICON_SIZE2
      }), $[7] = current.Icon, $[8] = t6;
    else
      t6 = $[8];
    let t7;
    if ($[9] !== readOnlyGate || $[10] !== t3 || $[11] !== t5 || $[12] !== t6)
      t7 = /* @__PURE__ */ jsx4(ReadOnlyPicker, {
        gate: readOnlyGate,
        ariaLabel: t3,
        valueLabel: t5,
        testId: "toolbar-alignment",
        children: t6
      }), $[9] = readOnlyGate, $[10] = t3, $[11] = t5, $[12] = t6, $[13] = t7;
    else
      t7 = $[13];
    return t7;
  }
  let t3;
  if ($[14] === __MEMO_CACHE_SENTINEL)
    t3 = cn("flex h-8 w-8 items-center justify-center rounded-md transition-colors", "text-[var(--doc-text-muted)] hover:bg-[var(--doc-primary-light)] hover:text-[var(--doc-text)]"), $[14] = t3;
  else
    t3 = $[14];
  let t4;
  if ($[15] !== t)
    t4 = t("alignmentGroup"), $[15] = t, $[16] = t4;
  else
    t4 = $[16];
  let t5;
  if ($[17] !== current.Icon)
    t5 = /* @__PURE__ */ jsx4(current.Icon, {
      size: ICON_SIZE2
    }), $[17] = current.Icon, $[18] = t5;
  else
    t5 = $[18];
  let t6;
  if ($[19] === __MEMO_CACHE_SENTINEL)
    t6 = /* @__PURE__ */ jsx4(ChevronDownIcon, {
      size: 12,
      className: "-ms-0.5"
    }), $[19] = t6;
  else
    t6 = $[19];
  let t7;
  if ($[20] !== PopoverTrigger || $[21] !== t4 || $[22] !== t5)
    t7 = /* @__PURE__ */ jsxs3(PopoverTrigger, {
      className: t3,
      "aria-label": t4,
      "data-testid": "toolbar-alignment",
      children: [
        t5,
        t6
      ]
    }), $[20] = PopoverTrigger, $[21] = t4, $[22] = t5, $[23] = t7;
  else
    t7 = $[23];
  let t8;
  if ($[24] !== PopoverClose || $[25] !== onChange || $[26] !== value)
    t8 = OPTIONS.map((opt) => /* @__PURE__ */ jsx4(AlignmentOption, {
      PopoverClose,
      option: opt,
      selected: value === opt.value,
      onChange
    }, opt.value)), $[24] = PopoverClose, $[25] = onChange, $[26] = value, $[27] = t8;
  else
    t8 = $[27];
  let t9;
  if ($[28] !== PopoverPopup || $[29] !== t8)
    t9 = /* @__PURE__ */ jsx4(PopoverPopup, {
      side: "bottom",
      sideOffset: 4,
      className: "flex gap-0.5 p-1",
      onMouseDown: stopMouseDownPropagation,
      children: t8
    }), $[28] = PopoverPopup, $[29] = t8, $[30] = t9;
  else
    t9 = $[30];
  let t10;
  if ($[31] !== Popover || $[32] !== t7 || $[33] !== t9)
    t10 = /* @__PURE__ */ jsxs3(Popover, {
      children: [
        t7,
        t9
      ]
    }), $[31] = Popover, $[32] = t7, $[33] = t9, $[34] = t10;
  else
    t10 = $[34];
  return t10;
}
function AlignmentOption(t0) {
  let $ = _c4(16);
  let { PopoverClose, option, selected, onChange } = t0;
  let handleMouseDown = _temp;
  let t1;
  if ($[0] !== onChange || $[1] !== option.value)
    t1 = () => onChange?.(option.value), $[0] = onChange, $[1] = option.value, $[2] = t1;
  else
    t1 = $[2];
  let handleClick = t1;
  const t2 = selected ? "bg-[var(--doc-primary-light)] text-[var(--doc-text)]" : "text-[var(--doc-text)] hover:bg-[var(--doc-primary-light)]";
  let t3;
  if ($[3] !== t2)
    t3 = cn("flex size-8 items-center justify-center rounded transition-colors", t2), $[3] = t2, $[4] = t3;
  else
    t3 = $[4];
  const t4 = `alignment-${option.value}`;
  const t5 = `${option.label} (${option.shortcut})`;
  let t6;
  if ($[5] !== handleClick || $[6] !== t3 || $[7] !== t4 || $[8] !== t5)
    t6 = /* @__PURE__ */ jsx4("button", {
      className: t3,
      "data-testid": t4,
      onMouseDown: handleMouseDown,
      onClick: handleClick,
      title: t5,
      type: "button"
    }), $[5] = handleClick, $[6] = t3, $[7] = t4, $[8] = t5, $[9] = t6;
  else
    t6 = $[9];
  let trigger = t6;
  let t7;
  if ($[10] !== option.Icon)
    t7 = /* @__PURE__ */ jsx4(option.Icon, {
      size: ICON_SIZE2
    }), $[10] = option.Icon, $[11] = t7;
  else
    t7 = $[11];
  let t8;
  if ($[12] !== PopoverClose || $[13] !== t7 || $[14] !== trigger)
    t8 = /* @__PURE__ */ jsx4(PopoverClose, {
      render: trigger,
      children: t7
    }), $[12] = PopoverClose, $[13] = t7, $[14] = trigger, $[15] = t8;
  else
    t8 = $[15];
  return t8;
}

// src/components/ui/FontPicker.tsx
import { useCallback as useCallback2, useMemo as useMemo3 } from "react";
import { useTranslations as useTranslations4 } from "use-intl";
import { jsx as jsx5, jsxs as jsxs4 } from "react/jsx-runtime";
import { c as _c5 } from "react/compiler-runtime";
const DEFAULT_FONTS = [
  {
    name: "Arial",
    fontFamily: "Arial, Helvetica, sans-serif",
    category: "sans-serif"
  },
  {
    name: "Calibri",
    fontFamily: '"Calibri", Arial, sans-serif',
    category: "sans-serif"
  },
  {
    name: "Helvetica",
    fontFamily: "Helvetica, Arial, sans-serif",
    category: "sans-serif"
  },
  {
    name: "Verdana",
    fontFamily: "Verdana, Geneva, sans-serif",
    category: "sans-serif"
  },
  {
    name: "Open Sans",
    fontFamily: '"Open Sans", sans-serif',
    category: "sans-serif"
  },
  { name: "Roboto", fontFamily: "Roboto, sans-serif", category: "sans-serif" },
  {
    name: "Times New Roman",
    fontFamily: '"Times New Roman", Times, serif',
    category: "serif"
  },
  { name: "Georgia", fontFamily: "Georgia, serif", category: "serif" },
  { name: "Cambria", fontFamily: "Cambria, Georgia, serif", category: "serif" },
  { name: "Garamond", fontFamily: "Garamond, serif", category: "serif" },
  {
    name: "Courier New",
    fontFamily: '"Courier New", Courier, monospace',
    category: "monospace"
  },
  {
    name: "Consolas",
    fontFamily: "Consolas, monospace",
    category: "monospace"
  }
];
function toDisplayName(fontFamily, fonts) {
  const match = fonts.find((f) => f.fontFamily === fontFamily || f.name.toLowerCase() === fontFamily.toLowerCase());
  if (match) {
    return match.name;
  }
  return (fontFamily.split(",")[0] ?? "").replace(/['"]/gu, "").trim();
}
function FontPicker(t0) {
  let $ = _c5(39);
  let { value, onChange, fonts, readOnlyGate, placeholder: t1, width: t2 } = t0;
  let placeholder = t1 === undefined ? "Font" : t1;
  let width = t2 === undefined ? 100 : t2;
  let t = useTranslations4("folio");
  let { Root: Select, Trigger: SelectTrigger, Value: SelectValue, Popup: SelectPopup, Item: SelectItem } = useFolioUI().Select;
  let fontOptions = fonts ?? DEFAULT_FONTS;
  let t3;
  if ($[0] !== fontOptions || $[1] !== onChange)
    t3 = (name) => {
      let font = fontOptions.find((option) => option.name === name);
      if (font)
        onChange?.(font.name);
    }, $[0] = fontOptions, $[1] = onChange, $[2] = t3;
  else
    t3 = $[2];
  let handleValueChange = t3;
  const t4 = typeof width === "number" ? `${width}px` : width;
  let t5;
  if ($[3] !== t4)
    t5 = {
      width: t4,
      height: 28
    }, $[3] = t4, $[4] = t5;
  else
    t5 = $[4];
  let triggerStyle = t5;
  let t6;
  if ($[5] !== fontOptions || $[6] !== value)
    t6 = value ? toDisplayName(value, fontOptions) : undefined, $[5] = fontOptions, $[6] = value, $[7] = t6;
  else
    t6 = $[7];
  let displayName = t6;
  if (readOnlyGate) {
    let t7;
    if ($[8] !== t)
      t7 = t("font.selectAriaLabel"), $[8] = t, $[9] = t7;
    else
      t7 = $[9];
    const t8 = displayName ?? placeholder;
    let t9;
    if ($[10] !== readOnlyGate || $[11] !== t7 || $[12] !== t8 || $[13] !== triggerStyle.width)
      t9 = /* @__PURE__ */ jsx5(ReadOnlyPicker, {
        gate: readOnlyGate,
        ariaLabel: t7,
        width: triggerStyle.width,
        children: t8
      }), $[10] = readOnlyGate, $[11] = t7, $[12] = t8, $[13] = triggerStyle.width, $[14] = t9;
    else
      t9 = $[14];
    return t9;
  }
  let t7;
  if ($[15] !== t)
    t7 = t("font.selectAriaLabel"), $[15] = t, $[16] = t7;
  else
    t7 = $[16];
  let t8;
  if ($[17] !== SelectValue || $[18] !== placeholder)
    t8 = /* @__PURE__ */ jsx5(SelectValue, {
      placeholder
    }), $[17] = SelectValue, $[18] = placeholder, $[19] = t8;
  else
    t8 = $[19];
  let t9;
  if ($[20] !== SelectTrigger || $[21] !== t7 || $[22] !== t8 || $[23] !== triggerStyle)
    t9 = /* @__PURE__ */ jsx5(SelectTrigger, {
      "aria-label": t7,
      size: "sm",
      className: "min-h-0 min-w-0 border-transparent bg-transparent text-sm text-[var(--doc-text-muted)] shadow-none hover:bg-[var(--doc-primary-light)] hover:text-[var(--doc-text)] data-[pressed]:bg-[var(--doc-primary-light)]",
      style: triggerStyle,
      children: t8
    }), $[20] = SelectTrigger, $[21] = t7, $[22] = t8, $[23] = triggerStyle, $[24] = t9;
  else
    t9 = $[24];
  let t10;
  if ($[25] !== SelectItem || $[26] !== fontOptions) {
    let t11;
    if ($[28] !== SelectItem)
      t11 = (font_0) => /* @__PURE__ */ jsx5(SelectItem, {
        value: font_0.name,
        children: /* @__PURE__ */ jsx5("span", {
          style: {
            fontFamily: font_0.fontFamily
          },
          children: font_0.name
        })
      }, font_0.name), $[28] = SelectItem, $[29] = t11;
    else
      t11 = $[29];
    t10 = fontOptions.map(t11);
    $[25] = SelectItem, $[26] = fontOptions, $[27] = t10;
  } else
    t10 = $[27];
  let t11;
  if ($[30] !== SelectPopup || $[31] !== t10)
    t11 = /* @__PURE__ */ jsx5(SelectPopup, {
      children: t10
    }), $[30] = SelectPopup, $[31] = t10, $[32] = t11;
  else
    t11 = $[32];
  let t12;
  if ($[33] !== Select || $[34] !== displayName || $[35] !== handleValueChange || $[36] !== t11 || $[37] !== t9)
    t12 = /* @__PURE__ */ jsxs4(Select, {
      value: displayName,
      onValueChange: handleValueChange,
      children: [
        t9,
        t11
      ]
    }), $[33] = Select, $[34] = displayName, $[35] = handleValueChange, $[36] = t11, $[37] = t9, $[38] = t12;
  else
    t12 = $[38];
  return t12;
}

// src/components/ui/FontSizePicker.tsx
import { useCallback as useCallback3, useMemo as useMemo4 } from "react";
import { jsx as jsx6, jsxs as jsxs5 } from "react/jsx-runtime";
import { c as _c6 } from "react/compiler-runtime";
const DEFAULT_SIZES = [
  8,
  9,
  10,
  10.5,
  11,
  12,
  14,
  16,
  18,
  20,
  22,
  24,
  26,
  28,
  36,
  48,
  72
];
const NUMERIC_FORMATTER = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 1,
  useGrouping: false
});
function formatSize(pt) {
  return NUMERIC_FORMATTER.format(pt);
}
function FontSizePicker(t0) {
  let $ = _c6(35);
  let { value, onChange, sizes, readOnlyGate, placeholder: t1, ariaLabel, width: t2 } = t0;
  let placeholder = t1 === undefined ? "" : t1;
  let width = t2 === undefined ? 56 : t2;
  let { Root: Select, Trigger: SelectTrigger, Value: SelectValue, Popup: SelectPopup, Item: SelectItem } = useFolioUI().Select;
  let t3;
  if ($[0] !== sizes)
    t3 = sizes ?? Array.from(DEFAULT_SIZES), $[0] = sizes, $[1] = t3;
  else
    t3 = $[1];
  let sizeOptions = t3;
  let t4;
  if ($[2] !== value)
    t4 = value === undefined ? undefined : formatSize(value), $[2] = value, $[3] = t4;
  else
    t4 = $[3];
  let selectedLabel = t4;
  let t5;
  if ($[4] !== onChange)
    t5 = (label) => {
      if (typeof label !== "string") {
        return;
      }
      let parsed = Number.parseFloat(label);
      if (!Number.isFinite(parsed) || parsed <= 0) {
        return;
      }
      onChange?.(parsed);
    }, $[4] = onChange, $[5] = t5;
  else
    t5 = $[5];
  let handleValueChange = t5;
  const t6 = typeof width === "number" ? `${width}px` : width;
  let t7;
  if ($[6] !== t6)
    t7 = {
      width: t6,
      height: 28
    }, $[6] = t6, $[7] = t7;
  else
    t7 = $[7];
  let triggerStyle = t7;
  if (readOnlyGate) {
    const t8 = selectedLabel ?? placeholder;
    let t9;
    if ($[8] !== ariaLabel || $[9] !== readOnlyGate || $[10] !== t8 || $[11] !== triggerStyle.width)
      t9 = /* @__PURE__ */ jsx6(ReadOnlyPicker, {
        gate: readOnlyGate,
        ariaLabel,
        width: triggerStyle.width,
        className: "tabular-nums",
        children: t8
      }), $[8] = ariaLabel, $[9] = readOnlyGate, $[10] = t8, $[11] = triggerStyle.width, $[12] = t9;
    else
      t9 = $[12];
    return t9;
  }
  let t8;
  if ($[13] !== SelectValue || $[14] !== placeholder)
    t8 = /* @__PURE__ */ jsx6(SelectValue, {
      placeholder
    }), $[13] = SelectValue, $[14] = placeholder, $[15] = t8;
  else
    t8 = $[15];
  let t9;
  if ($[16] !== SelectTrigger || $[17] !== ariaLabel || $[18] !== t8 || $[19] !== triggerStyle)
    t9 = /* @__PURE__ */ jsx6(SelectTrigger, {
      "aria-label": ariaLabel,
      size: "sm",
      className: "min-h-0 min-w-0 border-transparent bg-transparent text-sm text-[var(--doc-text-muted)] tabular-nums shadow-none hover:bg-[var(--doc-primary-light)] hover:text-[var(--doc-text)] data-[pressed]:bg-[var(--doc-primary-light)]",
      style: triggerStyle,
      children: t8
    }), $[16] = SelectTrigger, $[17] = ariaLabel, $[18] = t8, $[19] = triggerStyle, $[20] = t9;
  else
    t9 = $[20];
  let t10;
  if ($[21] !== SelectItem || $[22] !== sizeOptions) {
    let t11;
    if ($[24] !== SelectItem)
      t11 = (size) => {
        let label_0 = formatSize(size);
        return /* @__PURE__ */ jsx6(SelectItem, {
          value: label_0,
          children: label_0
        }, label_0);
      }, $[24] = SelectItem, $[25] = t11;
    else
      t11 = $[25];
    t10 = sizeOptions.map(t11);
    $[21] = SelectItem, $[22] = sizeOptions, $[23] = t10;
  } else
    t10 = $[23];
  let t11;
  if ($[26] !== SelectPopup || $[27] !== t10)
    t11 = /* @__PURE__ */ jsx6(SelectPopup, {
      children: t10
    }), $[26] = SelectPopup, $[27] = t10, $[28] = t11;
  else
    t11 = $[28];
  let t12;
  if ($[29] !== Select || $[30] !== handleValueChange || $[31] !== selectedLabel || $[32] !== t11 || $[33] !== t9)
    t12 = /* @__PURE__ */ jsxs5(Select, {
      value: selectedLabel,
      onValueChange: handleValueChange,
      children: [
        t9,
        t11
      ]
    }), $[29] = Select, $[30] = handleValueChange, $[31] = selectedLabel, $[32] = t11, $[33] = t9, $[34] = t12;
  else
    t12 = $[34];
  return t12;
}

// src/components/ui/normalizeFontFamilies.ts
function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}
function isFontOption(value) {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  return isNonEmptyString(Reflect.get(value, "name")) && isNonEmptyString(Reflect.get(value, "fontFamily"));
}
function normalizeFontFamilies(fontFamilies) {
  if (fontFamilies === undefined) {
    return;
  }
  const normalized = [];
  for (const font of fontFamilies) {
    if (isNonEmptyString(font)) {
      normalized.push({ name: font, fontFamily: font, category: "other" });
      continue;
    }
    if (isFontOption(font)) {
      normalized.push(font);
    }
  }
  return normalized;
}

// src/components/ui/StylePicker.tsx
import * as React2 from "react";
import { useTranslations as useTranslations5 } from "use-intl";
import { jsx as jsx7, jsxs as jsxs6 } from "react/jsx-runtime";
import { c as _c7 } from "react/compiler-runtime";
function _temp2(s) {
  return s.type === "paragraph";
}
function _temp22(s_0) {
  return s_0.qFormat || !s_0.hidden && !s_0.semiHidden;
}
function _temp3(s_1) {
  let def = DEFAULT_STYLES.find((d) => d.styleId === s_1.styleId);
  return {
    styleId: s_1.styleId,
    name: s_1.name || s_1.styleId,
    type: s_1.type,
    isDefault: s_1.default,
    qFormat: s_1.qFormat,
    priority: s_1.uiPriority ?? 99,
    fontSize: s_1.rPr?.fontSize ?? def?.fontSize,
    bold: s_1.rPr?.bold ?? def?.bold,
    italic: s_1.rPr?.italic ?? def?.italic,
    color: s_1.rPr?.color?.rgb ?? def?.color
  };
}
function _temp4(a, b) {
  return a.priority - b.priority;
}
const DEFAULT_STYLES = [
  {
    styleId: "Normal",
    name: "Normal",
    type: "paragraph",
    priority: 0,
    qFormat: true,
    fontSize: 22
  },
  {
    styleId: "Heading1",
    name: "Heading 1",
    type: "paragraph",
    priority: 1,
    qFormat: true,
    fontSize: 40,
    bold: true
  },
  {
    styleId: "Heading2",
    name: "Heading 2",
    type: "paragraph",
    priority: 2,
    qFormat: true,
    fontSize: 32,
    bold: true
  },
  {
    styleId: "Heading3",
    name: "Heading 3",
    type: "paragraph",
    priority: 3,
    qFormat: true,
    fontSize: 28,
    bold: true
  },
  {
    styleId: "Title",
    name: "Title",
    type: "paragraph",
    priority: 4,
    qFormat: true,
    fontSize: 52,
    bold: true
  },
  {
    styleId: "Subtitle",
    name: "Subtitle",
    type: "paragraph",
    priority: 5,
    qFormat: true,
    fontSize: 30
  }
];
const PREVIEW_SIZES = {
  Normal: { fontSize: 14, fontWeight: 400 },
  Heading1: { fontSize: 18, fontWeight: 700 },
  Heading2: { fontSize: 16, fontWeight: 700 },
  Heading3: { fontSize: 15, fontWeight: 600 },
  Title: { fontSize: 20, fontWeight: 700 },
  Subtitle: { fontSize: 15, fontWeight: 400 }
};
function getItemStyle(style) {
  const preset = PREVIEW_SIZES[style.styleId];
  if (preset) {
    return {
      fontSize: preset.fontSize,
      fontWeight: preset.fontWeight,
      fontStyle: style.italic ? "italic" : undefined
    };
  }
  const pt = style.fontSize ? style.fontSize / 2 : 11;
  return {
    fontSize: Math.min(Math.max(pt * 0.8, 12), 18),
    fontWeight: style.bold ? 600 : 400,
    fontStyle: style.italic ? "italic" : undefined
  };
}
function StylePicker(t0) {
  let $ = _c7(48);
  let { value, onChange, displayLabel, displayLabelStyle, styles, readOnlyGate, className, width: t1 } = t0;
  let width = t1 === undefined ? 140 : t1;
  let t = useTranslations5("folio");
  let { Root: Select, Trigger: SelectTrigger, Value: SelectValue, Popup: SelectPopup, Item: SelectItem } = useFolioUI().Select;
  let t2;
  bb0: {
    if (!styles || styles.length === 0) {
      t2 = DEFAULT_STYLES;
      break bb0;
    }
    let t3;
    if ($[0] !== styles) {
      let docStyles = styles.filter(_temp2).filter(_temp22).map(_temp3);
      t3 = docStyles.toSorted(_temp4);
      $[0] = styles, $[1] = t3;
    } else
      t3 = $[1];
    t2 = t3;
  }
  let styleOptions = t2;
  let t3;
  bb1: {
    if (displayLabel !== undefined) {
      t3 = displayLabel;
      break bb1;
    }
    let current = value || "Normal";
    if (styleOptions.some((s_2) => s_2.styleId === current)) {
      t3 = undefined;
      break bb1;
    }
    let t4;
    if ($[2] !== current || $[3] !== styles)
      t4 = styles?.find((s_3) => s_3.styleId === current)?.name || current, $[2] = current, $[3] = styles, $[4] = t4;
    else
      t4 = $[4];
    t3 = t4;
  }
  let triggerLabel = t3;
  let t4;
  if ($[5] !== onChange)
    t4 = (nextValue) => onChange?.(nextValue ?? ""), $[5] = onChange, $[6] = t4;
  else
    t4 = $[6];
  let handleValueChange = t4;
  const t5 = typeof width === "number" ? `${width}px` : width;
  let t6;
  if ($[7] !== t5)
    t6 = {
      width: t5
    }, $[7] = t5, $[8] = t6;
  else
    t6 = $[8];
  let triggerStyle = t6;
  if (readOnlyGate) {
    let current_0 = value || "Normal";
    let t7;
    if ($[9] !== t)
      t7 = t("styles.selectAriaLabel"), $[9] = t, $[10] = t7;
    else
      t7 = $[10];
    const t8 = triggerStyle.width;
    let t9;
    if ($[11] !== current_0 || $[12] !== styleOptions || $[13] !== triggerLabel)
      t9 = triggerLabel ?? styleOptions.find((s_4) => s_4.styleId === current_0)?.name ?? current_0, $[11] = current_0, $[12] = styleOptions, $[13] = triggerLabel, $[14] = t9;
    else
      t9 = $[14];
    let t10;
    if ($[15] !== className || $[16] !== displayLabelStyle || $[17] !== readOnlyGate || $[18] !== t7 || $[19] !== t9 || $[20] !== triggerStyle.width)
      t10 = /* @__PURE__ */ jsx7(ReadOnlyPicker, {
        gate: readOnlyGate,
        ariaLabel: t7,
        labelStyle: displayLabelStyle,
        width: t8,
        className,
        children: t9
      }), $[15] = className, $[16] = displayLabelStyle, $[17] = readOnlyGate, $[18] = t7, $[19] = t9, $[20] = triggerStyle.width, $[21] = t10;
    else
      t10 = $[21];
    return t10;
  }
  const t7 = value || "Normal";
  let t8;
  if ($[22] !== t)
    t8 = t("styles.selectAriaLabel"), $[22] = t, $[23] = t8;
  else
    t8 = $[23];
  const t9 = `folio-style-picker h-8 min-h-0 min-w-0 border-transparent bg-transparent text-sm text-[var(--doc-text-muted)] shadow-none hover:bg-[var(--doc-primary-light)] hover:text-[var(--doc-text)] data-[pressed]:bg-[var(--doc-primary-light)] ${className ?? ""}`;
  let t10;
  if ($[24] !== SelectValue || $[25] !== displayLabelStyle || $[26] !== triggerLabel)
    t10 = triggerLabel !== undefined ? /* @__PURE__ */ jsx7("span", {
      className: "data-placeholder:text-muted-foreground flex flex-1 items-center gap-2 truncate",
      "data-slot": "select-value",
      style: displayLabelStyle,
      children: triggerLabel
    }) : /* @__PURE__ */ jsx7(SelectValue, {}), $[24] = SelectValue, $[25] = displayLabelStyle, $[26] = triggerLabel, $[27] = t10;
  else
    t10 = $[27];
  let t11;
  if ($[28] !== SelectTrigger || $[29] !== t10 || $[30] !== t8 || $[31] !== t9 || $[32] !== triggerStyle)
    t11 = /* @__PURE__ */ jsx7(SelectTrigger, {
      "aria-label": t8,
      size: "sm",
      className: t9,
      style: triggerStyle,
      children: t10
    }), $[28] = SelectTrigger, $[29] = t10, $[30] = t8, $[31] = t9, $[32] = triggerStyle, $[33] = t11;
  else
    t11 = $[33];
  let t12;
  if ($[34] !== SelectItem || $[35] !== styleOptions) {
    let t13;
    if ($[37] !== SelectItem)
      t13 = (style) => /* @__PURE__ */ jsx7(SelectItem, {
        value: style.styleId,
        children: /* @__PURE__ */ jsx7("span", {
          style: getItemStyle(style),
          children: style.name
        })
      }, style.styleId), $[37] = SelectItem, $[38] = t13;
    else
      t13 = $[38];
    t12 = styleOptions.map(t13);
    $[34] = SelectItem, $[35] = styleOptions, $[36] = t12;
  } else
    t12 = $[36];
  let t13;
  if ($[39] !== SelectPopup || $[40] !== t12)
    t13 = /* @__PURE__ */ jsx7(SelectPopup, {
      children: t12
    }), $[39] = SelectPopup, $[40] = t12, $[41] = t13;
  else
    t13 = $[41];
  let t14;
  if ($[42] !== Select || $[43] !== handleValueChange || $[44] !== t11 || $[45] !== t13 || $[46] !== t7)
    t14 = /* @__PURE__ */ jsxs6(Select, {
      value: t7,
      onValueChange: handleValueChange,
      children: [
        t11,
        t13
      ]
    }), $[42] = Select, $[43] = handleValueChange, $[44] = t11, $[45] = t13, $[46] = t7, $[47] = t14;
  else
    t14 = $[47];
  return t14;
}

// src/components/ui/ZoomControl.tsx
import { useCallback as useCallback5, useMemo as useMemo6 } from "react";
import { jsx as jsx8, jsxs as jsxs7 } from "react/jsx-runtime";
import { c as _c8 } from "react/compiler-runtime";
const DEFAULT_ZOOM_LEVELS = [
  { value: 0.5, label: "50%" },
  { value: 0.75, label: "75%" },
  { value: 1, label: "100%" },
  { value: 1.25, label: "125%" },
  { value: 1.5, label: "150%" },
  { value: 2, label: "200%" }
];
function ZoomControl2(t0) {
  let $ = _c8(37);
  let { value: t1, onChange, levels: t2, disabled: t3, className, compact: t4 } = t0;
  let value = t1 === undefined ? 1 : t1;
  let levels = t2 === undefined ? DEFAULT_ZOOM_LEVELS : t2;
  let disabled = t3 === undefined ? false : t3;
  let compact = t4 === undefined ? false : t4;
  let { Root: Select, Trigger: SelectTrigger, Value: SelectValue, Popup: SelectPopup, Item: SelectItem } = useFolioUI().Select;
  let displayLabel, t5;
  if ($[0] !== levels || $[1] !== value) {
    let t6;
    if ($[4] !== value)
      t6 = (level) => Math.abs(level.value - value) < 0.001, $[4] = value, $[5] = t6;
    else
      t6 = $[5];
    let matchingLevel = levels.find(t6);
    displayLabel = matchingLevel ? matchingLevel.label : `${Math.round(value * 100)}%`;
    t5 = matchingLevel ? matchingLevel.value.toString() : value.toString();
    $[0] = levels, $[1] = value, $[2] = displayLabel, $[3] = t5;
  } else
    displayLabel = $[2], t5 = $[3];
  let selectValue = t5;
  let t6;
  if ($[6] !== onChange)
    t6 = (newValue) => {
      if (typeof newValue !== "string") {
        return;
      }
      let zoom = Number.parseFloat(newValue);
      if (!Number.isNaN(zoom))
        onChange?.(zoom);
    }, $[6] = onChange, $[7] = t6;
  else
    t6 = $[7];
  let handleValueChange = t6;
  const t7 = compact ? 76 : 80;
  const t8 = compact ? 28 : 32;
  let t9;
  if ($[8] !== t7 || $[9] !== t8)
    t9 = {
      width: t7,
      height: t8
    }, $[8] = t7, $[9] = t8, $[10] = t9;
  else
    t9 = $[10];
  let triggerStyle = t9;
  const t10 = compact ? "text-xs" : "text-sm";
  let t11;
  if ($[11] !== className || $[12] !== t10)
    t11 = cn("min-h-0 min-w-0 border-transparent bg-transparent text-[var(--doc-text-muted)] tabular-nums shadow-none hover:bg-[var(--doc-primary-light)] hover:text-[var(--doc-text)] data-[pressed]:bg-[var(--doc-primary-light)]", t10, className), $[11] = className, $[12] = t10, $[13] = t11;
  else
    t11 = $[13];
  let t12;
  if ($[14] !== SelectValue || $[15] !== displayLabel)
    t12 = /* @__PURE__ */ jsx8(SelectValue, {
      placeholder: "100%",
      children: displayLabel
    }), $[14] = SelectValue, $[15] = displayLabel, $[16] = t12;
  else
    t12 = $[16];
  let t13;
  if ($[17] !== SelectTrigger || $[18] !== t11 || $[19] !== t12 || $[20] !== triggerStyle)
    t13 = /* @__PURE__ */ jsx8(SelectTrigger, {
      size: "sm",
      className: t11,
      style: triggerStyle,
      children: t12
    }), $[17] = SelectTrigger, $[18] = t11, $[19] = t12, $[20] = triggerStyle, $[21] = t13;
  else
    t13 = $[21];
  let t14;
  if ($[22] !== SelectItem || $[23] !== levels) {
    let t15;
    if ($[25] !== SelectItem)
      t15 = (level_0) => /* @__PURE__ */ jsx8(SelectItem, {
        value: level_0.value.toString(),
        children: level_0.label
      }, level_0.value), $[25] = SelectItem, $[26] = t15;
    else
      t15 = $[26];
    t14 = levels.map(t15);
    $[22] = SelectItem, $[23] = levels, $[24] = t14;
  } else
    t14 = $[24];
  let t15;
  if ($[27] !== SelectPopup || $[28] !== t14)
    t15 = /* @__PURE__ */ jsx8(SelectPopup, {
      children: t14
    }), $[27] = SelectPopup, $[28] = t14, $[29] = t15;
  else
    t15 = $[29];
  let t16;
  if ($[30] !== Select || $[31] !== disabled || $[32] !== handleValueChange || $[33] !== selectValue || $[34] !== t13 || $[35] !== t15)
    t16 = /* @__PURE__ */ jsxs7(Select, {
      value: selectValue,
      onValueChange: handleValueChange,
      disabled,
      children: [
        t13,
        t15
      ]
    }), $[30] = Select, $[31] = disabled, $[32] = handleValueChange, $[33] = selectValue, $[34] = t13, $[35] = t15, $[36] = t16;
  else
    t16 = $[36];
  return t16;
}

// src/components/FormattingBar.tsx
import { jsx as jsx9, jsxs as jsxs8, Fragment as Fragment3 } from "react/jsx-runtime";
import { c as _c9 } from "react/compiler-runtime";
function _temp5(event) {
  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation();
}
function _temp23(e) {
  if (!(e.target instanceof HTMLElement)) {
    e.preventDefault();
    return;
  }
  let target_0 = e.target;
  if (target_0.tagName !== "INPUT" && target_0.tagName !== "SELECT")
    e.preventDefault();
}
const ICON_SIZE3 = 16;
const OVERFLOW_EPSILON_PX = 1;
const DEFAULT_TABLE_ROWS = 2;
const DEFAULT_TABLE_COLUMNS = 2;
const DOCUMENT_COLOR_PRESETS = [
  { label: "Black", value: "000000" },
  { label: "White", value: "FFFFFF" },
  { label: "Dark Red", value: "C00000" },
  { label: "Red", value: "FF0000" },
  { label: "Orange", value: "FFC000" },
  { label: "Yellow", value: "FFFF00" },
  { label: "Light Green", value: "92D050" },
  { label: "Green", value: "00B050" },
  { label: "Teal", value: "008080" },
  { label: "Light Blue", value: "00B0F0" },
  { label: "Blue", value: "0070C0" },
  { label: "Dark Blue", value: "002060" },
  { label: "Purple", value: "7030A0" },
  { label: "Dark Gray", value: "404040" },
  { label: "Medium Gray", value: "808080" },
  { label: "Light Gray", value: "C0C0C0" }
];
function FormattingBar2(props) {
  let $ = _c9(316);
  let { currentFormatting: t0, onFormat, onUndo, onRedo, canUndo: t1, canRedo: t2, readOnly, className, style, enableShortcuts: t3, editorRef, children, showStylePicker: t4, showFormatPainter: t5, formatPainterActive: t6, onFormatPainter, showFontPicker: t7, fontFamilies, showFontSizePicker: t8, showTextColorPicker: t9, showAlignmentButtons: t10, showListButtons: t11, showZoomControl, zoom, onZoomChange, rulerVisible: t12, onToggleRuler, documentStyles, theme, onRefocusEditor, onInsertImage, onInsertTable, showTableInsert: t13, onInsertPageBreak, onInsertTOC, onInsertSymbol, priorityExtra, inlineExtra, panelToggles, stylePickerLabel, stylePickerLabelStyle, inline: t14 } = props;
  let t15;
  if ($[0] !== t0)
    t15 = t0 === undefined ? {} : t0, $[0] = t0, $[1] = t15;
  else
    t15 = $[1];
  let currentFormatting = t15;
  let canUndo = t1 === undefined ? false : t1;
  let canRedo = t2 === undefined ? false : t2;
  let enableShortcuts = t3 === undefined ? true : t3;
  let showStylePicker = t4 === undefined ? true : t4;
  let showFormatPainter = t5 === undefined ? true : t5;
  let formatPainterActive = t6 === undefined ? false : t6;
  let showFontPicker = t7 === undefined ? true : t7;
  let showFontSizePicker = t8 === undefined ? true : t8;
  let showTextColorPicker = t9 === undefined ? true : t9;
  let showAlignmentButtons = t10 === undefined ? true : t10;
  let showListButtons = t11 === undefined ? true : t11;
  let rulerVisible = t12 === undefined ? false : t12;
  let showTableInsert = t13 === undefined ? true : t13;
  let inline = t14 === undefined ? false : t14;
  let folioUI = useFolioUI();
  let { Root: Menu, Trigger: MenuTrigger, Popup: MenuPopup } = folioUI.Menu;
  let ColorPicker = folioUI.ColorPicker;
  let t = useTranslations6("folio");
  let readOnlyGate = useReadOnlyGate(readOnly);
  let gated = readOnlyGate !== null;
  let barRef = useRef2(null);
  let scrollRef = useRef2(null);
  let primaryRef = useRef2(null);
  let secondaryRef = useRef2(null);
  let secondaryWidthRef = useRef2(0);
  let overflowObserverRef = useRef2(null);
  let measureOverflowRef = useRef2(null);
  let t16;
  if ($[2] === __MEMO_CACHE_SENTINEL)
    t16 = (node) => {
      let previous = secondaryRef.current;
      if (previous)
        overflowObserverRef.current?.unobserve(previous);
      secondaryRef.current = node;
      if (node) {
        overflowObserverRef.current?.observe(node);
        measureOverflowRef.current?.();
      }
    }, $[2] = t16;
  else
    t16 = $[2];
  let attachSecondary = t16;
  let [secondaryFits, setShowSecondaryInline] = useState(true);
  let showSecondaryInline = inline || secondaryFits;
  let t17;
  if ($[3] !== onFormat || $[4] !== readOnlyGate)
    t17 = (action) => {
      if (readOnlyGate) {
        readOnlyGate.onEditAttempt();
        return;
      }
      onFormat?.(action);
    }, $[3] = onFormat, $[4] = readOnlyGate, $[5] = t17;
  else
    t17 = $[5];
  let handleFormat = t17;
  let t18;
  if ($[6] !== handleFormat)
    t18 = () => handleFormat("bold"), $[6] = handleFormat, $[7] = t18;
  else
    t18 = $[7];
  let handleBold = t18;
  let t19;
  if ($[8] !== handleFormat)
    t19 = () => handleFormat("italic"), $[8] = handleFormat, $[9] = t19;
  else
    t19 = $[9];
  let handleItalic = t19;
  let t20;
  if ($[10] !== handleFormat)
    t20 = () => handleFormat("underline"), $[10] = handleFormat, $[11] = t20;
  else
    t20 = $[11];
  let handleUnderline = t20;
  let t21;
  if ($[12] !== canUndo || $[13] !== onUndo)
    t21 = () => {
      if (canUndo && onUndo)
        onUndo();
    }, $[12] = canUndo, $[13] = onUndo, $[14] = t21;
  else
    t21 = $[14];
  let handleUndo = t21;
  let t22;
  if ($[15] !== canRedo || $[16] !== onRedo)
    t22 = () => {
      if (canRedo && onRedo)
        onRedo();
    }, $[15] = canRedo, $[16] = onRedo, $[17] = t22;
  else
    t22 = $[17];
  let handleRedo = t22;
  let painterClickTimer = useRef2(null);
  let t23, t24;
  if ($[18] === __MEMO_CACHE_SENTINEL)
    t23 = () => () => {
      if (painterClickTimer.current)
        clearTimeout(painterClickTimer.current);
    }, t24 = [], $[18] = t23, $[19] = t24;
  else
    t23 = $[18], t24 = $[19];
  useEffect2(t23, t24);
  let t25;
  if ($[20] !== onFormatPainter)
    t25 = () => {
      if (!onFormatPainter) {
        return;
      }
      if (painterClickTimer.current)
        clearTimeout(painterClickTimer.current);
      painterClickTimer.current = setTimeout(() => {
        painterClickTimer.current = null;
        onFormatPainter(false);
      }, 300);
    }, $[20] = onFormatPainter, $[21] = t25;
  else
    t25 = $[21];
  let handleFormatPainterClick = t25;
  let t26;
  if ($[22] !== onFormatPainter)
    t26 = () => {
      if (!onFormatPainter) {
        return;
      }
      if (painterClickTimer.current) {
        clearTimeout(painterClickTimer.current);
        painterClickTimer.current = null;
      }
      onFormatPainter(true);
    }, $[22] = onFormatPainter, $[23] = t26;
  else
    t26 = $[23];
  let handleFormatPainterDoubleClick = t26;
  let t27;
  if ($[24] !== fontFamilies)
    t27 = normalizeFontFamilies(fontFamilies), $[24] = fontFamilies, $[25] = t27;
  else
    t27 = $[25];
  let fontPickerOptions = t27;
  let t28;
  if ($[26] !== handleFormat || $[27] !== onRefocusEditor)
    t28 = (fontFamily) => {
      handleFormat({
        type: "fontFamily",
        value: fontFamily
      });
      requestAnimationFrame(() => onRefocusEditor?.());
    }, $[26] = handleFormat, $[27] = onRefocusEditor, $[28] = t28;
  else
    t28 = $[28];
  let handleFontFamilyChange = t28;
  let t29;
  if ($[29] !== handleFormat || $[30] !== onRefocusEditor)
    t29 = (sizePt) => {
      handleFormat({
        type: "fontSize",
        value: sizePt
      });
      requestAnimationFrame(() => onRefocusEditor?.());
    }, $[29] = handleFormat, $[30] = onRefocusEditor, $[31] = t29;
  else
    t29 = $[31];
  let handleFontSizeChange = t29;
  let t30;
  if ($[32] !== handleFormat || $[33] !== onRefocusEditor)
    t30 = (hex) => {
      handleFormat({
        type: "textColor",
        value: {
          rgb: hex
        }
      });
      requestAnimationFrame(() => onRefocusEditor?.());
    }, $[32] = handleFormat, $[33] = onRefocusEditor, $[34] = t30;
  else
    t30 = $[34];
  let handleTextColorSelect = t30;
  let t31;
  if ($[35] !== handleFormat || $[36] !== onRefocusEditor)
    t31 = () => {
      handleFormat({
        type: "textColor",
        value: {
          auto: true
        }
      });
      requestAnimationFrame(() => onRefocusEditor?.());
    }, $[35] = handleFormat, $[36] = onRefocusEditor, $[37] = t31;
  else
    t31 = $[37];
  let handleTextColorClear = t31;
  let t32;
  if ($[38] !== handleFormat)
    t32 = (alignment) => {
      handleFormat({
        type: "alignment",
        value: alignment
      });
    }, $[38] = handleFormat, $[39] = t32;
  else
    t32 = $[39];
  let handleAlignmentChange = t32;
  let t33;
  if ($[40] !== handleFormat)
    t33 = () => {
      handleFormat({
        type: "toggleDirection"
      });
    }, $[40] = handleFormat, $[41] = t33;
  else
    t33 = $[41];
  let handleToggleDirection = t33;
  let t34;
  if ($[42] !== handleFormat)
    t34 = () => {
      handleFormat("bulletList");
    }, $[42] = handleFormat, $[43] = t34;
  else
    t34 = $[43];
  let handleBulletList = t34;
  let t35;
  if ($[44] !== handleFormat)
    t35 = () => {
      handleFormat("numberedList");
    }, $[44] = handleFormat, $[45] = t35;
  else
    t35 = $[45];
  let handleNumberedList = t35;
  let t36;
  if ($[46] !== handleFormat)
    t36 = () => {
      handleFormat("indent");
    }, $[46] = handleFormat, $[47] = t36;
  else
    t36 = $[47];
  let handleIndent = t36;
  let t37;
  if ($[48] !== handleFormat)
    t37 = () => {
      handleFormat("outdent");
    }, $[48] = handleFormat, $[49] = t37;
  else
    t37 = $[49];
  let handleOutdent = t37;
  let t38;
  if ($[50] !== handleFormat || $[51] !== onRefocusEditor)
    t38 = (styleId) => {
      handleFormat({
        type: "applyStyle",
        value: styleId
      });
      requestAnimationFrame(() => onRefocusEditor?.());
    }, $[50] = handleFormat, $[51] = onRefocusEditor, $[52] = t38;
  else
    t38 = $[52];
  let handleStyleChange = t38;
  let t39;
  if ($[53] !== onInsertImage || $[54] !== onRefocusEditor)
    t39 = () => {
      if (onInsertImage) {
        onInsertImage();
        requestAnimationFrame(() => onRefocusEditor?.());
      }
    }, $[53] = onInsertImage, $[54] = onRefocusEditor, $[55] = t39;
  else
    t39 = $[55];
  let handleInsertImage = t39;
  let t40;
  if ($[56] !== onInsertTable || $[57] !== onRefocusEditor)
    t40 = () => {
      if (onInsertTable) {
        onInsertTable(DEFAULT_TABLE_ROWS, DEFAULT_TABLE_COLUMNS);
        requestAnimationFrame(() => onRefocusEditor?.());
      }
    }, $[56] = onInsertTable, $[57] = onRefocusEditor, $[58] = t40;
  else
    t40 = $[58];
  let handleInsertTable = t40;
  let t41;
  if ($[59] !== onInsertPageBreak || $[60] !== onRefocusEditor)
    t41 = () => {
      if (onInsertPageBreak) {
        onInsertPageBreak();
        requestAnimationFrame(() => onRefocusEditor?.());
      }
    }, $[59] = onInsertPageBreak, $[60] = onRefocusEditor, $[61] = t41;
  else
    t41 = $[61];
  let handleInsertPageBreak = t41;
  let t42;
  if ($[62] !== onInsertTOC || $[63] !== onRefocusEditor)
    t42 = () => {
      if (onInsertTOC) {
        onInsertTOC();
        requestAnimationFrame(() => onRefocusEditor?.());
      }
    }, $[62] = onInsertTOC, $[63] = onRefocusEditor, $[64] = t42;
  else
    t42 = $[64];
  let handleInsertTOC = t42;
  let t43;
  if ($[65] !== onInsertSymbol || $[66] !== onRefocusEditor)
    t43 = () => {
      if (onInsertSymbol) {
        onInsertSymbol();
        requestAnimationFrame(() => onRefocusEditor?.());
      }
    }, $[65] = onInsertSymbol, $[66] = onRefocusEditor, $[67] = t43;
  else
    t43 = $[67];
  let handleInsertSymbol = t43;
  let showTableButton = showTableInsert && Boolean(onInsertTable);
  let hasInsertControls = Boolean(onInsertImage) || showTableButton || Boolean(onInsertPageBreak) || Boolean(onInsertTOC) || Boolean(onInsertSymbol);
  let t44, t45;
  if ($[68] !== editorRef || $[69] !== enableShortcuts || $[70] !== handleAlignmentChange || $[71] !== handleBulletList || $[72] !== handleFormat || $[73] !== handleIndent || $[74] !== handleOutdent || $[75] !== readOnlyGate)
    t44 = () => {
      if (!enableShortcuts) {
        return;
      }
      let claimShortcut = _temp5;
      let handleKeyDown = (event_0) => {
        if (!(event_0.target instanceof HTMLElement)) {
          return;
        }
        let target = event_0.target;
        let editorContainer = editorRef?.current;
        let barContainer = barRef.current;
        if (!editorContainer?.contains(target) && !barContainer?.contains(target)) {
          return;
        }
        if (barContainer?.contains(target) && isFocusInInputLike(target, null)) {
          return;
        }
        let isCtrl = event_0.ctrlKey || event_0.metaKey;
        let claim = () => {
          claimShortcut(event_0);
          if (readOnlyGate === null) {
            return true;
          }
          refuseReadOnlyKey2(event_0, readOnlyGate.onEditAttempt);
          return false;
        };
        if (isCtrl && event_0.key === "Enter") {
          if (claim())
            handleFormat("insertPageBreak");
          return;
        }
        if (isCtrl && event_0.shiftKey) {
          switch (event_0.key) {
            case "=":
            case "+": {
              if (claim())
                handleFormat("superscript");
              return;
            }
            case "8": {
              if (claim())
                handleBulletList();
              return;
            }
            default:
          }
        }
        if (!isCtrl || event_0.altKey) {
          return;
        }
        bb333:
          switch (event_0.key.toLowerCase()) {
            case "b": {
              if (claim())
                handleFormat("bold");
              break bb333;
            }
            case "i": {
              if (claim())
                handleFormat("italic");
              break bb333;
            }
            case "u": {
              if (claim())
                handleFormat("underline");
              break bb333;
            }
            case "d": {
              if (claim())
                handleFormat("strikethrough");
              break bb333;
            }
            case "l": {
              if (claim())
                handleAlignmentChange("left");
              break bb333;
            }
            case "e": {
              if (claim())
                handleAlignmentChange("center");
              break bb333;
            }
            case "r": {
              if (!shouldClaimRightAlignmentShortcut(event_0)) {
                break bb333;
              }
              if (claim())
                handleAlignmentChange("right");
              break bb333;
            }
            case "j": {
              if (claim())
                handleAlignmentChange("both");
              break bb333;
            }
            case "=": {
              if (claim())
                handleFormat("subscript");
              break bb333;
            }
            case "]": {
              if (claim())
                handleIndent();
              break bb333;
            }
            case "[": {
              if (claim())
                handleOutdent();
              break bb333;
            }
            default:
          }
      };
      document.addEventListener("keydown", handleKeyDown, true);
      return () => document.removeEventListener("keydown", handleKeyDown, true);
    }, t45 = [
      enableShortcuts,
      readOnlyGate,
      handleFormat,
      handleAlignmentChange,
      handleBulletList,
      handleIndent,
      handleOutdent,
      editorRef
    ], $[68] = editorRef, $[69] = enableShortcuts, $[70] = handleAlignmentChange, $[71] = handleBulletList, $[72] = handleFormat, $[73] = handleIndent, $[74] = handleOutdent, $[75] = readOnlyGate, $[76] = t44, $[77] = t45;
  else
    t44 = $[76], t45 = $[77];
  useEffect2(t44, t45);
  let t46, t47;
  if ($[78] !== inline)
    t46 = () => {
      if (inline) {
        return;
      }
      let scrollEl = scrollRef.current;
      let primaryEl = primaryRef.current;
      if (!scrollEl || !primaryEl) {
        return;
      }
      let update = () => {
        let secondaryEl = secondaryRef.current;
        if (secondaryEl)
          secondaryWidthRef.current = secondaryEl.offsetWidth;
        let available = scrollEl.clientWidth;
        let scrollGap = Number.parseFloat(getComputedStyle(scrollEl).columnGap);
        let required = primaryEl.offsetWidth + secondaryWidthRef.current + (Number.isFinite(scrollGap) ? scrollGap : 0);
        let fits = required <= available + OVERFLOW_EPSILON_PX;
        setShowSecondaryInline((current) => current === fits ? current : fits);
      };
      let observer = new ResizeObserver(update);
      overflowObserverRef.current = observer;
      measureOverflowRef.current = update;
      update();
      observer.observe(scrollEl);
      observer.observe(primaryEl);
      if (secondaryRef.current)
        observer.observe(secondaryRef.current);
      return () => {
        observer.disconnect();
        overflowObserverRef.current = null;
        measureOverflowRef.current = null;
      };
    }, t47 = [
      inline
    ], $[78] = inline, $[79] = t46, $[80] = t47;
  else
    t46 = $[79], t47 = $[80];
  useLayoutEffect(t46, t47);
  let handleBarMouseDown = _temp23;
  let t48;
  if ($[81] !== onRefocusEditor)
    t48 = (e_0) => {
      if (e_0.target instanceof Element && e_0.target.closest('[aria-disabled="true"]') !== null) {
        return;
      }
      requestAnimationFrame(() => onRefocusEditor?.());
    }, $[81] = onRefocusEditor, $[82] = t48;
  else
    t48 = $[82];
  let handleBarMouseUp = t48;
  let t49;
  if ($[83] !== t)
    t49 = t("fontColor"), $[83] = t, $[84] = t49;
  else
    t49 = $[84];
  let fontColorLabel = t49;
  let t50;
  bb0: {
    if (!currentFormatting.color) {
      t50 = "#000000";
      break bb0;
    }
    if (currentFormatting.color.startsWith("#")) {
      t50 = currentFormatting.color;
      break bb0;
    }
    t50 = `#${currentFormatting.color}`;
  }
  let fontColorSwatch = t50;
  let t51;
  if ($[85] !== currentFormatting.color || $[86] !== fontColorSwatch || $[87] !== t)
    t51 = currentFormatting.color ? fontColorSwatch.toUpperCase() : t("colorPicker.automatic"), $[85] = currentFormatting.color, $[86] = fontColorSwatch, $[87] = t, $[88] = t51;
  else
    t51 = $[88];
  let fontColorValueLabel = t51;
  let t52;
  if ($[89] === __MEMO_CACHE_SENTINEL)
    t52 = /* @__PURE__ */ jsx9(BaselineIcon, {
      size: ICON_SIZE3
    }), $[89] = t52;
  else
    t52 = $[89];
  let t53;
  if ($[90] !== fontColorSwatch)
    t53 = /* @__PURE__ */ jsxs8("div", {
      className: "flex flex-col items-center gap-0",
      children: [
        t52,
        /* @__PURE__ */ jsx9("span", {
          className: "mt-[-2px] h-1 w-4 rounded-sm",
          style: {
            backgroundColor: fontColorSwatch
          }
        })
      ]
    }), $[90] = fontColorSwatch, $[91] = t53;
  else
    t53 = $[91];
  let fontColorIcon = t53;
  let t54;
  if ($[92] === __MEMO_CACHE_SENTINEL)
    t54 = /* @__PURE__ */ jsx9(ChevronDownIcon, {
      size: 10
    }), $[92] = t54;
  else
    t54 = $[92];
  let t55;
  if ($[93] !== fontColorIcon || $[94] !== fontColorLabel)
    t55 = /* @__PURE__ */ jsxs8(ToolbarButton, {
      title: fontColorLabel,
      ariaLabel: fontColorLabel,
      children: [
        fontColorIcon,
        t54
      ]
    }), $[93] = fontColorIcon, $[94] = fontColorLabel, $[95] = t55;
  else
    t55 = $[95];
  let fontColorTrigger = t55;
  let t56;
  if ($[96] !== t)
    t56 = t("moreFormatting"), $[96] = t, $[97] = t56;
  else
    t56 = $[97];
  let moreFormattingLabel = t56;
  let t57;
  if ($[98] !== moreFormattingLabel)
    t57 = /* @__PURE__ */ jsx9("button", {
      type: "button",
      className: "flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[var(--doc-text-muted)] transition-colors duration-100 hover:bg-[var(--doc-primary-light)] hover:text-[var(--doc-text)]",
      "aria-label": moreFormattingLabel,
      title: moreFormattingLabel
    }), $[98] = moreFormattingLabel, $[99] = t57;
  else
    t57 = $[99];
  let overflowTrigger = t57;
  let t58;
  if ($[100] !== t)
    t58 = t("fontGroup"), $[100] = t, $[101] = t58;
  else
    t58 = $[101];
  let t59;
  if ($[102] !== currentFormatting.fontFamily || $[103] !== fontPickerOptions || $[104] !== gated || $[105] !== handleFontFamilyChange || $[106] !== readOnlyGate || $[107] !== showFontPicker)
    t59 = showFontPicker && /* @__PURE__ */ jsx9(KeepFocusAcrossSwap, {
      swapped: gated,
      children: /* @__PURE__ */ jsx9(FontPicker, {
        value: currentFormatting.fontFamily || "Arial",
        onChange: handleFontFamilyChange,
        fonts: fontPickerOptions,
        readOnlyGate,
        width: 108,
        placeholder: "Arial"
      })
    }), $[102] = currentFormatting.fontFamily, $[103] = fontPickerOptions, $[104] = gated, $[105] = handleFontFamilyChange, $[106] = readOnlyGate, $[107] = showFontPicker, $[108] = t59;
  else
    t59 = $[108];
  let t60;
  if ($[109] !== currentFormatting.fontSize || $[110] !== gated || $[111] !== handleFontSizeChange || $[112] !== readOnlyGate || $[113] !== showFontSizePicker || $[114] !== t)
    t60 = showFontSizePicker && /* @__PURE__ */ jsx9(KeepFocusAcrossSwap, {
      swapped: gated,
      children: /* @__PURE__ */ jsx9(FontSizePicker, {
        value: currentFormatting.fontSize !== undefined ? currentFormatting.fontSize / 2 : undefined,
        onChange: handleFontSizeChange,
        readOnlyGate,
        ariaLabel: t("fontSize")
      })
    }), $[109] = currentFormatting.fontSize, $[110] = gated, $[111] = handleFontSizeChange, $[112] = readOnlyGate, $[113] = showFontSizePicker, $[114] = t, $[115] = t60;
  else
    t60 = $[115];
  let t61;
  if ($[116] !== ColorPicker || $[117] !== currentFormatting.color || $[118] !== fontColorIcon || $[119] !== fontColorLabel || $[120] !== fontColorTrigger || $[121] !== fontColorValueLabel || $[122] !== gated || $[123] !== handleTextColorClear || $[124] !== handleTextColorSelect || $[125] !== readOnlyGate || $[126] !== showTextColorPicker)
    t61 = showTextColorPicker && /* @__PURE__ */ jsx9(KeepFocusAcrossSwap, {
      swapped: gated,
      children: readOnlyGate ? /* @__PURE__ */ jsx9(ReadOnlyPicker, {
        gate: readOnlyGate,
        ariaLabel: fontColorLabel,
        valueLabel: fontColorValueLabel,
        children: fontColorIcon
      }) : /* @__PURE__ */ jsx9(ColorPicker, {
        presets: DOCUMENT_COLOR_PRESETS,
        columns: 8,
        value: currentFormatting.color?.replace(/^#/u, "").toUpperCase(),
        onSelect: handleTextColorSelect,
        onClear: handleTextColorClear,
        trigger: fontColorTrigger
      })
    }), $[116] = ColorPicker, $[117] = currentFormatting.color, $[118] = fontColorIcon, $[119] = fontColorLabel, $[120] = fontColorTrigger, $[121] = fontColorValueLabel, $[122] = gated, $[123] = handleTextColorClear, $[124] = handleTextColorSelect, $[125] = readOnlyGate, $[126] = showTextColorPicker, $[127] = t61;
  else
    t61 = $[127];
  let t62;
  if ($[128] !== t58 || $[129] !== t59 || $[130] !== t60 || $[131] !== t61)
    t62 = /* @__PURE__ */ jsxs8(ToolbarGroup, {
      label: t58,
      children: [
        t59,
        t60,
        t61
      ]
    }), $[128] = t58, $[129] = t59, $[130] = t60, $[131] = t61, $[132] = t62;
  else
    t62 = $[132];
  let t63;
  if ($[133] !== currentFormatting.alignment || $[134] !== currentFormatting.bidi || $[135] !== gated || $[136] !== handleAlignmentChange || $[137] !== handleToggleDirection || $[138] !== readOnlyGate || $[139] !== showAlignmentButtons || $[140] !== t)
    t63 = showAlignmentButtons && /* @__PURE__ */ jsxs8(ToolbarGroup, {
      label: t("alignmentGroup"),
      children: [
        /* @__PURE__ */ jsx9(KeepFocusAcrossSwap, {
          swapped: gated,
          children: /* @__PURE__ */ jsx9(AlignmentButtons, {
            value: currentFormatting.alignment || "left",
            onChange: handleAlignmentChange,
            readOnlyGate
          })
        }),
        /* @__PURE__ */ jsx9(ToolbarButton, {
          onClick: handleToggleDirection,
          active: currentFormatting.bidi === true,
          readOnlyGate,
          title: t("textDirection"),
          ariaLabel: t("textDirection"),
          children: /* @__PURE__ */ jsx9(PilcrowIcon, {
            size: ICON_SIZE3
          })
        })
      ]
    }), $[133] = currentFormatting.alignment, $[134] = currentFormatting.bidi, $[135] = gated, $[136] = handleAlignmentChange, $[137] = handleToggleDirection, $[138] = readOnlyGate, $[139] = showAlignmentButtons, $[140] = t, $[141] = t63;
  else
    t63 = $[141];
  let t64;
  if ($[142] !== currentFormatting.indentLeft || $[143] !== currentFormatting.listState || $[144] !== handleBulletList || $[145] !== handleIndent || $[146] !== handleNumberedList || $[147] !== handleOutdent || $[148] !== readOnlyGate || $[149] !== showListButtons || $[150] !== t)
    t64 = showListButtons && /* @__PURE__ */ jsx9(ToolbarGroup, {
      label: t("listsGroup"),
      children: /* @__PURE__ */ jsx9(ListButtons, {
        listState: currentFormatting.listState || createDefaultListState(),
        onBulletList: handleBulletList,
        onNumberedList: handleNumberedList,
        onIndent: handleIndent,
        onOutdent: handleOutdent,
        readOnlyGate,
        showIndentButtons: true,
        compact: true,
        hasIndent: (currentFormatting.indentLeft ?? 0) > 0
      })
    }), $[142] = currentFormatting.indentLeft, $[143] = currentFormatting.listState, $[144] = handleBulletList, $[145] = handleIndent, $[146] = handleNumberedList, $[147] = handleOutdent, $[148] = readOnlyGate, $[149] = showListButtons, $[150] = t, $[151] = t64;
  else
    t64 = $[151];
  let t65;
  if ($[152] !== inlineExtra || $[153] !== t62 || $[154] !== t63 || $[155] !== t64)
    t65 = /* @__PURE__ */ jsxs8(Fragment3, {
      children: [
        t62,
        t63,
        t64,
        inlineExtra
      ]
    }), $[152] = inlineExtra, $[153] = t62, $[154] = t63, $[155] = t64, $[156] = t65;
  else
    t65 = $[156];
  let secondaryControls = t65;
  const t66 = !inline && "flex h-12 w-full items-center gap-0.5 overflow-hidden border-b border-[var(--doc-border)] bg-[var(--doc-page)] px-2 sm:px-4";
  let t67;
  if ($[157] !== className || $[158] !== t66)
    t67 = cn(t66, className), $[157] = className, $[158] = t66, $[159] = t67;
  else
    t67 = $[159];
  let t68;
  if ($[160] !== inline || $[161] !== style)
    t68 = inline ? {
      display: "contents",
      ...style
    } : style, $[160] = inline, $[161] = style, $[162] = t68;
  else
    t68 = $[162];
  let t69;
  if ($[163] !== t)
    t69 = t("formattingToolbar"), $[163] = t, $[164] = t69;
  else
    t69 = $[164];
  let t70;
  if ($[165] !== inline)
    t70 = inline ? undefined : containedHandler(handleBarMouseDown), $[165] = inline, $[166] = t70;
  else
    t70 = $[166];
  let t71;
  if ($[167] !== handleBarMouseUp || $[168] !== inline)
    t71 = inline ? undefined : containedHandler(handleBarMouseUp), $[167] = handleBarMouseUp, $[168] = inline, $[169] = t71;
  else
    t71 = $[169];
  let t72;
  if ($[170] !== t)
    t72 = t("historyGroup"), $[170] = t, $[171] = t72;
  else
    t72 = $[171];
  const t73 = !canUndo;
  let t74;
  if ($[172] !== t)
    t74 = t("undoShortcut"), $[172] = t, $[173] = t74;
  else
    t74 = $[173];
  let t75;
  if ($[174] !== t)
    t75 = t("undo"), $[174] = t, $[175] = t75;
  else
    t75 = $[175];
  let t76;
  if ($[176] === __MEMO_CACHE_SENTINEL)
    t76 = /* @__PURE__ */ jsx9(Undo2Icon, {
      size: ICON_SIZE3
    }), $[176] = t76;
  else
    t76 = $[176];
  let t77;
  if ($[177] !== handleUndo || $[178] !== readOnlyGate || $[179] !== t73 || $[180] !== t74 || $[181] !== t75)
    t77 = /* @__PURE__ */ jsx9(ToolbarButton, {
      className: "h-8 w-7 rounded-e-none disabled:opacity-[0.35] aria-disabled:opacity-[0.35]",
      onClick: handleUndo,
      disabled: t73,
      readOnlyGate,
      title: t74,
      ariaLabel: t75,
      children: t76
    }), $[177] = handleUndo, $[178] = readOnlyGate, $[179] = t73, $[180] = t74, $[181] = t75, $[182] = t77;
  else
    t77 = $[182];
  const t78 = !canRedo;
  let t79;
  if ($[183] !== t)
    t79 = t("redoShortcut"), $[183] = t, $[184] = t79;
  else
    t79 = $[184];
  let t80;
  if ($[185] !== t)
    t80 = t("redo"), $[185] = t, $[186] = t80;
  else
    t80 = $[186];
  let t81;
  if ($[187] === __MEMO_CACHE_SENTINEL)
    t81 = /* @__PURE__ */ jsx9(Redo2Icon, {
      size: ICON_SIZE3
    }), $[187] = t81;
  else
    t81 = $[187];
  let t82;
  if ($[188] !== handleRedo || $[189] !== readOnlyGate || $[190] !== t78 || $[191] !== t79 || $[192] !== t80)
    t82 = /* @__PURE__ */ jsx9(ToolbarButton, {
      className: "h-8 w-7 rounded-s-none disabled:opacity-[0.35] aria-disabled:opacity-[0.35]",
      onClick: handleRedo,
      disabled: t78,
      readOnlyGate,
      title: t79,
      ariaLabel: t80,
      children: t81
    }), $[188] = handleRedo, $[189] = readOnlyGate, $[190] = t78, $[191] = t79, $[192] = t80, $[193] = t82;
  else
    t82 = $[193];
  let t83;
  if ($[194] !== t72 || $[195] !== t77 || $[196] !== t82)
    t83 = /* @__PURE__ */ jsxs8(ToolbarGroup, {
      className: "gap-0",
      label: t72,
      children: [
        t77,
        t82
      ]
    }), $[194] = t72, $[195] = t77, $[196] = t82, $[197] = t83;
  else
    t83 = $[197];
  let t84;
  if ($[198] === __MEMO_CACHE_SENTINEL)
    t84 = /* @__PURE__ */ jsx9(ToolbarSeparator, {}), $[198] = t84;
  else
    t84 = $[198];
  let t85;
  if ($[199] !== currentFormatting.styleId || $[200] !== documentStyles || $[201] !== gated || $[202] !== handleStyleChange || $[203] !== readOnlyGate || $[204] !== showStylePicker || $[205] !== stylePickerLabel || $[206] !== stylePickerLabelStyle || $[207] !== theme)
    t85 = showStylePicker && /* @__PURE__ */ jsxs8(Fragment3, {
      children: [
        /* @__PURE__ */ jsx9(KeepFocusAcrossSwap, {
          swapped: gated,
          children: /* @__PURE__ */ jsx9(StylePicker, {
            value: currentFormatting.styleId || "Normal",
            onChange: handleStyleChange,
            styles: documentStyles,
            theme,
            readOnlyGate,
            displayLabel: stylePickerLabel,
            displayLabelStyle: stylePickerLabelStyle,
            className: "shrink-0",
            width: "clamp(112px, 15vw, 140px)"
          })
        }),
        /* @__PURE__ */ jsx9(ToolbarSeparator, {})
      ]
    }), $[199] = currentFormatting.styleId, $[200] = documentStyles, $[201] = gated, $[202] = handleStyleChange, $[203] = readOnlyGate, $[204] = showStylePicker, $[205] = stylePickerLabel, $[206] = stylePickerLabelStyle, $[207] = theme, $[208] = t85;
  else
    t85 = $[208];
  let t86;
  if ($[209] !== priorityExtra)
    t86 = priorityExtra && /* @__PURE__ */ jsxs8(Fragment3, {
      children: [
        priorityExtra,
        /* @__PURE__ */ jsx9(ToolbarSeparator, {})
      ]
    }), $[209] = priorityExtra, $[210] = t86;
  else
    t86 = $[210];
  let t87;
  if ($[211] !== t)
    t87 = t("textFormattingGroup"), $[211] = t, $[212] = t87;
  else
    t87 = $[212];
  const t88 = currentFormatting.bold === true;
  let t89;
  if ($[213] !== t)
    t89 = t("boldShortcut"), $[213] = t, $[214] = t89;
  else
    t89 = $[214];
  let t90;
  if ($[215] !== t)
    t90 = t("bold"), $[215] = t, $[216] = t90;
  else
    t90 = $[216];
  let t91;
  if ($[217] === __MEMO_CACHE_SENTINEL)
    t91 = /* @__PURE__ */ jsx9(BoldIcon, {
      size: ICON_SIZE3
    }), $[217] = t91;
  else
    t91 = $[217];
  let t92;
  if ($[218] !== handleBold || $[219] !== readOnlyGate || $[220] !== t88 || $[221] !== t89 || $[222] !== t90)
    t92 = /* @__PURE__ */ jsx9(ToolbarButton, {
      onClick: handleBold,
      active: t88,
      readOnlyGate,
      title: t89,
      ariaLabel: t90,
      children: t91
    }), $[218] = handleBold, $[219] = readOnlyGate, $[220] = t88, $[221] = t89, $[222] = t90, $[223] = t92;
  else
    t92 = $[223];
  const t93 = currentFormatting.italic === true;
  let t94;
  if ($[224] !== t)
    t94 = t("italicShortcut"), $[224] = t, $[225] = t94;
  else
    t94 = $[225];
  let t95;
  if ($[226] !== t)
    t95 = t("italic"), $[226] = t, $[227] = t95;
  else
    t95 = $[227];
  let t96;
  if ($[228] === __MEMO_CACHE_SENTINEL)
    t96 = /* @__PURE__ */ jsx9(ItalicIcon, {
      size: ICON_SIZE3
    }), $[228] = t96;
  else
    t96 = $[228];
  let t97;
  if ($[229] !== handleItalic || $[230] !== readOnlyGate || $[231] !== t93 || $[232] !== t94 || $[233] !== t95)
    t97 = /* @__PURE__ */ jsx9(ToolbarButton, {
      onClick: handleItalic,
      active: t93,
      readOnlyGate,
      title: t94,
      ariaLabel: t95,
      children: t96
    }), $[229] = handleItalic, $[230] = readOnlyGate, $[231] = t93, $[232] = t94, $[233] = t95, $[234] = t97;
  else
    t97 = $[234];
  const t98 = currentFormatting.underline === true;
  let t99;
  if ($[235] !== t)
    t99 = t("underlineShortcut"), $[235] = t, $[236] = t99;
  else
    t99 = $[236];
  let t100;
  if ($[237] !== t)
    t100 = t("underline"), $[237] = t, $[238] = t100;
  else
    t100 = $[238];
  let t101;
  if ($[239] === __MEMO_CACHE_SENTINEL)
    t101 = /* @__PURE__ */ jsx9(UnderlineIcon, {
      size: ICON_SIZE3
    }), $[239] = t101;
  else
    t101 = $[239];
  let t102;
  if ($[240] !== handleUnderline || $[241] !== readOnlyGate || $[242] !== t100 || $[243] !== t98 || $[244] !== t99)
    t102 = /* @__PURE__ */ jsx9(ToolbarButton, {
      onClick: handleUnderline,
      active: t98,
      readOnlyGate,
      title: t99,
      ariaLabel: t100,
      children: t101
    }), $[240] = handleUnderline, $[241] = readOnlyGate, $[242] = t100, $[243] = t98, $[244] = t99, $[245] = t102;
  else
    t102 = $[245];
  let t103;
  if ($[246] !== formatPainterActive || $[247] !== handleFormatPainterClick || $[248] !== handleFormatPainterDoubleClick || $[249] !== onFormatPainter || $[250] !== readOnlyGate || $[251] !== showFormatPainter || $[252] !== t)
    t103 = showFormatPainter && onFormatPainter && /* @__PURE__ */ jsx9(ToolbarButton, {
      onClick: handleFormatPainterClick,
      onDoubleClick: handleFormatPainterDoubleClick,
      active: formatPainterActive,
      readOnlyGate,
      title: t("formatPainterShortcut"),
      ariaLabel: t("formatPainter"),
      testId: "toolbar-format-painter",
      children: /* @__PURE__ */ jsx9(PaintbrushIcon, {
        size: ICON_SIZE3
      })
    }), $[246] = formatPainterActive, $[247] = handleFormatPainterClick, $[248] = handleFormatPainterDoubleClick, $[249] = onFormatPainter, $[250] = readOnlyGate, $[251] = showFormatPainter, $[252] = t, $[253] = t103;
  else
    t103 = $[253];
  let t104;
  if ($[254] !== t102 || $[255] !== t103 || $[256] !== t87 || $[257] !== t92 || $[258] !== t97)
    t104 = /* @__PURE__ */ jsxs8(ToolbarGroup, {
      label: t87,
      children: [
        t92,
        t97,
        t102,
        t103
      ]
    }), $[254] = t102, $[255] = t103, $[256] = t87, $[257] = t92, $[258] = t97, $[259] = t104;
  else
    t104 = $[259];
  let t105;
  if ($[260] !== handleInsertImage || $[261] !== handleInsertPageBreak || $[262] !== handleInsertSymbol || $[263] !== handleInsertTOC || $[264] !== handleInsertTable || $[265] !== hasInsertControls || $[266] !== onInsertImage || $[267] !== onInsertPageBreak || $[268] !== onInsertSymbol || $[269] !== onInsertTOC || $[270] !== readOnlyGate || $[271] !== showTableButton || $[272] !== t)
    t105 = hasInsertControls && /* @__PURE__ */ jsxs8(Fragment3, {
      children: [
        /* @__PURE__ */ jsx9(ToolbarSeparator, {}),
        /* @__PURE__ */ jsxs8(ToolbarGroup, {
          label: t("insertGroup"),
          children: [
            onInsertImage && /* @__PURE__ */ jsx9(ToolbarButton, {
              onClick: handleInsertImage,
              readOnlyGate,
              title: t("insertImage"),
              ariaLabel: t("insertImage"),
              children: /* @__PURE__ */ jsx9(ImageIcon, {
                size: ICON_SIZE3
              })
            }),
            showTableButton && /* @__PURE__ */ jsx9(ToolbarButton, {
              onClick: handleInsertTable,
              readOnlyGate,
              title: t("insertTable"),
              ariaLabel: t("insertTable"),
              testId: "toolbar-insert-table",
              children: /* @__PURE__ */ jsx9(TableIcon, {
                size: ICON_SIZE3
              })
            }),
            onInsertPageBreak && /* @__PURE__ */ jsx9(ToolbarButton, {
              onClick: handleInsertPageBreak,
              readOnlyGate,
              title: t("insertPageBreak"),
              ariaLabel: t("insertPageBreak"),
              children: /* @__PURE__ */ jsx9(SeparatorHorizontalIcon, {
                size: ICON_SIZE3
              })
            }),
            onInsertTOC && /* @__PURE__ */ jsx9(ToolbarButton, {
              onClick: handleInsertTOC,
              readOnlyGate,
              title: t("insertTableOfContents"),
              ariaLabel: t("insertTableOfContents"),
              children: /* @__PURE__ */ jsx9(TableOfContentsIcon, {
                size: ICON_SIZE3
              })
            }),
            onInsertSymbol && /* @__PURE__ */ jsx9(ToolbarButton, {
              onClick: handleInsertSymbol,
              readOnlyGate,
              title: t("dialogs.insertSymbol.title"),
              ariaLabel: t("dialogs.insertSymbol.title"),
              children: /* @__PURE__ */ jsx9(OmegaIcon, {
                size: ICON_SIZE3
              })
            })
          ]
        })
      ]
    }), $[260] = handleInsertImage, $[261] = handleInsertPageBreak, $[262] = handleInsertSymbol, $[263] = handleInsertTOC, $[264] = handleInsertTable, $[265] = hasInsertControls, $[266] = onInsertImage, $[267] = onInsertPageBreak, $[268] = onInsertSymbol, $[269] = onInsertTOC, $[270] = readOnlyGate, $[271] = showTableButton, $[272] = t, $[273] = t105;
  else
    t105 = $[273];
  let t106;
  if ($[274] !== t104 || $[275] !== t105 || $[276] !== t83 || $[277] !== t85 || $[278] !== t86)
    t106 = /* @__PURE__ */ jsxs8("div", {
      ref: primaryRef,
      className: "flex shrink-0 items-center gap-0.5",
      children: [
        t83,
        t84,
        t85,
        t86,
        t104,
        t105
      ]
    }), $[274] = t104, $[275] = t105, $[276] = t83, $[277] = t85, $[278] = t86, $[279] = t106;
  else
    t106 = $[279];
  let t107;
  if ($[280] !== secondaryControls || $[281] !== showSecondaryInline)
    t107 = showSecondaryInline && /* @__PURE__ */ jsxs8("div", {
      ref: attachSecondary,
      className: "flex shrink-0 items-center gap-0.5",
      children: [
        /* @__PURE__ */ jsx9(ToolbarSeparator, {}),
        /* @__PURE__ */ jsx9("div", {
          className: "flex shrink-0 items-center gap-0.5",
          children: secondaryControls
        })
      ]
    }), $[280] = secondaryControls, $[281] = showSecondaryInline, $[282] = t107;
  else
    t107 = $[282];
  let t108;
  if ($[283] !== t106 || $[284] !== t107)
    t108 = /* @__PURE__ */ jsxs8("div", {
      ref: scrollRef,
      className: "flex min-w-0 flex-1 [scrollbar-width:none] items-center gap-0.5 overflow-x-auto overflow-y-hidden overscroll-x-contain [&::-webkit-scrollbar]:hidden",
      children: [
        t106,
        t107
      ]
    }), $[283] = t106, $[284] = t107, $[285] = t108;
  else
    t108 = $[285];
  let t109;
  if ($[286] !== Menu || $[287] !== MenuPopup || $[288] !== MenuTrigger || $[289] !== overflowTrigger || $[290] !== secondaryControls || $[291] !== showSecondaryInline)
    t109 = !showSecondaryInline && /* @__PURE__ */ jsxs8(Fragment3, {
      children: [
        /* @__PURE__ */ jsx9(ToolbarSeparator, {}),
        /* @__PURE__ */ jsxs8(Menu, {
          children: [
            /* @__PURE__ */ jsx9(MenuTrigger, {
              render: overflowTrigger,
              children: /* @__PURE__ */ jsx9(MoreHorizontalIcon, {
                size: ICON_SIZE3
              })
            }),
            /* @__PURE__ */ jsx9(MenuPopup, {
              align: "end",
              className: "max-w-[min(520px,calc(100vw-24px))]",
              children: /* @__PURE__ */ jsx9("div", {
                className: "flex w-[min(480px,calc(100vw-48px))] flex-wrap items-center gap-1 p-1",
                children: secondaryControls
              })
            })
          ]
        })
      ]
    }), $[286] = Menu, $[287] = MenuPopup, $[288] = MenuTrigger, $[289] = overflowTrigger, $[290] = secondaryControls, $[291] = showSecondaryInline, $[292] = t109;
  else
    t109 = $[292];
  let t110;
  if ($[293] !== onToggleRuler || $[294] !== rulerVisible || $[295] !== t)
    t110 = onToggleRuler && /* @__PURE__ */ jsx9(ToolbarGroup, {
      label: t("viewGroup"),
      children: /* @__PURE__ */ jsx9(ToolbarButton, {
        active: rulerVisible,
        onClick: onToggleRuler,
        title: t("ruler.toggle"),
        ariaLabel: t("ruler.toggle"),
        testId: "toolbar-toggle-ruler",
        children: /* @__PURE__ */ jsx9(RulerIcon, {
          size: ICON_SIZE3
        })
      })
    }), $[293] = onToggleRuler, $[294] = rulerVisible, $[295] = t, $[296] = t110;
  else
    t110 = $[296];
  let t111;
  if ($[297] !== onZoomChange || $[298] !== showZoomControl || $[299] !== t || $[300] !== zoom)
    t111 = showZoomControl !== false && zoom !== undefined && onZoomChange !== undefined && /* @__PURE__ */ jsx9(ToolbarGroup, {
      label: t("zoomGroup"),
      children: /* @__PURE__ */ jsx9(ZoomControl2, {
        value: zoom,
        onChange: onZoomChange,
        compact: true
      })
    }), $[297] = onZoomChange, $[298] = showZoomControl, $[299] = t, $[300] = zoom, $[301] = t111;
  else
    t111 = $[301];
  let t112;
  if ($[302] !== children || $[303] !== panelToggles || $[304] !== t110 || $[305] !== t111)
    t112 = /* @__PURE__ */ jsxs8("div", {
      className: "ms-auto flex shrink-0 items-center gap-1",
      children: [
        panelToggles,
        t110,
        t111,
        children
      ]
    }), $[302] = children, $[303] = panelToggles, $[304] = t110, $[305] = t111, $[306] = t112;
  else
    t112 = $[306];
  let t113;
  if ($[307] !== t108 || $[308] !== t109 || $[309] !== t112 || $[310] !== t67 || $[311] !== t68 || $[312] !== t69 || $[313] !== t70 || $[314] !== t71)
    t113 = /* @__PURE__ */ jsxs8("div", {
      ref: barRef,
      className: t67,
      style: t68,
      role: "toolbar",
      "aria-label": t69,
      tabIndex: -1,
      "data-folio-toolbar": "true",
      onMouseDown: t70,
      onMouseUp: t71,
      children: [
        t108,
        t109,
        t112
      ]
    }), $[307] = t108, $[308] = t109, $[309] = t112, $[310] = t67, $[311] = t68, $[312] = t69, $[313] = t70, $[314] = t71, $[315] = t113;
  else
    t113 = $[315];
  return t113;
}

export { containedHandler, useDrawerFocus, PanelScrim, toast, useReadOnlyGate, readOnlyButtonProps, ToolbarButton, ToolbarSeparator, ZoomControl2, FormattingBar2 };
