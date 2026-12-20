// src/prosemirror/plugins/documentStyles.ts
import { isHistoryTransaction } from "prosemirror-history";
import { Mark } from "prosemirror-model";
import { Plugin } from "prosemirror-state";
import { Mapping, ReplaceStep } from "prosemirror-transform";
import { JOINED_RUNS_RESTYLED_META } from "../extensions/features/JoinedRunStyleExtension.js";
import { rebaseParagraphRuns } from "../rebaseParagraphRuns.js";
import { createStyleResolver, StyleResolver } from "../styles/styleResolver.js";
import { getDocumentNumbering } from "./documentNumbering.js";
import {
  documentStylesKey as documentStylesKey2,
  getDocumentStyleResolver,
  getDocumentStyleDefinitions,
  getDocumentBuiltInStyles
} from "./documentStyleState.js";
import { documentStylesKey } from "./documentStyleState.js";
import { resolveEditedParagraphStyles } from "./paragraphStyleResolution.js";
var rebaseEditedParagraphJoins = (transactions, tr, resolver) => {
  const maps = transactions.flatMap((transaction) => transaction.mapping.maps);
  let offset = 0;
  for (const transaction of transactions) {
    if (isHistoryTransaction(transaction) || transaction.getMeta(JOINED_RUNS_RESTYLED_META) === true || !transaction.steps.every((step) => step instanceof ReplaceStep)) {
      offset += transaction.steps.length;
      continue;
    }
    for (const [index, step] of transaction.steps.entries()) {
      const before = transaction.docs[index];
      if (!before)
        continue;
      const map = step.getMap();
      const following = new Mapping(maps.slice(offset + index + 1));
      const mapping = new Mapping([map, ...following.maps]);
      map.forEach((oldFrom, oldTo) => {
        before.nodesBetween(oldFrom, oldTo, (paragraph, position) => {
          if (paragraph.type.name !== "paragraph")
            return true;
          if (!map.mapResult(position, 1).deleted)
            return false;
          const from = mapping.map(position + 1, 1);
          const to = mapping.map(position + paragraph.nodeSize - 1, -1);
          if (from >= to)
            return false;
          const at = tr.doc.resolve(from);
          if (at.parent.type.name !== "paragraph")
            return false;
          const targetPosition = at.start() - 1;
          if (targetPosition === mapping.map(position, 1))
            return false;
          const surviving = tr.doc.nodeAt(from);
          const original = before.nodeAt(mapping.invert().map(from, 1));
          if (!surviving || !original || !Mark.sameSet(surviving.marks, original.marks))
            return false;
          rebaseParagraphRuns({
            tr,
            position: targetPosition,
            previous: paragraph,
            styleResolver: resolver,
            range: { from, to }
          });
          return false;
        });
      });
    }
    offset += transaction.steps.length;
  }
};
var bareStyleResolver;
var bareResolver = () => {
  bareStyleResolver ??= createStyleResolver(undefined);
  return bareStyleResolver;
};
var documentStyleContextSpec = (styles) => {
  let resolver;
  if (styles instanceof StyleResolver)
    resolver = styles;
  else if (styles)
    resolver = createStyleResolver(styles);
  else
    resolver = null;
  return {
    key: documentStylesKey.createKey(),
    state: {
      init: () => resolver,
      apply: (_tr, value) => value
    }
  };
};
var createDocumentStyleContextPlugin = (styles) => new Plugin(documentStyleContextSpec(styles));
function createDocumentStylesPlugin(styles) {
  return new Plugin({
    ...documentStyleContextSpec(styles),
    appendTransaction: (transactions, _oldState, newState) => {
      const styleResolver = documentStylesKey.getState(newState) ?? bareResolver();
      const tr = resolveEditedParagraphStyles(transactions, newState, styleResolver, () => getDocumentNumbering(newState)) ?? newState.tr;
      rebaseEditedParagraphJoins(transactions, tr, styleResolver);
      return tr.docChanged ? tr : null;
    }
  });
}
var withDocumentStyles = (state, styles) => {
  const previous = documentStylesKey.get(state);
  const retained = state.plugins.filter((plugin) => plugin !== previous);
  return state.reconfigure({ plugins: retained }).reconfigure({
    plugins: [...retained, createDocumentStylesPlugin(styles)]
  });
};
export {
  createDocumentStyleContextPlugin,
  createDocumentStylesPlugin,
  documentStylesKey2 as documentStylesKey,
  getDocumentBuiltInStyles,
  getDocumentStyleDefinitions,
  getDocumentStyleResolver,
  withDocumentStyles
};
