// src/controller/folioEditor.ts
import { panic } from "better-result";
import { findPageNumberAtEditorPosition } from "../layout-engine/pmPageIndex.js";
import { CANONICAL_CONDITION } from "../types/canonicalCapabilities.js";
import { FOLIO_DOCX_SERIALIZATION_MODE } from "../types/docxSerialization.js";
import { NO_ANONYMIZATION_HIGHLIGHTS } from "./anonymizationHighlights.js";
import {
  delegateAutocomplete,
  NO_AUTOCOMPLETE
} from "./hiddenEditorApi.js";
import {
  OP_STORIES
} from "@stll/docx-core/ops";
var createFolioEditor = (deps) => {
  const getDocumentIO = () => deps.getDocumentIO?.() ?? panic("FolioEditor document I/O requires a getDocumentIO dependency");
  return {
    getDocx: (options) => getDocumentIO().getDocx(options),
    loadDocument: (document) => getDocumentIO().loadDocument(document),
    loadDocx: (input) => getDocumentIO().loadDocx(input),
    ensureView: () => deps.getEditorApi()?.ensureView(),
    isViewRequested: () => deps.getEditorApi()?.isViewRequested() ?? false,
    getState: () => deps.getEditorApi()?.getState() ?? null,
    getView: () => deps.getEditorApi()?.getView() ?? null,
    getDocument: () => deps.getEditorApi()?.getDocument() ?? null,
    updateCanonicalInputLifecycle: (action) => deps.getEditorApi()?.updateCanonicalInputLifecycle(action) ?? false,
    applyCanonicalStoryHistory: (options) => deps.getEditorApi()?.applyCanonicalStoryHistory(options) ?? false,
    applyCanonicalComment: (request) => deps.getEditorApi()?.applyCanonicalComment(request) ?? null,
    applyCanonicalSectionProperties: (patch) => {
      const api = deps.getEditorApi();
      if (!api)
        return {
          status: "refused",
          ground: { condition: CANONICAL_CONDITION.notReady },
          message: "The editor is not ready for section changes."
        };
      return api.applyCanonicalSectionProperties(patch);
    },
    applyCanonicalOperations: (ops) => deps.getEditorApi()?.applyCanonicalOperations(ops) ?? false,
    getCanonicalStorySelection: (story) => deps.getEditorApi()?.getCanonicalStorySelection(story) ?? null,
    getCanonicalStoryProjection: (story) => deps.getEditorApi()?.getCanonicalStoryProjection(story) ?? null,
    replaceCanonicalStoryText: (options) => deps.getEditorApi()?.replaceCanonicalStoryText(options) ?? false,
    applyCanonicalStoryStructure: (options) => deps.getEditorApi()?.applyCanonicalStoryStructure(options) ?? false,
    cutCanonicalStory: (options) => deps.getEditorApi()?.cutCanonicalStory(options) ?? false,
    pasteCanonicalStory: (options) => deps.getEditorApi()?.pasteCanonicalStory(options) ?? false,
    noteCanonicalStoryView: (options) => {
      deps.getEditorApi()?.noteCanonicalStoryView(options);
    },
    isCanonicalSaveCurrent: (version) => deps.getEditorApi()?.isCanonicalSaveCurrent(version) ?? false,
    markCanonicalSaved: (version, saved) => {
      deps.getEditorApi()?.markCanonicalSaved(version, saved);
    },
    hasCanonicalPendingChanges: () => deps.getEditorApi()?.hasCanonicalPendingChanges() ?? null,
    captureCanonicalSave: () => deps.getEditorApi()?.captureCanonicalSave() ?? null,
    applyCanonicalDocumentOperations: (options) => deps.getEditorApi()?.applyCanonicalDocumentOperations(options) ?? null,
    undoCanonicalDocumentOperations: (handle) => deps.getEditorApi()?.undoCanonicalDocumentOperations(handle) ?? null,
    getCanonicalComments: () => deps.getEditorApi()?.getCanonicalComments() ?? null,
    getCanonicalCommittedVersion: () => deps.getEditorApi()?.getCanonicalCommittedVersion() ?? null,
    getCanonicalDocument: () => deps.getEditorApi()?.getCanonicalDocument() ?? null,
    setCanonicalMode: (mode) => deps.getEditorApi()?.setCanonicalMode(mode) ?? false,
    resolveCanonicalRevisions: (revisionIds, resolution) => deps.getEditorApi()?.resolveCanonicalRevisions(revisionIds, resolution) ?? false,
    resolveCanonicalSuggestion: (suggestionId, resolution, author) => deps.getEditorApi()?.resolveCanonicalSuggestion(suggestionId, resolution, author) ?? false,
    focus: () => deps.getEditorApi()?.focus(),
    blur: () => deps.getEditorApi()?.blur(),
    isFocused: () => deps.getEditorApi()?.isFocused() ?? false,
    dispatch: (tr) => deps.getEditorApi()?.dispatch(tr),
    executeCommand: (command) => deps.getEditorApi()?.executeCommand(command) ?? false,
    undo: () => deps.getEditorApi()?.undo() ?? false,
    redo: () => deps.getEditorApi()?.redo() ?? false,
    canUndo: () => deps.getEditorApi()?.canUndo() ?? false,
    canRedo: () => deps.getEditorApi()?.canRedo() ?? false,
    setSelection: (anchor, head) => deps.getEditorApi()?.setSelection(anchor, head),
    setNodeSelection: (pos) => deps.getEditorApi()?.setNodeSelection(pos),
    setCellSelection: (anchorCellPos, headCellPos) => deps.getEditorApi()?.setCellSelection(anchorCellPos, headCellPos),
    scrollToSelection: () => deps.getEditorApi()?.scrollToSelection(),
    editorPositionAt: (position) => deps.getEditorApi()?.editorPositionAt(position) ?? null,
    getAnonymizationHighlights: () => deps.getEditorApi()?.getAnonymizationHighlights() ?? NO_ANONYMIZATION_HIGHLIGHTS,
    insertField: (field) => deps.getEditorApi()?.insertField(field) ?? false,
    updateFields: () => deps.getEditorApi()?.updateFields() ?? Promise.resolve(false),
    autocomplete: delegateAutocomplete(() => deps.getEditorApi()?.autocomplete ?? NO_AUTOCOMPLETE),
    getLayout: () => deps.getLayout(),
    getPositionPage: (position) => {
      const layout = deps.getLayout();
      const at = deps.getEditorApi()?.editorPositionAt(position) ?? null;
      if (layout === null || at === null)
        return null;
      return findPageNumberAtEditorPosition(layout, at);
    },
    relayout: () => {
      const state = deps.getEditorApi()?.getState();
      if (state) {
        deps.runLayout(state, { reason: "manual" });
      }
    },
    on: (event, listener) => deps.emitter.on(event, listener)
  };
};
export {
  FOLIO_DOCX_SERIALIZATION_MODE,
  OP_STORIES,
  createFolioEditor
};
