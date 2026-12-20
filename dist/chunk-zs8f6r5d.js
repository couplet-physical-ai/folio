import {
  __MEMO_CACHE_SENTINEL,
  ChevronDownIcon,
  ChevronUpIcon,
  SearchIcon,
  XIcon,
  useFolioUI
} from "./chunk-39rhr2fe.js";

// src/components/dialogs/FindReplaceDialog.tsx
import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState
} from "react";
import { useTranslations } from "use-intl";
import { replaceEligibility } from "@stll/folio-core/utils/findReplace";
import { createFindQueryKey } from "@stll/folio-core/utils/findSearchKey";

// src/components/dialogs/findReplaceDialogLayout.ts
const FIND_REPLACE_DIALOG_TOP = "var(--folio-find-replace-top, 7rem)";
const FIND_REPLACE_DIALOG_LEFT = "var(--folio-find-replace-left, 5.5rem)";
const FIND_REPLACE_DIALOG_RIGHT = "var(--folio-find-replace-right, 0px)";
function getFindReplaceOverlayStyle(style) {
  return {
    top: FIND_REPLACE_DIALOG_TOP,
    left: FIND_REPLACE_DIALOG_LEFT,
    right: FIND_REPLACE_DIALOG_RIGHT,
    ...style
  };
}

// src/components/dialogs/findReplaceInteraction.ts
import { getAdjacentFindIndex } from "@stll/folio-core/managers/FindReplaceManager";
function getFindEnterAction({
  searchText,
  result,
  shiftKey
}) {
  if (!searchText.trim() || !result || result.totalCount === 0) {
    return "search";
  }
  return shiftKey ? "previous" : "next";
}

// src/components/dialogs/FindReplaceDialog.tsx
import { jsx, jsxs } from "react/jsx-runtime";
import { c as _c } from "react/compiler-runtime";
function _temp(e_1) {
  if (e_1.target === e_1.currentTarget) {}
}
function FindReplaceDialog2(props) {
  let $ = _c(8);
  let [matchCase, setMatchCase] = useState(false);
  let [matchWholeWord, setMatchWholeWord] = useState(false);
  let { isOpen, onClearHighlights } = props;
  let t0, t1;
  if ($[0] !== isOpen || $[1] !== onClearHighlights)
    t0 = () => {
      if (!isOpen)
        onClearHighlights?.();
    }, t1 = [
      isOpen,
      onClearHighlights
    ], $[0] = isOpen, $[1] = onClearHighlights, $[2] = t0, $[3] = t1;
  else
    t0 = $[2], t1 = $[3];
  useEffect(t0, t1);
  if (!isOpen) {
    return null;
  }
  let t2;
  if ($[4] !== matchCase || $[5] !== matchWholeWord || $[6] !== props)
    t2 = /* @__PURE__ */ jsx(FindReplaceDialogForm, {
      ...props,
      matchCase,
      matchWholeWord,
      onMatchCaseChange: setMatchCase,
      onMatchWholeWordChange: setMatchWholeWord
    }, props.initialSearchText), $[4] = matchCase, $[5] = matchWholeWord, $[6] = props, $[7] = t2;
  else
    t2 = $[7];
  return t2;
}
const getQueryResult = (state, queryKey) => {
  switch (state.status) {
    case "cleared":
      return null;
    case "ready":
      return state.queryKey === queryKey ? state.result : null;
    default: {
      const exhaustive = state;
      return exhaustive;
    }
  }
};
function FindReplaceDialogForm(t0) {
  let $ = _c(215);
  let { isOpen, onClose, onFind, onQueryChange, onFindNext, onFindPrevious, onReplace, onReplaceAll, replaceMode: t1, readOnly: t2, onHighlightMatches, onClearHighlights, initialSearchText: t3, currentSearch, className, style, matchCase, matchWholeWord, onMatchCaseChange, onMatchWholeWordChange } = t0;
  let replaceMode = t1 === undefined ? false : t1;
  let readOnly = t2 === undefined ? false : t2;
  let initialSearchText = t3 === undefined ? "" : t3;
  let id = React.useId();
  let t = useTranslations("folio");
  let { Button, Input, Checkbox } = useFolioUI();
  let [searchText, setSearchText] = useState(initialSearchText);
  let [replaceText, setReplaceText] = useState("");
  let [replacementSummary, setReplacementSummary] = useState(null);
  let currentResult = currentSearch === null ? null : currentSearch?.result;
  let currentQueryKey = currentSearch?.queryKey;
  let queryKey = createFindQueryKey(searchText, {
    matchCase,
    matchWholeWord
  });
  let t4;
  if ($[0] === __MEMO_CACHE_SENTINEL)
    t4 = {
      status: "cleared"
    }, $[0] = t4;
  else
    t4 = $[0];
  let [findResult, setFindResult] = useState(t4);
  let [previousCurrentResult, setPreviousCurrentResult] = useState(currentResult);
  if (currentResult !== previousCurrentResult) {
    setPreviousCurrentResult(currentResult);
    if (findResult.status === "ready" && findResult.queryKey === queryKey && currentQueryKey === queryKey && currentResult !== undefined)
      setFindResult(currentResult ? {
        status: "ready",
        queryKey,
        result: currentResult
      } : {
        status: "cleared"
      });
  }
  let result = currentResult !== undefined && currentQueryKey !== queryKey ? null : getQueryResult(findResult, queryKey);
  let t5, t6;
  if ($[1] !== matchCase || $[2] !== matchWholeWord || $[3] !== onQueryChange || $[4] !== searchText)
    t5 = () => {
      onQueryChange?.(searchText, {
        matchCase,
        matchWholeWord
      });
    }, t6 = [
      onQueryChange,
      searchText,
      matchCase,
      matchWholeWord
    ], $[1] = matchCase, $[2] = matchWholeWord, $[3] = onQueryChange, $[4] = searchText, $[5] = t5, $[6] = t6;
  else
    t5 = $[5], t6 = $[6];
  useLayoutEffect(t5, t6);
  let searchInputRef = useRef(null);
  let t7, t8;
  if ($[7] === __MEMO_CACHE_SENTINEL)
    t7 = () => {
      let timeout = setTimeout(() => {
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }, 100);
      return () => clearTimeout(timeout);
    }, t8 = [], $[7] = t7, $[8] = t8;
  else
    t7 = $[7], t8 = $[8];
  useEffect(t7, t8);
  let t9;
  if ($[9] !== matchCase || $[10] !== matchWholeWord || $[11] !== onClearHighlights || $[12] !== onFind || $[13] !== onHighlightMatches || $[14] !== searchText || $[15] !== setFindResult)
    t9 = (t10, t11) => {
      let text = t10 === undefined ? searchText : t10;
      let options = t11 === undefined ? {
        matchCase,
        matchWholeWord
      } : t11;
      if (!text.trim()) {
        setFindResult({
          status: "cleared"
        });
        onClearHighlights?.();
        return;
      }
      let searchResult = onFind(text, options);
      setFindResult(searchResult ? {
        status: "ready",
        queryKey: createFindQueryKey(text, options),
        result: searchResult
      } : {
        status: "cleared"
      });
      if (searchResult?.matches && onHighlightMatches)
        onHighlightMatches(searchResult.matches);
      else
        onClearHighlights?.();
    }, $[9] = matchCase, $[10] = matchWholeWord, $[11] = onClearHighlights, $[12] = onFind, $[13] = onHighlightMatches, $[14] = searchText, $[15] = setFindResult, $[16] = t9;
  else
    t9 = $[16];
  let performSearch = t9;
  let performSearchRef = useRef(performSearch);
  let clearHighlightsRef = useRef(onClearHighlights);
  let t10, t11;
  if ($[17] !== onClearHighlights || $[18] !== performSearch)
    t10 = () => {
      performSearchRef.current = performSearch;
      clearHighlightsRef.current = onClearHighlights;
    }, t11 = [
      performSearch,
      onClearHighlights
    ], $[17] = onClearHighlights, $[18] = performSearch, $[19] = t10, $[20] = t11;
  else
    t10 = $[19], t11 = $[20];
  useLayoutEffect(t10, t11);
  let t12, t13;
  if ($[21] !== matchCase || $[22] !== matchWholeWord || $[23] !== searchText)
    t12 = () => {
      if (!searchText.trim()) {
        clearHighlightsRef.current?.();
        return;
      }
      let timeout_0 = setTimeout(() => performSearchRef.current(searchText, {
        matchCase,
        matchWholeWord
      }), 120);
      return () => clearTimeout(timeout_0);
    }, t13 = [
      searchText,
      matchCase,
      matchWholeWord
    ], $[21] = matchCase, $[22] = matchWholeWord, $[23] = searchText, $[24] = t12, $[25] = t13;
  else
    t12 = $[24], t13 = $[25];
  useEffect(t12, t13);
  let t14;
  if ($[26] !== matchWholeWord || $[27] !== onMatchCaseChange || $[28] !== onQueryChange || $[29] !== searchText || $[30] !== setFindResult)
    t14 = (value) => {
      setReplacementSummary(null);
      setFindResult({
        status: "cleared"
      });
      onQueryChange?.(searchText, {
        matchCase: value,
        matchWholeWord
      });
      onMatchCaseChange(value);
    }, $[26] = matchWholeWord, $[27] = onMatchCaseChange, $[28] = onQueryChange, $[29] = searchText, $[30] = setFindResult, $[31] = t14;
  else
    t14 = $[31];
  let handleMatchCaseChange = t14;
  let t15;
  if ($[32] !== matchCase || $[33] !== onMatchWholeWordChange || $[34] !== onQueryChange || $[35] !== searchText || $[36] !== setFindResult)
    t15 = (value_0) => {
      setReplacementSummary(null);
      setFindResult({
        status: "cleared"
      });
      onQueryChange?.(searchText, {
        matchCase,
        matchWholeWord: value_0
      });
      onMatchWholeWordChange(value_0);
    }, $[32] = matchCase, $[33] = onMatchWholeWordChange, $[34] = onQueryChange, $[35] = searchText, $[36] = setFindResult, $[37] = t15;
  else
    t15 = $[37];
  let handleMatchWholeWordChange = t15;
  let t16;
  if ($[38] !== matchCase || $[39] !== matchWholeWord || $[40] !== onClearHighlights || $[41] !== onFind || $[42] !== onQueryChange || $[43] !== setFindResult)
    t16 = (e) => {
      let text_0 = e.target.value;
      setReplacementSummary(null);
      setSearchText(text_0);
      setFindResult({
        status: "cleared"
      });
      onQueryChange?.(text_0, {
        matchCase,
        matchWholeWord
      });
      if (!text_0.trim()) {
        onFind(text_0, {
          matchCase,
          matchWholeWord
        });
        onClearHighlights?.();
      }
    }, $[38] = matchCase, $[39] = matchWholeWord, $[40] = onClearHighlights, $[41] = onFind, $[42] = onQueryChange, $[43] = setFindResult, $[44] = t16;
  else
    t16 = $[44];
  let handleSearchChange = t16;
  let t17;
  if ($[45] !== onFindNext || $[46] !== performSearch || $[47] !== queryKey || $[48] !== result || $[49] !== searchText || $[50] !== setFindResult)
    t17 = () => {
      if (!searchText.trim()) {
        performSearch();
        return;
      }
      if (!result || result.totalCount === 0) {
        performSearch();
        return;
      }
      let match = onFindNext();
      if (match) {
        let newIndex = (result.currentIndex + 1) % result.totalCount;
        setFindResult({
          status: "ready",
          queryKey,
          result: {
            ...result,
            currentIndex: newIndex
          }
        });
      }
    }, $[45] = onFindNext, $[46] = performSearch, $[47] = queryKey, $[48] = result, $[49] = searchText, $[50] = setFindResult, $[51] = t17;
  else
    t17 = $[51];
  let handleFindNext = t17;
  let t18;
  if ($[52] !== onFindPrevious || $[53] !== performSearch || $[54] !== queryKey || $[55] !== result || $[56] !== searchText || $[57] !== setFindResult)
    t18 = () => {
      if (!searchText.trim()) {
        performSearch();
        return;
      }
      if (!result || result.totalCount === 0) {
        performSearch();
        return;
      }
      let match_0 = onFindPrevious();
      if (match_0) {
        let newIndex_0 = result.currentIndex === 0 ? result.totalCount - 1 : result.currentIndex - 1;
        setFindResult({
          status: "ready",
          queryKey,
          result: {
            ...result,
            currentIndex: newIndex_0
          }
        });
      }
    }, $[52] = onFindPrevious, $[53] = performSearch, $[54] = queryKey, $[55] = result, $[56] = searchText, $[57] = setFindResult, $[58] = t18;
  else
    t18 = $[58];
  let handleFindPrevious = t18;
  let t19;
  if ($[59] !== handleFindNext || $[60] !== handleFindPrevious || $[61] !== onClose || $[62] !== performSearch || $[63] !== result || $[64] !== searchText)
    t19 = (e_0) => {
      if (e_0.key === "Enter") {
        e_0.preventDefault();
        let action = getFindEnterAction({
          searchText,
          result,
          shiftKey: e_0.shiftKey
        });
        if (action === "search") {
          performSearch();
          return;
        }
        if (action === "previous") {
          handleFindPrevious();
          return;
        }
        handleFindNext();
      } else if (e_0.key === "Escape")
        onClose();
    }, $[59] = handleFindNext, $[60] = handleFindPrevious, $[61] = onClose, $[62] = performSearch, $[63] = result, $[64] = searchText, $[65] = t19;
  else
    t19 = $[65];
  let handleSearchKeyDown = t19;
  let t20;
  if ($[66] !== performSearch || $[67] !== result || $[68] !== searchText)
    t20 = () => {
      if (searchText.trim() && !result)
        performSearch();
    }, $[66] = performSearch, $[67] = result, $[68] = searchText, $[69] = t20;
  else
    t20 = $[69];
  let handleSearchBlur = t20;
  let handleOverlayClick = _temp;
  let t21;
  if ($[70] === __MEMO_CACHE_SENTINEL)
    t21 = (event) => {
      setReplaceText(event.target.value);
      setReplacementSummary(null);
    }, $[70] = t21;
  else
    t21 = $[70];
  let handleReplacementChange = t21;
  let t22;
  if ($[71] !== onReplace || $[72] !== performSearch || $[73] !== replaceText)
    t22 = () => {
      setReplacementSummary(null);
      if (onReplace(replaceText))
        performSearch();
    }, $[71] = onReplace, $[72] = performSearch, $[73] = replaceText, $[74] = t22;
  else
    t22 = $[74];
  let handleReplaceCurrent = t22;
  let t23;
  if ($[75] !== matchCase || $[76] !== matchWholeWord || $[77] !== onReplaceAll || $[78] !== performSearch || $[79] !== replaceText || $[80] !== searchText)
    t23 = () => {
      let summary = onReplaceAll(searchText, replaceText, {
        matchCase,
        matchWholeWord
      });
      performSearch();
      setReplacementSummary(summary);
    }, $[75] = matchCase, $[76] = matchWholeWord, $[77] = onReplaceAll, $[78] = performSearch, $[79] = replaceText, $[80] = searchText, $[81] = t23;
  else
    t23 = $[81];
  let handleReplaceAll = t23;
  let t24;
  if ($[82] !== onClose)
    t24 = (e_2) => {
      if (e_2.key === "Escape")
        onClose();
    }, $[82] = onClose, $[83] = t24;
  else
    t24 = $[83];
  let handleDialogKeyDown = t24;
  if (!isOpen) {
    return null;
  }
  let hasMatches = result && result.totalCount > 0;
  let t25;
  if ($[84] !== result || $[85] !== searchText)
    t25 = result && result.totalCount === 0 && searchText.trim(), $[84] = result, $[85] = searchText, $[86] = t25;
  else
    t25 = $[86];
  let noMatches = t25;
  let t26;
  if ($[87] !== readOnly || $[88] !== result) {
    let currentMatch = result?.matches.at(result.currentIndex);
    t26 = !readOnly && currentMatch !== undefined && replaceEligibility(currentMatch).status === "allowed";
    $[87] = readOnly, $[88] = result, $[89] = t26;
  } else
    t26 = $[89];
  let canReplaceCurrent = t26;
  let t27;
  if ($[90] !== style)
    t27 = getFindReplaceOverlayStyle(style), $[90] = style, $[91] = t27;
  else
    t27 = $[91];
  let overlayStyle = t27;
  let titleId = `${id}-find-replace-dialog-title`;
  let findTextId = `${id}-find-text`;
  const t28 = `docx-find-replace-dialog-overlay pointer-events-none fixed end-0 bottom-0 z-[10002] flex items-start justify-end bg-transparent ${className || ""}`;
  let t29;
  if ($[92] === __MEMO_CACHE_SENTINEL)
    t29 = /* @__PURE__ */ jsx(SearchIcon, {
      className: "text-muted-foreground size-4 shrink-0"
    }), $[92] = t29;
  else
    t29 = $[92];
  let t30;
  if ($[93] !== t)
    t30 = t("findReplace.find"), $[93] = t, $[94] = t30;
  else
    t30 = $[94];
  let t31;
  if ($[95] !== t30)
    t31 = /* @__PURE__ */ jsx("span", {
      className: "truncate",
      children: t30
    }), $[95] = t30, $[96] = t31;
  else
    t31 = $[96];
  let t32;
  if ($[97] !== t31 || $[98] !== titleId)
    t32 = /* @__PURE__ */ jsxs("h2", {
      className: "flex min-w-0 items-center gap-2 text-sm font-medium",
      id: titleId,
      children: [
        t29,
        t31
      ]
    }), $[97] = t31, $[98] = titleId, $[99] = t32;
  else
    t32 = $[99];
  let t33;
  if ($[100] !== t)
    t33 = t("findReplace.close"), $[100] = t, $[101] = t33;
  else
    t33 = $[101];
  let t34;
  if ($[102] !== t)
    t34 = t("findReplace.close"), $[102] = t, $[103] = t34;
  else
    t34 = $[103];
  let t35;
  if ($[104] === __MEMO_CACHE_SENTINEL)
    t35 = /* @__PURE__ */ jsx(XIcon, {}), $[104] = t35;
  else
    t35 = $[104];
  let t36;
  if ($[105] !== Button || $[106] !== onClose || $[107] !== t33 || $[108] !== t34)
    t36 = /* @__PURE__ */ jsx(Button, {
      onClick: onClose,
      "aria-label": t33,
      size: "icon-xs",
      title: t34,
      variant: "ghost",
      children: t35
    }), $[105] = Button, $[106] = onClose, $[107] = t33, $[108] = t34, $[109] = t36;
  else
    t36 = $[109];
  let t37;
  if ($[110] !== t32 || $[111] !== t36)
    t37 = /* @__PURE__ */ jsxs("div", {
      className: "bg-muted/30 flex items-center justify-between gap-3 border-b px-3 py-2",
      children: [
        t32,
        t36
      ]
    }), $[110] = t32, $[111] = t36, $[112] = t37;
  else
    t37 = $[112];
  let t38;
  if ($[113] !== t)
    t38 = t("findReplace.find"), $[113] = t, $[114] = t38;
  else
    t38 = $[114];
  let t39;
  if ($[115] !== findTextId || $[116] !== t38)
    t39 = /* @__PURE__ */ jsx("label", {
      className: "text-muted-foreground text-xs font-medium",
      htmlFor: findTextId,
      children: t38
    }), $[115] = findTextId, $[116] = t38, $[117] = t39;
  else
    t39 = $[117];
  let t40;
  if ($[118] !== t)
    t40 = t("findReplace.findPlaceholder"), $[118] = t, $[119] = t40;
  else
    t40 = $[119];
  let t41;
  if ($[120] !== t)
    t41 = t("findReplace.findText"), $[120] = t, $[121] = t41;
  else
    t41 = $[121];
  let t42;
  if ($[122] !== Input || $[123] !== findTextId || $[124] !== handleSearchBlur || $[125] !== handleSearchChange || $[126] !== handleSearchKeyDown || $[127] !== searchText || $[128] !== t40 || $[129] !== t41)
    t42 = /* @__PURE__ */ jsx(Input, {
      ref: searchInputRef,
      id: findTextId,
      nativeInput: true,
      type: "text",
      className: "h-8",
      size: "sm",
      value: searchText,
      onChange: handleSearchChange,
      onKeyDown: handleSearchKeyDown,
      onBlur: handleSearchBlur,
      placeholder: t40,
      "aria-label": t41
    }), $[122] = Input, $[123] = findTextId, $[124] = handleSearchBlur, $[125] = handleSearchChange, $[126] = handleSearchKeyDown, $[127] = searchText, $[128] = t40, $[129] = t41, $[130] = t42;
  else
    t42 = $[130];
  const t43 = !hasMatches;
  let t44;
  if ($[131] !== t)
    t44 = t("findReplace.previous"), $[131] = t, $[132] = t44;
  else
    t44 = $[132];
  let t45;
  if ($[133] !== t)
    t45 = t("findReplace.previousShortcut"), $[133] = t, $[134] = t45;
  else
    t45 = $[134];
  let t46;
  if ($[135] === __MEMO_CACHE_SENTINEL)
    t46 = /* @__PURE__ */ jsx(ChevronUpIcon, {}), $[135] = t46;
  else
    t46 = $[135];
  let t47;
  if ($[136] !== Button || $[137] !== handleFindPrevious || $[138] !== t43 || $[139] !== t44 || $[140] !== t45)
    t47 = /* @__PURE__ */ jsx(Button, {
      onClick: handleFindPrevious,
      disabled: t43,
      "aria-label": t44,
      title: t45,
      size: "icon-xs",
      variant: "ghost",
      children: t46
    }), $[136] = Button, $[137] = handleFindPrevious, $[138] = t43, $[139] = t44, $[140] = t45, $[141] = t47;
  else
    t47 = $[141];
  const t48 = !hasMatches;
  let t49;
  if ($[142] !== t)
    t49 = t("findReplace.next"), $[142] = t, $[143] = t49;
  else
    t49 = $[143];
  let t50;
  if ($[144] !== t)
    t50 = t("findReplace.nextShortcut"), $[144] = t, $[145] = t50;
  else
    t50 = $[145];
  let t51;
  if ($[146] === __MEMO_CACHE_SENTINEL)
    t51 = /* @__PURE__ */ jsx(ChevronDownIcon, {}), $[146] = t51;
  else
    t51 = $[146];
  let t52;
  if ($[147] !== Button || $[148] !== handleFindNext || $[149] !== t48 || $[150] !== t49 || $[151] !== t50)
    t52 = /* @__PURE__ */ jsx(Button, {
      onClick: handleFindNext,
      disabled: t48,
      "aria-label": t49,
      title: t50,
      size: "icon-xs",
      variant: "ghost",
      children: t51
    }), $[147] = Button, $[148] = handleFindNext, $[149] = t48, $[150] = t49, $[151] = t50, $[152] = t52;
  else
    t52 = $[152];
  let t53;
  if ($[153] !== t47 || $[154] !== t52)
    t53 = /* @__PURE__ */ jsxs("div", {
      className: "flex items-center gap-0.5",
      children: [
        t47,
        t52
      ]
    }), $[153] = t47, $[154] = t52, $[155] = t53;
  else
    t53 = $[155];
  let t54;
  if ($[156] !== t39 || $[157] !== t42 || $[158] !== t53)
    t54 = /* @__PURE__ */ jsxs("div", {
      className: "grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center gap-2",
      children: [
        t39,
        t42,
        t53
      ]
    }), $[156] = t39, $[157] = t42, $[158] = t53, $[159] = t54;
  else
    t54 = $[159];
  let t55;
  if ($[160] !== hasMatches || $[161] !== result || $[162] !== t)
    t55 = hasMatches && /* @__PURE__ */ jsx("div", {
      className: "text-muted-foreground ms-20 text-xs tabular-nums",
      children: t("findReplace.matchCounter", {
        current: String(result.currentIndex + 1),
        total: String(result.totalCount)
      })
    }), $[160] = hasMatches, $[161] = result, $[162] = t, $[163] = t55;
  else
    t55 = $[163];
  let t56;
  if ($[164] !== noMatches || $[165] !== t)
    t56 = noMatches && /* @__PURE__ */ jsx("div", {
      className: "text-destructive ms-20 text-xs",
      children: t("findReplace.noResults")
    }), $[164] = noMatches, $[165] = t, $[166] = t56;
  else
    t56 = $[166];
  let t57;
  if ($[167] !== Button || $[168] !== Input || $[169] !== canReplaceCurrent || $[170] !== handleReplaceAll || $[171] !== handleReplaceCurrent || $[172] !== hasMatches || $[173] !== readOnly || $[174] !== replaceMode || $[175] !== replaceText || $[176] !== replacementSummary || $[177] !== t)
    t57 = replaceMode && /* @__PURE__ */ jsxs("div", {
      className: "ms-20 flex flex-col gap-2",
      children: [
        /* @__PURE__ */ jsx(Input, {
          value: replaceText,
          onChange: handleReplacementChange,
          "aria-label": t("findReplace.replaceText"),
          placeholder: t("findReplace.replacePlaceholder"),
          disabled: readOnly
        }),
        /* @__PURE__ */ jsxs("div", {
          className: "flex gap-2",
          children: [
            /* @__PURE__ */ jsx(Button, {
              disabled: !canReplaceCurrent,
              onClick: handleReplaceCurrent,
              children: t("findReplace.replaceCurrent")
            }),
            /* @__PURE__ */ jsx(Button, {
              disabled: readOnly || !hasMatches,
              onClick: handleReplaceAll,
              children: t("findReplace.replaceAll")
            })
          ]
        }),
        replacementSummary && /* @__PURE__ */ jsx("div", {
          role: "status",
          "aria-live": "polite",
          className: "text-muted-foreground text-xs",
          children: t("findReplace.replaceAllSummary", {
            replacedCount: String(replacementSummary.replacedCount),
            skippedCount: String(replacementSummary.skippedCount)
          })
        })
      ]
    }), $[167] = Button, $[168] = Input, $[169] = canReplaceCurrent, $[170] = handleReplaceAll, $[171] = handleReplaceCurrent, $[172] = hasMatches, $[173] = readOnly, $[174] = replaceMode, $[175] = replaceText, $[176] = replacementSummary, $[177] = t, $[178] = t57;
  else
    t57 = $[178];
  let t58;
  if ($[179] !== Checkbox || $[180] !== handleMatchCaseChange || $[181] !== matchCase)
    t58 = /* @__PURE__ */ jsx(Checkbox, {
      checked: matchCase,
      onCheckedChange: handleMatchCaseChange
    }), $[179] = Checkbox, $[180] = handleMatchCaseChange, $[181] = matchCase, $[182] = t58;
  else
    t58 = $[182];
  let t59;
  if ($[183] !== t)
    t59 = t("findReplace.matchCase"), $[183] = t, $[184] = t59;
  else
    t59 = $[184];
  let t60;
  if ($[185] !== t58 || $[186] !== t59)
    t60 = /* @__PURE__ */ jsxs("label", {
      className: "text-muted-foreground flex items-center gap-2 text-xs",
      children: [
        t58,
        t59
      ]
    }), $[185] = t58, $[186] = t59, $[187] = t60;
  else
    t60 = $[187];
  let t61;
  if ($[188] !== Checkbox || $[189] !== handleMatchWholeWordChange || $[190] !== matchWholeWord)
    t61 = /* @__PURE__ */ jsx(Checkbox, {
      checked: matchWholeWord,
      onCheckedChange: handleMatchWholeWordChange
    }), $[188] = Checkbox, $[189] = handleMatchWholeWordChange, $[190] = matchWholeWord, $[191] = t61;
  else
    t61 = $[191];
  let t62;
  if ($[192] !== t)
    t62 = t("findReplace.wholeWords"), $[192] = t, $[193] = t62;
  else
    t62 = $[193];
  let t63;
  if ($[194] !== t61 || $[195] !== t62)
    t63 = /* @__PURE__ */ jsxs("label", {
      className: "text-muted-foreground flex items-center gap-2 text-xs",
      children: [
        t61,
        t62
      ]
    }), $[194] = t61, $[195] = t62, $[196] = t63;
  else
    t63 = $[196];
  let t64;
  if ($[197] !== t60 || $[198] !== t63)
    t64 = /* @__PURE__ */ jsxs("div", {
      className: "ms-20 flex flex-wrap items-center gap-x-4 gap-y-2",
      children: [
        t60,
        t63
      ]
    }), $[197] = t60, $[198] = t63, $[199] = t64;
  else
    t64 = $[199];
  let t65;
  if ($[200] !== t54 || $[201] !== t55 || $[202] !== t56 || $[203] !== t57 || $[204] !== t64)
    t65 = /* @__PURE__ */ jsxs("div", {
      className: "space-y-2 p-3",
      children: [
        t54,
        t55,
        t56,
        t57,
        t64
      ]
    }), $[200] = t54, $[201] = t55, $[202] = t56, $[203] = t57, $[204] = t64, $[205] = t65;
  else
    t65 = $[205];
  let t66;
  if ($[206] !== t37 || $[207] !== t65 || $[208] !== titleId)
    t66 = /* @__PURE__ */ jsxs("div", {
      className: "docx-find-replace-dialog bg-popover text-popover-foreground pointer-events-auto me-4 mt-3 w-[min(440px,calc(100vw-var(--folio-find-replace-left,5.5rem)-2rem))] rounded-lg border shadow-xl",
      "data-testid": "find-replace-dialog",
      role: "dialog",
      "aria-modal": "false",
      "aria-labelledby": titleId,
      children: [
        t37,
        t65
      ]
    }), $[206] = t37, $[207] = t65, $[208] = titleId, $[209] = t66;
  else
    t66 = $[209];
  let t67;
  if ($[210] !== handleDialogKeyDown || $[211] !== overlayStyle || $[212] !== t28 || $[213] !== t66)
    t67 = /* @__PURE__ */ jsx("div", {
      role: "presentation",
      className: t28,
      style: overlayStyle,
      "data-slot": "folio-find-replace-overlay",
      onClick: handleOverlayClick,
      onKeyDown: handleDialogKeyDown,
      children: t66
    }), $[210] = handleDialogKeyDown, $[211] = overlayStyle, $[212] = t28, $[213] = t66, $[214] = t67;
  else
    t67 = $[214];
  return t67;
}

export { FindReplaceDialog2 };
