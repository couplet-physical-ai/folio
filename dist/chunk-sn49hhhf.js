import {
  __MEMO_CACHE_SENTINEL,
  ArrowDownToLine,
  ArrowLeftToLine,
  ArrowRightToLine,
  ArrowUpToLine,
  ClipboardPaste,
  Copy,
  Grid3x3,
  MessageSquarePlus,
  Scissors,
  SquareDashed,
  TextSelect,
  Trash2
} from "./chunk-39rhr2fe.js";

// src/components/TextContextMenu.tsx
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { jsx, jsxs, Fragment } from "react/jsx-runtime";
import { c as _c } from "react/compiler-runtime";
function _temp(item_0) {
  return item_0.action !== "separator";
}
function _temp2(text) {
  document.execCommand("insertText", false, text);
}
function _temp3() {
  document.execCommand("paste");
}
const isBuiltInAction = (action) => !action.startsWith("custom:");
const DEFAULT_MENU_ITEMS = [
  { action: "cut", label: "Cut", shortcut: "Ctrl+X" },
  { action: "copy", label: "Copy", shortcut: "Ctrl+C" },
  { action: "paste", label: "Paste", shortcut: "Ctrl+V" },
  {
    action: "pasteAsPlainText",
    label: "Paste as Plain Text",
    shortcut: "Ctrl+Alt+V",
    dividerAfter: true
  },
  { action: "delete", label: "Delete", shortcut: "Del", dividerAfter: true },
  { action: "acceptChange", label: "Accept Change" },
  { action: "rejectChange", label: "Reject Change", dividerAfter: true },
  { action: "selectAll", label: "Select All", shortcut: "Ctrl+A" }
];
function getActionIcon(action) {
  if (!isBuiltInAction(action)) {
    return null;
  }
  const ICON_SIZE = 14;
  switch (action) {
    case "cut":
      return /* @__PURE__ */ jsx(Scissors, {
        size: ICON_SIZE
      });
    case "copy":
      return /* @__PURE__ */ jsx(Copy, {
        size: ICON_SIZE
      });
    case "paste":
    case "pasteAsPlainText":
      return /* @__PURE__ */ jsx(ClipboardPaste, {
        size: ICON_SIZE
      });
    case "delete":
      return /* @__PURE__ */ jsx(Trash2, {
        size: ICON_SIZE
      });
    case "selectAll":
      return /* @__PURE__ */ jsx(TextSelect, {
        size: ICON_SIZE
      });
    case "addRowAbove":
      return /* @__PURE__ */ jsx(ArrowUpToLine, {
        size: ICON_SIZE
      });
    case "addRowBelow":
      return /* @__PURE__ */ jsx(ArrowDownToLine, {
        size: ICON_SIZE
      });
    case "deleteRow":
      return /* @__PURE__ */ jsx(Trash2, {
        size: ICON_SIZE
      });
    case "addColumnLeft":
      return /* @__PURE__ */ jsx(ArrowLeftToLine, {
        size: ICON_SIZE
      });
    case "addColumnRight":
      return /* @__PURE__ */ jsx(ArrowRightToLine, {
        size: ICON_SIZE
      });
    case "deleteColumn":
      return /* @__PURE__ */ jsx(Trash2, {
        size: ICON_SIZE
      });
    case "tableBordersAll":
      return /* @__PURE__ */ jsx(Grid3x3, {
        size: ICON_SIZE
      });
    case "tableBordersNone":
      return /* @__PURE__ */ jsx(SquareDashed, {
        size: ICON_SIZE
      });
    case "addComment":
      return /* @__PURE__ */ jsx(MessageSquarePlus, {
        size: ICON_SIZE
      });
    case "acceptChange":
    case "rejectChange":
    case "restartNumbering":
    case "continueNumbering":
    case "setNumberingValue":
    case "separator":
      return null;
  }
}
const EMPHASIS_COLOR = "var(--primary, var(--doc-primary, #2563eb))";
function itemTextColor(item) {
  if (item.disabled) {
    return "var(--muted-foreground, var(--doc-text-subtle, #737373))";
  }
  if (item.emphasis) {
    return EMPHASIS_COLOR;
  }
  return "var(--popover-foreground, var(--doc-text, #171717))";
}
function itemIconColor(item) {
  if (item.disabled) {
    return "var(--border, var(--doc-border, #d4d4d4))";
  }
  if (item.emphasis) {
    return EMPHASIS_COLOR;
  }
  return "var(--muted-foreground, var(--doc-text-muted, #737373))";
}
const MenuItemComponent = (t0) => {
  let $ = _c(49);
  let { item, isHighlighted, navigableIndex, onItemClick, onItemEnter } = t0;
  let t1;
  if ($[0] !== item || $[1] !== onItemClick)
    t1 = () => onItemClick(item), $[0] = item, $[1] = onItemClick, $[2] = t1;
  else
    t1 = $[2];
  let handleClick = t1;
  let t2;
  if ($[3] !== item.disabled || $[4] !== navigableIndex || $[5] !== onItemEnter)
    t2 = () => {
      if (navigableIndex !== -1 && !item.disabled)
        onItemEnter(navigableIndex);
    }, $[3] = item.disabled, $[4] = navigableIndex, $[5] = onItemEnter, $[6] = t2;
  else
    t2 = $[6];
  let handleMouseEnter = t2;
  if (item.action === "separator") {
    let t3;
    if ($[7] === __MEMO_CACHE_SENTINEL)
      t3 = /* @__PURE__ */ jsx("div", {
        className: "docx-text-context-menu-separator",
        style: {
          height: "1px",
          backgroundColor: "var(--border, var(--doc-border, #e5e7eb))",
          margin: "4px 12px"
        }
      }), $[7] = t3;
    else
      t3 = $[7];
    return t3;
  }
  const t3 = `docx-text-context-menu-item ${isHighlighted ? "docx-text-context-menu-item-highlighted" : ""} ${item.disabled ? "docx-text-context-menu-item-disabled" : ""}`;
  const t4 = item.disabled;
  const t5 = item.disabled;
  let t6;
  if ($[8] !== item.disabled || $[9] !== item.disabledReason)
    t6 = item.disabled && item.disabledReason !== undefined && {
      title: item.disabledReason,
      "aria-description": item.disabledReason
    }, $[8] = item.disabled, $[9] = item.disabledReason, $[10] = t6;
  else
    t6 = $[10];
  const t7 = isHighlighted && !item.disabled ? "var(--accent, var(--doc-primary-light, #f3f4f6))" : "transparent";
  const t8 = item.disabled ? "not-allowed" : "pointer";
  let t9;
  if ($[11] !== item)
    t9 = itemTextColor(item), $[11] = item, $[12] = t9;
  else
    t9 = $[12];
  const t10 = item.emphasis ? 500 : 400;
  const t11 = item.disabled ? 0.6 : 1;
  let t12;
  if ($[13] !== t10 || $[14] !== t11 || $[15] !== t7 || $[16] !== t8 || $[17] !== t9)
    t12 = {
      display: "flex",
      alignItems: "center",
      gap: "10px",
      width: "100%",
      padding: "8px 12px",
      border: "none",
      background: t7,
      cursor: t8,
      fontSize: "13px",
      color: t9,
      fontWeight: t10,
      textAlign: "left",
      opacity: t11
    }, $[13] = t10, $[14] = t11, $[15] = t7, $[16] = t8, $[17] = t9, $[18] = t12;
  else
    t12 = $[18];
  let t13;
  if ($[19] !== item)
    t13 = itemIconColor(item), $[19] = item, $[20] = t13;
  else
    t13 = $[20];
  let t14;
  if ($[21] !== t13)
    t14 = {
      display: "flex",
      color: t13
    }, $[21] = t13, $[22] = t14;
  else
    t14 = $[22];
  let t15;
  if ($[23] !== item.action || $[24] !== item.icon)
    t15 = item.icon ?? getActionIcon(item.action), $[23] = item.action, $[24] = item.icon, $[25] = t15;
  else
    t15 = $[25];
  let t16;
  if ($[26] !== t14 || $[27] !== t15)
    t16 = /* @__PURE__ */ jsx("span", {
      style: t14,
      children: t15
    }), $[26] = t14, $[27] = t15, $[28] = t16;
  else
    t16 = $[28];
  let t17;
  if ($[29] === __MEMO_CACHE_SENTINEL)
    t17 = {
      flex: 1
    }, $[29] = t17;
  else
    t17 = $[29];
  let t18;
  if ($[30] !== item.label)
    t18 = /* @__PURE__ */ jsx("span", {
      style: t17,
      children: item.label
    }), $[30] = item.label, $[31] = t18;
  else
    t18 = $[31];
  let t19;
  if ($[32] !== item.shortcut)
    t19 = item.shortcut && /* @__PURE__ */ jsx("span", {
      style: {
        fontSize: "11px",
        color: "var(--muted-foreground, var(--doc-text-subtle, #737373))",
        fontFamily: "monospace"
      },
      children: item.shortcut
    }), $[32] = item.shortcut, $[33] = t19;
  else
    t19 = $[33];
  let t20;
  if ($[34] !== handleClick || $[35] !== handleMouseEnter || $[36] !== item.disabled || $[37] !== t12 || $[38] !== t16 || $[39] !== t18 || $[40] !== t19 || $[41] !== t3 || $[42] !== t6)
    t20 = /* @__PURE__ */ jsxs("button", {
      type: "button",
      className: t3,
      onClick: handleClick,
      onMouseEnter: handleMouseEnter,
      disabled: t4,
      role: "menuitem",
      "aria-disabled": t5,
      ...t6,
      style: t12,
      children: [
        t16,
        t18,
        t19
      ]
    }), $[34] = handleClick, $[35] = handleMouseEnter, $[36] = item.disabled, $[37] = t12, $[38] = t16, $[39] = t18, $[40] = t19, $[41] = t3, $[42] = t6, $[43] = t20;
  else
    t20 = $[43];
  let t21;
  if ($[44] !== item.dividerAfter)
    t21 = item.dividerAfter && /* @__PURE__ */ jsx("div", {
      className: "docx-text-context-menu-separator",
      style: {
        height: "1px",
        backgroundColor: "var(--border, var(--doc-border, #e5e7eb))",
        margin: "4px 12px"
      }
    }), $[44] = item.dividerAfter, $[45] = t21;
  else
    t21 = $[45];
  let t22;
  if ($[46] !== t20 || $[47] !== t21)
    t22 = /* @__PURE__ */ jsxs(Fragment, {
      children: [
        t20,
        t21
      ]
    }), $[46] = t20, $[47] = t21, $[48] = t22;
  else
    t22 = $[48];
  return t22;
};
const TextContextMenu = (t0) => {
  let $ = _c(47);
  let { isOpen, position, hasSelection, isEditable, hasClipboardContent: t1, onAction, onClose, items, className: t2 } = t0;
  let hasClipboardContent = t1 === undefined ? true : t1;
  let className = t2 === undefined ? "" : t2;
  let menuRef = useRef(null);
  let [highlightedIndex, setHighlightedIndex] = useState(0);
  const t3 = items ?? DEFAULT_MENU_ITEMS;
  let menuItems, t4;
  if ($[0] !== hasClipboardContent || $[1] !== hasSelection || $[2] !== isEditable || $[3] !== t3) {
    let t5;
    if ($[6] !== hasClipboardContent || $[7] !== hasSelection || $[8] !== isEditable)
      t5 = (item) => {
        let disabled = (() => {
          if (item.disabled !== undefined) {
            return item.disabled;
          }
          if (!isBuiltInAction(item.action)) {
            return false;
          }
          switch (item.action) {
            case "cut":
            case "copy":
            case "delete": {
              return !hasSelection;
            }
            case "paste":
            case "pasteAsPlainText": {
              return !isEditable || !hasClipboardContent;
            }
            case "acceptChange":
            case "rejectChange":
            case "selectAll":
            case "separator":
            case "addComment":
            case "addRowAbove":
            case "addRowBelow":
            case "deleteRow":
            case "addColumnLeft":
            case "addColumnRight":
            case "deleteColumn":
            case "tableBordersAll":
            case "tableBordersNone":
            case "restartNumbering":
            case "continueNumbering":
            case "setNumberingValue": {
              return false;
            }
          }
        })();
        let menuItem = {
          action: item.action,
          disabled,
          label: item.label
        };
        if (item.shortcut !== undefined)
          menuItem.shortcut = item.shortcut;
        if (item.dividerAfter !== undefined)
          menuItem.dividerAfter = item.dividerAfter;
        if (item.disabledReason !== undefined)
          menuItem.disabledReason = item.disabledReason;
        return menuItem;
      }, $[6] = hasClipboardContent, $[7] = hasSelection, $[8] = isEditable, $[9] = t5;
    else
      t5 = $[9];
    menuItems = t3.map(t5);
    t4 = menuItems.filter(_temp);
    $[0] = hasClipboardContent, $[1] = hasSelection, $[2] = isEditable, $[3] = t3, $[4] = menuItems, $[5] = t4;
  } else
    menuItems = $[4], t4 = $[5];
  let navigableItems = t4;
  let t5, t6;
  if ($[10] !== isOpen || $[11] !== onClose)
    t5 = () => {
      if (!isOpen) {
        return;
      }
      let handleClickOutside = (e) => {
        if (menuRef.current && !menuRef.current.contains(e.target))
          onClose();
      };
      let timer = setTimeout(() => {
        document.addEventListener("mousedown", handleClickOutside);
      }, 0);
      return () => {
        clearTimeout(timer);
        document.removeEventListener("mousedown", handleClickOutside);
      };
    }, t6 = [
      isOpen,
      onClose
    ], $[10] = isOpen, $[11] = onClose, $[12] = t5, $[13] = t6;
  else
    t5 = $[12], t6 = $[13];
  useEffect(t5, t6);
  let t7, t8;
  if ($[14] !== highlightedIndex || $[15] !== isOpen || $[16] !== navigableItems || $[17] !== onAction || $[18] !== onClose)
    t7 = () => {
      if (!isOpen) {
        return;
      }
      let handleKeyDown = (e_0) => {
        bb78:
          switch (e_0.key) {
            case "Escape": {
              e_0.preventDefault();
              onClose();
              break bb78;
            }
            case "ArrowDown": {
              e_0.preventDefault();
              setHighlightedIndex((prev_0) => {
                let next_0 = (prev_0 + 1) % navigableItems.length;
                while (navigableItems[next_0]?.disabled && next_0 !== prev_0)
                  next_0 = (next_0 + 1) % navigableItems.length;
                return next_0;
              });
              break bb78;
            }
            case "ArrowUp": {
              e_0.preventDefault();
              setHighlightedIndex((prev) => {
                let next = (prev - 1 + navigableItems.length) % navigableItems.length;
                while (navigableItems[next]?.disabled && next !== prev)
                  next = (next - 1 + navigableItems.length) % navigableItems.length;
                return next;
              });
              break bb78;
            }
            case "Enter": {
              e_0.preventDefault();
              let item_1 = navigableItems[highlightedIndex];
              if (item_1 && !item_1.disabled) {
                onAction(item_1.action);
                onClose();
              }
              break bb78;
            }
            default:
          }
      };
      document.addEventListener("keydown", handleKeyDown);
      return () => document.removeEventListener("keydown", handleKeyDown);
    }, t8 = [
      isOpen,
      highlightedIndex,
      navigableItems,
      onAction,
      onClose
    ], $[14] = highlightedIndex, $[15] = isOpen, $[16] = navigableItems, $[17] = onAction, $[18] = onClose, $[19] = t7, $[20] = t8;
  else
    t7 = $[19], t8 = $[20];
  useEffect(t7, t8);
  let [previousOpen, setPreviousOpen] = useState(isOpen);
  if (previousOpen !== isOpen) {
    setPreviousOpen(isOpen);
    if (isOpen)
      setHighlightedIndex(0);
  }
  let t9;
  if ($[21] !== hasSelection || $[22] !== menuItems.length || $[23] !== position.x || $[24] !== position.y)
    t9 = () => {
      let menuHeight = menuItems.length * 36 + 16;
      let x = position.x;
      let y = hasSelection && position.y - menuHeight - 8 >= 10 ? position.y - menuHeight - 8 : position.y;
      if (typeof window !== "undefined") {
        if (x + 220 > window.innerWidth)
          x = window.innerWidth - 220 - 10;
        if (y + menuHeight > window.innerHeight)
          y = window.innerHeight - menuHeight - 10;
        if (x < 10)
          x = 10;
        if (y < 10)
          y = 10;
      }
      return {
        backgroundColor: "var(--popover, var(--doc-bg, #ffffff))",
        border: "1px solid var(--border, var(--doc-border, #e5e7eb))",
        boxShadow: "0 12px 32px var(--doc-shadow-md, rgba(0,0,0,0.22)), 0 2px 8px var(--doc-shadow-sm, rgba(0,0,0,0.14))",
        color: "var(--popover-foreground, var(--doc-text, #171717))",
        fontFamily: "inherit",
        left: `${x}px`,
        minWidth: "220px",
        top: `${y}px`,
        zIndex: 2147483647
      };
    }, $[21] = hasSelection, $[22] = menuItems.length, $[23] = position.x, $[24] = position.y, $[25] = t9;
  else
    t9 = $[25];
  let getMenuStyle = t9;
  let t10;
  if ($[26] !== onAction || $[27] !== onClose)
    t10 = (item_2) => {
      if (item_2.disabled) {
        return;
      }
      onAction(item_2.action);
      onClose();
    }, $[26] = onAction, $[27] = onClose, $[28] = t10;
  else
    t10 = $[28];
  let handleItemClick = t10;
  if (!isOpen) {
    return null;
  }
  const t11 = `docx-text-context-menu fixed z-[2147483647] overflow-hidden rounded-lg border py-1 shadow-lg ${className}`;
  let t12;
  if ($[29] !== getMenuStyle)
    t12 = getMenuStyle(), $[29] = getMenuStyle, $[30] = t12;
  else
    t12 = $[30];
  let t13;
  if ($[31] !== handleItemClick || $[32] !== highlightedIndex || $[33] !== menuItems || $[34] !== navigableItems) {
    let t14;
    if ($[36] !== handleItemClick || $[37] !== highlightedIndex || $[38] !== navigableItems)
      t14 = (item_3, index) => {
        let navigableIndex = navigableItems.indexOf(item_3);
        return /* @__PURE__ */ jsx(MenuItemComponent, {
          item: item_3,
          isHighlighted: navigableIndex === highlightedIndex,
          navigableIndex,
          onItemClick: handleItemClick,
          onItemEnter: setHighlightedIndex
        }, `${item_3.action}-${index}`);
      }, $[36] = handleItemClick, $[37] = highlightedIndex, $[38] = navigableItems, $[39] = t14;
    else
      t14 = $[39];
    t13 = menuItems.map(t14);
    $[31] = handleItemClick, $[32] = highlightedIndex, $[33] = menuItems, $[34] = navigableItems, $[35] = t13;
  } else
    t13 = $[35];
  let t14;
  if ($[40] !== t11 || $[41] !== t12 || $[42] !== t13)
    t14 = /* @__PURE__ */ jsx("div", {
      ref: menuRef,
      className: t11,
      style: t12,
      role: "menu",
      "aria-label": "Text editing menu",
      children: t13
    }), $[40] = t11, $[41] = t12, $[42] = t13, $[43] = t14;
  else
    t14 = $[43];
  let menu = t14;
  if (typeof document === "undefined") {
    return menu;
  }
  let t15;
  if ($[44] === __MEMO_CACHE_SENTINEL)
    t15 = {
      display: "contents"
    }, $[44] = t15;
  else
    t15 = $[44];
  let t16;
  if ($[45] !== menu)
    t16 = createPortal(/* @__PURE__ */ jsx("div", {
      className: "folio-root",
      style: t15,
      children: menu
    }), document.body), $[45] = menu, $[46] = t16;
  else
    t16 = $[46];
  return t16;
};
export {
  TextContextMenu
};
