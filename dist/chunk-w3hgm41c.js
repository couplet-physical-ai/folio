import {
  __MEMO_CACHE_SENTINEL,
  cn,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  EyeIcon,
  ListTreeIcon,
  MessageSquareTextIcon,
  PenLineIcon,
  StickyNoteIcon,
  XIcon,
  useFolioUI
} from "./chunk-39rhr2fe.js";
import {
  useReadOnlyGate,
  readOnlyButtonProps,
  ToolbarButton,
  ToolbarSeparator,
  FormattingBar2
} from "./chunk-mcprcw2g.js";

// src/components/DocxEditorToolbar.tsx
import { useCallback as useCallback2, useMemo } from "react";
import { useTranslations as useTranslations2 } from "use-intl";

// src/components/PanelToggles.tsx
import { useFormatter, useTranslations } from "use-intl";

// src/components/Toolbar.tsx
import { useCallback, useRef } from "react";
import { c as _c } from "react/compiler-runtime";
function _temp(e) {
  if (!(e.target instanceof HTMLElement)) {
    return;
  }
  let target = e.target;
  let isInteractive = target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.tagName === "OPTION";
  if (!isInteractive)
    e.preventDefault();
}

// src/components/PanelToggles.tsx
import { jsx, jsxs } from "react/jsx-runtime";
import { c as _c2 } from "react/compiler-runtime";
function _temp2(event) {
  return event.stopPropagation();
}
function _temp22(event_0) {
  return event_0.preventDefault();
}
const MAX_BADGE_COUNT = 99;
function PanelToggles(t0) {
  let $ = _c2(27);
  let { outline, onToggleOutline, commentsShown, commentCount, onToggleComments } = t0;
  let t = useTranslations("folio");
  let format = useFormatter();
  let t1;
  if ($[0] !== t)
    t1 = t("comments.visibility"), $[0] = t, $[1] = t1;
  else
    t1 = $[1];
  let commentsLabel = t1;
  let t2;
  if ($[2] !== commentCount || $[3] !== format)
    t2 = commentCount > MAX_BADGE_COUNT ? `${format.number(MAX_BADGE_COUNT)}+` : format.number(commentCount), $[2] = commentCount, $[3] = format, $[4] = t2;
  else
    t2 = $[4];
  let badge = t2;
  let t3;
  if ($[5] !== onToggleOutline || $[6] !== outline || $[7] !== t)
    t3 = outline !== "absent" && /* @__PURE__ */ jsx(ToolbarButton, {
      active: outline === "open",
      ariaLabel: t("editor.showDocumentOutline"),
      onClick: onToggleOutline,
      testId: "toolbar-outline-toggle",
      title: t("editor.showDocumentOutline"),
      children: /* @__PURE__ */ jsx(ListTreeIcon, {
        size: 16
      })
    }), $[5] = onToggleOutline, $[6] = outline, $[7] = t, $[8] = t3;
  else
    t3 = $[8];
  const t4 = commentsShown && "bg-[var(--doc-primary-light)] text-[var(--doc-text)]";
  let t5;
  if ($[9] !== t4)
    t5 = cn("flex h-8 min-w-8 shrink-0 items-center justify-center gap-1 rounded-md px-1.5", "transition-colors duration-100", "text-[var(--doc-text-muted)] hover:bg-[var(--doc-primary-light)] hover:text-[var(--doc-text)]", t4), $[9] = t4, $[10] = t5;
  else
    t5 = $[10];
  let t6;
  if ($[11] === __MEMO_CACHE_SENTINEL)
    t6 = /* @__PURE__ */ jsx(MessageSquareTextIcon, {
      "aria-hidden": "true",
      size: 16
    }), $[11] = t6;
  else
    t6 = $[11];
  let t7;
  if ($[12] !== commentsLabel)
    t7 = /* @__PURE__ */ jsx("span", {
      className: "sr-only",
      children: commentsLabel
    }), $[12] = commentsLabel, $[13] = t7;
  else
    t7 = $[13];
  let t8;
  if ($[14] !== badge || $[15] !== commentCount)
    t8 = commentCount > 0 && /* @__PURE__ */ jsx("span", {
      className: "min-w-4 rounded-full bg-[var(--doc-primary)] px-1 text-center text-[10px] leading-4 font-semibold text-[var(--primary-foreground,var(--doc-page))] tabular-nums",
      "data-testid": "toolbar-comments-count",
      children: badge
    }), $[14] = badge, $[15] = commentCount, $[16] = t8;
  else
    t8 = $[16];
  let t9;
  if ($[17] !== commentsLabel || $[18] !== commentsShown || $[19] !== onToggleComments || $[20] !== t5 || $[21] !== t7 || $[22] !== t8)
    t9 = /* @__PURE__ */ jsxs("button", {
      "aria-pressed": commentsShown,
      className: t5,
      "data-testid": "toolbar-comments-toggle",
      onClick: onToggleComments,
      onMouseDown: _temp22,
      title: commentsLabel,
      type: "button",
      children: [
        t6,
        t7,
        t8
      ]
    }), $[17] = commentsLabel, $[18] = commentsShown, $[19] = onToggleComments, $[20] = t5, $[21] = t7, $[22] = t8, $[23] = t9;
  else
    t9 = $[23];
  let t10;
  if ($[24] !== t3 || $[25] !== t9)
    t10 = /* @__PURE__ */ jsxs("div", {
      className: "flex shrink-0 items-center gap-0.5",
      onMouseUp: _temp2,
      children: [
        t3,
        t9
      ]
    }), $[24] = t3, $[25] = t9, $[26] = t10;
  else
    t10 = $[26];
  return t10;
}

// src/components/DocxEditorToolbar.tsx
import { jsx as jsx2, jsxs as jsxs2, Fragment } from "react/jsx-runtime";
import { c as _c3 } from "react/compiler-runtime";
const preventMouseDownDefault = (event) => event.preventDefault();
function CommentAuthorVisibilityItem(t0) {
  let $ = _c3(8);
  let { author, checked, label, MenuCheckboxItem, onVisibilityChange } = t0;
  let t1;
  if ($[0] !== author || $[1] !== onVisibilityChange)
    t1 = (visible) => onVisibilityChange(author, visible), $[0] = author, $[1] = onVisibilityChange, $[2] = t1;
  else
    t1 = $[2];
  let handleCheckedChange = t1;
  let t2;
  if ($[3] !== MenuCheckboxItem || $[4] !== checked || $[5] !== handleCheckedChange || $[6] !== label)
    t2 = /* @__PURE__ */ jsx2(MenuCheckboxItem, {
      checked,
      onCheckedChange: handleCheckedChange,
      children: label
    }), $[3] = MenuCheckboxItem, $[4] = checked, $[5] = handleCheckedChange, $[6] = label, $[7] = t2;
  else
    t2 = $[7];
  return t2;
}
function DocxEditorToolbar(t0) {
  let $ = _c3(198);
  let activeTrackedChange, allCommentAuthorsVisible, children, commentAuthors, commentCount, commentVisibilityLabel, commentsCount, commentsShown, displayMode, displayModeItems, formattingBarProps, handleAcceptActiveChange, handleAllCommentAuthorsCheckedChange, handleDisplayModeChange, handleNextChange, handlePreviousChange, handleRejectActiveChange, hideAllCommentAuthors, onToggleComments, onToggleOutline, outlineToggle, readOnly, setCommentAuthorVisible, showCommentsSidebar, showReviewControls, toggleTrackChanges, trackChangesOn, visibleCommentAuthorCount, visibleCommentAuthorSet;
  if ($[0] !== t0)
    ({
      showReviewControls,
      readOnly,
      trackChangesOn,
      toggleTrackChanges,
      displayMode,
      displayModeItems,
      handleDisplayModeChange,
      commentsCount,
      showCommentsSidebar,
      visibleCommentAuthorCount,
      commentVisibilityLabel,
      allCommentAuthorsVisible,
      handleAllCommentAuthorsCheckedChange,
      hideAllCommentAuthors,
      commentAuthors,
      visibleCommentAuthorSet,
      setCommentAuthorVisible,
      activeTrackedChange,
      handleAcceptActiveChange,
      handleRejectActiveChange,
      handlePreviousChange,
      handleNextChange,
      outlineToggle,
      onToggleOutline,
      commentsShown,
      commentCount,
      onToggleComments,
      children,
      ...formattingBarProps
    } = t0), $[0] = t0, $[1] = activeTrackedChange, $[2] = allCommentAuthorsVisible, $[3] = children, $[4] = commentAuthors, $[5] = commentCount, $[6] = commentVisibilityLabel, $[7] = commentsCount, $[8] = commentsShown, $[9] = displayMode, $[10] = displayModeItems, $[11] = formattingBarProps, $[12] = handleAcceptActiveChange, $[13] = handleAllCommentAuthorsCheckedChange, $[14] = handleDisplayModeChange, $[15] = handleNextChange, $[16] = handlePreviousChange, $[17] = handleRejectActiveChange, $[18] = hideAllCommentAuthors, $[19] = onToggleComments, $[20] = onToggleOutline, $[21] = outlineToggle, $[22] = readOnly, $[23] = setCommentAuthorVisible, $[24] = showCommentsSidebar, $[25] = showReviewControls, $[26] = toggleTrackChanges, $[27] = trackChangesOn, $[28] = visibleCommentAuthorCount, $[29] = visibleCommentAuthorSet;
  else
    activeTrackedChange = $[1], allCommentAuthorsVisible = $[2], children = $[3], commentAuthors = $[4], commentCount = $[5], commentVisibilityLabel = $[6], commentsCount = $[7], commentsShown = $[8], displayMode = $[9], displayModeItems = $[10], formattingBarProps = $[11], handleAcceptActiveChange = $[12], handleAllCommentAuthorsCheckedChange = $[13], handleDisplayModeChange = $[14], handleNextChange = $[15], handlePreviousChange = $[16], handleRejectActiveChange = $[17], hideAllCommentAuthors = $[18], onToggleComments = $[19], onToggleOutline = $[20], outlineToggle = $[21], readOnly = $[22], setCommentAuthorVisible = $[23], showCommentsSidebar = $[24], showReviewControls = $[25], toggleTrackChanges = $[26], trackChangesOn = $[27], visibleCommentAuthorCount = $[28], visibleCommentAuthorSet = $[29];
  let t = useTranslations2("folio");
  let readOnlyGate = useReadOnlyGate(readOnly);
  let { Button, Menu: t1, Select: t2 } = useFolioUI();
  let { Root: Menu, Trigger: MenuTrigger, Popup: MenuPopup, Item: MenuItem, CheckboxItem: MenuCheckboxItem, Group: MenuGroup, GroupLabel: MenuGroupLabel, Separator: MenuSeparator } = t1;
  let { Root: StSelect, Trigger: StSelectTrigger, Value: StSelectValue, Popup: StSelectPopup, Item: StSelectItem } = t2;
  let t3;
  bb0: {
    if (!showReviewControls) {
      t3 = null;
      break bb0;
    }
    let t4;
    if ($[30] !== t)
      t4 = t("toggleTrackChanges"), $[30] = t, $[31] = t4;
    else
      t4 = $[31];
    let t5;
    if ($[32] !== readOnlyGate || $[33] !== t || $[34] !== toggleTrackChanges)
      t5 = readOnlyGate ? readOnlyButtonProps(readOnlyGate) : {
        onClick: toggleTrackChanges,
        title: t("toggleTrackChanges")
      }, $[32] = readOnlyGate, $[33] = t, $[34] = toggleTrackChanges, $[35] = t5;
    else
      t5 = $[35];
    const t6 = `h-8 min-w-[140px] justify-start gap-1.5 rounded-md px-2 text-xs text-[var(--doc-text-muted)] shadow-none aria-disabled:cursor-not-allowed aria-disabled:text-[var(--doc-text-subtle)] aria-disabled:opacity-[0.35] ${trackChangesOn ? "border-[var(--doc-primary)] bg-[var(--doc-primary-light)] text-[var(--doc-text)] shadow-[0_0_0_1px_var(--doc-primary)]" : "border-transparent text-[var(--doc-text-muted)] hover:border-[var(--doc-border)] hover:bg-[var(--doc-primary-light)] hover:text-[var(--doc-text)]"}`;
    let t7;
    if ($[36] === __MEMO_CACHE_SENTINEL)
      t7 = /* @__PURE__ */ jsx2(PenLineIcon, {
        className: "size-3.5"
      }), $[36] = t7;
    else
      t7 = $[36];
    let t8;
    if ($[37] !== t || $[38] !== trackChangesOn)
      t8 = trackChangesOn ? t("trackingOn") : t("trackingOff"), $[37] = t, $[38] = trackChangesOn, $[39] = t8;
    else
      t8 = $[39];
    let t9;
    if ($[40] !== t8)
      t9 = /* @__PURE__ */ jsx2("span", {
        className: "truncate whitespace-nowrap",
        children: t8
      }), $[40] = t8, $[41] = t9;
    else
      t9 = $[41];
    let t10;
    if ($[42] !== Button || $[43] !== t4 || $[44] !== t5 || $[45] !== t6 || $[46] !== t9 || $[47] !== trackChangesOn)
      t10 = /* @__PURE__ */ jsxs2(Button, {
        onMouseDown: preventMouseDownDefault,
        "aria-pressed": trackChangesOn,
        "aria-label": t4,
        ...t5,
        className: t6,
        size: "xs",
        variant: "ghost",
        children: [
          t7,
          t9
        ]
      }), $[42] = Button, $[43] = t4, $[44] = t5, $[45] = t6, $[46] = t9, $[47] = trackChangesOn, $[48] = t10;
    else
      t10 = $[48];
    let t11;
    if ($[49] === __MEMO_CACHE_SENTINEL)
      t11 = /* @__PURE__ */ jsx2(EyeIcon, {
        size: 14,
        className: "shrink-0"
      }), $[49] = t11;
    else
      t11 = $[49];
    let t12;
    if ($[50] !== StSelectValue)
      t12 = /* @__PURE__ */ jsx2(StSelectValue, {}), $[50] = StSelectValue, $[51] = t12;
    else
      t12 = $[51];
    let t13;
    if ($[52] !== StSelectTrigger || $[53] !== t12)
      t13 = /* @__PURE__ */ jsxs2(StSelectTrigger, {
        size: "sm",
        className: "h-8 min-h-0 w-[132px] min-w-0 shrink-0 border-transparent bg-transparent text-xs text-[var(--doc-text-muted)] shadow-none hover:bg-[var(--doc-primary-light)] hover:text-[var(--doc-text)] data-[pressed]:bg-[var(--doc-primary-light)]",
        children: [
          t11,
          t12
        ]
      }), $[52] = StSelectTrigger, $[53] = t12, $[54] = t13;
    else
      t13 = $[54];
    let t14;
    if ($[55] !== StSelectItem || $[56] !== displayModeItems) {
      let t15;
      if ($[58] !== StSelectItem)
        t15 = (item) => /* @__PURE__ */ jsx2(StSelectItem, {
          value: item.value,
          children: item.label
        }, item.value), $[58] = StSelectItem, $[59] = t15;
      else
        t15 = $[59];
      t14 = displayModeItems.map(t15);
      $[55] = StSelectItem, $[56] = displayModeItems, $[57] = t14;
    } else
      t14 = $[57];
    let t15;
    if ($[60] !== StSelectPopup || $[61] !== t14)
      t15 = /* @__PURE__ */ jsx2(StSelectPopup, {
        children: t14
      }), $[60] = StSelectPopup, $[61] = t14, $[62] = t15;
    else
      t15 = $[62];
    let t16;
    if ($[63] !== StSelect || $[64] !== displayMode || $[65] !== displayModeItems || $[66] !== handleDisplayModeChange || $[67] !== t13 || $[68] !== t15)
      t16 = /* @__PURE__ */ jsxs2(StSelect, {
        value: displayMode,
        onValueChange: handleDisplayModeChange,
        items: displayModeItems,
        children: [
          t13,
          t15
        ]
      }), $[63] = StSelect, $[64] = displayMode, $[65] = displayModeItems, $[66] = handleDisplayModeChange, $[67] = t13, $[68] = t15, $[69] = t16;
    else
      t16 = $[69];
    let t17;
    if ($[70] !== t10 || $[71] !== t16)
      t17 = /* @__PURE__ */ jsxs2("div", {
        className: "flex shrink-0 items-center gap-1",
        children: [
          t10,
          t16
        ]
      }), $[70] = t10, $[71] = t16, $[72] = t17;
    else
      t17 = $[72];
    t3 = t17;
  }
  let priorityExtra = t3;
  const t4 = commentsCount === 0;
  let t5;
  if ($[73] !== t)
    t5 = t("comments.visibility"), $[73] = t, $[74] = t5;
  else
    t5 = $[74];
  const t6 = `flex h-8 min-w-0 items-center gap-1.5 rounded-md border px-2.5 text-xs transition-colors duration-100 disabled:cursor-not-allowed disabled:border-transparent disabled:text-[var(--doc-text-subtle)] disabled:opacity-[0.16] disabled:hover:bg-transparent disabled:hover:text-[var(--doc-text-subtle)] ${showCommentsSidebar && visibleCommentAuthorCount > 0 ? "border-[var(--doc-primary)] bg-[var(--doc-primary-light)] text-[var(--doc-text)]" : "border-transparent text-[var(--doc-text-muted)] hover:border-[var(--doc-border)] hover:bg-[var(--doc-primary-light)] hover:text-[var(--doc-text)]"}`;
  let t7;
  if ($[75] === __MEMO_CACHE_SENTINEL)
    t7 = /* @__PURE__ */ jsx2(StickyNoteIcon, {
      size: 14,
      className: "shrink-0"
    }), $[75] = t7;
  else
    t7 = $[75];
  let t8;
  if ($[76] !== commentVisibilityLabel)
    t8 = /* @__PURE__ */ jsx2("span", {
      className: "max-w-24 truncate",
      children: commentVisibilityLabel
    }), $[76] = commentVisibilityLabel, $[77] = t8;
  else
    t8 = $[77];
  let t9;
  if ($[78] !== MenuTrigger || $[79] !== t4 || $[80] !== t5 || $[81] !== t6 || $[82] !== t8)
    t9 = /* @__PURE__ */ jsxs2(MenuTrigger, {
      type: "button",
      disabled: t4,
      "aria-label": t5,
      onMouseDown: preventMouseDownDefault,
      className: t6,
      children: [
        t7,
        t8
      ]
    }), $[78] = MenuTrigger, $[79] = t4, $[80] = t5, $[81] = t6, $[82] = t8, $[83] = t9;
  else
    t9 = $[83];
  let t10;
  if ($[84] !== t)
    t10 = t("comments.visibility"), $[84] = t, $[85] = t10;
  else
    t10 = $[85];
  let t11;
  if ($[86] !== MenuGroupLabel || $[87] !== t10)
    t11 = /* @__PURE__ */ jsx2(MenuGroupLabel, {
      children: t10
    }), $[86] = MenuGroupLabel, $[87] = t10, $[88] = t11;
  else
    t11 = $[88];
  let t12;
  if ($[89] !== t)
    t12 = t("comments.showAll"), $[89] = t, $[90] = t12;
  else
    t12 = $[90];
  let t13;
  if ($[91] !== MenuCheckboxItem || $[92] !== allCommentAuthorsVisible || $[93] !== handleAllCommentAuthorsCheckedChange || $[94] !== t12)
    t13 = /* @__PURE__ */ jsx2(MenuCheckboxItem, {
      checked: allCommentAuthorsVisible,
      onCheckedChange: handleAllCommentAuthorsCheckedChange,
      children: t12
    }), $[91] = MenuCheckboxItem, $[92] = allCommentAuthorsVisible, $[93] = handleAllCommentAuthorsCheckedChange, $[94] = t12, $[95] = t13;
  else
    t13 = $[95];
  let t14;
  if ($[96] !== t)
    t14 = t("comments.hideAll"), $[96] = t, $[97] = t14;
  else
    t14 = $[97];
  let t15;
  if ($[98] !== MenuItem || $[99] !== hideAllCommentAuthors || $[100] !== t14)
    t15 = /* @__PURE__ */ jsx2(MenuItem, {
      onClick: hideAllCommentAuthors,
      children: t14
    }), $[98] = MenuItem, $[99] = hideAllCommentAuthors, $[100] = t14, $[101] = t15;
  else
    t15 = $[101];
  let t16;
  if ($[102] !== MenuGroup || $[103] !== t11 || $[104] !== t13 || $[105] !== t15)
    t16 = /* @__PURE__ */ jsxs2(MenuGroup, {
      children: [
        t11,
        t13,
        t15
      ]
    }), $[102] = MenuGroup, $[103] = t11, $[104] = t13, $[105] = t15, $[106] = t16;
  else
    t16 = $[106];
  let t17;
  if ($[107] !== MenuCheckboxItem || $[108] !== MenuGroup || $[109] !== MenuSeparator || $[110] !== commentAuthors || $[111] !== setCommentAuthorVisible || $[112] !== showCommentsSidebar || $[113] !== t || $[114] !== visibleCommentAuthorSet)
    t17 = commentAuthors.length > 0 && /* @__PURE__ */ jsxs2(Fragment, {
      children: [
        /* @__PURE__ */ jsx2(MenuSeparator, {}),
        /* @__PURE__ */ jsx2(MenuGroup, {
          children: commentAuthors.map((commentAuthor) => /* @__PURE__ */ jsx2(CommentAuthorVisibilityItem, {
            author: commentAuthor,
            checked: showCommentsSidebar && visibleCommentAuthorSet.has(commentAuthor),
            label: commentAuthor === "Unknown" ? t("comments.unknownAuthor") : commentAuthor,
            MenuCheckboxItem,
            onVisibilityChange: setCommentAuthorVisible
          }, commentAuthor))
        })
      ]
    }), $[107] = MenuCheckboxItem, $[108] = MenuGroup, $[109] = MenuSeparator, $[110] = commentAuthors, $[111] = setCommentAuthorVisible, $[112] = showCommentsSidebar, $[113] = t, $[114] = visibleCommentAuthorSet, $[115] = t17;
  else
    t17 = $[115];
  let t18;
  if ($[116] !== MenuPopup || $[117] !== t16 || $[118] !== t17)
    t18 = /* @__PURE__ */ jsxs2(MenuPopup, {
      align: "start",
      className: "min-w-52",
      children: [
        t16,
        t17
      ]
    }), $[116] = MenuPopup, $[117] = t16, $[118] = t17, $[119] = t18;
  else
    t18 = $[119];
  let t19;
  if ($[120] !== Menu || $[121] !== t18 || $[122] !== t9)
    t19 = /* @__PURE__ */ jsxs2(Menu, {
      children: [
        t9,
        t18
      ]
    }), $[120] = Menu, $[121] = t18, $[122] = t9, $[123] = t19;
  else
    t19 = $[123];
  let t20;
  if ($[124] === __MEMO_CACHE_SENTINEL)
    t20 = /* @__PURE__ */ jsx2(ToolbarSeparator, {}), $[124] = t20;
  else
    t20 = $[124];
  let t21;
  if ($[125] !== activeTrackedChange || $[126] !== t)
    t21 = activeTrackedChange && /* @__PURE__ */ jsx2("span", {
      className: "flex items-center gap-1 px-2 text-xs text-[var(--doc-text-muted)]",
      style: {
        maxWidth: 260
      },
      children: /* @__PURE__ */ jsxs2("span", {
        className: "truncate",
        children: [
          /* @__PURE__ */ jsx2("span", {
            className: "font-medium text-[var(--doc-text)]",
            children: activeTrackedChange.author
          }),
          activeTrackedChange.date && /* @__PURE__ */ jsxs2(Fragment, {
            children: [
              " · ",
              new Date(activeTrackedChange.date).toLocaleDateString()
            ]
          }),
          " · ",
          activeTrackedChange.type === "insertion" ? t("inserted") : t("deleted")
        ]
      })
    }), $[125] = activeTrackedChange, $[126] = t, $[127] = t21;
  else
    t21 = $[127];
  const t22 = !activeTrackedChange;
  let t23;
  if ($[128] !== activeTrackedChange?.heldByLock.accept || $[129] !== t)
    t23 = activeTrackedChange?.heldByLock.accept ? t("trackedChanges.heldByLock") : undefined, $[128] = activeTrackedChange?.heldByLock.accept, $[129] = t, $[130] = t23;
  else
    t23 = $[130];
  let t24;
  if ($[131] !== t)
    t24 = t("acceptChange"), $[131] = t, $[132] = t24;
  else
    t24 = $[132];
  let t25;
  if ($[133] !== t)
    t25 = t("acceptChange"), $[133] = t, $[134] = t25;
  else
    t25 = $[134];
  let t26;
  if ($[135] === __MEMO_CACHE_SENTINEL)
    t26 = /* @__PURE__ */ jsx2(CheckIcon, {
      size: 16
    }), $[135] = t26;
  else
    t26 = $[135];
  let t27;
  if ($[136] !== handleAcceptActiveChange || $[137] !== readOnlyGate || $[138] !== t22 || $[139] !== t23 || $[140] !== t24 || $[141] !== t25)
    t27 = /* @__PURE__ */ jsx2(ToolbarButton, {
      onClick: handleAcceptActiveChange,
      disabled: t22,
      disabledReason: t23,
      readOnlyGate,
      title: t24,
      ariaLabel: t25,
      children: t26
    }), $[136] = handleAcceptActiveChange, $[137] = readOnlyGate, $[138] = t22, $[139] = t23, $[140] = t24, $[141] = t25, $[142] = t27;
  else
    t27 = $[142];
  const t28 = !activeTrackedChange;
  let t29;
  if ($[143] !== activeTrackedChange?.heldByLock.reject || $[144] !== t)
    t29 = activeTrackedChange?.heldByLock.reject ? t("trackedChanges.heldByLock") : undefined, $[143] = activeTrackedChange?.heldByLock.reject, $[144] = t, $[145] = t29;
  else
    t29 = $[145];
  let t30;
  if ($[146] !== t)
    t30 = t("rejectChange"), $[146] = t, $[147] = t30;
  else
    t30 = $[147];
  let t31;
  if ($[148] !== t)
    t31 = t("rejectChange"), $[148] = t, $[149] = t31;
  else
    t31 = $[149];
  let t32;
  if ($[150] === __MEMO_CACHE_SENTINEL)
    t32 = /* @__PURE__ */ jsx2(XIcon, {
      size: 16
    }), $[150] = t32;
  else
    t32 = $[150];
  let t33;
  if ($[151] !== handleRejectActiveChange || $[152] !== readOnlyGate || $[153] !== t28 || $[154] !== t29 || $[155] !== t30 || $[156] !== t31)
    t33 = /* @__PURE__ */ jsx2(ToolbarButton, {
      onClick: handleRejectActiveChange,
      disabled: t28,
      disabledReason: t29,
      readOnlyGate,
      title: t30,
      ariaLabel: t31,
      children: t32
    }), $[151] = handleRejectActiveChange, $[152] = readOnlyGate, $[153] = t28, $[154] = t29, $[155] = t30, $[156] = t31, $[157] = t33;
  else
    t33 = $[157];
  let t34;
  if ($[158] !== t)
    t34 = t("previousChange"), $[158] = t, $[159] = t34;
  else
    t34 = $[159];
  let t35;
  if ($[160] !== t)
    t35 = t("previousChange"), $[160] = t, $[161] = t35;
  else
    t35 = $[161];
  let t36;
  if ($[162] === __MEMO_CACHE_SENTINEL)
    t36 = /* @__PURE__ */ jsx2(ChevronLeftIcon, {
      size: 16
    }), $[162] = t36;
  else
    t36 = $[162];
  let t37;
  if ($[163] !== handlePreviousChange || $[164] !== readOnlyGate || $[165] !== t34 || $[166] !== t35)
    t37 = /* @__PURE__ */ jsx2(ToolbarButton, {
      onClick: handlePreviousChange,
      readOnlyGate,
      title: t34,
      ariaLabel: t35,
      children: t36
    }), $[163] = handlePreviousChange, $[164] = readOnlyGate, $[165] = t34, $[166] = t35, $[167] = t37;
  else
    t37 = $[167];
  let t38;
  if ($[168] !== t)
    t38 = t("nextChange"), $[168] = t, $[169] = t38;
  else
    t38 = $[169];
  let t39;
  if ($[170] !== t)
    t39 = t("nextChange"), $[170] = t, $[171] = t39;
  else
    t39 = $[171];
  let t40;
  if ($[172] === __MEMO_CACHE_SENTINEL)
    t40 = /* @__PURE__ */ jsx2(ChevronRightIcon, {
      size: 16
    }), $[172] = t40;
  else
    t40 = $[172];
  let t41;
  if ($[173] !== handleNextChange || $[174] !== readOnlyGate || $[175] !== t38 || $[176] !== t39)
    t41 = /* @__PURE__ */ jsx2(ToolbarButton, {
      onClick: handleNextChange,
      readOnlyGate,
      title: t38,
      ariaLabel: t39,
      children: t40
    }), $[173] = handleNextChange, $[174] = readOnlyGate, $[175] = t38, $[176] = t39, $[177] = t41;
  else
    t41 = $[177];
  let t42;
  if ($[178] !== t19 || $[179] !== t21 || $[180] !== t27 || $[181] !== t33 || $[182] !== t37 || $[183] !== t41)
    t42 = /* @__PURE__ */ jsxs2(Fragment, {
      children: [
        t19,
        t20,
        t21,
        t27,
        t33,
        t37,
        t41
      ]
    }), $[178] = t19, $[179] = t21, $[180] = t27, $[181] = t33, $[182] = t37, $[183] = t41, $[184] = t42;
  else
    t42 = $[184];
  let inlineExtra = t42;
  let t43;
  if ($[185] !== commentCount || $[186] !== commentsShown || $[187] !== onToggleComments || $[188] !== onToggleOutline || $[189] !== outlineToggle)
    t43 = /* @__PURE__ */ jsx2(PanelToggles, {
      outline: outlineToggle,
      onToggleOutline,
      commentsShown,
      commentCount,
      onToggleComments
    }), $[185] = commentCount, $[186] = commentsShown, $[187] = onToggleComments, $[188] = onToggleOutline, $[189] = outlineToggle, $[190] = t43;
  else
    t43 = $[190];
  let panelToggles = t43;
  let t44;
  if ($[191] !== children || $[192] !== formattingBarProps || $[193] !== inlineExtra || $[194] !== panelToggles || $[195] !== priorityExtra || $[196] !== readOnly)
    t44 = /* @__PURE__ */ jsx2(FormattingBar2, {
      ...formattingBarProps,
      readOnly,
      priorityExtra,
      inlineExtra,
      panelToggles,
      children
    }), $[191] = children, $[192] = formattingBarProps, $[193] = inlineExtra, $[194] = panelToggles, $[195] = priorityExtra, $[196] = readOnly, $[197] = t44;
  else
    t44 = $[197];
  return t44;
}
export {
  DocxEditorToolbar
};
