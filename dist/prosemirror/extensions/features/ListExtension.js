// src/prosemirror/extensions/features/ListExtension.ts
import { panic } from "better-result";
import {
  Plugin
} from "prosemirror-state";
import {
  paragraphNumberingLevel,
  paragraphNumberingReferenceId
} from "../../../docx/numberingReference.js";
import { expectParagraphAttrs } from "../../attrs/index.js";
import { withCanonicalCommand } from "../../canonicalCommands.js";
import { InputRule, inputRules, undoInputRule } from "../../inputRules.js";
import {
  LIST_MARKER_PATTERN,
  listRequestsForMarker
} from "../../listAutoformatMarkers.js";
import { CLEARED_LIST_RENDERING_ATTRS } from "../../listMarker.js";
import {
  applyParagraphUpdates,
  continueNumbering,
  listItemAttrs,
  resolveListTarget,
  restartNumbering,
  setNumberingValue
} from "../../listNumbering.js";
import { resolveListState } from "../../listState.js";
import {
  effectiveParagraphNumberingReference,
  paragraphNumberingAttr,
  paragraphNumberingSourcesFromBoundary,
  removedNumberingAttr
} from "../../numberingAttr.js";
import { styleResolvedParagraphFormatting } from "../../paragraphFormattingProvenance.js";
import {
  tabIndent,
  tabKeyAction
} from "../../paragraphIndentStep.js";
import { getDocumentNumbering } from "../../plugins/documentNumbering.js";
import { getDocumentStyleResolver } from "../../plugins/documentStyleState.js";
import {
  listLevelAttrPatch,
  listLevelIndentRemovalPatch
} from "../../styles/resolvedStyleAttrs.js";
import {
  makeRevisionInfo,
  SUGGESTED_TEXT_INPUT_META,
  SUGGESTION_META,
  suggestRangeDeletion
} from "../../suggestionCommands.js";
import { createExtension } from "../create.js";
import { goToNextCell, goToPrevCell } from "../nodes/TableExtension.js";
import { Priority } from "../types.js";
function chainCommands(...commands) {
  return (state, dispatch, view) => {
    for (const cmd of commands) {
      if (cmd(state, dispatch, view)) {
        return true;
      }
    }
    return false;
  };
}
var isListParagraphStyle = (styleId, styleResolver) => {
  if (!styleId) {
    return false;
  }
  if (styleId.toLowerCase() === "listparagraph") {
    return true;
  }
  return styleResolver?.getStyle(styleId)?.name?.toLowerCase() === "list paragraph";
};
var STYLE_GOVERNED_NON_INDENT_KEYS = [
  "alignment",
  "spaceBefore",
  "spaceAfter",
  "lineSpacing",
  "lineSpacingRule",
  "snapToGrid",
  "contextualSpacing",
  "keepNext",
  "keepLines",
  "widowControl",
  "pageBreakBefore",
  "outlineLevel",
  "borders",
  "shading",
  "tabs"
];
function clearListAttrs(attrs, numbering, styleResolver) {
  const removingListStyle = isListParagraphStyle(attrs.styleId, styleResolver);
  const baseFormatting = removingListStyle ? styleResolver?.resolveParagraphStyle(undefined).paragraphFormatting : undefined;
  let attrsForIndentRemoval = attrs;
  const styleReprojection = {};
  let nextNumPrFromStyle = attrs.numPrFromStyle;
  if (removingListStyle) {
    const {
      _styleResolvedFormatting: _omitted,
      styleId: _omittedStyleId,
      ...rest
    } = attrs;
    const resolvedBase = styleResolvedParagraphFormatting(baseFormatting);
    attrsForIndentRemoval = {
      ...rest,
      ...resolvedBase === undefined ? {} : { _styleResolvedFormatting: resolvedBase }
    };
    styleReprojection["styleId"] = null;
    nextNumPrFromStyle = baseFormatting?.numPr === undefined ? undefined : paragraphNumberingAttr(baseFormatting.numPr);
    styleReprojection["numPrFromStyle"] = nextNumPrFromStyle ?? null;
    const previousResolved = attrs._resolvedFormatting;
    const original = attrs._originalFormatting;
    for (const key of STYLE_GOVERNED_NON_INDENT_KEYS) {
      const hasDirectOverride = original?.[key] !== undefined;
      if (hasDirectOverride)
        continue;
      const inheritedFromRemovedStyle = previousResolved?.[key] !== undefined && attrs[key] === previousResolved[key];
      const unsetOnRemovedStyle = previousResolved?.[key] === undefined && attrs[key] == null && baseFormatting?.[key] !== undefined;
      if (inheritedFromRemovedStyle || unsetOnRemovedStyle) {
        styleReprojection[key] = baseFormatting?.[key] ?? null;
        if (key === "alignment") {
          styleReprojection["alignmentFromStyle"] = baseFormatting?.alignment;
        }
      }
    }
    if (original?.contextualSpacing === undefined && !("contextualSpacing" in styleReprojection)) {
      styleReprojection["contextualSpacing"] = baseFormatting?.contextualSpacing ?? null;
    }
  }
  return {
    ...attrs,
    ...listLevelIndentRemovalPatch(attrsForIndentRemoval, numbering),
    ...styleReprojection,
    numPr: removedNumberingAttr(nextNumPrFromStyle),
    ...CLEARED_LIST_RENDERING_ATTRS
  };
}
var hasActiveListNumbering = (attrs) => effectiveParagraphNumberingReference(paragraphNumberingSourcesFromBoundary({
  numPr: attrs.numPr,
  numPrFromStyle: attrs.numPrFromStyle
})) !== undefined;
var paragraphsBetween = (doc, from, to) => {
  const paragraphs = [];
  doc.nodesBetween(from, to, (node, pos) => {
    if (node.type.name !== "paragraph") {
      return true;
    }
    paragraphs.push({ pos, node });
    return false;
  });
  return paragraphs;
};
var numberParagraphs = ({
  state,
  tr,
  from,
  to,
  requests
}) => {
  const target = resolveListTarget({
    numbering: getDocumentNumbering(state),
    $from: tr.doc.resolve(from),
    $to: tr.doc.resolve(to),
    requests
  });
  if (!target) {
    return false;
  }
  applyParagraphUpdates({
    tr,
    state,
    updates: paragraphsBetween(tr.doc, from, to).map(({ pos, node }) => ({
      pos,
      node,
      next: listItemAttrs(expectParagraphAttrs(node), {
        numId: target.numId,
        ilvl: paragraphNumberingLevel(effectiveParagraphNumberingReference(paragraphNumberingSourcesFromBoundary({
          numPr: expectParagraphAttrs(node).numPr,
          numPrFromStyle: expectParagraphAttrs(node).numPrFromStyle
        }))) ?? target.ilvl
      }, target.numbering)
    }))
  });
  return true;
};
function toggleList(intent) {
  return (state, dispatch) => {
    const { $from, $to } = state.selection;
    const paragraph = $from.parent;
    if (paragraph.type.name !== "paragraph") {
      return false;
    }
    if (!dispatch) {
      return true;
    }
    const numbering = getDocumentNumbering(state);
    const isItemOfKind = (node) => resolveListState(numbering, effectiveParagraphNumberingReference(paragraphNumberingSourcesFromBoundary({
      numPr: expectParagraphAttrs(node).numPr,
      numPrFromStyle: expectParagraphAttrs(node).numPrFromStyle
    }))).type === intent;
    const tr = state.tr;
    if (isItemOfKind(paragraph)) {
      applyParagraphUpdates({
        tr,
        state,
        updates: paragraphsBetween(state.doc, $from.pos, $to.pos).filter(({ node }) => isItemOfKind(node)).map(({ pos, node }) => ({
          pos,
          node,
          next: clearListAttrs(expectParagraphAttrs(node), getDocumentNumbering(state), getDocumentStyleResolver(state))
        }))
      });
    } else {
      numberParagraphs({
        state,
        tr,
        from: $from.pos,
        to: $to.pos,
        requests: [{ kind: intent }]
      });
    }
    dispatch(tr.scrollIntoView());
    return true;
  };
}
var toggleBulletList = withCanonicalCommand((state, dispatch) => toggleList("bullet")(state, dispatch), () => [{ type: "toggleList", kind: "bullet" }]);
var toggleNumberedList = withCanonicalCommand((state, dispatch) => toggleList("numbered")(state, dispatch), () => [{ type: "toggleList", kind: "decimal" }]);
var attrsForListLevel = (state, attrs, level) => {
  const numbering = effectiveParagraphNumberingReference(paragraphNumberingSourcesFromBoundary({
    numPr: attrs.numPr,
    numPrFromStyle: attrs.numPrFromStyle
  }));
  if (numbering === undefined)
    panic("Cannot change the level of a list without a numbering id");
  return {
    ...attrs,
    ...listLevelAttrPatch(attrs, level, getDocumentNumbering(state))
  };
};
var increaseListLevel = (state, dispatch) => {
  const { $from } = state.selection;
  const paragraph = $from.parent;
  if (paragraph.type.name !== "paragraph") {
    return false;
  }
  const attrs = expectParagraphAttrs(paragraph);
  if (!hasActiveListNumbering(attrs)) {
    return false;
  }
  const currentLevel = effectiveParagraphNumberingReference(paragraphNumberingSourcesFromBoundary({
    numPr: attrs.numPr,
    numPrFromStyle: attrs.numPrFromStyle
  }))?.ilvl ?? 0;
  if (currentLevel >= 8) {
    return false;
  }
  if (!dispatch) {
    return true;
  }
  const paragraphPos = $from.before($from.depth);
  dispatch(state.tr.setNodeMarkup(paragraphPos, undefined, {
    ...attrsForListLevel(state, attrs, currentLevel + 1)
  }).scrollIntoView());
  return true;
};
var decreaseListLevel = (state, dispatch) => {
  const { $from } = state.selection;
  const paragraph = $from.parent;
  if (paragraph.type.name !== "paragraph") {
    return false;
  }
  const attrs = expectParagraphAttrs(paragraph);
  if (!hasActiveListNumbering(attrs)) {
    return false;
  }
  const currentLevel = effectiveParagraphNumberingReference(paragraphNumberingSourcesFromBoundary({
    numPr: attrs.numPr,
    numPrFromStyle: attrs.numPrFromStyle
  }))?.ilvl ?? 0;
  if (!dispatch) {
    return true;
  }
  const paragraphPos = $from.before($from.depth);
  if (currentLevel <= 0) {
    dispatch(state.tr.setNodeMarkup(paragraphPos, undefined, {
      ...clearListAttrs(attrs, getDocumentNumbering(state), getDocumentStyleResolver(state)),
      indentLeft: null,
      indentFirstLine: null,
      hangingIndent: null
    }).scrollIntoView());
  } else {
    dispatch(state.tr.setNodeMarkup(paragraphPos, undefined, {
      ...attrsForListLevel(state, attrs, currentLevel - 1)
    }).scrollIntoView());
  }
  return true;
};
var removeList = (state, dispatch) => {
  const { $from, $to } = state.selection;
  if (!dispatch) {
    return true;
  }
  let tr = state.tr;
  const seen = new Set;
  state.doc.nodesBetween($from.pos, $to.pos, (node, pos) => {
    if (node.type.name === "paragraph" && hasActiveListNumbering(expectParagraphAttrs(node)) && !seen.has(pos)) {
      seen.add(pos);
      tr = tr.setNodeMarkup(pos, undefined, clearListAttrs(expectParagraphAttrs(node), getDocumentNumbering(state), getDocumentStyleResolver(state)));
    }
  });
  dispatch(tr.scrollIntoView());
  return true;
};
function isInList(state) {
  const { $from } = state.selection;
  const paragraph = $from.parent;
  if (paragraph.type.name !== "paragraph") {
    return false;
  }
  return hasActiveListNumbering(expectParagraphAttrs(paragraph));
}
function getListInfo(state) {
  const { $from } = state.selection;
  const paragraph = $from.parent;
  if (paragraph.type.name !== "paragraph") {
    return null;
  }
  const attrs = expectParagraphAttrs(paragraph);
  const numbering = effectiveParagraphNumberingReference(paragraphNumberingSourcesFromBoundary({
    numPr: attrs.numPr,
    numPrFromStyle: attrs.numPrFromStyle
  }));
  if (numbering === undefined)
    return null;
  return { numId: numbering.numId, ilvl: numbering.ilvl ?? 0 };
}
function exitListOnEmptyEnter() {
  return (state, dispatch) => {
    const { $from, empty } = state.selection;
    if (!empty) {
      return false;
    }
    const paragraph = $from.parent;
    if (paragraph.type.name !== "paragraph") {
      return false;
    }
    const attrs = expectParagraphAttrs(paragraph);
    if (!hasActiveListNumbering(attrs)) {
      return false;
    }
    if (paragraph.textContent.length > 0) {
      return false;
    }
    if (dispatch) {
      const tr = state.tr;
      applyParagraphUpdates({
        tr,
        state,
        updates: [
          {
            pos: $from.before(),
            node: paragraph,
            next: clearListAttrs(attrs, getDocumentNumbering(state), getDocumentStyleResolver(state))
          }
        ]
      });
      dispatch(tr);
    }
    return true;
  };
}
function splitListItem() {
  return (state, dispatch) => {
    const { $from, empty } = state.selection;
    if (!empty) {
      return false;
    }
    const paragraph = $from.parent;
    if (paragraph.type.name !== "paragraph") {
      return false;
    }
    const attrs = expectParagraphAttrs(paragraph);
    if (!hasActiveListNumbering(attrs)) {
      return false;
    }
    if (dispatch) {
      const { tr } = state;
      const pos = $from.pos;
      const paragraphPos = $from.before();
      const revision = makeRevisionInfo(state);
      tr.split(pos, 1, [
        {
          type: state.schema.nodes["paragraph"],
          attrs: { ...paragraph.attrs }
        }
      ]);
      if (revision && paragraph.attrs["pPrMark"] == null) {
        tr.setNodeAttribute(paragraphPos, "pPrMark", {
          kind: "ins",
          info: revision
        });
        tr.setMeta(SUGGESTION_META, true);
      }
      dispatch(tr.scrollIntoView());
    }
    return true;
  };
}
function backspaceExitList() {
  return (state, dispatch) => {
    const { $from, empty } = state.selection;
    if (!empty) {
      return false;
    }
    if ($from.parentOffset !== 0) {
      return false;
    }
    const paragraph = $from.parent;
    if (paragraph.type.name !== "paragraph") {
      return false;
    }
    const attrs = expectParagraphAttrs(paragraph);
    if (!hasActiveListNumbering(attrs)) {
      return false;
    }
    if (dispatch) {
      const tr = state.tr;
      applyParagraphUpdates({
        tr,
        state,
        updates: [
          {
            pos: $from.before(),
            node: paragraph,
            next: clearListAttrs(attrs, getDocumentNumbering(state), getDocumentStyleResolver(state))
          }
        ]
      });
      dispatch(tr);
    }
    return true;
  };
}
var listParagraphsAt = (state, covered, visit) => {
  for (const pos of covered) {
    const node = state.doc.nodeAt(pos);
    if (node?.type.name !== "paragraph")
      continue;
    const attrs = expectParagraphAttrs(node);
    if (hasActiveListNumbering(attrs))
      visit(pos, attrs);
  }
};
function increaseListIndent(covered) {
  return (state, dispatch) => {
    const positions = [];
    listParagraphsAt(state, covered, (pos, attrs) => {
      const currentLevel = effectiveParagraphNumberingReference(paragraphNumberingSourcesFromBoundary({
        numPr: attrs.numPr,
        numPrFromStyle: attrs.numPrFromStyle
      }))?.ilvl ?? 0;
      if (currentLevel < 8)
        positions.push({ pos, attrs });
    });
    if (positions.length === 0) {
      return false;
    }
    if (dispatch) {
      let tr = state.tr;
      for (const { pos, attrs } of positions) {
        tr = tr.setNodeMarkup(pos, undefined, attrsForListLevel(state, attrs, (effectiveParagraphNumberingReference(paragraphNumberingSourcesFromBoundary({
          numPr: attrs.numPr,
          numPrFromStyle: attrs.numPrFromStyle
        }))?.ilvl ?? 0) + 1));
      }
      dispatch(tr);
    }
    return true;
  };
}
function decreaseListIndent(covered) {
  return (state, dispatch) => {
    const positions = [];
    listParagraphsAt(state, covered, (pos, attrs) => {
      positions.push({ pos, attrs });
    });
    if (positions.length === 0) {
      return false;
    }
    if (dispatch) {
      let tr = state.tr;
      for (const { pos, attrs } of positions) {
        const currentLevel = effectiveParagraphNumberingReference(paragraphNumberingSourcesFromBoundary({
          numPr: attrs.numPr,
          numPrFromStyle: attrs.numPrFromStyle
        }))?.ilvl ?? 0;
        if (currentLevel <= 0) {
          tr = tr.setNodeMarkup(pos, undefined, {
            ...clearListAttrs(attrs, getDocumentNumbering(state), getDocumentStyleResolver(state)),
            indentLeft: null,
            indentFirstLine: null,
            hangingIndent: null
          });
        } else {
          tr = tr.setNodeMarkup(pos, undefined, {
            ...attrsForListLevel(state, attrs, currentLevel - 1)
          });
        }
      }
      dispatch(tr);
    }
    return true;
  };
}
function insertTab() {
  return (state, dispatch) => {
    const { schema } = state;
    const tabType = schema.nodes["tab"];
    if (!tabType) {
      return false;
    }
    if (dispatch) {
      const tr = state.tr.replaceSelectionWith(tabType.create());
      dispatch(tr.scrollIntoView());
    }
    return true;
  };
}
function tabKey(direction) {
  const list = direction === "increase" ? increaseListIndent : decreaseListIndent;
  const indent = tabIndent(direction);
  const typeTab = insertTab();
  return (state, dispatch, view) => {
    const action = tabKeyAction(state, direction);
    switch (action.kind) {
      case "list":
        list(action.positions)(state, dispatch, view);
        return true;
      case "indent":
        return indent(state, dispatch, view);
      case "plain":
        return direction === "increase" && typeTab(state, dispatch, view);
      default: {
        const unreachable = action;
        return unreachable;
      }
    }
  };
}
var acceptsListMarker = (paragraph) => paragraph.type.name === "paragraph" && paragraphNumberingReferenceId(effectiveParagraphNumberingReference(paragraphNumberingSourcesFromBoundary({
  numPr: expectParagraphAttrs(paragraph).numPr,
  numPrFromStyle: expectParagraphAttrs(paragraph).numPrFromStyle
}))) === undefined;
var listAutoformatRule = () => new InputRule(LIST_MARKER_PATTERN, (state, match, start, end) => {
  const { $from } = state.selection;
  if (!acceptsListMarker($from.parent)) {
    return null;
  }
  if (start !== $from.start()) {
    return null;
  }
  if (makeRevisionInfo(state)) {
    return null;
  }
  const requests = listRequestsForMarker(match[0]);
  if (!requests) {
    return null;
  }
  const tr = state.tr.delete(start, end);
  return numberParagraphs({ state, tr, from: start, to: start, requests }) ? tr : null;
});
var liveText = (paragraph, end) => {
  let text = "";
  paragraph.forEach((node, offset) => {
    if (offset < end && !node.marks.some(({ type }) => type.name === "deletion")) {
      text += node.isText ? (node.text ?? "").slice(0, end - offset) : "￼";
    }
  });
  return text;
};
var textBeforeCaretLeft = ($head) => {
  let text = liveText($head.parent, $head.parentOffset);
  const container = $head.node($head.depth - 1);
  for (let index = $head.index($head.depth - 1) - 1;index >= 0; index--) {
    const before = container.child(index);
    const mark = before.attrs["pPrMark"];
    if (mark?.kind !== "del")
      break;
    text = liveText(before, before.content.size) + text;
  }
  return text;
};
var suggestedListAutoformat = (autoformat) => new Plugin({
  appendTransaction(transactions, _oldState, state) {
    if (!transactions.some((tr) => tr.getMeta(SUGGESTED_TEXT_INPUT_META) === " ")) {
      return null;
    }
    const { $head, empty } = state.selection;
    if (!empty || !makeRevisionInfo(state) || !acceptsListMarker($head.parent)) {
      return null;
    }
    const requests = listRequestsForMarker(textBeforeCaretLeft($head));
    if (!requests) {
      return null;
    }
    const start = $head.start();
    const tr = state.tr;
    if (!suggestRangeDeletion({ state, tr, from: start, to: $head.pos })) {
      return null;
    }
    const from = tr.mapping.map(start);
    if (!numberParagraphs({ state, tr, from, to: from, requests })) {
      return null;
    }
    const caret = tr.mapping.map($head.pos);
    tr.setMeta(autoformat, {
      transform: tr,
      from: caret,
      to: caret,
      text: ""
    });
    return tr;
  }
});
var listAutoformatPlugins = () => {
  const autoformat = inputRules({ rules: [listAutoformatRule()] });
  return [autoformat, suggestedListAutoformat(autoformat)];
};
var ListExtension = createExtension({
  name: "list",
  priority: Priority.High,
  onSchemaReady() {
    return {
      plugins: listAutoformatPlugins(),
      commands: {
        toggleBulletList: () => toggleBulletList,
        toggleNumberedList: () => toggleNumberedList,
        increaseListLevel: () => withCanonicalCommand(increaseListLevel, () => [
          { type: "changeListLevel", direction: "increase" }
        ]),
        decreaseListLevel: () => withCanonicalCommand(decreaseListLevel, () => [
          { type: "changeListLevel", direction: "decrease" }
        ]),
        removeList: () => withCanonicalCommand(removeList, () => [{ type: "removeList" }]),
        restartNumbering: () => restartNumbering,
        continueNumbering: () => continueNumbering,
        setNumberingValue: (value) => setNumberingValue(value)
      },
      keyboardShortcuts: {
        Tab: chainCommands(goToNextCell(), tabKey("increase")),
        "Shift-Tab": chainCommands(goToPrevCell(), tabKey("decrease")),
        "Shift-Enter": () => false,
        Enter: chainCommands(exitListOnEmptyEnter(), splitListItem()),
        Backspace: chainCommands(undoInputRule, backspaceExitList())
      }
    };
  }
});
export {
  ListExtension,
  getListInfo,
  isInList,
  toggleBulletList,
  toggleNumberedList
};
