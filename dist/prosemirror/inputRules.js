// src/prosemirror/inputRules.ts
import { Plugin } from "prosemirror-state";
var MAX_MATCH_LENGTH = 500;
var LEAF_TEXT = "￼";

class InputRule {
  match;
  handler;
  undoable;
  inCode;
  constructor(match, handler, options = {}) {
    this.match = match;
    this.handler = handler;
    this.undoable = options.undoable ?? true;
    this.inCode = options.inCode ?? false;
  }
}
var isInputRulesPlugin = (plugin) => plugin.spec.isInputRules === true;
var applyRules = (view, from, to, text, rules, plugin) => {
  if (view.composing) {
    return false;
  }
  const { state } = view;
  const $from = state.doc.resolve(from);
  const inCodeBlock = $from.parent.type.spec.code === true;
  const before = $from.parent.textBetween(Math.max(0, $from.parentOffset - MAX_MATCH_LENGTH), $from.parentOffset, null, LEAF_TEXT) + text;
  for (const rule of rules) {
    if (inCodeBlock ? rule.inCode === false : rule.inCode === "only") {
      continue;
    }
    const match = rule.match.exec(before);
    if (!match || match[0].length < text.length) {
      continue;
    }
    const tr = rule.handler(state, match, from - (match[0].length - text.length), to);
    if (!tr) {
      continue;
    }
    if (rule.undoable) {
      const conversion = { transform: tr, from, to, text };
      tr.setMeta(plugin, conversion);
    }
    view.dispatch(tr);
    return true;
  }
  return false;
};
var inputRules = ({
  rules
}) => {
  const plugin = new Plugin({
    state: {
      init: () => null,
      apply(tr, previous) {
        const stored = tr.getMeta(plugin);
        if (stored) {
          return stored;
        }
        return tr.selectionSet || tr.docChanged ? null : previous;
      }
    },
    props: {
      handleTextInput: (view, from, to, text) => applyRules(view, from, to, text, rules, plugin),
      handleDOMEvents: {
        compositionend: (view) => {
          setTimeout(() => {
            const { $cursor } = view.state.selection;
            if ($cursor) {
              applyRules(view, $cursor.pos, $cursor.pos, "", rules, plugin);
            }
          });
          return false;
        }
      }
    },
    isInputRules: true
  });
  return plugin;
};
var undoInputRule = (state, dispatch) => {
  for (const plugin of state.plugins) {
    if (!isInputRulesPlugin(plugin)) {
      continue;
    }
    const conversion = plugin.getState(state);
    if (!conversion) {
      continue;
    }
    if (dispatch) {
      const tr = state.tr;
      const { transform } = conversion;
      for (let index = transform.steps.length - 1;index >= 0; index--) {
        const step = transform.steps[index];
        const doc = transform.docs[index];
        if (step && doc) {
          tr.step(step.invert(doc));
        }
      }
      if (conversion.text) {
        const marks = tr.doc.resolve(conversion.from).marks();
        tr.replaceWith(conversion.from, conversion.to, state.schema.text(conversion.text, marks));
      } else {
        tr.delete(conversion.from, conversion.to);
      }
      dispatch(tr);
    }
    return true;
  }
  return false;
};
export {
  InputRule,
  inputRules,
  undoInputRule
};
