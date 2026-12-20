// src/controller/hiddenEditorManager.ts
import { Result, TaggedError } from "better-result";
import {
  DOMParser as PMDOMParser,
  DOMSerializer,
  Slice
} from "prosemirror-model";
import {
  EditorState as PMEditorState,
  Plugin as PMPlugin,
  Selection as PMSelection,
  TextSelection
} from "prosemirror-state";
import { CellSelection } from "prosemirror-tables";
import { EditorView } from "prosemirror-view";
import {
  documentStories,
  freshCommentId,
  OP_STORIES,
  sameStory
} from "@stll/docx-core/ops";
import {
  canonicalCommentBody,
  compileCanonicalComments
} from "../canonical/canonicalComments.js";
import { createCanonicalSectionPropertiesOperation } from "../canonical/canonicalOperations.js";
import { CanonicalPublicOperations } from "../canonical/canonicalPublicOperations.js";
import { restoreCanonicalSelection } from "../canonical/canonicalSelection.js";
import {
  CanonicalSessionError,
  createCanonicalSession,
  createCanonicalSessionTaking,
  publishCanonicalProjection
} from "../canonical/canonicalSession.js";
import {
  derivedFieldOps,
  fieldInsertionParagraph
} from "../canonical/derivedFields.js";
import { takeOwnedDocument } from "../docx/canonicalSessionInput.js";
import { parseDocx } from "../docx/parser.js";
import { environmentFieldClock } from "../fields/fieldClock.js";
import { clipboardTransformPlugin } from "../internal/clipboardTransformPlugin.js";
import {
  editingFontContextOf,
  editingFontFamily
} from "../layout-bridge/convert/editingFont.js";
import {
  recordHiddenEditorPhase,
  recordHiddenEditorStateCreate
} from "../layout-engine/layoutInstrumentation.js";
import { suppressHiddenEditorScrollToSelection } from "../paged-layout/hiddenEditorScroll.js";
import {
  isReadOnlyEditKey,
  refuseReadOnlyKey
} from "../paged-layout/readOnlyEditAttempt.js";
import {
  getCanonicalCommandIntents,
  getCanonicalHistoryDirection
} from "../prosemirror/canonicalCommands.js";
import { canonicalSelectionRange } from "../prosemirror/canonicalSelectionRange.js";
import { caretWordAt } from "../prosemirror/caretWord.js";
import { registerClipboardIntentHandler } from "../prosemirror/clipboardIntent.js";
import { pasteWithoutFormatting } from "../prosemirror/commands/pastePlainText.js";
import {
  createCommentRecordsPlugin,
  isCommentRecordsSync
} from "../prosemirror/commentRecords.js";
import { createEmptyDoc, toProseDoc } from "../prosemirror/conversion/index.js";
import { retainMarkupViewSource } from "../prosemirror/conversion/markupViewSource.js";
import { registerEditorCommandOwner } from "../prosemirror/executeEditorCommand.js";
import { ensureBaseDirectionInState } from "../prosemirror/extensions/features/AutoBidiDetectionExtension.js";
import {
  toggleMarkForAllScripts,
  toggleUnderlineMark
} from "../prosemirror/extensions/marks/markUtils.js";
import {
  addedRowTarget,
  goToNextCell,
  goToPrevCell,
  goToRowStart
} from "../prosemirror/extensions/nodes/TableExtension.js";
import { REVISION_MARK_NAMES } from "../prosemirror/keptRangeBoundaries.js";
import {
  adoptNativeSelection,
  createNativeNavigationPlugin,
  createNativeSelectionRefreshPlugin,
  isCompositionKeyDown
} from "../prosemirror/nativeSelection.js";
import {
  NoteReferenceReplayDefect,
  noteReferenceTransactionIssue
} from "../prosemirror/noteReferenceOccurrences.js";
import { ensureParaIdsInDoc } from "../prosemirror/paraIds.js";
import { createDocumentNumberingPlugin } from "../prosemirror/plugins/documentNumbering.js";
import {
  createDocumentStyleContextPlugin,
  createDocumentStylesPlugin
} from "../prosemirror/plugins/documentStyles.js";
import { createHiddenEditorLayoutWindowPlugin } from "../prosemirror/plugins/hiddenEditorLayoutWindow.js";
import { templateDirectivesKey } from "../prosemirror/plugins/templateDirectives.js";
import {
  getTemplateSlashMenu,
  markTemplateSlashInput,
  templateSlashMenuKey
} from "../prosemirror/plugins/templateSlashMenu.js";
import { schema } from "../prosemirror/schema/index.js";
import {
  CANONICAL_CONDITION,
  CANONICAL_RULE
} from "../types/canonicalCapabilities.js";
import {
  readModel
} from "../types/documentModel.js";
import { INTERNAL_CLIPBOARD_TYPE } from "../utils/clipboardFiles.js";
import {
  createAnonymizationHighlights,
  NO_ANONYMIZATION_TERMS
} from "./anonymizationHighlights.js";
import {
  canTriggerAutocomplete,
  classifyAutocompleteEdit,
  createAutocompleteSuggestion,
  nextAutocompleteWord
} from "./autocompleteSuggestion.js";
import {
  canonicalCopy,
  canonicalCopyContent,
  draggedSelection,
  prepareCanonicalDrop,
  prepareCanonicalPaste
} from "./canonicalClipboard.js";
import {
  readClipboardPackageParts,
  sliceAnnotationMarkup,
  sliceKeptMarkup
} from "./canonicalClipboardParts.js";
import {
  createCanonicalInputBoundary,
  unclassifiedMutationMessage
} from "./canonicalInput.js";
import {
  openCanonicalRoomEditor
} from "./canonicalRoomEditor.js";
import {
  prepareCanonicalAutoformat,
  prepareCanonicalCommands,
  prepareCanonicalStructure
} from "./canonicalStructure.js";
import {
  createHiddenEditorApi
} from "./hiddenEditorApi.js";
import { handleReadOnlySelectionKeyDown } from "./readOnlySelection.js";
var CanonicalSessionRefusalErrorBase = TaggedError("CanonicalSessionRefusalError");

class CanonicalSessionRefusalError extends CanonicalSessionRefusalErrorBase {
}
var parseCanonicalClipboardText = (text, $context, _plain, view) => {
  const { schema: viewSchema } = view.state;
  const marks = $context.marks().filter(({ type }) => !REVISION_MARK_NAMES.has(type.name) && type.name !== "comment");
  const serializer = DOMSerializer.fromSchema(viewSchema);
  const owner = view.dom.ownerDocument;
  const dom = owner.createElement("div");
  for (const block of text.split(/(?:\r\n?|\n)+/u)) {
    const paragraph = dom.appendChild(owner.createElement("p"));
    if (block)
      paragraph.append(serializer.serializeNode(viewSchema.text(block, marks), {
        document: owner
      }));
  }
  const parser = view.someProp("clipboardParser") ?? view.someProp("domParser") ?? PMDOMParser.fromSchema(viewSchema);
  return parser.parseSlice(dom, {
    preserveWhitespace: true,
    context: $context
  });
};
var normalizeLocalSeedState = (state) => ensureBaseDirectionInState(state);
var HIDDEN_EDITOR_ATTRIBUTES = {
  "aria-label": "Document content",
  "aria-multiline": "true",
  autocapitalize: "off",
  autocomplete: "off",
  autocorrect: "off",
  role: "textbox",
  spellcheck: "false",
  translate: "no"
};
function createHiddenEditorState(options) {
  const {
    document: model,
    styles,
    manager,
    externalPlugins = [],
    reason = "mount"
  } = options;
  recordHiddenEditorStateCreate(reason);
  const document = model && readModel(model);
  const activeSchema = manager?.getSchema() ?? schema;
  let localDoc = createEmptyDoc();
  if (document) {
    const startedAt = performance.now();
    localDoc = styles === undefined || styles === null ? toProseDoc(document) : toProseDoc(document, { styles });
    localDoc = ensureParaIdsInDoc(localDoc);
    recordHiddenEditorPhase(reason, "to-prose-doc", performance.now() - startedAt);
  } else {
    localDoc = ensureParaIdsInDoc(localDoc);
  }
  const styleResolverPlugin = createDocumentStylesPlugin(styles ?? document?.package.styles);
  const numberingPlugin = createDocumentNumberingPlugin(document?.package.numbering);
  const plugins = [
    numberingPlugin,
    createCommentRecordsPlugin(document?.package.document.comments ?? []),
    ...externalPlugins,
    styleResolverPlugin,
    createHiddenEditorLayoutWindowPlugin()
  ];
  const startedAt = performance.now();
  const state = normalizeLocalSeedState(PMEditorState.create({
    doc: localDoc,
    schema: activeSchema,
    plugins
  }));
  recordHiddenEditorPhase(reason, "editor-state", performance.now() - startedAt);
  return state;
}
function syncHiddenEditorAccessibility(view, readOnly) {
  const { dom } = view;
  if (!dom.hasAttribute("tabindex")) {
    dom.tabIndex = 0;
  }
  dom.setAttribute("aria-readonly", readOnly ? "true" : "false");
}
var createHiddenEditorClipboardHandlers = (deps) => ({
  copy: () => {
    deps.onCopy?.();
    return false;
  },
  cut: (_view, event) => {
    if (!deps.getReadOnly()) {
      deps.onCut?.();
      return false;
    }
    deps.onReadOnlyEditAttempt();
    event.preventDefault();
    return true;
  },
  paste: (_view, event) => {
    if (!deps.getReadOnly()) {
      deps.onPaste?.();
      return false;
    }
    deps.onReadOnlyEditAttempt();
    event.preventDefault();
    return true;
  }
});
var isTemplatePlugin = (plugin) => templateDirectivesKey.owns(plugin) || templateSlashMenuKey.owns(plugin);
var createHiddenEditorManager = (hostDeps) => {
  let room;
  const deps = {
    ...hostDeps,
    getReadOnly: () => hostDeps.getReadOnly() || room !== undefined && !room.editable,
    onSelectionChange: (state) => {
      hostDeps.onSelectionChange(state);
      room?.selectionChanged();
    },
    onTransaction: (update) => {
      hostDeps.onTransaction(update);
      if (update.docChanged)
        room?.documentChanged();
    }
  };
  let view = null;
  let editingFonts = {};
  let lastFont;
  const editingMarkViews = (document) => {
    lastFont = undefined;
    editingFonts = editingFontContextOf(document, deps.getEmbeddedFontFamilyMap());
    return {
      fontFamily: (mark, editorView) => {
        const dom = editorView.dom.ownerDocument.createElement("span");
        if (!lastFont || !lastFont.mark.eq(mark)) {
          lastFont = { mark, family: editingFontFamily(mark, editingFonts) };
        }
        if (lastFont.family !== null)
          dom.style.fontFamily = lastFont.family;
        return { dom };
      }
    };
  };
  let releaseCommandOwner;
  let editorSession = { type: "unopened" };
  let canonicalSessionEpoch = 0;
  let modeOverride = null;
  const canonicalMode = () => modeOverride ?? (deps.getEditingMode?.() === "suggesting" ? { type: "suggesting", author: deps.getSuggestionAuthor?.() ?? "User" } : { type: "editing" });
  const syncCanonicalMode = () => {
    if (editorSession.type !== "canonical")
      return;
    editorSession.session.setMode(canonicalMode());
  };
  const refuse = (reason, ground) => {
    const message = reason;
    if (deps.onSessionRefusal)
      deps.onSessionRefusal(message, ground);
    else
      throw new CanonicalSessionRefusalError({ ground, message });
  };
  let canonicalSaved;
  let offHistoryDrop = () => {};
  const autocomplete = createAutocompleteSuggestion();
  let offAutocompleteEdits = () => {};
  const leaveRoom = () => {
    room?.leave();
    room = undefined;
  };
  const seedSession = (document) => {
    autocomplete.clear();
    offAutocompleteEdits();
    offAutocompleteEdits = () => {};
    leaveRoom();
    const canonicalRoom = deps.getCanonicalRoom?.();
    const documentIdentity = deps.getDocumentIdentity();
    if (editorSession.type === "refused" && editorSession.documentIdentity === documentIdentity) {
      return false;
    }
    if (!document) {
      const reason = "Canonical sessions require a loaded Document.";
      editorSession = { type: "refused", reason, documentIdentity };
      refuse(reason, { condition: CANONICAL_CONDITION.notReady });
      return false;
    }
    const result = takeOwnedDocument(document) ? createCanonicalSessionTaking(document, deps.getStyles()) : createCanonicalSession(document, deps.getStyles());
    if (result.isErr()) {
      editorSession = {
        type: "refused",
        reason: result.error.message,
        documentIdentity
      };
      refuse(result.error.message, result.error.ground);
      return false;
    }
    editorSession = { type: "canonical", session: result.value };
    canonicalSaved = { session: result.value, version: result.value.version };
    offHistoryDrop();
    offHistoryDrop = result.value.onHistoryDrop((drop) => deps.onCanonicalHistoryDrop?.(drop));
    offAutocompleteEdits = result.value.onCommitted((batch) => autocomplete.noteEdit(classifyAutocompleteEdit(batch)));
    canonicalSessionEpoch += 1;
    modeOverride = null;
    syncCanonicalMode();
    if (canonicalRoom !== undefined) {
      const session = result.value;
      room = openCanonicalRoomEditor({
        collaboration: canonicalRoom,
        session,
        getState: () => view?.state ?? null,
        publish: (commit) => publishRemote(session, commit),
        onEditableChange: () => syncEditable(),
        onRemoteSelections: (selections) => deps.onRemoteSelectionsChange(selections)
      });
    }
    return true;
  };
  const canonicalState = (session) => {
    const document = readModel(session.document);
    return PMEditorState.create({
      doc: session.projection.doc,
      plugins: [
        createDocumentNumberingPlugin(document.package.numbering),
        createNativeSelectionRefreshPlugin(),
        createNativeNavigationPlugin(),
        createHiddenEditorLayoutWindowPlugin(),
        createDocumentStyleContextPlugin(deps.getStyles() ?? document.package.styles),
        new PMPlugin({
          props: { clipboardTextParser: parseCanonicalClipboardText }
        }),
        ...[
          ...deps.getExtensionManager()?.getPlugins() ?? [],
          ...deps.getExternalPlugins()
        ].flatMap(({ props }) => clipboardTransformPlugin(props)),
        ...deps.getExternalPlugins().flatMap((plugin) => {
          if (isTemplatePlugin(plugin))
            return [plugin];
          const { view: observe } = plugin.spec;
          return observe === undefined ? [] : [new PMPlugin({ view: observe })];
        })
      ]
    });
  };
  const publishCommit = (commit, reportRefusal = refuse) => {
    if (!publishCanonical(commit, reportRefusal))
      return false;
    if (commit.history === "opened" || commit.history === "joined")
      deriveFields();
    return true;
  };
  const publishCanonical = (commit, reportRefusal) => {
    if (!view || deps.getReadOnly() || editorSession.type !== "canonical")
      return false;
    const session = editorSession.session;
    const result = publishCanonicalProjection({
      state: view.state,
      commit,
      session
    });
    if (result.isErr()) {
      reportRefusal(result.error.message, result.error.ground);
      return false;
    }
    const staged = result.value;
    view.updateState(staged.state);
    deps.onTransaction({
      transactions: staged.transactions,
      newState: staged.state,
      docChanged: true
    });
    deps.onSelectionChange(staged.state);
    deps.onCanonicalHistory?.(commit.history);
    return true;
  };
  let derivation = "idle";
  const derivationRequested = () => derivation === "requested";
  const deriveFields = () => {
    if (derivation !== "idle") {
      derivation = "requested";
      return;
    }
    try {
      do {
        derivation = "running";
        deriveFieldsOnce();
      } while (derivationRequested());
    } finally {
      derivation = "idle";
    }
  };
  const deriveFieldsOnce = () => {
    const derived = deps.getDerivedFields?.();
    if (derived === undefined || !view || editorSession.type !== "canonical")
      return;
    const { session } = editorSession;
    const prepared = session.prepareDerivedUpdate(view.state, derivedFieldOps(readModel(session.document), derived));
    if (prepared.isErr()) {
      if (prepared.error.reason !== "noChange")
        refuse(prepared.error.message, prepared.error.ground);
      return;
    }
    publishCanonical(prepared.value, refuse);
  };
  const insertField = (field, target) => {
    if (!view || isDestroying || deps.getReadOnly() || editorSession.type !== "canonical")
      return false;
    const { state } = target?.view ?? view;
    const { session } = editorSession;
    if (state.selection instanceof CellSelection) {
      refuse("A field goes in at a text selection, not over cells.", {
        condition: CANONICAL_CONDITION.invalidRequest
      });
      return false;
    }
    const projection = session.projectStory(target?.story ?? OP_STORIES.MAIN);
    if (projection.isErr()) {
      refuse(projection.error.message, projection.error.ground);
      return false;
    }
    const range = canonicalSelectionRange(state);
    const from = projection.value.addressAt(range.from);
    if (from.isErr()) {
      refuse(from.error.message, from.error.ground);
      return false;
    }
    const to = projection.value.addressAt(range.to);
    if (to.isErr()) {
      refuse(to.error.message, to.error.ground);
      return false;
    }
    syncCanonicalMode();
    const prepared = session.prepareIntents(state, {
      intents: [
        {
          type: "replaceFragment",
          from: from.value,
          to: to.value,
          paragraphs: [fieldInsertionParagraph(field)],
          openStart: 1,
          openEnd: 1
        }
      ],
      semantic: "paste"
    });
    if (prepared.isErr()) {
      refuse(prepared.error.message, prepared.error.ground);
      return false;
    }
    return target ? publishStoryCommit(target.view, prepared.value) : publishCommit(prepared.value);
  };
  const updateFields = async () => {
    if (!view || isDestroying || editorSession.type !== "canonical") {
      return false;
    }
    if (deps.getReadOnly()) {
      deps.onReadOnlyEditAttempt();
      return false;
    }
    const opened = editorSession;
    const { session } = opened;
    const version = session.version;
    const active = view;
    const loaded = await Result.tryPromise(() => import("../canonical/updateFields.js"));
    if (active.isDestroyed || view !== active || editorSession !== opened)
      return false;
    if (loaded.isErr()) {
      refuse("The field evaluator could not be loaded.", {
        condition: CANONICAL_CONDITION.notReady
      });
      return false;
    }
    if (session.version !== version) {
      refuse("The document changed while loading the field evaluator.", {
        condition: CANONICAL_CONDITION.stale
      });
      return false;
    }
    if (deps.getReadOnly()) {
      deps.onReadOnlyEditAttempt();
      return false;
    }
    const { isFieldUpdateBlocked, updateFieldOps } = loaded.value;
    const document = readModel(session.document);
    if (isFieldUpdateBlocked(document)) {
      refuse("Document protection prevents updating fields.", {
        condition: CANONICAL_CONDITION.invalidRequest
      });
      return false;
    }
    const mode = canonicalMode();
    const ops = updateFieldOps({
      document,
      lease: session.idLease,
      layout: deps.getLayout?.() ?? null,
      getParagraphPmStart: (paraId) => session.projection.paragraph(paraId)?.start,
      clock: deps.getFieldClock?.() ?? environmentFieldClock(),
      editingMode: mode.type,
      author: mode.type === "suggesting" ? mode.author : deps.getSuggestionAuthor?.() ?? "User"
    });
    if (ops === undefined) {
      refuse("Not enough revision IDs for the field update.", {
        condition: CANONICAL_CONDITION.idSpace
      });
      return false;
    }
    if (ops.length === 0)
      return false;
    syncCanonicalMode();
    const selection = session.projection.selectionAt(view.state);
    if (selection.isErr()) {
      refuse(selection.error.message, selection.error.ground);
      return false;
    }
    const prepared = session.prepareOps(view.state, ops, selection.value);
    if (prepared.isErr()) {
      if (prepared.error.reason !== "noChange") {
        refuse(prepared.error.message, prepared.error.ground);
      }
      return false;
    }
    return publishCommit(prepared.value);
  };
  const publishRemote = (session, commit) => {
    if (!view || isDestroying || editorSession.type !== "canonical" || editorSession.session !== session)
      return Result.err(new CanonicalSessionError({
        ground: { condition: CANONICAL_CONDITION.notReady },
        message: "The editor showing the room is closed.",
        reason: "refused"
      }));
    const published = publishCanonicalProjection({
      state: view.state,
      commit,
      session
    });
    if (published.isErr())
      return Result.err(published.error);
    const staged = published.value;
    view.updateState(staged.state);
    deps.onTransaction({
      transactions: staged.transactions,
      newState: staged.state,
      docChanged: true
    });
    deps.onSelectionChange(staged.state);
    deps.onCanonicalHistory?.(commit.history);
    return Result.ok(undefined);
  };
  const autocompletePositionAt = (position) => {
    if (!view || isDestroying || editorSession.type !== "canonical")
      return null;
    return editorSession.session.projection.positionAt(position).unwrapOr(null);
  };
  const autocompleteEditorAnchor = () => {
    const current = autocomplete.get();
    return current.status === "idle" ? null : autocompletePositionAt(current.anchor);
  };
  const caretTextPosition = () => {
    if (!view || editorSession.type !== "canonical")
      return null;
    const { head } = view.state.selection;
    return editorSession.session.projection.addressAt(head).unwrapOr(null);
  };
  const acceptAutocomplete = (scope) => {
    const current = autocomplete.get();
    if (current.status === "idle" || current.text.length === 0)
      return false;
    if (!view || deps.getReadOnly() || isDestroying || editorSession.type !== "canonical")
      return false;
    const at = autocompleteEditorAnchor();
    if (at === null)
      return false;
    const text = scope === "word" ? nextAutocompleteWord(current.text) : current.text;
    syncCanonicalMode();
    const session = editorSession.session;
    session.breakUndoGroup();
    const prepared = session.prepareReplace(view.state, {
      from: at,
      to: at,
      text,
      semantic: "typing"
    });
    if (prepared.isErr()) {
      if (prepared.error.reason !== "noChange")
        refuse(prepared.error.message, prepared.error.ground);
      return false;
    }
    const published = publishCommit(prepared.value);
    session.breakUndoGroup();
    return published;
  };
  let autocompleteRequests = 0;
  const autocompleteApi = {
    start: (options) => {
      const anchor = options?.at ?? caretTextPosition();
      if (anchor === null || !view || editorSession.type !== "canonical")
        return null;
      const position = autocompletePositionAt(anchor);
      if (position === null)
        return null;
      const resolved = editorSession.session.projection.addressAt(position).unwrapOr(null);
      if (resolved === null)
        return null;
      autocompleteRequests += 1;
      const requestId = options?.requestId ?? `autocomplete-${String(autocompleteRequests)}`;
      autocomplete.start(resolved, requestId);
      return requestId;
    },
    append: (requestId, delta) => autocomplete.append(requestId, delta),
    finish: (requestId) => autocomplete.finish(requestId),
    clear: () => autocomplete.clear(),
    accept: (scope = "all") => acceptAutocomplete(scope),
    get: () => autocomplete.get(),
    canTrigger: () => view !== null && caretTextPosition() !== null && canTriggerAutocomplete(view.state).ok,
    editorAnchor: autocompleteEditorAnchor,
    subscribe: (listener) => autocomplete.subscribe(listener)
  };
  const handleAutocompleteKeyDown = (event) => {
    if (autocomplete.get().status === "idle")
      return false;
    const mod = event.metaKey || event.ctrlKey;
    let handled = false;
    if (event.key === "Tab" && !event.shiftKey && !mod && !event.altKey)
      handled = acceptAutocomplete("all");
    else if (event.key === "ArrowRight" && mod && !event.shiftKey)
      handled = acceptAutocomplete("word");
    else if (event.key === "Escape" && !mod && !event.shiftKey) {
      autocomplete.clear();
      handled = true;
    }
    if (handled)
      event.preventDefault();
    return handled;
  };
  const editorOwnsHistoryShortcuts = () => (deps.getHistoryShortcuts?.() ?? "editor") === "editor";
  const history = (direction) => {
    if (!view || deps.getReadOnly() || editorSession.type !== "canonical")
      return false;
    const session = editorSession.session;
    if (direction === "undo" ? !session.canUndo : !session.canRedo)
      return false;
    const prepared = direction === "undo" ? session.prepareUndo(view.state) : session.prepareRedo(view.state);
    if (prepared.isErr()) {
      if (prepared.error.reason !== "noChange")
        refuse(prepared.error.message, prepared.error.ground);
      return false;
    }
    return publishCommit(prepared.value);
  };
  const executeCanonicalCommand = (command) => {
    if (!view || editorSession.type !== "canonical")
      return;
    if (deps.getReadOnly())
      return false;
    if (command === pasteWithoutFormatting)
      return command(view.state, (transaction) => view?.dispatch(transaction), view);
    const direction = getCanonicalHistoryDirection(command);
    if (direction !== undefined)
      return history(direction);
    if (editorSession.session.isComposing) {
      refuse("Composition must finish before formatting.", {
        condition: CANONICAL_CONDITION.composing
      });
      return false;
    }
    const intents = getCanonicalCommandIntents(command, view.state);
    if (intents === undefined)
      return;
    if (intents.length > 0 && intents.every((intent) => intent.type === "selection"))
      return command(view.state, (transaction) => view?.dispatch(transaction), view);
    syncCanonicalMode();
    editorSession.session.breakUndoGroup();
    const caretFormats = intents.length > 0 && intents.every((intent) => intent.type === "formatRun" && intent.from === intent.to);
    const word = caretFormats && view.state.storedMarks === null ? caretWordAt(view.state) : null;
    const formatsWord = word !== null && intents.every((intent) => intent.type === "formatRun" && !("highlight" in intent.patch));
    if (caretFormats && !formatsWord)
      return command(view.state, (transaction) => {
        if (view !== null)
          view.dispatch(view.state.tr.setStoredMarks(transaction.storedMarks));
      }, view);
    const executing = view;
    const caret = executing.state.selection.empty ? executing.state.selection.from : undefined;
    const prepared = prepareCanonicalCommands(editorSession.session, view.state, formatsWord && word !== null ? intents.map((intent) => ({ ...intent, ...word })) : intents);
    if (prepared.isErr()) {
      if (prepared.error.reason !== "noChange")
        refuse(prepared.error.message, prepared.error.ground);
      return false;
    }
    const published = publishCommit(prepared.value);
    if (!published || caret === undefined || view !== executing || !intents.every((intent) => intent.type === "formatRun"))
      return published;
    const after = executing.state.selection;
    if (!(after.empty && after.from === caret))
      executing.dispatch(executing.state.tr.setSelection(TextSelection.create(executing.state.doc, caret)));
    return published;
  };
  let clipboardDrag = {
    type: "idle"
  };
  let clipboardCopy = { type: "none" };
  const rememberCopy = (document, { content, html, token }, story = OP_STORIES.MAIN) => {
    const held = new Slice(canonicalCopyContent(content), 0, 0);
    const copy = {
      type: "copied",
      document,
      content,
      story,
      html,
      token
    };
    clipboardCopy = copy;
    const markup = sliceKeptMarkup(held);
    const annotationMarkup = sliceAnnotationMarkup(held, document);
    if (markup.length === 0 && annotationMarkup.size === 0)
      return;
    copy.reading = readClipboardPackageParts({
      document,
      markup,
      annotationMarkup,
      story
    }).then((parts) => {
      if (parts !== undefined)
        copy.parts = parts;
      return;
    }, () => {
      return;
    }).then(() => {
      delete copy.reading;
      return;
    });
  };
  const writeClipboard = (pmView, data) => {
    const content = canonicalCopy(pmView.state);
    const serialized = pmView.serializeForClipboard(content.slice);
    const html = serialized.dom.innerHTML;
    const token = crypto.randomUUID();
    data.setData("text/html", html);
    data.setData("text/plain", serialized.text);
    data.setData(INTERNAL_CLIPBOARD_TYPE, token);
    return { content, html, token };
  };
  const cutCanonical = (pmView, event, story) => {
    event.preventDefault();
    if (deps.getReadOnly()) {
      deps.onReadOnlyEditAttempt();
      return true;
    }
    deps.onCut?.();
    if (editorSession.type !== "canonical" || pmView.state.selection.empty)
      return true;
    if (event.clipboardData === null) {
      refuse("The clipboard cannot receive the cut content.", {
        condition: CANONICAL_CONDITION.invalidRequest
      });
      return true;
    }
    syncCanonicalMode();
    const source = readModel(editorSession.session.document);
    const session = editorSession.session;
    const { from, to } = pmView.state.selection;
    const prepared = session.prepareReplace(pmView.state, {
      from,
      to,
      text: "",
      semantic: "replacement",
      story
    });
    if (prepared.isErr()) {
      refuse(prepared.error.message, prepared.error.ground);
      return true;
    }
    const data = event.clipboardData;
    const copied = Result.try({
      try: () => writeClipboard(pmView, data),
      catch: () => new CanonicalSessionRefusalError({
        ground: { condition: CANONICAL_CONDITION.invalidRequest },
        message: "The clipboard could not receive the cut content."
      })
    });
    if (copied.isErr()) {
      refuse(copied.error.message, copied.error.ground);
      return true;
    }
    rememberCopy(source, copied.value, story);
    if (story === OP_STORIES.MAIN)
      publishCommit(prepared.value);
    else
      publishStoryCommit(pmView, prepared.value);
    return true;
  };
  const copiedSource = (event) => {
    const data = event.clipboardData;
    if (clipboardCopy.type !== "copied" || data === null)
      return;
    return data.getData(INTERNAL_CLIPBOARD_TYPE) === clipboardCopy.token && data.getData("text/html").includes(clipboardCopy.html) ? clipboardCopy : undefined;
  };
  const pasteWarningsOf = (prepared) => prepared.isOk() ? prepared.value.warnings : prepared.error.warnings ?? [];
  const publishPaste = (prepared, publishPrepared) => {
    if (prepared.isErr() && prepared.error.reason !== "noChange") {
      refuse(prepared.error.message, prepared.error.ground);
      return false;
    }
    const published = prepared.isOk() && publishPrepared(prepared.value);
    const warnings = pasteWarningsOf(prepared);
    if ((published || prepared.isErr()) && warnings.length > 0)
      deps.onCanonicalPasteWarnings?.(warnings);
    return published;
  };
  const pasteClipboard = (pmView, event, slice, story) => {
    if (editorSession.type !== "canonical")
      return false;
    const session = editorSession.session;
    const copy = copiedSource(event);
    const prepare = () => {
      syncCanonicalMode();
      return prepareCanonicalPaste({
        session,
        state: pmView.state,
        slice,
        story,
        ...copy === undefined ? {} : {
          sourceDocument: copy.document,
          sourceCopy: copy.content,
          sourceStory: copy.story,
          ...copy.parts === undefined ? {} : { sourceParts: copy.parts }
        }
      });
    };
    const publish = (prepared) => publishPaste(prepared, (commit) => story === OP_STORIES.MAIN ? publishCommit(commit) : publishStoryCommit(pmView, commit));
    const prepared = prepare();
    const reading = copy?.reading;
    if (reading === undefined || prepared.isErr() && prepared.error.reason !== "noChange" || pasteWarningsOf(prepared).length === 0) {
      publish(prepared);
      return true;
    }
    const version = session.version;
    const state = pmView.state;
    reading.then(() => {
      if (pmView.isDestroyed || editorSession.type !== "canonical" || editorSession.session !== session || session.version !== version || pmView.state !== state)
        refuse("The document changed while the copied content was being read.", { condition: CANONICAL_CONDITION.stale });
      else if (deps.getReadOnly())
        deps.onReadOnlyEditAttempt();
      else
        publish(prepare());
      return;
    });
    return true;
  };
  let lastInputRule;
  const canonicalStructuralInput = {
    command: (name) => {
      if (!view)
        return;
      let command = deps.getExtensionManager()?.getCommand(name)?.();
      if (command === undefined) {
        const markName = {
          toggleBold: "bold",
          toggleItalic: "italic",
          toggleUnderline: "underline"
        };
        const mark = view.state.schema.marks[markName[name]];
        if (mark !== undefined) {
          command = name === "toggleUnderline" ? toggleUnderlineMark(mark) : toggleMarkForAllScripts(mark, name === "toggleBold" ? "bold" : "italic");
        }
      }
      if (command === undefined) {
        refuse("The formatting command is unavailable.", {
          condition: CANONICAL_CONDITION.invalidRequest
        });
        return;
      }
      const handled = executeCanonicalCommand(command);
      if (handled === undefined)
        command(view.state, (transaction) => view?.dispatch(transaction), view);
    },
    structure: (type) => {
      if (!view || deps.getReadOnly() || editorSession.type !== "canonical")
        return;
      syncCanonicalMode();
      if (type === "deleteTable") {
        const command = deps.getExtensionManager()?.getCommand("deleteTable")?.();
        if (command === undefined)
          refuse("Deleting the table is unavailable.", {
            condition: CANONICAL_CONDITION.invalidRequest
          });
        else
          executeCanonicalCommand(command);
        return;
      }
      if (type === "nextCell" || type === "previousCell") {
        const bodyView = view;
        const dispatch = (transaction) => bodyView.dispatch(transaction);
        const move = type === "nextCell" ? goToNextCell() : goToPrevCell();
        if (move(bodyView.state, dispatch) || type === "previousCell")
          return;
        const target = addedRowTarget(bodyView.state);
        const addRow = deps.getExtensionManager()?.getCommand("addRowBelow")?.();
        if (addRow === undefined || target === undefined) {
          refuse("Adding a table row is unavailable.", {
            condition: CANONICAL_CONDITION.invalidRequest
          });
          return;
        }
        if (executeCanonicalCommand(addRow) === true)
          goToRowStart(target)(bodyView.state, dispatch);
        return;
      }
      const session = editorSession.session;
      const state = view.state;
      if (type === "joinBackward" && lastInputRule?.session === session && lastInputRule.version === session.version && lastInputRule.caret === state.selection.head) {
        lastInputRule = undefined;
        history("undo");
        return;
      }
      const prepared = prepareCanonicalStructure(session, state, OP_STORIES.MAIN, type);
      if (prepared.isErr()) {
        if (prepared.error.reason !== "noChange")
          refuse(prepared.error.message, prepared.error.ground);
        return;
      }
      publishCommit(prepared.value);
    }
  };
  const canonicalInputLifecycle = {
    compositionShown: () => {
      if (editorSession.type === "canonical")
        deps.onCanonicalCompositionLayout();
    },
    breakUndoGroup: () => {
      if (editorSession.type === "canonical")
        editorSession.session.breakUndoGroup();
    },
    beginComposition: () => {
      if (deps.getReadOnly() || editorSession.type !== "canonical")
        return false;
      const begun = editorSession.session.beginComposition();
      if (begun.isErr()) {
        refuse(begun.error.message, begun.error.ground);
        return false;
      }
      return true;
    },
    endComposition: () => {
      if (editorSession.type !== "canonical")
        return;
      editorSession.session.endComposition();
      deps.onCanonicalCompositionLayout();
      room?.flush();
    }
  };
  const input = createCanonicalInputBoundary({
    pastePlainText: (pmView) => {
      if (deps.getReadOnly()) {
        deps.onReadOnlyEditAttempt();
        return;
      }
      pasteWithoutFormatting(pmView.state, (transaction) => pmView.dispatch(transaction), pmView);
    },
    cut: (pmView, event) => cutCanonical(pmView, event, OP_STORIES.MAIN),
    updateFields: () => {
      updateFields().catch((error) => {
        refuse(error instanceof Error ? error.message : "The field update failed.", { condition: CANONICAL_CONDITION.invalidRequest });
      });
    },
    ...canonicalInputLifecycle,
    ...canonicalStructuralInput,
    replace: (intent) => {
      if (!view || deps.getReadOnly() || editorSession.type !== "canonical")
        return;
      syncCanonicalMode();
      const session = editorSession.session;
      const typed = session.prepareReplace(view.state, intent);
      if (typed.isErr()) {
        if (typed.error.reason !== "noChange")
          refuse(typed.error.message, typed.error.ground);
        return;
      }
      if (intent.semantic === "typing" && intent.text === "/" && intent.from === intent.to)
        markTemplateSlashInput(view.state, intent.from, typed.value.transaction);
      if (!publishCommit(typed.value) || view === null)
        return;
      const rule = prepareCanonicalAutoformat(session, view.state, intent);
      if (rule === undefined)
        return;
      if (rule.isErr()) {
        if (rule.error.reason !== "noChange")
          refuse(rule.error.message, rule.error.ground);
        return;
      }
      if (publishCommit(rule.value) && view !== null)
        lastInputRule = {
          session,
          version: session.version,
          caret: view.state.selection.head
        };
    },
    undo: () => editorOwnsHistoryShortcuts() && history("undo"),
    redo: () => editorOwnsHistoryShortcuts() && history("redo"),
    refuse
  });
  let isDestroying = false;
  let requested = false;
  let isInitialized = false;
  let lastDocumentId = null;
  let lastCanonicalRoom = null;
  const tryCreate = () => {
    if (!requested || view !== null || isDestroying) {
      return;
    }
    const host = deps.getHost();
    if (!host) {
      return;
    }
    const document = deps.getDocument();
    input.reset();
    if (!seedSession(document) || editorSession.type !== "canonical")
      return;
    const initialState = canonicalState(editorSession.session);
    const editorProps = {
      state: initialState,
      attributes: HIDDEN_EDITOR_ATTRIBUTES,
      markViews: editingMarkViews(document),
      editable: () => !deps.getReadOnly() && editorSession.type !== "refused",
      dispatchTransaction: (transaction) => {
        if (!view || isDestroying) {
          return;
        }
        if (deps.getReadOnly() && transaction.docChanged && !isCommentRecordsSync(transaction)) {
          deps.onReadOnlyEditAttempt();
          return;
        }
        if (editorSession.type !== "canonical")
          return;
        if (transaction.docChanged) {
          if (input.acceptComposition(view, transaction))
            return;
          if (!input.commitNativeProposal(view, transaction)) {
            input.refuseNativeMutation(view, transaction);
          }
          view.updateState(view.state);
          return;
        }
        if (transaction.selectionSet && !input.isComposing) {
          lastInputRule = undefined;
          editorSession.session.breakUndoGroup();
        }
        const applied = view.state.applyTransaction(transaction);
        const noteIssue = noteReferenceTransactionIssue(transaction);
        if (noteIssue)
          deps.onSessionRefusal?.(noteIssue.message, {
            condition: noteIssue instanceof NoteReferenceReplayDefect ? CANONICAL_CONDITION.internal : CANONICAL_CONDITION.invalidRequest
          }, noteIssue);
        if (!applied.state.doc.eq(view.state.doc)) {
          refuse(unclassifiedMutationMessage(applied.transactions, "A plugin attempted an unclassified canonical document mutation."), { condition: CANONICAL_CONDITION.hostTransaction });
          return;
        }
        const documentEdits = applied.transactions.filter((appliedTransaction) => appliedTransaction.docChanged && !isCommentRecordsSync(appliedTransaction));
        retainMarkupViewSource(view.state, applied.state);
        view.updateState(applied.state);
        const docChanged = documentEdits.length > 0;
        const selectionChanged = applied.transactions.some((appliedTransaction) => appliedTransaction.selectionSet || appliedTransaction.docChanged && !isCommentRecordsSync(appliedTransaction));
        deps.onTransaction({
          transactions: applied.transactions,
          newState: applied.state,
          docChanged
        });
        if (selectionChanged) {
          deps.onSelectionChange(applied.state);
        }
      },
      handleKeyDown: (pmView, event) => {
        if (!deps.getReadOnly() && !input.isComposing && !isCompositionKeyDown(event) && getTemplateSlashMenu(pmView.state).active) {
          const menu = templateSlashMenuKey.get(pmView.state);
          if (menu?.props.handleKeyDown?.call(menu, pmView, event))
            return true;
        }
        if (handleAutocompleteKeyDown(event))
          return true;
        if (deps.getReadOnly() && handleReadOnlySelectionKeyDown(pmView, event))
          return true;
        if (deps.getReadOnly() && isReadOnlyEditKey(event)) {
          refuseReadOnlyKey(event, () => deps.onReadOnlyEditAttempt());
          return true;
        }
        if (editorSession.type === "canonical" && input.handleKeyDown(pmView, event))
          return true;
        return deps.onKeyDown(pmView, event);
      },
      handleTextInput: (pmView, from, to, text) => editorSession.type === "canonical" ? input.handleTextInput(pmView, from, to, text) : false,
      handleKeyPress: (pmView, event) => editorSession.type === "canonical" && !deps.getReadOnly() && input.handleKeyPress(pmView, event),
      handlePaste: (pmView, event, slice) => {
        if (editorSession.type !== "canonical")
          return false;
        if (deps.getReadOnly()) {
          deps.onReadOnlyEditAttempt();
          return true;
        }
        return pasteClipboard(pmView, event, slice, OP_STORIES.MAIN);
      },
      handleDrop: (pmView, event, slice, moved) => {
        if (editorSession.type !== "canonical")
          return false;
        if (deps.getReadOnly()) {
          deps.onReadOnlyEditAttempt();
          return true;
        }
        const target = pmView.posAtCoords({
          left: event.clientX,
          top: event.clientY
        })?.pos;
        if (target === undefined) {
          refuse("The drop has no document destination.", {
            condition: CANONICAL_CONDITION.invalidRequest
          });
          return true;
        }
        const captured = clipboardDrag;
        clipboardDrag = { type: "idle" };
        const own = captured.type === "dragging" && captured.session === editorSession.session && captured.version === editorSession.session.version ? draggedSelection(pmView.dragging, captured.selection) : undefined;
        if (moved && own === undefined) {
          refuse("The dragged content changed or has no captured source.", {
            condition: CANONICAL_CONDITION.stale
          });
          return true;
        }
        syncCanonicalMode();
        const prepared = prepareCanonicalDrop({
          session: editorSession.session,
          state: pmView.state,
          slice,
          target,
          ...own === undefined ? {} : {
            drag: {
              type: moved ? "move" : "copy",
              selection: own,
              transform: (dragged) => {
                let transformed = pmView.serializeForClipboard(dragged).slice;
                pmView.someProp("transformPasted", (transform) => {
                  transformed = transform(transformed, pmView, false);
                });
                return transformed;
              }
            }
          }
        });
        publishPaste(prepared, publishCommit);
        return true;
      },
      handleScrollToSelection: suppressHiddenEditorScrollToSelection,
      handleDOMEvents: {
        keydown: (pmView, event) => {
          if (!input.isComposing && !isCompositionKeyDown(event))
            adoptNativeSelection(pmView);
          return editorSession.type === "canonical" ? input.handleDOMEvents.keydown(pmView, event) : false;
        },
        focus: () => false,
        blur: (pmView) => editorSession.type === "canonical" ? input.handleDOMEvents.blur(pmView) : false,
        ...createHiddenEditorClipboardHandlers(deps),
        copy: (pmView, event) => {
          const data = event.clipboardData;
          if (editorSession.type !== "canonical" || data === null || pmView.state.selection.empty) {
            clipboardCopy = { type: "none" };
            return createHiddenEditorClipboardHandlers(deps).copy();
          }
          const source = readModel(editorSession.session.document);
          const written = Result.try(() => writeClipboard(pmView, data));
          if (written.isErr()) {
            clipboardCopy = { type: "none" };
            return createHiddenEditorClipboardHandlers(deps).copy();
          }
          event.preventDefault();
          rememberCopy(source, written.value);
          deps.onCopy?.();
          return true;
        },
        compositionstart: (pmView) => editorSession.type === "canonical" ? input.handleDOMEvents.compositionstart(pmView) : false,
        compositionend: (pmView, event) => editorSession.type === "canonical" ? input.handleDOMEvents.compositionend(pmView, event) : false,
        input: (pmView) => editorSession.type === "canonical" ? input.handleDOMEvents.input(pmView) : false,
        paste: (pmView, event) => {
          if (editorSession.type !== "canonical" || deps.getReadOnly())
            return createHiddenEditorClipboardHandlers(deps).paste(pmView, event);
          const refused = input.handleDOMEvents.paste(pmView, event);
          if (!refused)
            deps.onPaste?.();
          return refused;
        },
        cut: (pmView, event) => editorSession.type === "canonical" ? input.handleDOMEvents.cut(pmView, event) : createHiddenEditorClipboardHandlers(deps).cut(pmView, event),
        beforeinput: (_view, event) => {
          if (!input.isComposing && !event.isComposing)
            adoptNativeSelection(_view);
          if (editorSession.type === "canonical" && !deps.getReadOnly())
            return input.handleDOMEvents.beforeinput(_view, event);
          if (!deps.getReadOnly()) {
            return false;
          }
          deps.onReadOnlyEditAttempt();
          event.preventDefault();
          return true;
        },
        dragstart: (pmView) => {
          if (editorSession.type === "canonical")
            clipboardDrag = {
              type: "dragging",
              session: editorSession.session,
              version: editorSession.session.version,
              selection: pmView.state.selection
            };
          return false;
        },
        dragend: () => {
          clipboardDrag = { type: "idle" };
          return false;
        },
        drop: (_view, event) => {
          if (editorSession.type === "canonical" && !deps.getReadOnly())
            return input.handleDOMEvents.drop(_view, event);
          if (!deps.getReadOnly()) {
            return false;
          }
          deps.onReadOnlyEditAttempt();
          event.preventDefault();
          return true;
        }
      }
    };
    const viewStartedAt = performance.now();
    view = new EditorView(host, editorProps);
    if (editorSession.type === "canonical")
      registerClipboardIntentHandler(view, (slice, plain) => {
        if (!view || editorSession.type !== "canonical")
          return false;
        if (deps.getReadOnly()) {
          deps.onReadOnlyEditAttempt();
          return false;
        }
        syncCanonicalMode();
        const prepared = prepareCanonicalPaste({
          session: editorSession.session,
          state: view.state,
          slice,
          plain
        });
        return publishPaste(prepared, publishCommit);
      });
    releaseCommandOwner = registerEditorCommandOwner(view, executeCanonicalCommand);
    recordHiddenEditorPhase("mount", "editor-view", performance.now() - viewStartedAt);
    syncHiddenEditorAccessibility(view, deps.getReadOnly());
    isInitialized = true;
    lastDocumentId = deps.getDocumentIdentity();
    lastCanonicalRoom = deps.getCanonicalRoom?.() ?? null;
    deps.onEditorViewReady(view);
  };
  const ensureView = () => {
    requested = true;
    tryCreate();
  };
  const retryViewCreation = () => {
    tryCreate();
  };
  const isViewRequested = () => requested;
  const destroyView = () => {
    if (view && !isDestroying) {
      isDestroying = true;
      autocomplete.clear();
      offAutocompleteEdits();
      offAutocompleteEdits = () => {};
      deps.onEditorViewDestroy();
      leaveRoom();
      releaseCommandOwner?.();
      releaseCommandOwner = undefined;
      view.destroy();
      view = null;
      lastFont = undefined;
      input.reset();
      isDestroying = false;
    }
  };
  const syncExternalDocument = () => {
    if (isDestroying) {
      return;
    }
    if (!view) {
      if (deps.getDocument() !== null)
        ensureView();
      return;
    }
    const document = deps.getDocument();
    const currentDocId = deps.getDocumentIdentity();
    const currentCanonicalRoom = deps.getCanonicalRoom?.() ?? null;
    const roomChanged = currentCanonicalRoom !== lastCanonicalRoom;
    if (isInitialized && currentDocId === lastDocumentId && !roomChanged) {
      const { state } = view;
      const external = deps.getExternalPlugins();
      if (templateDirectivesKey.get(state) !== external.find(templateDirectivesKey.owns) || templateSlashMenuKey.get(state) !== external.find(templateSlashMenuKey.owns)) {
        const plugins = state.plugins.filter((plugin) => !isTemplatePlugin(plugin));
        plugins.push(...external.filter(isTemplatePlugin));
        view.updateState(state.reconfigure({ plugins }));
      }
      return;
    }
    input.reset();
    if (!seedSession(document) || editorSession.type !== "canonical") {
      destroyView();
      return;
    }
    isInitialized = true;
    lastDocumentId = currentDocId;
    lastCanonicalRoom = currentCanonicalRoom;
    const newState = canonicalState(editorSession.session);
    const updateStartedAt = performance.now();
    view.updateState(newState);
    recordHiddenEditorPhase("external-document", "update-state", performance.now() - updateStartedAt);
    syncHiddenEditorAccessibility(view, deps.getReadOnly());
    deps.onSelectionChange(newState);
  };
  const syncEditable = () => {
    if (!view) {
      return;
    }
    const readOnly = deps.getReadOnly();
    if (view.editable !== !readOnly) {
      view.setProps({ editable: () => !deps.getReadOnly() });
    }
    syncHiddenEditorAccessibility(view, readOnly);
  };
  const publishStoryCommit = (storyView, commit) => {
    if (!view || editorSession.type !== "canonical")
      return false;
    const session = editorSession.session;
    const bodyTransaction = view.state.tr;
    if (!bodyTransaction.doc.eq(commit.bodyProjection.doc))
      bodyTransaction.replaceWith(0, bodyTransaction.doc.content.size, commit.bodyProjection.doc.content);
    if (commit.selection.anchor.story === OP_STORIES.MAIN && commit.selection.head.story === OP_STORIES.MAIN) {
      if (!restoreCanonicalSelection({
        transaction: bodyTransaction,
        projection: commit.bodyProjection,
        selection: commit.selection,
        unavailable: { type: "refuse" }
      })) {
        refuse("The canonical body history selection is unavailable.", {
          condition: CANONICAL_CONDITION.internal
        });
        return false;
      }
    }
    bodyTransaction.setMeta("addToHistory", false);
    const bodyStaged = Result.try(() => view?.state.applyTransaction(bodyTransaction));
    if (bodyStaged.isErr() || !bodyStaged.value || !bodyStaged.value.transactions.includes(bodyTransaction) || !bodyStaged.value.state.doc.eq(commit.bodyProjection.doc) || bodyStaged.value.transactions.some((transaction) => transaction !== bodyTransaction && transaction.docChanged)) {
      refuse("A plugin refused or changed the canonical body projection.", {
        condition: CANONICAL_CONDITION.hostTransaction
      });
      return false;
    }
    const staged = publishCanonicalProjection({
      state: storyView?.state ?? PMEditorState.create({
        schema: view.state.schema,
        doc: commit.transaction.before
      }),
      commit,
      session
    });
    if (staged.isErr()) {
      refuse(staged.error.message, staged.error.ground);
      return false;
    }
    storyView?.updateState(staged.value.state);
    view.updateState(bodyStaged.value.state);
    deps.onTransaction({
      transactions: staged.value.transactions,
      newState: view.state,
      docChanged: true
    });
    deps.onSelectionChange(view.state);
    deps.onCanonicalHistory?.(commit.history);
    return true;
  };
  let publicOperations = null;
  const storyViews = [];
  const openStoryView = (session, story) => {
    const entry = storyViews.find((candidate) => sameStory(candidate.story, story));
    if (!entry || entry.view.isDestroyed)
      return null;
    const projected = session.projectStory(story);
    return projected.isOk() && entry.view.state.doc.eq(projected.value.doc) ? entry.view : null;
  };
  const getPublicOperations = () => {
    if (editorSession.type !== "canonical")
      return null;
    const session = editorSession.session;
    if (publicOperations?.session === session)
      return publicOperations.executor;
    const executor = new CanonicalPublicOperations({
      session,
      undoLimit: Number.POSITIVE_INFINITY,
      getState: (story) => {
        if (!view || deps.getReadOnly() || isDestroying)
          return null;
        if (story === OP_STORIES.MAIN)
          return view.state;
        const open = openStoryView(session, story);
        if (open)
          return open.state;
        const projected = session.projectStory(story);
        return projected.isErr() ? null : PMEditorState.create({
          schema: view.state.schema,
          doc: projected.value.doc
        });
      },
      publish: (commit) => {
        const story = commit.selection.anchor.story;
        if (story === OP_STORIES.MAIN)
          return publishCommit(commit);
        const open = storyViews.find((candidate) => sameStory(candidate.story, story))?.view;
        return publishStoryCommit(open && !open.isDestroyed && open.state.doc.eq(commit.transaction.before) ? open : null, commit);
      }
    });
    publicOperations = { session, executor };
    return executor;
  };
  const anonymization = createAnonymizationHighlights();
  const anonymizationSources = () => {
    if (editorSession.type !== "canonical")
      return [];
    const session = editorSession.session;
    return documentStories(readModel(session.document)).flatMap((story) => {
      const projected = story === OP_STORIES.MAIN ? session.projection : session.projectStory(story).unwrapOr(null);
      if (projected === null)
        return [];
      return [
        {
          story,
          doc: projected.doc,
          addressAt: (position) => projected.addressAt(position).unwrapOr(null)
        }
      ];
    });
  };
  const api = createHiddenEditorApi({
    getView: () => view,
    getDocumentContext: () => editorSession.type === "refused" ? null : deps.getDocumentContext(),
    getCanonicalComments: () => editorSession.type === "canonical" ? editorSession.session.getCommittedComments() : null,
    getCanonicalCommittedVersion: () => editorSession.type === "canonical" ? `${canonicalSessionEpoch}:${editorSession.session.version}` : null,
    isCanonicalSaveCurrent: (version) => editorSession.type === "canonical" && !editorSession.session.isComposing && editorSession.session.version === version,
    markCanonicalSaved: (version, saved) => {
      if (editorSession.type !== "canonical")
        return;
      const { session } = editorSession;
      canonicalSaved = { session, version };
      if (saved?.path !== "selective" || !session.beginSaveBaseline(version))
        return;
      parseDocx(saved.buffer.slice(0), { preloadFonts: false }).then((reopened) => session.completeSaveBaseline(version, reopened), () => false);
    },
    hasCanonicalPendingChanges: () => {
      if (editorSession.type !== "canonical")
        return null;
      const { session } = editorSession;
      return canonicalSaved?.session !== session || session.version !== canonicalSaved.version;
    },
    captureCanonicalSave: () => editorSession.type === "canonical" ? editorSession.session.captureSaveSnapshot() : null,
    getCanonicalDocument: () => editorSession.type === "canonical" ? editorSession.session.document : null,
    autocomplete: autocompleteApi,
    insertField,
    updateFields,
    getAnonymizationHighlights: () => anonymization.read(deps.getAnonymizationTerms?.() ?? NO_ANONYMIZATION_TERMS, anonymizationSources),
    canonicalEditorPositionAt: (position) => {
      if (editorSession.type !== "canonical")
        return;
      if (editorSession.session.isComposing)
        return null;
      const shown = editorSession.session.projection.positionAt(position);
      return shown.isOk() ? shown.value : null;
    },
    setCanonicalMode: (mode) => {
      if (editorSession.type !== "canonical")
        return false;
      modeOverride = mode;
      syncCanonicalMode();
      return true;
    },
    resolveCanonicalRevisions: (revisionIds, resolution) => {
      if (!view || deps.getReadOnly() || editorSession.type !== "canonical")
        return false;
      const prepared = editorSession.session.prepareResolve(view.state, {
        revisionIds,
        resolution
      });
      if (prepared.isErr()) {
        if (prepared.error.reason !== "noChange")
          refuse(prepared.error.message, prepared.error.ground);
        return false;
      }
      const published = publishCommit(prepared.value);
      if (prepared.value.lockHeld !== undefined)
        refuse(`Revisions ${prepared.value.lockHeld.join(", ")} stay pending: resolving them changes a locked content control.`, { rule: CANONICAL_RULE.contentControlLock });
      return published;
    },
    resolveCanonicalSuggestion: (suggestionId, resolution, author) => {
      if (!view || deps.getReadOnly() || editorSession.type !== "canonical")
        return false;
      const prepared = editorSession.session.prepareSuggestion(view.state, {
        suggestionId,
        resolution,
        author,
        date: new Date().toISOString()
      });
      if (prepared.isErr()) {
        if (prepared.error.reason !== "noChange")
          refuse(prepared.error.message, prepared.error.ground);
        return false;
      }
      return publishCommit(prepared.value);
    },
    executeCanonicalCommand,
    getCanonicalHistory: () => editorSession.type === "canonical" ? {
      undo: () => history("undo"),
      redo: () => history("redo"),
      canUndo: () => editorSession.type === "canonical" && editorSession.session.canUndo,
      canRedo: () => editorSession.type === "canonical" && editorSession.session.canRedo
    } : null,
    canonicalOperations: {
      applyCanonicalSectionProperties: (patch) => {
        ensureView();
        const fail = (message, ground) => {
          refuse(message, ground);
          return { status: "refused", ground, message };
        };
        if (editorSession.type !== "canonical")
          return fail(editorSession.type === "refused" ? editorSession.reason : "The document is not ready for section changes.", { condition: CANONICAL_CONDITION.notReady });
        if (!view || deps.getReadOnly() || isDestroying)
          return fail("The document is not editable.", {
            condition: CANONICAL_CONDITION.notEditable
          });
        const session = editorSession.session;
        if (session.isComposing)
          return fail("Section properties cannot change during composition.", {
            condition: CANONICAL_CONDITION.composing
          });
        const prepared = session.prepareOperations(view.state, [
          createCanonicalSectionPropertiesOperation(readModel(session.document), patch)
        ]);
        if (prepared.isErr())
          return fail(prepared.error.message, prepared.error.ground);
        let failure = {
          message: "The section projection could not publish.",
          ground: { condition: CANONICAL_CONDITION.notReady }
        };
        if (!publishCommit(prepared.value, (message, ground) => {
          failure = { message, ground: ground ?? failure.ground };
        }))
          return fail(failure.message, failure.ground);
        return { status: "applied", version: session.version };
      },
      applyCanonicalComment: (request) => {
        ensureView();
        const fail = (message, ground, retry = "never") => {
          if (retry === "never")
            refuse(message, ground);
          return { status: "refused", ground, message, retry };
        };
        if (editorSession.type !== "canonical")
          return fail(editorSession.type === "refused" ? editorSession.reason : "The document is not ready for comment changes.", { condition: CANONICAL_CONDITION.notReady });
        if (!view || deps.getReadOnly())
          return fail("The document is not editable.", {
            condition: CANONICAL_CONDITION.notEditable
          });
        const session = editorSession.session;
        if (session.isComposing)
          return fail("Comments cannot change during composition.", { condition: CANONICAL_CONDITION.composing }, "afterComposition");
        let command;
        if (request.type === "create") {
          const id = freshCommentId(readModel(session.document), session.idLease);
          if (id.isErr())
            return fail("No comment id is free.", {
              condition: CANONICAL_CONDITION.idSpace
            });
          let anchor;
          switch (request.anchor.kind) {
            case "selection": {
              const projection = session.projectStory(request.anchor.story);
              if (projection.isErr())
                return fail(projection.error.message, projection.error.ground);
              const { doc } = projection.value;
              const textEdge = (position, bias) => {
                if (position < 0 || position > doc.content.size)
                  return position;
                const resolved = doc.resolve(position);
                if (resolved.parent.isTextblock)
                  return position;
                const found = PMSelection.findFrom(resolved, bias, true);
                if (found === null)
                  return position;
                return bias > 0 ? found.from : found.to;
              };
              const collapsed = request.anchor.from === request.anchor.to;
              const from = projection.value.addressAt(collapsed ? request.anchor.from : textEdge(request.anchor.from, 1));
              const to = projection.value.addressAt(collapsed ? request.anchor.to : textEdge(request.anchor.to, -1));
              if (from.isErr())
                return fail(from.error.message, from.error.ground);
              if (to.isErr())
                return fail(to.error.message, to.error.ground);
              anchor = request.anchor.from === request.anchor.to ? { kind: "point", at: from.value } : { kind: "range", from: from.value, to: to.value };
              break;
            }
            case "reply":
              anchor = { kind: "reply", parentId: request.anchor.parentId };
              break;
            case "revision":
              anchor = {
                kind: "revision",
                story: request.anchor.story,
                revisionId: request.anchor.revisionId
              };
              break;
            default: {
              const unreachable = request.anchor;
              return unreachable;
            }
          }
          command = {
            type: "create",
            anchor,
            comment: {
              id: id.value,
              author: request.author,
              done: false,
              date: request.date ?? new Date().toISOString(),
              content: canonicalCommentBody(readModel(session.document), request.text, session.idLease)
            }
          };
        } else
          command = request;
        const compiled = compileCanonicalComments({
          document: readModel(session.document),
          command,
          idLease: session.idLease
        });
        if (compiled.isErr())
          return fail(compiled.error.message, compiled.error.ground);
        if (compiled.value.ops.length > 0) {
          const prepared = session.prepareOperations(view.state, compiled.value.ops);
          if (prepared.isErr())
            return fail(prepared.error.message, prepared.error.ground);
          let failure = {
            message: "The comment projection could not publish.",
            ground: { condition: CANONICAL_CONDITION.notReady }
          };
          if (!publishCommit(prepared.value, (message, ground) => {
            failure = { message, ground: ground ?? failure.ground };
          }))
            return fail(failure.message, failure.ground);
        }
        return {
          status: "applied",
          comments: session.getCommittedComments(),
          ...compiled.value.commentId === undefined ? {} : { commentId: compiled.value.commentId }
        };
      },
      applyCanonicalDocumentOperations: (options) => {
        ensureView();
        return getPublicOperations()?.apply(options) ?? null;
      },
      undoCanonicalDocumentOperations: (handle) => getPublicOperations()?.undo(handle) ?? null,
      updateCanonicalInputLifecycle: (action) => {
        if (editorSession.type !== "canonical")
          return false;
        switch (action) {
          case "beginComposition":
            return canonicalInputLifecycle.beginComposition();
          case "endComposition":
            canonicalInputLifecycle.endComposition();
            return true;
          case "breakUndoGroup":
            canonicalInputLifecycle.breakUndoGroup();
            return true;
        }
      },
      getCanonicalStorySelection: (story) => {
        if (editorSession.type !== "canonical" || story === OP_STORIES.MAIN)
          return null;
        const session = editorSession.session;
        const selection = session.storySelection(story);
        if (selection?.type !== "text")
          return null;
        const projection = session.projectStory(story);
        if (projection.isErr())
          return null;
        const anchor = projection.value.positionAt(selection.anchor);
        const head = projection.value.positionAt(selection.head);
        return anchor.isOk() && head.isOk() ? { anchor: anchor.value, head: head.value } : null;
      },
      applyCanonicalStoryHistory: ({
        view: storyView,
        story,
        direction,
        shortcut
      }) => {
        if (shortcut === true && !editorOwnsHistoryShortcuts())
          return false;
        if (story === OP_STORIES.MAIN && storyView === view)
          return history(direction);
        if (!view || editorSession.type !== "canonical" || deps.getReadOnly())
          return false;
        syncCanonicalMode();
        const session = editorSession.session;
        if (direction === "undo" ? !session.canUndo : !session.canRedo)
          return false;
        const prepared = direction === "undo" ? session.prepareUndo(storyView.state, story) : session.prepareRedo(storyView.state, story);
        if (prepared.isErr()) {
          refuse(prepared.error.message, prepared.error.ground);
          return false;
        }
        return publishStoryCommit(storyView, prepared.value);
      },
      applyCanonicalOperations: (ops) => {
        ensureView();
        if (!view || editorSession.type !== "canonical" || deps.getReadOnly())
          return false;
        const prepared = editorSession.session.prepareOperations(view.state, ops);
        if (prepared.isErr()) {
          refuse(prepared.error.message, prepared.error.ground);
          return false;
        }
        return publishCommit(prepared.value);
      },
      getCanonicalStoryProjection: (story) => {
        if (editorSession.type !== "canonical" || editorSession.session.isComposing)
          return null;
        const result = editorSession.session.projectStory(story);
        if (result.isErr()) {
          refuse(result.error.message, result.error.ground);
          return null;
        }
        return result.value.doc;
      },
      noteCanonicalStoryView: ({ story, view: storyView }) => {
        if (story === OP_STORIES.MAIN)
          return;
        const index = storyViews.findIndex((candidate) => sameStory(candidate.story, story));
        if (index >= 0)
          storyViews.splice(index, 1);
        storyViews.push({ story, view: storyView });
        if (editorSession.type === "canonical")
          editorSession.session.recordStorySelection(storyView.state, story);
      },
      applyCanonicalStoryStructure: ({ view: storyView, story, type }) => {
        if (!view || editorSession.type !== "canonical" || deps.getReadOnly())
          return false;
        syncCanonicalMode();
        const session = editorSession.session;
        if (type === "nextCell" || type === "previousCell") {
          const dispatch = (transaction) => storyView.dispatch(transaction);
          const move = type === "nextCell" ? goToNextCell() : goToPrevCell();
          if (move(storyView.state, dispatch))
            return true;
          if (type === "previousCell")
            return false;
          const target = addedRowTarget(storyView.state);
          const addRow = deps.getExtensionManager()?.getCommand("addRowBelow")?.();
          const rowIntents = addRow === undefined || target === undefined ? undefined : getCanonicalCommandIntents(addRow, storyView.state);
          if (rowIntents === undefined || target === undefined) {
            refuse("Adding a table row is unavailable.", {
              condition: CANONICAL_CONDITION.invalidRequest
            });
            return false;
          }
          const added = prepareCanonicalCommands(session, storyView.state, rowIntents, story);
          if (added.isErr()) {
            if (added.error.reason !== "noChange")
              refuse(added.error.message, added.error.ground);
            return false;
          }
          if (!publishStoryCommit(storyView, added.value))
            return false;
          goToRowStart(target)(storyView.state, dispatch);
          return true;
        }
        let prepared;
        if (type === "deleteTable") {
          const command = deps.getExtensionManager()?.getCommand("deleteTable")?.();
          const intents = command === undefined ? undefined : getCanonicalCommandIntents(command, storyView.state);
          if (intents === undefined) {
            refuse("Deleting the table is unavailable.", {
              condition: CANONICAL_CONDITION.invalidRequest
            });
            return false;
          }
          prepared = prepareCanonicalCommands(session, storyView.state, intents, story);
        } else
          prepared = prepareCanonicalStructure(session, storyView.state, story, type);
        if (prepared.isErr()) {
          if (prepared.error.reason !== "noChange")
            refuse(prepared.error.message, prepared.error.ground);
          return false;
        }
        return publishStoryCommit(storyView, prepared.value);
      },
      cutCanonicalStory: ({ view: storyView, story, event }) => cutCanonical(storyView, event, story),
      pasteCanonicalStory: ({ view: storyView, story, event, slice }) => {
        if (!view || editorSession.type !== "canonical")
          return false;
        if (deps.getReadOnly()) {
          deps.onReadOnlyEditAttempt();
          return true;
        }
        return pasteClipboard(storyView, event, slice, story);
      },
      replaceCanonicalStoryText: ({ view: storyView, story, intent }) => {
        if (!view || editorSession.type !== "canonical" || deps.getReadOnly())
          return false;
        syncCanonicalMode();
        const session = editorSession.session;
        const prepared = session.prepareReplace(storyView.state, {
          ...intent,
          story
        });
        if (prepared.isErr()) {
          refuse(prepared.error.message, prepared.error.ground);
          return false;
        }
        return publishStoryCommit(storyView, prepared.value);
      }
    },
    isDestroying: () => isDestroying,
    ensureView,
    isViewRequested
  });
  return {
    ensureView,
    retryViewCreation,
    isViewRequested,
    destroyView,
    syncExternalDocument,
    syncEditable,
    getView: () => view,
    isInitialized: () => isInitialized,
    api,
    readCanonicalDocument: () => editorSession.type === "canonical" ? editorSession.session.document : null,
    isCanonicalComposing: () => editorSession.type === "canonical" && editorSession.session.isComposing,
    refreshFonts: () => {
      const markViews = editingMarkViews(deps.getDocument());
      if (!view || view.isDestroyed || view.composing)
        return;
      view.setProps({ nodeViews: {}, markViews });
    }
  };
};
export {
  CanonicalSessionRefusalError,
  createHiddenEditorClipboardHandlers,
  createHiddenEditorManager,
  createHiddenEditorState
};
