import {
  __MEMO_CACHE_SENTINEL
} from "./chunk-39rhr2fe.js";

// src/paged-editor/ImageSelectionOverlay.tsx
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState
} from "react";
import {
  calculateResizedImageDimensions
} from "@stll/folio-core/utils/imageResize";
import { jsx, jsxs } from "react/jsx-runtime";
import { c as _c } from "react/compiler-runtime";
const HANDLE_SIZE = 10;
const HANDLE_HALF = HANDLE_SIZE / 2;
const BORDER_WIDTH = 2;
const IMAGE_SELECTION_COLOR = "var(--doc-image-selection)";
const DRAG_GHOST_SELECTION_VAR = "--image-drag-ghost-selection";
const DRAG_GHOST_SELECTION_MUTED_VAR = "--image-drag-ghost-selection-muted";
const overlayStyles = {
  position: "absolute",
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  pointerEvents: "none",
  zIndex: 15,
  overflow: "visible"
};
const borderStyles = {
  position: "absolute",
  border: `${BORDER_WIDTH}px solid ${IMAGE_SELECTION_COLOR}`,
  pointerEvents: "none",
  boxSizing: "border-box"
};
const handleBaseStyles = {
  position: "absolute",
  width: `${HANDLE_SIZE}px`,
  height: `${HANDLE_SIZE}px`,
  backgroundColor: "var(--doc-handle-border)",
  border: `1.5px solid ${IMAGE_SELECTION_COLOR}`,
  borderRadius: "50%",
  boxShadow: "0 1px 3px var(--doc-shadow-md)",
  boxSizing: "border-box",
  pointerEvents: "auto",
  zIndex: 16
};
const dimensionStyles = {
  position: "absolute",
  backgroundColor: "var(--doc-dimension-bg)",
  color: "var(--doc-dimension-text)",
  fontSize: "11px",
  fontFamily: "system-ui, sans-serif",
  padding: "2px 8px",
  borderRadius: "3px",
  whiteSpace: "nowrap",
  pointerEvents: "none",
  zIndex: 20,
  transform: "translateX(-50%)"
};
const HANDLE_CURSORS = {
  nw: "nw-resize",
  ne: "ne-resize",
  se: "se-resize",
  sw: "sw-resize",
  n: "ns-resize",
  s: "ns-resize",
  e: "ew-resize",
  w: "ew-resize"
};
const HANDLES = [
  { pos: "nw", x: 0, y: 0 },
  { pos: "ne", x: 1, y: 0 },
  { pos: "se", x: 1, y: 1 },
  { pos: "sw", x: 0, y: 1 },
  { pos: "n", x: 0.5, y: 0 },
  { pos: "s", x: 0.5, y: 1 },
  { pos: "e", x: 1, y: 0.5 },
  { pos: "w", x: 0, y: 0.5 }
];
function applyDragGhostTheme(ghostEl, sourceEl) {
  const themeRoot = sourceEl?.closest(".folio-root") ?? sourceEl;
  if (!themeRoot) {
    return;
  }
  const probe = document.createElement("div");
  probe.style.borderColor = IMAGE_SELECTION_COLOR;
  probe.style.backgroundColor = "var(--doc-image-selection-muted)";
  themeRoot.append(probe);
  const computedStyles = window.getComputedStyle(probe);
  ghostEl.style.setProperty(DRAG_GHOST_SELECTION_VAR, computedStyles.borderColor);
  ghostEl.style.setProperty(DRAG_GHOST_SELECTION_MUTED_VAR, computedStyles.backgroundColor);
  probe.remove();
}
function ImageSelectionOverlay(t0) {
  let $ = _c(60);
  let { imageInfo, zoom, isFocused, onResize, onResizeStart, onResizeEnd, onDragMove, onDragStart, onDragEnd } = t0;
  let [isResizing, setIsResizing] = useState(false);
  let [isDragging, setIsDragging] = useState(false);
  let [resizeWidth, setResizeWidth] = useState(0);
  let [resizeHeight, setResizeHeight] = useState(0);
  let [overlayRect, setOverlayRect] = useState(null);
  let rafRef = useRef(null);
  let overlayRef = useRef(null);
  let onResizeRef = useRef(onResize);
  let onResizeStartRef = useRef(onResizeStart);
  let onResizeEndRef = useRef(onResizeEnd);
  let onDragMoveRef = useRef(onDragMove);
  let onDragStartRef = useRef(onDragStart);
  let onDragEndRef = useRef(onDragEnd);
  let imageInfoRef = useRef(imageInfo);
  let zoomRef = useRef(zoom);
  let t1, t2;
  if ($[0] !== imageInfo || $[1] !== onDragEnd || $[2] !== onDragMove || $[3] !== onDragStart || $[4] !== onResize || $[5] !== onResizeEnd || $[6] !== onResizeStart || $[7] !== zoom)
    t1 = () => {
      onResizeRef.current = onResize;
      onResizeStartRef.current = onResizeStart;
      onResizeEndRef.current = onResizeEnd;
      onDragMoveRef.current = onDragMove;
      onDragStartRef.current = onDragStart;
      onDragEndRef.current = onDragEnd;
      imageInfoRef.current = imageInfo;
      zoomRef.current = zoom;
    }, t2 = [
      onResize,
      onResizeStart,
      onResizeEnd,
      onDragMove,
      onDragStart,
      onDragEnd,
      imageInfo,
      zoom
    ], $[0] = imageInfo, $[1] = onDragEnd, $[2] = onDragMove, $[3] = onDragStart, $[4] = onResize, $[5] = onResizeEnd, $[6] = onResizeStart, $[7] = zoom, $[8] = t1, $[9] = t2;
  else
    t1 = $[8], t2 = $[9];
  useLayoutEffect(t1, t2);
  let t3;
  if ($[10] !== imageInfo || $[11] !== zoom)
    t3 = () => {
      if (!imageInfo || !overlayRef.current) {
        setOverlayRect(null);
        return;
      }
      let offsetParent = overlayRef.current.offsetParent;
      if (!(offsetParent instanceof HTMLElement)) {
        setOverlayRect(null);
        return;
      }
      let parent = offsetParent;
      let parentRect = parent.getBoundingClientRect();
      let imageRect = imageInfo.element.getBoundingClientRect();
      setOverlayRect({
        left: (imageRect.left - parentRect.left) / zoom,
        top: (imageRect.top - parentRect.top) / zoom,
        width: imageRect.width / zoom,
        height: imageRect.height / zoom
      });
    }, $[10] = imageInfo, $[11] = zoom, $[12] = t3;
  else
    t3 = $[12];
  let updatePosition = t3;
  let t4, t5;
  if ($[13] !== updatePosition)
    t4 = () => {
      updatePosition();
    }, t5 = [
      updatePosition
    ], $[13] = updatePosition, $[14] = t4, $[15] = t5;
  else
    t4 = $[14], t5 = $[15];
  useEffect(t4, t5);
  let t6, t7;
  if ($[16] !== imageInfo || $[17] !== updatePosition)
    t6 = () => {
      if (!imageInfo) {
        return;
      }
      let container = overlayRef.current?.closest('[style*="overflow"]') ?? overlayRef.current?.closest(".paged-editor__container");
      if (!container) {
        return;
      }
      let handleScrollOrResize = () => {
        if (rafRef.current)
          cancelAnimationFrame(rafRef.current);
        rafRef.current = requestAnimationFrame(updatePosition);
      };
      container.addEventListener("scroll", handleScrollOrResize, {
        passive: true
      });
      window.addEventListener("resize", handleScrollOrResize, {
        passive: true
      });
      return () => {
        container.removeEventListener("scroll", handleScrollOrResize);
        window.removeEventListener("resize", handleScrollOrResize);
        if (rafRef.current)
          cancelAnimationFrame(rafRef.current);
      };
    }, t7 = [
      imageInfo,
      updatePosition
    ], $[16] = imageInfo, $[17] = updatePosition, $[18] = t6, $[19] = t7;
  else
    t6 = $[18], t7 = $[19];
  useEffect(t6, t7);
  let t8;
  if ($[20] !== imageInfo || $[21] !== overlayRect)
    t8 = (handle, e) => {
      if (!imageInfo || !overlayRect) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      let startWidth = overlayRect.width;
      let startHeight = overlayRect.height;
      let startX = e.clientX;
      let startY = e.clientY;
      let finalWidth = Math.round(startWidth);
      let finalHeight = Math.round(startHeight);
      setIsResizing(true);
      setResizeWidth(finalWidth);
      setResizeHeight(finalHeight);
      onResizeStartRef.current?.();
      let handleMouseMove = (moveEvent) => {
        let currentZoom = zoomRef.current;
        let deltaX = (moveEvent.clientX - startX) / currentZoom;
        let deltaY = (moveEvent.clientY - startY) / currentZoom;
        let dims = calculateResizedImageDimensions({
          handle,
          deltaX,
          deltaY,
          startWidth,
          startHeight,
          aspect: moveEvent.shiftKey ? "free" : "locked"
        });
        finalWidth = Math.round(dims.width);
        finalHeight = Math.round(dims.height);
        setResizeWidth(finalWidth);
        setResizeHeight(finalHeight);
        setOverlayRect((prev) => {
          if (!prev) {
            return prev;
          }
          let newRect = {
            ...prev
          };
          if (handle.includes("w"))
            newRect.left = prev.left + (prev.width - dims.width);
          if (handle.includes("n"))
            newRect.top = prev.top + (prev.height - dims.height);
          newRect.width = dims.width;
          newRect.height = dims.height;
          return newRect;
        });
      };
      let handleMouseUp = () => {
        window.removeEventListener("mousemove", handleMouseMove);
        window.removeEventListener("mouseup", handleMouseUp);
        setIsResizing(false);
        let info = imageInfoRef.current;
        if (info)
          onResizeRef.current?.(info.pmPos, finalWidth, finalHeight);
        onResizeEndRef.current?.();
      };
      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
    }, $[20] = imageInfo, $[21] = overlayRect, $[22] = t8;
  else
    t8 = $[22];
  let handleResizeStart = t8;
  let t9;
  if ($[23] !== imageInfo || $[24] !== overlayRect)
    t9 = (e_0) => {
      if (!imageInfo || !overlayRect) {
        return;
      }
      e_0.preventDefault();
      e_0.stopPropagation();
      let startX_0 = e_0.clientX;
      let startY_0 = e_0.clientY;
      let dragStarted = false;
      let ghostEl = null;
      let handleMouseMove_0 = (moveEvent_0) => {
        let dx = moveEvent_0.clientX - startX_0;
        let dy = moveEvent_0.clientY - startY_0;
        if (!dragStarted && Math.hypot(dx, dy) < 4) {
          return;
        }
        if (!dragStarted) {
          dragStarted = true;
          setIsDragging(true);
          onDragStartRef.current?.();
          ghostEl = document.createElement("div");
          ghostEl.className = "image-drag-ghost";
          applyDragGhostTheme(ghostEl, overlayRef.current);
          ghostEl.style.width = `${overlayRect.width}px`;
          ghostEl.style.height = `${overlayRect.height}px`;
          document.body.append(ghostEl);
        }
        if (ghostEl) {
          ghostEl.style.left = `${moveEvent_0.clientX - overlayRect.width / 2}px`;
          ghostEl.style.top = `${moveEvent_0.clientY - overlayRect.height / 2}px`;
        }
      };
      let handleMouseUp_0 = (upEvent) => {
        window.removeEventListener("mousemove", handleMouseMove_0);
        window.removeEventListener("mouseup", handleMouseUp_0);
        if (ghostEl) {
          ghostEl.remove();
          ghostEl = null;
        }
        setIsDragging(false);
        if (dragStarted) {
          let info_0 = imageInfoRef.current;
          if (info_0)
            onDragMoveRef.current?.(info_0.pmPos, upEvent.clientX, upEvent.clientY);
          onDragEndRef.current?.();
        }
      };
      window.addEventListener("mousemove", handleMouseMove_0);
      window.addEventListener("mouseup", handleMouseUp_0);
    }, $[23] = imageInfo, $[24] = overlayRect, $[25] = t9;
  else
    t9 = $[25];
  let handleBodyMouseDown = t9;
  let showOverlay = !!(imageInfo && overlayRect && isFocused);
  if (!showOverlay) {
    let t10;
    if ($[26] === __MEMO_CACHE_SENTINEL)
      t10 = /* @__PURE__ */ jsx("div", {
        ref: overlayRef,
        style: {
          ...overlayStyles,
          visibility: "hidden"
        },
        className: "image-selection-overlay"
      }), $[26] = t10;
    else
      t10 = $[26];
    return t10;
  }
  let { left, top, width, height } = overlayRect;
  const t10 = left - BORDER_WIDTH;
  const t11 = top - BORDER_WIDTH;
  const t12 = width + BORDER_WIDTH * 2;
  const t13 = height + BORDER_WIDTH * 2;
  let t14;
  if ($[27] !== t10 || $[28] !== t11 || $[29] !== t12 || $[30] !== t13)
    t14 = /* @__PURE__ */ jsx("div", {
      style: {
        ...borderStyles,
        left: t10,
        top: t11,
        width: t12,
        height: t13
      }
    }), $[27] = t10, $[28] = t11, $[29] = t12, $[30] = t13, $[31] = t14;
  else
    t14 = $[31];
  let t15;
  if ($[32] !== handleBodyMouseDown || $[33] !== height || $[34] !== imageInfo.allowsDirectEdit || $[35] !== isDragging || $[36] !== left || $[37] !== top || $[38] !== width)
    t15 = imageInfo.allowsDirectEdit && /* @__PURE__ */ jsx("div", {
      role: "presentation",
      style: {
        position: "absolute",
        left,
        top,
        width,
        height,
        cursor: isDragging ? "grabbing" : "grab",
        pointerEvents: "auto",
        zIndex: 15
      },
      onMouseDown: handleBodyMouseDown
    }), $[32] = handleBodyMouseDown, $[33] = height, $[34] = imageInfo.allowsDirectEdit, $[35] = isDragging, $[36] = left, $[37] = top, $[38] = width, $[39] = t15;
  else
    t15 = $[39];
  let t16;
  if ($[40] !== handleResizeStart || $[41] !== height || $[42] !== imageInfo.allowsDirectEdit || $[43] !== left || $[44] !== top || $[45] !== width)
    t16 = imageInfo.allowsDirectEdit && HANDLES.map((t17) => {
      let { pos, x, y } = t17;
      return /* @__PURE__ */ jsx(Handle, {
        handle: pos,
        left: left + width * x - HANDLE_HALF,
        top: top + height * y - HANDLE_HALF,
        onMouseDown: handleResizeStart
      }, pos);
    }), $[40] = handleResizeStart, $[41] = height, $[42] = imageInfo.allowsDirectEdit, $[43] = left, $[44] = top, $[45] = width, $[46] = t16;
  else
    t16 = $[46];
  let t17;
  if ($[47] !== height || $[48] !== isResizing || $[49] !== left || $[50] !== resizeHeight || $[51] !== resizeWidth || $[52] !== top || $[53] !== width)
    t17 = isResizing && /* @__PURE__ */ jsxs("div", {
      style: {
        ...dimensionStyles,
        left: left + width / 2,
        top: top + height + 12
      },
      children: [
        resizeWidth,
        " × ",
        resizeHeight
      ]
    }), $[47] = height, $[48] = isResizing, $[49] = left, $[50] = resizeHeight, $[51] = resizeWidth, $[52] = top, $[53] = width, $[54] = t17;
  else
    t17 = $[54];
  let t18;
  if ($[55] !== t14 || $[56] !== t15 || $[57] !== t16 || $[58] !== t17)
    t18 = /* @__PURE__ */ jsxs("div", {
      ref: overlayRef,
      style: overlayStyles,
      className: "image-selection-overlay",
      children: [
        t14,
        t15,
        t16,
        t17
      ]
    }), $[55] = t14, $[56] = t15, $[57] = t16, $[58] = t17, $[59] = t18;
  else
    t18 = $[59];
  return t18;
}
function Handle(t0) {
  let $ = _c(11);
  let { handle, left, top, onMouseDown } = t0;
  const t1 = HANDLE_CURSORS[handle];
  let t2;
  if ($[0] !== left || $[1] !== t1 || $[2] !== top)
    t2 = {
      ...handleBaseStyles,
      left,
      top,
      cursor: t1
    }, $[0] = left, $[1] = t1, $[2] = top, $[3] = t2;
  else
    t2 = $[3];
  let t3;
  if ($[4] !== handle || $[5] !== onMouseDown)
    t3 = (e) => onMouseDown(handle, e), $[4] = handle, $[5] = onMouseDown, $[6] = t3;
  else
    t3 = $[6];
  let t4;
  if ($[7] !== handle || $[8] !== t2 || $[9] !== t3)
    t4 = /* @__PURE__ */ jsx("div", {
      role: "presentation",
      style: t2,
      onMouseDown: t3,
      "data-handle": handle
    }), $[7] = handle, $[8] = t2, $[9] = t3, $[10] = t4;
  else
    t4 = $[10];
  return t4;
}
export {
  ImageSelectionOverlay
};
