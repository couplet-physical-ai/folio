// src/controller/hiddenEditorApi.ts
import { redo, undo } from "prosemirror-history";
import { NodeSelection, Selection, TextSelection } from "prosemirror-state";
import { CellSelection } from "prosemirror-tables";
import { cloneDocumentWithParagraphPropertySources } from "../docx/documentClone.js";
import {
  NO_ANONYMIZATION_HIGHLIGHTS
} from "./anonymizationHighlights.js";
import { IDLE_AUTOCOMPLETE } from "./autocompleteSuggestion.js";
import { legacyEditorPositionAt } from "./textPositionLookup.js";
var NO_AUTOCOMPLETE = Object.freeze({
  start: () => null,
  append: () => false,
  finish: () => false,
  clear: () => {},
  accept: () => false,
  get: () => IDLE_AUTOCOMPLETE,
  canTrigger: () => false,
  editorAnchor: () => null,
  subscribe: () => () => {}
});
var delegateAutocomplete = (current) => ({
  start: (options) => current().start(options),
  append: (requestId, delta) => current().append(requestId, delta),
  finish: (requestId) => current().finish(requestId),
  clear: () => current().clear(),
  accept: (scope) => current().accept(scope),
  get: () => current().get(),
  canTrigger: () => current().canTrigger()
});
var createHiddenEditorApi = (deps) => {
  const dispatchTr = (view, tr) => {
    if (!deps.isDestroying()) {
      view.dispatch(tr);
    }
  };
  const setSelection = (anchor, head) => {
    const view = deps.getView();
    if (!view) {
      return;
    }
    const { state } = view;
    const docEnd = state.doc.content.size;
    const clampedAnchor = Math.max(0, Math.min(anchor, docEnd));
    const clampedHead = head === undefined ? clampedAnchor : Math.max(0, Math.min(head, docEnd));
    const $anchor = state.doc.resolve(clampedAnchor);
    const $head = state.doc.resolve(clampedHead);
    const selection = head === undefined ? Selection.near($anchor) : TextSelection.between($anchor, $head);
    dispatchTr(view, state.tr.setSelection(selection));
  };
  return {
    ensureView: deps.ensureView,
    isViewRequested: deps.isViewRequested,
    getState: () => deps.getView()?.state ?? null,
    getView: () => deps.getView() ?? null,
    setCanonicalMode: (mode) => !deps.isDestroying() && (deps.setCanonicalMode?.(mode) ?? false),
    resolveCanonicalRevisions: (revisionIds, resolution) => !deps.isDestroying() && (deps.resolveCanonicalRevisions?.(revisionIds, resolution) ?? false),
    resolveCanonicalSuggestion: (suggestionId, resolution, author) => !deps.isDestroying() && (deps.resolveCanonicalSuggestion?.(suggestionId, resolution, author) ?? false),
    getCanonicalComments: () => deps.getCanonicalComments?.() ?? null,
    getCanonicalCommittedVersion: () => deps.getCanonicalCommittedVersion?.() ?? null,
    captureCanonicalSave: () => deps.captureCanonicalSave?.() ?? null,
    isCanonicalSaveCurrent: (version) => deps.isCanonicalSaveCurrent?.(version) ?? false,
    markCanonicalSaved: (version, saved) => {
      deps.markCanonicalSaved?.(version, saved);
    },
    hasCanonicalPendingChanges: () => deps.hasCanonicalPendingChanges?.() ?? null,
    getCanonicalDocument: () => {
      const canonical = deps.getCanonicalDocument?.();
      return canonical ? cloneDocumentWithParagraphPropertySources(canonical) : null;
    },
    editorPositionAt: (position) => {
      const view = deps.getView();
      if (!view)
        return null;
      const canonical = deps.canonicalEditorPositionAt?.(position);
      return canonical === undefined ? legacyEditorPositionAt(view.state.doc, position) : canonical;
    },
    getAnonymizationHighlights: () => deps.getAnonymizationHighlights?.() ?? NO_ANONYMIZATION_HIGHLIGHTS,
    insertField: (field, target) => deps.insertField?.(field, target) ?? false,
    updateFields: () => deps.updateFields?.() ?? Promise.resolve(false),
    autocomplete: deps.autocomplete ?? NO_AUTOCOMPLETE,
    getDocument: () => deps.getCanonicalDocument?.() ?? deps.getDocumentContext(),
    updateCanonicalInputLifecycle: (action) => deps.canonicalOperations?.updateCanonicalInputLifecycle(action) ?? false,
    applyCanonicalStoryHistory: (options) => deps.canonicalOperations?.applyCanonicalStoryHistory(options) ?? false,
    applyCanonicalComment: (request) => deps.canonicalOperations?.applyCanonicalComment(request) ?? null,
    applyCanonicalSectionProperties: (patch) => deps.canonicalOperations?.applyCanonicalSectionProperties(patch) ?? null,
    applyCanonicalOperations: (ops) => deps.canonicalOperations?.applyCanonicalOperations(ops) ?? false,
    getCanonicalStorySelection: (story) => deps.canonicalOperations?.getCanonicalStorySelection(story) ?? null,
    getCanonicalStoryProjection: (story) => deps.canonicalOperations?.getCanonicalStoryProjection(story) ?? null,
    replaceCanonicalStoryText: (options) => deps.canonicalOperations?.replaceCanonicalStoryText(options) ?? false,
    applyCanonicalStoryStructure: (options) => deps.canonicalOperations?.applyCanonicalStoryStructure(options) ?? false,
    cutCanonicalStory: (options) => deps.canonicalOperations?.cutCanonicalStory(options) ?? false,
    pasteCanonicalStory: (options) => deps.canonicalOperations?.pasteCanonicalStory(options) ?? false,
    noteCanonicalStoryView: (options) => {
      deps.canonicalOperations?.noteCanonicalStoryView(options);
    },
    applyCanonicalDocumentOperations: (options) => deps.canonicalOperations?.applyCanonicalDocumentOperations(options) ?? null,
    undoCanonicalDocumentOperations: (handle) => deps.canonicalOperations?.undoCanonicalDocumentOperations(handle) ?? null,
    focus: () => {
      const view = deps.getView();
      if (!view || view.hasFocus()) {
        return;
      }
      view.focus();
    },
    blur: () => {
      const view = deps.getView();
      const dom = view?.dom;
      if (view?.hasFocus() && dom instanceof HTMLElement) {
        dom.blur();
      }
    },
    isFocused: () => deps.getView()?.hasFocus() ?? false,
    dispatch: (tr) => {
      const view = deps.getView();
      if (view) {
        dispatchTr(view, tr);
      }
    },
    executeCommand: (command) => {
      const view = deps.getView();
      if (!view) {
        return false;
      }
      const canonical = deps.executeCanonicalCommand?.(command);
      if (canonical !== undefined)
        return canonical;
      return command(view.state, (tr) => dispatchTr(view, tr), view);
    },
    undo: () => {
      const canonical = deps.getCanonicalHistory?.();
      if (canonical)
        return canonical.undo();
      const view = deps.getView();
      if (!view) {
        return false;
      }
      return undo(view.state, (tr) => dispatchTr(view, tr));
    },
    redo: () => {
      const canonical = deps.getCanonicalHistory?.();
      if (canonical)
        return canonical.redo();
      const view = deps.getView();
      if (!view) {
        return false;
      }
      return redo(view.state, (tr) => dispatchTr(view, tr));
    },
    canUndo: () => {
      const canonical = deps.getCanonicalHistory?.();
      if (canonical)
        return canonical.canUndo();
      const view = deps.getView();
      if (!view) {
        return false;
      }
      return undo(view.state);
    },
    canRedo: () => {
      const canonical = deps.getCanonicalHistory?.();
      if (canonical)
        return canonical.canRedo();
      const view = deps.getView();
      if (!view) {
        return false;
      }
      return redo(view.state);
    },
    setSelection,
    setNodeSelection: (pos) => {
      const view = deps.getView();
      if (!view) {
        return;
      }
      const { state } = view;
      try {
        const selection = NodeSelection.create(state.doc, pos);
        dispatchTr(view, state.tr.setSelection(selection));
      } catch {
        setSelection(pos);
      }
    },
    setCellSelection: (anchorCellPos, headCellPos) => {
      const view = deps.getView();
      if (!view) {
        return;
      }
      const { state } = view;
      try {
        const cellSel = CellSelection.create(state.doc, anchorCellPos, headCellPos);
        dispatchTr(view, state.tr.setSelection(cellSel));
      } catch {
        setSelection(anchorCellPos, headCellPos);
      }
    },
    scrollToSelection: () => {}
  };
};
export {
  NO_AUTOCOMPLETE,
  createHiddenEditorApi,
  delegateAutocomplete
};
