// src/prosemirror/plugins/templateSlashMenu.ts
import { Plugin } from "prosemirror-state";
import { hasEditorCommandOwner } from "../executeEditorCommand.js";
import { createPluginKeyOwner } from "../pluginKeyOwner.js";
import { getTemplateDirectives } from "./templateDirectives.js";
var IDLE = {
  active: false,
  from: null,
  to: null,
  query: ""
};
var QUERY_CHAR = /[\p{L}\p{N}_.-]/u;
var templateSlashMenuKey = createPluginKeyOwner("templateSlashMenu");
var atTriggerBoundary = (state, pos) => {
  const $pos = state.doc.resolve(pos);
  const offset = $pos.parentOffset;
  if (offset === 0) {
    return true;
  }
  const before = $pos.parent.textBetween(offset - 1, offset, `
`, `
`);
  return before === "" || /\s/u.test(before);
};
var insideDirective = (state, pos) => getTemplateDirectives(state).some((range) => pos > range.from && pos < range.to);
var slashStillAt = (state, from) => {
  if (from < 0 || from > state.doc.content.size) {
    return false;
  }
  const $from = state.doc.resolve(from);
  if ($from.parentOffset >= $from.parent.content.size) {
    return false;
  }
  return $from.parent.textBetween($from.parentOffset, $from.parentOffset + 1, `
`, `
`) === "/";
};
var readRangeQuery = (state, from, to) => {
  const start = from + 1;
  if (to <= start) {
    return "";
  }
  const text = state.doc.textBetween(start, to, `
`, `
`);
  for (const char of text) {
    if (!QUERY_CHAR.test(char)) {
      return null;
    }
  }
  return text;
};
var sameState = (a, b) => a.active === b.active && a.from === b.from && a.query === b.query;
var canOpen = (state, from) => state.selection.empty && state.selection.from === from && !getTemplateSlashMenu(state).active && atTriggerBoundary(state, from) && !insideDirective(state, from);
var markTemplateSlashInput = (state, from, transaction) => {
  if (templateSlashMenuKey.get(state) && canOpen(state, from)) {
    transaction.setMeta(templateSlashMenuKey, {
      type: "open",
      from,
      query: ""
    });
  }
};
var tryOpenTrigger = (view) => {
  if (hasEditorCommandOwner(view))
    return false;
  const { from } = view.state.selection;
  if (!canOpen(view.state, from))
    return false;
  const tr = view.state.tr.insertText("/", from);
  markTemplateSlashInput(view.state, from, tr);
  view.dispatch(tr);
  return true;
};
var mapTrigger = (tr, range) => {
  const start = tr.mapping.mapResult(range.from, -1);
  if (!start.deletedAcross) {
    return { from: start.pos, to: tr.mapping.map(range.to) };
  }
  const { from } = range;
  if (from >= tr.doc.content.size)
    return null;
  const before = tr.before.resolve(from);
  const after = tr.doc.resolve(from);
  if (before.start() !== after.start() || !before.parent.sameMarkup(after.parent))
    return null;
  const to = range.to + (after.end() - before.end());
  if (to <= from || !tr.before.slice(before.start(), from).eq(tr.doc.slice(after.start(), from)) || !tr.before.slice(range.to, before.end()).eq(tr.doc.slice(to, after.end())))
    return null;
  return { from, to };
};
var templateSlashMenuPlugin = (options = {}) => {
  const spec = {
    key: templateSlashMenuKey.createKey(),
    state: {
      init: () => IDLE,
      apply: (tr, value, _oldState, newState) => {
        const meta = tr.getMeta(templateSlashMenuKey);
        if (meta?.type === "clear") {
          return IDLE;
        }
        if (meta?.type === "open") {
          if (!slashStillAt(newState, meta.from))
            return IDLE;
          return {
            active: true,
            from: meta.from,
            to: meta.from + 1,
            query: meta.query
          };
        }
        if (!value.active) {
          return value;
        }
        const range = mapTrigger(tr, value);
        if (!range)
          return IDLE;
        const { from, to } = range;
        if (!slashStillAt(newState, from)) {
          return IDLE;
        }
        if (tr.selectionSet) {
          const { selection } = newState;
          if (!selection.empty || selection.from < from || selection.from > to) {
            return IDLE;
          }
        }
        const query = readRangeQuery(newState, from, to);
        if (query === null) {
          return IDLE;
        }
        return { active: true, from, to, query };
      }
    },
    view: (view) => {
      let previous = getTemplateSlashMenu(view.state);
      return {
        destroy: () => {
          if (previous.active && !getTemplateSlashMenu(view.state).active)
            options.onChange?.(IDLE);
        },
        update: (editorView) => {
          const current = getTemplateSlashMenu(editorView.state);
          if (sameState(previous, current))
            return;
          previous = current;
          options.onChange?.(current);
        }
      };
    },
    props: {
      handleTextInput: (view, _from, _to, text) => {
        if (text !== "/") {
          return false;
        }
        return tryOpenTrigger(view);
      },
      handleKeyDown: (view, event) => {
        if (view.editable === false || view.composing || event.isComposing || event.keyCode === 229)
          return false;
        const current = templateSlashMenuKey.getState(view.state) ?? IDLE;
        if (!current.active && event.key === "/" && !event.metaKey && !event.ctrlKey && !event.altKey) {
          if (tryOpenTrigger(view)) {
            event.preventDefault();
            return true;
          }
          return false;
        }
        if (!current.active) {
          return false;
        }
        const isMod = event.metaKey || event.ctrlKey || event.altKey;
        if (isMod || event.shiftKey) {
          return false;
        }
        const action = keyToAction(event.key);
        if (action === null) {
          return false;
        }
        const handledByHost = options.onKeyAction?.(action) ?? false;
        if (action === "dismiss" && !handledByHost) {
          view.dispatch(clearTemplateSlashMenu(view.state.tr));
        }
        event.preventDefault();
        return true;
      }
    }
  };
  return new Plugin(spec);
};
var keyToAction = (key) => {
  if (key === "ArrowUp") {
    return "up";
  }
  if (key === "ArrowDown") {
    return "down";
  }
  if (key === "ArrowRight") {
    return "forward";
  }
  if (key === "ArrowLeft") {
    return "back";
  }
  if (key === "Enter") {
    return "commit";
  }
  if (key === "Escape") {
    return "dismiss";
  }
  return null;
};
var getTemplateSlashMenu = (state) => templateSlashMenuKey.getState(state) ?? IDLE;
var clearTemplateSlashMenu = (tr) => tr.setMeta(templateSlashMenuKey, { type: "clear" });
var resetTemplateSlashQuery = (state) => {
  const current = getTemplateSlashMenu(state);
  if (!current.active) {
    return null;
  }
  const queryStart = current.from + 1;
  const queryEnd = current.to;
  if (queryEnd <= queryStart) {
    return null;
  }
  return state.tr.delete(queryStart, queryEnd);
};
var consumeTemplateSlashQuery = (state) => {
  const current = getTemplateSlashMenu(state);
  if (!current.active) {
    return null;
  }
  const from = current.from;
  const to = current.to;
  const tr = state.tr.delete(from, to);
  clearTemplateSlashMenu(tr);
  return { tr, from, to };
};
export {
  clearTemplateSlashMenu,
  consumeTemplateSlashQuery,
  getTemplateSlashMenu,
  markTemplateSlashInput,
  resetTemplateSlashQuery,
  templateSlashMenuKey,
  templateSlashMenuPlugin
};
