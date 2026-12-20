// src/prosemirror/plugins/aiCitationDecorations.ts
import { Plugin } from "prosemirror-state";
import { Decoration, DecorationSet } from "prosemirror-view";
import { createPluginKeyOwner } from "../pluginKeyOwner.js";
var aiCitationDecorationsKey = createPluginKeyOwner("aiCitationDecorations");
var SET_META = "set";
var ACTIVE_META = "active";
function buildDecorationSet(doc, citations, activeId) {
  if (citations.length === 0) {
    return DecorationSet.empty;
  }
  const docSize = doc.content.size;
  const decorations = [];
  for (const c of citations) {
    const from = Math.max(0, Math.min(c.from, docSize));
    const to = Math.max(from, Math.min(c.to, docSize));
    if (to === from) {
      continue;
    }
    const isActive = activeId === c.id;
    decorations.push(Decoration.inline(from, to, {
      class: [
        "folio-ai-citation",
        isActive ? "folio-ai-citation--active" : ""
      ].filter(Boolean).join(" "),
      "data-folio-ai-citation-id": c.id
    }, { inclusiveStart: false, inclusiveEnd: false }));
  }
  return DecorationSet.create(doc, decorations);
}
function createAICitationDecorationsPlugin() {
  return new Plugin({
    key: aiCitationDecorationsKey.createKey(),
    state: {
      init(_, state) {
        return {
          citations: [],
          activeId: null,
          decorationSet: buildDecorationSet(state.doc, [], null)
        };
      },
      apply(tr, prev, _oldState, newState) {
        const meta = tr.getMeta(aiCitationDecorationsKey);
        if (meta?.type === SET_META) {
          return {
            citations: meta.citations,
            activeId: prev.activeId,
            decorationSet: buildDecorationSet(newState.doc, meta.citations, prev.activeId)
          };
        }
        if (meta?.type === ACTIVE_META) {
          return {
            citations: prev.citations,
            activeId: meta.activeId,
            decorationSet: buildDecorationSet(newState.doc, prev.citations, meta.activeId)
          };
        }
        if (tr.docChanged) {
          const mapped = prev.decorationSet.map(tr.mapping, tr.doc);
          return {
            citations: prev.citations,
            activeId: prev.activeId,
            decorationSet: mapped
          };
        }
        return prev;
      }
    },
    props: {
      decorations(state) {
        return aiCitationDecorationsKey.getState(state)?.decorationSet ?? null;
      }
    }
  });
}
function setAICitationsMeta(citations) {
  return {
    key: aiCitationDecorationsKey,
    payload: { type: SET_META, citations }
  };
}
function setActiveCitationMeta(activeId) {
  return {
    key: aiCitationDecorationsKey,
    payload: { type: ACTIVE_META, activeId }
  };
}
export {
  aiCitationDecorationsKey,
  createAICitationDecorationsPlugin,
  setAICitationsMeta,
  setActiveCitationMeta
};
