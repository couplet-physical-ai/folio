// src/prosemirror/plugins/aiSuggestionDecorations.ts
import { Plugin } from "prosemirror-state";
import { Decoration, DecorationSet } from "prosemirror-view";
import { createPluginKeyOwner } from "../pluginKeyOwner.js";
var aiSuggestionDecorationsKey = createPluginKeyOwner("aiSuggestionDecorations");
var SET_META = "set";
var FOCUS_META = "focus";
var AI_SUGGESTION_SEVERITY_CLASS = {
  typo: "folio-ai-suggestion--typo",
  style: "folio-ai-suggestion--style",
  substantive: "folio-ai-suggestion--substantive"
};
function buildReplacementWidget(suggestion) {
  return () => {
    const span = document.createElement("span");
    span.className = "folio-ai-suggestion--focused-replacement";
    span.dataset["folioAiSuggestionId"] = suggestion.id;
    span.contentEditable = "false";
    span.textContent = suggestion.suggestedText;
    return span;
  };
}
function buildDecorationSet(doc, suggestions, focusedId) {
  if (suggestions.length === 0) {
    return DecorationSet.empty;
  }
  const docSize = doc.content.size;
  const decorations = [];
  for (const suggestion of suggestions) {
    if (suggestion.status !== "pending") {
      continue;
    }
    const from = Math.max(0, Math.min(suggestion.range.from, docSize));
    const to = Math.max(from, Math.min(suggestion.range.to, docSize));
    if (to === from) {
      continue;
    }
    const isFocused = focusedId === suggestion.id;
    decorations.push(Decoration.inline(from, to, {
      class: [
        "folio-ai-suggestion",
        AI_SUGGESTION_SEVERITY_CLASS[suggestion.severity],
        isFocused ? "folio-ai-suggestion--focused" : "",
        isFocused ? "folio-ai-suggestion--focused-original" : ""
      ].filter(Boolean).join(" "),
      "data-folio-ai-suggestion-id": suggestion.id
    }, { inclusiveStart: false, inclusiveEnd: false }));
    if (isFocused && suggestion.suggestedText.length > 0) {
      decorations.push(Decoration.widget(to, buildReplacementWidget(suggestion), {
        side: 1,
        marks: [],
        ignoreSelection: true,
        key: `folio-ai-suggestion-replacement-${suggestion.id}`
      }));
    }
  }
  return DecorationSet.create(doc, decorations);
}
function createAISuggestionDecorationsPlugin() {
  return new Plugin({
    key: aiSuggestionDecorationsKey.createKey(),
    state: {
      init(_, state) {
        return {
          suggestions: [],
          focusedId: null,
          decorationSet: buildDecorationSet(state.doc, [], null)
        };
      },
      apply(tr, prev, _oldState, newState) {
        const setMeta = tr.getMeta(aiSuggestionDecorationsKey);
        if (setMeta?.type === SET_META) {
          return {
            suggestions: setMeta.suggestions,
            focusedId: prev.focusedId,
            decorationSet: buildDecorationSet(newState.doc, setMeta.suggestions, prev.focusedId)
          };
        }
        if (setMeta?.type === FOCUS_META) {
          return {
            suggestions: prev.suggestions,
            focusedId: setMeta.focusedId,
            decorationSet: buildDecorationSet(newState.doc, prev.suggestions, setMeta.focusedId)
          };
        }
        if (tr.docChanged) {
          if (prev.suggestions.length === 0) {
            return prev;
          }
          const mapped = prev.decorationSet.map(tr.mapping, tr.doc);
          const suggestions = prev.suggestions.map((suggestion) => ({
            ...suggestion,
            range: {
              from: tr.mapping.map(suggestion.range.from, 1),
              to: tr.mapping.map(suggestion.range.to, -1)
            }
          }));
          return {
            suggestions,
            focusedId: prev.focusedId,
            decorationSet: mapped
          };
        }
        return prev;
      }
    },
    props: {
      decorations(state) {
        return aiSuggestionDecorationsKey.getState(state)?.decorationSet ?? null;
      }
    }
  });
}
function setAISuggestionsMeta(suggestions) {
  return {
    key: aiSuggestionDecorationsKey,
    payload: { type: SET_META, suggestions }
  };
}
function setFocusedSuggestionMeta(focusedId) {
  return {
    key: aiSuggestionDecorationsKey,
    payload: { type: FOCUS_META, focusedId }
  };
}
export {
  AI_SUGGESTION_SEVERITY_CLASS,
  aiSuggestionDecorationsKey,
  createAISuggestionDecorationsPlugin,
  setAISuggestionsMeta,
  setFocusedSuggestionMeta
};
