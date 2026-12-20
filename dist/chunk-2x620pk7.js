import {
  __MEMO_CACHE_SENTINEL,
  CheckIcon,
  MoreVerticalIcon
} from "./chunk-39rhr2fe.js";
import {
  containedHandler,
  useDrawerFocus
} from "./chunk-mcprcw2g.js";

// src/components/CommentsSidebar.tsx
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from "react";
import { useLocale, useTranslations } from "use-intl";
import { scrollEditorTo } from "@stll/folio-core/paged-layout/editorScrollRoot";
import { PANEL_METRICS } from "@stll/folio-core/panel-layout";
import { commentAnchorSelector } from "@stll/folio-core/render-dom/commentAnchorAttributes";
import { closestHtmlElement } from "@stll/folio-core/utils/domGuards";
import { getFindParagraphText } from "@stll/folio-core/utils/findReplace";
import { sliceText } from "@stll/folio-core/utils/sliceText";
import { jsx, jsxs } from "react/jsx-runtime";
import { c as _c } from "react/compiler-runtime";
function _temp() {
  return {
    positions: new Map,
    knownCards: new Set
  };
}
function _temp2(_layout, measure) {
  return measure();
}
function _temp3(a, b) {
  return a.targetY - b.targetY;
}
function _temp4(_layout_0, measure_0) {
  let raf = requestAnimationFrame(measure_0);
  return () => cancelAnimationFrame(raf);
}
function _temp5(name, t0) {
  let size = t0 === undefined ? 28 : t0;
  return {
    width: size,
    height: size,
    borderRadius: "50%",
    backgroundColor: getAvatarColor(name),
    color: "var(--doc-canvas-text)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: size === 28 ? 12 : 10,
    fontWeight: 500,
    flexShrink: 0
  };
}
function _temp6(enabled) {
  return {
    minHeight: 28,
    padding: "5px 12px",
    fontSize: 12,
    border: enabled ? "1px solid var(--primary, var(--doc-primary))" : "1px solid var(--border, var(--doc-border))",
    borderRadius: 6,
    background: enabled ? "var(--primary, var(--doc-primary))" : "var(--muted, var(--doc-bg))",
    color: enabled ? "var(--primary-foreground, var(--doc-page))" : "var(--muted-foreground, var(--doc-text-muted))",
    cursor: enabled ? "pointer" : "default",
    fontWeight: 500,
    fontFamily: "inherit"
  };
}
function _temp7(e_0) {
  return e_0.stopPropagation();
}
function _temp8(e_1) {
  return e_1.stopPropagation();
}
function _temp9(el_2) {
  return el_2?.focus({
    preventScroll: true
  });
}
function _temp10(e_3) {
  return e_3.stopPropagation();
}
function _temp11(e_7) {
  return e_7.stopPropagation();
}
function _temp12(e_10) {
  return e_10.stopPropagation();
}
function _temp13(e_13) {
  return e_13.stopPropagation();
}
function _temp14(e_14) {
  return e_14.stopPropagation();
}
function _temp15(e_15) {
  return e_15.stopPropagation();
}
function _temp16(e_16) {
  e_16.currentTarget.style.backgroundColor = "var(--doc-primary-light)";
}
function _temp17(e_17) {
  e_17.currentTarget.style.backgroundColor = "var(--doc-primary-light)";
}
function _temp18(e_18) {
  e_18.currentTarget.style.backgroundColor = "transparent";
}
function _temp19(e_19) {
  e_19.currentTarget.style.backgroundColor = "transparent";
}
function _temp20(e_20) {
  return e_20.stopPropagation();
}
function _temp21(el_5) {
  return el_5?.focus({
    preventScroll: true
  });
}
function _temp22(e_22) {
  return e_22.stopPropagation();
}
const renderCommentText = (comment) => comment.content.map((paragraph, index) => /* @__PURE__ */ jsx("span", {
  "data-find-comment-id": comment.id,
  "data-find-comment-paragraph": index,
  children: getFindParagraphText(paragraph)
}, index));
function formatDate(dateStr, locale) {
  if (!dateStr) {
    return "";
  }
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) {
    return dateStr;
  }
  return new Intl.DateTimeFormat(locale, {
    hour: "numeric",
    minute: "2-digit",
    month: "short",
    day: "numeric"
  }).format(d);
}
function getInitials(name) {
  const initials = name.split(/\s+/u).map((word) => sliceText({ text: word, units: "graphemes", end: 1 })).join("").toUpperCase();
  return sliceText({ text: initials, units: "graphemes", end: 2 });
}
function getCommentParentId(comment) {
  const runtimeComment = comment;
  return runtimeComment.parentId;
}
const AVATAR_COLORS = [
  "#6DCCB1",
  "#79AAD9",
  "#EE789D",
  "#A987D1",
  "#E6A85F",
  "#F2CC8F",
  "#68B3A2",
  "#B07AA1",
  "#59A14F",
  "#FF9DA7",
  "#E15759",
  "#76B7B2"
];
function getAvatarColor(name) {
  let hash = 0;
  for (let i = 0;i < name.length; i++) {
    hash = (name.codePointAt(i) ?? 0) + ((hash << 5) - hash);
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}
const SIDEBAR_WIDTH = PANEL_METRICS.commentsWidth;
const DRAWER_SURFACE_STYLE = {
  boxSizing: "border-box",
  paddingInline: PANEL_METRICS.commentsGap,
  background: "var(--doc-canvas-surface)",
  borderInlineStart: "1px solid var(--doc-border)",
  boxShadow: "0 8px 28px var(--doc-shadow-md)",
  outline: "none"
};
const COLUMN_SURFACE_STYLE = {
  backgroundColor: "transparent"
};
const MIN_CARD_GAP = 6;
const DEFAULT_CARD_HEIGHT = 64;
const DEFAULT_INPUT_HEIGHT = 104;
function arePositionMapsEqual(a, b) {
  if (a.size !== b.size) {
    return false;
  }
  for (const [key, value] of b) {
    if (a.get(key) !== value) {
      return false;
    }
  }
  return true;
}
const ICON_BUTTON_STYLE = {
  background: "none",
  border: "none",
  cursor: "pointer",
  padding: 4,
  color: "var(--doc-text-muted)",
  display: "flex",
  borderRadius: "50%"
};
const CANCEL_BUTTON_STYLE = {
  minHeight: 28,
  padding: "5px 10px",
  fontSize: 12,
  border: "1px solid transparent",
  borderRadius: 6,
  background: "transparent",
  color: "var(--muted-foreground, var(--doc-text-muted))",
  cursor: "pointer",
  fontWeight: 500,
  fontFamily: "inherit"
};
const CommentsSidebar = (t0) => {
  let $ = _c(161);
  let { comments, onCommentClick, activeCommentId, onCommentReply, onCommentResolve, onCommentDelete, onAddComment, onCancelAddComment, topOffset: t1, showResolved: t2, isAddingComment: t3, addCommentYPosition: t4, pageWidth: t5, columnStart: t6, scrollContainer, anchorPositions, surface: t7, onDismiss } = t0;
  let topOffset = t1 === undefined ? 0 : t1;
  let showResolved = t2 === undefined ? false : t2;
  let isAddingComment = t3 === undefined ? false : t3;
  let addCommentYPosition = t4 === undefined ? null : t4;
  let pageWidth = t5 === undefined ? 816 : t5;
  let columnStart = t6 === undefined ? null : t6;
  let surface = t7 === undefined ? "column" : t7;
  let t = useTranslations("folio");
  let locale = useLocale();
  let [replyingTo, setReplyingTo] = useState(null);
  let [replyText, setReplyText] = useState("");
  let [newCommentText, setNewCommentText] = useState("");
  let expandedCard = activeCommentId === null ? null : `comment-${activeCommentId}`;
  let [menuOpenFor, setMenuOpenFor] = useState(null);
  let [t8, setCardGeometry] = useState(_temp);
  let { positions: cardPositions, knownCards } = t8;
  let [measuredLeft, setMeasuredLeft] = useState(null);
  let [initialPositionsDone, setInitialPositionsDone] = useState(false);
  let t9;
  if ($[0] === __MEMO_CACHE_SENTINEL)
    t9 = new Map, $[0] = t9;
  else
    t9 = $[0];
  let lastKnownCardPositionsRef = useRef(t9);
  let sidebarRef = useRef(null);
  let t10;
  if ($[1] === __MEMO_CACHE_SENTINEL)
    t10 = new Map, $[1] = t10;
  else
    t10 = $[1];
  let cardRefs = useRef(t10);
  let isDrawer = surface === "drawer";
  let t11;
  if ($[2] === __MEMO_CACHE_SENTINEL)
    t11 = {
      top: 0,
      width: PANEL_METRICS.drawerWidth,
      height: 0
    }, $[2] = t11;
  else
    t11 = $[2];
  let [drawerBox, setDrawerBox] = useState(t11);
  const t12 = isDrawer && onDismiss ? onDismiss : null;
  let t13;
  if ($[3] !== t12)
    t13 = {
      container: sidebarRef,
      onClose: t12,
      initial: "container"
    }, $[3] = t12, $[4] = t13;
  else
    t13 = $[4];
  useDrawerFocus(t13);
  let t14;
  if ($[5] !== isDrawer || $[6] !== scrollContainer)
    t14 = () => {
      let scrollEl = scrollContainer;
      let sidebarEl = sidebarRef.current;
      let offsetParentRaw = sidebarEl?.offsetParent;
      let offsetParent = offsetParentRaw instanceof HTMLElement ? offsetParentRaw : null;
      if (!isDrawer || !scrollEl || !offsetParent) {
        setMeasuredLeft(null);
        return;
      }
      let parentRect = offsetParent.getBoundingClientRect();
      let parentScale = offsetParent.clientWidth ? parentRect.width / offsetParent.clientWidth : 1;
      let parentX = (viewportX) => (viewportX - parentRect.left) / parentScale;
      let scrollRect = scrollEl.getBoundingClientRect();
      let top = -Math.round((parentRect.top - scrollRect.top) / parentScale + scrollEl.scrollTop);
      let width = Math.min(PANEL_METRICS.drawerWidth, scrollEl.clientWidth - 16);
      let height = scrollEl.clientHeight;
      let scrollScale = scrollEl.offsetWidth ? scrollRect.width / scrollEl.offsetWidth : parentScale;
      let viewportEnd = scrollRect.left + scrollEl.clientWidth * scrollScale;
      setDrawerBox((box) => box.top === top && box.width === width && box.height === height ? box : {
        top,
        width,
        height
      });
      setMeasuredLeft(parentX(viewportEnd) - width);
    }, $[5] = isDrawer, $[6] = scrollContainer, $[7] = t14;
  else
    t14 = $[7];
  let updateSidebarLeft = t14;
  let measureSidebarCommit = useEffectEvent(_temp2);
  let t15;
  if ($[8] !== comments.length || $[9] !== isAddingComment || $[10] !== measureSidebarCommit || $[11] !== pageWidth || $[12] !== updateSidebarLeft)
    t15 = () => {
      measureSidebarCommit({
        pageWidth,
        isAddingComment,
        commentCount: comments.length
      }, updateSidebarLeft);
    }, $[8] = comments.length, $[9] = isAddingComment, $[10] = measureSidebarCommit, $[11] = pageWidth, $[12] = updateSidebarLeft, $[13] = t15;
  else
    t15 = $[13];
  let t16;
  if ($[14] !== comments.length || $[15] !== isAddingComment || $[16] !== pageWidth || $[17] !== updateSidebarLeft)
    t16 = [
      updateSidebarLeft,
      pageWidth,
      isAddingComment,
      comments.length
    ], $[14] = comments.length, $[15] = isAddingComment, $[16] = pageWidth, $[17] = updateSidebarLeft, $[18] = t16;
  else
    t16 = $[18];
  useLayoutEffect(t15, t16);
  let t17, t18;
  if ($[19] !== scrollContainer || $[20] !== updateSidebarLeft)
    t17 = () => {
      let scrollEl_0 = scrollContainer;
      if (!scrollEl_0) {
        return;
      }
      let resizeObserver = new ResizeObserver(updateSidebarLeft);
      resizeObserver.observe(scrollEl_0);
      let handleScroll = () => updateSidebarLeft();
      scrollEl_0.addEventListener("scroll", handleScroll, {
        passive: true
      });
      window.addEventListener("resize", handleScroll);
      return () => {
        resizeObserver.disconnect();
        scrollEl_0.removeEventListener("scroll", handleScroll);
        window.removeEventListener("resize", handleScroll);
      };
    }, t18 = [
      scrollContainer,
      updateSidebarLeft
    ], $[19] = scrollContainer, $[20] = updateSidebarLeft, $[21] = t17, $[22] = t18;
  else
    t17 = $[21], t18 = $[22];
  useEffect(t17, t18);
  let t19;
  if ($[23] !== comments || $[24] !== showResolved) {
    let t20;
    if ($[26] !== showResolved)
      t20 = (c) => {
        let parentId = getCommentParentId(c);
        if (parentId !== null && parentId !== undefined) {
          return false;
        }
        if (c.done && !showResolved) {
          return false;
        }
        return true;
      }, $[26] = showResolved, $[27] = t20;
    else
      t20 = $[27];
    t19 = comments.filter(t20);
    $[23] = comments, $[24] = showResolved, $[25] = t19;
  } else
    t19 = $[25];
  let visibleComments = t19;
  let map;
  if ($[28] !== comments) {
    map = new Map;
    for (const c_0 of comments) {
      let parentId_0 = getCommentParentId(c_0);
      if (parentId_0 !== null && parentId_0 !== undefined) {
        let arr = map.get(parentId_0);
        if (arr)
          arr.push(c_0);
        else
          map.set(parentId_0, [
            c_0
          ]);
      }
    }
    $[28] = comments, $[29] = map;
  } else
    map = $[29];
  let repliesByParent = map;
  let t20;
  if ($[30] !== repliesByParent)
    t20 = (commentId) => repliesByParent.get(commentId) ?? [], $[30] = repliesByParent, $[31] = t20;
  else
    t20 = $[31];
  let getReplies = t20;
  let t21;
  if ($[32] !== activeCommentId || $[33] !== addCommentYPosition || $[34] !== anchorPositions || $[35] !== isAddingComment || $[36] !== scrollContainer || $[37] !== visibleComments)
    t21 = () => {
      let container = scrollContainer;
      if (!container) {
        return;
      }
      let pagesEl = container.querySelector(".paged-editor__pages");
      if (!pagesEl) {
        return;
      }
      let containerRect = container.getBoundingClientRect();
      let scrollTop = container.scrollTop;
      let positions = [];
      let pushPosition = (id, targetY, height_0) => {
        lastKnownCardPositionsRef.current.set(id, targetY);
        positions.push({
          id,
          targetY,
          height: height_0
        });
      };
      for (const comment of visibleComments) {
        let cardId = `comment-${comment.id}`;
        let el = pagesEl.querySelector(commentAnchorSelector(comment.id));
        if (el) {
          let rect = el.getBoundingClientRect();
          pushPosition(cardId, rect.top - containerRect.top + scrollTop, cardRefs.current.get(cardId)?.offsetHeight || DEFAULT_CARD_HEIGHT);
          continue;
        }
        let layoutY = anchorPositions?.get(cardId);
        if (layoutY !== undefined) {
          pushPosition(cardId, layoutY, cardRefs.current.get(cardId)?.offsetHeight || DEFAULT_CARD_HEIGHT);
          continue;
        }
        let lastKnownY = lastKnownCardPositionsRef.current.get(cardId);
        if (lastKnownY !== undefined && activeCommentId === comment.id) {
          positions.push({
            id: cardId,
            targetY: lastKnownY,
            height: cardRefs.current.get(cardId)?.offsetHeight || DEFAULT_CARD_HEIGHT
          });
          continue;
        }
        let newCommentY = lastKnownCardPositionsRef.current.get("new-comment-input");
        if (activeCommentId === comment.id && newCommentY !== undefined) {
          pushPosition(cardId, newCommentY, cardRefs.current.get(cardId)?.offsetHeight || DEFAULT_CARD_HEIGHT);
          continue;
        }
      }
      if (isAddingComment && addCommentYPosition !== null) {
        positions.push({
          id: "new-comment-input",
          targetY: addCommentYPosition,
          height: cardRefs.current.get("new-comment-input")?.offsetHeight || DEFAULT_INPUT_HEIGHT
        });
        lastKnownCardPositionsRef.current.set("new-comment-input", addCommentYPosition);
      }
      positions.sort(_temp3);
      let resolvedPositions = new Map;
      let lastBottom = 0;
      for (const pos of positions) {
        let y = Math.max(pos.targetY, lastBottom + MIN_CARD_GAP);
        resolvedPositions.set(pos.id, y);
        lastBottom = y + pos.height;
      }
      setCardGeometry((previous) => {
        if (arePositionMapsEqual(previous.positions, resolvedPositions)) {
          return previous;
        }
        let nextKnownCards = new Set(previous.knownCards);
        for (const cardId_0 of previous.positions.keys())
          nextKnownCards.add(cardId_0);
        return {
          positions: resolvedPositions,
          knownCards: nextKnownCards
        };
      });
      let visiblePositionIds = new Set(resolvedPositions.keys());
      for (const key of lastKnownCardPositionsRef.current.keys()) {
        if (!visiblePositionIds.has(key) && key !== "new-comment-input")
          lastKnownCardPositionsRef.current.delete(key);
      }
    }, $[32] = activeCommentId, $[33] = addCommentYPosition, $[34] = anchorPositions, $[35] = isAddingComment, $[36] = scrollContainer, $[37] = visibleComments, $[38] = t21;
  else
    t21 = $[38];
  let updateCardPositions = t21;
  let t22, t23;
  if ($[39] !== onCommentClick || $[40] !== scrollContainer)
    t22 = () => {
      let container_0 = scrollContainer;
      if (!container_0) {
        return;
      }
      let pagesEl_0 = container_0.querySelector(".paged-editor__pages");
      if (!pagesEl_0) {
        return;
      }
      let handleDocClick = (e) => {
        let target = e.target;
        if (!(target instanceof Element)) {
          return;
        }
        if (sidebarRef.current?.contains(target)) {
          return;
        }
        if (pagesEl_0.contains(target)) {
          let commentEl = closestHtmlElement(target, "[data-comment-id]");
          if (commentEl?.dataset.commentId) {
            onCommentClick(Number(commentEl.dataset.commentId));
            return;
          }
        }
        onCommentClick(null);
        setMenuOpenFor(null);
      };
      container_0.addEventListener("click", handleDocClick);
      return () => container_0.removeEventListener("click", handleDocClick);
    }, t23 = [
      scrollContainer,
      onCommentClick
    ], $[39] = onCommentClick, $[40] = scrollContainer, $[41] = t22, $[42] = t23;
  else
    t22 = $[41], t23 = $[42];
  useEffect(t22, t23);
  let t24, t25;
  if ($[43] !== scrollContainer || $[44] !== updateCardPositions)
    t24 = () => {
      let container_1 = scrollContainer;
      if (!container_1) {
        return;
      }
      let timerQuick = setTimeout(updateCardPositions, 50);
      let timerFull = setTimeout(() => {
        updateCardPositions();
        setInitialPositionsDone(true);
      }, 400);
      let resizeObserver_0 = new ResizeObserver(() => {
        requestAnimationFrame(updateCardPositions);
      });
      resizeObserver_0.observe(container_1);
      return () => {
        clearTimeout(timerQuick);
        clearTimeout(timerFull);
        resizeObserver_0.disconnect();
      };
    }, t25 = [
      updateCardPositions,
      scrollContainer
    ], $[43] = scrollContainer, $[44] = updateCardPositions, $[45] = t24, $[46] = t25;
  else
    t24 = $[45], t25 = $[46];
  useEffect(t24, t25);
  let t26, t27;
  if ($[47] !== scrollContainer || $[48] !== updateCardPositions)
    t26 = () => {
      let container_2 = scrollContainer;
      if (!container_2) {
        return;
      }
      let rafId = null;
      let scheduleUpdate = () => {
        if (rafId !== null) {
          return;
        }
        rafId = requestAnimationFrame(() => {
          rafId = null;
          updateCardPositions();
        });
      };
      container_2.addEventListener("scroll", scheduleUpdate, {
        passive: true
      });
      return () => {
        if (rafId !== null)
          cancelAnimationFrame(rafId);
        container_2.removeEventListener("scroll", scheduleUpdate);
      };
    }, t27 = [
      scrollContainer,
      updateCardPositions
    ], $[47] = scrollContainer, $[48] = updateCardPositions, $[49] = t26, $[50] = t27;
  else
    t26 = $[49], t27 = $[50];
  useEffect(t26, t27);
  let measureCardsCommit = useEffectEvent(_temp4);
  let t28;
  if ($[51] !== expandedCard || $[52] !== isAddingComment || $[53] !== measureCardsCommit || $[54] !== updateCardPositions)
    t28 = () => measureCardsCommit({
      expandedCard,
      isAddingComment
    }, updateCardPositions), $[51] = expandedCard, $[52] = isAddingComment, $[53] = measureCardsCommit, $[54] = updateCardPositions, $[55] = t28;
  else
    t28 = $[55];
  let t29;
  if ($[56] !== expandedCard || $[57] !== isAddingComment || $[58] !== updateCardPositions)
    t29 = [
      expandedCard,
      isAddingComment,
      updateCardPositions
    ], $[56] = expandedCard, $[57] = isAddingComment, $[58] = updateCardPositions, $[59] = t29;
  else
    t29 = $[59];
  useEffect(t28, t29);
  let t30, t31;
  if ($[60] !== expandedCard || $[61] !== updateCardPositions)
    t30 = () => {
      let targets = [];
      if (expandedCard) {
        let el_0 = cardRefs.current.get(expandedCard);
        if (el_0)
          targets.push(el_0);
      }
      let addEl = cardRefs.current.get("new-comment-input");
      if (addEl)
        targets.push(addEl);
      if (targets.length === 0) {
        return;
      }
      let rafId_0;
      let observer = new ResizeObserver(() => {
        cancelAnimationFrame(rafId_0);
        rafId_0 = requestAnimationFrame(updateCardPositions);
      });
      for (const el_1 of targets)
        observer.observe(el_1);
      return () => {
        cancelAnimationFrame(rafId_0);
        observer.disconnect();
      };
    }, t31 = [
      expandedCard,
      updateCardPositions
    ], $[60] = expandedCard, $[61] = updateCardPositions, $[62] = t30, $[63] = t31;
  else
    t30 = $[62], t31 = $[63];
  useEffect(t30, t31);
  let t32;
  if ($[64] !== newCommentText || $[65] !== onAddComment)
    t32 = () => {
      if (newCommentText.trim()) {
        let submitted = onAddComment?.(newCommentText.trim());
        if (submitted !== false)
          setNewCommentText("");
      }
    }, $[64] = newCommentText, $[65] = onAddComment, $[66] = t32;
  else
    t32 = $[66];
  let handleNewCommentSubmit = t32;
  let t33, t34, t35, t36, t37, t38, t39, t40, t41, t42, t43, t44;
  if ($[67] !== activeCommentId || $[68] !== anchorPositions || $[69] !== cardPositions || $[70] !== columnStart || $[71] !== drawerBox || $[72] !== expandedCard || $[73] !== getReplies || $[74] !== handleNewCommentSubmit || $[75] !== initialPositionsDone || $[76] !== isAddingComment || $[77] !== isDrawer || $[78] !== knownCards || $[79] !== locale || $[80] !== measuredLeft || $[81] !== menuOpenFor || $[82] !== newCommentText || $[83] !== onCancelAddComment || $[84] !== onCommentClick || $[85] !== onCommentDelete || $[86] !== onCommentReply || $[87] !== onCommentResolve || $[88] !== pageWidth || $[89] !== replyText || $[90] !== replyingTo || $[91] !== scrollContainer || $[92] !== surface || $[93] !== t || $[94] !== topOffset || $[95] !== visibleComments) {
    let handleCardClick = (cardId_1, commentId_0) => {
      let nextExpandedCard = expandedCard === cardId_1 ? null : cardId_1;
      setMenuOpenFor(null);
      onCommentClick(nextExpandedCard === null ? null : commentId_0);
      if (isDrawer && nextExpandedCard !== null)
        revealAnchor(cardId_1);
    };
    let revealAnchor = (cardId_2) => {
      let scrollEl_1 = scrollContainer;
      let anchorY = lastKnownCardPositionsRef.current.get(cardId_2) ?? anchorPositions?.get(cardId_2);
      if (!scrollEl_1 || anchorY === undefined) {
        return;
      }
      scrollEditorTo(scrollEl_1, {
        top: Math.max(0, anchorY - scrollEl_1.clientHeight / 3),
        behavior: "instant"
      });
    };
    let hasPositions = !isDrawer && cardPositions.size > 0;
    let avatarStyle = _temp5;
    let submitButtonStyle = _temp6;
    let t45;
    if ($[108] !== hasPositions || $[109] !== initialPositionsDone || $[110] !== knownCards)
      t45 = (cardId_3, isExpanded, yPos) => {
        let isKnown = knownCards.has(cardId_3);
        let isNewCard = !isKnown && yPos !== undefined;
        let noPosition = hasPositions && yPos === undefined;
        let positionStyle = (() => {
          if (!hasPositions) {
            return {
              marginBottom: 6
            };
          }
          if (yPos !== undefined) {
            return {
              position: "absolute",
              top: yPos,
              left: 0,
              right: 0,
              opacity: 1
            };
          }
          return {
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            opacity: 0,
            visibility: "hidden"
          };
        })();
        let transition = "none";
        if (!noPosition && isNewCard)
          transition = "opacity 0.2s ease, box-shadow 0.2s ease";
        else if (!noPosition && initialPositionsDone)
          transition = "opacity 0.2s ease, box-shadow 0.2s ease, top 0.15s ease";
        return {
          ...positionStyle,
          padding: isExpanded ? "8px 10px" : "7px 9px",
          borderRadius: 6,
          backgroundColor: "var(--doc-page)",
          cursor: "pointer",
          boxShadow: isExpanded ? "0 1px 2px rgba(60,64,67,0.22), 0 3px 8px rgba(60,64,67,0.12)" : "0 1px 2px rgba(60,64,67,0.16), 0 2px 5px rgba(60,64,67,0.08)",
          transition
        };
      }, $[108] = hasPositions, $[109] = initialPositionsDone, $[110] = knownCards, $[111] = t45;
    else
      t45 = $[111];
    let cardContainerStyle = t45;
    let t46;
    if ($[112] !== locale || $[113] !== t)
      t46 = (replies, isExpanded_0) => {
        if (replies.length === 0) {
          return null;
        }
        return /* @__PURE__ */ jsxs("div", {
          style: {
            marginTop: 8
          },
          children: [
            (isExpanded_0 ? replies : replies.slice(-1)).map((reply) => /* @__PURE__ */ jsxs("div", {
              style: {
                marginBottom: isExpanded_0 ? 6 : 0,
                paddingTop: 6,
                borderTop: "1px solid var(--doc-border)"
              },
              children: [
                /* @__PURE__ */ jsxs("div", {
                  style: {
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 8
                  },
                  children: [
                    /* @__PURE__ */ jsx("div", {
                      style: avatarStyle(reply.author || "U", 22),
                      children: getInitials(reply.author || "U")
                    }),
                    /* @__PURE__ */ jsxs("div", {
                      style: {
                        flex: 1,
                        minWidth: 0
                      },
                      children: [
                        /* @__PURE__ */ jsx("div", {
                          style: {
                            fontSize: 12,
                            fontWeight: 600,
                            color: "var(--doc-text)"
                          },
                          children: reply.author || "Unknown"
                        }),
                        /* @__PURE__ */ jsx("div", {
                          style: {
                            fontSize: 10,
                            color: "var(--doc-text-muted)"
                          },
                          children: formatDate(reply.date, locale)
                        })
                      ]
                    })
                  ]
                }),
                /* @__PURE__ */ jsx("div", {
                  style: {
                    fontSize: 12,
                    color: "var(--doc-text)",
                    lineHeight: "17px",
                    marginTop: 4,
                    ...!isExpanded_0 ? {
                      overflow: "hidden",
                      display: "-webkit-box",
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: "vertical"
                    } : {}
                  },
                  children: renderCommentText(reply)
                })
              ]
            }, reply.id)),
            !isExpanded_0 && replies.length > 1 && /* @__PURE__ */ jsx("div", {
              style: {
                fontSize: 11,
                color: "var(--doc-text-muted)",
                marginTop: 4
              },
              children: t("comments.moreReplies", {
                count: String(replies.length - 1)
              })
            })
          ]
        });
      }, $[112] = locale, $[113] = t, $[114] = t46;
    else
      t46 = $[114];
    let renderReplies = t46;
    let t47;
    if ($[115] !== replyText || $[116] !== replyingTo || $[117] !== t)
      t47 = (replyKey, submitFn) => /* @__PURE__ */ jsx("div", {
        onClick: _temp7,
        role: "presentation",
        onKeyDown: _temp8,
        style: {
          marginTop: 8
        },
        children: replyingTo === replyKey ? /* @__PURE__ */ jsxs("div", {
          children: [
            /* @__PURE__ */ jsx("input", {
              ref: _temp9,
              type: "text",
              value: replyText,
              onChange: (e_2) => setReplyText(e_2.target.value),
              onMouseDown: _temp10,
              onKeyDown: (e_4) => {
                e_4.stopPropagation();
                if (e_4.key === "Enter") {
                  e_4.preventDefault();
                  if (replyText.trim() && submitFn)
                    submitFn(replyKey, replyText.trim());
                  setReplyText("");
                  setReplyingTo(null);
                }
                if (e_4.key === "Escape") {
                  setReplyingTo(null);
                  setReplyText("");
                }
              },
              placeholder: t("comments.replyPlaceholder"),
              style: {
                width: "100%",
                border: "1px solid var(--doc-primary)",
                borderRadius: 6,
                outline: "none",
                fontSize: 12,
                padding: "7px 10px",
                boxSizing: "border-box",
                color: "var(--doc-text)",
                backgroundColor: "var(--doc-page)"
              }
            }),
            /* @__PURE__ */ jsxs("div", {
              style: {
                display: "flex",
                justifyContent: "flex-end",
                gap: 8,
                marginTop: 8
              },
              children: [
                /* @__PURE__ */ jsx("button", {
                  type: "button",
                  onClick: (e_5) => {
                    e_5.stopPropagation();
                    setReplyingTo(null);
                    setReplyText("");
                  },
                  style: CANCEL_BUTTON_STYLE,
                  children: t("comments.cancel")
                }),
                /* @__PURE__ */ jsx("button", {
                  type: "button",
                  onClick: (e_6) => {
                    e_6.stopPropagation();
                    if (replyText.trim() && submitFn)
                      submitFn(replyKey, replyText.trim());
                    setReplyText("");
                    setReplyingTo(null);
                  },
                  disabled: !replyText.trim(),
                  style: submitButtonStyle(!!replyText.trim()),
                  children: t("comments.reply")
                })
              ]
            })
          ]
        }) : /* @__PURE__ */ jsx("input", {
          readOnly: true,
          onMouseDown: _temp11,
          onClick: (e_8) => {
            e_8.stopPropagation();
            setReplyingTo(replyKey);
          },
          placeholder: t("comments.replyPlaceholder"),
          style: {
            width: "100%",
            border: "1px solid var(--doc-border)",
            borderRadius: 6,
            outline: "none",
            fontSize: 12,
            padding: "7px 10px",
            color: "var(--doc-text-subtle)",
            cursor: "text",
            backgroundColor: "var(--doc-page)",
            boxSizing: "border-box"
          }
        })
      }), $[115] = replyText, $[116] = replyingTo, $[117] = t, $[118] = t47;
    else
      t47 = $[118];
    let renderReplySection = t47;
    let renderCommentCard = (comment_0) => {
      let replies_0 = getReplies(comment_0.id);
      let cardId_4 = `comment-${comment_0.id}`;
      let isExpanded_1 = expandedCard === cardId_4;
      let isActive = activeCommentId === comment_0.id;
      let yPos_0 = cardPositions.get(cardId_4);
      return /* @__PURE__ */ jsxs("div", {
        ref: (el_3) => {
          if (el_3)
            cardRefs.current.set(cardId_4, el_3);
          else
            cardRefs.current.delete(cardId_4);
        },
        "data-comment-id": comment_0.id,
        className: "docx-comment-card",
        onClick: (event) => {
          containedHandler(() => handleCardClick(cardId_4, comment_0.id))(event);
        },
        onKeyDown: (e_9) => {
          if (e_9.key === "Enter" || e_9.key === " ")
            handleCardClick(cardId_4, comment_0.id);
        },
        onMouseDown: containedHandler(_temp12),
        style: {
          ...cardContainerStyle(cardId_4, isExpanded_1, yPos_0),
          opacity: comment_0.done ? 0.6 : 1,
          outline: isActive ? "2px solid var(--doc-primary, var(--primary))" : "none",
          outlineOffset: 2
        },
        children: [
          /* @__PURE__ */ jsxs("div", {
            style: {
              display: "flex",
              alignItems: "flex-start",
              gap: 8
            },
            children: [
              /* @__PURE__ */ jsx("div", {
                style: avatarStyle(comment_0.author || "U"),
                children: getInitials(comment_0.author || "U")
              }),
              /* @__PURE__ */ jsxs("div", {
                style: {
                  flex: 1,
                  minWidth: 0
                },
                children: [
                  /* @__PURE__ */ jsx("div", {
                    style: {
                      fontSize: 12,
                      fontWeight: 600,
                      color: "var(--doc-text)"
                    },
                    children: comment_0.author || "Unknown"
                  }),
                  /* @__PURE__ */ jsx("div", {
                    style: {
                      fontSize: 10,
                      color: "var(--doc-text-muted)"
                    },
                    children: formatDate(comment_0.date, locale)
                  })
                ]
              }),
              isExpanded_1 && /* @__PURE__ */ jsxs("div", {
                style: {
                  display: "flex",
                  gap: 2,
                  marginTop: 1,
                  position: "relative"
                },
                children: [
                  /* @__PURE__ */ jsx("button", {
                    type: "button",
                    onClick: (e_11) => {
                      e_11.stopPropagation();
                      onCommentResolve?.(comment_0.id);
                    },
                    title: "Resolve",
                    style: ICON_BUTTON_STYLE,
                    children: /* @__PURE__ */ jsx(CheckIcon, {
                      size: 16
                    })
                  }),
                  /* @__PURE__ */ jsx("button", {
                    type: "button",
                    onClick: (e_12) => {
                      e_12.stopPropagation();
                      setMenuOpenFor(menuOpenFor === cardId_4 ? null : cardId_4);
                    },
                    title: "More options",
                    style: ICON_BUTTON_STYLE,
                    children: /* @__PURE__ */ jsx(MoreVerticalIcon, {
                      size: 16
                    })
                  }),
                  menuOpenFor === cardId_4 && /* @__PURE__ */ jsx("div", {
                    onClick: _temp13,
                    onKeyDown: _temp14,
                    onMouseDown: _temp15,
                    role: "menu",
                    tabIndex: -1,
                    style: {
                      position: "absolute",
                      top: 28,
                      right: 0,
                      background: "var(--doc-page)",
                      borderRadius: 6,
                      boxShadow: "0 2px 6px var(--doc-shadow-md, rgba(60,64,67,0.3)), 0 1px 2px var(--doc-shadow-sm, rgba(60,64,67,0.15))",
                      zIndex: 100,
                      minWidth: 120,
                      padding: "4px 0"
                    },
                    children: /* @__PURE__ */ jsx("button", {
                      type: "button",
                      onClick: () => {
                        setMenuOpenFor(null);
                        onCommentDelete?.(comment_0.id);
                      },
                      style: {
                        display: "block",
                        width: "100%",
                        padding: "7px 12px",
                        border: "none",
                        background: "none",
                        textAlign: "left",
                        fontSize: 12,
                        color: "var(--doc-text)",
                        cursor: "pointer",
                        fontFamily: "inherit"
                      },
                      onMouseOver: _temp16,
                      onFocus: _temp17,
                      onMouseOut: _temp18,
                      onBlur: _temp19,
                      children: t("delete")
                    })
                  })
                ]
              })
            ]
          }),
          /* @__PURE__ */ jsx("div", {
            style: {
              fontSize: 12,
              color: "var(--doc-text)",
              lineHeight: "17px",
              marginTop: 5
            },
            children: renderCommentText(comment_0)
          }),
          renderReplies(replies_0, isExpanded_1),
          isExpanded_1 && !comment_0.done && renderReplySection(comment_0.id, onCommentReply)
        ]
      }, comment_0.id);
    };
    t37 = sidebarRef;
    t38 = "docx-comments-sidebar";
    if ($[119] !== t)
      t39 = t("comments.visibility"), $[119] = t, $[120] = t39;
    else
      t39 = $[120];
    t40 = surface;
    t41 = "folio-comments";
    t42 = isDrawer ? -1 : undefined;
    const t48 = isDrawer ? drawerBox.top : topOffset;
    const t49 = (isDrawer ? measuredLeft : columnStart) ?? `calc(50% - 120px + ${pageWidth / 2 + PANEL_METRICS.commentsGap}px)`;
    const t50 = isDrawer ? drawerBox.width : SIDEBAR_WIDTH;
    const t51 = isDrawer ? 46 : 40;
    const t52 = isDrawer || initialPositionsDone || cardPositions.size > 0 ? 1 : 0;
    const t53 = isDrawer || initialPositionsDone || cardPositions.size > 0 ? "auto" : "none";
    const t54 = isDrawer ? DRAWER_SURFACE_STYLE : COLUMN_SURFACE_STYLE;
    if ($[121] !== t48 || $[122] !== t49 || $[123] !== t50 || $[124] !== t51 || $[125] !== t52 || $[126] !== t53 || $[127] !== t54)
      t43 = {
        position: "absolute",
        top: t48,
        left: t49,
        bottom: 0,
        width: t50,
        fontFamily: "inherit",
        zIndex: t51,
        overflowY: "visible",
        overflowX: "visible",
        opacity: t52,
        pointerEvents: t53,
        transition: "opacity 0.15s ease",
        ...t54
      }, $[121] = t48, $[122] = t49, $[123] = t50, $[124] = t51, $[125] = t52, $[126] = t53, $[127] = t54, $[128] = t43;
    else
      t43 = $[128];
    if ($[129] === __MEMO_CACHE_SENTINEL)
      t44 = containedHandler(_temp20), $[129] = t44;
    else
      t44 = $[129];
    t33 = isDrawer ? "" : undefined;
    if ($[130] !== drawerBox || $[131] !== isDrawer)
      t34 = isDrawer ? {
        position: "sticky",
        top: 0,
        maxHeight: drawerBox.height || undefined,
        overflowY: "auto",
        paddingBlock: PANEL_METRICS.commentsGap,
        boxSizing: "border-box"
      } : {
        position: "relative"
      }, $[130] = drawerBox, $[131] = isDrawer, $[132] = t34;
    else
      t34 = $[132];
    if ($[133] !== cardPositions || $[134] !== handleNewCommentSubmit || $[135] !== hasPositions || $[136] !== isAddingComment || $[137] !== newCommentText || $[138] !== onCancelAddComment || $[139] !== t)
      t35 = isAddingComment && /* @__PURE__ */ jsxs("div", {
        ref: (el_4) => {
          if (el_4)
            cardRefs.current.set("new-comment-input", el_4);
          else
            cardRefs.current.delete("new-comment-input");
        },
        style: {
          ...(() => {
            let yPos_1 = cardPositions.get("new-comment-input");
            if (!hasPositions) {
              return {
                marginBottom: 8
              };
            }
            if (yPos_1 !== undefined) {
              return {
                position: "absolute",
                top: yPos_1,
                left: 0,
                right: 0
              };
            }
            return {
              position: "relative",
              marginBottom: 8
            };
          })(),
          padding: 10,
          borderRadius: 6,
          border: "1px solid var(--border, var(--doc-border))",
          backgroundColor: "var(--popover, var(--doc-page))",
          color: "var(--popover-foreground, var(--doc-text))",
          boxShadow: "0 12px 36px var(--doc-shadow-md, rgba(0,0,0,0.28))",
          zIndex: 50
        },
        children: [
          /* @__PURE__ */ jsx("textarea", {
            ref: _temp21,
            value: newCommentText,
            onChange: (e_21) => setNewCommentText(e_21.target.value),
            onMouseDown: _temp22,
            onKeyDown: (e_23) => {
              e_23.stopPropagation();
              if (e_23.key === "Enter" && !e_23.shiftKey) {
                e_23.preventDefault();
                handleNewCommentSubmit();
              }
              if (e_23.key === "Escape") {
                onCancelAddComment?.();
                setNewCommentText("");
              }
            },
            placeholder: t("comments.addPlaceholder"),
            style: {
              width: "100%",
              border: "1px solid var(--input, var(--doc-border-input))",
              borderRadius: 6,
              outline: "none",
              resize: "none",
              fontSize: 13,
              lineHeight: "18px",
              padding: "8px 9px",
              fontFamily: "inherit",
              minHeight: 64,
              boxSizing: "border-box",
              color: "var(--foreground, var(--doc-text))",
              background: "var(--background, var(--doc-page))"
            }
          }),
          /* @__PURE__ */ jsxs("div", {
            style: {
              display: "flex",
              justifyContent: "flex-end",
              gap: 8,
              marginTop: 8
            },
            children: [
              /* @__PURE__ */ jsx("button", {
                type: "button",
                onClick: (e_24) => {
                  e_24.stopPropagation();
                  onCancelAddComment?.();
                  setNewCommentText("");
                },
                style: CANCEL_BUTTON_STYLE,
                children: t("comments.cancel")
              }),
              /* @__PURE__ */ jsx("button", {
                type: "button",
                onClick: (e_25) => {
                  e_25.stopPropagation();
                  handleNewCommentSubmit();
                },
                disabled: !newCommentText.trim(),
                style: submitButtonStyle(!!newCommentText.trim()),
                children: t("comment")
              })
            ]
          })
        ]
      }), $[133] = cardPositions, $[134] = handleNewCommentSubmit, $[135] = hasPositions, $[136] = isAddingComment, $[137] = newCommentText, $[138] = onCancelAddComment, $[139] = t, $[140] = t35;
    else
      t35 = $[140];
    t36 = visibleComments.map((comment_1) => renderCommentCard(comment_1));
    $[67] = activeCommentId, $[68] = anchorPositions, $[69] = cardPositions, $[70] = columnStart, $[71] = drawerBox, $[72] = expandedCard, $[73] = getReplies, $[74] = handleNewCommentSubmit, $[75] = initialPositionsDone, $[76] = isAddingComment, $[77] = isDrawer, $[78] = knownCards, $[79] = locale, $[80] = measuredLeft, $[81] = menuOpenFor, $[82] = newCommentText, $[83] = onCancelAddComment, $[84] = onCommentClick, $[85] = onCommentDelete, $[86] = onCommentReply, $[87] = onCommentResolve, $[88] = pageWidth, $[89] = replyText, $[90] = replyingTo, $[91] = scrollContainer, $[92] = surface, $[93] = t, $[94] = topOffset, $[95] = visibleComments, $[96] = t33, $[97] = t34, $[98] = t35, $[99] = t36, $[100] = t37, $[101] = t38, $[102] = t39, $[103] = t40, $[104] = t41, $[105] = t42, $[106] = t43, $[107] = t44;
  } else
    t33 = $[96], t34 = $[97], t35 = $[98], t36 = $[99], t37 = $[100], t38 = $[101], t39 = $[102], t40 = $[103], t41 = $[104], t42 = $[105], t43 = $[106], t44 = $[107];
  let t45;
  if ($[141] !== isAddingComment || $[142] !== t || $[143] !== visibleComments.length)
    t45 = visibleComments.length === 0 && !isAddingComment && /* @__PURE__ */ jsx("div", {
      style: {
        padding: "24px 16px",
        textAlign: "center",
        color: "var(--doc-text-subtle)",
        fontSize: 13
      },
      children: t("comments.noComments")
    }), $[141] = isAddingComment, $[142] = t, $[143] = visibleComments.length, $[144] = t45;
  else
    t45 = $[144];
  let t46;
  if ($[145] !== t33 || $[146] !== t34 || $[147] !== t35 || $[148] !== t36 || $[149] !== t45)
    t46 = /* @__PURE__ */ jsxs("div", {
      "data-folio-scroll": t33,
      style: t34,
      children: [
        t35,
        t36,
        t45
      ]
    }), $[145] = t33, $[146] = t34, $[147] = t35, $[148] = t36, $[149] = t45, $[150] = t46;
  else
    t46 = $[150];
  let t47;
  if ($[151] !== t37 || $[152] !== t38 || $[153] !== t39 || $[154] !== t40 || $[155] !== t41 || $[156] !== t42 || $[157] !== t43 || $[158] !== t44 || $[159] !== t46)
    t47 = /* @__PURE__ */ jsx("aside", {
      ref: t37,
      className: t38,
      "aria-label": t39,
      "data-folio-comments-surface": t40,
      "data-testid": t41,
      tabIndex: t42,
      style: t43,
      onMouseDown: t44,
      children: t46
    }), $[151] = t37, $[152] = t38, $[153] = t39, $[154] = t40, $[155] = t41, $[156] = t42, $[157] = t43, $[158] = t44, $[159] = t46, $[160] = t47;
  else
    t47 = $[160];
  return t47;
};
export {
  CommentsSidebar
};
