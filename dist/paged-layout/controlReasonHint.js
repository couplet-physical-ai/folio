// src/paged-layout/controlReasonHint.ts
import { clamp } from "../utils/units.js";
var HINT_GAP_PX = 4;
var VIEWPORT_MARGIN_PX = 4;
var POINTER_LEAVE_GRACE_MS = 150;
var TOUCH_HINT_MS = 4000;
var CONTROL_REASON_THEME = [
  "--doc-text",
  "--doc-page",
  "font-family"
];
var describedByTokens = (control) => (control.getAttribute("aria-describedby") ?? "").split(/\s+/u).filter((token) => token !== "");
var isTouch = (event) => "pointerType" in event && event.pointerType === "touch";
var isNode = (target) => typeof target === "object" && target !== null && "nodeType" in target;
var isEscape = (event) => "key" in event && event.key === "Escape";
var placeControlReasonHint = ({
  control,
  hint,
  viewport
}) => {
  const below = control.bottom + HINT_GAP_PX;
  const above = control.top - HINT_GAP_PX - hint.height;
  const maxTop = viewport.height - hint.height - VIEWPORT_MARGIN_PX;
  const top = below <= maxTop || above < VIEWPORT_MARGIN_PX ? below : above;
  const left = clamp(control.left, VIEWPORT_MARGIN_PX, viewport.width - hint.width - VIEWPORT_MARGIN_PX);
  return {
    left: Math.max(VIEWPORT_MARGIN_PX, left),
    top: Math.max(VIEWPORT_MARGIN_PX, Math.min(top, maxTop))
  };
};
var attachControlReasonHint = ({
  control,
  hint,
  reasonId
}) => {
  const document = control.ownerDocument;
  const view = document.defaultView;
  const tokens = describedByTokens(control);
  const added = !tokens.includes(reasonId);
  if (added) {
    control.setAttribute("aria-describedby", [...tokens, reasonId].join(" "));
  }
  let graceTimer = null;
  let touchTimer = null;
  let hoverTarget = null;
  const hasFocus = () => control.contains(document.activeElement);
  const cancelGrace = () => {
    if (graceTimer !== null)
      clearTimeout(graceTimer);
    graceTimer = null;
  };
  const cancelTouch = () => {
    if (touchTimer !== null)
      clearTimeout(touchTimer);
    touchTimer = null;
  };
  const applyTheme = () => {
    const style = view?.getComputedStyle(control);
    if (style === undefined)
      return;
    for (const property of CONTROL_REASON_THEME) {
      const value = style.getPropertyValue(property).trim();
      if (value === "")
        hint.style.removeProperty(property);
      else
        hint.style.setProperty(property, value);
    }
  };
  const place = () => {
    const { left, top } = placeControlReasonHint({
      control: control.getBoundingClientRect(),
      hint: hint.getBoundingClientRect(),
      viewport: {
        width: document.documentElement.clientWidth,
        height: document.documentElement.clientHeight
      }
    });
    hint.style.left = `${left}px`;
    hint.style.top = `${top}px`;
  };
  const hide = () => {
    cancelGrace();
    cancelTouch();
    if (hint.hidden)
      return;
    hint.hidden = true;
    if (hoverTarget === "hint")
      hoverTarget = null;
    view?.removeEventListener("scroll", place, true);
    view?.removeEventListener("resize", place);
    document.removeEventListener("keydown", dismissOnEscape, true);
    document.removeEventListener("pointerdown", hideOnPressElsewhere, true);
  };
  const hideAfterGrace = () => {
    cancelGrace();
    graceTimer = setTimeout(() => {
      graceTimer = null;
      if (hoverTarget === null && !hasFocus())
        hide();
    }, POINTER_LEAVE_GRACE_MS);
  };
  const dismissOnEscape = (event) => {
    if (isEscape(event))
      hide();
  };
  const hideOnPressElsewhere = (event) => {
    const target = event.target;
    if (isNode(target) && (control.contains(target) || hint.contains(target))) {
      return;
    }
    hide();
  };
  const show = () => {
    cancelGrace();
    if (!hint.hidden)
      return;
    applyTheme();
    hint.hidden = false;
    place();
    view?.addEventListener("scroll", place, true);
    view?.addEventListener("resize", place);
    document.addEventListener("keydown", dismissOnEscape, true);
    document.addEventListener("pointerdown", hideOnPressElsewhere, true);
  };
  const onPointerEnter = (event) => {
    if (isTouch(event))
      return;
    hoverTarget = "control";
    show();
  };
  const onPointerLeave = (event) => {
    if (isTouch(event) || hoverTarget !== "control")
      return;
    hoverTarget = null;
    hideAfterGrace();
  };
  const onPointerDown = (event) => {
    if (!isTouch(event))
      return;
    show();
    cancelTouch();
    touchTimer = setTimeout(hide, TOUCH_HINT_MS);
  };
  const onHintPointerEnter = (event) => {
    if (isTouch(event))
      return;
    hoverTarget = "hint";
    cancelGrace();
    cancelTouch();
  };
  const onHintPointerLeave = (event) => {
    if (isTouch(event) || hoverTarget !== "hint")
      return;
    hoverTarget = null;
    hideAfterGrace();
  };
  const onFocusOut = (event) => {
    const next = "relatedTarget" in event ? event.relatedTarget : null;
    if (isNode(next) && control.contains(next))
      return;
    if (hoverTarget === null)
      hide();
  };
  const keepFocus = (event) => event.preventDefault();
  control.addEventListener("pointerenter", onPointerEnter);
  control.addEventListener("pointerleave", onPointerLeave);
  control.addEventListener("pointerdown", onPointerDown);
  control.addEventListener("focusin", show);
  control.addEventListener("focusout", onFocusOut);
  hint.addEventListener("pointerenter", onHintPointerEnter);
  hint.addEventListener("pointerleave", onHintPointerLeave);
  hint.addEventListener("mousedown", keepFocus);
  if (hasFocus())
    show();
  return () => {
    hide();
    control.removeEventListener("pointerenter", onPointerEnter);
    control.removeEventListener("pointerleave", onPointerLeave);
    control.removeEventListener("pointerdown", onPointerDown);
    control.removeEventListener("focusin", show);
    control.removeEventListener("focusout", onFocusOut);
    hint.removeEventListener("pointerenter", onHintPointerEnter);
    hint.removeEventListener("pointerleave", onHintPointerLeave);
    hint.removeEventListener("mousedown", keepFocus);
    if (!added)
      return;
    const remaining = describedByTokens(control).filter((token) => token !== reasonId);
    if (remaining.length === 0) {
      control.removeAttribute("aria-describedby");
    } else {
      control.setAttribute("aria-describedby", remaining.join(" "));
    }
  };
};
export {
  attachControlReasonHint,
  placeControlReasonHint
};
