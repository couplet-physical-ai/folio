// src/controller/noteEditorManager.ts
import { EditorState } from "prosemirror-state";
import { EditorView } from "prosemirror-view";
import { OP_STORIES } from "@stll/docx-core/ops";
import { CanonicalSessionError } from "../canonical/canonicalSession.js";
import {
  isSeparatorEndnote,
  isSeparatorFootnote
} from "../docx/footnoteParser.js";
import {
  createNativeNavigationPlugin,
  createNativeSelectionRefreshPlugin
} from "../prosemirror/nativeSelection.js";
import { createDocumentNumberingPlugin } from "../prosemirror/plugins/documentNumbering.js";
import { createDocumentStyleContextPlugin } from "../prosemirror/plugins/documentStyles.js";
import {
  CANONICAL_CONDITION
} from "../types/canonicalCapabilities.js";
import {
  readModel
} from "../types/documentModel.js";
import {
  createCanonicalStoryEditor,
  refreshCanonicalStoryView
} from "./canonicalStoryEditor.js";
var createEditorView = (mountNode, props) => new EditorView(mountNode, props);
var storyMapKey = ({ kind, noteId }) => `${kind}:${String(noteId)}`;
var isNormalFootnote = (note) => !isSeparatorFootnote(note);
var isNormalEndnote = (note) => !isSeparatorEndnote(note);
var enumerateDocumentNoteStories = (document) => [
  ...(document?.package.footnotes ?? []).filter(isNormalFootnote).map(({ id }) => ({ kind: "footnote", noteId: id })),
  ...(document?.package.endnotes ?? []).filter(isNormalEndnote).map(({ id }) => ({ kind: "endnote", noteId: id }))
];
var resolveNote = (document, story) => {
  const notes = story.kind === "footnote" ? document?.package.footnotes : document?.package.endnotes;
  return notes?.find(({ id }) => id === story.noteId) ?? null;
};
var createNoteEditorManager = (deps) => {
  const mounted = new Map;
  let active = null;
  const updateVisibility = () => {
    const activeKey = active ? storyMapKey(active) : null;
    for (const [key, story] of mounted) {
      story.mountNode.hidden = key !== activeKey;
    }
  };
  const destroyMounted = (story) => {
    story.view.destroy();
    story.mountNode.remove();
  };
  const destroy = () => {
    for (const story of mounted.values())
      destroyMounted(story);
    mounted.clear();
    active = null;
  };
  const sync = () => {
    const host = deps.getHost();
    if (!host)
      return;
    if (!deps.getCanonicalApi?.()?.getCanonicalStoryProjection(OP_STORIES.MAIN))
      return;
    const owned = deps.readCanonicalDocument();
    const document = owned && readModel(owned);
    const styles = deps.getStyles();
    const numbering = document?.package.numbering;
    const wanted = new Map(enumerateDocumentNoteStories(document).map((story) => [storyMapKey(story), story]));
    const activeKey = active ? storyMapKey(active) : null;
    for (const [key, story] of mounted) {
      if (wanted.has(key))
        continue;
      destroyMounted(story);
      mounted.delete(key);
    }
    for (const [key, storyKey] of wanted) {
      if (!mounted.has(key) && key !== activeKey)
        continue;
      if (!resolveNote(document, storyKey))
        continue;
      const existing = mounted.get(key);
      if (existing) {
        if (existing.mountNode.parentElement !== host)
          host.append(existing.mountNode);
        refreshCanonicalStoryView({
          view: existing.view,
          story: { kind: storyKey.kind, id: storyKey.noteId },
          api: deps.getCanonicalApi?.()
        });
        continue;
      }
      const canonical = createCanonicalStoryEditor({
        story: { kind: storyKey.kind, id: storyKey.noteId },
        getView: () => view,
        getApi: () => deps.getCanonicalApi?.() ?? null,
        onRefusal: deps.onSessionRefusal,
        onSelectionChange: () => deps.onTransaction?.({
          ...storyKey,
          view,
          docChanged: false,
          selectionChanged: true
        })
      });
      const canonicalProjection = deps.getCanonicalApi?.()?.getCanonicalStoryProjection({
        kind: storyKey.kind,
        id: storyKey.noteId
      });
      if (!canonicalProjection)
        continue;
      const mountNode = host.ownerDocument.createElement("div");
      mountNode.dataset["noteKind"] = storyKey.kind;
      mountNode.dataset["noteId"] = String(storyKey.noteId);
      host.append(mountNode);
      const view = (deps.createView ?? createEditorView)(mountNode, {
        ...canonical.props,
        state: EditorState.create({
          doc: canonicalProjection,
          plugins: [
            createDocumentNumberingPlugin(numbering),
            createDocumentStyleContextPlugin(styles),
            createNativeSelectionRefreshPlugin(),
            createNativeNavigationPlugin()
          ]
        }),
        dispatchTransaction(transaction) {
          canonical.dispatch(transaction);
        }
      });
      mounted.set(key, { mountNode, note: storyKey, view });
    }
    if (active && !wanted.has(storyMapKey(active)))
      active = null;
    updateVisibility();
  };
  return {
    activate: (story) => {
      active = story;
      sync();
      if (!story)
        return null;
      const view = mounted.get(storyMapKey(story))?.view ?? null;
      if (view)
        return view;
      active = null;
      updateVisibility();
      return null;
    },
    destroy,
    getActive: () => active,
    getView: (story) => mounted.get(storyMapKey(story))?.view ?? null,
    listStories: () => {
      const owned = deps.readCanonicalDocument();
      return enumerateDocumentNoteStories(owned && readModel(owned));
    },
    snapshotDocument: () => {
      const canonical = deps.getCanonicalApi?.()?.getCanonicalDocument();
      if (canonical)
        return canonical;
      throw new CanonicalSessionError({
        ground: { condition: CANONICAL_CONDITION.notReady },
        reason: "refused",
        message: "Canonical story snapshot is unavailable."
      });
    },
    sync
  };
};
export {
  createNoteEditorManager,
  enumerateDocumentNoteStories
};
