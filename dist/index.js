import {
  __MEMO_CACHE_SENTINEL,
  __EARLY_RETURN_SENTINEL,
  cn,
  FolioUIOverridesProvider,
  FolioButton,
  FolioOutlineRail,
  preloadDefaultPrimitives,
  AlertCircleIcon,
  AlertTriangleIcon,
  ClipboardCopyIcon,
  FileIcon,
  GlobeIcon,
  InfoIcon,
  LinkIcon,
  PanelLeftOpenIcon,
  PencilIcon,
  SquarePenIcon,
  TypeIcon,
  UnlinkIcon,
  XIcon,
  FolioUIProvider2
} from "./chunk-39rhr2fe.js";
import {
  containedHandler,
  useDrawerFocus,
  PanelScrim,
  toast,
  ZoomControl2,
  FormattingBar2
} from "./chunk-mcprcw2g.js";

// src/components/DocxEditor.tsx
import {
  forwardRef as forwardRef6,
  lazy as lazy3,
  Suspense as Suspense3,
  useCallback as useCallback24,
  useEffect as useEffect16,
  useEffectEvent as useEffectEvent4,
  useImperativeHandle as useImperativeHandle6,
  useLayoutEffect as useLayoutEffect12,
  useMemo as useMemo11,
  useRef as useRef19,
  useState as useState20
} from "react";
import { useTranslations as useTranslations7 } from "use-intl";
import {
  assertSupportedFolioDocumentOperationVersion,
  createFolioAIEditSnapshot as createFolioAIEditSnapshot2,
  createPendingSuggestionSourceSnapshot,
  FOLIO_DOCUMENT_OPERATION_CONTRACT_VERSION,
  FolioPendingSuggestionRegistry,
  getCommentAnchorsFromDoc,
  getFolioDocumentOperationIssues,
  getTrackedChangesFromDoc
} from "@stll/folio-core/ai-edits";
import {
  clampRangeToDocSize,
  resolveFolioAIBlockRange,
  resolveFolioAITextRange,
  resolvePassageRange
} from "@stll/folio-core/ai-edits/blockRange";
import {
  resolveActiveEditorStory as resolveActiveEditorStory2
} from "@stll/folio-core/controller/activeEditorStory";
import { NO_ANONYMIZATION_HIGHLIGHTS as NO_ANONYMIZATION_HIGHLIGHTS2 } from "@stll/folio-core/controller/anonymizationHighlights";
import { afterCanonicalCompositionSettles as afterCanonicalCompositionSettles2 } from "@stll/folio-core/controller/canonicalInputTimer";
import {
  canonicalReviewHeldRevisionIds,
  resolveCanonicalReviewRange
} from "@stll/folio-core/controller/canonicalReview";
import { DOCUMENT_CHANGE_NOTIFY_DELAY_MS as DOCUMENT_CHANGE_NOTIFY_DELAY_MS2 } from "@stll/folio-core/controller/documentChangeNotification";
import {
  FOLIO_DOCX_SERIALIZATION_MODE,
  OP_STORIES
} from "@stll/folio-core/controller/folioEditor";
import {
  delegateAutocomplete,
  NO_AUTOCOMPLETE
} from "@stll/folio-core/controller/hiddenEditorApi";
import { CanonicalSessionRefusalError as CanonicalSessionRefusalError2 } from "@stll/folio-core/controller/hiddenEditorManager";
import { cloneDocumentWithParagraphPropertySources as cloneDocumentWithParagraphPropertySources2 } from "@stll/folio-core/docx/document-clone";
import { getCachedNumberingMap } from "@stll/folio-core/docx/numberingParser";
import { findPageNumberAtEditorPosition } from "@stll/folio-core/layout-engine/pmPageIndex";
import {
  DEFAULT_KEYBOARD_SHORTCUT_SCOPE as DEFAULT_KEYBOARD_SHORTCUT_SCOPE2,
  historyShortcutOwner
} from "@stll/folio-core/managers/editorShortcuts";
import { scrollEditorTo as scrollEditorTo3 } from "@stll/folio-core/paged-layout/editorScrollRoot";
import { getPageTextFromLayout } from "@stll/folio-core/paged-layout/pageText";
import { getPageSize as getPageSize2 } from "@stll/folio-core/paged-layout/sectionGeometry";
import {
  applyFormatMarks,
  applyStyle,
  captureFormatMarks,
  clearFormatting,
  clearTextColor,
  continueNumbering,
  createStyleResolver,
  decreaseIndent,
  decreaseListLevel,
  extractSelectionState,
  getDocumentBuiltInStyles,
  getSelectedText,
  getTableContext,
  increaseIndent,
  increaseListLevel,
  restartNumbering,
  setAlignment,
  setFontFamily,
  setFontSize,
  setHighlight,
  setLineSpacing,
  setLtr,
  setNumberingValue,
  setRtl,
  setTableProperties,
  setTextColor,
  TextSelection as TextSelection2,
  toggleBidi,
  toggleBold,
  toggleBulletList,
  toggleItalic,
  toggleNumberedList,
  toggleStrike,
  toggleSubscript,
  toggleSuperscript,
  toggleUnderline
} from "@stll/folio-core/prosemirror";
import { expectTableAttrs } from "@stll/folio-core/prosemirror/attrs";
import {
  blockSdtAttrsToSdtProperties,
  findBlockSdtMatch,
  findBlockSdtMatches,
  removeContentControlTr,
  setContentControlContentTr,
  setContentControlValueTr
} from "@stll/folio-core/prosemirror/commands/contentControls";
import { setContentControlContentBlocksTr } from "@stll/folio-core/prosemirror/commands/contentControlsBlockFill";
import { insertPageBreak } from "@stll/folio-core/prosemirror/commands/pageBreak";
import {
  buildPlainTextSlice,
  CLIPBOARD_READ_ERROR_EVENT,
  pastePlainTextSlice
} from "@stll/folio-core/prosemirror/commands/pastePlainText";
import { replaceRangeText } from "@stll/folio-core/prosemirror/commands/replaceRangeText";
import {
  applyRulerParagraphEdit
} from "@stll/folio-core/prosemirror/commands/rulerParagraph";
import {
  executeEditorCommand as executeEditorCommand2,
  executeFirstEditorCommand
} from "@stll/folio-core/prosemirror/executeEditorCommand";
import { ExtensionManager } from "@stll/folio-core/prosemirror/extensions/ExtensionManager";
import { createStarterKit } from "@stll/folio-core/prosemirror/extensions/StarterKit";
import { projectMarkupView as projectMarkupView2 } from "@stll/folio-core/prosemirror/markupViewProjection";
import { createAICitationDecorationsPlugin } from "@stll/folio-core/prosemirror/plugins/aiCitationDecorations";
import { createAISuggestionDecorationsPlugin } from "@stll/folio-core/prosemirror/plugins/aiSuggestionDecorations";
import { createTemplateDirectivesPlugin } from "@stll/folio-core/prosemirror/plugins/templateDirectives";
import { createTemplatePreviewValuesPlugin } from "@stll/folio-core/prosemirror/plugins/templatePreviewValues";
import { templateSlashMenuPlugin } from "@stll/folio-core/prosemirror/plugins/templateSlashMenu";
import {
  findChangeAtPosition as findChangeAtPosition2,
  findNextChange,
  findPreviousChange
} from "@stll/folio-core/prosemirror/projectionReview";
import { findAIEditRevisionRange } from "@stll/folio-core/prosemirror/revisionRangeQueries";
import { selectionBounds } from "@stll/folio-core/prosemirror/selectionBounds";
import {
  findSuggestionRange,
  getSuggestions
} from "@stll/folio-core/prosemirror/suggestionQueries";
import { getFolioParaIdFromBlockId } from "@stll/folio-core/types/block-id";
import {
  CANONICAL_CONDITION,
  canonicalRefusalNotice
} from "@stll/folio-core/types/canonicalCapabilities";
import {
  readModel as readModel5,
  writableCopy
} from "@stll/folio-core/types/documentModel";
import { resolveColor } from "@stll/folio-core/utils/colorResolver";
import { queryHtmlElement as queryHtmlElement2 } from "@stll/folio-core/utils/domGuards";
import { onFontsLoaded } from "@stll/folio-core/utils/fontLoader";
import { collectHeadings } from "@stll/folio-core/utils/headingCollector";
import {
  DEFAULT_OUTLINE_DEPTH,
  filterHeadingsByDepth
} from "@stll/folio-core/utils/outlineDepth";
import { resolveOutlineHeadings } from "@stll/folio-core/utils/outlineHeadings";
import { paintedStartSelector } from "@stll/folio-core/utils/paintedPositions";
import { HORIZONTAL_RULER_HEIGHT_PX } from "@stll/folio-core/utils/rulerControl";
import { readBlobText } from "@stll/folio-core/utils/textEncoding";
import {
  pointsToHalfPoints as pointsToHalfPoints2,
  twipsToPixels as twipsToPixels2
} from "@stll/folio-core/utils/units";

// src/hooks/keepEqual.ts
import {
  useCallback,
  useState
} from "react";
const isPlainObject = (value) => {
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};
const structurallyEqual = (left, right) => {
  if (Object.is(left, right))
    return true;
  if (typeof left !== "object" || typeof right !== "object" || left === null || right === null)
    return false;
  if (Array.isArray(left) || Array.isArray(right)) {
    if (!Array.isArray(left) || !Array.isArray(right))
      return false;
    return left.length === right.length && left.every((item, index) => structurallyEqual(item, right[index]));
  }
  if (left instanceof Map || right instanceof Map) {
    if (!(left instanceof Map) || !(right instanceof Map))
      return false;
    if (left.size !== right.size)
      return false;
    for (const [key, value] of left) {
      if (!right.has(key) || !structurallyEqual(value, right.get(key)))
        return false;
    }
    return true;
  }
  if (left instanceof Set || right instanceof Set) {
    if (!(left instanceof Set) || !(right instanceof Set))
      return false;
    if (left.size !== right.size)
      return false;
    for (const value of left)
      if (!right.has(value))
        return false;
    return true;
  }
  if (!isPlainObject(left) || !isPlainObject(right))
    return false;
  const leftKeys = Object.keys(left);
  const rightKeys = Object.keys(right);
  return leftKeys.length === rightKeys.length && leftKeys.every((key) => Object.hasOwn(right, key) && structurallyEqual(Reflect.get(left, key), Reflect.get(right, key)));
};
function keepEqual(previous, next) {
  const resolved = typeof next === "function" ? next(previous) : next;
  return structurallyEqual(previous, resolved) ? previous : resolved;
}
function useEqualState(initial) {
  const [value, setValue] = useState(initial);
  const setIfChanged = useCallback((next) => setValue((previous) => keepEqual(previous, next)), []);
  return [value, setIfChanged];
}

// src/hooks/useHistory.ts
import {
  useCallback as useCallback2,
  useEffect,
  useLayoutEffect,
  useRef,
  useState as useState2,
  useSyncExternalStore
} from "react";
import {
  classifyHistoryShortcut,
  HistoryManager
} from "@stll/folio-core/managers/HistoryManager";
function useHistory(initialState, options = {}) {
  const {
    maxEntries = 100,
    groupingInterval = 500,
    enableKeyboardShortcuts = true,
    isEqual,
    onUndo,
    onRedo,
    containerRef
  } = options;
  const [manager] = useState2(() => new HistoryManager(initialState, {
    maxEntries,
    groupingInterval,
    ...isEqual ? { isEqual } : {}
  }));
  const snapshot = useSyncExternalStore(manager.subscribe, manager.getSnapshot);
  const onUndoRef = useRef(onUndo);
  useLayoutEffect(() => {
    onUndoRef.current = onUndo;
  });
  const onRedoRef = useRef(onRedo);
  useLayoutEffect(() => {
    onRedoRef.current = onRedo;
  });
  const initialStateRef = useRef(initialState);
  useLayoutEffect(() => {
    initialStateRef.current = initialState;
  });
  const [api] = useState2(() => {
    const settleUndoRedo = () => {
      setTimeout(() => manager.endUndoRedo(), 0);
    };
    const undo = () => {
      const result = manager.undo();
      if (result !== undefined) {
        settleUndoRedo();
        onUndoRef.current?.(result);
      }
      return result;
    };
    const redo = () => {
      const result = manager.redo();
      if (result !== undefined) {
        settleUndoRedo();
        onRedoRef.current?.(result);
      }
      return result;
    };
    return {
      push: (newState, description) => manager.push(newState, description),
      undo,
      redo,
      clear: () => manager.clear(),
      reset: (newInitialState) => manager.reset(newInitialState ?? initialStateRef.current),
      getUndoStack: () => manager.getUndoStack(),
      getRedoStack: () => manager.getRedoStack(),
      transformAll: (fn) => manager.transformAll(fn)
    };
  });
  useEffect(() => {
    if (!enableKeyboardShortcuts) {
      return;
    }
    const handleKeyDown = (event) => {
      const shortcut = classifyHistoryShortcut(event);
      if (!shortcut) {
        return;
      }
      event.preventDefault();
      if (shortcut === "undo") {
        api.undo();
      } else {
        api.redo();
      }
    };
    const target = containerRef?.current || document;
    target.addEventListener("keydown", handleKeyDown);
    return () => {
      target.removeEventListener("keydown", handleKeyDown);
    };
  }, [enableKeyboardShortcuts, containerRef, api]);
  return {
    state: snapshot.state,
    canUndo: snapshot.canUndo,
    canRedo: snapshot.canRedo,
    undoCount: snapshot.undoCount,
    redoCount: snapshot.redoCount,
    ...api
  };
}
function useDocumentHistory(document2, options = {}) {
  const isEqual = useCallback2((a, b) => {
    if (a === b) {
      return true;
    }
    const aPackage = a?.package;
    const bPackage = b?.package;
    if (!aPackage || !bPackage) {
      return aPackage === bPackage;
    }
    if (aPackage.document !== bPackage.document) {
      return false;
    }
    if (aPackage.headers !== bPackage.headers) {
      return false;
    }
    if (aPackage.footers !== bPackage.footers) {
      return false;
    }
    return true;
  }, []);
  return useHistory(document2, { ...options, isEqual });
}

// src/hooks/useTableSelection.ts
import { useCallback as useCallback3, useMemo, useSyncExternalStore as useSyncExternalStore2 } from "react";
import {
  TableSelectionManager
} from "@stll/folio-core/managers/TableSelectionManager";
function useTableSelection({
  document: doc,
  onChange,
  onSelectionChange
}) {
  const manager = useMemo(() => new TableSelectionManager, []);
  const state = useSyncExternalStore2(manager.subscribe, manager.getSnapshot);
  const handleCellClick = useCallback3((tableIndex, rowIndex, columnIndex) => {
    if (!doc) {
      return;
    }
    const context = manager.selectCell(doc, {
      tableIndex,
      rowIndex,
      columnIndex
    });
    if (context) {
      onSelectionChange?.(context);
    }
  }, [doc, manager, onSelectionChange]);
  const clearSelection = useCallback3(() => {
    manager.clearSelection();
    onSelectionChange?.(null);
  }, [manager, onSelectionChange]);
  const handleAction = useCallback3((action) => {
    if (!doc) {
      return;
    }
    const result = manager.handleAction(doc, action);
    if (result.type === "noop") {
      return;
    }
    if (result.type === "deleted") {
      onSelectionChange?.(null);
      onChange?.(result.document);
      return;
    }
    onChange?.(result.document);
    onSelectionChange?.(result.context);
  }, [doc, manager, onChange, onSelectionChange]);
  const isCellSelected = useCallback3((tableIndex, rowIndex, columnIndex) => manager.isCellSelected(tableIndex, rowIndex, columnIndex), [manager]);
  return {
    state,
    handleCellClick,
    handleAction,
    clearSelection,
    isCellSelected,
    tableContext: state.context
  };
}

// src/hooks/useWheelZoom.ts
import { useCallback as useCallback4, useEffect as useEffect2, useRef as useRef2, useState as useState3 } from "react";
import {
  DEFAULT_KEYBOARD_SHORTCUT_SCOPE,
  isKeydownInShortcutScope
} from "@stll/folio-core/managers/editorShortcuts";
import { ZOOM_MAX, ZOOM_MIN, ZOOM_STEP } from "@stll/folio-core/utils/zoom";
const NO_SHORTCUT_ROOTS = [];
const DEFAULT_INITIAL_ZOOM = 1;
const DEFAULT_MIN_ZOOM = ZOOM_MIN;
const DEFAULT_MAX_ZOOM = ZOOM_MAX;
const DEFAULT_ZOOM_STEP = ZOOM_STEP;
const WHEEL_ZOOM_SENSITIVITY = 0.003;
const ZOOM_PRESETS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4];
function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
function roundZoom(zoom) {
  return Math.round(zoom * 100) / 100;
}
function useWheelZoom(options = {}) {
  const {
    initialZoom = DEFAULT_INITIAL_ZOOM,
    minZoom = DEFAULT_MIN_ZOOM,
    maxZoom = DEFAULT_MAX_ZOOM,
    zoomStep = DEFAULT_ZOOM_STEP,
    enabled = true,
    containerRef,
    getCurrentZoom,
    onZoomChange,
    keyboardShortcuts = DEFAULT_KEYBOARD_SHORTCUT_SCOPE,
    shortcutRoots = NO_SHORTCUT_ROOTS,
    preventDefault = true
  } = options;
  const [zoom, setZoomState] = useState3(initialZoom);
  const zoomRef = useRef2(zoom);
  useEffect2(() => {
    zoomRef.current = zoom;
  }, [zoom]);
  const readZoom = useCallback4(() => getCurrentZoom?.() ?? zoomRef.current, [getCurrentZoom]);
  const setZoom = useCallback4((newZoom) => {
    const clampedZoom = roundZoom(clamp(newZoom, minZoom, maxZoom));
    if (clampedZoom === readZoom()) {
      return;
    }
    if (!getCurrentZoom) {
      zoomRef.current = clampedZoom;
      setZoomState(clampedZoom);
    }
    onZoomChange?.(clampedZoom);
  }, [minZoom, maxZoom, onZoomChange, getCurrentZoom, readZoom]);
  const zoomIn = useCallback4(() => {
    setZoom(readZoom() + zoomStep);
  }, [zoomStep, setZoom, readZoom]);
  const zoomOut = useCallback4(() => {
    setZoom(readZoom() - zoomStep);
  }, [zoomStep, setZoom, readZoom]);
  const resetZoom = useCallback4(() => {
    setZoom(initialZoom);
  }, [initialZoom, setZoom]);
  const zoomTo100 = useCallback4(() => {
    setZoom(1);
  }, [setZoom]);
  const zoomToFit = useCallback4((containerWidth, contentWidth) => {
    if (contentWidth > 0) {
      const fitZoom = containerWidth / contentWidth;
      setZoom(fitZoom);
    }
  }, [setZoom]);
  const handleWheel = useCallback4((event) => {
    if (!enabled) {
      return;
    }
    const isCtrlOrMeta = event.ctrlKey || event.metaKey;
    if (!isCtrlOrMeta) {
      return;
    }
    if (preventDefault) {
      event.preventDefault();
    }
    const delta = event.deltaY;
    if (delta !== 0) {
      setZoom(readZoom() * Math.exp(-delta * WHEEL_ZOOM_SENSITIVITY));
    }
  }, [enabled, preventDefault, setZoom, readZoom]);
  const handleKeyDown = useCallback4((event) => {
    const inScope = isKeydownInShortcutScope(event, {
      scope: keyboardShortcuts,
      roots: shortcutRoots.map((root) => root.current)
    });
    if (!enabled || !inScope) {
      return;
    }
    const isCtrlOrMeta = event.ctrlKey || event.metaKey;
    if (!isCtrlOrMeta) {
      return;
    }
    if (event.key === "0") {
      event.preventDefault();
      zoomTo100();
      return;
    }
    if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      zoomIn();
      return;
    }
    if (event.key === "-") {
      event.preventDefault();
      zoomOut();
      return;
    }
  }, [enabled, keyboardShortcuts, shortcutRoots, zoomIn, zoomOut, zoomTo100]);
  useEffect2(() => {
    const container = containerRef?.current;
    if (!enabled || !container) {
      return;
    }
    container.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      container.removeEventListener("wheel", handleWheel);
    };
  }, [enabled, containerRef, handleWheel]);
  useEffect2(() => {
    if (!enabled || keyboardShortcuts === "none") {
      return;
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [enabled, keyboardShortcuts, handleKeyDown]);
  const currentZoom = getCurrentZoom ? getCurrentZoom() : zoom;
  return {
    zoom: currentZoom,
    setZoom,
    zoomIn,
    zoomOut,
    resetZoom,
    zoomTo100,
    zoomToFit,
    isMinZoom: currentZoom <= minZoom,
    isMaxZoom: currentZoom >= maxZoom,
    zoomPercent: Math.round(currentZoom * 100),
    handleWheel,
    handleKeyDown
  };
}
function formatZoom(zoom) {
  return `${Math.round(zoom * 100)}%`;
}
function parseZoom(zoomString) {
  const match = zoomString.match(/(\d+(\.\d+)?)/);
  if (match) {
    const value = Number.parseFloat(match[1]);
    if (!Number.isNaN(value)) {
      return value / 100;
    }
  }
  return null;
}
function clampZoom(zoom, minZoom = DEFAULT_MIN_ZOOM, maxZoom = DEFAULT_MAX_ZOOM) {
  return roundZoom(clamp(zoom, minZoom, maxZoom));
}

// src/paged-editor/PagedEditor.tsx
import {
  forwardRef as forwardRef4,
  lazy,
  Suspense,
  useCallback as useCallback8,
  useEffect as useEffect7,
  useImperativeHandle as useImperativeHandle4,
  useLayoutEffect as useLayoutEffect4,
  useMemo as useMemo4,
  useRef as useRef9,
  useState as useState5
} from "react";
import { createPortal } from "react-dom";
import { panic } from "better-result";
import { NodeSelection, TextSelection } from "prosemirror-state";
import { CellSelection } from "prosemirror-tables";
import { createFolioAIEditSnapshot } from "@stll/folio-core/ai-edits/snapshot";
import { resolveActiveEditorStory } from "@stll/folio-core/controller/activeEditorStory";
import {
  NO_ANONYMIZATION_HIGHLIGHTS
} from "@stll/folio-core/controller/anonymizationHighlights";
import {
  IDLE_AUTOCOMPLETE
} from "@stll/folio-core/controller/autocompleteSuggestion";
import { afterCanonicalCompositionSettles } from "@stll/folio-core/controller/canonicalInputTimer";
import { paintCommittedLine } from "@stll/folio-core/controller/committedLinePaint";
import { createDisplayListPainterLoader } from "@stll/folio-core/controller/deferredDisplayListPainter";
import { DOCUMENT_CHANGE_NOTIFY_DELAY_MS } from "@stll/folio-core/controller/documentChangeNotification";
import { createFolioEditor } from "@stll/folio-core/controller/folioEditor";
import { createFolioEditorEmitter } from "@stll/folio-core/controller/folioEditorEvents";
import {
  readFontSetSignature,
  waitForInitialLayoutFonts,
  watchLayoutFontLoads
} from "@stll/folio-core/controller/fontReadiness";
import { CanonicalSessionRefusalError } from "@stll/folio-core/controller/hiddenEditorManager";
import { createHyphenationReadiness } from "@stll/folio-core/controller/hyphenationReadiness";
import { createLatestRequestGate } from "@stll/folio-core/controller/latestRequestGate";
import { runLayoutPipelineWithPainter as runLayoutPipelineCompute } from "@stll/folio-core/controller/layoutPipelineExecution";
import {
  browserClock,
  createLayoutScheduler,
  TRANSACTION_LAYOUT_TIMING
} from "@stll/folio-core/controller/layoutScheduler";
import { createLayoutSession } from "@stll/folio-core/controller/layoutSession";
import {
  PAGE_RENDERER
} from "@stll/folio-core/display-list/editor/pageRenderer";
import { cloneDocumentWithParagraphPropertySources } from "@stll/folio-core/docx/document-clone";
import { getFootnoteText } from "@stll/folio-core/docx/storyPlainText";
import { FontFaceLifecycle } from "@stll/folio-core/fonts/FontFaceLifecycle";
import {
  convertHeaderFooterPmDocToContent,
  convertHeaderFooterToContent
} from "@stll/folio-core/layout-bridge/convert/headerFooterLayout";
import { templatePreviewDirtyRange } from "@stll/folio-core/layout-bridge/convert/templatePreviewFlow";
import {
  clickToPositionDom,
  getCaretPositionFromDom,
  getSelectionRectsFromDom,
  visibleSelectionPages
} from "@stll/folio-core/layout-bridge/dom/clickToPositionDom";
import { findBodyPmAnchor } from "@stll/folio-core/layout-bridge/dom/findBodyPmSpans";
import {
  clickToPositionInHfSlot,
  findHfSlotForTarget,
  findHfSlotKindForTarget
} from "@stll/folio-core/layout-bridge/dom/findHfPmSpans";
import {
  resetImeCaretAnchor,
  syncImeCaretAnchor
} from "@stll/folio-core/layout-bridge/dom/imeCaretAnchor";
import { findNoteStoryForTarget } from "@stll/folio-core/layout-bridge/dom/noteStoryDom";
import { clickToPosition } from "@stll/folio-core/layout-bridge/engine/clickToPosition";
import {
  getPageTop,
  hitTestFragment,
  hitTestTableCell
} from "@stll/folio-core/layout-bridge/engine/hitTest";
import {
  clearAllCaches,
  resetCanvasContext
} from "@stll/folio-core/layout-bridge/engine/measuring";
import {
  resolveSectionHeaderFooterRefs
} from "@stll/folio-core/layout-engine";
import { recordLayoutPhase } from "@stll/folio-core/layout-engine/layoutInstrumentation";
import {
  LayoutPainter,
  releaseDisplayPageResources,
  tableDevicePixelStyle
} from "@stll/folio-core/layout-painter";
import { findImageElement } from "@stll/folio-core/layout-painter/imageLayout";
import { PAINTER_PAINTED_EVENT } from "@stll/folio-core/layout-painter/renderPage";
import {
  onPaintedLayoutChange,
  readBlockRects
} from "@stll/folio-core/paged-layout/blockGeometry";
import {
  getEditorScrollRoot as getEditorScrollRoot2,
  scrollEditorElementIntoView as scrollEditorElementIntoView2,
  scrollEditorTo
} from "@stll/folio-core/paged-layout/editorScrollRoot";
import { LayoutSelectionGate } from "@stll/folio-core/paged-layout/LayoutSelectionGate";
import {
  flashParagraphFragmentsByParaId
} from "@stll/folio-core/paged-layout/paragraphFlash";
import {
  collectRunFontsAtPmPositions,
  measureDirectiveGutter,
  projectRangesToRects
} from "@stll/folio-core/paged-layout/rangeProjection";
import {
  isReadOnlyEditKey,
  refuseReadOnlyKey
} from "@stll/folio-core/paged-layout/readOnlyEditAttempt";
import { getPageScrollTarget } from "@stll/folio-core/paged-layout/scrollNavigation";
import {
  PAGES_CONTAINER_CLASS,
  scrollPagesToPmPosition
} from "@stll/folio-core/paged-layout/scrollToPmPosition";
import {
  DEFAULT_PAGE_HEIGHT_PX,
  getMargins,
  getPageSize,
  twipsToPixels
} from "@stll/folio-core/paged-layout/sectionGeometry";
import { FOLIO_INPUT_HIDDEN_ATTRIBUTE } from "@stll/folio-core/paged-layout/selectionViewportRect";
import { resizeColumnPair } from "@stll/folio-core/paged-layout/tableColumnResize";
import { tableInsertButtonOffset } from "@stll/folio-core/paged-layout/tableInsertButtonGeometry";
import { executeEditorCommand } from "@stll/folio-core/prosemirror/executeEditorCommand";
import {
  commitImageFloatMove,
  commitImageInlineMove,
  commitImageResize,
  editableImageAt,
  isFloatingImage
} from "@stll/folio-core/prosemirror/imageCommit";
import {
  projectMarkupView,
  visibleCaretPosition
} from "@stll/folio-core/prosemirror/markupViewProjection";
import { aiSuggestionDecorationsKey } from "@stll/folio-core/prosemirror/plugins/aiSuggestionDecorations";
import { templateDirectivesKey } from "@stll/folio-core/prosemirror/plugins/templateDirectives";
import { templatePreviewValuesKey } from "@stll/folio-core/prosemirror/plugins/templatePreviewValues";
import { getTemplateSlashMenu } from "@stll/folio-core/prosemirror/plugins/templateSlashMenu";
import { singletonManager } from "@stll/folio-core/prosemirror/schema";
import {
  clampRowResizeDelta,
  columnResizeCommand,
  MIN_ROW_HEIGHT_TWIPS,
  rightEdgeResizeCommand,
  rowResizeCommand
} from "@stll/folio-core/prosemirror/tableResize";
import { findStartPosForParaId } from "@stll/folio-core/prosemirror/utils/findParagraphByParaId";
import { resolveHeaderFooterSelectionGeometry } from "@stll/folio-core/render-dom/HeaderFooterSelectionOverlay";
import {
  readModel
} from "@stll/folio-core/types/documentModel";
import {
  closestHtmlElement,
  htmlQueryAll,
  queryHtmlElement
} from "@stll/folio-core/utils/domGuards";
import { resolveEffectiveSectionProperties } from "@stll/folio-core/utils/headerFooter";
import {
  readPaintedStart,
  readPaintedTableStart
} from "@stll/folio-core/utils/paintedPositions";

// src/components/HiddenHeaderFooterPMs.tsx
import {
  forwardRef,
  memo,
  useEffect as useEffect3,
  useImperativeHandle,
  useLayoutEffect as useLayoutEffect2,
  useRef as useRef3
} from "react";
import {
  createHeaderFooterEditorManager,
  enumerateDocumentHeaderFooterParts,
  enumerateHeaderFooterParts
} from "@stll/folio-core/controller/headerFooterEditorManager";
import { jsx } from "react/jsx-runtime";
import { c as _c } from "react/compiler-runtime";
const HOST_STYLES = {
  position: "fixed",
  left: -9999,
  top: 0,
  opacity: 0,
  zIndex: -1,
  pointerEvents: "none"
};
const HiddenHeaderFooterPMs = memo(forwardRef(function HiddenHeaderFooterPMs(props, ref) {
  let $ = _c(8);
  let hostRef = useRef3(null);
  let committed = useRef3(props);
  let managerRef = useRef3(null);
  let t0, t1;
  if ($[0] !== props)
    t0 = () => {
      committed.current = props;
      let manager = managerRef.current ?? createHeaderFooterEditorManager({
        getHost: () => hostRef.current,
        getReadOnly: () => committed.current.readOnly ?? false,
        getStyles: () => committed.current.styles,
        getCanonicalApi: () => committed.current.getCanonicalApi?.() ?? null,
        readCanonicalDocument: () => committed.current.readCanonicalDocument(),
        onSessionRefusal: (reason, ground, error) => committed.current.onSessionRefusal?.(reason, ground, error),
        onTransaction: (t2) => {
          let { rId, kind, view, docChanged, selectionChanged } = t2;
          committed.current.onTransaction?.(rId, kind, view, docChanged, selectionChanged);
        }
      });
      managerRef.current = manager;
      manager.sync();
    }, t1 = [
      props
    ], $[0] = props, $[1] = t0, $[2] = t1;
  else
    t0 = $[1], t1 = $[2];
  useLayoutEffect2(t0, t1);
  let t2, t3;
  if ($[3] === __MEMO_CACHE_SENTINEL)
    t2 = () => () => {
      managerRef.current?.destroy();
    }, t3 = [], $[3] = t2, $[4] = t3;
  else
    t2 = $[3], t3 = $[4];
  useEffect3(t2, t3);
  let t4, t5;
  if ($[5] === __MEMO_CACHE_SENTINEL)
    t4 = () => ({
      getHostElement: () => hostRef.current,
      getView: (rId_0) => managerRef.current?.getView(rId_0) ?? null,
      insertPageField: (rId_1, field) => managerRef.current?.insertPageField(rId_1, field) ?? false,
      listSlots: () => managerRef.current?.listSlots() ?? [],
      sync: () => managerRef.current?.sync()
    }), t5 = [], $[5] = t4, $[6] = t5;
  else
    t4 = $[5], t5 = $[6];
  useImperativeHandle(ref, t4, t5);
  let t6;
  if ($[7] === __MEMO_CACHE_SENTINEL)
    t6 = /* @__PURE__ */ jsx("div", {
      ref: hostRef,
      className: "paged-editor__hidden-hf-pm",
      style: HOST_STYLES
    }), $[7] = t6;
  else
    t6 = $[7];
  return t6;
}));
HiddenHeaderFooterPMs.displayName = "HiddenHeaderFooterPMs";

// src/components/NoteStoryEditor.tsx
import {
  forwardRef as forwardRef2,
  useEffect as useEffect4,
  useImperativeHandle as useImperativeHandle2,
  useRef as useRef4,
  useState as useState4
} from "react";
import { useTranslations } from "use-intl";
import {
  createNoteEditorManager
} from "@stll/folio-core/controller/noteEditorManager";
import { jsx as jsx2, jsxs } from "react/jsx-runtime";
import { c as _c2 } from "react/compiler-runtime";
const panelStyle = {
  position: "absolute",
  right: 24,
  bottom: 24,
  width: "min(560px, calc(100% - 48px))",
  maxHeight: "45%",
  overflow: "auto",
  zIndex: 30,
  background: "var(--doc-canvas, #fff)",
  color: "var(--doc-canvas-text, #000)",
  border: "1px solid var(--doc-border, rgba(0, 0, 0, 0.18))",
  borderRadius: 6,
  boxShadow: "0 8px 28px rgba(0, 0, 0, 0.18)"
};
const headerStyle = {
  position: "sticky",
  top: 0,
  zIndex: 1,
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  padding: "8px 12px",
  background: "var(--doc-canvas, #fff)",
  borderBottom: "1px solid var(--doc-border, rgba(0, 0, 0, 0.12))",
  fontSize: 12,
  fontWeight: 600
};
const hostStyle = { padding: "12px 16px", minHeight: 72 };
const NoteStoryEditorComponent = forwardRef2(function NoteStoryEditor(props, ref) {
  let $ = _c2(29);
  let t = useTranslations("folio");
  let hostRef = useRef4(null);
  let committed = useRef4(props);
  let [active, setActive] = useState4(null);
  let managerRef = useRef4(null);
  let t0, t1;
  if ($[0] !== active || $[1] !== props)
    t0 = () => {
      committed.current = props;
      let manager = managerRef.current ?? createNoteEditorManager({
        getHost: () => hostRef.current,
        getStyles: () => committed.current.styles,
        getCanonicalApi: () => committed.current.getCanonicalApi?.() ?? null,
        readCanonicalDocument: () => committed.current.readCanonicalDocument(),
        onSessionRefusal: (reason, ground, error) => committed.current.onSessionRefusal?.(reason, ground, error),
        onTransaction: (t2) => {
          let { docChanged, selectionChanged, view } = t2;
          if (docChanged) {
            let model = committed.current.readCanonicalDocument();
            if (model)
              committed.current.onDocumentChange(model);
          }
          committed.current.onStoryChange(view, docChanged, selectionChanged);
        }
      });
      managerRef.current = manager;
      manager.sync();
      if (active && !manager.getActive()) {
        setActive(null);
        committed.current.onActiveChange(null);
      }
    }, t1 = [
      active,
      props
    ], $[0] = active, $[1] = props, $[2] = t0, $[3] = t1;
  else
    t0 = $[2], t1 = $[3];
  useEffect4(t0, t1);
  let t2, t3;
  if ($[4] === __MEMO_CACHE_SENTINEL)
    t2 = () => () => {
      managerRef.current?.destroy();
    }, t3 = [], $[4] = t2, $[5] = t3;
  else
    t2 = $[4], t3 = $[5];
  useEffect4(t2, t3);
  let t4;
  if ($[6] === __MEMO_CACHE_SENTINEL)
    t4 = () => {
      managerRef.current?.activate(null);
      setActive(null);
      committed.current.onActiveChange(null);
    }, $[6] = t4;
  else
    t4 = $[6];
  let closeEditor = t4;
  let t5;
  if ($[7] === __MEMO_CACHE_SENTINEL)
    t5 = () => ({
      close: closeEditor,
      getActiveView: () => {
        let story = managerRef.current?.getActive();
        return story ? managerRef.current?.getView(story) ?? null : null;
      },
      open: (story_0) => {
        let view_0 = managerRef.current?.activate(story_0);
        if (!view_0) {
          return;
        }
        setActive(story_0);
        committed.current.onActiveChange(story_0);
        requestAnimationFrame(() => view_0.focus());
      },
      sync: () => managerRef.current?.sync()
    }), $[7] = t5;
  else
    t5 = $[7];
  useImperativeHandle2(ref, t5);
  let t6;
  if ($[8] !== active || $[9] !== t)
    t6 = active ? t(active.kind === "footnote" ? "dialogs.footnoteProperties.footnotes" : "dialogs.footnoteProperties.endnotes") : "", $[8] = active, $[9] = t, $[10] = t6;
  else
    t6 = $[10];
  let title = t6;
  const t7 = active ? "block" : "none";
  let t8;
  if ($[11] !== t7)
    t8 = {
      ...panelStyle,
      display: t7
    }, $[11] = t7, $[12] = t8;
  else
    t8 = $[12];
  let t9;
  if ($[13] === __MEMO_CACHE_SENTINEL)
    t9 = (event) => {
      if (event.key !== "Escape") {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      closeEditor();
    }, $[13] = t9;
  else
    t9 = $[13];
  let t10;
  if ($[14] !== title)
    t10 = /* @__PURE__ */ jsx2("span", {
      children: title
    }), $[14] = title, $[15] = t10;
  else
    t10 = $[15];
  let t11;
  if ($[16] !== t)
    t11 = t("common.closeDialog"), $[16] = t, $[17] = t11;
  else
    t11 = $[17];
  let t12;
  if ($[18] === __MEMO_CACHE_SENTINEL)
    t12 = {
      border: 0,
      background: "transparent",
      color: "inherit",
      cursor: "pointer"
    }, $[18] = t12;
  else
    t12 = $[18];
  let t13;
  if ($[19] !== t11)
    t13 = /* @__PURE__ */ jsx2("button", {
      type: "button",
      "aria-label": t11,
      onClick: closeEditor,
      style: t12,
      children: "×"
    }), $[19] = t11, $[20] = t13;
  else
    t13 = $[20];
  let t14;
  if ($[21] !== t10 || $[22] !== t13)
    t14 = /* @__PURE__ */ jsxs("div", {
      style: headerStyle,
      children: [
        t10,
        t13
      ]
    }), $[21] = t10, $[22] = t13, $[23] = t14;
  else
    t14 = $[23];
  let t15;
  if ($[24] === __MEMO_CACHE_SENTINEL)
    t15 = /* @__PURE__ */ jsx2("div", {
      ref: hostRef,
      style: hostStyle
    }), $[24] = t15;
  else
    t15 = $[24];
  let t16;
  if ($[25] !== t14 || $[26] !== t8 || $[27] !== title)
    t16 = /* @__PURE__ */ jsxs("aside", {
      style: t8,
      "aria-label": title,
      onKeyDown: t9,
      children: [
        t14,
        t15
      ]
    }), $[25] = t14, $[26] = t8, $[27] = title, $[28] = t16;
  else
    t16 = $[28];
  return t16;
});
const NoteStoryEditor = NoteStoryEditorComponent;
NoteStoryEditor.displayName = "NoteStoryEditor";

// src/paged-editor/AISuggestionRectsOverlay.tsx
import { AI_SUGGESTION_SEVERITY_CLASS } from "@stll/folio-core/prosemirror/plugins/aiSuggestionDecorations";
import { jsx as jsx3, jsxs as jsxs2 } from "react/jsx-runtime";
import { c as _c3 } from "react/compiler-runtime";
function _temp(t0) {
  let { suggestion, rects, focused, font } = t0;
  let replacementAnchor = rects.at(-1);
  let showReplacement = focused && suggestion.suggestedText.length > 0 && replacementAnchor !== undefined;
  return /* @__PURE__ */ jsxs2("span", {
    children: [
      rects.map((rect, idx) => /* @__PURE__ */ jsx3("span", {
        className: rectClassName(suggestion, focused),
        "data-folio-ai-suggestion-id": suggestion.id,
        style: {
          position: "absolute",
          left: rect.x,
          top: rect.y,
          width: rect.width,
          height: rect.height
        }
      }, `r:${idx}`)),
      showReplacement && /* @__PURE__ */ jsx3("span", {
        className: "folio-ai-suggestion--focused-replacement",
        "data-folio-ai-suggestion-id": suggestion.id,
        style: {
          position: "absolute",
          left: replacementAnchor.x + replacementAnchor.width,
          top: replacementAnchor.y,
          lineHeight: `${replacementAnchor.height}px`,
          whiteSpace: "pre",
          ...font !== null ? {
            fontFamily: font.fontFamily,
            fontSize: font.fontSize,
            fontWeight: font.fontWeight,
            fontStyle: font.fontStyle,
            letterSpacing: font.letterSpacing
          } : {}
        },
        children: suggestion.suggestedText
      })
    ]
  }, suggestion.id);
}
const overlayStyles = {
  position: "absolute",
  top: 0,
  left: "50%",
  width: "100vw",
  height: "100%",
  transform: "translateX(-50%)",
  pointerEvents: "none",
  zIndex: 2
};
const rectClassName = (suggestion, focused) => [
  "folio-ai-suggestion",
  AI_SUGGESTION_SEVERITY_CLASS[suggestion.severity],
  focused ? "folio-ai-suggestion--focused" : "",
  focused ? "folio-ai-suggestion--focused-original" : ""
].filter(Boolean).join(" ");
const AISuggestionRectsOverlay = (t0) => {
  let $ = _c3(4);
  let { groups } = t0;
  if (groups.length === 0) {
    return null;
  }
  let t1;
  if ($[0] !== groups)
    t1 = groups.map(_temp), $[0] = groups, $[1] = t1;
  else
    t1 = $[1];
  let t2;
  if ($[2] !== t1)
    t2 = /* @__PURE__ */ jsx3("div", {
      style: overlayStyles,
      "data-folio-ai-suggestions-overlay": "",
      children: t1
    }), $[2] = t1, $[3] = t2;
  else
    t2 = $[3];
  return t2;
};

// src/paged-editor/AnonymizationRectsOverlay.tsx
import { useEffect as useEffect5, useMemo as useMemo2, useRef as useRef5 } from "react";
import { slugAnonymizationLabel } from "@stll/folio-core/controller/anonymizationHighlights";
import { scrollEditorElementIntoView } from "@stll/folio-core/paged-layout/editorScrollRoot";
import { jsx as jsx4 } from "react/jsx-runtime";
import { c as _c4 } from "react/compiler-runtime";
const overlayStyles2 = {
  position: "absolute",
  top: 0,
  left: "50%",
  width: "100vw",
  height: "100%",
  transform: "translateX(-50%)",
  pointerEvents: "none",
  zIndex: 0
};
const AnonymizationRectsOverlay = (t0) => {
  let $ = _c4(16);
  let { groups, onTermClick, selectedCanonical: t1, selectionSeq } = t0;
  let selectedCanonical = t1 === undefined ? null : t1;
  let t2;
  if ($[0] === __MEMO_CACHE_SENTINEL)
    t2 = new Map, $[0] = t2;
  else
    t2 = $[0];
  let spansByCanonical = useRef5(t2);
  let cycleRef = useRef5(null);
  let t3;
  if ($[1] !== selectedCanonical || $[2] !== selectionSeq)
    t3 = {
      canonical: selectedCanonical,
      sequence: selectionSeq
    }, $[1] = selectedCanonical, $[2] = selectionSeq, $[3] = t3;
  else
    t3 = $[3];
  let scrollRequest = t3;
  let t4;
  if ($[4] !== scrollRequest.canonical)
    t4 = () => {
      let canonical = scrollRequest.canonical;
      if (!canonical) {
        cycleRef.current = null;
        return;
      }
      let spans = spansByCanonical.current.get(canonical) ?? [];
      if (spans.length === 0) {
        return;
      }
      let nextIndex;
      if (cycleRef.current?.canonical === canonical)
        nextIndex = (cycleRef.current.index + 1) % spans.length;
      else
        nextIndex = 0;
      cycleRef.current = {
        canonical,
        index: nextIndex
      };
      let el = spans[nextIndex];
      if (el)
        scrollEditorElementIntoView(el);
    }, $[4] = scrollRequest.canonical, $[5] = t4;
  else
    t4 = $[5];
  let t5;
  if ($[6] !== scrollRequest)
    t5 = [
      scrollRequest
    ], $[6] = scrollRequest, $[7] = t5;
  else
    t5 = $[7];
  useEffect5(t4, t5);
  let overlayRef = useRef5(null);
  let t6, t7;
  if ($[8] !== onTermClick)
    t6 = () => {
      if (!onTermClick) {
        return;
      }
      let handleClick = (event) => {
        if (event.button !== 0) {
          return;
        }
        let root = overlayRef.current;
        if (!root) {
          return;
        }
        let spans_0 = root.querySelectorAll("[data-folio-anonymization-canonical]");
        for (let i = spans_0.length - 1;i >= 0; i--) {
          let el_0 = spans_0[i];
          if (!el_0) {
            continue;
          }
          let rect = el_0.getBoundingClientRect();
          if (event.clientX >= rect.left && event.clientX < rect.right && event.clientY >= rect.top && event.clientY < rect.bottom) {
            let canonical_0 = el_0.dataset.folioAnonymizationCanonical;
            let label = el_0.dataset.folioAnonymizationLabel;
            if (canonical_0 && label)
              onTermClick(canonical_0, label);
            return;
          }
        }
      };
      document.addEventListener("click", handleClick);
      return () => document.removeEventListener("click", handleClick);
    }, t7 = [
      onTermClick
    ], $[8] = onTermClick, $[9] = t6, $[10] = t7;
  else
    t6 = $[9], t7 = $[10];
  useEffect5(t6, t7);
  if (groups.length === 0) {
    return null;
  }
  let t8;
  if ($[11] !== groups || $[12] !== selectedCanonical)
    t8 = groups.flatMap((group) => {
      let isSelected = selectedCanonical === group.canonical;
      return group.rects.map((rect_0, idx) => /* @__PURE__ */ jsx4("span", {
        ref: (node) => {
          if (node) {
            let list = spansByCanonical.current.get(group.canonical) ?? [];
            list.push(node);
            spansByCanonical.current.set(group.canonical, list);
            return () => {
              let remaining = spansByCanonical.current.get(group.canonical)?.filter((span) => span !== node) ?? [];
              if (remaining.length === 0)
                spansByCanonical.current.delete(group.canonical);
              else
                spansByCanonical.current.set(group.canonical, remaining);
            };
          }
        },
        className: `folio-anonymization-term folio-anonymization-term--${slugAnonymizationLabel(group.label)}`,
        "data-folio-anonymization-label": group.label,
        "data-folio-anonymization-canonical": group.canonical,
        "data-folio-anonymization-selected": isSelected ? "true" : undefined,
        title: `Anonymized: ${group.canonical}`,
        style: {
          position: "absolute",
          left: rect_0.x,
          top: rect_0.y,
          width: rect_0.width,
          height: rect_0.height
        }
      }, `${group.label}:${group.canonical}:${idx}:${rect_0.pageIndex}:${rect_0.x}:${rect_0.y}`));
    }), $[11] = groups, $[12] = selectedCanonical, $[13] = t8;
  else
    t8 = $[13];
  let t9;
  if ($[14] !== t8)
    t9 = /* @__PURE__ */ jsx4("div", {
      ref: overlayRef,
      style: overlayStyles2,
      "data-folio-anonymization-overlay": "",
      children: t8
    }), $[14] = t8, $[15] = t9;
  else
    t9 = $[15];
  return t9;
};

// src/paged-editor/AutocompleteCaretOverlay.tsx
import { jsx as jsx5, jsxs as jsxs3 } from "react/jsx-runtime";
import { c as _c5 } from "react/compiler-runtime";
const overlayStyles3 = {
  position: "absolute",
  top: 0,
  left: "50%",
  width: "100vw",
  bottom: 0,
  transform: "translateX(-50%)",
  pointerEvents: "none",
  zIndex: 1,
  overflow: "visible"
};
const AutocompleteCaretOverlay = (t0) => {
  let $ = _c5(13);
  let { caret, text, isStreaming } = t0;
  if (!caret || text.length === 0) {
    return null;
  }
  const t1 = `${caret.lineHeight}px`;
  let t2;
  if ($[0] !== caret.maxWidth)
    t2 = caret.maxWidth !== undefined ? {
      maxWidth: `${caret.maxWidth}px`
    } : {}, $[0] = caret.maxWidth, $[1] = t2;
  else
    t2 = $[1];
  let t3;
  if ($[2] !== caret.x || $[3] !== caret.y || $[4] !== t1 || $[5] !== t2)
    t3 = {
      position: "absolute",
      left: caret.x,
      top: caret.y,
      lineHeight: t1,
      ...t2
    }, $[2] = caret.x, $[3] = caret.y, $[4] = t1, $[5] = t2, $[6] = t3;
  else
    t3 = $[6];
  const t4 = isStreaming ? "folio-autocomplete-caret folio-autocomplete-caret--streaming" : "folio-autocomplete-caret";
  let t5;
  if ($[7] !== t4)
    t5 = /* @__PURE__ */ jsx5("span", {
      className: t4,
      "aria-hidden": "true",
      children: "stella"
    }), $[7] = t4, $[8] = t5;
  else
    t5 = $[8];
  let t6;
  if ($[9] !== t3 || $[10] !== t5 || $[11] !== text)
    t6 = /* @__PURE__ */ jsx5("div", {
      style: overlayStyles3,
      "data-folio-autocomplete-overlay": "",
      children: /* @__PURE__ */ jsxs3("span", {
        className: "folio-autocomplete-ghost",
        style: t3,
        children: [
          text,
          t5
        ]
      })
    }), $[9] = t3, $[10] = t5, $[11] = text, $[12] = t6;
  else
    t6 = $[12];
  return t6;
};

// src/paged-editor/embeddedFonts.ts
import {
  buildEmbeddedFontFamilyMap,
  extractEmbeddedFonts
} from "@stll/folio-core/fonts/embeddedFonts";
const EMPTY_LOADED_EMBEDDED_FONTS = {
  faces: [],
  familyMap: new Map
};
function getDocumentFontSet() {
  if (typeof document === "undefined" || !("fonts" in document)) {
    return null;
  }
  return document.fonts;
}
async function registerFontFace(fontSet, family, source, descriptors) {
  let face;
  try {
    face = new FontFace(family, source, descriptors);
    fontSet.add(face);
  } catch {
    return null;
  }
  const ready = await face.load().then(() => true, () => false);
  if (ready) {
    return face;
  }
  fontSet.delete(face);
  return null;
}
async function loadEmbeddedFontFaces(buffer) {
  const fontSet = getDocumentFontSet();
  if (!fontSet) {
    return EMPTY_LOADED_EMBEDDED_FONTS;
  }
  let fonts;
  try {
    fonts = await extractEmbeddedFonts(buffer);
  } catch {
    return EMPTY_LOADED_EMBEDDED_FONTS;
  }
  if (fonts.length === 0) {
    return EMPTY_LOADED_EMBEDDED_FONTS;
  }
  const results = await Promise.all(fonts.map(async (font) => {
    const face = await registerFontFace(fontSet, font.family, font.bytes, {
      weight: String(font.weight),
      style: font.style
    });
    return { font, face };
  }));
  const failedFamilies = new Set;
  for (const { font, face } of results) {
    if (face === null) {
      failedFamilies.add(font.originalFamily.toLowerCase());
    }
  }
  const loaded = [];
  const survivingFonts = [];
  for (const { font, face } of results) {
    if (face === null) {
      continue;
    }
    if (failedFamilies.has(font.originalFamily.toLowerCase())) {
      fontSet.delete(face);
      continue;
    }
    loaded.push(face);
    survivingFonts.push(font);
  }
  return {
    faces: loaded,
    familyMap: buildEmbeddedFontFamilyMap(survivingFonts)
  };
}
function removeFontFaces(faces) {
  const fontSet = getDocumentFontSet();
  if (!fontSet) {
    return;
  }
  for (const face of faces) {
    fontSet.delete(face);
  }
}

// src/paged-editor/HiddenProseMirror.tsx
import {
  forwardRef as forwardRef3,
  useCallback as useCallback5,
  useEffect as useEffect6,
  useImperativeHandle as useImperativeHandle3,
  useLayoutEffect as useLayoutEffect3,
  useRef as useRef6
} from "react";
import {
  NO_ANONYMIZATION_TERMS
} from "@stll/folio-core/controller/anonymizationHighlights";
import {
  createHiddenEditorManager
} from "@stll/folio-core/controller/hiddenEditorManager";
import { HIDDEN_EDITOR_WRAPPER_CLASS } from "@stll/folio-core/layout-bridge/dom/imeCaretAnchor";
import { createHiddenEditorState } from "@stll/folio-core/controller/hiddenEditorManager";
import { jsx as jsx6 } from "react/jsx-runtime";
import { c as _c6 } from "react/compiler-runtime";
const EMPTY_EXTERNAL_PLUGINS = [];
const HIDDEN_WRAPPER_STYLES = {
  position: "fixed",
  left: "-9999px",
  top: "0",
  width: "1px",
  height: "1px",
  overflow: "hidden",
  opacity: 0,
  zIndex: -1,
  pointerEvents: "none",
  contain: "layout paint",
  overflowAnchor: "none"
};
const HIDDEN_HOST_STYLES = {
  position: "absolute",
  left: "0",
  top: "0",
  userSelect: "none",
  overflowAnchor: "none"
};
const HiddenProseMirror = forwardRef3((props, ref) => {
  let $ = _c6(38);
  let { document: document2, documentIdentity, historyShortcuts: t0, suggestionModeActive: t1, suggestionAuthor: t2, onSessionRefusal, styles, widthPx: t3, readOnly: t4, onTransaction, onCanonicalCompositionLayout, getEmbeddedFontFamilyMap, getLayout, onSelectionChange, externalPlugins: t5, anonymizationTerms, derivedFields, canonicalRoom, extensionManager, onEditorViewReady, onCanonicalHistory, onCanonicalHistoryDrop, onCanonicalPasteWarnings, onEditorViewDestroy, onKeyDown, onCopy, onCut, onPaste, onReadOnlyEditAttempt, onRemoteSelectionsChange } = props;
  let historyShortcuts = t0 === undefined ? "editor" : t0;
  let suggestionModeActive = t1 === undefined ? false : t1;
  let suggestionAuthor = t2 === undefined ? "User" : t2;
  let widthPx = t3 === undefined ? 612 : t3;
  let readOnly = t4 === undefined ? false : t4;
  let externalPlugins = t5 === undefined ? EMPTY_EXTERNAL_PLUGINS : t5;
  let hostRef = useRef6(null);
  let readOnlyRef = useRef6(readOnly);
  let historyShortcutsRef = useRef6(historyShortcuts);
  let suggestionModeActiveRef = useRef6(suggestionModeActive);
  let suggestionAuthorRef = useRef6(suggestionAuthor);
  let onSessionRefusalRef = useRef6(onSessionRefusal);
  let documentRef = useRef6(document2);
  let documentIdentityRef = useRef6(documentIdentity);
  let stylesRef = useRef6(styles);
  let extensionManagerRef = useRef6(extensionManager);
  let externalPluginsRef = useRef6(externalPlugins);
  let anonymizationTermsRef = useRef6(anonymizationTerms);
  let derivedFieldsRef = useRef6(derivedFields);
  let canonicalRoomRef = useRef6(canonicalRoom);
  let onTransactionRef = useRef6(onTransaction);
  let onCanonicalCompositionLayoutRef = useRef6(onCanonicalCompositionLayout);
  let getEmbeddedFontFamilyMapRef = useRef6(getEmbeddedFontFamilyMap);
  let getLayoutRef = useRef6(getLayout);
  let onSelectionChangeRef = useRef6(onSelectionChange);
  let onEditorViewReadyRef = useRef6(onEditorViewReady);
  let onCanonicalHistoryRef = useRef6(onCanonicalHistory);
  let onCanonicalHistoryDropRef = useRef6(onCanonicalHistoryDrop);
  let onCanonicalPasteWarningsRef = useRef6(onCanonicalPasteWarnings);
  let onEditorViewDestroyRef = useRef6(onEditorViewDestroy);
  let onKeyDownRef = useRef6(onKeyDown);
  let onCopyRef = useRef6(onCopy);
  let onCutRef = useRef6(onCut);
  let onPasteRef = useRef6(onPaste);
  let onReadOnlyEditAttemptRef = useRef6(onReadOnlyEditAttempt);
  let onRemoteSelectionsChangeRef = useRef6(onRemoteSelectionsChange);
  let managerRef = useRef6(null);
  let t6;
  if ($[0] !== anonymizationTerms || $[1] !== canonicalRoom || $[2] !== derivedFields || $[3] !== document2 || $[4] !== documentIdentity || $[5] !== extensionManager || $[6] !== externalPlugins || $[7] !== getEmbeddedFontFamilyMap || $[8] !== getLayout || $[9] !== historyShortcuts || $[10] !== onCanonicalCompositionLayout || $[11] !== onCanonicalHistory || $[12] !== onCanonicalHistoryDrop || $[13] !== onCanonicalPasteWarnings || $[14] !== onCopy || $[15] !== onCut || $[16] !== onEditorViewDestroy || $[17] !== onEditorViewReady || $[18] !== onKeyDown || $[19] !== onPaste || $[20] !== onReadOnlyEditAttempt || $[21] !== onRemoteSelectionsChange || $[22] !== onSelectionChange || $[23] !== onSessionRefusal || $[24] !== onTransaction || $[25] !== readOnly || $[26] !== styles || $[27] !== suggestionAuthor || $[28] !== suggestionModeActive)
    t6 = () => {
      readOnlyRef.current = readOnly;
      historyShortcutsRef.current = historyShortcuts;
      suggestionModeActiveRef.current = suggestionModeActive;
      suggestionAuthorRef.current = suggestionAuthor;
      onSessionRefusalRef.current = onSessionRefusal;
      stylesRef.current = styles;
      extensionManagerRef.current = extensionManager;
      externalPluginsRef.current = externalPlugins;
      anonymizationTermsRef.current = anonymizationTerms;
      derivedFieldsRef.current = derivedFields;
      onTransactionRef.current = onTransaction;
      onCanonicalCompositionLayoutRef.current = onCanonicalCompositionLayout;
      getEmbeddedFontFamilyMapRef.current = getEmbeddedFontFamilyMap;
      getLayoutRef.current = getLayout;
      onSelectionChangeRef.current = onSelectionChange;
      onEditorViewReadyRef.current = onEditorViewReady;
      onCanonicalHistoryRef.current = onCanonicalHistory;
      onCanonicalHistoryDropRef.current = onCanonicalHistoryDrop;
      onCanonicalPasteWarningsRef.current = onCanonicalPasteWarnings;
      onEditorViewDestroyRef.current = onEditorViewDestroy;
      onKeyDownRef.current = onKeyDown;
      onCopyRef.current = onCopy;
      onCutRef.current = onCut;
      onPasteRef.current = onPaste;
      onReadOnlyEditAttemptRef.current = onReadOnlyEditAttempt;
      onRemoteSelectionsChangeRef.current = onRemoteSelectionsChange;
      canonicalRoomRef.current = canonicalRoom;
      documentRef.current = document2;
      documentIdentityRef.current = documentIdentity;
      if (managerRef.current === null)
        managerRef.current = createHiddenEditorManager({
          getHost: () => hostRef.current,
          getDocument: () => documentRef.current,
          getStyles: () => stylesRef.current,
          getExtensionManager: () => extensionManagerRef.current,
          getExternalPlugins: () => externalPluginsRef.current,
          getAnonymizationTerms: () => anonymizationTermsRef.current ?? NO_ANONYMIZATION_TERMS,
          getDerivedFields: () => derivedFieldsRef.current,
          getCanonicalRoom: () => canonicalRoomRef.current,
          getReadOnly: () => readOnlyRef.current,
          getHistoryShortcuts: () => historyShortcutsRef.current,
          onCanonicalHistory: (effect) => onCanonicalHistoryRef.current?.(effect),
          onCanonicalHistoryDrop: (drop) => onCanonicalHistoryDropRef.current?.(drop),
          onCanonicalPasteWarnings: (warnings) => onCanonicalPasteWarningsRef.current?.(warnings),
          getEditingMode: () => suggestionModeActiveRef.current ? "suggesting" : "editing",
          getSuggestionAuthor: () => suggestionAuthorRef.current,
          onSessionRefusal: (reason, ground, error) => onSessionRefusalRef.current?.(reason, ground, error),
          getDocumentIdentity: () => documentIdentityRef.current,
          getDocumentContext: () => documentRef.current,
          onTransaction: (update) => onTransactionRef.current?.(update),
          onCanonicalCompositionLayout: () => onCanonicalCompositionLayoutRef.current?.(),
          getEmbeddedFontFamilyMap: () => getEmbeddedFontFamilyMapRef.current?.(),
          getLayout: () => getLayoutRef.current?.() ?? null,
          onSelectionChange: (state) => onSelectionChangeRef.current?.(state),
          onKeyDown: (view, event) => onKeyDownRef.current?.(view, event) ?? false,
          onCopy: () => onCopyRef.current?.(),
          onCut: () => onCutRef.current?.(),
          onPaste: () => onPasteRef.current?.(),
          onReadOnlyEditAttempt: () => onReadOnlyEditAttemptRef.current?.(),
          onEditorViewReady: (view_0) => onEditorViewReadyRef.current?.(view_0),
          onEditorViewDestroy: () => onEditorViewDestroyRef.current?.(),
          onRemoteSelectionsChange: (selections) => onRemoteSelectionsChangeRef.current?.(selections)
        });
    }, $[0] = anonymizationTerms, $[1] = canonicalRoom, $[2] = derivedFields, $[3] = document2, $[4] = documentIdentity, $[5] = extensionManager, $[6] = externalPlugins, $[7] = getEmbeddedFontFamilyMap, $[8] = getLayout, $[9] = historyShortcuts, $[10] = onCanonicalCompositionLayout, $[11] = onCanonicalHistory, $[12] = onCanonicalHistoryDrop, $[13] = onCanonicalPasteWarnings, $[14] = onCopy, $[15] = onCut, $[16] = onEditorViewDestroy, $[17] = onEditorViewReady, $[18] = onKeyDown, $[19] = onPaste, $[20] = onReadOnlyEditAttempt, $[21] = onRemoteSelectionsChange, $[22] = onSelectionChange, $[23] = onSessionRefusal, $[24] = onTransaction, $[25] = readOnly, $[26] = styles, $[27] = suggestionAuthor, $[28] = suggestionModeActive, $[29] = t6;
  else
    t6 = $[29];
  useLayoutEffect3(t6);
  let t7;
  if ($[30] === __MEMO_CACHE_SENTINEL)
    t7 = () => {
      managerRef.current?.retryViewCreation();
      managerRef.current?.syncExternalDocument();
      managerRef.current?.syncEditable();
    }, $[30] = t7;
  else
    t7 = $[30];
  useEffect6(t7);
  let t8;
  if ($[31] === __MEMO_CACHE_SENTINEL)
    t8 = () => {
      managerRef.current?.destroyView();
    }, $[31] = t8;
  else
    t8 = $[31];
  let destroyView = t8;
  let t10, t9;
  if ($[32] === __MEMO_CACHE_SENTINEL)
    t9 = () => () => destroyView(), t10 = [
      destroyView
    ], $[32] = t10, $[33] = t9;
  else
    t10 = $[32], t9 = $[33];
  useEffect6(t9, t10);
  let t11, t12;
  if ($[34] === __MEMO_CACHE_SENTINEL)
    t11 = () => ({
      ...managerRef.current.api,
      getHostElement: () => hostRef.current,
      isCanonicalComposing: () => managerRef.current?.isCanonicalComposing() ?? false,
      refreshFonts: () => managerRef.current?.refreshFonts(),
      readCanonicalDocument: () => managerRef.current?.readCanonicalDocument() ?? null
    }), t12 = [], $[34] = t11, $[35] = t12;
  else
    t11 = $[34], t12 = $[35];
  useImperativeHandle3(ref, t11, t12);
  const t13 = widthPx > 0 ? `${widthPx}px` : undefined;
  let t14;
  if ($[36] !== t13)
    t14 = /* @__PURE__ */ jsx6("div", {
      className: HIDDEN_EDITOR_WRAPPER_CLASS,
      style: HIDDEN_WRAPPER_STYLES,
      children: /* @__PURE__ */ jsx6("div", {
        ref: hostRef,
        className: "paged-editor__hidden-pm",
        style: {
          ...HIDDEN_HOST_STYLES,
          width: t13
        }
      })
    }), $[36] = t13, $[37] = t14;
  else
    t14 = $[37];
  return t14;
});

// src/paged-editor/hostFonts.ts
function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}
function isValidFontDefinition(font) {
  if (typeof font !== "object" || font === null) {
    return false;
  }
  return isNonEmptyString(Reflect.get(font, "family")) && isNonEmptyString(Reflect.get(font, "src"));
}
function toFontFaceInputs(fonts) {
  if (!fonts) {
    return [];
  }
  const inputs = [];
  for (const font of fonts) {
    if (!isValidFontDefinition(font)) {
      continue;
    }
    const descriptors = { display: "swap" };
    if (typeof font.weight === "number" || typeof font.weight === "string") {
      descriptors.weight = String(font.weight);
    }
    if (isNonEmptyString(font.style)) {
      descriptors.style = font.style.trim();
    }
    inputs.push({
      family: font.family.trim(),
      source: `url(${JSON.stringify(font.src.trim())})`,
      descriptors
    });
  }
  return inputs;
}
async function loadHostFontFaces(fonts) {
  const fontSet = getDocumentFontSet();
  if (!fontSet) {
    return [];
  }
  const inputs = toFontFaceInputs(fonts);
  if (inputs.length === 0) {
    return [];
  }
  const results = await Promise.all(inputs.map(async ({ family, source, descriptors }) => ({
    family,
    face: await registerFontFace(fontSet, family, source, descriptors)
  })));
  const failedFamilies = new Set;
  for (const { family, face } of results) {
    if (face === null) {
      failedFamilies.add(family.toLowerCase());
    }
  }
  const loaded = [];
  for (const { family, face } of results) {
    if (face === null) {
      continue;
    }
    if (failedFamilies.has(family.toLowerCase())) {
      fontSet.delete(face);
      continue;
    }
    loaded.push(face);
  }
  return loaded;
}

// src/paged-editor/PassageHighlightOverlay.tsx
import { jsx as jsx7 } from "react/jsx-runtime";
import { c as _c7 } from "react/compiler-runtime";
function _temp2(rect, idx) {
  return /* @__PURE__ */ jsx7("span", {
    className: "folio-passage-highlight",
    style: {
      position: "absolute",
      left: rect.x,
      top: rect.y,
      width: rect.width,
      height: rect.height
    }
  }, `${idx}:${rect.pageIndex}:${rect.x}:${rect.y}`);
}
const overlayStyles4 = {
  position: "absolute",
  top: 0,
  left: "50%",
  width: "100vw",
  height: "100%",
  transform: "translateX(-50%)",
  pointerEvents: "none",
  zIndex: 1
};
const PassageHighlightOverlay = (t0) => {
  let $ = _c7(4);
  let { rects } = t0;
  if (rects.length === 0) {
    return null;
  }
  let t1;
  if ($[0] !== rects)
    t1 = rects.map(_temp2), $[0] = rects, $[1] = t1;
  else
    t1 = $[1];
  let t2;
  if ($[2] !== t1)
    t2 = /* @__PURE__ */ jsx7("div", {
      style: overlayStyles4,
      "data-folio-passage-highlight-overlay": "",
      children: t1
    }), $[2] = t1, $[3] = t2;
  else
    t2 = $[3];
  return t2;
};

// src/paged-editor/remoteSelectionGeometry.ts
const hasSameCaretPosition = (previous, next) => {
  if (previous === null || next === null) {
    return previous === next;
  }
  return previous.height === next.height && previous.pageIndex === next.pageIndex && previous.x === next.x && previous.y === next.y;
};
const hasSameSelectionRect = (previous, next) => previous.height === next.height && previous.pageIndex === next.pageIndex && previous.width === next.width && previous.x === next.x && previous.y === next.y;
const retainRemoteSelectionGeometry = (previous, next) => {
  if (previous === null || !hasSameCaretPosition(previous.caretPosition, next.caretPosition) || previous.selectionRects.length !== next.selectionRects.length) {
    return next;
  }
  return previous.selectionRects.every((rect, index) => {
    const nextRect = next.selectionRects.at(index);
    return nextRect !== undefined && hasSameSelectionRect(rect, nextRect);
  }) ? previous : next;
};

// src/paged-editor/SelectionOverlay.tsx
import { useMemo as useMemo3 } from "react";
import {
  getCaretPosition,
  selectionToRects
} from "@stll/folio-core/layout-bridge/engine/selectionRects";
import { jsx as jsx8, jsxs as jsxs4 } from "react/jsx-runtime";
import { c as _c8 } from "react/compiler-runtime";
const DEFAULT_CARET_COLOR = "var(--doc-canvas-text, #000)";
const DEFAULT_SELECTION_COLOR = "var(--doc-selection, rgba(66, 133, 244, 0.3))";
const DEFAULT_CARET_WIDTH = 2;
const DEFAULT_BLINK_INTERVAL = 530;
const overlayStyles5 = {
  position: "absolute",
  top: 0,
  left: "50%",
  width: "100vw",
  bottom: 0,
  transform: "translateX(-50%)",
  pointerEvents: "none",
  zIndex: 10,
  overflow: "visible"
};
const caretStyles = (caret, color, width, isFocused, blinkInterval) => ({
  position: "absolute",
  left: caret.x,
  top: caret.y,
  width,
  height: caret.height,
  backgroundColor: color,
  opacity: isFocused ? 1 : 0,
  animation: isFocused && blinkInterval > 0 ? `folio-caret-blink ${blinkInterval * 2}ms steps(1, end) infinite` : undefined,
  pointerEvents: "none"
});
const selectionRectStyles = (rect, color) => ({
  position: "absolute",
  left: rect.x,
  top: rect.y,
  width: rect.width,
  height: rect.height,
  backgroundColor: color,
  pointerEvents: "none"
});
const Caret = (t0) => {
  let $ = _c8(9);
  let { position, color, width, blinkInterval, isFocused, markCaretRect } = t0;
  let t1;
  if ($[0] !== blinkInterval || $[1] !== color || $[2] !== isFocused || $[3] !== position || $[4] !== width)
    t1 = caretStyles(position, color, width, isFocused, blinkInterval), $[0] = blinkInterval, $[1] = color, $[2] = isFocused, $[3] = position, $[4] = width, $[5] = t1;
  else
    t1 = $[5];
  const t2 = markCaretRect ? "" : undefined;
  let t3;
  if ($[6] !== t1 || $[7] !== t2)
    t3 = /* @__PURE__ */ jsx8("div", {
      style: t1,
      "data-testid": "caret",
      "data-folio-caret-rect": t2
    }), $[6] = t1, $[7] = t2, $[8] = t3;
  else
    t3 = $[8];
  return t3;
};
const SelectionRectangle = (t0) => {
  let $ = _c8(7);
  let { rect, color, index } = t0;
  let t1;
  if ($[0] !== color || $[1] !== rect)
    t1 = selectionRectStyles(rect, color), $[0] = color, $[1] = rect, $[2] = t1;
  else
    t1 = $[2];
  const t2 = `selection-rect-${index}`;
  let t3;
  if ($[3] !== rect.pageIndex || $[4] !== t1 || $[5] !== t2)
    t3 = /* @__PURE__ */ jsx8("div", {
      style: t1,
      "data-testid": t2,
      "data-folio-selection-rect": "",
      "data-page-index": rect.pageIndex
    }), $[3] = rect.pageIndex, $[4] = t1, $[5] = t2, $[6] = t3;
  else
    t3 = $[6];
  return t3;
};
const SelectionOverlay = (t0) => {
  let $ = _c8(16);
  let { selectionRects, caretPosition, isFocused, caretColor: t1, selectionColor: t2, caretWidth: t3, blinkInterval: t4, markCaretRect: t5, overlayRef } = t0;
  let caretColor = t1 === undefined ? DEFAULT_CARET_COLOR : t1;
  let selectionColor = t2 === undefined ? DEFAULT_SELECTION_COLOR : t2;
  let caretWidth = t3 === undefined ? DEFAULT_CARET_WIDTH : t3;
  let blinkInterval = t4 === undefined ? DEFAULT_BLINK_INTERVAL : t4;
  let markCaretRect = t5 === undefined ? false : t5;
  let hasRangeSelection = selectionRects.length > 0;
  let hasCollapsedSelection = caretPosition !== null && !hasRangeSelection;
  let t6;
  if ($[0] !== hasRangeSelection || $[1] !== selectionColor || $[2] !== selectionRects)
    t6 = hasRangeSelection && selectionRects.map((rect, index) => /* @__PURE__ */ jsx8(SelectionRectangle, {
      rect,
      color: selectionColor,
      index
    }, `sel-${rect.pageIndex}-${rect.x}-${rect.y}-${index}`)), $[0] = hasRangeSelection, $[1] = selectionColor, $[2] = selectionRects, $[3] = t6;
  else
    t6 = $[3];
  let t7;
  if ($[4] !== blinkInterval || $[5] !== caretColor || $[6] !== caretPosition || $[7] !== caretWidth || $[8] !== hasCollapsedSelection || $[9] !== isFocused || $[10] !== markCaretRect)
    t7 = hasCollapsedSelection && /* @__PURE__ */ jsx8(Caret, {
      position: caretPosition,
      color: caretColor,
      width: caretWidth,
      blinkInterval,
      isFocused,
      markCaretRect
    }, `${caretPosition.x}-${caretPosition.y}-${caretPosition.height}`), $[4] = blinkInterval, $[5] = caretColor, $[6] = caretPosition, $[7] = caretWidth, $[8] = hasCollapsedSelection, $[9] = isFocused, $[10] = markCaretRect, $[11] = t7;
  else
    t7 = $[11];
  let t8;
  if ($[12] !== overlayRef || $[13] !== t6 || $[14] !== t7)
    t8 = /* @__PURE__ */ jsxs4("div", {
      ref: overlayRef,
      style: overlayStyles5,
      "data-testid": "selection-overlay",
      children: [
        t6,
        t7
      ]
    }), $[12] = overlayRef, $[13] = t6, $[14] = t7, $[15] = t8;
  else
    t8 = $[15];
  return t8;
};

// src/paged-editor/useDragAutoScroll.ts
import { useCallback as useCallback6, useRef as useRef7 } from "react";
import {
  getEditorScrollRoot,
  scrollEditorBy
} from "@stll/folio-core/paged-layout/editorScrollRoot";
const EDGE_ZONE = 40;
const MAX_SPEED = 12;
function useDragAutoScroll({
  pagesContainerRef,
  onScrollExtendSelection
}) {
  const rafIdRef = useRef7(null);
  const lastMouseRef = useRef7({ x: 0, y: 0 });
  const activeRef = useRef7(false);
  const getScrollParent = useCallback6(() => getEditorScrollRoot(pagesContainerRef.current), [pagesContainerRef]);
  const stopAutoScroll = useCallback6(() => {
    activeRef.current = false;
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
  }, []);
  const tick = useCallback6(function scrollTick() {
    if (!activeRef.current) {
      return;
    }
    const container = getScrollParent();
    if (!container) {
      return;
    }
    const rect = container.getBoundingClientRect();
    const { x: mx, y: my } = lastMouseRef.current;
    let scrollDelta = 0;
    if (my < rect.top + EDGE_ZONE) {
      const proximity = Math.max(0, rect.top + EDGE_ZONE - my);
      scrollDelta = -Math.min(MAX_SPEED, proximity / EDGE_ZONE * MAX_SPEED);
    } else if (my > rect.bottom - EDGE_ZONE) {
      const proximity = Math.max(0, my - (rect.bottom - EDGE_ZONE));
      scrollDelta = Math.min(MAX_SPEED, proximity / EDGE_ZONE * MAX_SPEED);
    }
    if (scrollDelta !== 0) {
      scrollEditorBy(container, scrollDelta);
      onScrollExtendSelection(mx, my);
    }
    rafIdRef.current = requestAnimationFrame(scrollTick);
  }, [getScrollParent, onScrollExtendSelection]);
  const startAutoScroll = useCallback6(() => {
    if (activeRef.current) {
      return;
    }
    activeRef.current = true;
    rafIdRef.current = requestAnimationFrame(tick);
  }, [tick]);
  const updateMousePosition = useCallback6((clientX, clientY) => {
    lastMouseRef.current = { x: clientX, y: clientY };
    if (!activeRef.current) {
      const container = getScrollParent();
      if (!container) {
        return;
      }
      const rect = container.getBoundingClientRect();
      if (clientY < rect.top + EDGE_ZONE || clientY > rect.bottom - EDGE_ZONE) {
        startAutoScroll();
      }
    }
  }, [getScrollParent, startAutoScroll]);
  return { updateMousePosition, stopAutoScroll };
}

// src/paged-editor/useVisualLineNavigation.ts
import { useCallback as useCallback7, useRef as useRef8 } from "react";
import {
  createVisualLineState,
  handleVisualLineKeyDown
} from "@stll/folio-core/prosemirror/utils/visualLineNavigation";
function useVisualLineNavigation({
  pagesContainerRef
}) {
  const stateRef = useRef8(createVisualLineState());
  const handlePMKeyDown = useCallback7((view, event) => handleVisualLineKeyDown(stateRef.current, view, event, pagesContainerRef.current), [pagesContainerRef]);
  return { handlePMKeyDown };
}

// src/paged-editor/PagedEditor.tsx
import { jsx as jsx9, jsxs as jsxs5, Fragment } from "react/jsx-runtime";
import { c as _c9 } from "react/compiler-runtime";
function _temp3(r, i) {
  return /* @__PURE__ */ jsx9("div", {
    "data-testid": "hf-selection-rect",
    style: {
      position: "absolute",
      left: r.x,
      top: r.y,
      width: r.width,
      height: r.height,
      backgroundColor: "var(--doc-selection, rgba(66, 133, 244, 0.3))",
      pointerEvents: "none",
      zIndex: 10
    }
  }, `hf-sel-${i}-${r.x}-${r.y}-${r.width}`);
}
const TemplateDirectivesOverlay = lazy(() => import("./chunk-agcrd9vb.js").then(({ TemplateDirectivesOverlay: Overlay }) => ({ default: Overlay })));
const ImageSelectionOverlay = lazy(() => import("./chunk-jqxg6a3z.js").then(({ ImageSelectionOverlay: Overlay }) => ({ default: Overlay })));
const settledChangeOf = (model) => ({
  model,
  forHost: cloneDocumentWithParagraphPropertySources(model)
});
const DEFAULT_PAGE_GAP = 24;
const TABLE_INSERT_EDGE_PROXIMITY = 30;
const TABLE_INSERT_HIDE_DELAY = 200;
const SELECTION_REVEAL_AFTER_INPUT_DELAY = 120;
const readNoHiddenEditorState = () => null;
const readHiddenEditorStateOnce = (options) => {
  let state;
  return () => {
    state ??= createHiddenEditorState(options);
    return state;
  };
};
const hideSelectionOverlay = (overlay) => {
  overlay?.setAttribute(FOLIO_INPUT_HIDDEN_ATTRIBUTE, "");
  overlay?.style.setProperty("visibility", "hidden");
};
const showSelectionOverlay = (overlay) => {
  if (!overlay?.hasAttribute(FOLIO_INPUT_HIDDEN_ATTRIBUTE))
    return;
  overlay.removeAttribute(FOLIO_INPUT_HIDDEN_ATTRIBUTE);
  overlay.style.removeProperty("visibility");
};
const AUTOCOMPLETE_GHOST_MIN_WIDTH = 100;
const EMPTY_PLUGINS = [];
const EMPTY_TEMPLATE_PREVIEW_ENTRIES = [];
const EMPTY_TEMPLATE_PREVIEW_HIDDEN = [];
const EMPTY_AI_SUGGESTIONS = [];
const EMPTY_SELECTION_RECTS = [];
const DEFERRED_KEYDOWN_REPLAY_KEYS = new Set([
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "Backspace",
  "Delete",
  "End",
  "Enter",
  "Home",
  "PageDown",
  "PageUp",
  "Tab"
]);
const DEFERRED_MODIFIER_KEYDOWN_REPLAY_KEYS = new Set([
  "a",
  "b",
  "i",
  "u",
  "v",
  "x",
  "y",
  "z"
]);
const isPlainTextInputEvent = (event) => event.key.length === 1 && !event.altKey && !event.ctrlKey && !event.metaKey && !event.nativeEvent.isComposing;
const isDeferredEditorKeyDown = (event) => {
  if (event.nativeEvent.isComposing) {
    return true;
  }
  if (DEFERRED_KEYDOWN_REPLAY_KEYS.has(event.key)) {
    return true;
  }
  if (event.metaKey || event.ctrlKey) {
    return DEFERRED_MODIFIER_KEYDOWN_REPLAY_KEYS.has(event.key.toLowerCase());
  }
  return isReadOnlyEditKey(event);
};
const toDeferredKeyboardEventInit = (event) => ({
  altKey: event.altKey,
  bubbles: true,
  cancelable: true,
  code: event.code,
  composed: true,
  ctrlKey: event.ctrlKey,
  isComposing: event.nativeEvent.isComposing,
  key: event.key,
  location: event.location,
  metaKey: event.metaKey,
  repeat: event.repeat,
  shiftKey: event.shiftKey
});
const replayDeferredKeyDown = (view, eventInit) => {
  view.dom.dispatchEvent(new KeyboardEvent("keydown", eventInit));
};
const containerStyles = {
  position: "relative",
  width: "100%",
  minHeight: "100%",
  overflow: "visible",
  backgroundColor: "var(--doc-bg, #f8f9fa)"
};
const VIEWPORT_PADDING_TOP = 24;
const viewportStyles = {
  position: "relative",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  paddingTop: VIEWPORT_PADDING_TOP,
  paddingBottom: 24,
  backgroundColor: "transparent"
};
var selectionGeometryPromise = null;
const loadSelectionGeometry = () => {
  selectionGeometryPromise ??= import("@stll/folio-core/layout-bridge/engine/selectionRects").catch((error) => {
    selectionGeometryPromise = null;
    throw error;
  });
  return selectionGeometryPromise;
};
const createPagedRuntime = (emitter) => {
  let inputs = null;
  let selectionUpdate = null;
  const readInputs = () => inputs ?? panic("Paged runtime inputs must be committed before use.");
  return {
    commit: (next) => {
      inputs = next;
    },
    commitSelectionUpdate: (next) => {
      selectionUpdate = next;
    },
    updateSelection: (state) => {
      const update = selectionUpdate ?? panic("Selection callback must be committed before use.");
      update(state);
    },
    folioEditor: createFolioEditor({
      getEditorApi: () => readInputs().controller.getEditorApi(),
      getLayout: () => readInputs().controller.getLayout(),
      runLayout: (state, options) => readInputs().controller.runLayout(state, options),
      getDocumentIO: () => readInputs().controller.getDocumentIO(),
      emitter
    }),
    hyphenationReadiness: createHyphenationReadiness({
      relayout: () => readInputs().hyphenation.relayout(),
      onError: (error) => readInputs().hyphenation.onError(error)
    }),
    layoutScheduler: createLayoutScheduler({
      readState: () => readInputs().readState(),
      runLayout: (state, options) => readInputs().controller.runLayout(state, options),
      ...TRANSACTION_LAYOUT_TIMING,
      clock: browserClock
    })
  };
};
function HfCaretOverlay(t0) {
  let $ = _c9(23);
  let { selection, getSurface, zoom } = t0;
  let t1;
  if ($[0] === __MEMO_CACHE_SENTINEL)
    t1 = {
      caret: null,
      pagesContainer: null
    }, $[0] = t1;
  else
    t1 = $[0];
  let [caretProjection, setCaretProjection] = useEqualState(t1);
  let { caret, pagesContainer: portalTarget } = caretProjection;
  let t2;
  if ($[1] === __MEMO_CACHE_SENTINEL)
    t2 = [], $[1] = t2;
  else
    t2 = $[1];
  let [rangeRects, setRangeRects] = useEqualState(t2);
  let { rId, kind, from, to, pageNumber } = selection;
  let t3, t4;
  if ($[2] !== from || $[3] !== getSurface || $[4] !== kind || $[5] !== pageNumber || $[6] !== rId || $[7] !== setCaretProjection || $[8] !== setRangeRects || $[9] !== to || $[10] !== zoom)
    t3 = () => {
      let { pagesContainer, hiddenHost } = getSurface(rId);
      if (!pagesContainer) {
        return;
      }
      let recompute = () => {
        let currentSurface = getSurface(rId);
        let cr = pagesContainer.getBoundingClientRect();
        let zoomDivisor = zoom !== 0 ? zoom : 1;
        let geometry = resolveHeaderFooterSelectionGeometry(pagesContainer, {
          rId,
          kind,
          from,
          to,
          ...pageNumber === undefined ? {} : {
            pageNumber
          }
        }, zoomDivisor);
        setCaretProjection({
          caret: geometry.caret,
          pagesContainer
        });
        setRangeRects(geometry.ranges);
        if (geometry.caret) {
          syncImeCaretAnchor({
            hiddenHost: currentSurface.hiddenHost,
            editorView: currentSurface.editorView,
            visibleCaret: {
              left: cr.left + geometry.caret.x * zoomDivisor,
              top: cr.top + geometry.caret.y * zoomDivisor
            }
          });
          return;
        }
        syncImeCaretAnchor({
          hiddenHost: currentSurface.hiddenHost,
          editorView: currentSurface.editorView,
          visibleCaret: null
        });
      };
      recompute();
      let onPainted = () => recompute();
      let animationFrame = null;
      let scheduleRecompute = () => {
        if (animationFrame !== null)
          cancelAnimationFrame(animationFrame);
        animationFrame = requestAnimationFrame(() => {
          animationFrame = null;
          recompute();
        });
      };
      pagesContainer.addEventListener(PAINTER_PAINTED_EVENT, onPainted);
      hiddenHost?.addEventListener("focusin", recompute);
      hiddenHost?.addEventListener("compositionend", scheduleRecompute);
      window.addEventListener("scroll", scheduleRecompute, true);
      return () => {
        if (animationFrame !== null)
          cancelAnimationFrame(animationFrame);
        pagesContainer.removeEventListener(PAINTER_PAINTED_EVENT, onPainted);
        hiddenHost?.removeEventListener("focusin", recompute);
        hiddenHost?.removeEventListener("compositionend", scheduleRecompute);
        window.removeEventListener("scroll", scheduleRecompute, true);
        resetImeCaretAnchor(hiddenHost);
      };
    }, t4 = [
      rId,
      kind,
      from,
      to,
      pageNumber,
      getSurface,
      zoom,
      setCaretProjection,
      setRangeRects
    ], $[2] = from, $[3] = getSurface, $[4] = kind, $[5] = pageNumber, $[6] = rId, $[7] = setCaretProjection, $[8] = setRangeRects, $[9] = to, $[10] = zoom, $[11] = t3, $[12] = t4;
  else
    t3 = $[11], t4 = $[12];
  useEffect7(t3, t4);
  if (!portalTarget) {
    return null;
  }
  let t5;
  if ($[13] !== rangeRects)
    t5 = rangeRects.map(_temp3), $[13] = rangeRects, $[14] = t5;
  else
    t5 = $[14];
  let t6;
  if ($[15] !== caret)
    t6 = caret && /* @__PURE__ */ jsx9("div", {
      "data-testid": "hf-caret",
      style: {
        position: "absolute",
        left: caret.x,
        top: caret.y,
        width: 2,
        height: caret.height,
        backgroundColor: "var(--doc-canvas-text, #000)",
        pointerEvents: "none",
        zIndex: 11,
        animation: "folio-caret-blink 1060ms steps(1, end) infinite"
      }
    }), $[15] = caret, $[16] = t6;
  else
    t6 = $[16];
  let t7;
  if ($[17] !== t5 || $[18] !== t6)
    t7 = /* @__PURE__ */ jsxs5(Fragment, {
      children: [
        t5,
        t6
      ]
    }), $[17] = t5, $[18] = t6, $[19] = t7;
  else
    t7 = $[19];
  let t8;
  if ($[20] !== portalTarget || $[21] !== t7)
    t8 = createPortal(t7, portalTarget), $[20] = portalTarget, $[21] = t7, $[22] = t8;
  else
    t8 = $[22];
  return t8;
}
function renderHfFromContentOrPm(hf, rId, hfPMs, contentWidth, metrics, options) {
  if (!hf) {
    return;
  }
  const optsWithRId = rId ? { ...options, rId } : options;
  const view = rId ? hfPMs?.getView(rId) : null;
  if (view) {
    return convertHeaderFooterPmDocToContent(view.state.doc, contentWidth, metrics, optsWithRId);
  }
  return convertHeaderFooterToContent(hf, contentWidth, metrics, optsWithRId);
}
function renderHeaderFooterContentByRId(source, hfPMs, contentWidth, metrics, options) {
  if (!source || source.size === 0) {
    return;
  }
  const rendered = new Map;
  for (const [rId, hf] of source) {
    const content = renderHfFromContentOrPm(hf, rId, hfPMs, contentWidth, metrics, options);
    if (content) {
      rendered.set(rId, content);
    }
  }
  return rendered.size > 0 ? rendered : undefined;
}
const getPageOverlayOffset = (pagesContainer, zoom) => {
  const overlay = pagesContainer.parentElement?.querySelector('[data-testid="selection-overlay"]');
  const firstPage = pagesContainer.querySelector(".layout-page");
  if (!overlay || !firstPage) {
    return null;
  }
  const overlayRect = overlay.getBoundingClientRect();
  const pageRect = firstPage.getBoundingClientRect();
  return {
    x: (pageRect.left - overlayRect.left) / zoom,
    y: (pageRect.top - overlayRect.top) / zoom
  };
};
function buildLayoutInputSignature(options) {
  return stableJsonStringify(options);
}
function stableJsonStringify(value) {
  return JSON.stringify(value, (_key, nestedValue) => {
    if (nestedValue instanceof Map) {
      return Array.from(nestedValue.entries());
    }
    return nestedValue;
  });
}
function describeInvalidHighlightMarks(doc) {
  const invalidHighlights = [];
  const validHighlightColors = new Set([
    "black",
    "blue",
    "cyan",
    "darkBlue",
    "darkCyan",
    "darkGray",
    "darkGreen",
    "darkMagenta",
    "darkRed",
    "darkYellow",
    "green",
    "lightGray",
    "magenta",
    "none",
    "red",
    "white",
    "yellow"
  ]);
  const visit = (node, path) => {
    for (const [index, mark] of node.marks.entries()) {
      if (mark.type.name === "highlight" && !validHighlightColors.has(String(mark.attrs["color"]))) {
        invalidHighlights.push(`${path}.marks[${index}]=${JSON.stringify(mark.attrs)}`);
      }
    }
    node.forEach((child, _offset, index) => {
      visit(child, `${path}.content[${index}]`);
    });
  };
  visit(doc, "doc");
  return invalidHighlights.join("; ");
}
const remoteNameLayerStyles = {
  position: "absolute",
  top: 0,
  bottom: 0,
  left: "50%",
  width: "100vw",
  transform: "translateX(-50%)",
  pointerEvents: "none",
  zIndex: 20,
  overflow: "visible"
};
const RemoteSelectionOverlay = (t0) => {
  let $ = _c9(23);
  let { blocks, layout, measures, getPagesContainer, remoteSelection, zoom } = t0;
  let [geometry, setGeometry] = useEqualState(null);
  let t1, t2;
  if ($[0] !== blocks || $[1] !== getPagesContainer || $[2] !== layout || $[3] !== measures || $[4] !== remoteSelection.anchor || $[5] !== remoteSelection.head || $[6] !== setGeometry || $[7] !== zoom)
    t1 = () => {
      let cancelled = false;
      loadSelectionGeometry().then((t3) => {
        let { getCaretPosition, selectionToRects } = t3;
        if (cancelled) {
          return;
        }
        let pagesContainer = getPagesContainer();
        let offset = pagesContainer ? getPageOverlayOffset(pagesContainer, zoom) : null;
        if (!offset) {
          setGeometry(null);
          return;
        }
        let from = Math.min(remoteSelection.anchor, remoteSelection.head);
        let to = Math.max(remoteSelection.anchor, remoteSelection.head);
        let nextSelectionRects = selectionToRects(layout, blocks, measures, from, to).map((rect) => ({
          height: rect.height,
          pageIndex: rect.pageIndex,
          width: rect.width,
          x: rect.x + offset.x,
          y: rect.y + offset.y
        }));
        let caretBase = getCaretPosition(layout, blocks, measures, remoteSelection.head);
        let caretPosition = caretBase ? {
          ...caretBase,
          x: caretBase.x + offset.x,
          y: caretBase.y + offset.y
        } : null;
        setGeometry((previous) => retainRemoteSelectionGeometry(previous, {
          caretPosition,
          selectionRects: nextSelectionRects
        }));
      }, () => {
        if (!cancelled)
          setGeometry(null);
      });
      return () => {
        cancelled = true;
      };
    }, t2 = [
      blocks,
      layout,
      measures,
      getPagesContainer,
      remoteSelection.anchor,
      remoteSelection.head,
      zoom,
      setGeometry
    ], $[0] = blocks, $[1] = getPagesContainer, $[2] = layout, $[3] = measures, $[4] = remoteSelection.anchor, $[5] = remoteSelection.head, $[6] = setGeometry, $[7] = zoom, $[8] = t1, $[9] = t2;
  else
    t1 = $[8], t2 = $[9];
  useEffect7(t1, t2);
  if (!geometry) {
    return null;
  }
  let { caretPosition: caretPosition_0, selectionRects } = geometry;
  const t3 = `color-mix(in srgb, ${remoteSelection.color} 24%, transparent)`;
  let t4;
  if ($[10] !== caretPosition_0 || $[11] !== remoteSelection.color || $[12] !== selectionRects || $[13] !== t3)
    t4 = /* @__PURE__ */ jsx9(SelectionOverlay, {
      blinkInterval: 0,
      caretColor: remoteSelection.color,
      caretPosition: caretPosition_0,
      caretWidth: 2,
      isFocused: true,
      selectionColor: t3,
      selectionRects
    }), $[10] = caretPosition_0, $[11] = remoteSelection.color, $[12] = selectionRects, $[13] = t3, $[14] = t4;
  else
    t4 = $[14];
  let t5;
  if ($[15] !== caretPosition_0 || $[16] !== remoteSelection.color || $[17] !== remoteSelection.name || $[18] !== remoteSelection.peer)
    t5 = caretPosition_0 && /* @__PURE__ */ jsx9("div", {
      style: remoteNameLayerStyles,
      children: /* @__PURE__ */ jsx9("div", {
        className: "pointer-events-none absolute z-20 rounded-sm px-1 py-0.5 text-[10px] leading-none shadow-sm",
        "data-peer": remoteSelection.peer,
        style: {
          backgroundColor: remoteSelection.color,
          color: "var(--background)",
          left: caretPosition_0.x,
          top: Math.max(0, caretPosition_0.y - 18)
        },
        children: remoteSelection.name
      })
    }), $[15] = caretPosition_0, $[16] = remoteSelection.color, $[17] = remoteSelection.name, $[18] = remoteSelection.peer, $[19] = t5;
  else
    t5 = $[19];
  let t6;
  if ($[20] !== t4 || $[21] !== t5)
    t6 = /* @__PURE__ */ jsxs5(Fragment, {
      children: [
        t4,
        t5
      ]
    }), $[20] = t4, $[21] = t5, $[22] = t6;
  else
    t6 = $[22];
  return t6;
};
const pagesContainerStyles = {
  position: "relative",
  display: "flex",
  flexDirection: "column",
  alignItems: "center"
};
function computeAnchorPositions(state, layout, blocks, measures, _renderedPageGap, options, getCaretPosition) {
  const positions = new Map;
  if (!state) {
    return positions;
  }
  const { doc: pmDoc, schema } = state;
  const commentType = schema.marks["comment"];
  const insertionType = options.includeRevisions ? schema.marks["insertion"] : undefined;
  const deletionType = options.includeRevisions ? schema.marks["deletion"] : undefined;
  if (!commentType && !insertionType && !deletionType) {
    return positions;
  }
  const seen = new Set;
  const contentOffset = VIEWPORT_PADDING_TOP;
  pmDoc.descendants((node, pos) => {
    if (!node.isText) {
      return;
    }
    for (const mark of node.marks) {
      let key = null;
      if (commentType && mark.type === commentType) {
        key = `comment-${mark.attrs["commentId"]}`;
      } else if (insertionType && mark.type === insertionType || deletionType && mark.type === deletionType) {
        key = `revision-${mark.attrs["revisionId"]}`;
      }
      if (!key || seen.has(key)) {
        continue;
      }
      seen.add(key);
      const caret = getCaretPosition(layout, blocks, measures, pos);
      if (caret) {
        positions.set(key, caret.y + contentOffset);
        continue;
      }
      for (let pi = 0;pi < layout.pages.length; pi++) {
        const page = layout.pages[pi];
        let found = false;
        for (const frag of page.fragments) {
          const fStart = frag.pmStart ?? 0;
          const fEnd = frag.pmEnd ?? fStart;
          if (pos < fStart || pos > fEnd) {
            continue;
          }
          const rowOffsetY = frag.kind === "table" ? getTableRowOffset(blocks, measures, frag, pos) : 0;
          positions.set(key, frag.y + rowOffsetY + getPageTop(layout, pi) + contentOffset);
          found = true;
          break;
        }
        if (found) {
          break;
        }
      }
    }
  });
  return positions;
}
function getTableRowOffset(blocks, measures, frag, pmPos) {
  const blockIdx = blocks.findIndex((b) => b.id === frag.blockId);
  if (blockIdx === -1) {
    return 0;
  }
  const tBlock = blocks[blockIdx];
  const tMeasure = measures[blockIdx];
  if (tBlock.kind !== "table" || tMeasure.kind !== "table") {
    return 0;
  }
  let offsetY = 0;
  for (let ri = frag.fromRow;ri < frag.toRow; ri++) {
    const row = tBlock.rows[ri];
    if (!row) {
      break;
    }
    const posInRow = row.cells.some((cell) => cell.blocks.some((b) => {
      const s = b.pmStart ?? 0;
      const e = b.pmEnd ?? s;
      return pmPos >= s && pmPos <= e;
    }));
    if (posInRow) {
      break;
    }
    offsetY += tMeasure.rows[ri]?.height ?? 0;
  }
  return offsetY;
}
function getColumns(sectionProps) {
  const count = sectionProps?.columnCount ?? 1;
  if (count <= 1) {
    return;
  }
  const gap = twipsToPixels(sectionProps?.columnSpace ?? 720);
  const cols = {
    count,
    gap,
    equalWidth: sectionProps?.equalWidth ?? true
  };
  if (sectionProps?.separator !== undefined) {
    cols.separator = sectionProps.separator;
  }
  return cols;
}
function buildFootnoteRenderItems(pageFootnoteMap, footnoteContentMap, doc) {
  const result = new Map;
  if (!doc || !doc.package.footnotes) {
    return result;
  }
  const fnLookup = new Map;
  for (const fn of doc.package.footnotes) {
    if (fn.noteType && fn.noteType !== "normal") {
      continue;
    }
    fnLookup.set(fn.id, fn);
  }
  for (const [pageNumber, footnoteIds] of pageFootnoteMap) {
    const items = [];
    for (const fnId of footnoteIds) {
      const fn = fnLookup.get(fnId);
      if (!fn) {
        continue;
      }
      const content = footnoteContentMap.get(fnId);
      const displayNum = content?.displayNumber ?? 0;
      const text = getFootnoteText(fn);
      items.push({
        displayNumber: String(displayNum),
        noteId: fnId,
        text,
        ...content ? {
          content: {
            blocks: content.blocks,
            measures: content.measures,
            height: content.height
          }
        } : {}
      });
    }
    if (items.length > 0) {
      result.set(pageNumber, items);
    }
  }
  return result;
}
const PagedEditor = forwardRef4(function PagedEditor(props, ref) {
  const {
    accessibleName,
    document: document2,
    documentIO,
    documentIdentity,
    historyShortcuts,
    fonts: hostFonts,
    theme: _theme,
    hasTitlePg = false,
    headerContent,
    footerContent,
    firstPageHeaderContent,
    firstPageFooterContent,
    headerContentRId,
    footerContentRId,
    firstPageHeaderContentRId,
    firstPageFooterContentRId,
    readOnly = false,
    pageGap = DEFAULT_PAGE_GAP,
    zoom = 1,
    pageRenderer,
    markupView,
    showCommentHighlights = true,
    altChunkMarkerText,
    showMarginGuides = false,
    marginGuideColor,
    onDocumentChange,
    onReadOnlyEditAttempt,
    onCopy,
    onCut,
    onPaste,
    onSelectionChange,
    onSelectionTextChange,
    onEditorViewReady,
    onCanonicalHistory,
    onCanonicalHistoryDrop,
    onCanonicalPasteWarnings,
    externalPlugins = EMPTY_PLUGINS,
    showTemplateDirectives = true,
    canonicalRoom,
    extensionManager,
    suggestionModeActive = false,
    suggestionAuthor,
    onActiveNoteStoryChange,
    onHeaderFooterDoubleClick,
    hfEditMode,
    activeHeaderFooterRId,
    onBodyClick,
    className,
    style,
    pageEndGutter = 0,
    sidebarOverlay,
    scrollContainerRef: scrollContainerRefProp,
    onHyperlinkClick,
    onContextMenu,
    onAnchorPositionsChange,
    onPagesLayout,
    onError,
    anchorPositionMode = "comments-and-revisions",
    onAnonymizationTermClick,
    onAutocompleteChange,
    anonymizationTerms,
    onAnonymizationMatchesChange,
    derivedFields,
    selectedAnonymizationCanonical = null,
    anonymizationSelectionSeq
  } = props;
  const styles = document2?.package.styles;
  const sectionProperties = useMemo4(() => resolveEffectiveSectionProperties(document2 ? readModel(document2).package.document : undefined, hasTitlePg) ?? null, [document2, hasTitlePg]);
  const getScrollContainer = useCallback8(() => {
    if (scrollContainerRefProp && typeof scrollContainerRefProp === "object") {
      return getEditorScrollRoot2(scrollContainerRefProp.current);
    }
    return getEditorScrollRoot2(containerRef.current);
  }, [scrollContainerRefProp]);
  const containerRef = useRef9(null);
  const pagesContainerRef = useRef9(null);
  useLayoutEffect4(() => {
    if (!scrollContainerRefProp || typeof scrollContainerRefProp !== "object") {
      return;
    }
    const root = scrollContainerRefProp.current;
    if (!root || root.hasAttribute("data-folio-scroll")) {
      return;
    }
    root.setAttribute("data-folio-scroll", "");
    return () => root.removeAttribute("data-folio-scroll");
  }, [scrollContainerRefProp]);
  const [folioEmitter] = useState5(createFolioEditorEmitter);
  const folioEmitterRef = useRef9(folioEmitter);
  const [runtime] = useState5(() => createPagedRuntime(folioEmitter));
  const { folioEditor, hyphenationReadiness, layoutScheduler } = runtime;
  const hiddenPMRef = useRef9(null);
  const hfPMsRef = useRef9(null);
  const noteEditorRef = useRef9(null);
  const activeNoteStoryRef = useRef9(null);
  const [noteStoryActive, setNoteStoryActive] = useState5(false);
  const painterRef = useRef9(null);
  const handleActiveNoteStoryChange = useCallback8((story) => {
    activeNoteStoryRef.current = story;
    setNoteStoryActive(story !== null);
    onActiveNoteStoryChange?.(story);
  }, [onActiveNoteStoryChange]);
  useEffect7(() => {
    if (readOnly)
      noteEditorRef.current?.close();
  }, [readOnly]);
  const getPagesContainer = useCallback8(() => pagesContainerRef.current, []);
  const getHeaderFooterSurface = useCallback8((rId) => ({
    pagesContainer: pagesContainerRef.current,
    hiddenHost: hfPMsRef.current?.getHostElement() ?? null,
    editorView: hfPMsRef.current?.getView(rId) ?? null
  }), []);
  const getCanonicalApi = useCallback8(() => hiddenPMRef.current, []);
  const { handlePMKeyDown } = useVisualLineNavigation({ pagesContainerRef });
  const dragExtendRef = useRef9(() => {});
  const onSelectionChangeRef = useRef9(onSelectionChange);
  const onSelectionTextChangeRef = useRef9(onSelectionTextChange);
  const onEditorViewReadyRef = useRef9(onEditorViewReady);
  const onDocumentChangeRef = useRef9(onDocumentChange);
  const onPagesLayoutRef = useRef9(onPagesLayout);
  const onErrorRef = useRef9(onError);
  useLayoutEffect4(() => {
    onSelectionChangeRef.current = onSelectionChange;
    onSelectionTextChangeRef.current = onSelectionTextChange;
    onEditorViewReadyRef.current = onEditorViewReady;
    onDocumentChangeRef.current = onDocumentChange;
    onPagesLayoutRef.current = onPagesLayout;
    onErrorRef.current = onError;
  }, [
    onSelectionChange,
    onSelectionTextChange,
    onEditorViewReady,
    onDocumentChange,
    onPagesLayout,
    onError
  ]);
  const handleSessionRefusal = useCallback8((message, ground, error) => {
    onErrorRef.current?.(error ?? new CanonicalSessionRefusalError({ ground, message }));
  }, []);
  const [layout, setLayout] = useState5(null);
  const layoutRef = useRef9(null);
  const layoutDocumentRef = useRef9(documentIdentity);
  const [blocks, setBlocks] = useState5([]);
  const [measures, setMeasures] = useState5([]);
  const [shouldCreateHiddenEditorView, setShouldCreateHiddenEditorView] = useState5(false);
  const shouldFocusHiddenEditorOnReadyRef = useRef9(false);
  const layoutSessionRef = useRef9(createLayoutSession());
  const readPrecomputedInitialStateRef = useRef9(readNoHiddenEditorState);
  const precomputedInitialDocumentRef = useRef9(null);
  const preHiddenInitialLayoutDoneRef = useRef9(false);
  const pendingHiddenEditorSelectionRef = useRef9(null);
  const queuedInputBeforeHiddenEditorRef = useRef9([]);
  const pendingInitialFontWaitsRef = useRef9(new Set);
  const viewLayoutIdentityRef = useRef9(null);
  const layoutInputDeferredByFontWaitRef = useRef9(false);
  const [isFocused, setIsFocused] = useState5(false);
  const [selectionRects, setSelectionRects] = useEqualState([]);
  const [caretPosition, setCaretPositionState] = useEqualState(null);
  const selectionOverlayRef = useRef9(null);
  const committedCaretRef = useRef9(null);
  const [anonymizationRectGroups, setAnonymizationRectGroups] = useEqualState([]);
  const anonymizationMatchesRef = useRef9(NO_ANONYMIZATION_HIGHLIGHTS.matches);
  const onAnonymizationMatchesChangeRef = useRef9(onAnonymizationMatchesChange);
  useLayoutEffect4(() => {
    onAnonymizationMatchesChangeRef.current = onAnonymizationMatchesChange;
  });
  const [anonymizationOverlayRequestGate] = useState5(createLatestRequestGate);
  const autocompleteSuggestionRef = useRef9(IDLE_AUTOCOMPLETE);
  const onAutocompleteChangeRef = useRef9(onAutocompleteChange);
  const lastAutocompleteNotificationRef = useRef9(IDLE_AUTOCOMPLETE);
  const notifyAutocompleteChange = useCallback8((state) => {
    const notify = onAutocompleteChangeRef.current;
    if (notify === undefined || state === lastAutocompleteNotificationRef.current)
      return;
    lastAutocompleteNotificationRef.current = state;
    notify(state);
  }, []);
  useLayoutEffect4(() => {
    onAutocompleteChangeRef.current = onAutocompleteChange;
  });
  const [autocompleteOverlayRequestGate] = useState5(createLatestRequestGate);
  const [autocompleteCaret, setAutocompleteCaret] = useEqualState(null);
  const [autocompleteText, setAutocompleteText] = useEqualState("");
  const [autocompleteIsStreaming, setAutocompleteIsStreaming] = useState5(false);
  const [directiveProjection, setDirectiveProjection] = useEqualState({ groups: [], ranges: [] });
  const directiveRectGroups = directiveProjection.groups;
  const [directiveGutter, setDirectiveGutter] = useEqualState(null);
  const [directiveCaretPos, setDirectiveCaretPos] = useEqualState(null);
  const directivesRef = useRef9([]);
  const [directivesOverlayRequestGate] = useState5(createLatestRequestGate);
  const templatePreviewRef = useRef9({
    entries: EMPTY_TEMPLATE_PREVIEW_ENTRIES,
    hidden: EMPTY_TEMPLATE_PREVIEW_HIDDEN,
    mode: "plain"
  });
  const [aiSuggestionRectGroups, setAiSuggestionRectGroups] = useEqualState([]);
  const aiSuggestionsRef = useRef9({ suggestions: EMPTY_AI_SUGGESTIONS, focusedId: null });
  const [aiSuggestionsOverlayRequestGate] = useState5(createLatestRequestGate);
  const passageHighlightRangeRef = useRef9(null);
  const [passageHighlightRects, setPassageHighlightRects] = useEqualState([]);
  const [passageHighlightOverlayRequestGate] = useState5(createLatestRequestGate);
  const [remoteSelections, setRemoteSelections] = useEqualState([]);
  const suppressSelectionOverlayRef = useRef9(false);
  const revealSelectionOverlayTimerRef = useRef9(null);
  const setCaretPosition = useCallback8((next) => {
    setCaretPositionState(next);
    if (!suppressSelectionOverlayRef.current && structurallyEqual(committedCaretRef.current, next)) {
      showSelectionOverlay(selectionOverlayRef.current);
    }
  }, [setCaretPositionState]);
  useLayoutEffect4(() => {
    committedCaretRef.current = caretPosition;
    if (!suppressSelectionOverlayRef.current) {
      showSelectionOverlay(selectionOverlayRef.current);
    }
  }, [caretPosition]);
  const [selectionOverlayRequestGate] = useState5(createLatestRequestGate);
  const readPrecomputedInitialState = useMemo4(() => {
    if (shouldCreateHiddenEditorView || !document2)
      return readNoHiddenEditorState;
    return readHiddenEditorStateOnce({
      document: document2,
      styles,
      manager: extensionManager,
      externalPlugins,
      reason: "mount"
    });
  }, [
    shouldCreateHiddenEditorView,
    document2,
    styles,
    extensionManager,
    externalPlugins
  ]);
  useLayoutEffect4(() => {
    readPrecomputedInitialStateRef.current = readPrecomputedInitialState;
  }, [readPrecomputedInitialState]);
  const [selectedImageInfo, setSelectedImageInfo] = useEqualState(null);
  const [imageOverlayRequested, setImageOverlayRequested] = useState5(false);
  const isImageInteractingRef = useRef9(false);
  const buildImageSelectionInfo = useCallback8((el, pmPos) => {
    const imgTagCandidate = el.tagName === "IMG" ? el : el.querySelector("img");
    const imgTag = imgTagCandidate instanceof HTMLElement ? imgTagCandidate : null;
    const element = imgTag ?? el;
    const rect = element.getBoundingClientRect();
    const view = hiddenPMRef.current?.getView();
    return {
      element,
      pmPos,
      width: Math.round(rect.width / zoom),
      height: Math.round(rect.height / zoom),
      allowsDirectEdit: !!view && editableImageAt(view, pmPos) !== null
    };
  }, [zoom]);
  const isDraggingRef = useRef9(false);
  const dragAnchorRef = useRef9(null);
  const activeHfDragSurfaceRef = useRef9(null);
  const resizingHfSurfaceRef = useRef9(null);
  const ensureHiddenEditorView = useCallback8(({ focus = true } = {}) => {
    if (focus) {
      shouldFocusHiddenEditorOnReadyRef.current = true;
    } else if (!hiddenPMRef.current?.isViewRequested() && !hiddenPMRef.current?.getView()) {
      shouldFocusHiddenEditorOnReadyRef.current = false;
    }
    setShouldCreateHiddenEditorView(true);
    hiddenPMRef.current?.ensureView();
  }, []);
  const queueHiddenEditorSelection = useCallback8((selection) => {
    pendingHiddenEditorSelectionRef.current = selection;
    ensureHiddenEditorView();
  }, [ensureHiddenEditorView]);
  const queueHiddenEditorTextInput = useCallback8((text) => {
    queuedInputBeforeHiddenEditorRef.current.push({ type: "text", text });
  }, []);
  const queueHiddenEditorKeyDown = useCallback8((event) => {
    queuedInputBeforeHiddenEditorRef.current.push({
      type: "keydown",
      eventInit: toDeferredKeyboardEventInit(event)
    });
  }, []);
  const applyPendingHiddenEditorInput = useCallback8((view) => {
    const pendingSelection = pendingHiddenEditorSelectionRef.current;
    pendingHiddenEditorSelectionRef.current = null;
    if (pendingSelection?.type === "node") {
      try {
        view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, pendingSelection.pos)));
      } catch {}
    }
    if (pendingSelection?.type === "text") {
      const docEnd = view.state.doc.content.size;
      const anchor = Math.max(0, Math.min(pendingSelection.anchor, docEnd));
      const head = pendingSelection.head === undefined ? anchor : Math.max(0, Math.min(pendingSelection.head, docEnd));
      try {
        const selection = TextSelection.between(view.state.doc.resolve(anchor), view.state.doc.resolve(head));
        view.dispatch(view.state.tr.setSelection(selection));
      } catch {}
    }
    const queuedInput = queuedInputBeforeHiddenEditorRef.current;
    if (queuedInput.length === 0) {
      return;
    }
    queuedInputBeforeHiddenEditorRef.current = [];
    for (const input of queuedInput) {
      if (input.type === "text") {
        view.dom.dispatchEvent(new InputEvent("beforeinput", {
          inputType: "insertText",
          data: input.text,
          cancelable: true,
          bubbles: true
        }));
        continue;
      }
      replayDeferredKeyDown(view, input.eventInit);
    }
  }, []);
  const handleHiddenEditorKeyDown = useCallback8((view, event) => {
    if (pendingHiddenEditorSelectionRef.current || queuedInputBeforeHiddenEditorRef.current.length > 0) {
      applyPendingHiddenEditorInput(view);
    }
    if (getTemplateSlashMenu(view.state).active) {
      return false;
    }
    return handlePMKeyDown(view, event);
  }, [applyPendingHiddenEditorInput, handlePMKeyDown]);
  const isResizingColumnRef = useRef9(false);
  const resizeStartXRef = useRef9(0);
  const resizeColumnIndexRef = useRef9(0);
  const resizeTablePmStartRef = useRef9(0);
  const resizeOrigWidthsRef = useRef9({
    left: 0,
    right: 0
  });
  const resizeHandleRef = useRef9(null);
  const resizeBidiRef = useRef9(false);
  const isResizingRowRef = useRef9(false);
  const resizeStartYRef = useRef9(0);
  const resizeRowIndexRef = useRef9(0);
  const resizeRowTablePmStartRef = useRef9(0);
  const resizeRowOrigHeightRef = useRef9(0);
  const resizeRowMinimumHeightRef = useRef9(MIN_ROW_HEIGHT_TWIPS);
  const resizeRowHandleRef = useRef9(null);
  const resizeRowIsEdgeRef = useRef9(false);
  const isResizingRightEdgeRef = useRef9(false);
  const resizeRightEdgeStartXRef = useRef9(0);
  const resizeRightEdgeColIndexRef = useRef9(0);
  const resizeRightEdgePmStartRef = useRef9(0);
  const resizeRightEdgeOrigWidthRef = useRef9(0);
  const resizeRightEdgeHandleRef = useRef9(null);
  const isCellDraggingRef = useRef9(false);
  const cellDragAnchorPosRef = useRef9(null);
  const cellDragLastPmPosRef = useRef9(null);
  const cellDragOverflowXRef = useRef9(null);
  const cellDragContentEndRef = useRef9(null);
  const CELL_SELECT_OVERFLOW_PX = 5;
  const [tableInsertButton, setTableInsertButton] = useEqualState(null);
  const tableInsertHideTimerRef = useRef9(null);
  const clearTableInsertTimer = useCallback8(() => {
    if (tableInsertHideTimerRef.current) {
      clearTimeout(tableInsertHideTimerRef.current);
      tableInsertHideTimerRef.current = null;
    }
  }, []);
  useEffect7(() => () => {
    if (tableInsertHideTimerRef.current) {
      clearTimeout(tableInsertHideTimerRef.current);
    }
  }, []);
  const syncCoordinator = useMemo4(() => new LayoutSelectionGate, []);
  const pageSize = useMemo4(() => getPageSize(sectionProperties), [sectionProperties]);
  const documentSettings = document2?.package.settings;
  const margins = useMemo4(() => getMargins(sectionProperties, documentSettings), [sectionProperties, documentSettings]);
  const columns = useMemo4(() => getColumns(sectionProperties), [sectionProperties]);
  const contentWidth = pageSize.w - margins.left - margins.right;
  const defaultTabStop = document2?.package.settings?.defaultTabStop;
  const mirrorMargins = document2?.package.settings?.mirrorMargins === true;
  const sectionHeaderFooterRefs = useMemo4(() => resolveSectionHeaderFooterRefs(document2 && readModel(document2)), [document2]);
  const layoutInputSignature = useMemo4(() => buildLayoutInputSignature({
    columns,
    markupView,
    showCommentHighlights,
    altChunkMarkerText,
    contentWidth,
    defaultTabStop,
    mirrorMargins,
    firstPageFooterContent,
    firstPageHeaderContent,
    footerContent,
    headerContent,
    headerContentRId,
    footerContentRId,
    firstPageHeaderContentRId,
    firstPageFooterContentRId,
    sectionHeaderFooterRefs,
    margins,
    pageGap,
    pageSize,
    sectionProperties,
    styles,
    theme: _theme
  }), [
    columns,
    markupView,
    showCommentHighlights,
    altChunkMarkerText,
    contentWidth,
    defaultTabStop,
    mirrorMargins,
    firstPageFooterContent,
    firstPageHeaderContent,
    footerContent,
    headerContent,
    headerContentRId,
    footerContentRId,
    firstPageHeaderContentRId,
    firstPageFooterContentRId,
    sectionHeaderFooterRefs,
    margins,
    pageGap,
    pageSize,
    sectionProperties,
    styles,
    _theme
  ]);
  const painter = useMemo4(() => new LayoutPainter({
    pageGap,
    showShadow: false
  }), [pageGap]);
  useLayoutEffect4(() => {
    painterRef.current = painter;
  }, [painter]);
  useLayoutEffect4(() => {
    const pagesContainer = pagesContainerRef.current;
    return () => {
      if (pagesContainer)
        releaseDisplayPageResources(pagesContainer);
    };
  }, []);
  useEffect7(() => hyphenationReadiness.cancel, [hyphenationReadiness]);
  const laidOutLayoutInputSignatureRef = useRef9(null);
  const pageRendererRef = useRef9(pageRenderer);
  const displayListPainterLoaderRef = useRef9(null);
  const readDisplayListPainter = useCallback8(() => {
    displayListPainterLoaderRef.current ??= createDisplayListPainterLoader({
      onReady: () => {
        if (pageRendererRef.current !== PAGE_RENDERER.displayList || !pagesContainerRef.current || pendingInitialFontWaitsRef.current.size > 0)
          return;
        const state = hiddenPMRef.current?.getView()?.state ?? readPrecomputedInitialStateRef.current();
        if (state)
          runLayoutPipelineRef.current(state, { reason: "layout-input" });
      },
      onError: (error) => {
        if (pagesContainerRef.current && pageRendererRef.current === PAGE_RENDERER.displayList)
          onErrorRef.current?.(error);
      }
    });
    return displayListPainterLoaderRef.current();
  }, []);
  const runLayoutPipeline = useCallback8((state, options = {}) => {
    const displayListPagePainter = pageRenderer === PAGE_RENDERER.displayList ? readDisplayListPainter() : undefined;
    if (pageRenderer === PAGE_RENDERER.displayList && !displayListPagePainter)
      return;
    const outcome = runLayoutPipelineCompute({
      contentWidth,
      columns,
      pageSize,
      margins,
      pageGap,
      showMarginGuides,
      marginGuideColor,
      ...displayListPagePainter ? { displayListPagePainter } : {},
      syncCoordinator,
      headerContent,
      footerContent,
      firstPageHeaderContent,
      firstPageFooterContent,
      headerContentRId,
      footerContentRId,
      firstPageHeaderContentRId,
      firstPageFooterContentRId,
      sectionHeaderFooterRefs,
      theme: _theme,
      sectionProperties,
      document: document2,
      defaultTabStop,
      mirrorMargins,
      styles,
      layout: layoutRef.current,
      hfPMs: hfPMsRef.current,
      painter: painterRef.current,
      pagesContainer: pagesContainerRef.current,
      session: layoutSessionRef.current,
      renderHfFromContentOrPm,
      renderHeaderFooterContentByRId,
      readFontSetSignature,
      buildFootnoteRenderItems,
      describeInvalidHighlightMarks,
      emptyTemplatePreviewEntries: EMPTY_TEMPLATE_PREVIEW_ENTRIES,
      emptyTemplatePreviewHidden: EMPTY_TEMPLATE_PREVIEW_HIDDEN,
      hyphenationReadiness,
      markupView,
      showCommentHighlights,
      ...altChunkMarkerText === undefined ? {} : { altChunkMarkerText }
    }, state, options);
    if (outcome.blocks) {
      setBlocks(outcome.blocks);
    }
    if (outcome.measures !== undefined) {
      setMeasures(outcome.measures);
    }
    if (outcome.blockLookup) {
      painterRef.current?.setBlockLookup(outcome.blockLookup);
    }
    if (outcome.layout) {
      layoutRef.current = outcome.layout;
      layoutDocumentRef.current = documentIdentity;
      setLayout(outcome.layout);
      laidOutLayoutInputSignatureRef.current = layoutInputSignature;
      folioEmitterRef.current.emit("layoutComplete", outcome.layout);
    }
  }, [
    contentWidth,
    columns,
    pageSize,
    margins,
    pageGap,
    showMarginGuides,
    marginGuideColor,
    pageRenderer,
    readDisplayListPainter,
    syncCoordinator,
    headerContent,
    footerContent,
    firstPageHeaderContent,
    firstPageFooterContent,
    headerContentRId,
    footerContentRId,
    firstPageHeaderContentRId,
    firstPageFooterContentRId,
    sectionHeaderFooterRefs,
    _theme,
    sectionProperties,
    document2,
    documentIdentity,
    defaultTabStop,
    mirrorMargins,
    styles,
    markupView,
    showCommentHighlights,
    altChunkMarkerText,
    layoutInputSignature,
    hyphenationReadiness
  ]);
  const runLayoutPipelineRef = useRef9(runLayoutPipeline);
  useLayoutEffect4(() => {
    runLayoutPipelineRef.current = runLayoutPipeline;
    pageRendererRef.current = pageRenderer;
  }, [runLayoutPipeline, pageRenderer]);
  const runLayoutInputDeferredByFontWait = useCallback8(() => {
    if (!layoutInputDeferredByFontWaitRef.current || pendingInitialFontWaitsRef.current.size > 0)
      return;
    layoutInputDeferredByFontWaitRef.current = false;
    const state = hiddenPMRef.current?.getView()?.state ?? layoutSessionRef.current.lastEditorState;
    if (state)
      runLayoutPipelineRef.current(state, { reason: "layout-input" });
  }, []);
  const documentIORef = useRef9(documentIO);
  useLayoutEffect4(() => {
    documentIORef.current = documentIO;
  }, [documentIO]);
  useLayoutEffect4(() => {
    runtime.commit({
      controller: {
        getEditorApi: () => hiddenPMRef.current,
        getLayout: () => layoutRef.current,
        runLayout: (state, options) => runLayoutPipelineRef.current(state, options),
        getDocumentIO: () => documentIORef.current
      },
      hyphenation: {
        relayout: () => {
          const view = hiddenPMRef.current?.getView();
          const state = view?.state ?? layoutSessionRef.current.lastEditorState;
          if (!state)
            return;
          runLayoutPipelineRef.current(state, {
            reason: "hyphenation-ready"
          });
          if (view)
            runtime.updateSelection(view.state);
        },
        onError: (error) => onErrorRef.current?.(error)
      },
      readState: () => hiddenPMRef.current?.getState() ?? readPrecomputedInitialStateRef.current()
    });
  }, [runtime]);
  const getActiveEditorStory = useCallback8(() => resolveActiveEditorStory({
    bodyView: folioEditor.getView(),
    headerFooterView: hfEditMode && activeHeaderFooterRId ? hfPMsRef.current?.getView(activeHeaderFooterRId) ?? null : null,
    noteView: noteEditorRef.current?.getActiveView() ?? null
  }), [activeHeaderFooterRId, folioEditor, hfEditMode]);
  const getCanonicalActiveStory = useCallback8(() => {
    const note = activeNoteStoryRef.current;
    if (note)
      return { kind: note.kind, id: note.noteId };
    if (hfEditMode && activeHeaderFooterRId)
      return { kind: hfEditMode, rId: activeHeaderFooterRId };
    return "main";
  }, [hfEditMode, activeHeaderFooterRId]);
  const paintSettings = useMemo4(() => ({ marginGuideColor, showMarginGuides, pageRenderer }), [marginGuideColor, showMarginGuides, pageRenderer]);
  const previousPaintSettingsRef = useRef9(null);
  useEffect7(() => {
    const previous = previousPaintSettingsRef.current;
    previousPaintSettingsRef.current = paintSettings;
    if (previous === null || previous === paintSettings)
      return;
    folioEditor.relayout();
  }, [folioEditor, paintSettings]);
  const documentChangeNotifyTimerRef = useRef9(null);
  const noteChangeNotifyTimerRef = useRef9(null);
  const documentModelRef = useRef9(document2);
  useLayoutEffect4(() => {
    documentModelRef.current = document2;
  }, [document2]);
  const cancelNoteChangeNotification = useCallback8(() => {
    if (noteChangeNotifyTimerRef.current === null)
      return;
    window.clearTimeout(noteChangeNotifyTimerRef.current);
    noteChangeNotifyTimerRef.current = null;
  }, []);
  const compositionNotificationRetryRef = useRef9(null);
  const noteNotificationDocumentRef = useRef9(documentIdentity);
  useEffect7(() => {
    if (noteNotificationDocumentRef.current === documentIdentity)
      return;
    noteNotificationDocumentRef.current = documentIdentity;
    cancelNoteChangeNotification();
  }, [documentIdentity, cancelNoteChangeNotification]);
  const settledDocumentChange = useCallback8(() => {
    const model = hiddenPMRef.current?.readCanonicalDocument() ?? null;
    return model === null ? null : settledChangeOf(model);
  }, []);
  const flushDocumentChangeNotification = useCallback8(() => {
    const flush = () => {
      if (documentChangeNotifyTimerRef.current !== null) {
        window.clearTimeout(documentChangeNotifyTimerRef.current);
        documentChangeNotifyTimerRef.current = null;
      }
      if (hiddenPMRef.current?.isCanonicalComposing()) {
        const activeView = getActiveEditorStory().view ?? panic("Canonical composition requires an editor view.");
        if (compositionNotificationRetryRef.current === null) {
          compositionNotificationRetryRef.current = afterCanonicalCompositionSettles(activeView, () => {
            compositionNotificationRetryRef.current = null;
            flush();
          });
        }
        return;
      }
      compositionNotificationRetryRef.current?.();
      compositionNotificationRetryRef.current = null;
      const change = settledDocumentChange();
      if (change) {
        cancelNoteChangeNotification();
        noteEditorRef.current?.sync();
        hfPMsRef.current?.sync();
        onDocumentChangeRef.current?.(change);
        folioEmitterRef.current.emit("docChange", change.forHost);
      }
    };
    flush();
  }, [
    getActiveEditorStory,
    settledDocumentChange,
    cancelNoteChangeNotification
  ]);
  const readCanonicalDocument = useCallback8(() => hiddenPMRef.current?.readCanonicalDocument() ?? null, []);
  const scheduleDocumentChangeNotification = useCallback8(() => {
    if (documentChangeNotifyTimerRef.current !== null) {
      window.clearTimeout(documentChangeNotifyTimerRef.current);
    }
    documentChangeNotifyTimerRef.current = window.setTimeout(() => {
      documentChangeNotifyTimerRef.current = null;
      flushDocumentChangeNotification();
    }, DOCUMENT_CHANGE_NOTIFY_DELAY_MS);
  }, [flushDocumentChangeNotification]);
  const scheduleLayout = useCallback8(() => {
    layoutScheduler.schedule();
  }, [layoutScheduler]);
  useEffect7(() => () => {
    layoutScheduler.dispose();
    compositionNotificationRetryRef.current?.();
    compositionNotificationRetryRef.current = null;
    if (documentChangeNotifyTimerRef.current !== null) {
      window.clearTimeout(documentChangeNotifyTimerRef.current);
      documentChangeNotifyTimerRef.current = null;
    }
    cancelNoteChangeNotification();
  }, [layoutScheduler, cancelNoteChangeNotification]);
  const getCaretFromDom = useCallback8((pmPos, currentZoom = 1) => {
    const pagesContainer = pagesContainerRef.current;
    if (!pagesContainer)
      return null;
    const overlay = pagesContainer.parentElement?.querySelector('[data-testid="selection-overlay"]');
    if (!overlay)
      return null;
    const overlayRect = overlay.getBoundingClientRect();
    const caret = getCaretPositionFromDom(pagesContainer, pmPos, overlayRect);
    return caret ? {
      x: caret.x / currentZoom,
      y: caret.y / currentZoom,
      height: caret.height / currentZoom,
      pageIndex: caret.pageIndex
    } : null;
  }, []);
  const refreshBodyImeCaretAnchor = useCallback8(() => {
    const view = hiddenPMRef.current?.getView();
    if (!view) {
      return;
    }
    const { selection } = view.state;
    const domCaret = selection.empty ? getCaretFromDom(visibleCaretPosition(projectMarkupView(view.state, markupView), selection.head), zoom) : null;
    const overlay = pagesContainerRef.current?.parentElement?.querySelector('[data-testid="selection-overlay"]');
    const overlayRect = overlay?.getBoundingClientRect();
    syncImeCaretAnchor({
      hiddenHost: hiddenPMRef.current?.getHostElement(),
      editorView: view,
      visibleCaret: domCaret && overlayRect ? {
        left: overlayRect.left + domCaret.x * zoom,
        top: overlayRect.top + domCaret.y * zoom
      } : null
    });
  }, [getCaretFromDom, zoom, markupView]);
  const paintRange = useCallback8((state, isCurrentRequest) => {
    if (!layout || blocks.length === 0)
      return;
    const { from, to } = state.selection;
    const overlay = pagesContainerRef.current?.parentElement?.querySelector('[data-testid="selection-overlay"]');
    if (overlay && pagesContainerRef.current) {
      const overlayRect = overlay.getBoundingClientRect();
      const pages = visibleSelectionPages(pagesContainerRef.current);
      const domRects = getSelectionRectsFromDom(pagesContainerRef.current, from, to, overlayRect, pages).map((rect) => ({
        pageIndex: rect.pageIndex,
        x: rect.x / zoom,
        y: rect.y / zoom,
        width: rect.width / zoom,
        height: rect.height / zoom
      }));
      if (domRects.length > 0 || pages?.size === 0) {
        setSelectionRects(domRects);
      } else {
        const firstPage = pagesContainerRef.current.querySelector(".layout-page");
        if (firstPage) {
          const pageRect = firstPage.getBoundingClientRect();
          const pageOffsetX = (pageRect.left - overlayRect.left) / zoom;
          const pageOffsetY = (pageRect.top - overlayRect.top) / zoom;
          setSelectionRects([]);
          loadSelectionGeometry().then(({ selectionToRects }) => {
            if (!isCurrentRequest()) {
              return;
            }
            const rects = selectionToRects(layout, blocks, measures, from, to, pages?.keys());
            const adjustedRects = rects.map((rect) => ({
              height: rect.height,
              pageIndex: rect.pageIndex,
              width: rect.width,
              x: rect.x + pageOffsetX,
              y: rect.y + pageOffsetY
            }));
            setSelectionRects(adjustedRects);
            return;
          }, () => {
            if (isCurrentRequest()) {
              setSelectionRects([]);
            }
            return;
          });
        } else {
          setSelectionRects([]);
        }
      }
    } else {
      setSelectionRects([]);
    }
  }, [layout, blocks, measures, zoom, setSelectionRects]);
  const updateSelectionOverlay = useCallback8((state) => {
    const { from, to } = state.selection;
    const isCurrentRequest = selectionOverlayRequestGate.begin();
    if (directivesRef.current.length > 0) {
      setDirectiveCaretPos(state.selection.head);
    }
    onSelectionChangeRef.current?.(from, to);
    folioEmitterRef.current.emit("selectionChange", { from, to });
    if (onSelectionTextChangeRef.current) {
      const text = from === to ? "" : state.doc.textBetween(from, to, " ", " ");
      onSelectionTextChangeRef.current({ from, to, text });
    }
    if (suppressSelectionOverlayRef.current) {
      setSelectionRects([]);
      return;
    }
    if (pagesContainerRef.current) {
      const prevSelected = pagesContainerRef.current.querySelectorAll(".layout-table-cell-selected");
      for (const el of Array.from(prevSelected)) {
        el.classList.remove("layout-table-cell-selected");
      }
      const sel = state.selection;
      const isCellSel = "$anchorCell" in sel && typeof sel.forEachCell === "function";
      if (isCellSel) {
        const selectedRanges = [];
        sel.forEachCell((node, pos) => {
          selectedRanges.push([pos, pos + node.nodeSize]);
        });
        const allCells = htmlQueryAll(pagesContainerRef.current, ".layout-table-cell");
        for (const cellEl of allCells) {
          const pmPos = readPaintedStart(cellEl);
          if (pmPos !== undefined) {
            for (const [start, end] of selectedRanges) {
              if (pmPos >= start && pmPos < end) {
                cellEl.classList.add("layout-table-cell-selected");
                break;
              }
            }
          }
        }
      }
    }
    if (!layout || blocks.length === 0) {
      syncImeCaretAnchor({
        hiddenHost: hiddenPMRef.current?.getHostElement(),
        editorView: hiddenPMRef.current?.getView(),
        visibleCaret: null
      });
      return;
    }
    if (from === to) {
      const caretPos = visibleCaretPosition(projectMarkupView(state, markupView), from);
      const domCaret = getCaretFromDom(caretPos, zoom);
      if (domCaret) {
        setCaretPosition(domCaret);
        const overlay = pagesContainerRef.current?.parentElement?.querySelector('[data-testid="selection-overlay"]');
        const overlayRect = overlay?.getBoundingClientRect();
        syncImeCaretAnchor({
          hiddenHost: hiddenPMRef.current?.getHostElement(),
          editorView: hiddenPMRef.current?.getView(),
          visibleCaret: overlayRect ? {
            left: overlayRect.left + domCaret.x * zoom,
            top: overlayRect.top + domCaret.y * zoom
          } : null
        });
      } else {
        const overlay = pagesContainerRef.current?.parentElement?.querySelector('[data-testid="selection-overlay"]');
        const firstPage = pagesContainerRef.current?.querySelector(".layout-page");
        if (overlay && firstPage) {
          const overlayRect = overlay.getBoundingClientRect();
          const pageRect = firstPage.getBoundingClientRect();
          setCaretPosition(null);
          loadSelectionGeometry().then(({ getCaretPosition }) => {
            if (!isCurrentRequest()) {
              return;
            }
            const caret = getCaretPosition(layout, blocks, measures, caretPos);
            if (caret) {
              const fallbackCaret = {
                ...caret,
                x: caret.x + (pageRect.left - overlayRect.left) / zoom,
                y: caret.y + (pageRect.top - overlayRect.top) / zoom
              };
              setCaretPosition(fallbackCaret);
              syncImeCaretAnchor({
                hiddenHost: hiddenPMRef.current?.getHostElement(),
                editorView: hiddenPMRef.current?.getView(),
                visibleCaret: {
                  left: overlayRect.left + fallbackCaret.x * zoom,
                  top: overlayRect.top + fallbackCaret.y * zoom
                }
              });
            } else {
              setCaretPosition(null);
              syncImeCaretAnchor({
                hiddenHost: hiddenPMRef.current?.getHostElement(),
                editorView: hiddenPMRef.current?.getView(),
                visibleCaret: null
              });
            }
            return;
          }, () => {
            if (isCurrentRequest()) {
              setCaretPosition(null);
              syncImeCaretAnchor({
                hiddenHost: hiddenPMRef.current?.getHostElement(),
                editorView: hiddenPMRef.current?.getView(),
                visibleCaret: null
              });
            }
            return;
          });
        } else {
          setCaretPosition(null);
          syncImeCaretAnchor({
            hiddenHost: hiddenPMRef.current?.getHostElement(),
            editorView: hiddenPMRef.current?.getView(),
            visibleCaret: null
          });
        }
      }
      setSelectionRects([]);
    } else {
      syncImeCaretAnchor({
        hiddenHost: hiddenPMRef.current?.getHostElement(),
        editorView: hiddenPMRef.current?.getView(),
        visibleCaret: null
      });
      paintRange(state, isCurrentRequest);
      setCaretPosition(null);
    }
  }, [
    layout,
    blocks,
    measures,
    getCaretFromDom,
    paintRange,
    selectionOverlayRequestGate,
    zoom,
    markupView,
    setSelectionRects,
    setCaretPosition,
    setDirectiveCaretPos
  ]);
  useLayoutEffect4(() => {
    runtime.commitSelectionUpdate(updateSelectionOverlay);
  }, [runtime, updateSelectionOverlay]);
  useEffect7(() => {
    const pagesContainer = pagesContainerRef.current;
    if (!pagesContainer)
      return;
    let animationFrame = null;
    const repaintSelection = () => {
      if (animationFrame !== null)
        cancelAnimationFrame(animationFrame);
      animationFrame = requestAnimationFrame(() => {
        animationFrame = null;
        const state = hiddenPMRef.current?.getState();
        if (state)
          runtime.updateSelection(state);
      });
    };
    pagesContainer.addEventListener(PAINTER_PAINTED_EVENT, repaintSelection);
    return () => {
      if (animationFrame !== null)
        cancelAnimationFrame(animationFrame);
      pagesContainer.removeEventListener(PAINTER_PAINTED_EVENT, repaintSelection);
    };
  }, [runtime]);
  const updateAnonymizationOverlay = useCallback8(() => {
    const isCurrentRequest = anonymizationOverlayRequestGate.begin();
    const highlights = anonymizationTerms === undefined ? NO_ANONYMIZATION_HIGHLIGHTS : folioEditor.getAnonymizationHighlights();
    if (highlights.matches !== anonymizationMatchesRef.current) {
      anonymizationMatchesRef.current = highlights.matches;
      onAnonymizationMatchesChangeRef.current?.(highlights.matches);
    }
    const pagesContainer = pagesContainerRef.current;
    if (highlights.shown.length === 0 || !pagesContainer) {
      setAnonymizationRectGroups([]);
      return;
    }
    projectRangesToRects(highlights.shown, {
      pagesContainer,
      zoom,
      layout,
      blocks,
      measures
    }).then((projected) => {
      if (!isCurrentRequest())
        return;
      setAnonymizationRectGroups(projected.map(({ range, rects }) => ({
        rects,
        label: range.label,
        canonical: range.canonical
      })));
      return;
    }, () => {
      return;
    });
  }, [
    anonymizationOverlayRequestGate,
    anonymizationTerms,
    folioEditor,
    layout,
    blocks,
    measures,
    zoom,
    setAnonymizationRectGroups
  ]);
  const updateAutocompleteOverlay = useCallback8(() => {
    const requestIsLatest = autocompleteOverlayRequestGate.begin();
    const current = autocompleteSuggestionRef.current;
    const isCurrentRequest = () => requestIsLatest() && autocompleteSuggestionRef.current === current && current.status !== "idle" && current.text.length > 0;
    if (current.status === "idle" || current.text.length === 0) {
      setAutocompleteCaret(null);
      setAutocompleteText("");
      setAutocompleteIsStreaming(false);
      return;
    }
    if (!layout || blocks.length === 0) {
      return;
    }
    const anchor = hiddenPMRef.current?.autocomplete.editorAnchor() ?? null;
    if (anchor === null) {
      setAutocompleteCaret(null);
      return;
    }
    loadSelectionGeometry().then(({ getCaretPosition }) => {
      if (!isCurrentRequest()) {
        return;
      }
      const caret = getCaretPosition(layout, blocks, measures, anchor);
      if (!isCurrentRequest()) {
        return;
      }
      if (caret === null) {
        setAutocompleteCaret(null);
        return;
      }
      const pagesContainer = pagesContainerRef.current;
      const overlay = pagesContainer?.parentElement?.querySelector('[data-testid="selection-overlay"]');
      const firstPage = pagesContainer?.querySelector(".layout-page");
      if (!overlay || !firstPage) {
        setAutocompleteCaret(null);
        return;
      }
      const overlayRect = overlay.getBoundingClientRect();
      const pageRect = firstPage.getBoundingClientRect();
      const pageOffsetX = (pageRect.left - overlayRect.left) / zoom;
      const pageOffsetY = (pageRect.top - overlayRect.top) / zoom;
      if (!isCurrentRequest()) {
        return;
      }
      const caretPage = layout.pages.at(caret.pageIndex);
      const maxWidth = caretPage ? Math.max(AUTOCOMPLETE_GHOST_MIN_WIDTH, caretPage.size.w - caretPage.margins.right - caret.x) : undefined;
      setAutocompleteCaret({
        x: caret.x + pageOffsetX,
        y: caret.y + pageOffsetY,
        lineHeight: caret.height,
        maxWidth
      });
      setAutocompleteText(current.text);
      setAutocompleteIsStreaming(current.status === "streaming");
      return;
    }, () => {
      return;
    });
  }, [
    autocompleteOverlayRequestGate,
    layout,
    blocks,
    measures,
    zoom,
    setAutocompleteText,
    setAutocompleteCaret
  ]);
  const updateDirectivesOverlay = useCallback8(() => {
    const isCurrentRequest = directivesOverlayRequestGate.begin();
    const previewedStarts = new Set(templatePreviewRef.current.entries.map((entry) => entry.from));
    const ranges = directivesRef.current.filter((range) => !(range.kind === "placeholder" && previewedStarts.has(range.from)));
    const pagesContainer = pagesContainerRef.current;
    if (ranges.length === 0 || !pagesContainer) {
      setDirectiveProjection({ groups: [], ranges: directivesRef.current });
      setDirectiveGutter(null);
      return;
    }
    setDirectiveGutter(measureDirectiveGutter(pagesContainer, zoom));
    (async () => {
      const projected = await projectRangesToRects(ranges, {
        pagesContainer,
        zoom,
        layout,
        blocks,
        measures
      });
      if (isCurrentRequest()) {
        setDirectiveProjection({
          groups: projected,
          ranges: directivesRef.current
        });
      }
    })();
  }, [
    directivesOverlayRequestGate,
    layout,
    blocks,
    measures,
    zoom,
    setDirectiveProjection,
    setDirectiveGutter
  ]);
  const updateAISuggestionsOverlay = useCallback8(() => {
    const isCurrentRequest = aiSuggestionsOverlayRequestGate.begin();
    const { suggestions, focusedId } = aiSuggestionsRef.current;
    const pending = suggestions.filter((suggestion) => suggestion.status === "pending" && suggestion.range.from >= 0 && suggestion.range.to > suggestion.range.from);
    const pagesContainer = pagesContainerRef.current;
    if (pending.length === 0 || !pagesContainer) {
      setAiSuggestionRectGroups((prev) => prev.length === 0 ? prev : []);
      return;
    }
    (async () => {
      const projected = await projectRangesToRects(pending.map((suggestion) => ({
        from: suggestion.range.from,
        to: suggestion.range.to,
        suggestion
      })), { pagesContainer, zoom, layout, blocks, measures });
      if (!isCurrentRequest()) {
        return;
      }
      const focused = projected.find(({ range }) => range.suggestion.id === focusedId);
      const fonts = collectRunFontsAtPmPositions(pagesContainer, focused ? [focused.range.from] : []);
      setAiSuggestionRectGroups(projected.map(({ range, rects }) => ({
        suggestion: range.suggestion,
        rects,
        focused: range.suggestion.id === focusedId,
        font: range.suggestion.id === focusedId ? fonts.get(range.from) ?? null : null
      })));
    })();
  }, [
    aiSuggestionsOverlayRequestGate,
    layout,
    blocks,
    measures,
    zoom,
    setAiSuggestionRectGroups
  ]);
  const updatePassageHighlightOverlay = useCallback8(() => {
    const isCurrentRequest = passageHighlightOverlayRequestGate.begin();
    const range = passageHighlightRangeRef.current;
    const pagesContainer = pagesContainerRef.current;
    if (range === null || !pagesContainer) {
      setPassageHighlightRects((prev) => prev.length === 0 ? prev : []);
      return;
    }
    (async () => {
      const projected = await projectRangesToRects([range], {
        pagesContainer,
        zoom,
        layout,
        blocks,
        measures
      });
      if (!isCurrentRequest()) {
        return;
      }
      setPassageHighlightRects(projected.at(0)?.rects ?? []);
    })();
  }, [
    passageHighlightOverlayRequestGate,
    layout,
    blocks,
    measures,
    zoom,
    setPassageHighlightRects
  ]);
  const setPassageHighlightImpl = useCallback8((range) => {
    passageHighlightRangeRef.current = range;
    if (range === null) {
      passageHighlightOverlayRequestGate.invalidate();
      setPassageHighlightRects((prev) => prev.length === 0 ? prev : []);
      return;
    }
    updatePassageHighlightOverlay();
  }, [
    passageHighlightOverlayRequestGate,
    updatePassageHighlightOverlay,
    setPassageHighlightRects
  ]);
  const hideSelectionOverlayDuringInput = useCallback8((state) => {
    selectionOverlayRequestGate.invalidate();
    suppressSelectionOverlayRef.current = true;
    hideSelectionOverlay(selectionOverlayRef.current);
    setSelectionRects([]);
    if (revealSelectionOverlayTimerRef.current !== null) {
      window.clearTimeout(revealSelectionOverlayTimerRef.current);
    }
    revealSelectionOverlayTimerRef.current = window.setTimeout(() => {
      revealSelectionOverlayTimerRef.current = null;
      suppressSelectionOverlayRef.current = false;
      updateSelectionOverlay(hiddenPMRef.current?.getState() ?? state);
    }, SELECTION_REVEAL_AFTER_INPUT_DELAY);
  }, [selectionOverlayRequestGate, updateSelectionOverlay, setSelectionRects]);
  useEffect7(() => () => {
    selectionOverlayRequestGate.invalidate();
    anonymizationOverlayRequestGate.invalidate();
    autocompleteOverlayRequestGate.invalidate();
    directivesOverlayRequestGate.invalidate();
    aiSuggestionsOverlayRequestGate.invalidate();
    passageHighlightOverlayRequestGate.invalidate();
    if (revealSelectionOverlayTimerRef.current !== null) {
      window.clearTimeout(revealSelectionOverlayTimerRef.current);
      revealSelectionOverlayTimerRef.current = null;
    }
  }, [
    aiSuggestionsOverlayRequestGate,
    anonymizationOverlayRequestGate,
    autocompleteOverlayRequestGate,
    directivesOverlayRequestGate,
    passageHighlightOverlayRequestGate,
    selectionOverlayRequestGate
  ]);
  const paintCommittedCaret = useCallback8((node, offset) => {
    const overlay = selectionOverlayRef.current;
    const page = node.parentElement?.closest(".layout-page");
    if (!overlay || !page || !hiddenPMRef.current?.isFocused() || !(zoom > 0))
      return false;
    const range = node.ownerDocument.createRange();
    range.setStart(node, offset);
    range.collapse(true);
    const rect = range.getBoundingClientRect();
    if (!rect.height)
      return false;
    const base = overlay.getBoundingClientRect();
    suppressSelectionOverlayRef.current = false;
    setCaretPosition({
      x: (rect.left - base.left) / zoom,
      y: (rect.top - base.top) / zoom,
      height: rect.height / zoom,
      pageIndex: Number(page.getAttribute("data-page-number") || 1) - 1
    });
    return true;
  }, [setCaretPosition, zoom]);
  const handleTransaction = useCallback8((update) => {
    const { newState, docChanged } = update;
    const nextDirectives = templateDirectivesKey.getState(newState)?.ranges ?? [];
    if (nextDirectives !== directivesRef.current) {
      directivesRef.current = nextDirectives;
      if (!docChanged) {
        updateDirectivesOverlay();
      }
    }
    const nextPreviewState = templatePreviewValuesKey.getState(newState);
    const nextPreviewEntries = nextPreviewState?.entries ?? EMPTY_TEMPLATE_PREVIEW_ENTRIES;
    const nextPreviewHidden = nextPreviewState?.hidden ?? EMPTY_TEMPLATE_PREVIEW_HIDDEN;
    const nextPreviewMode = nextPreviewState?.preview?.mode ?? "plain";
    if (nextPreviewEntries !== templatePreviewRef.current.entries || nextPreviewHidden !== templatePreviewRef.current.hidden || nextPreviewMode !== templatePreviewRef.current.mode) {
      const previousPreview = templatePreviewRef.current;
      templatePreviewRef.current = {
        entries: nextPreviewEntries,
        hidden: nextPreviewHidden,
        mode: nextPreviewMode
      };
      if (!docChanged && (nextPreviewMode !== previousPreview.mode || templatePreviewDirtyRange(previousPreview, templatePreviewRef.current) !== null)) {
        scheduleLayout();
      }
    }
    const nextAiState = aiSuggestionDecorationsKey.getState(newState);
    const nextAiSuggestions = nextAiState?.suggestions ?? EMPTY_AI_SUGGESTIONS;
    const nextAiFocusedId = nextAiState?.focusedId ?? null;
    if (nextAiSuggestions !== aiSuggestionsRef.current.suggestions || nextAiFocusedId !== aiSuggestionsRef.current.focusedId) {
      aiSuggestionsRef.current = {
        suggestions: nextAiSuggestions,
        focusedId: nextAiFocusedId
      };
      if (!docChanged) {
        updateAISuggestionsOverlay();
      }
    }
    if (docChanged) {
      const current = syncCoordinator.isSafeToRender();
      syncCoordinator.incrementStateSeq();
      if (passageHighlightRangeRef.current !== null) {
        passageHighlightRangeRef.current = null;
        passageHighlightOverlayRequestGate.invalidate();
        setPassageHighlightRects((prev) => prev.length === 0 ? prev : []);
      }
      hideSelectionOverlayDuringInput(newState);
      layoutScheduler.schedule(current ? () => paintCommittedLine(pagesContainerRef.current, update, paintCommittedCaret) : undefined);
      scheduleDocumentChangeNotification();
    }
    syncCoordinator.requestRender();
    if (!docChanged) {
      updateSelectionOverlay(newState);
    }
  }, [
    layoutScheduler,
    scheduleLayout,
    scheduleDocumentChangeNotification,
    hideSelectionOverlayDuringInput,
    paintCommittedCaret,
    setPassageHighlightRects,
    updateSelectionOverlay,
    updateDirectivesOverlay,
    updateAISuggestionsOverlay,
    passageHighlightOverlayRequestGate,
    syncCoordinator
  ]);
  const layoutCanonicalComposition = useCallback8(() => {
    syncCoordinator.incrementStateSeq();
    const state = hiddenPMRef.current?.getState();
    if (state)
      hideSelectionOverlayDuringInput(state);
    scheduleLayout();
    syncCoordinator.requestRender();
  }, [syncCoordinator, hideSelectionOverlayDuringInput, scheduleLayout]);
  const readEmbeddedFontFamilyMap = useCallback8(() => layoutSessionRef.current.embeddedFontFamilyMap, []);
  const readCurrentLayout = useCallback8(() => layoutRef.current, []);
  const [hfCaretSelection, setHfCaretSelection] = useEqualState(null);
  const [previousHfEditMode, setPreviousHfEditMode] = useState5(hfEditMode);
  if (previousHfEditMode !== hfEditMode) {
    setPreviousHfEditMode(hfEditMode);
    if (!hfEditMode)
      setHfCaretSelection(null);
  }
  const activeHfPageNumberRef = useRef9(null);
  const handleHfPmTransaction = useCallback8((rId, kind, view, docChanged, selectionChanged) => {
    if (docChanged) {
      if (!hiddenPMRef.current?.getState() && !readPrecomputedInitialStateRef.current()) {
        ensureHiddenEditorView({ sync: true });
      }
      scheduleLayout();
      scheduleDocumentChangeNotification();
    }
    if (docChanged || selectionChanged) {
      const { from, to } = view.state.selection;
      const pageNumber = activeHfPageNumberRef.current;
      setHfCaretSelection({
        rId,
        kind,
        from,
        to,
        ...pageNumber !== null ? { pageNumber } : {}
      });
      onSelectionChangeRef.current?.(from, to);
      folioEmitterRef.current.emit("selectionChange", { from, to });
    }
  }, [
    scheduleLayout,
    ensureHiddenEditorView,
    scheduleDocumentChangeNotification,
    setHfCaretSelection
  ]);
  const handleNoteStoryTransaction = useCallback8((view, docChanged, selectionChanged) => {
    if (docChanged) {
      scheduleLayout();
    }
    if (docChanged || selectionChanged) {
      const { from, to } = view.state.selection;
      onSelectionChangeRef.current?.(from, to);
      folioEmitterRef.current.emit("selectionChange", { from, to });
    }
  }, [scheduleLayout]);
  const handleNoteDocumentChange = useCallback8((model) => {
    onDocumentChangeRef.current?.({ model, forHost: null });
    cancelNoteChangeNotification();
    noteChangeNotifyTimerRef.current = window.setTimeout(() => {
      noteChangeNotifyTimerRef.current = null;
      if (documentChangeNotifyTimerRef.current !== null)
        return;
      const settled = hiddenPMRef.current?.readCanonicalDocument() ?? documentModelRef.current;
      if (!settled)
        return;
      const forHost = cloneDocumentWithParagraphPropertySources(settled);
      onDocumentChangeRef.current?.({ model: null, forHost });
      folioEmitterRef.current.emit("docChange", forHost);
    }, DOCUMENT_CHANGE_NOTIFY_DELAY_MS);
  }, [cancelNoteChangeNotification]);
  const dragSurfaceModeRef = useRef9(hfEditMode);
  useEffect7(() => {
    if (dragSurfaceModeRef.current === hfEditMode)
      return;
    dragSurfaceModeRef.current = hfEditMode;
    dragAnchorRef.current = null;
    activeHfDragSurfaceRef.current = null;
    activeHfPageNumberRef.current = null;
  }, [hfEditMode]);
  const handleSelectionChange = useCallback8((state) => {
    const { selection } = state;
    if (selection instanceof NodeSelection && selection.node.type.name === "image") {
      setSelectionRects([]);
      setCaretPosition(null);
    } else if (syncCoordinator.isSafeToRender()) {
      updateSelectionOverlay(state);
    }
    requestAnimationFrame(() => {
      const view = hiddenPMRef.current?.getView();
      if (!view) {
        setSelectedImageInfo(null);
        return;
      }
      const { selection: sel } = view.state;
      if (sel instanceof NodeSelection && sel.node.type.name === "image") {
        const pmPos = sel.from;
        const imgEl = pagesContainerRef.current ? findBodyPmAnchor(pagesContainerRef.current, pmPos) : null;
        if (imgEl) {
          setImageOverlayRequested(true);
          setSelectedImageInfo(buildImageSelectionInfo(imgEl, pmPos));
          return;
        }
      }
      if (!isImageInteractingRef.current) {
        setSelectedImageInfo(null);
      }
    });
  }, [
    updateSelectionOverlay,
    buildImageSelectionInfo,
    syncCoordinator,
    setSelectionRects,
    setCaretPosition,
    setSelectedImageInfo
  ]);
  const getPositionFromMouse = useCallback8((clientX, clientY) => {
    if (!pagesContainerRef.current || !layout) {
      return null;
    }
    const domPos = clickToPositionDom(pagesContainerRef.current, clientX, clientY, zoom);
    if (domPos !== null) {
      return domPos;
    }
    const pageElements = pagesContainerRef.current.querySelectorAll(".layout-page");
    let clickedPageIndex = -1;
    let pageRect = null;
    for (let i = 0;i < pageElements.length; i++) {
      const pageEl = pageElements[i];
      const rect = pageEl.getBoundingClientRect();
      if (clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom) {
        clickedPageIndex = i;
        pageRect = rect;
        break;
      }
    }
    if (clickedPageIndex < 0 || !pageRect) {
      return null;
    }
    const pageX = (clientX - pageRect.left) / zoom;
    const pageY = (clientY - pageRect.top) / zoom;
    const page = layout.pages[clickedPageIndex];
    if (!page) {
      return null;
    }
    const pageHit = {
      pageIndex: clickedPageIndex,
      page,
      pageY
    };
    const fragmentHit = hitTestFragment(pageHit, blocks, measures, {
      x: pageX,
      y: pageY
    });
    if (!fragmentHit) {
      return null;
    }
    if (fragmentHit.fragment.kind === "table") {
      const tableCellHit = hitTestTableCell(pageHit, blocks, measures, {
        x: pageX,
        y: pageY
      });
      return clickToPosition(fragmentHit, tableCellHit);
    }
    return clickToPosition(fragmentHit);
  }, [layout, blocks, measures, zoom]);
  const findCellPosInDoc = useCallback8((doc, pmPos) => {
    try {
      const $pos = doc.resolve(pmPos);
      for (let d = $pos.depth;d > 0; d--) {
        const node = $pos.node(d);
        if (node.type.name === "tableCell" || node.type.name === "tableHeader") {
          return $pos.before(d);
        }
      }
    } catch {}
    return null;
  }, []);
  const findCellPosFromPmPos = useCallback8((pmPos) => {
    const view = hiddenPMRef.current?.getView();
    if (!view) {
      return null;
    }
    return findCellPosInDoc(view.state.doc, pmPos);
  }, [findCellPosInDoc]);
  const scrollToPositionImpl = useCallback8((pmPos) => {
    const pageContainer = pagesContainerRef.current;
    if (!pageContainer) {
      return;
    }
    scrollPagesToPmPosition(pageContainer, pmPos);
  }, []);
  const scrollToPageImpl = useCallback8((pageNumber) => {
    const target = getPageScrollTarget(layout, pageNumber);
    if (!target) {
      return;
    }
    if (target.type === "position") {
      scrollToPositionImpl(target.pmPos);
      return;
    }
    const pageContainer = pagesContainerRef.current;
    const shell = pageContainer?.querySelector(`[data-page-number="${String(target.pageIndex + 1)}"]`);
    scrollEditorElementIntoView2(shell ?? null);
  }, [layout, scrollToPositionImpl]);
  const scrollToParaIdImpl = useCallback8((paraId, options) => {
    const state = hiddenPMRef.current?.getState();
    if (!state) {
      return false;
    }
    const startPos = findStartPosForParaId(state.doc, paraId);
    if (startPos == null || startPos < 0) {
      return false;
    }
    scrollToPositionImpl(startPos);
    requestAnimationFrame(() => {
      if (options?.highlight) {
        const pages = pagesContainerRef.current;
        if (pages) {
          flashParagraphFragmentsByParaId(pages, paraId, options.highlight);
        }
      }
      const targetNode = state.doc.nodeAt(startPos);
      const inner = targetNode?.isTextblock === true ? Math.min(startPos + 1 + targetNode.content.size, state.doc.content.size) : Math.min(startPos + 1, state.doc.content.size);
      hiddenPMRef.current?.setSelection(inner);
      hiddenPMRef.current?.focus();
    });
    return true;
  }, [scrollToPositionImpl]);
  const focusHiddenEditor = useCallback8(() => {
    if (readOnly) {
      containerRef.current?.focus({ preventScroll: true });
      setIsFocused(true);
      return;
    }
    if (!hiddenPMRef.current?.getView()) {
      ensureHiddenEditorView();
    }
    hiddenPMRef.current?.focus();
    const view = hiddenPMRef.current?.getView();
    if (view) {
      updateSelectionOverlay(view.state);
    }
    setIsFocused(true);
  }, [ensureHiddenEditorView, readOnly, updateSelectionOverlay]);
  const startPointerTextSelection = useCallback8((clientX, clientY) => {
    const pmPos = getPositionFromMouse(clientX, clientY);
    if (pmPos !== null) {
      const cellPos = findCellPosFromPmPos(pmPos);
      cellDragAnchorPosRef.current = cellPos;
      cellDragContentEndRef.current = null;
      if (cellPos !== null) {
        const cellNode = hiddenPMRef.current?.getView()?.state.doc.nodeAt(cellPos);
        if (cellNode) {
          cellDragContentEndRef.current = cellPos + cellNode.nodeSize - 2;
        }
      }
      isCellDraggingRef.current = false;
      cellDragLastPmPosRef.current = null;
      cellDragOverflowXRef.current = null;
      isDraggingRef.current = true;
      dragAnchorRef.current = pmPos;
      if (hiddenPMRef.current?.getView()) {
        hiddenPMRef.current.setSelection(pmPos);
      } else {
        queueHiddenEditorSelection({ type: "text", anchor: pmPos });
      }
    } else {
      cellDragAnchorPosRef.current = null;
      cellDragContentEndRef.current = null;
      isCellDraggingRef.current = false;
      const view = hiddenPMRef.current?.getView();
      let endPos;
      if (view) {
        endPos = Math.max(0, view.state.doc.content.size - 1);
        hiddenPMRef.current?.setSelection(endPos);
      } else {
        endPos = Math.max(0, (readPrecomputedInitialStateRef.current()?.doc.content.size ?? 1) - 1);
        queueHiddenEditorSelection({ type: "text", anchor: endPos });
      }
      dragAnchorRef.current = endPos;
      isDraggingRef.current = true;
    }
    focusHiddenEditor();
  }, [
    findCellPosFromPmPos,
    focusHiddenEditor,
    getPositionFromMouse,
    queueHiddenEditorSelection
  ]);
  const copySelectionText = useCallback8(() => {
    const view = hiddenPMRef.current?.getView();
    if (!view) {
      return false;
    }
    const { from, to } = view.state.selection;
    if (from === to) {
      return false;
    }
    const text = view.state.doc.textBetween(from, to, `
`);
    if (!text) {
      return false;
    }
    if (navigator.clipboard === undefined) {
      return false;
    }
    navigator.clipboard.writeText(text).catch(() => {
      return;
    });
    return false;
  }, []);
  const handlePagesMouseDown = useCallback8((e) => {
    if (!hiddenPMRef.current) {
      return;
    }
    if (e.button === 2) {
      e.preventDefault();
      return;
    }
    if (e.button !== 0) {
      const auxTarget = e.target instanceof HTMLElement ? e.target : null;
      if (auxTarget?.closest("a[href]") instanceof HTMLAnchorElement) {
        e.preventDefault();
      }
      return;
    }
    setTableInsertButton(null);
    clearTableInsertTimer();
    const target = e.target instanceof HTMLElement ? e.target : null;
    if (!target) {
      return;
    }
    noteEditorRef.current?.close();
    const anchorClosest = target.closest("a[href]");
    const anchorEl = anchorClosest instanceof HTMLAnchorElement ? anchorClosest : null;
    if (anchorEl) {
      e.preventDefault();
    }
    if (!readOnly && hfEditMode && onBodyClick) {
      const isInHfArea = findHfSlotForTarget(target) !== null || target.closest(".hf-inline-editor");
      if (!isInHfArea) {
        e.preventDefault();
        e.stopPropagation();
        onBodyClick();
        return;
      }
    }
    const isResizeHandleTarget = !readOnly && (target.classList.contains("layout-table-resize-handle") || target.classList.contains("layout-table-row-resize-handle") || target.classList.contains("layout-table-edge-handle-bottom") || target.classList.contains("layout-table-edge-handle-right"));
    const resizeHfSlot = isResizeHandleTarget ? findHfSlotForTarget(target) : null;
    const resizeViewForRead = resizeHfSlot ? hfPMsRef.current?.getView(resizeHfSlot.rId) ?? null : hiddenPMRef.current.getView();
    const isHfImageTarget = !readOnly && hfEditMode && findImageElement(target) !== null;
    if (!readOnly && hfEditMode && !isResizeHandleTarget && !isHfImageTarget) {
      const slot = findHfSlotForTarget(target);
      if (slot) {
        const hfView = hfPMsRef.current?.getView(slot.rId);
        if (hfView) {
          e.preventDefault();
          e.stopPropagation();
          const pos = clickToPositionInHfSlot(pagesContainerRef.current ?? slot.element, slot.kind, slot.rId, e.clientX, e.clientY);
          if (pos !== null) {
            const docEnd = hfView.state.doc.content.size;
            const clamped = Math.max(0, Math.min(pos, docEnd));
            const pageEl = slot.element.closest(".layout-page");
            const pageNumStr = pageEl?.dataset["pageNumber"];
            activeHfPageNumberRef.current = pageNumStr ? Number.parseInt(pageNumStr, 10) : null;
            if (e.shiftKey && dragAnchorRef.current !== null) {
              const $anchor = hfView.state.doc.resolve(Math.max(0, Math.min(dragAnchorRef.current, docEnd)));
              const $head = hfView.state.doc.resolve(clamped);
              hfView.dispatch(hfView.state.tr.setSelection(TextSelection.between($anchor, $head)));
            } else {
              const $pos = hfView.state.doc.resolve(clamped);
              hfView.dispatch(hfView.state.tr.setSelection(TextSelection.near($pos)));
              dragAnchorRef.current = clamped;
            }
            const cellPos = findCellPosInDoc(hfView.state.doc, clamped);
            cellDragAnchorPosRef.current = cellPos;
            isDraggingRef.current = true;
            activeHfDragSurfaceRef.current = {
              rId: slot.rId,
              kind: slot.kind
            };
          }
          hfView.focus();
          return;
        }
      }
    }
    if (!readOnly && !hfEditMode) {
      const isInHfArea = findHfSlotForTarget(target) !== null;
      if (isInHfArea) {
        e.preventDefault();
        hiddenPMRef.current.setSelection(0);
        hiddenPMRef.current.focus();
        setIsFocused(true);
        return;
      }
    }
    if (!readOnly && target.classList.contains("layout-table-resize-handle")) {
      e.preventDefault();
      e.stopPropagation();
      isResizingColumnRef.current = true;
      resizingHfSurfaceRef.current = resizeHfSlot ? { rId: resizeHfSlot.rId, kind: resizeHfSlot.kind } : null;
      resizeStartXRef.current = e.clientX;
      resizeHandleRef.current = target;
      resizeBidiRef.current = target.dataset["bidi"] === "true";
      target.classList.add("dragging");
      const colIndex = Number.parseInt(target.dataset["columnIndex"] ?? "0", 10);
      resizeColumnIndexRef.current = colIndex;
      resizeTablePmStartRef.current = readPaintedTableStart(target) ?? 0;
      const view = resizeViewForRead;
      if (view) {
        const $pos = view.state.doc.resolve(resizeTablePmStartRef.current + 1);
        for (let d = $pos.depth;d >= 0; d--) {
          const node = $pos.node(d);
          if (node.type.name === "table") {
            const widths = node.attrs["columnWidths"];
            if (widths && widths[colIndex] !== undefined && widths[colIndex + 1] !== undefined) {
              resizeOrigWidthsRef.current = {
                left: widths[colIndex],
                right: widths[colIndex + 1]
              };
            }
            break;
          }
        }
      }
      resizeRowMinimumHeightRef.current = Math.min(MIN_ROW_HEIGHT_TWIPS, resizeRowOrigHeightRef.current);
      return;
    }
    if (!readOnly && (target.classList.contains("layout-table-row-resize-handle") || target.classList.contains("layout-table-edge-handle-bottom"))) {
      e.preventDefault();
      e.stopPropagation();
      isResizingRowRef.current = true;
      resizingHfSurfaceRef.current = resizeHfSlot ? { rId: resizeHfSlot.rId, kind: resizeHfSlot.kind } : null;
      resizeStartYRef.current = e.clientY;
      resizeRowHandleRef.current = target;
      resizeRowIsEdgeRef.current = target.dataset["isEdge"] === "bottom";
      target.classList.add("dragging");
      const rowIndex = Number.parseInt(target.dataset["rowIndex"] ?? "0", 10);
      resizeRowIndexRef.current = rowIndex;
      resizeRowTablePmStartRef.current = readPaintedTableStart(target) ?? 0;
      const view = resizeViewForRead;
      if (view) {
        const $pos = view.state.doc.resolve(resizeRowTablePmStartRef.current + 1);
        for (let d = $pos.depth;d >= 0; d--) {
          const node = $pos.node(d);
          if (node.type.name === "table") {
            if (rowIndex < node.childCount) {
              const rowNode = node.child(rowIndex);
              const height = rowNode.attrs["height"];
              if (height) {
                resizeRowOrigHeightRef.current = height;
              } else {
                const tableEl = target.closest(".layout-table");
                const rowEl = tableEl?.querySelector(`[data-row-index="${rowIndex}"]`);
                const renderedHeight = rowEl instanceof HTMLElement ? rowEl.getBoundingClientRect().height : 30;
                resizeRowOrigHeightRef.current = Math.round(renderedHeight * 15);
              }
            }
            break;
          }
        }
      }
      return;
    }
    if (!readOnly && target.classList.contains("layout-table-edge-handle-right")) {
      e.preventDefault();
      e.stopPropagation();
      isResizingRightEdgeRef.current = true;
      resizingHfSurfaceRef.current = resizeHfSlot ? { rId: resizeHfSlot.rId, kind: resizeHfSlot.kind } : null;
      resizeRightEdgeStartXRef.current = e.clientX;
      resizeRightEdgeHandleRef.current = target;
      target.classList.add("dragging");
      const colIndex = Number.parseInt(target.dataset["columnIndex"] ?? "0", 10);
      resizeRightEdgeColIndexRef.current = colIndex;
      resizeRightEdgePmStartRef.current = readPaintedTableStart(target) ?? 0;
      const view = resizeViewForRead;
      if (view) {
        const $pos = view.state.doc.resolve(resizeRightEdgePmStartRef.current + 1);
        for (let d = $pos.depth;d >= 0; d--) {
          const node = $pos.node(d);
          if (node.type.name === "table") {
            const widths = node.attrs["columnWidths"];
            if (widths && widths[colIndex] !== undefined) {
              resizeRightEdgeOrigWidthRef.current = widths[colIndex];
            }
            break;
          }
        }
      }
      return;
    }
    const imageEl = findImageElement(target);
    if (!readOnly && imageEl) {
      e.preventDefault();
      e.stopPropagation();
      const pmStart = readPaintedStart(imageEl);
      if (pmStart !== undefined) {
        const pos = pmStart;
        const hfSlot = hfEditMode ? findHfSlotForTarget(imageEl) : null;
        const hfView = hfSlot ? hfPMsRef.current?.getView(hfSlot.rId) : null;
        if (hfView) {
          try {
            hfView.dispatch(hfView.state.tr.setSelection(NodeSelection.create(hfView.state.doc, pos)));
          } catch {
            const $pos = hfView.state.doc.resolve(Math.min(pos, hfView.state.doc.content.size));
            hfView.dispatch(hfView.state.tr.setSelection(TextSelection.near($pos)));
          }
          hfView.focus();
        } else {
          if (hiddenPMRef.current.getView()) {
            hiddenPMRef.current.setNodeSelection(pos);
          } else {
            queueHiddenEditorSelection({ type: "node", pos });
          }
          setImageOverlayRequested(true);
          setSelectedImageInfo(buildImageSelectionInfo(imageEl, pos));
          setSelectionRects([]);
          setCaretPosition(null);
          focusHiddenEditor();
        }
      }
      return;
    }
    setSelectedImageInfo(null);
    e.preventDefault();
    startPointerTextSelection(e.clientX, e.clientY);
  }, [
    readOnly,
    hfEditMode,
    onBodyClick,
    clearTableInsertTimer,
    focusHiddenEditor,
    startPointerTextSelection,
    queueHiddenEditorSelection,
    buildImageSelectionInfo,
    findCellPosInDoc,
    setSelectionRects,
    setCaretPosition,
    setSelectedImageInfo,
    setTableInsertButton
  ]);
  const dragAutoScrollCallbackRef = useCallback8((cx, cy) => {
    dragExtendRef.current(cx, cy);
  }, []);
  const {
    updateMousePosition: updateDragScroll,
    stopAutoScroll: stopDragAutoScroll
  } = useDragAutoScroll({
    pagesContainerRef,
    onScrollExtendSelection: dragAutoScrollCallbackRef
  });
  useLayoutEffect4(() => {
    dragExtendRef.current = (cx, cy) => {
      if (!isDraggingRef.current || dragAnchorRef.current === null) {
        return;
      }
      const hfSurface = activeHfDragSurfaceRef.current;
      if (hfSurface) {
        const hfView = hfPMsRef.current?.getView(hfSurface.rId);
        if (!hfView || !pagesContainerRef.current) {
          return;
        }
        const pmPos = clickToPositionInHfSlot(pagesContainerRef.current, hfSurface.kind, hfSurface.rId, cx, cy);
        if (pmPos === null) {
          return;
        }
        const docEnd = hfView.state.doc.content.size;
        const anchor = Math.max(0, Math.min(dragAnchorRef.current, docEnd));
        const head = Math.max(0, Math.min(pmPos, docEnd));
        const $anchor = hfView.state.doc.resolve(anchor);
        const $head = hfView.state.doc.resolve(head);
        hfView.dispatch(hfView.state.tr.setSelection(TextSelection.between($anchor, $head)));
        return;
      }
      if (!hiddenPMRef.current) {
        return;
      }
      const pmPos = getPositionFromMouse(cx, cy);
      if (pmPos === null) {
        return;
      }
      hiddenPMRef.current.setSelection(dragAnchorRef.current, pmPos);
    };
  }, [getPositionFromMouse]);
  const handleMouseMove = useCallback8((e) => {
    if (isResizingColumnRef.current) {
      e.preventDefault();
      const delta = e.clientX - resizeStartXRef.current;
      if (resizeHandleRef.current) {
        const origLeft = Number.parseFloat(resizeHandleRef.current.style.left);
        resizeHandleRef.current.style.left = `${origLeft + delta}px`;
        resizeStartXRef.current = e.clientX;
        const deltaTwips = Math.round(delta * 15);
        const minWidth = 300;
        resizeOrigWidthsRef.current = resizeColumnPair(resizeOrigWidthsRef.current.left, resizeOrigWidthsRef.current.right, deltaTwips, resizeBidiRef.current, minWidth);
      }
      return;
    }
    if (isResizingRowRef.current) {
      e.preventDefault();
      const delta = e.clientY - resizeStartYRef.current;
      if (resizeRowHandleRef.current) {
        const origTop = Number.parseFloat(resizeRowHandleRef.current.style.top);
        const deltaTwips = Math.round(delta * 15);
        const clampedDelta = clampRowResizeDelta({
          currentHeight: resizeRowOrigHeightRef.current,
          delta: deltaTwips,
          minimumHeight: resizeRowMinimumHeightRef.current
        });
        resizeRowHandleRef.current.style.top = `${origTop + clampedDelta / 15}px`;
        resizeStartYRef.current = e.clientY;
        resizeRowOrigHeightRef.current += clampedDelta;
      }
      return;
    }
    if (isResizingRightEdgeRef.current) {
      e.preventDefault();
      const delta = e.clientX - resizeRightEdgeStartXRef.current;
      if (resizeRightEdgeHandleRef.current) {
        const origLeft = Number.parseFloat(resizeRightEdgeHandleRef.current.style.left);
        resizeRightEdgeHandleRef.current.style.left = `${origLeft + delta}px`;
        resizeRightEdgeStartXRef.current = e.clientX;
        const deltaTwips = Math.round(delta * 15);
        const minWidth = 300;
        const newWidth = resizeRightEdgeOrigWidthRef.current + deltaTwips;
        if (newWidth >= minWidth) {
          resizeRightEdgeOrigWidthRef.current = newWidth;
        }
      }
      return;
    }
    if (!isDraggingRef.current || dragAnchorRef.current === null) {
      return;
    }
    if (!hiddenPMRef.current || !pagesContainerRef.current) {
      return;
    }
    updateDragScroll(e.clientX, e.clientY);
    if (activeHfDragSurfaceRef.current) {
      const hfSurface = activeHfDragSurfaceRef.current;
      const hfView = hfPMsRef.current?.getView(hfSurface.rId);
      if (hfView && cellDragAnchorPosRef.current !== null) {
        const hfPos = clickToPositionInHfSlot(pagesContainerRef.current, hfSurface.kind, hfSurface.rId, e.clientX, e.clientY);
        if (hfPos !== null) {
          const currentCellPos = findCellPosInDoc(hfView.state.doc, hfPos);
          if (currentCellPos !== null) {
            try {
              hfView.dispatch(hfView.state.tr.setSelection(CellSelection.create(hfView.state.doc, cellDragAnchorPosRef.current, currentCellPos)));
              isCellDraggingRef.current = true;
              return;
            } catch {}
          }
        }
      }
      dragExtendRef.current(e.clientX, e.clientY);
      return;
    }
    const pmPos = getPositionFromMouse(e.clientX, e.clientY);
    if (pmPos === null) {
      return;
    }
    if (cellDragAnchorPosRef.current !== null) {
      if (isCellDraggingRef.current) {
        const currentCellPos = findCellPosFromPmPos(pmPos);
        if (currentCellPos !== null) {
          hiddenPMRef.current.setCellSelection(cellDragAnchorPosRef.current, currentCellPos);
          return;
        }
      }
      const currentCellPos = findCellPosFromPmPos(pmPos);
      if (currentCellPos !== null && currentCellPos !== cellDragAnchorPosRef.current) {
        isCellDraggingRef.current = true;
        hiddenPMRef.current.setCellSelection(cellDragAnchorPosRef.current, currentCellPos);
        cellDragOverflowXRef.current = null;
        return;
      }
      const contentEnd = cellDragContentEndRef.current;
      const atContentEnd = contentEnd !== null && pmPos >= contentEnd;
      if (atContentEnd && cellDragLastPmPosRef.current !== null && pmPos === cellDragLastPmPosRef.current) {
        if (cellDragOverflowXRef.current === null) {
          cellDragOverflowXRef.current = e.clientX;
        } else if (Math.abs(e.clientX - cellDragOverflowXRef.current) >= CELL_SELECT_OVERFLOW_PX) {
          isCellDraggingRef.current = true;
          hiddenPMRef.current.setCellSelection(cellDragAnchorPosRef.current, cellDragAnchorPosRef.current);
          cellDragOverflowXRef.current = null;
          return;
        }
      } else {
        cellDragOverflowXRef.current = null;
        cellDragLastPmPosRef.current = pmPos;
      }
    }
    const anchor = dragAnchorRef.current;
    hiddenPMRef.current.setSelection(anchor, pmPos);
  }, [
    getPositionFromMouse,
    findCellPosFromPmPos,
    findCellPosInDoc,
    updateDragScroll
  ]);
  const handleMouseUp = useCallback8(() => {
    const runTableResize = (command) => {
      const surface = resizingHfSurfaceRef.current;
      resizingHfSurfaceRef.current = null;
      if (surface) {
        const view = hfPMsRef.current?.getView(surface.rId);
        if (view)
          executeEditorCommand(view, command);
        return;
      }
      hiddenPMRef.current?.executeCommand(command);
    };
    if (isResizingColumnRef.current) {
      isResizingColumnRef.current = false;
      if (resizeHandleRef.current) {
        resizeHandleRef.current.classList.remove("dragging");
        resizeHandleRef.current = null;
      }
      const { left: newLeft, right: newRight } = resizeOrigWidthsRef.current;
      runTableResize(columnResizeCommand({
        pmStart: resizeTablePmStartRef.current,
        colIdx: resizeColumnIndexRef.current,
        newLeft,
        newRight
      }));
      return;
    }
    if (isResizingRowRef.current) {
      isResizingRowRef.current = false;
      if (resizeRowHandleRef.current) {
        resizeRowHandleRef.current.classList.remove("dragging");
        resizeRowHandleRef.current = null;
      }
      runTableResize(rowResizeCommand({
        pmStart: resizeRowTablePmStartRef.current,
        rowIdx: resizeRowIndexRef.current,
        newHeight: resizeRowOrigHeightRef.current
      }));
      return;
    }
    if (isResizingRightEdgeRef.current) {
      isResizingRightEdgeRef.current = false;
      if (resizeRightEdgeHandleRef.current) {
        resizeRightEdgeHandleRef.current.classList.remove("dragging");
        resizeRightEdgeHandleRef.current = null;
      }
      runTableResize(rightEdgeResizeCommand({
        pmStart: resizeRightEdgePmStartRef.current,
        colIdx: resizeRightEdgeColIndexRef.current,
        newWidth: resizeRightEdgeOrigWidthRef.current
      }));
      return;
    }
    isDraggingRef.current = false;
    isCellDraggingRef.current = false;
    cellDragLastPmPosRef.current = null;
    cellDragOverflowXRef.current = null;
    cellDragContentEndRef.current = null;
    activeHfDragSurfaceRef.current = null;
    stopDragAutoScroll();
  }, [stopDragAutoScroll]);
  useEffect7(() => {
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [handleMouseMove, handleMouseUp]);
  useEffect7(() => {
    if (readOnly) {
      return;
    }
    const handleHistoryButton = (event) => {
      if (event.button !== 3 && event.button !== 4) {
        return;
      }
      if (!hiddenPMRef.current?.isFocused()) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      if (event.type !== "mousedown") {
        return;
      }
      if (event.button === 3) {
        hiddenPMRef.current.undo();
      } else {
        hiddenPMRef.current.redo();
      }
    };
    const options = { capture: true };
    window.addEventListener("mousedown", handleHistoryButton, options);
    window.addEventListener("mouseup", handleHistoryButton, options);
    window.addEventListener("auxclick", handleHistoryButton, options);
    return () => {
      window.removeEventListener("mousedown", handleHistoryButton, options);
      window.removeEventListener("mouseup", handleHistoryButton, options);
      window.removeEventListener("auxclick", handleHistoryButton, options);
    };
  }, [readOnly]);
  const handlePagesMouseMove = useCallback8((e) => {
    if (readOnly || isDraggingRef.current || isResizingColumnRef.current || isResizingRowRef.current || isResizingRightEdgeRef.current || isCellDraggingRef.current) {
      return;
    }
    const pagesEl = pagesContainerRef.current;
    if (!pagesEl) {
      return;
    }
    const mouseX = e.clientX;
    const mouseY = e.clientY;
    const eventTarget = e.target instanceof HTMLElement ? e.target : null;
    let tableEl = eventTarget ? closestHtmlElement(eventTarget, ".layout-table") : null;
    if (!tableEl) {
      const tables = htmlQueryAll(pagesEl, ".layout-table");
      for (const t of tables) {
        const r = t.getBoundingClientRect();
        const nearLeft = mouseX >= r.left - TABLE_INSERT_EDGE_PROXIMITY && mouseX < r.left;
        const nearTop = mouseY >= r.top - TABLE_INSERT_EDGE_PROXIMITY && mouseY < r.top;
        const withinX = mouseX >= r.left - TABLE_INSERT_EDGE_PROXIMITY && mouseX <= r.right;
        const withinY = mouseY >= r.top - TABLE_INSERT_EDGE_PROXIMITY && mouseY <= r.bottom;
        if (nearLeft && withinY || nearTop && withinX) {
          tableEl = t;
          break;
        }
      }
    }
    if (!tableEl) {
      setTableInsertButton(null);
      return;
    }
    const tableRect = tableEl.getBoundingClientRect();
    const nearLeftEdge = mouseX < tableRect.left + TABLE_INSERT_EDGE_PROXIMITY && mouseX >= tableRect.left - TABLE_INSERT_EDGE_PROXIMITY;
    const nearTopEdge = mouseY < tableRect.top + TABLE_INSERT_EDGE_PROXIMITY && mouseY >= tableRect.top - TABLE_INSERT_EDGE_PROXIMITY;
    if (!nearLeftEdge && !nearTopEdge) {
      setTableInsertButton(null);
      return;
    }
    const rows = tableEl.querySelectorAll(":scope > .layout-table-row");
    if (rows.length === 0) {
      setTableInsertButton(null);
      return;
    }
    const viewportEl = pagesEl.parentElement;
    if (!viewportEl) {
      return;
    }
    const viewportRect = viewportEl.getBoundingClientRect();
    const getCellPmPos = (el) => el ? readPaintedStart(el) || 0 : 0;
    if (nearLeftEdge) {
      for (const row of rows) {
        const rowRect = row.getBoundingClientRect();
        if (mouseY >= rowRect.top && mouseY <= rowRect.bottom) {
          const cell = queryHtmlElement(row, ".layout-table-cell");
          const pmPos = getCellPmPos(cell);
          if (!pmPos) {
            break;
          }
          const rowCenterY = rowRect.top + rowRect.height / 2;
          setTableInsertButton({
            type: "row",
            x: tableInsertButtonOffset(tableRect.left, viewportRect.left, zoom, 24),
            y: tableInsertButtonOffset(rowCenterY, viewportRect.top, zoom, 10),
            cellPmPos: pmPos
          });
          clearTableInsertTimer();
          return;
        }
      }
    }
    if (nearTopEdge && rows[0]) {
      const cells = htmlQueryAll(rows[0], ":scope > .layout-table-cell");
      for (const cellEl of cells) {
        const cellRect = cellEl.getBoundingClientRect();
        if (mouseX >= cellRect.left && mouseX <= cellRect.right) {
          const pmPos = getCellPmPos(cellEl);
          if (!pmPos) {
            break;
          }
          const cellCenterX = cellRect.left + cellRect.width / 2;
          setTableInsertButton({
            type: "column",
            x: tableInsertButtonOffset(cellCenterX, viewportRect.left, zoom, 10),
            y: tableInsertButtonOffset(tableRect.top, viewportRect.top, zoom, 24),
            cellPmPos: pmPos
          });
          clearTableInsertTimer();
          return;
        }
      }
    }
    if (!tableInsertHideTimerRef.current) {
      tableInsertHideTimerRef.current = setTimeout(() => {
        setTableInsertButton(null);
        tableInsertHideTimerRef.current = null;
      }, TABLE_INSERT_HIDE_DELAY);
    }
  }, [readOnly, clearTableInsertTimer, zoom, setTableInsertButton]);
  const handleTableInsertClick = useCallback8((e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!tableInsertButton || !hiddenPMRef.current) {
      return;
    }
    const view = hiddenPMRef.current.getView();
    if (!view) {
      return;
    }
    const { type, cellPmPos } = tableInsertButton;
    const tr = view.state.tr.setSelection(TextSelection.create(view.state.doc, cellPmPos + 1));
    view.dispatch(tr);
    const commands = extensionManager ?? singletonManager;
    executeEditorCommand(view, commands.requireCommand(type === "row" ? "addRowBelow" : "addColumnRight")());
    setTableInsertButton(null);
    hiddenPMRef.current.focus();
  }, [tableInsertButton, setTableInsertButton, extensionManager]);
  const handlePagesClick = useCallback8((e) => {
    const target = e.target instanceof HTMLElement ? e.target : null;
    if (!target) {
      return;
    }
    if (!readOnly && e.detail === 2) {
      const story = findNoteStoryForTarget(target);
      if (story) {
        e.preventDefault();
        e.stopPropagation();
        noteEditorRef.current?.open(story);
        return;
      }
    }
    const anchorClosest = target.closest("a[href]");
    const anchorEl = anchorClosest instanceof HTMLAnchorElement ? anchorClosest : null;
    if (anchorEl) {
      e.preventDefault();
      const href = anchorEl.getAttribute("href") || "";
      if (href.startsWith("#")) {
        const bookmarkName = href.slice(1);
        if (bookmarkName && hiddenPMRef.current) {
          const view = hiddenPMRef.current.getView();
          if (view) {
            const targetPos = { value: null };
            view.state.doc.descendants((node, pos) => {
              if (targetPos.value !== null) {
                return false;
              }
              if (node.type.name === "paragraph") {
                const bookmarks = node.attrs["bookmarks"];
                if (bookmarks?.some((b) => b.name === bookmarkName)) {
                  targetPos.value = pos;
                  return false;
                }
              }
              return;
            });
            if (targetPos.value !== null) {
              const tp = targetPos.value;
              scrollToPositionImpl(tp);
              hiddenPMRef.current.setSelection(tp + 1);
            }
          }
        }
      } else if (onHyperlinkClick) {
        const hfSlot = hfEditMode ? findHfSlotForTarget(target) : null;
        const surfaceView = (hfSlot ? hfPMsRef.current?.getView(hfSlot.rId) : null) ?? hiddenPMRef.current?.getView();
        const hasRangeSelection = surfaceView && surfaceView.state.selection.from !== surfaceView.state.selection.to;
        if (!hasRangeSelection) {
          const displayText = anchorEl.textContent || "";
          const tooltip = anchorEl.getAttribute("title") || undefined;
          const clickData = {
            href,
            displayText,
            anchorEl
          };
          if (tooltip) {
            clickData.tooltip = tooltip;
          }
          onHyperlinkClick(clickData);
        }
      }
      return;
    }
    if (!readOnly && !hfEditMode && e.detail === 2 && onHeaderFooterDoubleClick) {
      const slot = findHfSlotKindForTarget(target);
      if (slot) {
        const pageEl = closestHtmlElement(target, "[data-page-number]");
        const pageNum = pageEl ? Number(pageEl.dataset["pageNumber"]) : 1;
        activeHfPageNumberRef.current = pageNum;
        e.preventDefault();
        e.stopPropagation();
        onHeaderFooterDoubleClick(slot.kind, pageNum);
        return;
      }
    }
    if (!readOnly && hfEditMode && (e.detail === 2 || e.detail === 3) && hfPMsRef.current) {
      const slot = findHfSlotForTarget(target);
      if (slot) {
        const hfView = hfPMsRef.current.getView(slot.rId);
        if (hfView) {
          const pos = clickToPositionInHfSlot(pagesContainerRef.current ?? slot.element, slot.kind, slot.rId, e.clientX, e.clientY);
          if (pos !== null) {
            const docEnd = hfView.state.doc.content.size;
            const clamped = Math.max(0, Math.min(pos, docEnd));
            const $pos = hfView.state.doc.resolve(clamped);
            const parent = $pos.parent;
            const pageEl = slot.element.closest(".layout-page");
            const pageNumStr = pageEl?.dataset["pageNumber"];
            activeHfPageNumberRef.current = pageNumStr ? Number.parseInt(pageNumStr, 10) : null;
            if (e.detail === 3) {
              const start = $pos.start($pos.depth);
              const end = $pos.end($pos.depth);
              hfView.dispatch(hfView.state.tr.setSelection(TextSelection.create(hfView.state.doc, start, end)));
            } else if (parent.isTextblock) {
              const pmAlignedParts = [];
              for (let i = 0;i < parent.content.childCount; i++) {
                const node = parent.content.child(i);
                pmAlignedParts.push(node.isText ? node.text ?? "" : " ".repeat(node.nodeSize));
              }
              const pmAlignedText = pmAlignedParts.join("");
              const offset = $pos.parentOffset;
              let start = offset;
              while (start > 0 && /\w/u.test(pmAlignedText[start - 1])) {
                start--;
              }
              let end = offset;
              while (end < pmAlignedText.length && /\w/u.test(pmAlignedText[end])) {
                end++;
              }
              const absStart = $pos.start() + start;
              const absEnd = $pos.start() + end;
              if (absStart < absEnd) {
                hfView.dispatch(hfView.state.tr.setSelection(TextSelection.create(hfView.state.doc, absStart, absEnd)));
              }
            }
            hfView.focus();
            e.preventDefault();
            e.stopPropagation();
          }
          return;
        }
      }
    }
    if (e.detail === 2 && hiddenPMRef.current) {
      const pmPos = getPositionFromMouse(e.clientX, e.clientY);
      if (pmPos !== null) {
        const view = hiddenPMRef.current.getView();
        if (view) {
          const { doc } = view.state;
          const $pos = doc.resolve(pmPos);
          const parent = $pos.parent;
          if (parent.isTextblock) {
            const pmAlignedParts = [];
            for (let i = 0;i < parent.content.childCount; i++) {
              const node = parent.content.child(i);
              pmAlignedParts.push(node.isText ? node.text ?? "" : " ".repeat(node.nodeSize));
            }
            const pmAlignedText = pmAlignedParts.join("");
            const offset = $pos.parentOffset;
            const wordChar = /[\p{L}\p{N}\p{M}_]/u;
            let start = offset;
            while (start > 0 && wordChar.test(pmAlignedText[start - 1])) {
              start--;
            }
            let end = offset;
            while (end < pmAlignedText.length && wordChar.test(pmAlignedText[end])) {
              end++;
            }
            const absStart = $pos.start() + start;
            const absEnd = $pos.start() + end;
            if (absStart < absEnd) {
              hiddenPMRef.current.setSelection(absStart, absEnd);
            }
          }
        }
      }
    }
    if (e.detail === 3 && hiddenPMRef.current) {
      const pmPos = getPositionFromMouse(e.clientX, e.clientY);
      if (pmPos !== null) {
        const view = hiddenPMRef.current.getView();
        if (view) {
          const { doc } = view.state;
          const $pos = doc.resolve(pmPos);
          const paragraphStart = $pos.start($pos.depth);
          const paragraphEnd = $pos.end($pos.depth);
          hiddenPMRef.current.setSelection(paragraphStart, paragraphEnd);
        }
      }
    }
  }, [
    getPositionFromMouse,
    onHeaderFooterDoubleClick,
    onHyperlinkClick,
    readOnly,
    hfEditMode,
    scrollToPositionImpl
  ]);
  const handlePagesContextMenu = useCallback8((e) => {
    if (!onContextMenu) {
      return;
    }
    e.preventDefault();
    const target = e.target instanceof HTMLElement ? e.target : null;
    if (!readOnly && hfEditMode && target) {
      const slot = findHfSlotForTarget(target);
      if (slot) {
        const hfView = hfPMsRef.current?.getView(slot.rId);
        if (hfView) {
          const { from, to } = hfView.state.selection;
          const pmPos = clickToPositionInHfSlot(pagesContainerRef.current ?? slot.element, slot.kind, slot.rId, e.clientX, e.clientY);
          if (pmPos !== null && (from === to || pmPos < from || pmPos > to)) {
            const docEnd = hfView.state.doc.content.size;
            const clamped = Math.max(0, Math.min(pmPos, docEnd));
            const $pos = hfView.state.doc.resolve(clamped);
            hfView.dispatch(hfView.state.tr.setSelection(TextSelection.near($pos)));
            hfView.focus();
          }
          const after = hfView.state.selection;
          onContextMenu({
            x: e.clientX,
            y: e.clientY,
            hasSelection: after.from !== after.to,
            position: pmPos === null ? null : Math.max(0, Math.min(pmPos, hfView.state.doc.content.size))
          });
          return;
        }
      }
    }
    const view = hiddenPMRef.current?.getView();
    if (!view) {
      return;
    }
    const { from, to } = view.state.selection;
    const pmPos = getPositionFromMouse(e.clientX, e.clientY);
    if (pmPos !== null && (from === to || pmPos < from || pmPos > to)) {
      hiddenPMRef.current?.setSelection(pmPos);
      hiddenPMRef.current?.focus();
      setIsFocused(true);
    }
    const updatedState = hiddenPMRef.current?.getState();
    const hasSelection = updatedState ? updatedState.selection.from !== updatedState.selection.to : false;
    onContextMenu({
      x: e.clientX,
      y: e.clientY,
      hasSelection,
      position: pmPos
    });
  }, [hfEditMode, onContextMenu, getPositionFromMouse, readOnly]);
  const handleContainerFocus = useCallback8((e) => {
    if (e.target instanceof HTMLElement && e.target.closest(".docx-comments-sidebar")) {
      return;
    }
    if (e.target instanceof HTMLElement && e.target.closest("[data-hf-r-id], [data-note-kind][data-note-id]")) {
      return;
    }
    focusHiddenEditor();
  }, [focusHiddenEditor]);
  const handleContainerBlur = useCallback8((e) => {
    const relatedTarget = e.relatedTarget instanceof HTMLElement ? e.relatedTarget : null;
    if (relatedTarget && containerRef.current?.contains(relatedTarget)) {
      return;
    }
    if (relatedTarget?.closest('[data-folio-toolbar="true"], [data-radix-popper-content-wrapper], [data-radix-select-content], .docx-table-options-dropdown')) {
      return;
    }
    setIsFocused(false);
  }, []);
  const handleImageResize = useCallback8((pmPos, newWidth, newHeight) => {
    const view = hiddenPMRef.current?.getView();
    if (!view) {
      return;
    }
    const committed = commitImageResize(view, pmPos, newWidth, newHeight);
    if (committed !== null) {
      hiddenPMRef.current?.setNodeSelection(committed);
    }
  }, []);
  const handleImageResizeStart = useCallback8(() => {
    isImageInteractingRef.current = true;
  }, []);
  const handleImageResizeEnd = useCallback8(() => {
    isImageInteractingRef.current = false;
  }, []);
  const handleImageDragMove = useCallback8((pmPos, clientX, clientY) => {
    const view = hiddenPMRef.current?.getView();
    if (!view) {
      return;
    }
    try {
      const node = view.state.doc.nodeAt(pmPos);
      if (!node || node.type.name !== "image") {
        return;
      }
      let committed = null;
      if (isFloatingImage(node)) {
        const pages = pagesContainerRef.current?.querySelectorAll(".layout-page");
        if (!pages || pages.length === 0) {
          return;
        }
        let contentEl = null;
        for (const page of pages) {
          const rect = page.getBoundingClientRect();
          if (clientY >= rect.top && clientY <= rect.bottom) {
            contentEl = queryHtmlElement(page, ".layout-page-content");
            break;
          }
        }
        if (!contentEl) {
          const lastPage = Array.from(pages).at(-1);
          contentEl = lastPage ? queryHtmlElement(lastPage, ".layout-page-content") : null;
        }
        if (!contentEl) {
          return;
        }
        const contentRect = contentEl.getBoundingClientRect();
        const dropX = (clientX - contentRect.left) / zoom;
        const dropY = (clientY - contentRect.top) / zoom;
        const PIXELS_TO_EMU = 9525;
        const hOffsetEmu = Math.round(dropX * PIXELS_TO_EMU);
        const vOffsetEmu = Math.round(dropY * PIXELS_TO_EMU);
        committed = commitImageFloatMove(view, pmPos, hOffsetEmu, vOffsetEmu);
      } else {
        const dropPos = getPositionFromMouse(clientX, clientY);
        if (dropPos === null) {
          return;
        }
        committed = commitImageInlineMove(view, pmPos, dropPos);
      }
      if (committed !== null) {
        hiddenPMRef.current?.setNodeSelection(committed);
      }
    } catch {}
  }, [getPositionFromMouse, zoom]);
  const handleImageDragStart = useCallback8(() => {
    isImageInteractingRef.current = true;
  }, []);
  const handleImageDragEnd = useCallback8(() => {
    isImageInteractingRef.current = false;
  }, []);
  const handleKeyDown = useCallback8((e) => {
    if (readOnly && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "c") {
      copySelectionText();
      return;
    }
    if (readOnly) {
      const modifier = e.metaKey || e.ctrlKey;
      const selectionGesture = modifier && e.key.toLowerCase() === "a" || e.shiftKey && /^(?:Arrow(?:Left|Right|Up|Down)|Home|End|PageUp|PageDown)$/u.test(e.key);
      if (selectionGesture) {
        const view = hiddenPMRef.current?.getView();
        const handled = view?.someProp("handleKeyDown", (handler) => handler(view, e.nativeEvent)) ?? false;
        if (handled) {
          e.preventDefault();
          return;
        }
      }
      if (isReadOnlyEditKey(e)) {
        refuseReadOnlyKey(e, () => onReadOnlyEditAttempt?.());
      }
      return;
    }
    if (e.target instanceof HTMLElement && e.target.closest("[data-hf-r-id], [data-note-kind][data-note-id]")) {
      return;
    }
    let view = hiddenPMRef.current?.getView();
    if (!view) {
      ensureHiddenEditorView({ sync: true });
      view = hiddenPMRef.current?.getView();
      if (view) {
        if (isPlainTextInputEvent(e)) {
          e.preventDefault();
          queueHiddenEditorTextInput(e.key);
          return;
        }
        if (isDeferredEditorKeyDown(e)) {
          e.preventDefault();
          queueHiddenEditorKeyDown(e);
          return;
        }
      }
      if (isPlainTextInputEvent(e)) {
        queueHiddenEditorTextInput(e.key);
        e.preventDefault();
        return;
      }
      if (isDeferredEditorKeyDown(e)) {
        queueHiddenEditorKeyDown(e);
        e.preventDefault();
      }
      return;
    }
    if (pendingHiddenEditorSelectionRef.current || queuedInputBeforeHiddenEditorRef.current.length > 0) {
      applyPendingHiddenEditorInput(view);
    }
    if (!hiddenPMRef.current?.isFocused()) {
      focusHiddenEditor();
    }
    if (["PageUp", "PageDown"].includes(e.key) && !e.metaKey && !e.ctrlKey) {}
    if (e.key === "Home" && (e.metaKey || e.ctrlKey)) {
      const sc = getScrollContainer();
      if (sc) {
        scrollEditorTo(sc, { top: 0, behavior: "instant" });
      }
    }
    if (e.key === "End" && (e.metaKey || e.ctrlKey)) {
      const sc = getScrollContainer();
      if (sc) {
        scrollEditorTo(sc, { top: sc.scrollHeight, behavior: "instant" });
      }
    }
  }, [
    copySelectionText,
    applyPendingHiddenEditorInput,
    ensureHiddenEditorView,
    focusHiddenEditor,
    getScrollContainer,
    onReadOnlyEditAttempt,
    queueHiddenEditorKeyDown,
    queueHiddenEditorTextInput,
    readOnly
  ]);
  const handleContainerMouseDown = useCallback8((e) => {
    if (e.target instanceof HTMLElement && e.target.closest(".docx-comments-sidebar")) {
      return;
    }
    if (e.target instanceof HTMLElement && e.target.closest("[data-hf-r-id], [data-note-kind][data-note-id]")) {
      return;
    }
    if (!hiddenPMRef.current?.isFocused()) {
      focusHiddenEditor();
    }
  }, [focusHiddenEditor]);
  useEffect7(() => {
    if (!shouldCreateHiddenEditorView && preHiddenInitialLayoutDoneRef.current && precomputedInitialDocumentRef.current !== document2) {
      preHiddenInitialLayoutDoneRef.current = false;
      precomputedInitialDocumentRef.current = null;
    }
    if (shouldCreateHiddenEditorView || preHiddenInitialLayoutDoneRef.current) {
      return;
    }
    if (!document2) {
      hiddenPMRef.current?.ensureView();
      return;
    }
    const view = hiddenPMRef.current?.getView();
    if (view && (viewLayoutIdentityRef.current === documentIdentity || layoutSessionRef.current.lastPmDoc === view.state.doc || [...pendingInitialFontWaitsRef.current].some((wait) => wait.doc.eq(view.state.doc)))) {
      viewLayoutIdentityRef.current = documentIdentity;
      return;
    }
    const initialState = view?.state ?? readPrecomputedInitialState();
    if (!initialState)
      return;
    precomputedInitialDocumentRef.current = document2;
    directivesRef.current = templateDirectivesKey.getState(initialState)?.ranges ?? [];
    let cancelled = false;
    const fontWait = { doc: initialState.doc };
    pendingInitialFontWaitsRef.current.add(fontWait);
    const fontWaitStartedAt = performance.now();
    const runAfterFontWait = () => {
      if (cancelled) {
        return;
      }
      pendingInitialFontWaitsRef.current.delete(fontWait);
      if (view)
        viewLayoutIdentityRef.current = documentIdentity;
      preHiddenInitialLayoutDoneRef.current = true;
      recordLayoutPhase("initial", "initial-fonts", performance.now() - fontWaitStartedAt);
      resetCanvasContext();
      clearAllCaches();
      runLayoutPipeline(initialState, { reason: "initial" });
      updateSelectionOverlay(initialState);
      updateAnonymizationOverlay();
      updateDirectivesOverlay();
      runLayoutInputDeferredByFontWait();
    };
    waitForInitialLayoutFonts(document2, initialState.doc).then(runAfterFontWait, runAfterFontWait);
    return () => {
      cancelled = true;
      pendingInitialFontWaitsRef.current.delete(fontWait);
      queueMicrotask(runLayoutInputDeferredByFontWait);
    };
  }, [
    document2,
    documentIdentity,
    readPrecomputedInitialState,
    runLayoutPipeline,
    runLayoutInputDeferredByFontWait,
    shouldCreateHiddenEditorView,
    updateAnonymizationOverlay,
    updateDirectivesOverlay,
    updateSelectionOverlay
  ]);
  const handleEditorViewReady = useCallback8((view) => {
    onEditorViewReadyRef.current?.(view);
    const suggestion = folioEditor.autocomplete.get();
    autocompleteSuggestionRef.current = suggestion;
    notifyAutocompleteChange(suggestion);
    updateAutocompleteOverlay();
    directivesRef.current = templateDirectivesKey.getState(view.state)?.ranges ?? [];
    const previewState = templatePreviewValuesKey.getState(view.state);
    templatePreviewRef.current = {
      entries: previewState?.entries ?? EMPTY_TEMPLATE_PREVIEW_ENTRIES,
      hidden: previewState?.hidden ?? EMPTY_TEMPLATE_PREVIEW_HIDDEN,
      mode: previewState?.preview?.mode ?? "plain"
    };
    const aiState = aiSuggestionDecorationsKey.getState(view.state);
    aiSuggestionsRef.current = {
      suggestions: aiState?.suggestions ?? EMPTY_AI_SUGGESTIONS,
      focusedId: aiState?.focusedId ?? null
    };
    const focusReadyView = () => {
      if (readOnly || !shouldFocusHiddenEditorOnReadyRef.current) {
        return;
      }
      requestAnimationFrame(() => {
        if (hiddenPMRef.current?.getView() !== view) {
          return;
        }
        applyPendingHiddenEditorInput(view);
        if (!view.hasFocus())
          view.focus();
        refreshBodyImeCaretAnchor();
        setIsFocused(true);
      });
    };
    if (layoutSessionRef.current.lastPmDoc?.eq(view.state.doc) && layoutSessionRef.current.lastMeasureInputs?.markupView === markupView && layoutSessionRef.current.lastMeasureInputs?.showCommentHighlights === (showCommentHighlights && markupView !== "no-markup" && markupView !== "original")) {
      const lastPreview = layoutSessionRef.current.lastTemplatePreview;
      if (templatePreviewRef.current.mode !== lastPreview.mode || templatePreviewDirtyRange(lastPreview, templatePreviewRef.current) !== null) {
        runLayoutPipeline(view.state, { reason: "manual" });
      }
      updateSelectionOverlay(view.state);
      updateAnonymizationOverlay();
      updateDirectivesOverlay();
      updateAISuggestionsOverlay();
      runLayoutInputDeferredByFontWait();
      focusReadyView();
      return;
    }
    const runInitialLayout = (currentView) => {
      layoutInputDeferredByFontWaitRef.current = false;
      runLayoutPipelineRef.current(currentView.state, {
        reason: "initial"
      });
      updateSelectionOverlay(currentView.state);
      updateAnonymizationOverlay();
      updateDirectivesOverlay();
      updateAISuggestionsOverlay();
    };
    const fontWait = { doc: view.state.doc };
    pendingInitialFontWaitsRef.current.add(fontWait);
    const fontWaitStartedAt = performance.now();
    const runAfterFontWait = () => {
      pendingInitialFontWaitsRef.current.delete(fontWait);
      const currentView = hiddenPMRef.current?.getView();
      if (currentView !== view) {
        runLayoutInputDeferredByFontWait();
        return;
      }
      recordLayoutPhase("initial", "initial-fonts", performance.now() - fontWaitStartedAt);
      resetCanvasContext();
      clearAllCaches();
      runInitialLayout(currentView);
      runLayoutInputDeferredByFontWait();
    };
    waitForInitialLayoutFonts(document2, view.state.doc).then(runAfterFontWait, runAfterFontWait);
    focusReadyView();
  }, [
    applyPendingHiddenEditorInput,
    runLayoutPipeline,
    runLayoutInputDeferredByFontWait,
    updateSelectionOverlay,
    updateAnonymizationOverlay,
    updateDirectivesOverlay,
    updateAISuggestionsOverlay,
    document2,
    folioEditor,
    updateAutocompleteOverlay,
    notifyAutocompleteChange,
    readOnly,
    refreshBodyImeCaretAnchor,
    markupView,
    showCommentHighlights
  ]);
  const handleEditorViewDestroy = useCallback8(() => {
    viewLayoutIdentityRef.current = null;
    onEditorViewReadyRef.current?.(null);
  }, []);
  useEffect7(() => {
    updateAnonymizationOverlay();
  }, [updateAnonymizationOverlay]);
  useEffect7(() => {
    updateDirectivesOverlay();
  }, [updateDirectivesOverlay]);
  useEffect7(() => {
    updateAISuggestionsOverlay();
  }, [updateAISuggestionsOverlay]);
  useEffect7(() => {
    updatePassageHighlightOverlay();
  }, [updatePassageHighlightOverlay]);
  useEffect7(() => {
    if (!onAnchorPositionsChange || !layout) {
      return;
    }
    let cancelled = false;
    loadSelectionGeometry().then(({ getCaretPosition }) => {
      if (cancelled) {
        return;
      }
      try {
        const positions = computeAnchorPositions(layoutSessionRef.current.lastEditorState, layout, blocks, measures, pageGap, {
          includeRevisions: anchorPositionMode === "comments-and-revisions"
        }, getCaretPosition);
        onAnchorPositionsChange(positions);
      } catch {}
      return;
    }, () => {
      return;
    });
    return () => {
      cancelled = true;
    };
  }, [
    anchorPositionMode,
    blocks,
    layout,
    measures,
    onAnchorPositionsChange,
    pageGap
  ]);
  useEffect7(() => {
    updateAutocompleteOverlay();
  }, [updateAutocompleteOverlay]);
  useEffect7(() => {
    const owner = hiddenPMRef.current?.autocomplete;
    if (owner === undefined)
      return;
    const changed = (state) => {
      autocompleteSuggestionRef.current = state;
      notifyAutocompleteChange(state);
      updateAutocompleteOverlay();
    };
    const off = owner.subscribe(changed);
    changed(owner.get());
    return off;
  }, [notifyAutocompleteChange, updateAutocompleteOverlay]);
  useEffect7(() => {
    if (onAutocompleteChange !== undefined)
      notifyAutocompleteChange(hiddenPMRef.current?.autocomplete.get() ?? IDLE_AUTOCOMPLETE);
  }, [onAutocompleteChange, notifyAutocompleteChange]);
  useEffect7(() => watchLayoutFontLoads({
    measuredFontSet: () => layoutSessionRef.current.lastMeasureInputs?.fontSet ?? null,
    relayout: () => {
      if (pendingInitialFontWaitsRef.current.size > 0) {
        return;
      }
      const view = hiddenPMRef.current?.getView();
      const state = view?.state ?? layoutSessionRef.current.lastEditorState;
      if (!state) {
        return;
      }
      runLayoutPipelineRef.current(state, { reason: "font-ready" });
      if (view) {
        runtime.updateSelection(view.state);
      }
    }
  }), [runtime]);
  const embeddedFontBuffer = document2?.originalBuffer ?? null;
  useEffect7(() => {
    if (!embeddedFontBuffer) {
      return;
    }
    let cancelled = false;
    let registered = [];
    loadEmbeddedFontFaces(embeddedFontBuffer).then(({ faces, familyMap }) => {
      if (cancelled) {
        removeFontFaces(faces);
        return;
      }
      registered = faces;
      if (faces.length === 0 && familyMap.size === 0) {
        return;
      }
      layoutSessionRef.current.embeddedFontFamilyMap = new Map(familyMap);
      hiddenPMRef.current?.refreshFonts();
      const view = hiddenPMRef.current?.getView();
      if (!view) {
        return;
      }
      resetCanvasContext();
      clearAllCaches();
      runLayoutPipelineRef.current(view.state, { reason: "font-ready" });
      runtime.updateSelection(view.state);
      return;
    });
    return () => {
      cancelled = true;
      removeFontFaces(registered);
      delete layoutSessionRef.current.embeddedFontFamilyMap;
    };
  }, [embeddedFontBuffer, runtime]);
  const hostFontLifecycleRef = useRef9(null);
  useEffect7(() => {
    const lifecycle = new FontFaceLifecycle(removeFontFaces);
    hostFontLifecycleRef.current = lifecycle;
    const remeasureForFontChange = () => {
      const view = hiddenPMRef.current?.getView();
      if (!view) {
        return;
      }
      resetCanvasContext();
      clearAllCaches();
      runLayoutPipelineRef.current(view.state, { reason: "font-ready" });
      runtime.updateSelection(view.state);
    };
    const unsubscribe = lifecycle.subscribe(remeasureForFontChange);
    return () => {
      unsubscribe();
      lifecycle.destroy();
      hostFontLifecycleRef.current = null;
    };
  }, [runtime]);
  useEffect7(() => {
    const lifecycle = hostFontLifecycleRef.current;
    if (!lifecycle)
      panic("Host font lifecycle is not initialized.");
    if (!hostFonts || hostFonts.length === 0) {
      lifecycle.clear();
      return;
    }
    const commit = lifecycle.beginReplacement();
    loadHostFontFaces(hostFonts).then(commit);
  }, [hostFonts]);
  const layoutInputEpochRef = useRef9(0);
  useEffect7(() => {
    if (layoutInputEpochRef.current === 0) {
      layoutInputEpochRef.current = 1;
      return;
    }
    const state = hiddenPMRef.current?.getView()?.state ?? (preHiddenInitialLayoutDoneRef.current && precomputedInitialDocumentRef.current === document2 ? layoutSessionRef.current.lastEditorState : null);
    if (state) {
      if (laidOutLayoutInputSignatureRef.current === layoutInputSignature && state.doc === layoutSessionRef.current.lastPmDoc) {
        return;
      }
      if (pendingInitialFontWaitsRef.current.size > 0) {
        layoutInputDeferredByFontWaitRef.current = true;
        return;
      }
      runLayoutPipelineRef.current(state, { reason: "layout-input" });
    }
  }, [document2, layoutInputSignature]);
  useEffect7(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }
    const observer = new ResizeObserver(() => {
      const state = hiddenPMRef.current?.getState();
      if (state) {
        updateSelectionOverlay(state);
      }
    });
    observer.observe(container);
    const root = getScrollContainer();
    if (root && root !== container)
      observer.observe(root);
    return () => observer.disconnect();
  }, [getScrollContainer, updateSelectionOverlay]);
  useEffect7(() => {
    const hiddenHost = hiddenPMRef.current?.getHostElement();
    if (!hiddenHost) {
      return;
    }
    let animationFrame = null;
    const scheduleRefresh = () => {
      if (animationFrame !== null) {
        cancelAnimationFrame(animationFrame);
      }
      animationFrame = requestAnimationFrame(() => {
        animationFrame = null;
        const state = hiddenPMRef.current?.getState();
        if (state && !state.selection.empty && !suppressSelectionOverlayRef.current) {
          paintRange(state, selectionOverlayRequestGate.begin());
        } else {
          refreshBodyImeCaretAnchor();
        }
      });
    };
    const refreshOnFocus = () => refreshBodyImeCaretAnchor();
    hiddenHost.addEventListener("focusin", refreshOnFocus);
    hiddenHost.addEventListener("compositionend", scheduleRefresh);
    window.addEventListener("scroll", scheduleRefresh, true);
    return () => {
      if (animationFrame !== null) {
        cancelAnimationFrame(animationFrame);
      }
      hiddenHost.removeEventListener("focusin", refreshOnFocus);
      hiddenHost.removeEventListener("compositionend", scheduleRefresh);
      window.removeEventListener("scroll", scheduleRefresh, true);
    };
  }, [paintRange, refreshBodyImeCaretAnchor, selectionOverlayRequestGate]);
  useImperativeHandle4(ref, () => ({
    getEditor() {
      return folioEditor;
    },
    readDocumentModel() {
      return hiddenPMRef.current?.readCanonicalDocument() ?? null;
    },
    getDocument() {
      if (documentChangeNotifyTimerRef.current !== null) {
        flushDocumentChangeNotification();
      }
      return folioEditor.getDocument();
    },
    getState() {
      return folioEditor.getState();
    },
    getView() {
      return folioEditor.getView();
    },
    getActiveView() {
      return getActiveEditorStory().view;
    },
    closeNoteStory() {
      noteEditorRef.current?.close();
    },
    insertHeaderFooterPageField(rId, field) {
      return hfPMsRef.current?.insertPageField(rId, field) ?? false;
    },
    getHfView(rId) {
      return hfPMsRef.current?.getView(rId) ?? null;
    },
    ensureView(options) {
      ensureHiddenEditorView(options);
    },
    focus() {
      const target = getActiveEditorStory();
      target.view?.focus();
      if (target.type === "body") {
        refreshBodyImeCaretAnchor();
      }
      setIsFocused(true);
    },
    blur() {
      const view = getActiveEditorStory().view;
      if (view?.hasFocus() && view.dom instanceof HTMLElement)
        view.dom.blur();
      setIsFocused(false);
    },
    isFocused() {
      return getActiveEditorStory().view?.hasFocus() ?? false;
    },
    dispatch(tr) {
      folioEditor.dispatch(tr);
    },
    undo() {
      const target = getActiveEditorStory();
      if (target.type === "none")
        return false;
      return hiddenPMRef.current?.applyCanonicalStoryHistory({
        view: target.view,
        story: getCanonicalActiveStory(),
        direction: "undo"
      }) ?? false;
    },
    redo() {
      const target = getActiveEditorStory();
      if (target.type === "none")
        return false;
      return hiddenPMRef.current?.applyCanonicalStoryHistory({
        view: target.view,
        story: getCanonicalActiveStory(),
        direction: "redo"
      }) ?? false;
    },
    canUndo() {
      const target = getActiveEditorStory();
      if (target.type === "none")
        return false;
      return hiddenPMRef.current?.canUndo() ?? false;
    },
    canRedo() {
      const target = getActiveEditorStory();
      if (target.type === "none")
        return false;
      return hiddenPMRef.current?.canRedo() ?? false;
    },
    setSelection(anchor, head) {
      folioEditor.setSelection(anchor, head);
    },
    getLayout() {
      return folioEditor.getLayout();
    },
    relayout() {
      folioEditor.relayout();
    },
    scrollToPosition: scrollToPositionImpl,
    scrollToPage: scrollToPageImpl,
    scrollToParaId: scrollToParaIdImpl,
    setPassageHighlight: setPassageHighlightImpl,
    getBlockRect(blockId) {
      const state = folioEditor.getState();
      const pagesContainer = pagesContainerRef.current;
      const scrollRoot = getScrollContainer();
      if (!state || !pagesContainer || !scrollRoot) {
        return null;
      }
      return readBlockRects({
        blockIds: [blockId],
        snapshot: createFolioAIEditSnapshot(state.doc),
        pagesContainer,
        scrollRoot
      }).get(blockId) ?? null;
    },
    getBlockRects(blockIds) {
      const state = folioEditor.getState();
      const pagesContainer = pagesContainerRef.current;
      const scrollRoot = getScrollContainer();
      if (!state || !pagesContainer || !scrollRoot) {
        return new Map;
      }
      return readBlockRects({
        blockIds,
        snapshot: createFolioAIEditSnapshot(state.doc),
        pagesContainer,
        scrollRoot
      });
    },
    getScrollRoot: getScrollContainer,
    onLayoutChange(listener) {
      const pagesContainer = pagesContainerRef.current;
      return pagesContainer ? onPaintedLayoutChange(pagesContainer, listener) : () => {};
    }
  }), [
    ensureHiddenEditorView,
    flushDocumentChangeNotification,
    folioEditor,
    getActiveEditorStory,
    getCanonicalActiveStory,
    getScrollContainer,
    refreshBodyImeCaretAnchor,
    scrollToPageImpl,
    scrollToParaIdImpl,
    scrollToPositionImpl,
    setPassageHighlightImpl
  ]);
  useEffect7(() => {
    if (layout && layout === layoutRef.current) {
      onPagesLayoutRef.current?.(layout, layoutDocumentRef.current);
    }
  }, [layout]);
  useEffect7(() => {
    const state = hiddenPMRef.current?.getState();
    if (layout && state) {
      updateSelectionOverlay(state);
    }
  }, [layout, updateSelectionOverlay]);
  const totalHeight = useMemo4(() => {
    if (!layout) {
      return DEFAULT_PAGE_HEIGHT_PX + 48;
    }
    const numPages = layout.pages.length;
    return numPages * pageSize.h + (numPages - 1) * pageGap + 48;
  }, [layout, pageSize.h, pageGap]);
  const scaledViewportHeight = Math.max(1, totalHeight * zoom);
  let widestPageWidth = layout?.pages.length ? 0 : pageSize.w;
  for (const page of layout?.pages ?? []) {
    widestPageWidth = Math.max(widestPageWidth, page.size.w);
  }
  const scaledViewportWidth = Math.max(1, widestPageWidth * zoom + pageEndGutter);
  const viewportExtentStyle = {
    position: "relative",
    width: `max(100%, ${String(scaledViewportWidth)}px)`,
    height: scaledViewportHeight,
    backgroundColor: "transparent",
    overflowX: "clip"
  };
  const scaledViewportStyle = {
    ...viewportStyles,
    position: "absolute",
    top: 0,
    left: `max(0px, calc((100% - ${String(scaledViewportWidth)}px) / 2))`,
    width: widestPageWidth,
    minHeight: totalHeight,
    transform: (() => {
      const parts = [];
      if (zoom !== 1) {
        parts.push(`scale(${zoom})`);
      }
      return parts.length > 0 ? parts.join(" ") : undefined;
    })(),
    transformOrigin: "top left",
    ...tableDevicePixelStyle(zoom, typeof window === "undefined" ? 1 : window.devicePixelRatio)
  };
  const handleContainedFocus = useCallback8((event) => containedHandler(handleContainerFocus)(event), [handleContainerFocus]);
  const handleContainedContainerMouseDown = useCallback8((event) => containedHandler(handleContainerMouseDown)(event), [handleContainerMouseDown]);
  const handleContainedPagesMouseDown = useCallback8((event) => containedHandler(handlePagesMouseDown)(event), [handlePagesMouseDown]);
  const handleContainedPagesClick = useCallback8((event) => containedHandler(handlePagesClick)(event), [handlePagesClick]);
  return /* @__PURE__ */ jsxs5("div", {
    ref: containerRef,
    "data-folio-scroll": scrollContainerRefProp && typeof scrollContainerRefProp === "object" ? undefined : "",
    className: `folio-root paged-editor ${className ?? ""}`,
    style: { ...containerStyles, ...style },
    tabIndex: 0,
    role: readOnly ? "document" : "textbox",
    "aria-label": accessibleName,
    "aria-multiline": readOnly ? undefined : true,
    onFocus: handleContainedFocus,
    onBlur: handleContainerBlur,
    onKeyDown: handleKeyDown,
    onMouseDown: handleContainedContainerMouseDown,
    children: [
      /* @__PURE__ */ jsx9(HiddenHeaderFooterPMs, {
        ref: hfPMsRef,
        document: document2,
        readOnly,
        onTransaction: handleHfPmTransaction,
        getCanonicalApi,
        readCanonicalDocument,
        onSessionRefusal: handleSessionRefusal,
        ...styles !== undefined ? { styles } : {}
      }),
      /* @__PURE__ */ jsx9(NoteStoryEditor, {
        ref: noteEditorRef,
        document: document2,
        onActiveChange: handleActiveNoteStoryChange,
        getCanonicalApi,
        readCanonicalDocument,
        onSessionRefusal: handleSessionRefusal,
        onDocumentChange: handleNoteDocumentChange,
        onStoryChange: handleNoteStoryTransaction,
        ...styles !== undefined ? { styles } : {}
      }),
      /* @__PURE__ */ jsx9(HiddenProseMirror, {
        ref: hiddenPMRef,
        anonymizationTerms,
        derivedFields,
        document: document2,
        documentIdentity,
        ...historyShortcuts === undefined ? {} : { historyShortcuts },
        ...onCanonicalHistory === undefined ? {} : { onCanonicalHistory },
        ...onCanonicalHistoryDrop === undefined ? {} : { onCanonicalHistoryDrop },
        ...onCanonicalPasteWarnings === undefined ? {} : { onCanonicalPasteWarnings },
        onSessionRefusal: handleSessionRefusal,
        ...suggestionAuthor !== undefined ? { suggestionAuthor } : {},
        suggestionModeActive,
        widthPx: contentWidth,
        readOnly,
        onTransaction: handleTransaction,
        onCanonicalCompositionLayout: layoutCanonicalComposition,
        getEmbeddedFontFamilyMap: readEmbeddedFontFamilyMap,
        getLayout: readCurrentLayout,
        onSelectionChange: handleSelectionChange,
        onRemoteSelectionsChange: setRemoteSelections,
        onEditorViewReady: handleEditorViewReady,
        onEditorViewDestroy: handleEditorViewDestroy,
        onKeyDown: handleHiddenEditorKeyDown,
        ...onCopy !== undefined ? { onCopy } : {},
        ...onCut !== undefined ? { onCut } : {},
        ...onPaste !== undefined ? { onPaste } : {},
        ...styles !== undefined ? { styles } : {},
        externalPlugins,
        ...canonicalRoom !== undefined ? { canonicalRoom } : {},
        ...extensionManager !== undefined ? { extensionManager } : {},
        ...onReadOnlyEditAttempt !== undefined ? { onReadOnlyEditAttempt } : {}
      }),
      /* @__PURE__ */ jsx9("div", {
        className: "paged-editor__viewport-extent",
        style: viewportExtentStyle,
        children: /* @__PURE__ */ jsxs5("div", {
          className: "paged-editor__viewport",
          style: scaledViewportStyle,
          children: [
            /* @__PURE__ */ jsx9("div", {
              ref: pagesContainerRef,
              className: `${PAGES_CONTAINER_CLASS}${readOnly ? " paged-editor--readonly" : ""}${hfEditMode ? ` paged-editor--hf-editing paged-editor--editing-${hfEditMode}` : ""}`,
              style: pagesContainerStyles,
              onMouseDown: handleContainedPagesMouseDown,
              onMouseMove: handlePagesMouseMove,
              onClick: handleContainedPagesClick,
              onContextMenu: handlePagesContextMenu,
              "aria-hidden": "true"
            }),
            /* @__PURE__ */ jsx9(AnonymizationRectsOverlay, {
              groups: anonymizationRectGroups,
              onTermClick: onAnonymizationTermClick,
              selectedCanonical: selectedAnonymizationCanonical,
              selectionSeq: anonymizationSelectionSeq
            }),
            /* @__PURE__ */ jsx9(PassageHighlightOverlay, {
              rects: passageHighlightRects
            }),
            /* @__PURE__ */ jsx9(AutocompleteCaretOverlay, {
              caret: autocompleteCaret,
              text: autocompleteText,
              isStreaming: autocompleteIsStreaming
            }),
            /* @__PURE__ */ jsx9(AISuggestionRectsOverlay, {
              groups: aiSuggestionRectGroups
            }),
            showTemplateDirectives && directiveRectGroups.length > 0 && /* @__PURE__ */ jsx9(Suspense, {
              fallback: null,
              children: /* @__PURE__ */ jsx9(TemplateDirectivesOverlay, {
                gutter: directiveGutter,
                groups: directiveRectGroups,
                caretPos: directiveCaretPos,
                ranges: directiveProjection.ranges
              })
            }),
            /* @__PURE__ */ jsx9(SelectionOverlay, {
              selectionRects: hfEditMode || noteStoryActive ? EMPTY_SELECTION_RECTS : selectionRects,
              caretPosition: hfEditMode || noteStoryActive ? null : caretPosition,
              isFocused,
              pageGap,
              markCaretRect: true,
              overlayRef: selectionOverlayRef
            }),
            hfCaretSelection && /* @__PURE__ */ jsx9(HfCaretOverlay, {
              selection: hfCaretSelection,
              getSurface: getHeaderFooterSurface,
              zoom
            }),
            layout && remoteSelections.map((remoteSelection) => /* @__PURE__ */ jsx9(RemoteSelectionOverlay, {
              blocks,
              layout,
              measures,
              getPagesContainer,
              remoteSelection,
              zoom
            }, remoteSelection.peer)),
            !readOnly && imageOverlayRequested && /* @__PURE__ */ jsx9(Suspense, {
              fallback: null,
              children: /* @__PURE__ */ jsx9(ImageSelectionOverlay, {
                imageInfo: selectedImageInfo,
                zoom,
                isFocused,
                onResize: handleImageResize,
                onResizeStart: handleImageResizeStart,
                onResizeEnd: handleImageResizeEnd,
                onDragMove: handleImageDragMove,
                onDragStart: handleImageDragStart,
                onDragEnd: handleImageDragEnd
              })
            }),
            tableInsertButton && /* @__PURE__ */ jsx9("button", {
              type: "button",
              onMouseDown: (e) => {
                e.preventDefault();
                e.stopPropagation();
              },
              onClick: handleTableInsertClick,
              onMouseEnter: clearTableInsertTimer,
              onMouseLeave: () => setTableInsertButton(null),
              style: {
                position: "absolute",
                left: tableInsertButton.x,
                top: tableInsertButton.y,
                width: 20,
                height: 20,
                borderRadius: "4px",
                border: "1px solid var(--doc-border, #dadce0)",
                backgroundColor: "var(--doc-bg, #f8f9fa)",
                color: "var(--doc-text-muted, #5f6368)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                zIndex: 40,
                padding: 0,
                boxShadow: "none"
              },
              title: tableInsertButton.type === "row" ? "Insert row below" : "Insert column to the right",
              "aria-label": tableInsertButton.type === "row" ? "Insert row below" : "Insert column to the right",
              children: /* @__PURE__ */ jsx9("svg", {
                width: "12",
                height: "12",
                viewBox: "0 0 12 12",
                fill: "none",
                children: /* @__PURE__ */ jsx9("path", {
                  d: "M6 1v10M1 6h10",
                  stroke: "currentColor",
                  strokeWidth: "1.5",
                  strokeLinecap: "round"
                })
              })
            })
          ]
        })
      }),
      sidebarOverlay
    ]
  });
});

// src/components/commentAnchors.ts
function clampCommentMarkRange(docSize, range) {
  const from = Math.max(0, Math.min(range.from, docSize));
  const to = Math.max(from, Math.min(range.to, docSize));
  if (from === to) {
    return null;
  }
  return { from, to };
}
function resolveCommentCreationRange({
  docSize,
  capturedRange,
  currentRange,
  savedRange
}) {
  const range = (() => {
    if (capturedRange.from !== capturedRange.to) {
      return capturedRange;
    }
    if (currentRange.from !== currentRange.to) {
      return currentRange;
    }
    if (savedRange && savedRange.from !== savedRange.to) {
      return savedRange;
    }
    return null;
  })();
  return range ? clampCommentMarkRange(docSize, range) : null;
}

// src/components/commentsHelpers.ts
import { getCommentParentId } from "@stll/folio-core/docx/hostCommentThreads";
import { findBodyPmAnchors } from "@stll/folio-core/layout-bridge/dom/findBodyPmSpans";
import {
  getCommentParentId as getCommentParentId2,
  pruneOrphanedComments
} from "@stll/folio-core/docx/hostCommentThreads";
import {
  readPaintedEnd,
  readPaintedStart as readPaintedStart2
} from "@stll/folio-core/utils/paintedPositions";
const PENDING_COMMENT_ID = -1;
const EMPTY_ANCHOR_POSITIONS = new Map;
function getCommentAuthorKey(author) {
  const trimmed = author?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : "Unknown";
}
function findSelectionYPosition(scrollContainer, parentEl, pmPos) {
  if (!scrollContainer || !parentEl) {
    return null;
  }
  const pagesEl = scrollContainer.querySelector(".paged-editor__pages");
  if (!pagesEl) {
    return null;
  }
  for (const el of findBodyPmAnchors(pagesEl)) {
    const pmStart = readPaintedStart2(el) ?? Number.NaN;
    const pmEnd = readPaintedEnd(el) ?? Number.NaN;
    if (pmPos >= pmStart && pmPos <= pmEnd) {
      return el.getBoundingClientRect().top - scrollContainer.getBoundingClientRect().top + scrollContainer.scrollTop;
    }
  }
  return null;
}
const FALLBACK_TOP_OFFSET = 80;
function getFallbackCommentYPosition(scrollContainer) {
  if (!scrollContainer) {
    return FALLBACK_TOP_OFFSET;
  }
  return scrollContainer.scrollTop + Math.max(FALLBACK_TOP_OFFSET, scrollContainer.clientHeight / 3);
}
function createComment({
  commentIds,
  text,
  author,
  parentId,
  id
}) {
  if (id !== undefined) {
    commentIds.seedAbove(id);
  }
  return {
    id: id ?? commentIds.next(),
    author,
    date: new Date().toISOString(),
    content: [
      {
        type: "paragraph",
        content: [
          { type: "run", formatting: {}, content: [{ type: "text", text }] }
        ]
      }
    ],
    ...parentId !== undefined && { parentId }
  };
}
function countOpenCommentThreads(comments) {
  let count = 0;
  for (const comment of comments) {
    const parentId = getCommentParentId(comment);
    if ((parentId === null || parentId === undefined) && !comment.done) {
      count += 1;
    }
  }
  return count;
}

// src/components/dialogs/findReplaceSelectionSeed.ts
const readFindSelectionSeed = () => {
  const selection = window.getSelection();
  return selection && !selection.isCollapsed ? selection.toString() : "";
};

// src/components/dialogs/findReplaceUtils.ts
import { scrollEditorElementIntoView as scrollEditorElementIntoView3 } from "@stll/folio-core/paged-layout/editorScrollRoot";
import {
  createDefaultFindOptions,
  createSearchPattern,
  escapeRegexString,
  findAllMatches,
  findInDocument,
  findInParagraph
} from "@stll/folio-core/utils/findReplace";

// src/components/dialogs/useFindReplace.ts
import { useCallback as useCallback9, useState as useState6 } from "react";
function useFindReplace(hookOptions) {
  const initialMode = hookOptions?.initialReplaceMode ? "replace" : "find";
  const [state, setState] = useState6({
    ...closedDialogState(initialMode),
    searchText: "",
    replaceText: "",
    options: createDefaultFindOptions(),
    matches: [],
    currentIndex: 0
  });
  const openFind = useCallback9((selectedText) => {
    setState((prev) => ({
      ...prev,
      ...openDialogState("find"),
      searchText: selectedText || prev.searchText,
      matches: [],
      currentIndex: 0
    }));
  }, []);
  const openReplace = useCallback9((selectedText) => {
    setState((prev) => ({
      ...prev,
      ...openDialogState("replace"),
      searchText: selectedText || prev.searchText,
      matches: [],
      currentIndex: 0
    }));
  }, []);
  const close = useCallback9(() => {
    setState((prev) => ({
      ...prev,
      ...closedDialogState(prev.lastMode)
    }));
  }, []);
  const toggle = useCallback9(() => {
    setState((prev) => ({
      ...prev,
      ...prev.dialog.status === "closed" ? openDialogState(prev.lastMode) : closedDialogState(prev.lastMode)
    }));
  }, []);
  const setSearchText = useCallback9((text) => {
    setState((prev) => ({
      ...prev,
      searchText: text
    }));
  }, []);
  const setReplaceText = useCallback9((text) => {
    setState((prev) => ({
      ...prev,
      replaceText: text
    }));
  }, []);
  const setOptions = useCallback9((options) => {
    setState((prev) => ({
      ...prev,
      options: { ...prev.options, ...options }
    }));
  }, []);
  const setMatches = useCallback9((matches, currentIndex = 0) => {
    const newIndex = Math.max(0, Math.min(currentIndex, matches.length - 1));
    setState((prev) => ({
      ...prev,
      matches,
      currentIndex: matches.length > 0 ? newIndex : 0
    }));
    hookOptions?.onMatchesChange?.(matches);
    if (matches.length > 0) {
      hookOptions?.onCurrentMatchChange?.(matches[newIndex] ?? null, newIndex);
    } else {
      hookOptions?.onCurrentMatchChange?.(null, -1);
    }
  }, [hookOptions]);
  const goToNextMatch = useCallback9(() => {
    let newIndex = 0;
    setState((prev) => {
      if (prev.matches.length === 0) {
        return prev;
      }
      newIndex = (prev.currentIndex + 1) % prev.matches.length;
      return { ...prev, currentIndex: newIndex };
    });
    return newIndex;
  }, []);
  const goToPreviousMatch = useCallback9(() => {
    let newIndex = 0;
    setState((prev) => {
      if (prev.matches.length === 0) {
        return prev;
      }
      newIndex = prev.currentIndex === 0 ? prev.matches.length - 1 : prev.currentIndex - 1;
      return { ...prev, currentIndex: newIndex };
    });
    return newIndex;
  }, []);
  const goToMatch = useCallback9((index) => {
    setState((prev) => {
      if (prev.matches.length === 0 || index < 0 || index >= prev.matches.length) {
        return prev;
      }
      return { ...prev, currentIndex: index };
    });
  }, []);
  const getCurrentMatch = useCallback9(() => {
    if (state.matches.length === 0) {
      return null;
    }
    return state.matches[state.currentIndex] || null;
  }, [state.matches, state.currentIndex]);
  const hasMatches = useCallback9(() => state.matches.length > 0, [state.matches.length]);
  return {
    state,
    openFind,
    openReplace,
    close,
    toggle,
    setSearchText,
    setReplaceText,
    setOptions,
    setMatches,
    goToNextMatch,
    goToPreviousMatch,
    goToMatch,
    getCurrentMatch,
    hasMatches
  };
}
function closedDialogState(mode) {
  return {
    dialog: { status: "closed" },
    lastMode: mode
  };
}
function openDialogState(mode) {
  if (mode === "replace") {
    return {
      dialog: { status: "open", mode: "replace" },
      lastMode: "replace"
    };
  }
  return {
    dialog: { status: "open", mode: "find" },
    lastMode: "find"
  };
}

// src/components/DocumentOutline.tsx
import { useCallback as useCallback10, useMemo as useMemo5, useRef as useRef10 } from "react";
import { useTranslations as useTranslations2 } from "use-intl";
import { PANEL_METRICS } from "@stll/folio-core/panel-layout";
import { jsx as jsx10, jsxs as jsxs6 } from "react/jsx-runtime";
import { c as _c10 } from "react/compiler-runtime";
function _temp4(heading) {
  let item = {
    id: heading.id,
    label: heading.text,
    level: heading.level
  };
  if (typeof heading.pageNumber === "number")
    item.meta = String(heading.pageNumber);
  return item;
}
const SURFACE_WIDTH = {
  column: PANEL_METRICS.outlineColumnWidth,
  rail: PANEL_METRICS.outlineRailWidth,
  expanded: PANEL_METRICS.outlineColumnWidth
};
const DocumentOutline = (t0) => {
  let $ = _c10(92);
  let { headings, available, outlineDepth, onOutlineDepthChange, scrollContainerRef, docSize, activeId, onJump, surface, expanded, onExpand, onClose, width: widthOverride } = t0;
  let t = useTranslations2("folio");
  let navRef = useRef10(null);
  let expandButtonRef = useRef10(null);
  let t1;
  if ($[0] === __MEMO_CACHE_SENTINEL)
    t1 = () => expandButtonRef.current, $[0] = t1;
  else
    t1 = $[0];
  let returnFocusTarget = t1;
  const t2 = surface === "expanded" && onClose ? onClose : null;
  let t3;
  if ($[1] !== t2)
    t3 = {
      container: navRef,
      onClose: t2,
      returnFocusTarget
    }, $[1] = t2, $[2] = t3;
  else
    t3 = $[2];
  useDrawerFocus(t3);
  let t4;
  if ($[3] === __MEMO_CACHE_SENTINEL)
    t4 = {
      minWidth: PANEL_METRICS.controlMinimumSize,
      minHeight: PANEL_METRICS.controlMinimumSize
    }, $[3] = t4;
  else
    t4 = $[3];
  let controlMinimumStyle = t4;
  let t5;
  if ($[4] !== headings)
    t5 = headings.map(_temp4), $[4] = headings, $[5] = t5;
  else
    t5 = $[5];
  let items = t5;
  let map;
  if ($[6] !== docSize || $[7] !== headings) {
    map = new Map;
    if (docSize > 0) {
      for (const heading_0 of headings)
        map.set(heading_0.id, Math.min(99, Math.max(1, heading_0.pmPos / docSize * 100)));
    }
    $[6] = docSize, $[7] = headings, $[8] = map;
  } else
    map = $[8];
  let pctById = map;
  let t6;
  if ($[9] !== headings || $[10] !== onClose || $[11] !== onJump || $[12] !== surface)
    t6 = (id) => {
      let heading_1 = headings.find((candidate) => candidate.id === id);
      if (!heading_1) {
        return;
      }
      onJump(heading_1);
      if (surface === "expanded")
        onClose?.();
    }, $[9] = headings, $[10] = onClose, $[11] = onJump, $[12] = surface, $[13] = t6;
  else
    t6 = $[13];
  let handleJump = t6;
  let t7;
  if ($[14] !== pctById)
    t7 = (id_0) => pctById.get(id_0) ?? null, $[14] = pctById, $[15] = t7;
  else
    t7 = $[15];
  let resolvePct = t7;
  if (!available) {
    return null;
  }
  let t8;
  if ($[16] !== t)
    t8 = t("editor.showDocumentOutline"), $[16] = t, $[17] = t8;
  else
    t8 = $[17];
  let outlineLabel = t8;
  let width = widthOverride ?? SURFACE_WIDTH[surface];
  const t9 = surface === "rail" ? "rail" : "panel";
  let t10;
  if ($[18] !== activeId || $[19] !== handleJump || $[20] !== items || $[21] !== outlineLabel || $[22] !== resolvePct || $[23] !== scrollContainerRef || $[24] !== t9 || $[25] !== width)
    t10 = /* @__PURE__ */ jsx10(FolioOutlineRail, {
      activeId,
      ariaLabel: outlineLabel,
      items,
      onJump: handleJump,
      panelWidth: width,
      presentation: t9,
      resolvePct,
      scrollContainerRef,
      topOffset: 0
    }), $[18] = activeId, $[19] = handleJump, $[20] = items, $[21] = outlineLabel, $[22] = resolvePct, $[23] = scrollContainerRef, $[24] = t9, $[25] = width, $[26] = t10;
  else
    t10 = $[26];
  let rail = t10;
  if (surface === "rail") {
    let t11;
    if ($[27] !== width)
      t11 = {
        width
      }, $[27] = width, $[28] = t11;
    else
      t11 = $[28];
    const t12 = expanded ?? false;
    let t13;
    if ($[29] === __MEMO_CACHE_SENTINEL)
      t13 = /* @__PURE__ */ jsx10(PanelLeftOpenIcon, {
        "aria-hidden": "true",
        size: 16
      }), $[29] = t13;
    else
      t13 = $[29];
    let t14;
    if ($[30] !== onExpand || $[31] !== outlineLabel || $[32] !== t12)
      t14 = /* @__PURE__ */ jsx10("button", {
        ref: expandButtonRef,
        "aria-expanded": t12,
        "aria-label": outlineLabel,
        className: "folio-outline-icon-button",
        "data-testid": "folio-outline-expand",
        onClick: onExpand,
        style: controlMinimumStyle,
        title: outlineLabel,
        type: "button",
        children: t13
      }), $[30] = onExpand, $[31] = outlineLabel, $[32] = t12, $[33] = t14;
    else
      t14 = $[33];
    let t15;
    if ($[34] !== outlineLabel || $[35] !== rail || $[36] !== t11 || $[37] !== t14)
      t15 = /* @__PURE__ */ jsxs6("nav", {
        "aria-label": outlineLabel,
        className: "folio-outline folio-outline--rail",
        "data-testid": "folio-outline",
        "data-folio-outline-surface": "rail",
        style: t11,
        children: [
          t14,
          rail
        ]
      }), $[34] = outlineLabel, $[35] = rail, $[36] = t11, $[37] = t14, $[38] = t15;
    else
      t15 = $[38];
    return t15;
  }
  const t11 = `folio-outline folio-outline--${surface === "expanded" ? "column" : surface}`;
  let t12;
  if ($[39] !== width)
    t12 = {
      width
    }, $[39] = width, $[40] = t12;
  else
    t12 = $[40];
  let t13;
  if ($[41] !== t)
    t13 = t("editor.outlineTitle"), $[41] = t, $[42] = t13;
  else
    t13 = $[42];
  let t14;
  if ($[43] !== t13)
    t14 = /* @__PURE__ */ jsx10("span", {
      className: "folio-outline-title",
      children: t13
    }), $[43] = t13, $[44] = t14;
  else
    t14 = $[44];
  let t15;
  if ($[45] !== onClose || $[46] !== surface || $[47] !== t)
    t15 = surface === "expanded" && onClose && /* @__PURE__ */ jsx10("button", {
      "aria-label": t("common.closeDialog"),
      className: "folio-outline-icon-button",
      onClick: onClose,
      style: controlMinimumStyle,
      title: t("common.closeDialog"),
      type: "button",
      children: /* @__PURE__ */ jsx10(XIcon, {
        "aria-hidden": "true",
        size: 16
      })
    }), $[45] = onClose, $[46] = surface, $[47] = t, $[48] = t15;
  else
    t15 = $[48];
  let t16;
  if ($[49] !== t14 || $[50] !== t15)
    t16 = /* @__PURE__ */ jsxs6("div", {
      className: "folio-outline-heading-row",
      children: [
        t14,
        t15
      ]
    }), $[49] = t14, $[50] = t15, $[51] = t16;
  else
    t16 = $[51];
  let t17;
  if ($[52] !== t)
    t17 = t("editor.outlineDepthLabel"), $[52] = t, $[53] = t17;
  else
    t17 = $[53];
  let t18;
  if ($[54] !== t17)
    t18 = /* @__PURE__ */ jsx10("span", {
      children: t17
    }), $[54] = t17, $[55] = t18;
  else
    t18 = $[55];
  let t19;
  if ($[56] !== t)
    t19 = t("editor.outlineDepthLabel"), $[56] = t, $[57] = t19;
  else
    t19 = $[57];
  let t20;
  if ($[58] !== onOutlineDepthChange)
    t20 = (event) => {
      let value = event.currentTarget.value;
      if (value === "all") {
        onOutlineDepthChange("all");
        return;
      }
      onOutlineDepthChange(value === "3" ? 3 : 2);
    }, $[58] = onOutlineDepthChange, $[59] = t20;
  else
    t20 = $[59];
  let t21;
  if ($[60] !== t)
    t21 = t("editor.outlineDepthTwo"), $[60] = t, $[61] = t21;
  else
    t21 = $[61];
  let t22;
  if ($[62] !== t21)
    t22 = /* @__PURE__ */ jsx10("option", {
      value: 2,
      children: t21
    }), $[62] = t21, $[63] = t22;
  else
    t22 = $[63];
  let t23;
  if ($[64] !== t)
    t23 = t("editor.outlineDepthThree"), $[64] = t, $[65] = t23;
  else
    t23 = $[65];
  let t24;
  if ($[66] !== t23)
    t24 = /* @__PURE__ */ jsx10("option", {
      value: 3,
      children: t23
    }), $[66] = t23, $[67] = t24;
  else
    t24 = $[67];
  let t25;
  if ($[68] !== t)
    t25 = t("editor.outlineDepthAll"), $[68] = t, $[69] = t25;
  else
    t25 = $[69];
  let t26;
  if ($[70] !== t25)
    t26 = /* @__PURE__ */ jsx10("option", {
      value: "all",
      children: t25
    }), $[70] = t25, $[71] = t26;
  else
    t26 = $[71];
  let t27;
  if ($[72] !== outlineDepth || $[73] !== t19 || $[74] !== t20 || $[75] !== t22 || $[76] !== t24 || $[77] !== t26)
    t27 = /* @__PURE__ */ jsxs6("select", {
      "aria-label": t19,
      onChange: t20,
      value: outlineDepth,
      children: [
        t22,
        t24,
        t26
      ]
    }), $[72] = outlineDepth, $[73] = t19, $[74] = t20, $[75] = t22, $[76] = t24, $[77] = t26, $[78] = t27;
  else
    t27 = $[78];
  let t28;
  if ($[79] !== t18 || $[80] !== t27)
    t28 = /* @__PURE__ */ jsxs6("label", {
      className: "folio-outline-depth-control",
      children: [
        t18,
        t27
      ]
    }), $[79] = t18, $[80] = t27, $[81] = t28;
  else
    t28 = $[81];
  let t29;
  if ($[82] !== t16 || $[83] !== t28)
    t29 = /* @__PURE__ */ jsxs6("div", {
      className: "folio-outline-header",
      children: [
        t16,
        t28
      ]
    }), $[82] = t16, $[83] = t28, $[84] = t29;
  else
    t29 = $[84];
  let t30;
  if ($[85] !== outlineLabel || $[86] !== rail || $[87] !== surface || $[88] !== t11 || $[89] !== t12 || $[90] !== t29)
    t30 = /* @__PURE__ */ jsxs6("nav", {
      ref: navRef,
      "aria-label": outlineLabel,
      className: t11,
      "data-testid": "folio-outline",
      "data-folio-outline-surface": surface,
      style: t12,
      children: [
        t29,
        rail
      ]
    }), $[85] = outlineLabel, $[86] = rail, $[87] = surface, $[88] = t11, $[89] = t12, $[90] = t29, $[91] = t30;
  else
    t30 = $[91];
  return t30;
};

// src/components/DocxEditorDialogs.tsx
import { lazy as lazy2, Suspense as Suspense2 } from "react";
import { jsx as jsx11, jsxs as jsxs7 } from "react/jsx-runtime";
import { c as _c11 } from "react/compiler-runtime";
const FindReplaceDialog = lazy2(() => import("./chunk-j80cqct2.js").then((m) => ({
  default: m.FindReplaceDialog
})));
const TablePropertiesDialog = lazy2(() => import("./chunk-7x8gn22c.js").then((m) => ({
  default: m.TablePropertiesDialog
})));
const ImagePositionDialog = lazy2(() => import("./chunk-p38mb2nb.js").then((m) => ({
  default: m.ImagePositionDialog
})));
const ImagePropertiesDialog = lazy2(() => import("./chunk-dx5dr79v.js").then((m) => ({
  default: m.ImagePropertiesDialog
})));
const FootnotePropertiesDialog = lazy2(() => import("./chunk-hankqfqz.js").then((m) => ({
  default: m.FootnotePropertiesDialog
})));
const PageSetupDialog = lazy2(() => import("./chunk-7pq14rtv.js").then((m) => ({
  default: m.PageSetupDialog
})));
const SetNumberingValueDialog = lazy2(() => import("./chunk-40690xx0.js").then((m) => ({
  default: m.SetNumberingValueDialog
})));
const InsertSymbolDialog = lazy2(() => import("./chunk-9mtrz8mh.js").then((m) => ({
  default: m.InsertSymbolDialog
})));
function DocxEditorDialogs(t0) {
  let $ = _c11(55);
  let { findReplace, tableProperties, imagePosition, imageProperties, pageSetup, footnoteProperties, insertSymbol, setNumberingValue } = t0;
  let t1;
  if ($[0] !== findReplace.currentSearch || $[1] !== findReplace.onClose || $[2] !== findReplace.onFind || $[3] !== findReplace.onFindNext || $[4] !== findReplace.onFindPrevious || $[5] !== findReplace.onQueryChange || $[6] !== findReplace.onReplace || $[7] !== findReplace.onReplaceAll || $[8] !== findReplace.readOnly || $[9] !== findReplace.state.dialog.mode || $[10] !== findReplace.state.dialog.status || $[11] !== findReplace.state.searchText)
    t1 = findReplace.state.dialog.status === "open" && /* @__PURE__ */ jsx11(FindReplaceDialog, {
      isOpen: true,
      onClose: findReplace.onClose,
      onFind: findReplace.onFind,
      onQueryChange: findReplace.onQueryChange,
      onFindNext: findReplace.onFindNext,
      onFindPrevious: findReplace.onFindPrevious,
      onReplace: findReplace.onReplace,
      onReplaceAll: findReplace.onReplaceAll,
      initialSearchText: findReplace.state.searchText,
      currentSearch: findReplace.currentSearch,
      readOnly: findReplace.readOnly,
      replaceMode: findReplace.state.dialog.mode === "replace"
    }), $[0] = findReplace.currentSearch, $[1] = findReplace.onClose, $[2] = findReplace.onFind, $[3] = findReplace.onFindNext, $[4] = findReplace.onFindPrevious, $[5] = findReplace.onQueryChange, $[6] = findReplace.onReplace, $[7] = findReplace.onReplaceAll, $[8] = findReplace.readOnly, $[9] = findReplace.state.dialog.mode, $[10] = findReplace.state.dialog.status, $[11] = findReplace.state.searchText, $[12] = t1;
  else
    t1 = $[12];
  let t2;
  if ($[13] !== tableProperties.currentProps || $[14] !== tableProperties.isOpen || $[15] !== tableProperties.onApply || $[16] !== tableProperties.onClose)
    t2 = tableProperties.isOpen && /* @__PURE__ */ jsx11(TablePropertiesDialog, {
      isOpen: tableProperties.isOpen,
      onClose: tableProperties.onClose,
      onApply: tableProperties.onApply,
      ...tableProperties.currentProps ? {
        currentProps: tableProperties.currentProps
      } : {}
    }), $[13] = tableProperties.currentProps, $[14] = tableProperties.isOpen, $[15] = tableProperties.onApply, $[16] = tableProperties.onClose, $[17] = t2;
  else
    t2 = $[17];
  let t3;
  if ($[18] !== imagePosition.isOpen || $[19] !== imagePosition.onApply || $[20] !== imagePosition.onClose)
    t3 = imagePosition.isOpen && /* @__PURE__ */ jsx11(ImagePositionDialog, {
      isOpen: imagePosition.isOpen,
      onClose: imagePosition.onClose,
      onApply: imagePosition.onApply
    }), $[18] = imagePosition.isOpen, $[19] = imagePosition.onApply, $[20] = imagePosition.onClose, $[21] = t3;
  else
    t3 = $[21];
  let t4;
  if ($[22] !== imageProperties.currentData || $[23] !== imageProperties.isOpen || $[24] !== imageProperties.onApply || $[25] !== imageProperties.onClose)
    t4 = imageProperties.isOpen && /* @__PURE__ */ jsx11(ImagePropertiesDialog, {
      isOpen: imageProperties.isOpen,
      onClose: imageProperties.onClose,
      onApply: imageProperties.onApply,
      ...imageProperties.currentData ? {
        currentData: imageProperties.currentData
      } : {}
    }), $[22] = imageProperties.currentData, $[23] = imageProperties.isOpen, $[24] = imageProperties.onApply, $[25] = imageProperties.onClose, $[26] = t4;
  else
    t4 = $[26];
  let t5;
  if ($[27] !== pageSetup.currentProps || $[28] !== pageSetup.isOpen || $[29] !== pageSetup.onApply || $[30] !== pageSetup.onClose)
    t5 = pageSetup.isOpen && /* @__PURE__ */ jsx11(PageSetupDialog, {
      isOpen: pageSetup.isOpen,
      onClose: pageSetup.onClose,
      onApply: pageSetup.onApply,
      ...pageSetup.currentProps ? {
        currentProps: pageSetup.currentProps
      } : {}
    }), $[27] = pageSetup.currentProps, $[28] = pageSetup.isOpen, $[29] = pageSetup.onApply, $[30] = pageSetup.onClose, $[31] = t5;
  else
    t5 = $[31];
  let t6;
  if ($[32] !== footnoteProperties.endnotePr || $[33] !== footnoteProperties.footnotePr || $[34] !== footnoteProperties.isOpen || $[35] !== footnoteProperties.onApply || $[36] !== footnoteProperties.onClose)
    t6 = footnoteProperties.isOpen && /* @__PURE__ */ jsx11(FootnotePropertiesDialog, {
      isOpen: footnoteProperties.isOpen,
      onClose: footnoteProperties.onClose,
      onApply: footnoteProperties.onApply,
      ...footnoteProperties.footnotePr ? {
        footnotePr: footnoteProperties.footnotePr
      } : {},
      ...footnoteProperties.endnotePr ? {
        endnotePr: footnoteProperties.endnotePr
      } : {}
    }), $[32] = footnoteProperties.endnotePr, $[33] = footnoteProperties.footnotePr, $[34] = footnoteProperties.isOpen, $[35] = footnoteProperties.onApply, $[36] = footnoteProperties.onClose, $[37] = t6;
  else
    t6 = $[37];
  let t7;
  if ($[38] !== insertSymbol.isOpen || $[39] !== insertSymbol.onClose || $[40] !== insertSymbol.onInsert)
    t7 = insertSymbol.isOpen && /* @__PURE__ */ jsx11(InsertSymbolDialog, {
      isOpen: insertSymbol.isOpen,
      onClose: insertSymbol.onClose,
      onInsert: insertSymbol.onInsert
    }), $[38] = insertSymbol.isOpen, $[39] = insertSymbol.onClose, $[40] = insertSymbol.onInsert, $[41] = t7;
  else
    t7 = $[41];
  let t8;
  if ($[42] !== setNumberingValue.isOpen || $[43] !== setNumberingValue.onApply || $[44] !== setNumberingValue.onClose)
    t8 = setNumberingValue.isOpen && /* @__PURE__ */ jsx11(SetNumberingValueDialog, {
      isOpen: setNumberingValue.isOpen,
      onClose: setNumberingValue.onClose,
      onApply: setNumberingValue.onApply
    }), $[42] = setNumberingValue.isOpen, $[43] = setNumberingValue.onApply, $[44] = setNumberingValue.onClose, $[45] = t8;
  else
    t8 = $[45];
  let t9;
  if ($[46] !== t1 || $[47] !== t2 || $[48] !== t3 || $[49] !== t4 || $[50] !== t5 || $[51] !== t6 || $[52] !== t7 || $[53] !== t8)
    t9 = /* @__PURE__ */ jsxs7(Suspense2, {
      fallback: null,
      children: [
        t1,
        t2,
        t3,
        t4,
        t5,
        t6,
        t7,
        t8
      ]
    }), $[46] = t1, $[47] = t2, $[48] = t3, $[49] = t4, $[50] = t5, $[51] = t6, $[52] = t7, $[53] = t8, $[54] = t9;
  else
    t9 = $[54];
  return t9;
}

// src/components/DocxEditorHelpers.tsx
import { useTranslations as useTranslations3 } from "use-intl";
import { jsx as jsx12, jsxs as jsxs8 } from "react/jsx-runtime";
import { c as _c12 } from "react/compiler-runtime";
function EditorLoadingIndicator(t0) {
  let $ = _c12(5);
  let { label } = t0;
  let t1;
  if ($[0] === __MEMO_CACHE_SENTINEL)
    t1 = /* @__PURE__ */ jsx12("div", {
      className: "h-9 w-9 animate-spin rounded-full border-[3px] border-[var(--doc-border)] border-t-[var(--doc-primary)]"
    }), $[0] = t1;
  else
    t1 = $[0];
  let t2;
  if ($[1] !== label)
    t2 = label && /* @__PURE__ */ jsx12("span", {
      className: "text-sm",
      children: label
    }), $[1] = label, $[2] = t2;
  else
    t2 = $[2];
  let t3;
  if ($[3] !== t2)
    t3 = /* @__PURE__ */ jsxs8("div", {
      className: "flex h-full flex-col items-center justify-center gap-5 text-[var(--doc-text-muted)]",
      children: [
        t1,
        t2
      ]
    }), $[3] = t2, $[4] = t3;
  else
    t3 = $[4];
  return t3;
}
function DefaultLoadingIndicator() {
  let $ = _c12(4);
  let t = useTranslations3("folio");
  let t0;
  if ($[0] !== t)
    t0 = t("loadingDocument"), $[0] = t, $[1] = t0;
  else
    t0 = $[1];
  let t1;
  if ($[2] !== t0)
    t1 = /* @__PURE__ */ jsx12(EditorLoadingIndicator, {
      label: t0
    }), $[2] = t0, $[3] = t1;
  else
    t1 = $[3];
  return t1;
}
function DefaultPlaceholder() {
  let $ = _c12(5);
  let t = useTranslations3("folio");
  let t0;
  if ($[0] === __MEMO_CACHE_SENTINEL)
    t0 = /* @__PURE__ */ jsx12(FileIcon, {
      size: 48,
      strokeWidth: 1.5
    }), $[0] = t0;
  else
    t0 = $[0];
  let t1;
  if ($[1] !== t)
    t1 = t("noDocumentLoaded"), $[1] = t, $[2] = t1;
  else
    t1 = $[2];
  let t2;
  if ($[3] !== t1)
    t2 = /* @__PURE__ */ jsxs8("div", {
      className: "flex h-full flex-col items-center justify-center text-[var(--doc-text-subtle)]",
      children: [
        t0,
        /* @__PURE__ */ jsx12("span", {
          className: "mt-4 text-sm",
          children: t1
        })
      ]
    }), $[3] = t1, $[4] = t2;
  else
    t2 = $[4];
  return t2;
}
function ParseError(t0) {
  let $ = _c12(10);
  let { message } = t0;
  let t = useTranslations3("folio");
  let t1;
  if ($[0] === __MEMO_CACHE_SENTINEL)
    t1 = /* @__PURE__ */ jsx12(AlertCircleIcon, {
      size: 48,
      strokeWidth: 1.5,
      className: "text-[var(--doc-error)]"
    }), $[0] = t1;
  else
    t1 = $[0];
  let t2;
  if ($[1] !== t)
    t2 = t("loadDocumentFailedTitle"), $[1] = t, $[2] = t2;
  else
    t2 = $[2];
  let t3;
  if ($[3] !== t2)
    t3 = /* @__PURE__ */ jsx12("h3", {
      className: "mt-4 text-base font-semibold text-[var(--doc-error)]",
      children: t2
    }), $[3] = t2, $[4] = t3;
  else
    t3 = $[4];
  let t4;
  if ($[5] !== message)
    t4 = /* @__PURE__ */ jsx12("p", {
      className: "mt-2 max-w-[400px] text-sm text-[var(--doc-text-muted)]",
      children: message
    }), $[5] = message, $[6] = t4;
  else
    t4 = $[6];
  let t5;
  if ($[7] !== t3 || $[8] !== t4)
    t5 = /* @__PURE__ */ jsxs8("div", {
      className: "flex h-full flex-col items-center justify-center p-5 text-center",
      children: [
        t1,
        t3,
        t4
      ]
    }), $[7] = t3, $[8] = t4, $[9] = t5;
  else
    t5 = $[9];
  return t5;
}

// src/components/ErrorBoundary.tsx
import {
  Component,
  createContext,
  useCallback as useCallback11,
  useContext,
  useMemo as useMemo6,
  useState as useState7,
  useSyncExternalStore as useSyncExternalStore3
} from "react";
import { panic as panic2 } from "better-result";
import { useTranslations as useTranslations4 } from "use-intl";
import { ErrorManager } from "@stll/folio-core/managers/ErrorManager";
import { jsx as jsx13, jsxs as jsxs9, Fragment as Fragment2 } from "react/jsx-runtime";
import { c as _c13 } from "react/compiler-runtime";
function _temp5(n) {
  return !n.dismissed;
}
const ErrorContext = createContext(null);
function ErrorProvider(t0) {
  let $ = _c13(14);
  let { children } = t0;
  let t1;
  if ($[0] === __MEMO_CACHE_SENTINEL)
    t1 = new ErrorManager, $[0] = t1;
  else
    t1 = $[0];
  let manager = t1;
  let snapshot = useSyncExternalStore3(manager.subscribe, manager.getSnapshot);
  let t2;
  if ($[1] === __MEMO_CACHE_SENTINEL)
    t2 = (message, details) => {
      manager.showError(message, details);
    }, $[1] = t2;
  else
    t2 = $[1];
  let showError = t2;
  let t3;
  if ($[2] === __MEMO_CACHE_SENTINEL)
    t3 = (message_0, details_0) => {
      manager.showWarning(message_0, details_0);
    }, $[2] = t3;
  else
    t3 = $[2];
  let showWarning = t3;
  let t4;
  if ($[3] === __MEMO_CACHE_SENTINEL)
    t4 = (message_1, details_1) => {
      manager.showInfo(message_1, details_1);
    }, $[3] = t4;
  else
    t4 = $[3];
  let showInfo = t4;
  let t5;
  if ($[4] === __MEMO_CACHE_SENTINEL)
    t5 = (id) => {
      manager.dismiss(id);
    }, $[4] = t5;
  else
    t5 = $[4];
  let dismissNotification = t5;
  let t6;
  if ($[5] === __MEMO_CACHE_SENTINEL)
    t6 = () => {
      manager.clearAll();
    }, $[5] = t6;
  else
    t6 = $[5];
  let clearNotifications = t6;
  let t7;
  if ($[6] !== snapshot.notifications)
    t7 = {
      notifications: snapshot.notifications,
      showError,
      showWarning,
      showInfo,
      dismissNotification,
      clearNotifications
    }, $[6] = snapshot.notifications, $[7] = t7;
  else
    t7 = $[7];
  let value = t7;
  let t8;
  if ($[8] !== snapshot.notifications)
    t8 = /* @__PURE__ */ jsx13(NotificationContainer, {
      notifications: snapshot.notifications,
      onDismiss: dismissNotification
    }), $[8] = snapshot.notifications, $[9] = t8;
  else
    t8 = $[9];
  let t9;
  if ($[10] !== children || $[11] !== t8 || $[12] !== value)
    t9 = /* @__PURE__ */ jsxs9(ErrorContext.Provider, {
      value,
      children: [
        children,
        t8
      ]
    }), $[10] = children, $[11] = t8, $[12] = value, $[13] = t9;
  else
    t9 = $[13];
  return t9;
}
function NotificationContainer(t0) {
  let $ = _c13(10);
  let { notifications, onDismiss } = t0;
  let t1, t2, t3;
  if ($[0] !== notifications || $[1] !== onDismiss) {
    t3 = __EARLY_RETURN_SENTINEL;
    bb0: {
      let visibleNotifications = notifications.filter(_temp5);
      if (visibleNotifications.length === 0) {
        t3 = null;
        break bb0;
      }
      t1 = "fixed end-4 top-4 z-[10001] flex max-w-[400px] flex-col gap-2";
      let t4;
      if ($[5] !== onDismiss)
        t4 = (notification) => /* @__PURE__ */ jsx13(NotificationToast, {
          notification,
          onDismiss
        }, notification.id), $[5] = onDismiss, $[6] = t4;
      else
        t4 = $[6];
      t2 = visibleNotifications.map(t4);
    }
    $[0] = notifications, $[1] = onDismiss, $[2] = t1, $[3] = t2, $[4] = t3;
  } else
    t1 = $[2], t2 = $[3], t3 = $[4];
  if (t3 !== __EARLY_RETURN_SENTINEL)
    return t3;
  let t4;
  if ($[7] !== t1 || $[8] !== t2)
    t4 = /* @__PURE__ */ jsx13("div", {
      className: t1,
      children: t2
    }), $[7] = t1, $[8] = t2, $[9] = t4;
  else
    t4 = $[9];
  return t4;
}
const SEVERITY_STYLES = {
  error: "border-destructive/30 bg-destructive/10 text-destructive [&_svg]:text-destructive",
  warning: "border-border bg-muted text-foreground [&_svg]:text-muted-foreground",
  info: "border-border bg-card text-card-foreground [&_svg]:text-muted-foreground"
};
const SEVERITY_ICONS = {
  error: AlertCircleIcon,
  warning: AlertTriangleIcon,
  info: InfoIcon
};
function NotificationToast(t0) {
  let $ = _c13(29);
  let { notification, onDismiss } = t0;
  let t = useTranslations4("folio");
  let [isExpanded, setIsExpanded] = useState7(false);
  let SeverityIcon = SEVERITY_ICONS[notification.severity];
  let t1;
  if ($[0] !== notification.id || $[1] !== onDismiss)
    t1 = () => onDismiss(notification.id), $[0] = notification.id, $[1] = onDismiss, $[2] = t1;
  else
    t1 = $[2];
  let handleDismiss = t1;
  const t2 = SEVERITY_STYLES[notification.severity];
  let t3;
  if ($[3] !== t2)
    t3 = cn("animate-in slide-in-from-right rounded-lg border p-3 shadow-md", t2), $[3] = t2, $[4] = t3;
  else
    t3 = $[4];
  let t4;
  if ($[5] !== SeverityIcon)
    t4 = /* @__PURE__ */ jsx13(SeverityIcon, {
      className: "mt-0.5 size-5 shrink-0"
    }), $[5] = SeverityIcon, $[6] = t4;
  else
    t4 = $[6];
  let t5;
  if ($[7] !== notification.message)
    t5 = /* @__PURE__ */ jsx13("p", {
      className: "text-sm font-medium break-words",
      children: notification.message
    }), $[7] = notification.message, $[8] = t5;
  else
    t5 = $[8];
  let t6;
  if ($[9] !== isExpanded || $[10] !== notification.details || $[11] !== t)
    t6 = notification.details && /* @__PURE__ */ jsxs9(Fragment2, {
      children: [
        /* @__PURE__ */ jsx13("button", {
          type: "button",
          onClick: () => setIsExpanded(!isExpanded),
          className: "mt-1 cursor-pointer rounded px-2 py-0.5 text-xs opacity-80 hover:opacity-100",
          children: isExpanded ? t("hideDetails") : t("showDetails")
        }),
        isExpanded && /* @__PURE__ */ jsx13("pre", {
          className: "bg-muted mt-2 max-h-[200px] overflow-auto rounded p-2 font-mono text-xs break-words whitespace-pre-wrap",
          children: notification.details
        })
      ]
    }), $[9] = isExpanded, $[10] = notification.details, $[11] = t, $[12] = t6;
  else
    t6 = $[12];
  let t7;
  if ($[13] !== t5 || $[14] !== t6)
    t7 = /* @__PURE__ */ jsxs9("div", {
      className: "min-w-0 flex-1",
      children: [
        t5,
        t6
      ]
    }), $[13] = t5, $[14] = t6, $[15] = t7;
  else
    t7 = $[15];
  let t8;
  if ($[16] !== t)
    t8 = t("dismiss"), $[16] = t, $[17] = t8;
  else
    t8 = $[17];
  let t9;
  if ($[18] === __MEMO_CACHE_SENTINEL)
    t9 = /* @__PURE__ */ jsx13(XIcon, {
      className: "size-4"
    }), $[18] = t9;
  else
    t9 = $[18];
  let t10;
  if ($[19] !== handleDismiss || $[20] !== t8)
    t10 = /* @__PURE__ */ jsx13("button", {
      type: "button",
      onClick: handleDismiss,
      className: "shrink-0 cursor-pointer rounded p-1 opacity-60 hover:opacity-100",
      title: t8,
      children: t9
    }), $[19] = handleDismiss, $[20] = t8, $[21] = t10;
  else
    t10 = $[21];
  let t11;
  if ($[22] !== t10 || $[23] !== t4 || $[24] !== t7)
    t11 = /* @__PURE__ */ jsxs9("div", {
      className: "flex items-start gap-2",
      children: [
        t4,
        t7,
        t10
      ]
    }), $[22] = t10, $[23] = t4, $[24] = t7, $[25] = t11;
  else
    t11 = $[25];
  let t12;
  if ($[26] !== t11 || $[27] !== t3)
    t12 = /* @__PURE__ */ jsx13("div", {
      className: t3,
      children: t11
    }), $[26] = t11, $[27] = t3, $[28] = t12;
  else
    t12 = $[28];
  return t12;
}

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null
    };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    this.setState({ errorInfo });
    if (this.props.onError) {
      this.props.onError(error, errorInfo);
    }
  }
  resetError = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null
    });
  };
  render() {
    if (this.state.hasError) {
      const { fallback, showDetails = false } = this.props;
      const { error, errorInfo } = this.state;
      if (fallback) {
        if (typeof fallback === "function") {
          return fallback(error, this.resetError);
        }
        return fallback;
      }
      return /* @__PURE__ */ jsx13(DefaultErrorFallback, {
        error,
        errorInfo,
        showDetails,
        onReset: this.resetError
      });
    }
    return this.props.children;
  }
}
function DefaultErrorFallback(t0) {
  let $ = _c13(23);
  let { error, errorInfo, showDetails, onReset } = t0;
  let t = useTranslations4("folio");
  let t1;
  if ($[0] === __MEMO_CACHE_SENTINEL)
    t1 = /* @__PURE__ */ jsx13(AlertCircleIcon, {
      className: "text-destructive mb-4 size-12"
    }), $[0] = t1;
  else
    t1 = $[0];
  let t2;
  if ($[1] !== t)
    t2 = t("somethingWentWrong"), $[1] = t, $[2] = t2;
  else
    t2 = $[2];
  let t3;
  if ($[3] !== t2)
    t3 = /* @__PURE__ */ jsx13("h2", {
      className: "text-foreground mb-2 text-lg font-semibold",
      children: t2
    }), $[3] = t2, $[4] = t3;
  else
    t3 = $[4];
  let t4;
  if ($[5] !== t)
    t4 = t("renderErrorDescription"), $[5] = t, $[6] = t4;
  else
    t4 = $[6];
  let t5;
  if ($[7] !== t4)
    t5 = /* @__PURE__ */ jsx13("p", {
      className: "text-muted-foreground mb-4 max-w-[400px] text-sm",
      children: t4
    }), $[7] = t4, $[8] = t5;
  else
    t5 = $[8];
  let t6;
  if ($[9] !== error || $[10] !== errorInfo || $[11] !== showDetails)
    t6 = showDetails && /* @__PURE__ */ jsxs9("pre", {
      className: "bg-destructive/10 mb-4 max-h-[200px] w-full max-w-[600px] overflow-auto rounded p-3 text-start font-mono text-xs break-words whitespace-pre-wrap",
      children: [
        /* @__PURE__ */ jsx13("strong", {
          children: "Error:"
        }),
        " ",
        error.message,
        errorInfo && /* @__PURE__ */ jsxs9(Fragment2, {
          children: [
            `

`,
            /* @__PURE__ */ jsx13("strong", {
              children: "Component Stack:"
            }),
            errorInfo.componentStack
          ]
        })
      ]
    }), $[9] = error, $[10] = errorInfo, $[11] = showDetails, $[12] = t6;
  else
    t6 = $[12];
  let t7;
  if ($[13] !== t)
    t7 = t("tryAgain"), $[13] = t, $[14] = t7;
  else
    t7 = $[14];
  let t8;
  if ($[15] !== onReset || $[16] !== t7)
    t8 = /* @__PURE__ */ jsx13(FolioButton, {
      variant: "default",
      onClick: onReset,
      children: t7
    }), $[15] = onReset, $[16] = t7, $[17] = t8;
  else
    t8 = $[17];
  let t9;
  if ($[18] !== t3 || $[19] !== t5 || $[20] !== t6 || $[21] !== t8)
    t9 = /* @__PURE__ */ jsxs9("div", {
      className: "bg-background m-5 flex min-h-[200px] flex-col items-center justify-center rounded-lg border p-10 text-center",
      children: [
        t1,
        t3,
        t5,
        t6,
        t8
      ]
    }), $[18] = t3, $[19] = t5, $[20] = t6, $[21] = t8, $[22] = t9;
  else
    t9 = $[22];
  return t9;
}

// src/components/hooks/useActiveHeading.ts
import { useCallback as useCallback12, useEffect as useEffect8, useRef as useRef11, useState as useState8 } from "react";
import { findBodyPmAnchors as findBodyPmAnchors2 } from "@stll/folio-core/layout-bridge/dom/findBodyPmSpans";
import { readPaintedStart as readPaintedStart3 } from "@stll/folio-core/utils/paintedPositions";
const MANUAL_ACTIVE_LOCK_MS = 900;
const useActiveHeading = (container, headings) => {
  const [activeId, setActiveId] = useState8(null);
  const manualLockUntil = useRef11(0);
  useEffect8(() => {
    if (!container || headings.length === 0) {
      return;
    }
    const compute = () => {
      if (Date.now() < manualLockUntil.current) {
        return;
      }
      const anchors = findBodyPmAnchors2(container);
      if (anchors.length === 0) {
        return;
      }
      const containerTop = container.getBoundingClientRect().top;
      const threshold = container.scrollTop + container.clientHeight / 2;
      const offsets = [];
      for (const el of anchors) {
        const pm = readPaintedStart3(el) ?? Number.NaN;
        if (!Number.isFinite(pm)) {
          continue;
        }
        offsets.push({
          pm,
          top: el.getBoundingClientRect().top - containerTop + container.scrollTop
        });
      }
      offsets.sort((a, b) => a.pm - b.pm);
      let next = null;
      for (const heading of headings) {
        const candidate = offsets.find((offset) => offset.pm >= heading.pmPos);
        if (candidate && candidate.top <= threshold) {
          next = heading.id;
        }
      }
      setActiveId(next);
    };
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(compute);
    };
    container.addEventListener("scroll", onScroll, { passive: true });
    raf = requestAnimationFrame(compute);
    return () => {
      cancelAnimationFrame(raf);
      container.removeEventListener("scroll", onScroll);
    };
  }, [container, headings]);
  const markJumped = useCallback12((id) => {
    setActiveId(id);
    manualLockUntil.current = Date.now() + MANUAL_ACTIVE_LOCK_MS;
  }, []);
  return { activeId, markJumped };
};

// src/components/hooks/useContextMenu.ts
import { useCallback as useCallback13, useMemo as useMemo7, useSyncExternalStore as useSyncExternalStore4 } from "react";
import { ContextMenuManager } from "@stll/folio-core/managers/ContextMenuManager";

// src/components/selectionDetection.ts
import { NodeSelection as NodeSelection2 } from "prosemirror-state";
import {
  findChangeAtPosition,
  findParagraphBoundaryChangeAtPosition
} from "@stll/folio-core/prosemirror/projectionReview";
const REVIEW_UNLOCKED = {
  accept: false,
  reject: false
};
function detectImageContext(state) {
  const sel = state.selection;
  if (!(sel instanceof NodeSelection2) || sel.node.type.name !== "image") {
    return null;
  }
  const selectedNode = sel.node;
  const attrs = selectedNode.attrs;
  const readRequiredStringAttr = (key, fallback) => {
    const value = attrs[key];
    return typeof value === "string" ? value : fallback;
  };
  const readNullableStringAttr = (key) => {
    const value = attrs[key];
    return typeof value === "string" ? value : null;
  };
  const borderWidth = attrs["borderWidth"];
  return {
    pos: sel.from,
    wrapType: readRequiredStringAttr("wrapType", "inline"),
    displayMode: readRequiredStringAttr("displayMode", "inline"),
    cssFloat: readNullableStringAttr("cssFloat"),
    transform: readNullableStringAttr("transform"),
    alt: readNullableStringAttr("alt"),
    borderWidth: typeof borderWidth === "number" ? borderWidth : null,
    borderColor: readNullableStringAttr("borderColor"),
    borderStyle: readNullableStringAttr("borderStyle")
  };
}
function detectActiveTrackedChange(state, readLocks) {
  return detectTrackedChangeAt(state, state.selection.from, readLocks);
}
function detectTrackedChangeAt(state, from, readLocks) {
  if (from < 0 || from > state.doc.content.size)
    return null;
  const $pos = state.doc.resolve(from);
  for (const child of [$pos.nodeBefore, $pos.nodeAfter]) {
    if (!child?.isText)
      continue;
    for (const mark of child.marks) {
      if (mark.type.name !== "insertion" && mark.type.name !== "deletion") {
        continue;
      }
      const range = findChangeAtPosition(state, from, from);
      return {
        type: mark.type.name === "insertion" ? "insertion" : "deletion",
        author: mark.attrs["author"] || "Unknown",
        date: mark.attrs["date"] || null,
        from: range.from,
        to: range.to,
        heldByLock: readLocks?.(range) ?? REVIEW_UNLOCKED
      };
    }
  }
  const paragraphChange = findParagraphBoundaryChangeAtPosition(state, from);
  if (!paragraphChange) {
    return null;
  }
  return {
    type: paragraphChange.type,
    author: paragraphChange.author || "Unknown",
    date: paragraphChange.date || null,
    from: paragraphChange.from,
    to: paragraphChange.to,
    heldByLock: readLocks?.({ from: paragraphChange.from, to: paragraphChange.to }) ?? REVIEW_UNLOCKED
  };
}

// src/components/hooks/useContextMenu.ts
const contextMenuTrackedChangeAt = (pointer) => {
  const change = pointer === null ? null : detectTrackedChangeAt(pointer.state, pointer.position, pointer.readLocks);
  return change && {
    from: change.from,
    to: change.to,
    heldByLock: change.heldByLock
  };
};
function useContextMenu({
  pagedEditorRef
}) {
  const manager = useMemo7(() => new ContextMenuManager, []);
  const contextMenu = useSyncExternalStore4(manager.subscribe, manager.getSnapshot);
  const openMenu = useCallback13((anchor, options) => {
    const state = pagedEditorRef.current?.getView()?.state ?? null;
    manager.openMenu(anchor, {
      state,
      hasSelectionOverride: options.hasSelectionOverride,
      trackedChange: contextMenuTrackedChangeAt(options.pointer)
    });
  }, [pagedEditorRef, manager]);
  const closeMenu = useCallback13(() => {
    manager.closeMenu();
  }, [manager]);
  return { contextMenu, openMenu, closeMenu };
}

// src/components/hooks/useDocumentLoader.ts
import {
  useEffect as useEffect9,
  useEffectEvent,
  useLayoutEffect as useLayoutEffect5,
  useRef as useRef12,
  useState as useState9
} from "react";
import { DocumentLoaderManager } from "@stll/folio-core/managers/DocumentLoaderManager";
import { getDocumentLoadSource } from "@stll/folio-core/utils/documentLoaderBehavior";
const useDocumentLoader = ({
  documentBuffer,
  initialDocument,
  password,
  history,
  onError,
  onCompatibilityChange,
  onReset,
  setDocumentLoadState
}) => {
  const originalBufferRef = useRef12(null);
  const originalBufferIdentityRef = useRef12(null);
  const [loadedDocumentIdentity, setLoadedDocumentIdentity] = useState9("0");
  const [{ manager, api }] = useState9(() => {
    const instance = new DocumentLoaderManager({
      history,
      onError,
      onCompatibilityChange,
      onReset,
      setDocumentLoadState,
      setLoadedDocumentIdentity
    });
    return {
      manager: instance,
      api: {
        loadBuffer: instance.loadBuffer.bind(instance),
        loadParsedDocument: instance.loadParsedDocument.bind(instance),
        heldUnreferencedNotes: instance.heldUnreferencedNotes.bind(instance),
        resetForNewDocument: instance.resetForNewDocument.bind(instance)
      }
    };
  });
  useLayoutEffect5(() => {
    manager.setCallbacks({
      history,
      onError,
      onCompatibilityChange,
      onReset,
      setDocumentLoadState,
      setLoadedDocumentIdentity
    });
  }, [
    manager,
    history,
    onError,
    onCompatibilityChange,
    onReset,
    setDocumentLoadState
  ]);
  const loadCommittedSource = useEffectEvent(({ source, loadPassword }) => {
    manager.setCallbacks({
      history,
      onError,
      onCompatibilityChange,
      onReset,
      setDocumentLoadState,
      setLoadedDocumentIdentity
    });
    if (source.type === "none") {
      return;
    }
    if (source.type === "parsed-document") {
      api.loadParsedDocument(source.document);
      return;
    }
    api.loadBuffer(source.buffer, { password: loadPassword });
  });
  useEffect9(() => {
    loadCommittedSource({
      source: getDocumentLoadSource({ documentBuffer, initialDocument }),
      loadPassword: password
    });
  }, [documentBuffer, initialDocument, password]);
  useEffect9(() => {
    if (originalBufferIdentityRef.current === loadedDocumentIdentity)
      return;
    originalBufferIdentityRef.current = loadedDocumentIdentity;
    if (history.state?.originalBuffer) {
      originalBufferRef.current = history.state.originalBuffer;
      return;
    }
    originalBufferRef.current = documentBuffer instanceof ArrayBuffer ? documentBuffer : null;
  }, [history.state, documentBuffer, loadedDocumentIdentity]);
  return {
    loadBuffer: api.loadBuffer,
    loadParsedDocument: api.loadParsedDocument,
    heldUnreferencedNotes: api.heldUnreferencedNotes,
    resetForNewDocument: api.resetForNewDocument,
    originalBufferRef,
    loadedDocumentIdentity
  };
};

// src/components/hooks/useEditorMode.ts
import { useCallback as useCallback14, useState as useState10, useSyncExternalStore as useSyncExternalStore5 } from "react";
import {
  EditorModeManager,
  getEditorReadOnlyReason,
  isTrackChangesMode,
  toggledTrackChangesMode
} from "@stll/folio-core/managers/EditorModeManager";
import { reviewDisplayModeToDisplayMode } from "@stll/folio-core/managers/reviewDisplayMode";
import { DISPLAY_MODES } from "@stll/folio-core/managers/EditorModeManager";
function useEditorMode({
  modeProp,
  onModeChange,
  readOnlyProp,
  reviewDisplayMode
}) {
  const [manager] = useState10(() => new EditorModeManager(modeProp ?? "editing"));
  const { editingMode: editingModeInternal, displayMode } = useSyncExternalStore5(manager.subscribe, manager.getSnapshot);
  const editingMode = modeProp ?? editingModeInternal;
  const setEditingMode = useCallback14((mode) => {
    if (!modeProp) {
      manager.setEditingMode(mode);
    }
    onModeChange?.(mode);
  }, [modeProp, onModeChange, manager]);
  const effectiveDisplayMode = reviewDisplayMode === undefined ? displayMode : reviewDisplayModeToDisplayMode(reviewDisplayMode);
  const readOnlyReason = getEditorReadOnlyReason({
    editingMode,
    readOnlyProp,
    displayMode: effectiveDisplayMode
  });
  const readOnly = readOnlyReason !== null;
  const trackChangesOn = isTrackChangesMode(editingMode);
  const toggleTrackChanges = useCallback14(() => {
    setEditingMode(toggledTrackChangesMode(editingMode));
  }, [setEditingMode, editingMode]);
  const setDisplayMode = useCallback14((mode) => {
    manager.setDisplayMode(mode);
  }, [manager]);
  return {
    editingMode,
    setEditingMode,
    readOnly,
    readOnlyReason,
    trackChangesOn,
    toggleTrackChanges,
    displayMode: effectiveDisplayMode,
    setDisplayMode
  };
}

// src/components/hooks/useFindReplace.ts
import { useCallback as useCallback15, useEffect as useEffect10, useMemo as useMemo8, useRef as useRef13, useState as useState11 } from "react";
import { panic as panic3 } from "better-result";
import { getReviewViewReadOnlyReason } from "@stll/folio-core/managers/EditorModeManager";
import { FindReplaceManager } from "@stll/folio-core/managers/FindReplaceManager";
import { findInDisplayedDocument } from "@stll/folio-core/prosemirror/findReplaceSelection";
import {
  replaceFindMatch,
  replaceFindMatches
} from "@stll/folio-core/prosemirror/replaceFindMatches";
import {
  readModel as readModel2
} from "@stll/folio-core/types/documentModel";
import {
  createFindMatchView,
  getRenderedSearchStories
} from "@stll/folio-core/utils/findMatchView";
import { replaceEligibility } from "@stll/folio-core/utils/findReplace";
import {
  createFindQueryKey,
  createFindSearchKey,
  sameFindSearchKey
} from "@stll/folio-core/utils/findSearchKey";
function useFindReplace2({
  documentState,
  getDocumentState,
  getEditorState,
  containerRef,
  getEditorView,
  findReplace,
  selectMatch,
  getBodyDoc,
  getLayout,
  displayMode,
  onFindResultChange,
  readOnlyReason,
  onReadonlyEditAttempt
}) {
  const replacementRefusal = getReviewViewReadOnlyReason(displayMode ?? "all-markup") ?? readOnlyReason ?? null;
  const manager = useMemo8(() => new FindReplaceManager, []);
  const [publishedResult, setPublishedResult] = useState11({
    status: "cleared"
  });
  const { setMatches, goToMatch } = findReplace;
  const matchView = useRef13(null);
  const query = useRef13(null);
  const searchSource = useRef13(null);
  const resultCallback = useRef13(onFindResultChange);
  useEffect10(() => {
    resultCallback.current = onFindResultChange;
  }, [onFindResultChange]);
  const publish = useCallback15((result) => {
    if (result) {
      const source = searchSource.current;
      if (!source)
        panic3("Find result published without a search key");
      setPublishedResult({
        status: "ready",
        queryKey: source.intentKey,
        result
      });
    } else
      setPublishedResult({ status: "cleared" });
    resultCallback.current?.(result);
  }, []);
  useEffect10(() => () => matchView.current?.destroy(), []);
  const clearFindResult = useCallback15(() => {
    manager.clear();
    searchSource.current = null;
    matchView.current?.destroy();
    matchView.current = null;
    publish(null);
    setMatches([], 0);
  }, [manager, setMatches, publish]);
  const resetFindResult = useCallback15(() => {
    query.current = null;
    clearFindResult();
  }, [clearFindResult]);
  const readDocumentState = useCallback15(() => getDocumentState?.() ?? documentState ?? null, [getDocumentState, documentState]);
  const findDisplayedMatches = useCallback15((currentDocument, searchText, options, context) => findInDisplayedDocument({
    document: readModel2(currentDocument),
    ...getEditorState && { state: getEditorState() },
    searchText,
    options,
    context
  }), [getEditorState]);
  const revealMatch = useCallback15((match) => {
    const index = manager.getResult()?.currentIndex ?? 0;
    matchView.current?.navigate(index, () => selectMatch?.(match));
  }, [selectMatch, manager]);
  const handleQueryChange = useCallback15((text, options) => {
    query.current = { text, options };
  }, []);
  const handleFind = useCallback15((searchText, options) => {
    const currentDocument = readDocumentState();
    if (!currentDocument || !searchText.trim()) {
      resetFindResult();
      return null;
    }
    const bodyDoc = getBodyDoc?.();
    const effectiveOptions = {
      ...options,
      includeComments: true,
      ...displayMode && { displayMode }
    };
    const context = getLayout ? { renderedStories: getRenderedSearchStories(getLayout()) } : undefined;
    const matches = findDisplayedMatches(currentDocument, searchText, effectiveOptions, context);
    if (matches === null) {
      query.current = { text: searchText, options };
      clearFindResult();
      return null;
    }
    const nextSource = createFindSearchKey({
      query: searchText,
      options: effectiveOptions,
      document: readModel2(currentDocument),
      ...bodyDoc && { bodyVersion: bodyDoc },
      ...context && { context }
    });
    const refresh = searchSource.current?.query === nextSource.query;
    const currentIndex = refresh ? manager.getResult()?.currentIndex ?? 0 : 0;
    query.current = { text: searchText, options };
    searchSource.current = {
      ...nextSource,
      intentKey: createFindQueryKey(searchText, options)
    };
    const result = manager.setMatches(matches, currentIndex);
    matchView.current?.destroy();
    const container = containerRef.current;
    matchView.current = container ? createFindMatchView({
      container,
      document: readModel2(currentDocument),
      bodyDoc,
      matches,
      layout: getLayout?.()
    }) : null;
    publish(result);
    setMatches(matches, result.currentIndex);
    matchView.current?.paint(result.currentIndex);
    if (matches.length > 0 && !refresh) {
      revealMatch(matches[0]);
    }
    return result;
  }, [
    readDocumentState,
    findDisplayedMatches,
    manager,
    setMatches,
    revealMatch,
    resetFindResult,
    clearFindResult,
    displayMode,
    containerRef,
    getBodyDoc,
    getLayout,
    publish
  ]);
  useEffect10(() => {
    if (!query.current)
      return;
    const timer = setTimeout(() => {
      const active = query.current;
      if (active)
        handleFind(active.text, active.options);
    }, 200);
    return () => clearTimeout(timer);
  }, [handleFind]);
  const previousDisplayMode = useRef13(displayMode);
  useEffect10(() => {
    if (previousDisplayMode.current === displayMode)
      return;
    previousDisplayMode.current = displayMode;
    const active = query.current;
    if (active)
      handleFind(active.text, active.options);
  }, [displayMode, handleFind]);
  const handleFindNext = useCallback15(() => {
    const stepped = manager.navigate("next");
    if (!stepped) {
      return null;
    }
    publish(manager.getResult());
    goToMatch(stepped.index);
    revealMatch(stepped.match);
    return stepped.match;
  }, [manager, goToMatch, revealMatch, publish]);
  const handleFindPrevious = useCallback15(() => {
    const stepped = manager.navigate("previous");
    if (!stepped) {
      return null;
    }
    publish(manager.getResult());
    goToMatch(stepped.index);
    revealMatch(stepped.match);
    return stepped.match;
  }, [manager, goToMatch, revealMatch, publish]);
  const refreshChangedSource = useCallback15((currentDocument) => {
    const active = query.current;
    if (!active)
      return false;
    const bodyDoc = getBodyDoc?.();
    const context = getLayout ? { renderedStories: getRenderedSearchStories(getLayout()) } : undefined;
    const currentSource = createFindSearchKey({
      query: active.text,
      options: {
        ...active.options,
        includeComments: true,
        ...displayMode && { displayMode }
      },
      document: readModel2(currentDocument),
      ...bodyDoc && { bodyVersion: bodyDoc },
      ...context && { context }
    });
    if (sameFindSearchKey(searchSource.current, currentSource))
      return false;
    handleFind(active.text, active.options);
    return true;
  }, [getBodyDoc, getLayout, handleFind, displayMode]);
  const refreshAfterReplacement = useCallback15((view, before) => {
    if (view.state.doc === before)
      return;
    const active = query.current;
    if (active)
      handleFind(active.text, active.options);
  }, [handleFind]);
  const handleReplace = useCallback15((replaceText) => {
    const currentDocument = readDocumentState();
    if (!currentDocument) {
      return false;
    }
    if (refreshChangedSource(currentDocument))
      return false;
    const result = manager.getResult();
    const match = result?.matches.at(result.currentIndex);
    if (!match || replaceEligibility(match).status === "blocked")
      return false;
    if (match.text === replaceText)
      return true;
    const view = getEditorView?.();
    if (!view)
      return false;
    const before = view.state.doc;
    const replaced = replaceFindMatch(view, match, replaceText);
    refreshAfterReplacement(view, before);
    return replaced;
  }, [
    readDocumentState,
    manager,
    getEditorView,
    refreshAfterReplacement,
    refreshChangedSource
  ]);
  const handleReplaceAll = useCallback15((searchText, replaceText, options) => {
    const currentDocument = readDocumentState();
    if (!currentDocument || !searchText.trim()) {
      return { replacedCount: 0, skippedCount: 0 };
    }
    const previousCount = manager.getResult()?.matches.length ?? 0;
    handleQueryChange(searchText, options);
    if (refreshChangedSource(currentDocument))
      return { replacedCount: 0, skippedCount: previousCount };
    const matches = findDisplayedMatches(currentDocument, searchText, {
      ...options,
      includeComments: true,
      ...displayMode && { displayMode }
    }, getLayout ? { renderedStories: getRenderedSearchStories(getLayout()) } : undefined);
    if (matches === null)
      return { replacedCount: 0, skippedCount: previousCount };
    const view = getEditorView?.();
    if (!view)
      return { replacedCount: 0, skippedCount: matches.length };
    const before = view.state.doc;
    const summary = replaceFindMatches(view, matches, replaceText);
    refreshAfterReplacement(view, before);
    return summary;
  }, [
    readDocumentState,
    manager,
    getEditorView,
    refreshAfterReplacement,
    displayMode,
    getLayout,
    findDisplayedMatches,
    refreshChangedSource,
    handleQueryChange
  ]);
  const refuseReplace = useCallback15(() => {
    if (replacementRefusal)
      onReadonlyEditAttempt?.(replacementRefusal);
    return false;
  }, [replacementRefusal, onReadonlyEditAttempt]);
  const refuseReplaceAll = useCallback15(() => {
    refuseReplace();
    return {
      replacedCount: 0,
      skippedCount: manager.getResult()?.totalCount ?? 0
    };
  }, [refuseReplace, manager]);
  return {
    currentResult: publishedResult.status === "ready" ? publishedResult.result : null,
    currentSearch: publishedResult.status === "ready" ? { queryKey: publishedResult.queryKey, result: publishedResult.result } : null,
    resetFindResult,
    handleFind,
    handleQueryChange,
    handleFindNext,
    handleFindPrevious,
    handleReplace: replacementRefusal ? refuseReplace : handleReplace,
    handleReplaceAll: replacementRefusal ? refuseReplaceAll : handleReplaceAll,
    getFindResult: () => manager.getResult(),
    refreshFind: () => {
      const active = query.current;
      if (active)
        handleFind(active.text, active.options);
    }
  };
}

// src/components/hooks/useHeaderFooterEditor.ts
import { useCallback as useCallback16, useMemo as useMemo9, useState as useState12 } from "react";
import {
  createCanonicalHeaderFooterOperation,
  removeCanonicalHeaderFooterOperations
} from "@stll/folio-core/canonical/canonicalOperations";
import {
  readModel as readModel3
} from "@stll/folio-core/types/documentModel";
import {
  pickActiveHeaderFooterRId,
  resolveEffectiveSectionProperties as resolveEffectiveSectionProperties2,
  resolveHeaderFooterContent
} from "@stll/folio-core/utils/headerFooter";
const useHeaderFooterEditor = ({
  history,
  getCanonicalApi
}) => {
  const [hfEditPosition, setHfEditPosition] = useState12(null);
  const [hfEditIsFirstPage, setHfEditIsFirstPage] = useState12(false);
  const rawResolution = useMemo9(() => resolveHeaderFooterContent(history.state ? readModel3(history.state).package : undefined), [history.state]);
  const [lastResolution, setLastResolution] = useState12(rawResolution);
  if (history.state?.package && Object.entries(rawResolution).some(([key, value]) => Reflect.get(lastResolution, key) !== value)) {
    setLastResolution(rawResolution);
  }
  const resolution = history.state?.package ? rawResolution : lastResolution;
  const {
    headerContent,
    footerContent,
    firstPageHeaderContent,
    firstPageFooterContent,
    hasTitlePg,
    activeHeaderRId,
    activeFooterRId,
    activeFirstHeaderRId,
    activeFirstFooterRId
  } = resolution;
  const effectiveSectionProperties = useMemo9(() => resolveEffectiveSectionProperties2(history.state?.package.document, hasTitlePg), [history.state, hasTitlePg]);
  const handleHeaderFooterDoubleClick = useCallback16((position, pageNumber) => {
    const isFirstPage = hasTitlePg && (pageNumber ?? 1) === 1;
    let hf = position === "header" ? headerContent : footerContent;
    if (isFirstPage) {
      hf = position === "header" ? firstPageHeaderContent : firstPageFooterContent;
    }
    setHfEditIsFirstPage(isFirstPage);
    if (hf) {
      setHfEditPosition(position);
      return;
    }
    const api = getCanonicalApi?.();
    api?.ensureView();
    const canonical = api?.getCanonicalDocument();
    if (!canonical || !api)
      return;
    const operation = createCanonicalHeaderFooterOperation({
      document: canonical,
      position,
      referenceType: isFirstPage ? "first" : "default"
    });
    if (api.applyCanonicalOperations([operation]))
      setHfEditPosition(position);
  }, [
    headerContent,
    footerContent,
    firstPageHeaderContent,
    firstPageFooterContent,
    hasTitlePg,
    getCanonicalApi
  ]);
  const handleHeaderFooterSave = useCallback16(() => {
    setHfEditPosition(null);
  }, []);
  const handleBodyClick = useCallback16(() => {
    if (!hfEditPosition) {
      return;
    }
    handleHeaderFooterSave();
  }, [hfEditPosition, handleHeaderFooterSave]);
  const handleRemoveHeaderFooter = useCallback16(() => {
    if (!hfEditPosition || !history.state?.package) {
      setHfEditPosition(null);
      return;
    }
    const activeRId = pickActiveHeaderFooterRId(resolution, hfEditPosition, hfEditIsFirstPage);
    const api = getCanonicalApi?.();
    const canonical = api?.getCanonicalDocument();
    if (api && canonical && activeRId) {
      api.applyCanonicalOperations(removeCanonicalHeaderFooterOperations({
        document: canonical,
        position: hfEditPosition,
        rId: activeRId
      }));
    }
    setHfEditPosition(null);
  }, [hfEditPosition, hfEditIsFirstPage, resolution, history, getCanonicalApi]);
  return {
    hfEditPosition,
    setHfEditPosition,
    hfEditIsFirstPage,
    headerContent,
    footerContent,
    firstPageHeaderContent,
    firstPageFooterContent,
    hasTitlePg,
    activeHeaderRId,
    activeFooterRId,
    activeFirstHeaderRId,
    activeFirstFooterRId,
    effectiveSectionProperties,
    handleHeaderFooterDoubleClick,
    handleHeaderFooterSave,
    handleBodyClick,
    handleRemoveHeaderFooter
  };
};

// src/components/hooks/useHyperlinkHandlers.ts
import { useCallback as useCallback17, useState as useState13 } from "react";
import {
  editHyperlinkAtCursor,
  removeHyperlinkAtCursor
} from "@stll/folio-core/prosemirror/commands/hyperlink";
import {
  anchorTargetAttrs,
  sanitizeExternalUrl,
  windowFeaturesFor
} from "@stll/folio-core/utils/urlSecurity";
const useHyperlinkHandlers = ({
  getActiveEditorView,
  focusActiveEditor
}) => {
  const [hyperlinkPopupData, setHyperlinkPopupData] = useState13(null);
  const handleHyperlinkClick = useCallback17((data) => setHyperlinkPopupData(data), []);
  const handleHyperlinkPopupNavigate = useCallback17((href) => {
    const safeHref = sanitizeExternalUrl(href);
    if (safeHref) {
      const anchor = anchorTargetAttrs(undefined);
      window.open(safeHref, anchor.target, windowFeaturesFor(anchor));
    }
  }, []);
  const handleHyperlinkPopupCopy = useCallback17((href) => {
    navigator.clipboard.writeText(href);
  }, []);
  const handleHyperlinkPopupEdit = useCallback17((displayText, href) => {
    const view = getActiveEditorView();
    if (!view) {
      return;
    }
    if (!editHyperlinkAtCursor(view, { displayText, href })) {
      return;
    }
    setHyperlinkPopupData(null);
    focusActiveEditor();
  }, [getActiveEditorView, focusActiveEditor]);
  const handleHyperlinkPopupRemove = useCallback17(() => {
    const view = getActiveEditorView();
    if (!view) {
      return;
    }
    if (!removeHyperlinkAtCursor(view, { popupHref: hyperlinkPopupData?.href })) {
      return;
    }
    setHyperlinkPopupData(null);
    focusActiveEditor();
    toast("Link removed");
  }, [getActiveEditorView, focusActiveEditor, hyperlinkPopupData]);
  const handleHyperlinkPopupClose = useCallback17(() => {
    setHyperlinkPopupData(null);
  }, []);
  return {
    hyperlinkPopupData,
    setHyperlinkPopupData,
    handleHyperlinkClick,
    handleHyperlinkPopupNavigate,
    handleHyperlinkPopupCopy,
    handleHyperlinkPopupEdit,
    handleHyperlinkPopupRemove,
    handleHyperlinkPopupClose
  };
};

// src/components/hooks/useImageHandlers.ts
import { useCallback as useCallback18, useState as useState14 } from "react";
import {
  applyImagePosition,
  applyImageProperties,
  applyImageTransform,
  applyImageWrapType,
  insertImageFromFile
} from "@stll/folio-core/prosemirror/commands/image";
const useImageHandlers = ({
  getActiveEditorView,
  focusActiveEditor,
  pmImageContext,
  onError
}) => {
  const [imagePositionOpen, setImagePositionOpen] = useState14(false);
  const [imagePropsOpen, setImagePropsOpen] = useState14(false);
  const handleImageFileChange = useCallback18((e) => {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }
    const view = getActiveEditorView();
    if (!view) {
      return;
    }
    insertImageFromFile(view, file, focusActiveEditor).then((inserted) => inserted.tapError((error) => onError?.(error)));
    e.target.value = "";
  }, [getActiveEditorView, focusActiveEditor, onError]);
  const handleImageWrapType = useCallback18((wrapType) => {
    const view = getActiveEditorView();
    if (!view || !pmImageContext) {
      return;
    }
    if (applyImageWrapType(view, pmImageContext.pos, wrapType)) {
      focusActiveEditor();
    }
  }, [getActiveEditorView, focusActiveEditor, pmImageContext]);
  const handleImageTransform = useCallback18((action) => {
    const view = getActiveEditorView();
    if (!view || !pmImageContext) {
      return;
    }
    if (applyImageTransform(view, pmImageContext.pos, action)) {
      focusActiveEditor();
    }
  }, [getActiveEditorView, focusActiveEditor, pmImageContext]);
  const handleApplyImagePosition = useCallback18((data) => {
    const view = getActiveEditorView();
    if (!view || !pmImageContext) {
      return;
    }
    if (applyImagePosition(view, pmImageContext.pos, data)) {
      focusActiveEditor();
    }
  }, [getActiveEditorView, focusActiveEditor, pmImageContext]);
  const handleOpenImageProperties = useCallback18(() => {
    setImagePropsOpen(true);
  }, []);
  const handleApplyImageProperties = useCallback18((data) => {
    const view = getActiveEditorView();
    if (!view || !pmImageContext) {
      return;
    }
    if (applyImageProperties(view, pmImageContext.pos, data)) {
      focusActiveEditor();
    }
  }, [getActiveEditorView, focusActiveEditor, pmImageContext]);
  return {
    imagePositionOpen,
    setImagePositionOpen,
    imagePropsOpen,
    setImagePropsOpen,
    handleImageFileChange,
    handleImageWrapType,
    handleImageTransform,
    handleApplyImagePosition,
    handleOpenImageProperties,
    handleApplyImageProperties
  };
};

// src/components/hooks/useKeyboardShortcuts.ts
import { useEffect as useEffect11, useLayoutEffect as useLayoutEffect6, useRef as useRef14 } from "react";
import {
  classifyEditorKeydown,
  deleteSelectedTable,
  isFocusInInputLike,
  isKeydownInShortcutScope as isKeydownInShortcutScope2,
  isMacPlatform
} from "@stll/folio-core/managers/editorShortcuts";
function useKeyboardShortcuts({
  pagedEditorRef,
  findReplace,
  tableSelection,
  onDirectPrint,
  scope,
  hostShortcuts,
  roots
}) {
  const callbacksRef = useRef14({
    findReplace,
    tableSelection,
    onDirectPrint,
    hostShortcuts,
    roots
  });
  useLayoutEffect6(() => {
    callbacksRef.current = {
      findReplace,
      tableSelection,
      onDirectPrint,
      hostShortcuts,
      roots
    };
  });
  useEffect11(() => {
    if (scope === "none") {
      return;
    }
    const handleDeleteSelectedTable = (e) => {
      const view = pagedEditorRef.current?.getView();
      if (view && deleteSelectedTable(view)) {
        e.preventDefault();
        return;
      }
      if (callbacksRef.current.tableSelection.state.tableIndex !== null) {
        e.preventDefault();
        callbacksRef.current.tableSelection.handleAction("deleteTable");
      }
    };
    const handleKeyDown = (e) => {
      const inScope = isKeydownInShortcutScope2(e, {
        scope,
        roots: callbacksRef.current.roots.map((root) => root.current)
      });
      if (!inScope) {
        return;
      }
      const editorDom = pagedEditorRef.current?.getView()?.dom;
      const intent = classifyEditorKeydown(e, {
        isMac: isMacPlatform(),
        isInputLike: isFocusInInputLike(e.target, editorDom),
        hostShortcuts: callbacksRef.current.hostShortcuts
      });
      switch (intent.type) {
        case "deleteSelectedTable":
          handleDeleteSelectedTable(e);
          return;
        case "openFind":
          e.preventDefault();
          callbacksRef.current.findReplace.openFind(readFindSelectionSeed());
          return;
        case "print":
          e.preventDefault();
          callbacksRef.current.onDirectPrint();
          return;
        case "none":
          return;
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [pagedEditorRef, scope]);
}

// src/components/hooks/usePanelLayout.ts
import { useCallback as useCallback19, useLayoutEffect as useLayoutEffect7, useState as useState15 } from "react";
import {
  computePanelLayout,
  overlayAfterLayout,
  requestedOutline
} from "@stll/folio-core/panel-layout";
const usePanelLayout = ({
  pageWidth,
  outline,
  comments,
  scrollContainer
}) => {
  const [row, setRow] = useState15(null);
  const [availableWidth, setAvailableWidth] = useState15(Number.POSITIVE_INFINITY);
  const [overlay, setOverlay] = useState15("none");
  useLayoutEffect7(() => {
    if (!row) {
      return;
    }
    const measure = () => {
      const scroll = scrollContainer;
      const scrollbar = scroll ? scroll.offsetWidth - scroll.clientWidth : 0;
      setAvailableWidth(Math.max(0, row.clientWidth - scrollbar));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    if (scrollContainer) {
      observer.observe(scrollContainer);
    }
    return () => observer.disconnect();
  }, [row, scrollContainer]);
  const outlineRequest = requestedOutline(overlay, outline);
  const layout = computePanelLayout({
    availableWidth,
    pageWidth,
    outline: outlineRequest,
    comments
  });
  if (overlayAfterLayout(overlay, layout) !== overlay) {
    setOverlay("none");
  }
  const layoutWithCommentsOpen = useCallback19(() => computePanelLayout({
    availableWidth,
    pageWidth,
    outline: outlineRequest,
    comments: "open"
  }), [availableWidth, pageWidth, outlineRequest]);
  return {
    rowRef: setRow,
    layout,
    overlay,
    setOverlay,
    layoutWithCommentsOpen
  };
};

// src/components/hooks/useZoomAndPageInfo.ts
import {
  useCallback as useCallback20,
  useEffect as useEffect12,
  useEffectEvent as useEffectEvent2,
  useLayoutEffect as useLayoutEffect8,
  useRef as useRef15,
  useState as useState16
} from "react";
import { scrollEditorTo as scrollEditorTo2 } from "@stll/folio-core/paged-layout/editorScrollRoot";
import { fitWidthZoom } from "@stll/folio-core/paged-layout/fitWidthZoom";
import {
  computeScrollPageInfo,
  updateScrollPageTotal
} from "@stll/folio-core/paged-layout/scrollPageInfo";
import {
  getScrollTopForZoomAnchor,
  getViewportCenterZoomAnchorForZoomChange
} from "@stll/folio-core/paged-layout/zoomScrollAnchor";
const PAGE_INFO_FADE_MS = 600;
function useZoomAndPageInfo({
  onPagesChange,
  scrollContainerRef,
  scrollContainer: scrollContainerEl,
  pagedEditorRef,
  editorController,
  initialZoom
}) {
  const fitToWidth = initialZoom === "fit-width";
  const [resolvedZoom, setZoom] = useState16(typeof initialZoom === "number" ? initialZoom : null);
  const zoom = resolvedZoom ?? 1;
  const zoomRef = useRef15(zoom);
  const pendingZoomAnchorRef = useRef15(null);
  const [scrollPageInfo, setScrollPageInfo] = useState16({
    currentPage: 1,
    totalPages: 1,
    visible: false
  });
  const { currentPage, totalPages, documentIdentity } = scrollPageInfo;
  const reportPages = useEffectEvent2((current, total) => {
    onPagesChange?.({ current, total });
  });
  useEffect12(() => {
    if (documentIdentity !== undefined)
      reportPages(currentPage, totalPages);
  }, [documentIdentity, currentPage, totalPages]);
  const scrollFadeTimerRef = useRef15(null);
  const scheduleScrollPageInfoFade = useCallback20(() => {
    if (scrollFadeTimerRef.current) {
      clearTimeout(scrollFadeTimerRef.current);
    }
    scrollFadeTimerRef.current = setTimeout(() => {
      setScrollPageInfo((prev) => ({ ...prev, visible: false }));
    }, PAGE_INFO_FADE_MS);
  }, []);
  const measure = useCallback20((layout, container) => computeScrollPageInfo({
    pageHeights: layout.pages,
    scrollTop: container.scrollTop,
    clientHeight: container.clientHeight,
    zoom: zoomRef.current,
    viewportPaddingTop: VIEWPORT_PADDING_TOP,
    pageGap: DEFAULT_PAGE_GAP
  }), []);
  const committed = useRef15(null);
  const handlePagesLayout = useCallback20((layout, identity) => {
    committed.current = { layout, identity };
    if (layout.pages.length === 0)
      return;
    const container = scrollContainerRef.current;
    const info = container && measure(layout, container);
    setScrollPageInfo((previous) => {
      if (!info && previous.documentIdentity !== identity)
        return previous;
      const pages = info ?? updateScrollPageTotal(previous, layout.pages.length);
      if (previous.documentIdentity === identity && previous.currentPage === pages.currentPage && previous.totalPages === pages.totalPages)
        return previous;
      return { ...previous, ...pages, documentIdentity: identity };
    });
  }, [measure, scrollContainerRef]);
  const updateScrollPageInfo = useCallback20((scrollContainer) => {
    const layout = pagedEditorRef.current?.getLayout();
    if (!layout || layout !== committed.current?.layout)
      return;
    const info = measure(layout, scrollContainer);
    if (!info)
      return;
    setScrollPageInfo((previous) => previous.visible && previous.currentPage === info.currentPage && previous.totalPages === info.totalPages ? previous : { ...previous, ...info, visible: true });
  }, [measure, pagedEditorRef]);
  useEffect12(() => {
    if (!pagedEditorRef.current) {
      committed.current = null;
      return;
    }
    const snapshot = committed.current;
    if (snapshot && scrollContainerEl && zoomRef.current === zoom && snapshot.layout === pagedEditorRef.current.getLayout()) {
      handlePagesLayout(snapshot.layout, snapshot.identity);
    }
  }, [scrollContainerEl, zoom, handlePagesLayout, pagedEditorRef]);
  const setZoomWithViewportAnchor = useCallback20((nextZoom) => {
    const currentZoom = zoomRef.current;
    const scrollContainer = scrollContainerRef.current;
    const previousAnchor = pendingZoomAnchorRef.current;
    pendingZoomAnchorRef.current = scrollContainer ? getViewportCenterZoomAnchorForZoomChange({
      clientHeight: scrollContainer.clientHeight,
      currentZoom,
      nextZoom,
      pendingAnchor: previousAnchor,
      scrollTop: scrollContainer.scrollTop
    }) : null;
    if (currentZoom === nextZoom) {
      return;
    }
    zoomRef.current = nextZoom;
    setZoom(nextZoom);
  }, [scrollContainerRef]);
  useLayoutEffect8(() => {
    zoomRef.current = zoom;
  }, [zoom]);
  useLayoutEffect8(() => {
    const anchor = pendingZoomAnchorRef.current;
    if (!anchor) {
      return;
    }
    pendingZoomAnchorRef.current = null;
    if (anchor.zoom === zoom) {
      return;
    }
    const scrollContainer = scrollContainerRef.current;
    if (!scrollContainer) {
      return;
    }
    const nextScrollTop = getScrollTopForZoomAnchor(anchor, zoom);
    scrollEditorTo2(scrollContainer, {
      top: nextScrollTop,
      behavior: "instant"
    });
    updateScrollPageInfo(scrollContainer);
    scheduleScrollPageInfoFade();
  }, [
    zoom,
    scheduleScrollPageInfoFade,
    updateScrollPageInfo,
    scrollContainerRef
  ]);
  useEffect12(() => {
    if (!scrollContainerEl) {
      return;
    }
    const handleScroll = () => {
      updateScrollPageInfo(scrollContainerEl);
      scheduleScrollPageInfoFade();
    };
    scrollContainerEl.addEventListener("scroll", handleScroll, {
      passive: true
    });
    return () => {
      scrollContainerEl.removeEventListener("scroll", handleScroll);
      if (scrollFadeTimerRef.current) {
        clearTimeout(scrollFadeTimerRef.current);
      }
    };
  }, [scrollContainerEl, scheduleScrollPageInfoFade, updateScrollPageInfo]);
  useLayoutEffect8(() => {
    if (!fitToWidth || !scrollContainerEl || !editorController) {
      return;
    }
    let rafId = 0;
    let reservedEdge = 0;
    let hasFitted = false;
    const applyFit = (pageWidth) => {
      const fit = fitWidthZoom({
        offsetWidth: scrollContainerEl.offsetWidth,
        clientWidth: scrollContainerEl.clientWidth,
        pageWidth,
        reservedEdge
      });
      reservedEdge = fit.reservedEdge;
      if (fit.zoom === null) {
        return;
      }
      const fittedZoom = fit.zoom;
      hasFitted = true;
      if (Math.abs(fittedZoom - zoomRef.current) > 0.005) {
        setZoomWithViewportAnchor(fittedZoom);
      } else {
        setZoom((previous) => previous ?? fittedZoom);
      }
    };
    const fitCurrentLayout = () => {
      applyFit(editorController.getLayout()?.pages.at(0)?.size.w ?? 0);
    };
    const unsubscribe = editorController.on("layoutComplete", (layout) => {
      if (!hasFitted) {
        applyFit(layout.pages.at(0)?.size.w ?? 0);
      }
    });
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(fitCurrentLayout);
    });
    observer.observe(scrollContainerEl);
    fitCurrentLayout();
    return () => {
      unsubscribe();
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [
    fitToWidth,
    scrollContainerEl,
    editorController,
    setZoomWithViewportAnchor
  ]);
  return {
    zoom,
    isInitialFitPending: fitToWidth && resolvedZoom === null,
    zoomRef,
    setZoomWithViewportAnchor,
    scrollPageInfo,
    handlePagesLayout,
    updateScrollPageInfo,
    scheduleScrollPageInfoFade
  };
}

// src/components/InlineHeaderFooterEditor.tsx
import {
  forwardRef as forwardRef5,
  useCallback as useCallback21,
  useEffect as useEffect13,
  useImperativeHandle as useImperativeHandle5,
  useLayoutEffect as useLayoutEffect9,
  useRef as useRef16,
  useState as useState17
} from "react";
import { useTranslations as useTranslations5 } from "use-intl";
import { PAINTER_PAINTED_EVENT as PAINTER_PAINTED_EVENT2 } from "@stll/folio-core/layout-painter/renderPage";
import { jsx as jsx14, jsxs as jsxs10 } from "react/jsx-runtime";
import { c as _c14 } from "react/compiler-runtime";
function _temp6(prev) {
  return !prev;
}
function _temp22(e_0) {
  return e_0.stopPropagation();
}
const separatorBarStyle = {
  position: "absolute",
  left: 0,
  right: 0,
  bottom: "100%",
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  padding: "2px 0",
  fontSize: 11,
  color: "var(--doc-link)",
  userSelect: "none",
  pointerEvents: "auto"
};
const footerBarStyle = {
  ...separatorBarStyle,
  bottom: "auto",
  top: "100%"
};
const labelStyle = {
  fontWeight: 500,
  letterSpacing: 0.3
};
const InlineHeaderFooterEditorComponent = forwardRef5(function InlineHeaderFooterEditor({
  position,
  targetSelector,
  parentElement,
  getActiveView,
  insertField,
  onClose,
  onRemove
}, ref) {
  const t = useTranslations5("folio");
  const [showOptions, setShowOptions] = useState17(false);
  const optionsRef = useRef16(null);
  const [overlayPos, setOverlayPos] = useEqualState(null);
  useEffect13(() => {
    let observed = null;
    const resizeObserver = new ResizeObserver(() => {
      computePosition();
    });
    const computePosition = () => {
      const target = parentElement.querySelector(targetSelector);
      if (target !== observed) {
        if (observed !== null)
          resizeObserver.unobserve(observed);
        if (target !== null)
          resizeObserver.observe(target);
        observed = target;
      }
      if (target === null)
        return;
      const parentRect = parentElement.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      setOverlayPos({
        top: targetRect.top - parentRect.top + parentElement.scrollTop,
        left: targetRect.left - parentRect.left + parentElement.scrollLeft,
        width: targetRect.width,
        height: targetRect.height
      });
    };
    computePosition();
    parentElement.addEventListener(PAINTER_PAINTED_EVENT2, computePosition);
    const scrollParent = parentElement.closest('[style*="overflow"]') || parentElement;
    scrollParent.addEventListener("scroll", computePosition);
    window.addEventListener("resize", computePosition);
    return () => {
      resizeObserver.disconnect();
      parentElement.removeEventListener(PAINTER_PAINTED_EVENT2, computePosition);
      scrollParent.removeEventListener("scroll", computePosition);
      window.removeEventListener("resize", computePosition);
    };
  }, [parentElement, targetSelector, setOverlayPos]);
  const getActiveViewRef = useRef16(getActiveView);
  useLayoutEffect9(() => {
    getActiveViewRef.current = getActiveView;
  }, [getActiveView]);
  useEffect13(() => {
    const MAX_FOCUS_ATTEMPTS = 30;
    let attempts = 0;
    let rafId = null;
    const tryFocus = () => {
      const view = getActiveViewRef.current();
      if (view && !view.hasFocus()) {
        view.focus();
      }
      attempts++;
      if (attempts < MAX_FOCUS_ATTEMPTS) {
        rafId = requestAnimationFrame(tryFocus);
      }
    };
    rafId = requestAnimationFrame(tryFocus);
    return () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
    };
  }, []);
  const handleClose = useCallback21(() => {
    onClose();
  }, [onClose]);
  useEffect13(() => {
    function handleKeyDown(e) {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        handleClose();
      }
    }
    document.addEventListener("keydown", handleKeyDown, true);
    return () => document.removeEventListener("keydown", handleKeyDown, true);
  }, [handleClose]);
  useEffect13(() => {
    if (!showOptions) {
      return;
    }
    function handleClick(e) {
      if (optionsRef.current && !optionsRef.current.contains(e.target)) {
        setShowOptions(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [showOptions]);
  useImperativeHandle5(ref, () => ({
    getView: () => getActiveView(),
    focus: () => getActiveView()?.focus()
  }));
  const label = position === "header" ? t("headerFooter.header") : t("headerFooter.footer");
  if (!overlayPos) {
    return null;
  }
  const containerStyle = {
    position: "absolute",
    top: overlayPos.top,
    left: overlayPos.left,
    width: overlayPos.width,
    height: overlayPos.height,
    zIndex: 10,
    pointerEvents: "none"
  };
  return /* @__PURE__ */ jsxs10("div", {
    role: "presentation",
    className: "hf-inline-editor",
    style: containerStyle,
    children: [
      position === "footer" && /* @__PURE__ */ jsxs10("div", {
        className: "hf-separator-bar",
        style: footerBarStyle,
        children: [
          /* @__PURE__ */ jsx14("span", {
            style: labelStyle,
            children: label
          }),
          /* @__PURE__ */ jsx14(OptionsMenu, {
            position,
            showOptions,
            setShowOptions,
            optionsRef,
            onRemove,
            onClose: handleClose,
            insertField
          })
        ]
      }),
      position === "header" && /* @__PURE__ */ jsxs10("div", {
        className: "hf-separator-bar",
        style: separatorBarStyle,
        children: [
          /* @__PURE__ */ jsx14("span", {
            style: labelStyle,
            children: label
          }),
          /* @__PURE__ */ jsx14(OptionsMenu, {
            position,
            showOptions,
            setShowOptions,
            optionsRef,
            onRemove,
            onClose: handleClose,
            insertField
          })
        ]
      })
    ]
  });
});
const InlineHeaderFooterEditor = InlineHeaderFooterEditorComponent;
function OptionsMenu(t0) {
  let $ = _c14(20);
  let { position, showOptions, setShowOptions, optionsRef, onRemove, onClose, insertField } = t0;
  let t = useTranslations5("folio");
  let t1;
  if ($[0] === __MEMO_CACHE_SENTINEL)
    t1 = {
      position: "relative"
    }, $[0] = t1;
  else
    t1 = $[0];
  let t2;
  if ($[1] !== setShowOptions)
    t2 = (e) => {
      e.stopPropagation();
      setShowOptions(_temp6);
    }, $[1] = setShowOptions, $[2] = t2;
  else
    t2 = $[2];
  let t3;
  if ($[3] !== t)
    t3 = t("headerFooter.options"), $[3] = t, $[4] = t3;
  else
    t3 = $[4];
  let t4;
  if ($[5] !== t2 || $[6] !== t3)
    t4 = /* @__PURE__ */ jsxs10("button", {
      type: "button",
      className: "hf-options-button",
      onClick: t2,
      onMouseDown: _temp22,
      children: [
        t3,
        " ▾"
      ]
    }), $[5] = t2, $[6] = t3, $[7] = t4;
  else
    t4 = $[7];
  let t5;
  if ($[8] !== insertField || $[9] !== onClose || $[10] !== onRemove || $[11] !== position || $[12] !== setShowOptions || $[13] !== showOptions || $[14] !== t)
    t5 = showOptions && /* @__PURE__ */ jsxs10("div", {
      className: `hf-options-dropdown${position === "footer" ? " hf-options-dropdown--up" : ""}`,
      children: [
        /* @__PURE__ */ jsx14("button", {
          type: "button",
          className: "hf-options-item",
          onClick: () => {
            if (insertField("PAGE"))
              setShowOptions(false);
          },
          children: t("headerFooter.insertPageNumber")
        }),
        /* @__PURE__ */ jsx14("button", {
          type: "button",
          className: "hf-options-item",
          onClick: () => {
            if (insertField("NUMPAGES"))
              setShowOptions(false);
          },
          children: t("headerFooter.insertPageCount")
        }),
        /* @__PURE__ */ jsx14("div", {
          className: "hf-options-divider"
        }),
        onRemove && /* @__PURE__ */ jsx14("button", {
          type: "button",
          className: "hf-options-item",
          onClick: () => {
            setShowOptions(false);
            onRemove();
          },
          children: position === "header" ? t("headerFooter.removeHeader") : t("headerFooter.removeFooter")
        }),
        /* @__PURE__ */ jsx14("button", {
          type: "button",
          className: "hf-options-item",
          onClick: () => {
            setShowOptions(false);
            onClose();
          },
          children: position === "header" ? t("headerFooter.closeHeaderEditing") : t("headerFooter.closeFooterEditing")
        })
      ]
    }), $[8] = insertField, $[9] = onClose, $[10] = onRemove, $[11] = position, $[12] = setShowOptions, $[13] = showOptions, $[14] = t, $[15] = t5;
  else
    t5 = $[15];
  let t6;
  if ($[16] !== optionsRef || $[17] !== t4 || $[18] !== t5)
    t6 = /* @__PURE__ */ jsxs10("div", {
      style: t1,
      ref: optionsRef,
      children: [
        t4,
        t5
      ]
    }), $[16] = optionsRef, $[17] = t4, $[18] = t5, $[19] = t6;
  else
    t6 = $[19];
  return t6;
}

// src/components/selectionFormattingBuilder.ts
function buildSelectionFormatting({
  selectionState,
  fontFamily,
  fontSize,
  textColor,
  listState
}) {
  const { textFormatting, paragraphFormatting } = selectionState;
  const formatting = {
    underline: !!textFormatting.underline,
    superscript: textFormatting.vertAlign === "superscript",
    subscript: textFormatting.vertAlign === "subscript",
    bidi: !!paragraphFormatting.bidi
  };
  if (textFormatting.bold !== undefined) {
    formatting.bold = textFormatting.bold;
  }
  if (textFormatting.italic !== undefined) {
    formatting.italic = textFormatting.italic;
  }
  if (textFormatting.strike !== undefined) {
    formatting.strike = textFormatting.strike;
  }
  if (fontFamily !== undefined) {
    formatting.fontFamily = fontFamily;
  }
  if (fontSize !== undefined) {
    formatting.fontSize = fontSize;
  }
  if (textColor !== undefined) {
    formatting.color = textColor;
  }
  if (textFormatting.highlight !== undefined) {
    formatting.highlight = textFormatting.highlight;
  }
  if (paragraphFormatting.alignment !== undefined) {
    formatting.alignment = paragraphFormatting.alignment;
  }
  if (paragraphFormatting.lineSpacing !== undefined) {
    formatting.lineSpacing = paragraphFormatting.lineSpacing;
  }
  if (listState !== undefined) {
    formatting.listState = listState;
  }
  if (selectionState.styleId !== null) {
    formatting.styleId = selectionState.styleId;
  }
  if (paragraphFormatting.indentLeft !== undefined) {
    formatting.indentLeft = paragraphFormatting.indentLeft;
  }
  return formatting;
}

// src/components/toolbarUtils.ts
import { sameListState } from "@stll/folio-core/prosemirror";
import { pointsToHalfPoints } from "@stll/folio-core/utils/units";
const HIGHLIGHT_HEX_TO_NAME = {
  FFFF00: "yellow",
  "00FF00": "green",
  "00FFFF": "cyan",
  FF00FF: "magenta",
  "0000FF": "blue",
  FF0000: "red",
  "00008B": "darkBlue",
  "008080": "darkCyan",
  "008000": "darkGreen",
  "800080": "darkMagenta",
  "8B0000": "darkRed",
  "808000": "darkYellow",
  "808080": "darkGray",
  C0C0C0: "lightGray",
  "000000": "black",
  FFFFFF: "white"
};
function mapHexToHighlightName(hex) {
  const normalized = hex.replace(/^#/u, "").toUpperCase();
  return HIGHLIGHT_HEX_TO_NAME[normalized] || null;
}
function areSelectionFormattingEqual(a, b) {
  if (a === b) {
    return true;
  }
  if (!a || !b) {
    return false;
  }
  return a.bold === b.bold && a.italic === b.italic && a.underline === b.underline && a.strike === b.strike && a.superscript === b.superscript && a.subscript === b.subscript && a.fontFamily === b.fontFamily && a.fontSize === b.fontSize && a.color === b.color && a.highlight === b.highlight && a.alignment === b.alignment && a.lineSpacing === b.lineSpacing && sameListState(a.listState, b.listState) && a.styleId === b.styleId && a.indentLeft === b.indentLeft && a.bidi === b.bidi;
}

// src/components/ui/HyperlinkPopup.tsx
import {
  useCallback as useCallback22,
  useEffect as useEffect14,
  useLayoutEffect as useLayoutEffect10,
  useRef as useRef17,
  useState as useState18
} from "react";
import { useTranslations as useTranslations6 } from "use-intl";
import { onDocumentPointerDown } from "@stll/folio-core/utils/documentPointerDown";
import { anchorTargetAttrs as anchorTargetAttrs2 } from "@stll/folio-core/utils/urlSecurity";
import { jsx as jsx15, jsxs as jsxs11, Fragment as Fragment3 } from "react/jsx-runtime";
import { c as _c15 } from "react/compiler-runtime";
function _temp7(e_1) {
  return e_1.stopPropagation();
}
function _temp23(e_4) {
  return e_4.stopPropagation();
}
function HyperlinkPopup(props) {
  let $ = _c15(2);
  if (!props.data) {
    return null;
  }
  let t0;
  if ($[0] !== props)
    t0 = /* @__PURE__ */ jsx15(HyperlinkPopupContent, {
      ...props,
      data: props.data
    }), $[0] = props, $[1] = t0;
  else
    t0 = $[1];
  return t0;
}
function HyperlinkPopupContent(t0) {
  let $ = _c15(87);
  let { data, onNavigate, onCopy, onEdit, onRemove, onClose, readOnly } = t0;
  let t = useTranslations6("folio");
  let [mode, setMode] = useState18("view");
  let [editText, setEditText] = useState18(data.displayText);
  let [editUrl, setEditUrl] = useState18(data.href);
  let popupRef = useRef17(null);
  let textInputRef = useRef17(null);
  let [anchorPosition, setAnchorPosition] = useState18(null);
  let [previousData, setPreviousData] = useState18(data);
  if (data !== previousData) {
    setPreviousData(data);
    setMode("view");
    setEditText(data.displayText);
    setEditUrl(data.href);
  }
  let t1;
  if ($[0] !== data.anchorEl)
    t1 = () => {
      let anchor = data.anchorEl;
      let rafId = null;
      let read = () => {
        rafId = null;
        if (!anchor.isConnected) {
          return;
        }
        let rect = anchor.getBoundingClientRect();
        setAnchorPosition({
          top: rect.bottom + 4,
          left: rect.left
        });
      };
      let update = () => {
        if (rafId !== null) {
          return;
        }
        rafId = requestAnimationFrame(read);
      };
      read();
      window.addEventListener("scroll", update, true);
      window.addEventListener("resize", update);
      return () => {
        if (rafId !== null)
          cancelAnimationFrame(rafId);
        window.removeEventListener("scroll", update, true);
        window.removeEventListener("resize", update);
      };
    }, $[0] = data.anchorEl, $[1] = t1;
  else
    t1 = $[1];
  let t2;
  if ($[2] !== data)
    t2 = [
      data
    ], $[2] = data, $[3] = t2;
  else
    t2 = $[3];
  useLayoutEffect10(t1, t2);
  let t3, t4;
  if ($[4] !== mode)
    t3 = () => {
      if (mode === "edit")
        requestAnimationFrame(() => {
          textInputRef.current?.focus();
          textInputRef.current?.select();
        });
    }, t4 = [
      mode
    ], $[4] = mode, $[5] = t3, $[6] = t4;
  else
    t3 = $[5], t4 = $[6];
  useEffect14(t3, t4);
  let t5, t6;
  if ($[7] !== data || $[8] !== onClose)
    t5 = () => {
      if (!data) {
        return;
      }
      let handle = (event) => {
        let target = event.target;
        if (target instanceof Node && popupRef.current && !popupRef.current.contains(target))
          onClose();
      };
      return onDocumentPointerDown(document, handle);
    }, t6 = [
      data,
      onClose
    ], $[7] = data, $[8] = onClose, $[9] = t5, $[10] = t6;
  else
    t5 = $[9], t6 = $[10];
  useEffect14(t5, t6);
  let t7, t8;
  if ($[11] !== data || $[12] !== mode || $[13] !== onClose)
    t7 = () => {
      if (!data) {
        return;
      }
      let handle_0 = (e) => {
        if (e.key === "Escape") {
          if (mode === "edit")
            setMode("view");
          else
            onClose();
        }
      };
      document.addEventListener("keydown", handle_0);
      return () => document.removeEventListener("keydown", handle_0);
    }, t8 = [
      data,
      mode,
      onClose
    ], $[11] = data, $[12] = mode, $[13] = onClose, $[14] = t7, $[15] = t8;
  else
    t7 = $[14], t8 = $[15];
  useEffect14(t7, t8);
  let t9;
  if ($[16] !== editText || $[17] !== editUrl || $[18] !== onEdit)
    t9 = () => {
      let url = editUrl.trim();
      if (!url) {
        return;
      }
      onEdit(editText.trim() || url, url);
    }, $[16] = editText, $[17] = editUrl, $[18] = onEdit, $[19] = t9;
  else
    t9 = $[19];
  let handleApply = t9;
  let t10;
  if ($[20] !== handleApply)
    t10 = (e_0) => {
      if (e_0.key === "Enter") {
        e_0.preventDefault();
        handleApply();
      }
    }, $[20] = handleApply, $[21] = t10;
  else
    t10 = $[21];
  let handleKeyDown = t10;
  if (!data) {
    return null;
  }
  if (!anchorPosition) {
    return null;
  }
  let top = anchorPosition.top;
  let left = anchorPosition.left;
  if (mode === "edit") {
    let t11;
    if ($[22] === __MEMO_CACHE_SENTINEL)
      t11 = containedHandler(_temp7), $[22] = t11;
    else
      t11 = $[22];
    let t12;
    if ($[23] !== left || $[24] !== top)
      t12 = {
        top,
        left
      }, $[23] = left, $[24] = top, $[25] = t12;
    else
      t12 = $[25];
    let t13;
    if ($[26] === __MEMO_CACHE_SENTINEL)
      t13 = /* @__PURE__ */ jsx15(TypeIcon, {
        className: "text-muted-foreground size-4.5 shrink-0"
      }), $[26] = t13;
    else
      t13 = $[26];
    let t14;
    if ($[27] === __MEMO_CACHE_SENTINEL)
      t14 = (e_2) => setEditText(e_2.target.value), $[27] = t14;
    else
      t14 = $[27];
    let t15;
    if ($[28] !== t)
      t15 = t("displayText"), $[28] = t, $[29] = t15;
    else
      t15 = $[29];
    let t16;
    if ($[30] !== editText || $[31] !== handleKeyDown || $[32] !== t15)
      t16 = /* @__PURE__ */ jsxs11("div", {
        className: "mb-2 flex items-center gap-2",
        children: [
          t13,
          /* @__PURE__ */ jsx15("input", {
            ref: textInputRef,
            className: "border-input bg-background text-foreground flex-1 rounded border px-2 py-1 text-sm outline-none focus:border-[var(--doc-primary)]",
            onChange: t14,
            onKeyDown: handleKeyDown,
            placeholder: t15,
            type: "text",
            value: editText
          })
        ]
      }), $[30] = editText, $[31] = handleKeyDown, $[32] = t15, $[33] = t16;
    else
      t16 = $[33];
    let t17;
    if ($[34] === __MEMO_CACHE_SENTINEL)
      t17 = /* @__PURE__ */ jsx15(LinkIcon, {
        className: "text-muted-foreground size-4.5 shrink-0"
      }), $[34] = t17;
    else
      t17 = $[34];
    let t18;
    if ($[35] === __MEMO_CACHE_SENTINEL)
      t18 = (e_3) => setEditUrl(e_3.target.value), $[35] = t18;
    else
      t18 = $[35];
    let t19;
    if ($[36] !== editUrl || $[37] !== handleKeyDown)
      t19 = /* @__PURE__ */ jsx15("input", {
        className: "border-input bg-background text-foreground flex-1 rounded border px-2 py-1 text-sm outline-none focus:border-[var(--doc-primary)]",
        onChange: t18,
        onKeyDown: handleKeyDown,
        placeholder: "https://example.com",
        type: "text",
        value: editUrl
      }), $[36] = editUrl, $[37] = handleKeyDown, $[38] = t19;
    else
      t19 = $[38];
    let t20;
    if ($[39] !== editUrl)
      t20 = editUrl.trim(), $[39] = editUrl, $[40] = t20;
    else
      t20 = $[40];
    const t21 = !t20;
    let t22;
    if ($[41] !== t)
      t22 = t("common.apply"), $[41] = t, $[42] = t22;
    else
      t22 = $[42];
    let t23;
    if ($[43] !== handleApply || $[44] !== t21 || $[45] !== t22)
      t23 = /* @__PURE__ */ jsx15("button", {
        className: "text-primary shrink-0 rounded px-3 py-1 text-sm font-semibold disabled:opacity-40",
        disabled: t21,
        onClick: handleApply,
        type: "button",
        children: t22
      }), $[43] = handleApply, $[44] = t21, $[45] = t22, $[46] = t23;
    else
      t23 = $[46];
    let t24;
    if ($[47] !== t19 || $[48] !== t23)
      t24 = /* @__PURE__ */ jsxs11("div", {
        className: "flex items-center gap-2",
        children: [
          t17,
          t19,
          t23
        ]
      }), $[47] = t19, $[48] = t23, $[49] = t24;
    else
      t24 = $[49];
    let t25;
    if ($[50] !== t12 || $[51] !== t16 || $[52] !== t24)
      t25 = /* @__PURE__ */ jsxs11("div", {
        ref: popupRef,
        className: "fixed z-[10000] w-80 rounded-lg border border-[var(--doc-border)] bg-[var(--doc-page)] p-3 shadow-lg",
        onMouseDown: t11,
        role: "presentation",
        style: t12,
        children: [
          t16,
          t24
        ]
      }), $[50] = t12, $[51] = t16, $[52] = t24, $[53] = t25;
    else
      t25 = $[53];
    return t25;
  }
  let t11;
  if ($[54] === __MEMO_CACHE_SENTINEL)
    t11 = containedHandler(_temp23), $[54] = t11;
  else
    t11 = $[54];
  let t12;
  if ($[55] !== left || $[56] !== top)
    t12 = {
      top,
      left
    }, $[55] = left, $[56] = top, $[57] = t12;
  else
    t12 = $[57];
  let t13;
  if ($[58] === __MEMO_CACHE_SENTINEL)
    t13 = /* @__PURE__ */ jsx15(GlobeIcon, {
      className: "text-muted-foreground size-4.5 shrink-0"
    }), $[58] = t13;
  else
    t13 = $[58];
  const t14 = data.href;
  let t15;
  if ($[59] !== data.href || $[60] !== onNavigate)
    t15 = (e_5) => {
      e_5.preventDefault();
      onNavigate(data.href);
    }, $[59] = data.href, $[60] = onNavigate, $[61] = t15;
  else
    t15 = $[61];
  let t16;
  if ($[62] === __MEMO_CACHE_SENTINEL)
    t16 = anchorTargetAttrs2(undefined), $[62] = t16;
  else
    t16 = $[62];
  let t17;
  if ($[63] !== data.href || $[64] !== t15)
    t17 = /* @__PURE__ */ jsx15("a", {
      className: "text-primary truncate text-sm hover:underline",
      href: t14,
      onClick: t15,
      ...t16,
      title: data.href,
      children: data.href
    }), $[63] = data.href, $[64] = t15, $[65] = t17;
  else
    t17 = $[65];
  let t18;
  if ($[66] === __MEMO_CACHE_SENTINEL)
    t18 = /* @__PURE__ */ jsx15("span", {
      className: "bg-border h-5 w-px shrink-0"
    }), $[66] = t18;
  else
    t18 = $[66];
  let t19;
  if ($[67] !== data.href || $[68] !== onCopy)
    t19 = () => onCopy(data.href), $[67] = data.href, $[68] = onCopy, $[69] = t19;
  else
    t19 = $[69];
  let t20;
  if ($[70] !== t)
    t20 = t("copyLink"), $[70] = t, $[71] = t20;
  else
    t20 = $[71];
  let t21;
  if ($[72] === __MEMO_CACHE_SENTINEL)
    t21 = /* @__PURE__ */ jsx15(ClipboardCopyIcon, {
      size: 16
    }), $[72] = t21;
  else
    t21 = $[72];
  let t22;
  if ($[73] !== t19 || $[74] !== t20)
    t22 = /* @__PURE__ */ jsx15("button", {
      className: "flex size-7 items-center justify-center rounded text-[var(--doc-text-muted)] hover:bg-[var(--doc-bg-hover)] transition-colors",
      onClick: t19,
      title: t20,
      type: "button",
      children: t21
    }), $[73] = t19, $[74] = t20, $[75] = t22;
  else
    t22 = $[75];
  let t23;
  if ($[76] !== data.displayText || $[77] !== data.href || $[78] !== onRemove || $[79] !== readOnly || $[80] !== t)
    t23 = !readOnly && /* @__PURE__ */ jsxs11(Fragment3, {
      children: [
        /* @__PURE__ */ jsx15("button", {
          className: "flex size-7 items-center justify-center rounded text-[var(--doc-text-muted)] hover:bg-[var(--doc-bg-hover)] transition-colors",
          onClick: () => {
            setEditText(data.displayText);
            setEditUrl(data.href);
            setMode("edit");
          },
          title: t("editLink"),
          type: "button",
          children: /* @__PURE__ */ jsx15(PencilIcon, {
            size: 16
          })
        }),
        /* @__PURE__ */ jsx15("button", {
          className: "flex size-7 items-center justify-center rounded text-[var(--doc-text-muted)] hover:bg-[var(--doc-bg-hover)] transition-colors",
          onClick: onRemove,
          title: t("removeLink"),
          type: "button",
          children: /* @__PURE__ */ jsx15(UnlinkIcon, {
            size: 16
          })
        })
      ]
    }), $[76] = data.displayText, $[77] = data.href, $[78] = onRemove, $[79] = readOnly, $[80] = t, $[81] = t23;
  else
    t23 = $[81];
  let t24;
  if ($[82] !== t12 || $[83] !== t17 || $[84] !== t22 || $[85] !== t23)
    t24 = /* @__PURE__ */ jsxs11("div", {
      ref: popupRef,
      className: "fixed z-[10000] flex max-w-[400px] items-center gap-2 rounded-lg border border-[var(--doc-border)] bg-[var(--doc-page)] px-3 py-2 shadow-lg",
      onMouseDown: t11,
      role: "presentation",
      style: t12,
      children: [
        t13,
        t17,
        t18,
        t22,
        t23
      ]
    }), $[82] = t12, $[83] = t17, $[84] = t22, $[85] = t23, $[86] = t24;
  else
    t24 = $[86];
  return t24;
}

// src/components/ui/table-styles.ts
const border1 = (rgb) => ({
  style: "single",
  size: 4,
  color: { rgb }
});
const BUILTIN_STYLES = [
  {
    id: "TableNormal",
    name: "Normal Table",
    look: { firstRow: false, lastRow: false, noHBand: true, noVBand: true }
  },
  {
    id: "TableGrid",
    name: "Table Grid",
    tableBorders: {
      top: border1("000000"),
      bottom: border1("000000"),
      left: border1("000000"),
      right: border1("000000"),
      insideH: border1("000000"),
      insideV: border1("000000")
    },
    look: { firstRow: false, lastRow: false, noHBand: true, noVBand: true }
  },
  {
    id: "TableGridLight",
    name: "Grid Table Light",
    tableBorders: {
      top: border1("BFBFBF"),
      bottom: border1("BFBFBF"),
      left: border1("BFBFBF"),
      right: border1("BFBFBF"),
      insideH: border1("BFBFBF"),
      insideV: border1("BFBFBF")
    },
    look: { firstRow: true, lastRow: false, noHBand: true, noVBand: true },
    conditionals: {
      firstRow: { bold: true, borders: { bottom: border1("000000") } }
    }
  },
  {
    id: "PlainTable1",
    name: "Plain Table 1",
    tableBorders: {
      top: border1("BFBFBF"),
      bottom: border1("BFBFBF"),
      insideH: border1("BFBFBF")
    },
    look: { firstRow: true, lastRow: false, noHBand: true, noVBand: true },
    conditionals: { firstRow: { bold: true } }
  },
  {
    id: "PlainTable2",
    name: "Plain Table 2",
    look: { firstRow: true, lastRow: false, noHBand: false, noVBand: true },
    conditionals: {
      firstRow: { bold: true, borders: { bottom: border1("7F7F7F") } },
      band1Horz: { backgroundColor: "#F2F2F2" }
    }
  },
  {
    id: "PlainTable3",
    name: "Plain Table 3",
    look: { firstRow: true, lastRow: false, noHBand: false, noVBand: true },
    conditionals: {
      firstRow: { bold: true, color: "#FFFFFF", backgroundColor: "#A5A5A5" },
      band1Horz: { backgroundColor: "#E7E7E7" }
    }
  },
  {
    id: "PlainTable4",
    name: "Plain Table 4",
    look: { firstRow: true, lastRow: false, noHBand: false, noVBand: true },
    conditionals: {
      firstRow: { bold: true, color: "#FFFFFF", backgroundColor: "#000000" },
      band1Horz: { backgroundColor: "#F2F2F2" }
    }
  },
  {
    id: "GridTable1Light-Accent1",
    name: "Grid Table 1 Light",
    tableBorders: {
      top: border1("B4C6E7"),
      bottom: border1("B4C6E7"),
      left: border1("B4C6E7"),
      right: border1("B4C6E7"),
      insideH: border1("B4C6E7"),
      insideV: border1("B4C6E7")
    },
    look: { firstRow: true, lastRow: false, noHBand: true, noVBand: true },
    conditionals: {
      firstRow: { bold: true, borders: { bottom: border1("4472C4") } }
    }
  },
  {
    id: "GridTable4-Accent1",
    name: "Grid Table 4 Accent 1",
    tableBorders: {
      top: border1("4472C4"),
      bottom: border1("4472C4"),
      left: border1("4472C4"),
      right: border1("4472C4"),
      insideH: border1("4472C4"),
      insideV: border1("4472C4")
    },
    look: { firstRow: true, lastRow: false, noHBand: false, noVBand: true },
    conditionals: {
      firstRow: { bold: true, color: "#FFFFFF", backgroundColor: "#4472C4" },
      band1Horz: { backgroundColor: "#D6E4F0" }
    }
  },
  {
    id: "GridTable5Dark-Accent1",
    name: "Grid Table 5 Dark",
    tableBorders: {
      top: border1("FFFFFF"),
      bottom: border1("FFFFFF"),
      left: border1("FFFFFF"),
      right: border1("FFFFFF"),
      insideH: border1("FFFFFF"),
      insideV: border1("FFFFFF")
    },
    look: { firstRow: true, lastRow: false, noHBand: false, noVBand: true },
    conditionals: {
      firstRow: { bold: true, color: "#FFFFFF", backgroundColor: "#4472C4" },
      band1Horz: { backgroundColor: "#D6E4F0" },
      band2Horz: { backgroundColor: "#B4C6E7" }
    }
  },
  {
    id: "ListTable3-Accent2",
    name: "List Table 3 Accent 2",
    tableBorders: {
      top: border1("ED7D31"),
      bottom: border1("ED7D31")
    },
    look: { firstRow: true, lastRow: false, noHBand: false, noVBand: true },
    conditionals: {
      firstRow: { bold: true, color: "#FFFFFF", backgroundColor: "#ED7D31" },
      band1Horz: { backgroundColor: "#FBE4D5" }
    }
  },
  {
    id: "ListTable4-Accent3",
    name: "List Table 4 Accent 3",
    tableBorders: {
      top: border1("A5A5A5"),
      bottom: border1("A5A5A5"),
      insideH: border1("A5A5A5")
    },
    look: { firstRow: true, lastRow: false, noHBand: false, noVBand: true },
    conditionals: {
      firstRow: { bold: true, color: "#FFFFFF", backgroundColor: "#A5A5A5" },
      band1Horz: { backgroundColor: "#EDEDED" }
    }
  },
  {
    id: "GridTable4-Accent5",
    name: "Grid Table 4 Accent 5",
    tableBorders: {
      top: border1("5B9BD5"),
      bottom: border1("5B9BD5"),
      left: border1("5B9BD5"),
      right: border1("5B9BD5"),
      insideH: border1("5B9BD5"),
      insideV: border1("5B9BD5")
    },
    look: { firstRow: true, lastRow: false, noHBand: false, noVBand: true },
    conditionals: {
      firstRow: { bold: true, color: "#FFFFFF", backgroundColor: "#5B9BD5" },
      band1Horz: { backgroundColor: "#DEEAF6" }
    }
  },
  {
    id: "GridTable4-Accent6",
    name: "Grid Table 4 Accent 6",
    tableBorders: {
      top: border1("70AD47"),
      bottom: border1("70AD47"),
      left: border1("70AD47"),
      right: border1("70AD47"),
      insideH: border1("70AD47"),
      insideV: border1("70AD47")
    },
    look: { firstRow: true, lastRow: false, noHBand: false, noVBand: true },
    conditionals: {
      firstRow: { bold: true, color: "#FFFFFF", backgroundColor: "#70AD47" },
      band1Horz: { backgroundColor: "#E2EFDA" }
    }
  }
];
const getBuiltinTableStyle = (styleId) => BUILTIN_STYLES.find((s) => s.id === styleId);

// src/components/ui/Tooltip.tsx
import { cloneElement, isValidElement } from "react";
function Tooltip({ content, children }) {
  const label = getTooltipLabel(content);
  if (!label || !isValidElement(children)) {
    return children;
  }
  return cloneElement(children, {
    "aria-label": children.props["aria-label"] ?? label,
    title: children.props.title ?? label
  });
}
function getTooltipLabel(content) {
  if (typeof content === "string") {
    return content;
  }
  if (typeof content === "number") {
    return content.toString();
  }
  return;
}

// src/components/useFolioComments.ts
import {
  useCallback as useCallback23,
  useEffect as useEffect15,
  useEffectEvent as useEffectEvent3,
  useLayoutEffect as useLayoutEffect11,
  useMemo as useMemo10,
  useRef as useRef18,
  useState as useState19,
  useSyncExternalStore as useSyncExternalStore6
} from "react";
import { cloneCommentsWithParagraphPropertySources } from "@stll/folio-core/docx/document-clone";
import {
  createCommentIdAllocator
} from "@stll/folio-core/prosemirror/commentIdAllocator";
import {
  commentRecordsOf,
  editCommentRecords,
  subscribeCommentRecords,
  syncCommentRecords
} from "@stll/folio-core/prosemirror/commentRecords";
import {
  COMMENT_ANCHOR_SELECTOR,
  commentAnchorIds
} from "@stll/folio-core/render-dom/commentAnchorAttributes";
import {
  readModel as readModel4
} from "@stll/folio-core/types/documentModel";
import { isValidHexId } from "@stll/folio-core/utils/hexId";
function sanitizeCommentParagraph(paragraph) {
  const paraIdValid = paragraph.paraId === undefined || isValidHexId(paragraph.paraId);
  const textIdValid = paragraph.textId === undefined || isValidHexId(paragraph.textId);
  if (paraIdValid && textIdValid) {
    return paragraph;
  }
  const { paraId, textId, ...rest } = paragraph;
  return {
    ...rest,
    ...paraIdValid && paraId !== undefined ? { paraId } : {},
    ...textIdValid && textId !== undefined ? { textId } : {}
  };
}
function sanitizeControlledComments(comments) {
  const sanitized = [];
  for (const comment of comments) {
    if (!Number.isFinite(comment.id)) {
      continue;
    }
    sanitized.push({
      ...comment,
      content: comment.content.map(sanitizeCommentParagraph)
    });
  }
  return sanitized;
}
const listOf = (records) => [...records];
function useFolioComments({
  doc,
  autoOpenReviewSidebar,
  anchorPositions,
  editorContentRef,
  commentsProp,
  onCommentsChange,
  committedComments,
  bodyView = null
}) {
  const [showCommentsSidebar, setShowCommentsSidebar] = useState19(false);
  const [visibleCommentAuthors, setVisibleCommentAuthors] = useState19(null);
  const [activeCommentId, setActiveCommentId] = useState19(null);
  const [internalComments, setInternalComments] = useState19([]);
  const sanitizedCommentsProp = useMemo10(() => commentsProp !== undefined ? sanitizeControlledComments(commentsProp) : undefined, [commentsProp]);
  const commentsMode = sanitizedCommentsProp === undefined ? "uncontrolled" : "controlled";
  const commentsModeRef = useRef18(commentsMode);
  useLayoutEffect11(() => {
    commentsModeRef.current = commentsMode;
  }, [commentsMode]);
  const isControlledComments = commentsMode === "controlled";
  const subscribeRecords = useCallback23((notify) => bodyView ? subscribeCommentRecords(bodyView, notify) : () => {
    return;
  }, [bodyView]);
  const readRecords = useCallback23(() => bodyView ? commentRecordsOf(bodyView.state) : null, [bodyView]);
  const recordsSnapshot = useSyncExternalStore6(subscribeRecords, readRecords, readRecords);
  const records = useMemo10(() => recordsSnapshot === null ? null : listOf(recordsSnapshot), [recordsSnapshot]);
  const comments = sanitizedCommentsProp ?? records ?? internalComments;
  const commentIdsRef = useRef18(null);
  const documentCommentIds = useCallback23(() => {
    const held = commentIdsRef.current;
    if (held?.doc === doc)
      return held.ids;
    const ids = createCommentIdAllocator();
    commentIdsRef.current = { doc, ids };
    return ids;
  }, [doc]);
  const documentCommentIdsRef = useRef18(documentCommentIds);
  useLayoutEffect11(() => {
    documentCommentIdsRef.current = documentCommentIds;
  }, [documentCommentIds]);
  useLayoutEffect11(() => {
    const ids = documentCommentIds();
    for (const { id } of doc?.package.document.comments ?? []) {
      ids.seedAbove(id);
    }
    for (const { id } of comments) {
      ids.seedAbove(id);
    }
  }, [comments, doc, documentCommentIds]);
  const commentsDirtyRef = useRef18(false);
  const getCommentsDirty = useCallback23(() => commentsDirtyRef.current, []);
  const setCommentsDirty = useCallback23((dirty) => {
    commentsDirtyRef.current = dirty;
  }, []);
  const commentsRef = useRef18(comments);
  useLayoutEffect11(() => {
    commentsRef.current = comments;
  }, [comments]);
  const readonlyCommentsRef = commentsRef;
  const onCommentsChangeRef = useRef18(onCommentsChange);
  useLayoutEffect11(() => {
    onCommentsChangeRef.current = onCommentsChange;
  }, [onCommentsChange]);
  const bodyViewRef = useRef18(bodyView);
  useLayoutEffect11(() => {
    bodyViewRef.current = bodyView;
  }, [bodyView]);
  useLayoutEffect11(() => {
    if (!bodyView)
      return;
    return subscribeCommentRecords(bodyView, (next, origin) => {
      if (next === null)
        return;
      const list = listOf(next);
      const ids = documentCommentIdsRef.current();
      for (const { id } of list)
        ids.seedAbove(id);
      if (commentsModeRef.current === "uncontrolled")
        commentsRef.current = list;
      if (origin === "sync")
        return;
      commentsDirtyRef.current = true;
      onCommentsChangeRef.current?.(list);
    });
  }, [bodyView]);
  const comparedRef = useRef18(null);
  useLayoutEffect11(() => {
    if (!bodyView || sanitizedCommentsProp === undefined || records === null) {
      comparedRef.current = null;
      return;
    }
    const compared = comparedRef.current;
    if (compared?.prop === sanitizedCommentsProp && compared.records === records)
      return;
    comparedRef.current = { prop: sanitizedCommentsProp, records };
    if (JSON.stringify(records) === JSON.stringify(sanitizedCommentsProp))
      return;
    const transaction = syncCommentRecords(bodyView.state, sanitizedCommentsProp);
    if (transaction)
      bodyView.dispatch(transaction);
  });
  const createComment2 = useCallback23((text, author, parentId) => {
    const commentIds = documentCommentIds();
    for (const { id } of doc?.package.document.comments ?? []) {
      commentIds.seedAbove(id);
    }
    for (const { id } of commentsRef.current) {
      commentIds.seedAbove(id);
    }
    return createComment({
      commentIds,
      text,
      author,
      ...parentId !== undefined && { parentId }
    });
  }, [doc, documentCommentIds]);
  const setComments = useCallback23((next) => {
    const resolved = typeof next === "function" ? next(commentsRef.current) : next;
    if (resolved === commentsRef.current) {
      return;
    }
    const view = bodyViewRef.current;
    if (view && commentRecordsOf(view.state) !== null) {
      const transaction = editCommentRecords(view.state, resolved);
      if (transaction)
        view.dispatch(transaction);
      return;
    }
    switch (commentsMode) {
      case "controlled":
        break;
      case "uncontrolled": {
        const ids = documentCommentIdsRef.current();
        for (const { id } of resolved) {
          ids.seedAbove(id);
        }
        commentsRef.current = resolved;
        setInternalComments(resolved);
        break;
      }
      default: {
        const unreachable = commentsMode;
        return unreachable;
      }
    }
    onCommentsChangeRef.current?.(resolved);
  }, [commentsMode]);
  const [isAddingComment, setIsAddingComment] = useState19(false);
  const [commentSelectionRange, setCommentSelectionRange] = useEqualState(null);
  const [addCommentYPosition, setAddCommentYPosition] = useState19(null);
  const [floatingCommentBtn, setFloatingCommentBtn] = useEqualState(null);
  const [commentsLoaded, setCommentsLoaded] = useState19(false);
  const [loadedCommentsNotification, setLoadedCommentsNotification] = useState19(null);
  const resetLoadedComments = useCallback23(() => setCommentsLoaded(false), []);
  const resetComments = useCallback23(() => {
    commentsRef.current = [];
    setInternalComments([]);
  }, []);
  const bodyComments = committedComments ?? (doc && readModel4(doc).package.document.comments);
  if (!commentsLoaded && !(committedComments == null && isControlledComments) && bodyComments && bodyComments.length > 0) {
    setCommentsLoaded(true);
    if (committedComments == null && !isControlledComments && doc?.package.document.comments) {
      const loadedComments = cloneCommentsWithParagraphPropertySources(doc.package.document.comments);
      setInternalComments(loadedComments);
      setLoadedCommentsNotification({ comments: loadedComments });
    }
    setVisibleCommentAuthors(null);
    setActiveCommentId(null);
    if (autoOpenReviewSidebar && countOpenCommentThreads(bodyComments) > 0) {
      setShowCommentsSidebar(true);
    }
  }
  const notifyLoadedComments = useEffectEvent3((loaded) => onCommentsChange?.(loaded));
  const lastLoadedNotificationRef = useRef18(null);
  useEffect15(() => {
    if (loadedCommentsNotification === null || lastLoadedNotificationRef.current === loadedCommentsNotification)
      return;
    lastLoadedNotificationRef.current = loadedCommentsNotification;
    notifyLoadedComments(loadedCommentsNotification.comments);
  }, [loadedCommentsNotification]);
  const listedComments = committedComments ?? comments;
  const commentAuthors = useMemo10(() => {
    const seen = new Set;
    const authors = [];
    for (const comment of listedComments) {
      const commentAuthor = getCommentAuthorKey(comment.author);
      if (!seen.has(commentAuthor)) {
        seen.add(commentAuthor);
        authors.push(commentAuthor);
      }
    }
    return authors;
  }, [listedComments]);
  const visibleCommentAuthorSet = useMemo10(() => visibleCommentAuthors ?? new Set(commentAuthors), [visibleCommentAuthors, commentAuthors]);
  const visibleCommentIds = useMemo10(() => {
    const ids = new Set([PENDING_COMMENT_ID]);
    for (const comment of listedComments) {
      if (visibleCommentAuthorSet.has(getCommentAuthorKey(comment.author))) {
        ids.add(comment.id);
      }
    }
    return ids;
  }, [listedComments, visibleCommentAuthorSet]);
  const visibleComments = useMemo10(() => {
    const visibleRootIds = new Set;
    for (const comment of listedComments) {
      const parentId = getCommentParentId2(comment);
      if (parentId === null || parentId === undefined || !visibleCommentIds.has(comment.id)) {
        continue;
      }
      visibleRootIds.add(parentId);
    }
    return listedComments.filter((comment) => {
      const parentId = getCommentParentId2(comment);
      if (parentId !== null && parentId !== undefined) {
        return visibleCommentIds.has(comment.id);
      }
      return visibleCommentIds.has(comment.id) || visibleRootIds.has(comment.id);
    });
  }, [listedComments, visibleCommentIds]);
  const activeCommentVisible = activeCommentId !== null && visibleCommentIds.has(activeCommentId);
  if (activeCommentId !== null && !activeCommentVisible) {
    setActiveCommentId(null);
  }
  const syncCommentHighlightStyles = useCallback23(() => {
    const root = editorContentRef.current;
    if (!root) {
      return;
    }
    const nodes = root.querySelectorAll(`.layout-run-text${COMMENT_ANCHOR_SELECTOR}`);
    for (const node of nodes) {
      const commentIds = commentAnchorIds(node).map((id) => Number.parseInt(id, 10));
      const isVisible = commentIds.some((commentId) => commentId === PENDING_COMMENT_ID || visibleCommentIds.has(commentId));
      if (!isVisible) {
        node.style.backgroundColor = "transparent";
        node.style.borderBottom = "2px solid transparent";
        node.style.boxShadow = "none";
        delete node.dataset["activeComment"];
        continue;
      }
      if (activeCommentId !== null && commentIds.includes(activeCommentId)) {
        node.style.backgroundColor = "var(--doc-comment-active-bg, rgba(255, 212, 0, 0.22))";
        node.style.borderBottom = "1px solid var(--doc-comment-active-border, rgba(180, 130, 0, 0.62))";
        node.style.boxShadow = "none";
        node.dataset["activeComment"] = "true";
        continue;
      }
      node.style.backgroundColor = "var(--doc-comment-bg, rgba(255, 212, 0, 0.08))";
      node.style.borderBottom = "1px solid var(--doc-comment-border, rgba(180, 130, 0, 0.24))";
      node.style.boxShadow = "none";
      delete node.dataset["activeComment"];
    }
  }, [visibleCommentIds, activeCommentId, editorContentRef]);
  const highlightLayoutCommit = useEffectEvent3((_positions, sync) => sync());
  useLayoutEffect11(() => {
    highlightLayoutCommit(anchorPositions, syncCommentHighlightStyles);
  }, [syncCommentHighlightStyles, anchorPositions]);
  const scheduleHighlightCommit = useEffectEvent3((_comments, sync) => {
    sync();
    let secondFrame = null;
    const firstFrame = requestAnimationFrame(() => {
      sync();
      secondFrame = requestAnimationFrame(sync);
    });
    const timeout = setTimeout(sync, 120);
    return () => {
      cancelAnimationFrame(firstFrame);
      if (secondFrame !== null) {
        cancelAnimationFrame(secondFrame);
      }
      clearTimeout(timeout);
    };
  });
  useEffect15(() => scheduleHighlightCommit(comments, syncCommentHighlightStyles), [comments, syncCommentHighlightStyles]);
  return {
    comments,
    setComments,
    createComment: createComment2,
    isControlledComments,
    commentsRef: readonlyCommentsRef,
    getCommentsDirty,
    setCommentsDirty,
    resetLoadedComments,
    resetComments,
    showCommentsSidebar,
    setShowCommentsSidebar,
    setVisibleCommentAuthors,
    activeCommentId,
    setActiveCommentId,
    isAddingComment,
    setIsAddingComment,
    commentSelectionRange,
    setCommentSelectionRange,
    addCommentYPosition,
    setAddCommentYPosition,
    floatingCommentBtn,
    setFloatingCommentBtn,
    commentAuthors,
    visibleCommentAuthorSet,
    visibleComments,
    syncCommentHighlightStyles
  };
}

// src/components/DocxEditor.tsx
import { jsx as jsx16, jsxs as jsxs12 } from "react/jsx-runtime";
const NO_HEADINGS = [];
const HorizontalRuler = lazy3(() => import("./chunk-52j1wkqp.js").then(({ HorizontalRuler: Ruler }) => ({
  default: Ruler
})));
const VerticalRuler = lazy3(() => import("./chunk-gvvpn087.js").then(({ VerticalRuler: Ruler }) => ({
  default: Ruler
})));
const horizontalRulerPlaceholder = /* @__PURE__ */ jsx16("div", {
  "aria-hidden": "true",
  style: { height: HORIZONTAL_RULER_HEIGHT_PX }
});
const CommentsSidebar = lazy3(() => import("./chunk-2x620pk7.js").then((m) => ({
  default: m.CommentsSidebar
})));
const TextContextMenu = lazy3(() => import("./chunk-sn49hhhf.js").then((m) => ({
  default: m.TextContextMenu
})));
const DocxEditorToolbar = lazy3(() => import("./chunk-w3hgm41c.js").then((m) => ({
  default: m.DocxEditorToolbar
})));
const toolbarPlaceholder = /* @__PURE__ */ jsx16("div", {
  "aria-hidden": "true",
  className: "h-12 w-full border-b border-[var(--doc-border)] bg-[var(--doc-page)]"
});
const ContentControlWidgetsOverlay = lazy3(() => import("./chunk-f7benc1y.js").then((m) => ({
  default: m.ContentControlWidgetsOverlay
})));
const DISPLAY_MODE_LABEL_KEYS = {
  "all-markup": "markupView.allMarkup",
  "simple-markup": "markupView.simple",
  "no-markup": "markupView.noMarkup",
  original: "markupView.original"
};
function isDisplayMode(value) {
  return typeof value === "string" && DISPLAY_MODES.some((mode) => mode === value);
}
function buildImagePropertiesData(ctx) {
  if (!ctx) {
    return;
  }
  const data = {};
  if (ctx.alt != null) {
    data.alt = ctx.alt;
  }
  if (ctx.borderWidth != null) {
    data.borderWidth = ctx.borderWidth;
  }
  if (ctx.borderColor != null) {
    data.borderColor = ctx.borderColor;
  }
  if (ctx.borderStyle != null) {
    data.borderStyle = ctx.borderStyle;
  }
  return data;
}
const EMPTY_SELECTION_FORMATTING = {};
function areTableContextsEqual(a, b) {
  if (a === b) {
    return true;
  }
  if (!a || !b) {
    return false;
  }
  return a.isInTable === b.isInTable && a.table?.attrs === b.table?.attrs && a.tablePos === b.tablePos && a.rowIndex === b.rowIndex && a.columnIndex === b.columnIndex && a.rowCount === b.rowCount && a.columnCount === b.columnCount && a.hasMultiCellSelection === b.hasMultiCellSelection && a.canSplitCell === b.canSplitCell && a.cellBorderColor === b.cellBorderColor && a.cellBackgroundColor === b.cellBackgroundColor;
}
function areImageContextsEqual(a, b) {
  if (a === b) {
    return true;
  }
  if (!a || !b) {
    return false;
  }
  return a.pos === b.pos && a.wrapType === b.wrapType && a.displayMode === b.displayMode && a.cssFloat === b.cssFloat && a.transform === b.transform && a.alt === b.alt && a.borderWidth === b.borderWidth && a.borderColor === b.borderColor && a.borderStyle === b.borderStyle;
}
function areActiveTrackedChangesEqual(a, b) {
  if (a === b) {
    return true;
  }
  if (!a || !b) {
    return false;
  }
  return a.type === b.type && a.author === b.author && a.date === b.date && a.heldByLock.accept === b.heldByLock.accept && a.heldByLock.reject === b.heldByLock.reject;
}
const assignRef = (ref, value) => {
  ref.current = value;
};
const createCallbackSlot = (initial) => {
  let callback = initial;
  return {
    commit: (next) => {
      callback = next;
    },
    invoke: (...args) => callback?.(...args)
  };
};
const createRequiredCallbackSlot = (initial) => {
  let callback = initial;
  return {
    commit: (next) => {
      callback = next;
    },
    invoke: (...args) => callback(...args)
  };
};
const createPagedEditorBinding = () => {
  let editor = null;
  return {
    attach: (next) => {
      editor = next;
    },
    getCanonicalApi: () => editor?.getEditor() ?? null,
    getHfView: (rId) => editor?.getHfView(rId) ?? null
  };
};
const DocxEditorComponent = forwardRef6(function DocxEditor({
  accessibleName,
  documentBuffer,
  password,
  document: initialDocument,
  onSave,
  author = "User",
  onChange,
  onFindResultChange,
  onSelectionChange,
  onSelectionTextChange,
  onError,
  onFontsLoaded: onFontsLoadedCallback,
  fontFamilies,
  fonts,
  theme,
  showToolbar = true,
  showZoomControl = true,
  showReviewControls = true,
  showHeaderFooterEditing = true,
  pageRenderer,
  showMarginGuides = false,
  marginGuideColor,
  showRuler: showRulerProp = false,
  rulerUnit = "inch",
  initialZoom = 1,
  enableWheelZoom = true,
  keyboardShortcuts = DEFAULT_KEYBOARD_SHORTCUT_SCOPE2,
  hostShortcuts: hostShortcutsProp,
  readOnly: readOnlyProp = false,
  reviewDisplayMode,
  showCommentHighlights = true,
  autoOpenReviewSidebar = true,
  components,
  toolbarExtra,
  className = "",
  style,
  placeholder,
  loadingIndicator,
  preserveDocumentWhileLoading = false,
  initialScrollTop,
  onScrollTopChange,
  onPagesChange,
  onCommentsShownChange,
  showOutline: showOutlineProp = true,
  outlineDepth: outlineDepthProp,
  onOutlineDepthChange,
  onPrint,
  onInsertImage,
  onInsertTable,
  showTableInsert = true,
  onInsertPageBreak,
  onInsertTOC,
  onCopy,
  onCut,
  onPaste,
  mode: modeProp,
  onModeChange,
  onReadonlyEditAttempt,
  onCompatibilityChange,
  onEditorViewReady,
  onCanonicalHistory,
  onCanonicalHistoryDrop,
  onCanonicalPasteWarnings,
  anonymizationTerms,
  onAnonymizationMatchesChange,
  onAnonymizationTermClick,
  derivedFields,
  onAutocompleteChange,
  selectedAnonymizationCanonical = null,
  anonymizationSelectionSeq,
  showTemplateDirectives = false,
  onSlashMenuChange,
  onSlashMenuKeyAction,
  customContextMenuItems,
  onCustomContextAction,
  comments: commentsProp,
  onCommentsChange,
  collaboration,
  plugins,
  featureFlags,
  onSelectiveSaveTripwire
}, ref) {
  const canonicalRoom = collaboration;
  const pagedEditorRef = useRef19(null);
  const [pagedEditorBinding] = useState20(createPagedEditorBinding);
  const scrollContainerRef = useRef19(null);
  const initialScrollRef = useRef19({ status: "waiting" });
  const t = useTranslations7("folio");
  const [outlineDepthState, setOutlineDepthState] = useState20(DEFAULT_OUTLINE_DEPTH);
  const outlineDepth = outlineDepthProp ?? outlineDepthState;
  const handleOutlineDepthChange = useCallback24((depth) => {
    if (outlineDepthProp === undefined)
      setOutlineDepthState(depth);
    onOutlineDepthChange?.(depth);
  }, [onOutlineDepthChange, outlineDepthProp]);
  useEffect16(() => {
    const onClipboardReadError = () => {
      toast(t("clipboardReadFailed"));
    };
    document.addEventListener(CLIPBOARD_READ_ERROR_EVENT, onClipboardReadError);
    return () => {
      document.removeEventListener(CLIPBOARD_READ_ERROR_EVENT, onClipboardReadError);
    };
  }, [t]);
  const [state, setState] = useState20({
    documentLoad: documentBuffer ? { status: "loading" } : { status: "ready" },
    selectionFormatting: {},
    paragraphIndentLeft: 0,
    paragraphIndentRight: 0,
    paragraphFirstLineIndent: 0,
    paragraphHangingIndent: false,
    paragraphTabs: null,
    pmTableContext: null,
    pmImageContext: null,
    activeTrackedChange: null
  });
  const [tablePropsOpen, setTablePropsOpen] = useState20(false);
  const [footnotePropsOpen, setFootnotePropsOpen] = useState20(false);
  const [showInsertSymbol, setShowInsertSymbol] = useState20(false);
  const [numberingValueDialogOpen, setNumberingValueDialogOpen] = useState20(false);
  const [rulerVisible, setRulerVisible] = useState20(showRulerProp);
  const toggleRuler = useCallback24(() => setRulerVisible((visible) => !visible), []);
  const [showOutline, setShowOutline] = useState20(showOutlineProp);
  const [outlineHeadings, setHeadingInfos] = useEqualState([]);
  const [, setTrackedChangeEntries] = useEqualState([]);
  const trackedChangesRef = useRef19([]);
  const setTrackedChanges = useCallback24((entries) => {
    trackedChangesRef.current = entries;
    setTrackedChangeEntries(entries);
  }, [setTrackedChangeEntries]);
  const [anchorPositions, setAnchorPositions] = useEqualState(EMPTY_ANCHOR_POSITIONS);
  const {
    editingMode,
    readOnly,
    readOnlyReason,
    trackChangesOn,
    toggleTrackChanges,
    displayMode,
    setDisplayMode
  } = useEditorMode({
    modeProp,
    onModeChange,
    readOnlyProp,
    ...reviewDisplayMode === undefined ? {} : { reviewDisplayMode }
  });
  const syncCanonicalMode = useCallback24(() => {
    pagedEditorRef.current?.getEditor().setCanonicalMode(editingMode === "suggesting" ? { type: "suggesting", author } : { type: "editing" });
  }, [editingMode, author]);
  useEffect16(() => {
    syncCanonicalMode();
  }, [syncCanonicalMode]);
  const extractTrackedChangesTimerRef = useRef19(null);
  const extractTrackedChanges = useCallback24(() => {
    const view = pagedEditorRef.current?.getView();
    if (!view) {
      return;
    }
    const { doc, schema } = view.state;
    const insertionType = schema.marks["insertion"];
    const deletionType = schema.marks["deletion"];
    if (!insertionType && !deletionType) {
      return;
    }
    const raw = [];
    doc.descendants((node, pos) => {
      if (!node.isText) {
        return;
      }
      for (const mark of node.marks) {
        if (mark.type === insertionType || mark.type === deletionType) {
          const entry = {
            type: mark.type === insertionType ? "insertion" : "deletion",
            text: node.text || "",
            author: mark.attrs["author"] || "",
            from: pos,
            to: pos + node.nodeSize,
            revisionId: mark.attrs["revisionId"]
          };
          if (mark.attrs["date"]) {
            entry.date = mark.attrs["date"];
          }
          raw.push(entry);
        }
      }
    });
    const merged = [];
    for (const entry of raw) {
      const last = merged.at(-1);
      if (last && last.revisionId === entry.revisionId && last.type === entry.type && last.to === entry.from) {
        last.text += entry.text;
        last.to = entry.to;
      } else {
        merged.push({ ...entry });
      }
    }
    setTrackedChanges(merged);
  }, [setTrackedChanges]);
  useEffect16(() => () => {
    if (extractTrackedChangesTimerRef.current) {
      clearTimeout(extractTrackedChangesTimerRef.current);
    }
  }, []);
  const [previousShowOutlineProp, setPreviousShowOutlineProp] = useState20(showOutlineProp);
  if (previousShowOutlineProp !== showOutlineProp) {
    setPreviousShowOutlineProp(showOutlineProp);
    setShowOutline(showOutlineProp);
  }
  const [hostShortcuts] = useState20(() => hostShortcutsProp ?? []);
  const historyShortcuts = historyShortcutOwner(hostShortcuts);
  const history = useDocumentHistory(initialDocument || null, {
    maxEntries: 100,
    groupingInterval: 500,
    enableKeyboardShortcuts: false
  });
  const refuseSectionChangeBeforeReady = useCallback24(() => {
    const error = new CanonicalSessionRefusalError2({
      ground: { condition: CANONICAL_CONDITION.notReady },
      message: "The editor is not ready for section changes."
    });
    toast(canonicalRefusalNotice(error.ground, t));
    onError?.(error);
  }, [onError, t]);
  const extensionManager = useMemo11(() => {
    const mgr = new ExtensionManager(createStarterKit({ historyShortcuts }));
    mgr.buildSchema();
    mgr.initializeRuntime();
    return mgr;
  }, [historyShortcuts]);
  const aiSuggestionPlugin = useMemo11(() => createAISuggestionDecorationsPlugin(), []);
  const aiCitationPlugin = useMemo11(() => createAICitationDecorationsPlugin(), []);
  const templateDirectivesPlugin = useMemo11(() => createTemplateDirectivesPlugin(), []);
  const [slashChangeCallback] = useState20(() => createCallbackSlot(onSlashMenuChange));
  const [slashKeyCallback] = useState20(() => createCallbackSlot(onSlashMenuKeyAction));
  useLayoutEffect12(() => {
    slashChangeCallback.commit(onSlashMenuChange);
    slashKeyCallback.commit(onSlashMenuKeyAction);
  });
  const [templateSlashMenu] = useState20(() => templateSlashMenuPlugin({
    onChange: slashChangeCallback.invoke,
    onKeyAction: (action) => slashKeyCallback.invoke(action) ?? false
  }));
  const templatePreviewPlugin = useMemo11(() => createTemplatePreviewValuesPlugin(), []);
  const [hostPlugins] = useState20(() => plugins ?? []);
  const editorPlugins = useMemo11(() => [
    ...hostPlugins,
    aiSuggestionPlugin,
    aiCitationPlugin,
    ...showTemplateDirectives ? [templateDirectivesPlugin, templateSlashMenu] : [],
    templatePreviewPlugin
  ], [
    hostPlugins,
    aiSuggestionPlugin,
    aiCitationPlugin,
    showTemplateDirectives,
    templateDirectivesPlugin,
    templateSlashMenu,
    templatePreviewPlugin
  ]);
  const lastReportedViewRef = useRef19(null);
  const reportEditorViewReady = useCallback24((view) => {
    if (!onEditorViewReady) {
      return;
    }
    if (lastReportedViewRef.current === view) {
      return;
    }
    lastReportedViewRef.current = view;
    if (view && initialScrollTop !== undefined) {
      const initialScroll = initialScrollRef.current;
      switch (initialScroll.status) {
        case "scheduled":
          initialScroll.cancel();
          scrollEditorTo3(scrollContainerRef.current, {
            top: initialScrollTop,
            behavior: "instant"
          });
          assignRef(initialScrollRef, { status: "applied" });
          break;
        case "waiting":
          scrollEditorTo3(scrollContainerRef.current, {
            top: initialScrollTop,
            behavior: "instant"
          });
          assignRef(initialScrollRef, { status: "applied" });
          break;
        case "applied":
          break;
        default: {
          const exhaustive = initialScroll;
          return exhaustive;
        }
      }
    }
    onEditorViewReady(view);
  }, [onEditorViewReady, initialScrollTop]);
  useLayoutEffect12(() => {
    if (!onEditorViewReady) {
      return;
    }
    const view = history.state ? pagedEditorRef.current?.getView() ?? null : null;
    reportEditorViewReady(view);
  }, [onEditorViewReady, reportEditorViewReady, history.state]);
  useEffect16(() => {
    if (!onEditorViewReady) {
      return;
    }
    return () => {
      reportEditorViewReady(null);
    };
  }, [onEditorViewReady, reportEditorViewReady]);
  const [bodyViewEpoch, setBodyViewEpoch] = useState20(0);
  const [bodyEditorView, setBodyEditorView] = useState20(null);
  const handleBodyViewReady = useCallback24((view) => {
    if (view) {
      syncCanonicalMode();
      const model = pagedEditorRef.current?.readDocumentModel();
      if (model && model !== history.state) {
        history.reset(model);
      }
    }
    reportEditorViewReady(view);
    setBodyEditorView(view);
    setBodyViewEpoch((epoch) => epoch + 1);
  }, [history, reportEditorViewReady, syncCanonicalMode]);
  useEffect16(() => {
    const pagedEditor = pagedEditorRef.current;
    if (!showOutline || bodyViewEpoch === 0 || !pagedEditor) {
      return;
    }
    let collectedDoc = null;
    let collected = [];
    const refresh = (layout) => {
      const view = pagedEditor.getView();
      if (!view) {
        return;
      }
      if (view.state.doc !== collectedDoc) {
        collectedDoc = view.state.doc;
        collected = collectHeadings(view.state.doc, getDocumentBuiltInStyles(view.state));
      }
      setHeadingInfos((previous) => resolveOutlineHeadings({ collected, layout, previous }));
    };
    refresh(pagedEditor.getLayout());
    return pagedEditor.getEditor().on("layoutComplete", refresh);
  }, [showOutline, bodyViewEpoch, setHeadingInfos]);
  const [editorController, setEditorController] = useState20(null);
  const attachPagedEditor = useCallback24((editor) => {
    assignRef(pagedEditorRef, editor);
    pagedEditorBinding.attach(editor);
    if (editor) {
      setEditorController(editor.getEditor());
      return;
    }
    queueMicrotask(() => {
      if (pagedEditorRef.current === null)
        setEditorController(null);
    });
  }, [pagedEditorBinding]);
  const hfEditorRef = useRef19(null);
  const containerRef = useRef19(null);
  const shortcutRoots = useMemo11(() => [containerRef], []);
  const lastSelectionRef = useRef19(null);
  const imageInputRef = useRef19(null);
  const editorContentRef = useRef19(null);
  const [editorContentElement, setEditorContentElement] = useState20(null);
  const attachEditorContent = useCallback24((element) => {
    assignRef(editorContentRef, element);
    setEditorContentElement(element);
  }, []);
  const [scrollContainer, setScrollContainer] = useState20(null);
  const attachScrollContainer = useCallback24((element) => {
    assignRef(scrollContainerRef, element);
    setScrollContainer(element);
  }, []);
  const [widestLaidOutPageWidth, setWidestLaidOutPageWidth] = useState20(null);
  const hasDocument = history.state !== null;
  useEffect16(() => {
    const pagedEditor = pagedEditorRef.current;
    if (!pagedEditor || !hasDocument || state.documentLoad.status !== "ready" && !preserveDocumentWhileLoading) {
      setWidestLaidOutPageWidth(null);
      return;
    }
    const updatePageWidth = () => {
      const pages = pagedEditor.getLayout()?.pages;
      if (!pages) {
        setWidestLaidOutPageWidth(null);
        return;
      }
      let width = 0;
      for (const page of pages) {
        width = Math.max(width, page.size.w);
      }
      setWidestLaidOutPageWidth(width);
    };
    updatePageWidth();
    return pagedEditor.getEditor().on("layoutComplete", updatePageWidth);
  }, [state.documentLoad.status, hasDocument, preserveDocumentWhileLoading]);
  const [formatPainterMode, setFormatPainterModeState] = useState20("off");
  const formatPainterModeRef = useRef19("off");
  const capturedFormatMarksRef = useRef19(null);
  const setFormatPainterMode = useCallback24((next) => {
    formatPainterModeRef.current = next;
    setFormatPainterModeState(next);
  }, []);
  const {
    contextMenu,
    openMenu: openContextMenu,
    closeMenu: closeContextMenu
  } = useContextMenu({ pagedEditorRef });
  const resetFindResultRef = useRef19(null);
  const historyStateRef = useRef19(history.state);
  useLayoutEffect12(() => {
    historyStateRef.current = history.state;
  });
  const borderSpecRef = useRef19({
    style: "single",
    size: 4,
    color: { rgb: "000000" }
  });
  const canonicalCommentApi = history.state ? editorController : null;
  const canonicalCommentsVersion = canonicalCommentApi?.getCanonicalCommittedVersion() ?? null;
  const canonicalComments = useMemo11(() => canonicalCommentsVersion === null ? null : canonicalCommentApi?.getCanonicalComments() ?? null, [canonicalCommentApi, canonicalCommentsVersion]);
  const canonicalCommentsSerialized = useMemo11(() => canonicalComments === null ? null : JSON.stringify(canonicalComments), [canonicalComments]);
  const canonicalCommentsSnapshotRef = useRef19(canonicalCommentsSerialized);
  const lastControlledCommentsRef = useRef19(undefined);
  const {
    comments: legacyComments,
    createComment,
    commentsRef,
    getCommentsDirty,
    setCommentsDirty,
    resetLoadedComments,
    resetComments,
    showCommentsSidebar,
    setShowCommentsSidebar,
    setVisibleCommentAuthors,
    activeCommentId,
    setActiveCommentId,
    isAddingComment,
    setIsAddingComment,
    commentSelectionRange,
    setCommentSelectionRange,
    addCommentYPosition,
    setAddCommentYPosition,
    floatingCommentBtn,
    setFloatingCommentBtn,
    commentAuthors,
    visibleCommentAuthorSet,
    visibleComments,
    syncCommentHighlightStyles
  } = useFolioComments({
    doc: canonicalComments === null ? history.state : null,
    autoOpenReviewSidebar,
    anchorPositions,
    editorContentRef,
    commentsProp,
    onCommentsChange,
    committedComments: canonicalComments,
    bodyView: bodyEditorView
  });
  const comments = canonicalComments ?? legacyComments;
  const pendingSuggestionRegistryRef = useRef19(new FolioPendingSuggestionRegistry);
  const styleResolverCacheRef = useRef19(null);
  const getCachedStyleResolver = useCallback24((styles) => {
    const cached = styleResolverCacheRef.current;
    if (cached && cached.styles === styles) {
      return cached.resolver;
    }
    const resolver = createStyleResolver(styles);
    styleResolverCacheRef.current = { styles, resolver };
    return resolver;
  }, []);
  const {
    zoom,
    isInitialFitPending,
    zoomRef,
    setZoomWithViewportAnchor,
    scrollPageInfo,
    handlePagesLayout
  } = useZoomAndPageInfo({
    onPagesChange,
    scrollContainerRef,
    scrollContainer,
    pagedEditorRef,
    editorController,
    initialZoom
  });
  useWheelZoom({
    containerRef: scrollContainerRef,
    enabled: enableWheelZoom,
    getCurrentZoom: () => zoomRef.current,
    onZoomChange: setZoomWithViewportAnchor,
    keyboardShortcuts: "none"
  });
  const [bodyHistoryAvailability, setBodyHistoryAvailability] = useEqualState({
    canRedo: false,
    canUndo: false
  });
  const [activeNoteStory, setActiveNoteStory] = useState20(null);
  const canEditHeaderFooter = showHeaderFooterEditing;
  const getCanonicalApi = pagedEditorBinding.getCanonicalApi;
  const pushDocument = useCallback24((document2) => {
    history.push(document2);
    return document2;
  }, [history]);
  const refreshBodyHistoryAvailability = useCallback24(() => {
    const canUndo = pagedEditorRef.current?.canUndo() ?? false;
    const canRedo = pagedEditorRef.current?.canRedo() ?? false;
    setBodyHistoryAvailability((prev) => prev.canUndo === canUndo && prev.canRedo === canRedo ? prev : { canUndo, canRedo });
  }, [setBodyHistoryAvailability]);
  const {
    hfEditPosition,
    setHfEditPosition,
    hfEditIsFirstPage,
    headerContent,
    footerContent,
    firstPageHeaderContent,
    firstPageFooterContent,
    activeHeaderRId,
    activeFooterRId,
    activeFirstHeaderRId,
    activeFirstFooterRId,
    hasTitlePg,
    effectiveSectionProperties,
    handleHeaderFooterDoubleClick,
    handleBodyClick,
    handleRemoveHeaderFooter
  } = useHeaderFooterEditor({ history, getCanonicalApi });
  useLayoutEffect12(() => {
    if (readOnly && hfEditPosition)
      handleBodyClick();
  }, [readOnly, hfEditPosition, handleBodyClick]);
  let activeHfRId = hfEditIsFirstPage ? activeFirstFooterRId : activeFooterRId;
  if (hfEditPosition === "header") {
    activeHfRId = hfEditIsFirstPage ? activeFirstHeaderRId : activeHeaderRId;
  }
  const visibleOutlineHeadings = useMemo11(() => filterHeadingsByDepth(outlineHeadings, outlineDepth), [outlineDepth, outlineHeadings]);
  const {
    rowRef: attachPanelsRow,
    layout: panelLayout,
    overlay: panelOverlay,
    setOverlay: setPanelOverlay,
    layoutWithCommentsOpen
  } = usePanelLayout({
    pageWidth: (widestLaidOutPageWidth ?? getPageSize2(effectiveSectionProperties).w) * zoom,
    outline: showOutline && outlineHeadings.length > 1 ? "available" : "absent",
    comments: showCommentsSidebar ? "open" : "closed",
    scrollContainer
  });
  const commentsSurface = (() => {
    if (panelLayout.comments === "column")
      return "column";
    if (panelLayout.comments === "drawer" && panelOverlay === "comments")
      return "drawer";
    return null;
  })();
  const { activeId: activeHeadingId, markJumped: markHeadingJumped } = useActiveHeading(scrollContainer, panelLayout.outline === "none" ? NO_HEADINGS : visibleOutlineHeadings);
  const closePanelOverlay = useCallback24(() => setPanelOverlay("none"), [setPanelOverlay]);
  const toggleOutlineOverlay = useCallback24(() => setPanelOverlay(panelOverlay === "outline" ? "none" : "outline"), [panelOverlay, setPanelOverlay]);
  const readActiveEditorStory = useCallback24(() => {
    const bodyView = pagedEditorRef.current?.getView() ?? null;
    return resolveActiveEditorStory2({
      bodyView,
      headerFooterView: hfEditPosition && hfEditorRef.current ? hfEditorRef.current.getView() : null,
      noteView: activeNoteStory ? pagedEditorRef.current?.getActiveView() ?? null : null
    });
  }, [activeNoteStory, hfEditPosition]);
  const [activeStoryCallback] = useState20(() => createRequiredCallbackSlot(() => resolveActiveEditorStory2({
    bodyView: null,
    headerFooterView: null,
    noteView: null
  })));
  useLayoutEffect12(() => {
    activeStoryCallback.commit(readActiveEditorStory);
  });
  const getActiveEditorStory = activeStoryCallback.invoke;
  const getActiveEditorView = useCallback24(() => getActiveEditorStory().view, [getActiveEditorStory]);
  const readStoryReviewLocks = useCallback24((activeStory, { from, to }) => {
    if (!activeStory.view)
      return;
    let story = OP_STORIES.MAIN;
    if (activeStory.type === "note") {
      if (!activeNoteStory)
        return;
      story = { kind: activeNoteStory.kind, id: activeNoteStory.noteId };
    } else if (activeStory.type === "headerFooter") {
      if (!hfEditPosition || !activeHfRId)
        return;
      story = { kind: hfEditPosition, rId: activeHfRId };
    }
    const held = canonicalReviewHeldRevisionIds({
      editor: getCanonicalApi(),
      state: activeStory.view.state,
      story,
      target: { type: "range", from, to }
    });
    return { accept: held.accept.size > 0, reject: held.reject.size > 0 };
  }, [activeHfRId, activeNoteStory, getCanonicalApi, hfEditPosition]);
  const focusCurrentEditor = useCallback24(() => {
    if (getActiveEditorStory().type === "headerFooter" && hfEditorRef.current) {
      hfEditorRef.current.focus();
    } else {
      pagedEditorRef.current?.focus();
    }
  }, [getActiveEditorStory]);
  const [focusCallback] = useState20(() => createRequiredCallbackSlot(() => {}));
  useLayoutEffect12(() => {
    focusCallback.commit(focusCurrentEditor);
  });
  const focusActiveEditor = focusCallback.invoke;
  const undoActiveEditor = useCallback24(() => {
    pagedEditorRef.current?.undo();
    requestAnimationFrame(refreshBodyHistoryAvailability);
  }, [refreshBodyHistoryAvailability]);
  const redoActiveEditor = useCallback24(() => {
    pagedEditorRef.current?.redo();
    requestAnimationFrame(refreshBodyHistoryAvailability);
  }, [refreshBodyHistoryAvailability]);
  const handleActiveNoteStoryChange = useCallback24((story) => {
    setActiveNoteStory(story);
    requestAnimationFrame(refreshBodyHistoryAvailability);
    if (story && hfEditPosition) {
      handleBodyClick();
    }
  }, [handleBodyClick, hfEditPosition, refreshBodyHistoryAvailability]);
  const handleHeaderFooterStoryOpen = useCallback24((position, pageNumber) => {
    pagedEditorRef.current?.closeNoteStory();
    handleHeaderFooterDoubleClick(position, pageNumber);
  }, [handleHeaderFooterDoubleClick]);
  const findReplace = useFindReplace();
  const { openFind, openReplace } = findReplace;
  const [showPageSetup, setShowPageSetup] = useState20(false);
  const {
    hyperlinkPopupData,
    handleHyperlinkClick,
    handleHyperlinkPopupNavigate,
    handleHyperlinkPopupCopy,
    handleHyperlinkPopupEdit,
    handleHyperlinkPopupRemove,
    handleHyperlinkPopupClose
  } = useHyperlinkHandlers({
    getActiveEditorView,
    focusActiveEditor
  });
  const {
    imagePositionOpen,
    setImagePositionOpen,
    imagePropsOpen,
    setImagePropsOpen,
    handleImageFileChange,
    handleImageWrapType,
    handleImageTransform,
    handleApplyImagePosition,
    handleOpenImageProperties,
    handleApplyImageProperties
  } = useImageHandlers({
    getActiveEditorView,
    focusActiveEditor,
    pmImageContext: state.pmImageContext,
    onError
  });
  const builtChangeNotifyRef = useRef19(null);
  const onChangeRef = useRef19(onChange);
  useLayoutEffect12(() => {
    onChangeRef.current = onChange;
  }, [onChange]);
  const cancelBuiltChangeNotification = useCallback24(() => {
    if (builtChangeNotifyRef.current === null)
      return;
    window.clearTimeout(builtChangeNotifyRef.current);
    builtChangeNotifyRef.current = null;
  }, []);
  useEffect16(() => cancelBuiltChangeNotification, [cancelBuiltChangeNotification]);
  const documentLoader = useDocumentLoader({
    documentBuffer: documentBuffer ?? null,
    initialDocument: initialDocument ?? null,
    password,
    history,
    onError,
    onCompatibilityChange,
    onReset: useCallback24(() => {
      const initialScroll = initialScrollRef.current;
      if (initialScroll.status === "scheduled")
        initialScroll.cancel();
      assignRef(initialScrollRef, { status: "waiting" });
      if (scrollContainerRef.current) {
        scrollEditorTo3(scrollContainerRef.current, {
          top: 0,
          left: 0,
          behavior: "instant"
        });
      }
      setCommentsDirty(false);
      resetLoadedComments();
      resetComments();
      setTrackedChanges([]);
      setVisibleCommentAuthors(null);
      setActiveCommentId(null);
      setHeadingInfos([]);
      setShowCommentsSidebar(false);
      setIsAddingComment(false);
      setCommentSelectionRange(null);
      setAddCommentYPosition(null);
      setFloatingCommentBtn(null);
      setHfEditPosition(null);
      setAnchorPositions(EMPTY_ANCHOR_POSITIONS);
      cancelBuiltChangeNotification();
      resetFindResultRef.current?.();
      if (extractTrackedChangesTimerRef.current) {
        clearTimeout(extractTrackedChangesTimerRef.current);
        extractTrackedChangesTimerRef.current = null;
      }
    }, [
      setCommentsDirty,
      resetLoadedComments,
      resetComments,
      setActiveCommentId,
      setAddCommentYPosition,
      setCommentSelectionRange,
      setTrackedChanges,
      setFloatingCommentBtn,
      setHfEditPosition,
      setIsAddingComment,
      setShowCommentsSidebar,
      setVisibleCommentAuthors,
      setHeadingInfos,
      setAnchorPositions,
      cancelBuiltChangeNotification
    ]),
    setDocumentLoadState: useCallback24((documentLoad) => {
      setState((prev) => ({ ...prev, documentLoad }));
    }, [])
  });
  const { loadBuffer, loadParsedDocument, loadedDocumentIdentity } = documentLoader;
  useEffect16(() => {
    if (state.documentLoad.status === "ready" && history.state) {
      const timer = setTimeout(extractTrackedChanges, 200);
      return () => clearTimeout(timer);
    }
    return;
  }, [state.documentLoad.status, history.state, extractTrackedChanges]);
  useEffect16(() => {
    if (initialScrollTop === undefined || loadedDocumentIdentity === "0" || state.documentLoad.status !== "ready" || initialScrollRef.current.status !== "waiting") {
      return;
    }
    let pendingFrame = requestAnimationFrame(() => {
      pendingFrame = null;
      assignRef(initialScrollRef, { status: "applied" });
      scrollEditorTo3(scrollContainerRef.current, {
        top: initialScrollTop,
        behavior: "instant"
      });
    });
    const cancelPendingFrame = () => {
      if (pendingFrame === null)
        return;
      cancelAnimationFrame(pendingFrame);
      pendingFrame = null;
    };
    assignRef(initialScrollRef, {
      status: "scheduled",
      cancel: cancelPendingFrame
    });
    return () => {
      if (pendingFrame === null)
        return;
      cancelPendingFrame();
      assignRef(initialScrollRef, { status: "waiting" });
    };
  }, [initialScrollTop, loadedDocumentIdentity, state.documentLoad.status]);
  useEffect16(() => {
    const cleanup = onFontsLoaded(() => {
      onFontsLoadedCallback?.();
    });
    return cleanup;
  }, [onFontsLoadedCallback]);
  const applyDocumentChange = useCallback24((change) => {
    if ("built" in change) {
      const built = change.built;
      pushDocument(built);
      cancelBuiltChangeNotification();
      if (change.settles === "later") {
        builtChangeNotifyRef.current = window.setTimeout(() => {
          builtChangeNotifyRef.current = null;
          onChangeRef.current?.(cloneDocumentWithParagraphPropertySources2(built));
        }, DOCUMENT_CHANGE_NOTIFY_DELAY_MS2);
      } else {
        onChange?.(cloneDocumentWithParagraphPropertySources2(built));
      }
    } else {
      if (change.model)
        pushDocument(change.model);
      if (change.forHost) {
        cancelBuiltChangeNotification();
        onChange?.(change.forHost);
      }
      if (!change.model)
        return;
    }
    if (extractTrackedChangesTimerRef.current) {
      clearTimeout(extractTrackedChangesTimerRef.current);
    }
    extractTrackedChangesTimerRef.current = setTimeout(extractTrackedChanges, 300);
    requestAnimationFrame(refreshBodyHistoryAvailability);
  }, [
    onChange,
    pushDocument,
    extractTrackedChanges,
    refreshBodyHistoryAvailability,
    cancelBuiltChangeNotification
  ]);
  const handleDocumentChange = useCallback24((newDocument) => applyDocumentChange({ built: newDocument }), [applyDocumentChange]);
  const buildCurrentDocument = useCallback24(() => {
    const committed = historyStateRef.current;
    if (!committed) {
      return null;
    }
    return pagedEditorRef.current?.getEditor().getCanonicalDocument() ?? null;
  }, []);
  const applyCanonicalComment = useCallback24((request) => {
    return getCanonicalApi()?.applyCanonicalComment(request) ?? null;
  }, [getCanonicalApi]);
  const replaceComments = useCallback24((nextComments) => {
    applyCanonicalComment({ type: "replace", comments: nextComments });
  }, [applyCanonicalComment]);
  const updateComments = useCallback24((updater) => {
    replaceComments(updater(commentsRef.current));
  }, [commentsRef, replaceComments]);
  const [controlledCommentsRetry, setControlledCommentsRetry] = useState20(0);
  const synchronizeControlledComments = useEffectEvent4((inputs) => {
    const {
      commentsProp: controlledComments,
      canonicalComments: currentCanonicalComments,
      legacyComments: requestedComments,
      canonicalCommentsSerialized: currentCanonicalSerialized
    } = inputs;
    if (controlledComments === undefined || currentCanonicalComments === null || canonicalRoom !== undefined) {
      lastControlledCommentsRef.current = undefined;
      return;
    }
    const requested = JSON.stringify(requestedComments);
    if (lastControlledCommentsRef.current === requested)
      return;
    if (currentCanonicalSerialized === requested) {
      lastControlledCommentsRef.current = requested;
      return;
    }
    const result = applyCanonicalComment({
      type: "replace",
      comments: requestedComments
    });
    if (result?.status === "applied") {
      lastControlledCommentsRef.current = requested;
      return;
    }
    if (result?.status !== "refused" || result.retry !== "afterComposition")
      return;
    const view = getCanonicalApi()?.getView();
    if (!view)
      return;
    return afterCanonicalCompositionSettles2(view, () => setControlledCommentsRetry((attempt) => attempt + 1));
  });
  useEffect16(() => synchronizeControlledComments({
    commentsProp,
    canonicalComments,
    legacyComments,
    canonicalCommentsSerialized,
    retry: controlledCommentsRetry
  }), [
    commentsProp,
    controlledCommentsRetry,
    legacyComments,
    canonicalCommentsSerialized,
    canonicalComments
  ]);
  useEffect16(() => {
    if (canonicalComments === null)
      return;
    const nextComments = canonicalComments;
    const serialized = canonicalCommentsSerialized;
    if (canonicalCommentsSnapshotRef.current === null) {
      canonicalCommentsSnapshotRef.current = serialized;
      return;
    }
    if (canonicalCommentsSnapshotRef.current === serialized)
      return;
    canonicalCommentsSnapshotRef.current = serialized;
    onCommentsChange?.(structuredClone(nextComments));
  }, [canonicalComments, canonicalCommentsSerialized, onCommentsChange]);
  const selectFindMatch = useCallback24((match) => {
    if (match.commentId !== undefined) {
      setVisibleCommentAuthors(null);
      setShowCommentsSidebar(true);
      setActiveCommentId(commentsRef.current.find(({ id }) => id === match.commentId)?.parentId ?? match.commentId);
      return true;
    }
    return false;
  }, [
    setActiveCommentId,
    setVisibleCommentAuthors,
    setShowCommentsSidebar,
    commentsRef
  ]);
  const getFindEditorView = useCallback24(() => {
    pagedEditorRef.current?.ensureView({ focus: false });
    return pagedEditorRef.current?.getView() ?? null;
  }, []);
  const getFindEditorState = useCallback24(() => getFindEditorView()?.state ?? null, [getFindEditorView]);
  const getFindBodyDoc = useCallback24(() => getFindEditorState()?.doc, [getFindEditorState]);
  const getFindLayout = useCallback24(() => pagedEditorRef.current?.getLayout() ?? null, []);
  const notifyReadonlyEditAttempt = useCallback24(() => {
    if (readOnlyReason)
      onReadonlyEditAttempt?.(readOnlyReason);
  }, [readOnlyReason, onReadonlyEditAttempt]);
  const toolbarReadOnly = useMemo11(() => readOnlyReason === null ? null : {
    reason: readOnlyReason,
    onEditAttempt: notifyReadonlyEditAttempt
  }, [readOnlyReason, notifyReadonlyEditAttempt]);
  const {
    currentSearch: currentFindSearch,
    resetFindResult,
    handleFind,
    handleQueryChange,
    handleFindNext,
    handleFindPrevious,
    handleReplace,
    handleReplaceAll,
    getFindResult,
    refreshFind
  } = useFindReplace2({
    documentState: history.state,
    getDocumentState: buildCurrentDocument,
    getEditorState: getFindEditorState,
    getEditorView: getFindEditorView,
    containerRef,
    findReplace,
    selectMatch: selectFindMatch,
    getBodyDoc: getFindBodyDoc,
    getLayout: getFindLayout,
    displayMode,
    onFindResultChange,
    readOnlyReason,
    onReadonlyEditAttempt
  });
  const refreshFindRef = useRef19(refreshFind);
  useLayoutEffect12(() => {
    refreshFindRef.current = refreshFind;
  }, [refreshFind]);
  useEffect16(() => {
    if (bodyViewEpoch === 0)
      return;
    const editor = pagedEditorRef.current?.getEditor();
    if (!editor)
      return;
    let timer = null;
    const schedule = () => {
      if (timer !== null)
        clearTimeout(timer);
      timer = setTimeout(() => refreshFindRef.current(), 200);
    };
    const unsubscribe = editor.on("docChange", schedule);
    const unsubscribeLayout = editor.on("layoutComplete", schedule);
    return () => {
      unsubscribe();
      unsubscribeLayout();
      if (timer !== null)
        clearTimeout(timer);
    };
  }, [bodyViewEpoch]);
  useEffect16(() => {
    const snapshot = comments;
    const timer = setTimeout(() => {
      if (commentsRef.current === snapshot)
        refreshFindRef.current();
    }, 200);
    return () => clearTimeout(timer);
  }, [comments, commentsRef]);
  useLayoutEffect12(() => {
    resetFindResultRef.current = resetFindResult;
  }, [resetFindResult]);
  const handleSelectionChange = useCallback24((selectionState) => {
    const activeStory = getActiveEditorStory();
    const { view } = activeStory;
    if (view) {
      const { from, to } = view.state.selection;
      lastSelectionRef.current = { from, to };
    }
    let pmTableCtx = null;
    if (view) {
      pmTableCtx = getTableContext(view.state);
      if (!pmTableCtx.isInTable) {
        pmTableCtx = null;
      }
    }
    if (pmTableCtx?.cellBorderColor) {
      const colorVal = pmTableCtx.cellBorderColor;
      let rgb = colorVal.rgb;
      if (!rgb || rgb === "auto") {
        const resolved = resolveColor(colorVal, theme);
        rgb = resolved.replace(/^#/u, "");
      }
      borderSpecRef.current = {
        ...borderSpecRef.current,
        color: { rgb }
      };
    }
    const pmImageCtx = view ? detectImageContext(view.state) : null;
    const detectedChange = view ? detectActiveTrackedChange(view.state, (range) => readStoryReviewLocks(activeStory, range)) : null;
    const trackedChange = detectedChange === null ? null : {
      type: detectedChange.type,
      author: detectedChange.author,
      date: detectedChange.date,
      heldByLock: detectedChange.heldByLock
    };
    if (!selectionState) {
      setFloatingCommentBtn(null);
      setState((prev) => {
        const selectionFormatting = areSelectionFormattingEqual(prev.selectionFormatting, EMPTY_SELECTION_FORMATTING) ? prev.selectionFormatting : EMPTY_SELECTION_FORMATTING;
        const pmTableContext = areTableContextsEqual(prev.pmTableContext, pmTableCtx) ? prev.pmTableContext : pmTableCtx;
        const pmImageContext = areImageContextsEqual(prev.pmImageContext, pmImageCtx) ? prev.pmImageContext : pmImageCtx;
        const activeTrackedChange = areActiveTrackedChangesEqual(prev.activeTrackedChange, trackedChange) ? prev.activeTrackedChange : trackedChange;
        if (selectionFormatting === prev.selectionFormatting && pmTableContext === prev.pmTableContext && pmImageContext === prev.pmImageContext && activeTrackedChange === prev.activeTrackedChange) {
          return prev;
        }
        return {
          ...prev,
          selectionFormatting,
          pmTableContext,
          pmImageContext,
          activeTrackedChange
        };
      });
      return;
    }
    const { textFormatting, paragraphFormatting } = selectionState;
    let fontFamily = textFormatting.fontFamily?.ascii || textFormatting.fontFamily?.hAnsi;
    let fontSize = textFormatting.fontSize;
    if (!fontFamily || !fontSize) {
      const committed = historyStateRef.current;
      const currentDoc = committed && readModel5(committed);
      const paraStyleId = selectionState.styleId;
      if (currentDoc?.package.styles && paraStyleId) {
        const resolver = getCachedStyleResolver(currentDoc.package.styles);
        const resolved = resolver.resolveParagraphStyle(paraStyleId);
        if (!fontFamily && resolved.runFormatting?.fontFamily) {
          fontFamily = resolved.runFormatting.fontFamily.ascii || resolved.runFormatting.fontFamily.hAnsi;
        }
        if (!fontSize && resolved.runFormatting?.fontSize) {
          fontSize = resolved.runFormatting.fontSize;
        }
      }
    }
    const textColor = textFormatting.color?.rgb ? `#${textFormatting.color.rgb}` : undefined;
    const formatting = buildSelectionFormatting({
      selectionState,
      fontFamily,
      fontSize,
      textColor,
      listState: selectionState.listState
    });
    setState((prev) => {
      const selectionFormatting = areSelectionFormattingEqual(prev.selectionFormatting, formatting) ? prev.selectionFormatting : formatting;
      const pmTableContext = areTableContextsEqual(prev.pmTableContext, pmTableCtx) ? prev.pmTableContext : pmTableCtx;
      const pmImageContext = areImageContextsEqual(prev.pmImageContext, pmImageCtx) ? prev.pmImageContext : pmImageCtx;
      const activeTrackedChange = areActiveTrackedChangesEqual(prev.activeTrackedChange, trackedChange) ? prev.activeTrackedChange : trackedChange;
      const paragraphIndentLeft = paragraphFormatting.indentLeft ?? 0;
      const paragraphIndentRight = paragraphFormatting.indentRight ?? 0;
      const paragraphFirstLineIndent = paragraphFormatting.indentFirstLine ?? 0;
      const paragraphHangingIndent = paragraphFormatting.hangingIndent ?? false;
      const paragraphTabs = paragraphFormatting.tabs ?? null;
      if (selectionFormatting === prev.selectionFormatting && pmTableContext === prev.pmTableContext && pmImageContext === prev.pmImageContext && activeTrackedChange === prev.activeTrackedChange && paragraphIndentLeft === prev.paragraphIndentLeft && paragraphIndentRight === prev.paragraphIndentRight && paragraphFirstLineIndent === prev.paragraphFirstLineIndent && paragraphHangingIndent === prev.paragraphHangingIndent && paragraphTabs === prev.paragraphTabs) {
        return prev;
      }
      return {
        ...prev,
        selectionFormatting,
        paragraphIndentLeft,
        paragraphIndentRight,
        paragraphFirstLineIndent,
        paragraphHangingIndent,
        paragraphTabs,
        pmTableContext,
        pmImageContext,
        activeTrackedChange
      };
    });
    if (view && selectionState.hasSelection && !isAddingComment && !readOnly) {
      const container = scrollContainerRef.current;
      const parentEl = editorContentRef.current;
      const { from: selFrom } = view.state.selection;
      const top = findSelectionYPosition(container, parentEl, selFrom);
      if (top !== null && container && parentEl) {
        const pagesEl = container.querySelector(".paged-editor__pages");
        const pageEl = pagesEl instanceof Element ? queryHtmlElement2(pagesEl, ".layout-page") : null;
        const parentRect = parentEl.getBoundingClientRect();
        const rawLeft = pageEl ? pageEl.getBoundingClientRect().right - parentRect.left + 12 : parentRect.width / 2 + 408;
        const left = Math.max(16, Math.min(rawLeft, parentRect.width - 16));
        const { from, to } = selectionBounds(view.state.selection);
        if (from !== to) {
          setFloatingCommentBtn({ top, left, from, to });
        } else {
          setFloatingCommentBtn(null);
        }
      }
    } else {
      setFloatingCommentBtn(null);
    }
    onSelectionChange?.(selectionState);
  }, [
    getActiveEditorStory,
    getCachedStyleResolver,
    isAddingComment,
    onSelectionChange,
    readOnly,
    readStoryReviewLocks,
    setFloatingCommentBtn,
    theme
  ]);
  const tableSelection = useTableSelection({
    document: history.state,
    onChange: handleDocumentChange,
    onSelectionChange: (_context) => {}
  });
  const handleDirectPrint = useCallback24(() => {
    if (onPrint) {
      onPrint();
      return;
    }
    const pages = containerRef.current?.querySelector(".paged-editor__pages");
    if (!pages) {
      toast(t("printRedirect"));
      return;
    }
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    iframe.style.opacity = "0";
    iframe.style.pointerEvents = "none";
    document.body.append(iframe);
    const printDocument = iframe.contentDocument;
    const printWindow = iframe.contentWindow;
    if (!printDocument || !printWindow) {
      iframe.remove();
      toast(t("printRedirect"));
      return;
    }
    const styles = [
      ...document.querySelectorAll('style, link[rel="stylesheet"]')
    ].map((node) => node.outerHTML).join(`
`);
    const pagesCloneRaw = pages.cloneNode(true);
    if (!(pagesCloneRaw instanceof HTMLElement)) {
      return;
    }
    const pagesClone = pagesCloneRaw;
    const overlays = pagesClone.querySelectorAll(".selection-overlay, .layout-selection-overlay, .image-selection-overlay");
    for (const node of overlays) {
      node.remove();
    }
    printDocument.open();
    printDocument.write(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    ${styles}
    <style>
      @page { margin: 0; }
      html, body {
        margin: 0;
        background: white;
      }
      * {
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      .paged-editor__pages {
        display: block !important;
        margin: 0 auto !important;
        background: white !important;
      }
      .layout-page {
        break-after: page;
        page-break-after: always;
        border: 0 !important;
        box-shadow: none !important;
        margin: 0 auto !important;
        outline: 0 !important;
      }
      .layout-page:last-child {
        break-after: auto;
        page-break-after: auto;
      }
    </style>
  </head>
  <body>${pagesClone.outerHTML}</body>
</html>`);
    printDocument.close();
    const cleanupState = { isCleanedUp: false };
    const cleanup = () => {
      if (cleanupState.isCleanedUp) {
        return;
      }
      cleanupState.isCleanedUp = true;
      iframe.remove();
    };
    printWindow.addEventListener("afterprint", cleanup, { once: true });
    setTimeout(cleanup, 5 * 60 * 1000);
    const waitForFrameLoad = async () => await new Promise((resolve) => {
      if (printDocument.readyState === "complete") {
        resolve();
        return;
      }
      iframe.addEventListener("load", () => resolve(), { once: true });
      setTimeout(resolve, 1000);
    });
    const waitForFonts = async () => await Promise.race([
      printDocument.fonts.ready.catch(() => {
        return;
      }),
      new Promise((resolve) => {
        setTimeout(resolve, 1000);
      })
    ]);
    (async () => {
      await waitForFrameLoad();
      await waitForFonts();
      if (cleanupState.isCleanedUp) {
        return;
      }
      printWindow.focus();
      printWindow.print();
    })();
  }, [onPrint, t]);
  useKeyboardShortcuts({
    pagedEditorRef,
    findReplace,
    tableSelection,
    onDirectPrint: handleDirectPrint,
    scope: keyboardShortcuts,
    hostShortcuts,
    roots: shortcutRoots
  });
  const handleApplyFootnoteProperties = useCallback24((footnotePr, endnotePr) => {
    const api = getCanonicalApi();
    if (!api) {
      refuseSectionChangeBeforeReady();
      return;
    }
    const result = api.applyCanonicalSectionProperties({
      footnotePr,
      endnotePr
    });
    if (result === null)
      refuseSectionChangeBeforeReady();
  }, [getCanonicalApi, refuseSectionChangeBeforeReady]);
  const handleTableAction = useCallback24((action) => {
    const view = getActiveEditorView();
    if (!view) {
      return;
    }
    const commands = extensionManager;
    const run = (command) => executeEditorCommand2(view, command);
    switch (action) {
      case "addRowAbove":
        run(commands.requireCommand("addRowAbove")());
        break;
      case "addRowBelow":
        run(commands.requireCommand("addRowBelow")());
        break;
      case "addColumnLeft":
        run(commands.requireCommand("addColumnLeft")());
        break;
      case "addColumnRight":
        run(commands.requireCommand("addColumnRight")());
        break;
      case "deleteRow":
        run(commands.requireCommand("deleteRow")());
        break;
      case "deleteColumn":
        run(commands.requireCommand("deleteColumn")());
        break;
      case "deleteTable":
        run(commands.requireCommand("deleteTable")());
        break;
      case "selectTable":
        run(commands.requireCommand("selectTable")());
        break;
      case "selectRow":
        run(commands.requireCommand("selectRow")());
        break;
      case "selectColumn":
        run(commands.requireCommand("selectColumn")());
        break;
      case "mergeCells":
        run(commands.requireCommand("mergeCells")());
        break;
      case "splitCell":
        run(commands.requireCommand("splitCell")());
        break;
      case "borderAll":
        run(commands.requireCommand("setAllTableBorders")(borderSpecRef.current));
        break;
      case "borderOutside":
        run(commands.requireCommand("setOutsideTableBorders")(borderSpecRef.current));
        break;
      case "borderInside":
        run(commands.requireCommand("setInsideTableBorders")(borderSpecRef.current));
        break;
      case "borderNone":
        run(commands.requireCommand("removeTableBorders")());
        break;
      case "borderTop":
        run(commands.requireCommand("setCellBorder")("top", borderSpecRef.current, true));
        break;
      case "borderBottom":
        run(commands.requireCommand("setCellBorder")("bottom", borderSpecRef.current, true));
        break;
      case "borderLeft":
        run(commands.requireCommand("setCellBorder")("left", borderSpecRef.current, true));
        break;
      case "borderRight":
        run(commands.requireCommand("setCellBorder")("right", borderSpecRef.current, true));
        break;
      default:
        if (typeof action === "object") {
          if (action.type === "cellFillColor") {
            run(commands.requireCommand("setCellFillColor")(action.color));
          } else if (action.type === "borderColor") {
            const rgb = action.color.replace(/^#/u, "");
            borderSpecRef.current = {
              ...borderSpecRef.current,
              color: { rgb }
            };
            run(commands.requireCommand("setTableBorderColor")(action.color));
          } else if (action.type === "borderWidth") {
            borderSpecRef.current = {
              ...borderSpecRef.current,
              size: action.size
            };
            run(commands.requireCommand("setTableBorderWidth")(action.size));
          } else if (action.type === "cellBorder") {
            run(commands.requireCommand("setCellBorder")(action.side, {
              style: action.style,
              size: action.size,
              color: { rgb: action.color.replace(/^#/u, "") }
            }));
          } else if (action.type === "cellVerticalAlign") {
            run(commands.requireCommand("setCellVerticalAlign")(action.align));
          } else if (action.type === "cellMargins") {
            run(commands.requireCommand("setCellMargins")(action.margins));
          } else if (action.type === "cellTextDirection") {
            run(commands.requireCommand("setCellTextDirection")(action.direction));
          } else if (action.type === "toggleNoWrap") {
            run(commands.requireCommand("toggleNoWrap")());
          } else if (action.type === "rowHeight") {
            run(commands.requireCommand("setRowHeight")(action.height, action.rule));
          } else if (action.type === "toggleHeaderRow") {
            run(commands.requireCommand("toggleHeaderRow")());
          } else if (action.type === "distributeColumns") {
            run(commands.requireCommand("distributeColumns")());
          } else if (action.type === "autoFitContents") {
            run(commands.requireCommand("autoFitContents")());
          } else if (action.type === "openTableProperties") {
            setTablePropsOpen(true);
          } else if (action.type === "tableProperties") {
            run(commands.requireCommand("setTableProperties")(action.props));
          } else {
            let preset = getBuiltinTableStyle(action.styleId);
            const committed = historyStateRef.current;
            const currentDocForTable = committed && readModel5(committed);
            if (!preset && currentDocForTable?.package.styles) {
              const styleResolver = getCachedStyleResolver(currentDocForTable.package.styles);
              const docStyle = styleResolver.getStyle(action.styleId);
              if (docStyle) {
                preset = {
                  id: docStyle.styleId,
                  name: docStyle.name ?? docStyle.styleId
                };
                if (docStyle.tblPr?.borders) {
                  const b = docStyle.tblPr.borders;
                  preset.tableBorders = {};
                  for (const side of [
                    "top",
                    "bottom",
                    "left",
                    "right",
                    "insideH",
                    "insideV"
                  ]) {
                    const bs = b[side];
                    if (bs) {
                      const borderEntry = {
                        style: writableCopy(bs.style)
                      };
                      if (bs.size !== undefined) {
                        borderEntry.size = bs.size;
                      }
                      if (bs.color?.rgb) {
                        borderEntry.color = { rgb: bs.color.rgb };
                      }
                      preset.tableBorders[side] = borderEntry;
                    }
                  }
                }
                if (docStyle.tblStylePr) {
                  preset.conditionals = {};
                  for (const cond of docStyle.tblStylePr) {
                    const entry = {};
                    if (cond.tcPr?.shading?.fill?.rgb) {
                      entry["backgroundColor"] = `#${cond.tcPr.shading.fill.rgb}`;
                    }
                    if (cond.tcPr?.borders) {
                      const borders = {};
                      for (const s of [
                        "top",
                        "bottom",
                        "left",
                        "right"
                      ]) {
                        const bs2 = cond.tcPr.borders[s];
                        if (bs2) {
                          borders[s] = {
                            style: bs2.style,
                            size: bs2.size,
                            color: bs2.color?.rgb ? { rgb: bs2.color.rgb } : undefined
                          };
                        }
                      }
                      entry["borders"] = borders;
                    }
                    if (cond.rPr?.bold) {
                      entry["bold"] = true;
                    }
                    if (cond.rPr?.color?.rgb) {
                      entry["color"] = `#${cond.rPr.color.rgb}`;
                    }
                    preset.conditionals[cond.type] = entry;
                  }
                }
                preset.look = {
                  firstRow: true,
                  lastRow: false,
                  noHBand: false,
                  noVBand: true
                };
              }
            }
            if (preset) {
              const styleArg = {
                styleId: preset.id
              };
              if (preset.tableBorders) {
                styleArg.tableBorders = preset.tableBorders;
              }
              if (preset.conditionals) {
                styleArg.conditionals = preset.conditionals;
              }
              if (preset.look) {
                styleArg.look = preset.look;
              }
              run(commands.requireCommand("applyTableStyle")(styleArg));
            }
          }
        } else {
          tableSelection.handleAction(action);
        }
    }
    focusActiveEditor();
  }, [
    tableSelection,
    extensionManager,
    getActiveEditorView,
    focusActiveEditor,
    getCachedStyleResolver
  ]);
  const handleEditorContextMenu = useCallback24((e) => {
    if (e.defaultPrevented)
      return;
    e.preventDefault();
    e.stopPropagation();
    openContextMenu({ x: e.clientX, y: e.clientY }, { pointer: null });
  }, [openContextMenu]);
  const handleFormat = useCallback24((action) => {
    const view = getActiveEditorView();
    if (!view) {
      return;
    }
    view.focus();
    const isBodyEditor = view === pagedEditorRef.current?.getView();
    const { from, to } = view.state.selection;
    const savedSelection = lastSelectionRef.current;
    if (isBodyEditor && savedSelection && (from !== savedSelection.from || to !== savedSelection.to)) {
      try {
        const tr = view.state.tr.setSelection(TextSelection2.create(view.state.doc, savedSelection.from, savedSelection.to));
        view.dispatch(tr);
      } catch {}
    }
    if (action === "bold") {
      executeEditorCommand2(view, toggleBold);
      return;
    }
    if (action === "italic") {
      executeEditorCommand2(view, toggleItalic);
      return;
    }
    if (action === "underline") {
      executeEditorCommand2(view, toggleUnderline);
      return;
    }
    if (action === "strikethrough") {
      executeEditorCommand2(view, toggleStrike);
      return;
    }
    if (action === "superscript") {
      executeEditorCommand2(view, toggleSuperscript);
      return;
    }
    if (action === "subscript") {
      executeEditorCommand2(view, toggleSubscript);
      return;
    }
    if (action === "bulletList") {
      executeEditorCommand2(view, toggleBulletList);
      return;
    }
    if (action === "numberedList") {
      executeEditorCommand2(view, toggleNumberedList);
      return;
    }
    if (action === "indent") {
      executeFirstEditorCommand(view, [
        increaseListLevel,
        increaseIndent()
      ]);
      return;
    }
    if (action === "outdent") {
      executeFirstEditorCommand(view, [
        decreaseListLevel,
        decreaseIndent()
      ]);
      return;
    }
    if (action === "clearFormatting") {
      executeEditorCommand2(view, clearFormatting);
      return;
    }
    if (action === "setRtl") {
      executeEditorCommand2(view, setRtl);
      return;
    }
    if (action === "setLtr") {
      executeEditorCommand2(view, setLtr);
      return;
    }
    if (action === "insertPageBreak") {
      executeEditorCommand2(view, insertPageBreak);
      return;
    }
    if (typeof action === "object") {
      switch (action.type) {
        case "alignment":
          executeEditorCommand2(view, setAlignment(action.value));
          break;
        case "toggleDirection":
          executeEditorCommand2(view, toggleBidi);
          break;
        case "textColor": {
          const colorVal = action.value;
          if (typeof colorVal === "string") {
            executeEditorCommand2(view, setTextColor({ rgb: colorVal.replace("#", "") }));
          } else if (colorVal.auto) {
            executeEditorCommand2(view, clearTextColor);
          } else {
            const themeColor = typeof colorVal.themeColor === "string" ? colorVal.themeColor : undefined;
            executeEditorCommand2(view, setTextColor({
              ...colorVal.rgb === undefined ? {} : { rgb: colorVal.rgb },
              ...themeColor ? { themeColor } : {},
              ...colorVal.themeTint === undefined ? {} : { themeTint: colorVal.themeTint },
              ...colorVal.themeShade === undefined ? {} : { themeShade: colorVal.themeShade }
            }));
          }
          break;
        }
        case "highlightColor": {
          const highlightName = action.value ? mapHexToHighlightName(action.value) : "";
          executeEditorCommand2(view, setHighlight(highlightName || action.value));
          break;
        }
        case "fontSize":
          executeEditorCommand2(view, setFontSize(pointsToHalfPoints2(action.value)));
          break;
        case "fontFamily":
          executeEditorCommand2(view, setFontFamily(action.value));
          break;
        case "lineSpacing":
          executeEditorCommand2(view, setLineSpacing(action.value));
          break;
        case "applyStyle": {
          const committed = historyStateRef.current;
          const currentDoc = committed && readModel5(committed);
          const styleResolver = currentDoc?.package.styles ? getCachedStyleResolver(currentDoc.package.styles) : null;
          if (styleResolver) {
            const resolved = styleResolver.resolveParagraphStyle(action.value);
            const styleAttrs = {};
            if (resolved.paragraphFormatting) {
              styleAttrs.paragraphFormatting = resolved.paragraphFormatting;
            }
            if (resolved.runFormatting) {
              styleAttrs.runFormatting = resolved.runFormatting;
            }
            const styleName = styleResolver.getStyle(action.value)?.name;
            if (styleName) {
              styleAttrs.styleName = styleName;
            }
            styleAttrs.numbering = currentDoc?.package.numbering ? getCachedNumberingMap(currentDoc.package.numbering) : null;
            executeEditorCommand2(view, applyStyle(action.value, styleAttrs));
          } else {
            executeEditorCommand2(view, applyStyle(action.value));
          }
          break;
        }
        default:
          break;
      }
    }
  }, [getActiveEditorView, getCachedStyleResolver]);
  const captureFormatPainter = useCallback24(() => {
    const view = getActiveEditorView();
    capturedFormatMarksRef.current = view ? captureFormatMarks(view.state) : null;
  }, [getActiveEditorView]);
  const paintFormatToSelection = useCallback24(() => {
    const view = getActiveEditorView();
    if (!view) {
      return false;
    }
    const applied = executeEditorCommand2(view, applyFormatMarks(capturedFormatMarksRef.current));
    if (applied) {
      requestAnimationFrame(() => view.focus());
    }
    return applied;
  }, [getActiveEditorView]);
  const handleFormatPainter = useCallback24((sticky) => {
    if (formatPainterModeRef.current !== "off") {
      capturedFormatMarksRef.current = null;
      setFormatPainterMode("off");
      return;
    }
    captureFormatPainter();
    setFormatPainterMode(sticky ? "sticky" : "armed");
  }, [captureFormatPainter, setFormatPainterMode]);
  useEffect16(() => {
    const handleMouseUp = (event) => {
      if (formatPainterModeRef.current === "off") {
        return;
      }
      const target = event.target;
      if (target instanceof Element && target.closest("[data-folio-toolbar]")) {
        return;
      }
      requestAnimationFrame(() => {
        const painted = paintFormatToSelection();
        if (painted && formatPainterModeRef.current === "armed") {
          setFormatPainterMode("off");
        }
      });
    };
    document.addEventListener("mouseup", handleMouseUp);
    return () => document.removeEventListener("mouseup", handleMouseUp);
  }, [paintFormatToSelection, setFormatPainterMode]);
  useEffect16(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        const armed = formatPainterModeRef.current !== "off";
        const hasCopiedFormat = capturedFormatMarksRef.current !== null;
        if (!armed && !hasCopiedFormat) {
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        capturedFormatMarksRef.current = null;
        if (armed) {
          setFormatPainterMode("off");
        }
        return;
      }
      const isCtrl = event.ctrlKey || event.metaKey;
      if (!isCtrl || !event.shiftKey || event.altKey) {
        return;
      }
      const target = event.target;
      const withinEditor = target instanceof Node && editorContentRef.current?.contains(target) === true;
      if (!withinEditor) {
        return;
      }
      const key = event.key.toLowerCase();
      if (key === "c") {
        event.preventDefault();
        event.stopImmediatePropagation();
        captureFormatPainter();
        return;
      }
      if (key === "v") {
        event.preventDefault();
        event.stopImmediatePropagation();
        paintFormatToSelection();
      }
    };
    document.addEventListener("keydown", handleKeyDown, true);
    return () => document.removeEventListener("keydown", handleKeyDown, true);
  }, [captureFormatPainter, paintFormatToSelection, setFormatPainterMode]);
  const handleContextMenu = useCallback24((data) => {
    const activeStory = getActiveEditorStory();
    const { view } = activeStory;
    openContextMenu({ x: data.x, y: data.y }, {
      hasSelectionOverride: data.hasSelection,
      pointer: view && data.position !== null ? {
        state: view.state,
        position: data.position,
        readLocks: (range) => readStoryReviewLocks(activeStory, range)
      } : null
    });
  }, [getActiveEditorStory, openContextMenu, readStoryReviewLocks]);
  const handleContextMenuClose = closeContextMenu;
  const contextMenuItems = useMemo11(() => {
    const isMac = typeof navigator !== "undefined" && navigator.platform.includes("Mac");
    const mod = isMac ? "⌘" : "Ctrl";
    if (readOnly) {
      return [
        { action: "copy", label: t("copy"), shortcut: `${mod}+C` },
        {
          action: "selectAll",
          label: t("selectAll"),
          shortcut: `${mod}+A`
        }
      ];
    }
    const items = [];
    const custom = (customContextMenuItems ?? []).filter((item) => !item.requiresSelection || contextMenu.hasSelection);
    for (const [index, item] of custom.entries()) {
      items.push({
        action: `custom:${item.id}`,
        label: item.label,
        emphasis: true,
        ...item.icon === undefined ? {} : { icon: item.icon },
        dividerAfter: index === custom.length - 1
      });
    }
    items.push({ action: "cut", label: t("cut"), shortcut: `${mod}+X` }, { action: "copy", label: t("copy"), shortcut: `${mod}+C` }, { action: "paste", label: t("paste"), shortcut: `${mod}+V` }, {
      action: "pasteAsPlainText",
      label: t("pasteUnformatted"),
      shortcut: `${mod}+Alt+V`,
      dividerAfter: true
    }, {
      action: "delete",
      label: t("delete"),
      shortcut: "Del",
      dividerAfter: !contextMenu.hasSelection && !contextMenu.cursorInTable
    });
    if (contextMenu.hasSelection) {
      items.push({
        action: "addComment",
        label: t("comment"),
        dividerAfter: !contextMenu.cursorInTable
      });
    }
    if (contextMenu.cursorInTable) {
      items.push({ action: "addRowAbove", label: t("insertRowAbove") }, { action: "addRowBelow", label: t("insertRowBelow") }, { action: "deleteRow", label: t("deleteRow"), dividerAfter: true }, { action: "addColumnLeft", label: t("insertColumnLeft") }, { action: "addColumnRight", label: t("insertColumnRight") }, {
        action: "deleteColumn",
        label: t("deleteColumn"),
        dividerAfter: true
      }, { action: "tableBordersAll", label: t("tableBordersAll") }, {
        action: "tableBordersNone",
        label: t("tableBordersNone"),
        dividerAfter: true
      });
    }
    if (contextMenu.trackedChange) {
      const held = contextMenu.trackedChange.heldByLock;
      const reason = t("trackedChanges.heldByLock");
      items.push({
        action: "acceptChange",
        label: t("acceptChange"),
        ...held.accept && { disabled: true, disabledReason: reason }
      }, {
        action: "rejectChange",
        label: t("rejectChange"),
        dividerAfter: true,
        ...held.reject && { disabled: true, disabledReason: reason }
      });
    }
    if (contextMenu.listNumbering.type === "listItem") {
      items.push({
        action: "restartNumbering",
        label: t("contextMenu.restartNumbering")
      }, {
        action: "continueNumbering",
        label: t("contextMenu.continueNumbering"),
        disabled: !contextMenu.listNumbering.canContinue
      }, {
        action: "setNumberingValue",
        label: t("contextMenu.setNumberingValue"),
        dividerAfter: true
      });
    }
    items.push({
      action: "selectAll",
      label: t("selectAll"),
      shortcut: `${mod}+A`
    });
    return items;
  }, [
    contextMenu.hasSelection,
    contextMenu.cursorInTable,
    contextMenu.trackedChange,
    contextMenu.listNumbering,
    customContextMenuItems,
    readOnly,
    t
  ]);
  const { from: contextSelectionFrom, to: contextSelectionTo } = contextMenu.selectionRange;
  const contextTrackedChange = contextMenu.trackedChange;
  const handleContextMenuAction = useCallback24(async (action) => {
    const view = getActiveEditorView();
    if (!view) {
      return;
    }
    focusActiveEditor();
    if (readOnly && action !== "copy" && action !== "selectAll") {
      return;
    }
    if (action.startsWith("custom:")) {
      const { from, to } = contextSelectionFrom !== contextSelectionTo ? { from: contextSelectionFrom, to: contextSelectionTo } : view.state.selection;
      onCustomContextAction?.(action.slice("custom:".length), { from, to });
      return;
    }
    switch (action) {
      case "cut": {
        if (readOnly) {
          return;
        }
        const { from, to } = view.state.selection;
        const text = view.state.doc.textBetween(from, to, `
`);
        navigator.clipboard.writeText(text).catch(() => {
          return;
        });
        executeEditorCommand2(view, replaceRangeText({ from, to, text: "" }));
        onCut?.();
        break;
      }
      case "copy": {
        const { from: cf, to: ct } = view.state.selection;
        const copied = view.state.doc.textBetween(cf, ct, `
`);
        navigator.clipboard.writeText(copied).catch(() => {
          return;
        });
        onCopy?.();
        break;
      }
      case "paste": {
        if (readOnly) {
          return;
        }
        try {
          const items = await navigator.clipboard.read();
          let html = "";
          let text = "";
          for (const item of items) {
            if (item.types.includes("text/html")) {
              html = await readBlobText(await item.getType("text/html"));
            }
            if (item.types.includes("text/plain")) {
              text = await readBlobText(await item.getType("text/plain"));
            }
          }
          const dt = new DataTransfer;
          if (html) {
            dt.items.add(html, "text/html");
          }
          if (text) {
            dt.items.add(text, "text/plain");
          }
          const pasteEvent = new ClipboardEvent("paste", {
            clipboardData: dt,
            bubbles: true,
            cancelable: true
          });
          view.dom.dispatchEvent(pasteEvent);
        } catch {
          try {
            const text = await navigator.clipboard.readText();
            if (text && !view.isDestroyed) {
              pastePlainTextSlice(view, buildPlainTextSlice(text, view.state.schema));
              onPaste?.();
            }
          } catch {}
        }
        break;
      }
      case "pasteAsPlainText":
        try {
          const text = await navigator.clipboard.readText();
          if (text && !view.isDestroyed) {
            pastePlainTextSlice(view, buildPlainTextSlice(text, view.state.schema));
            onPaste?.();
          }
        } catch {
          toast(t("clipboardReadFailed"));
        }
        break;
      case "delete": {
        const { from, to } = view.state.selection;
        if (from !== to)
          executeEditorCommand2(view, replaceRangeText({ from, to, text: "" }));
        break;
      }
      case "selectAll":
        view.dispatch(view.state.tr.setSelection(TextSelection2.create(view.state.doc, 0, view.state.doc.content.size)));
        break;
      case "addRowAbove":
        executeEditorCommand2(view, extensionManager.requireCommand("addRowAbove")());
        break;
      case "addRowBelow":
        executeEditorCommand2(view, extensionManager.requireCommand("addRowBelow")());
        break;
      case "deleteRow":
        executeEditorCommand2(view, extensionManager.requireCommand("deleteRow")());
        break;
      case "addColumnLeft":
        executeEditorCommand2(view, extensionManager.requireCommand("addColumnLeft")());
        break;
      case "addColumnRight":
        executeEditorCommand2(view, extensionManager.requireCommand("addColumnRight")());
        break;
      case "deleteColumn":
        executeEditorCommand2(view, extensionManager.requireCommand("deleteColumn")());
        break;
      case "tableBordersAll":
        executeEditorCommand2(view, extensionManager.requireCommand("setTableBorderPreset")("all"));
        break;
      case "tableBordersNone":
        executeEditorCommand2(view, extensionManager.requireCommand("setTableBorderPreset")("none"));
        break;
      case "addComment": {
        const { from, to } = contextSelectionFrom !== contextSelectionTo ? { from: contextSelectionFrom, to: contextSelectionTo } : selectionBounds(view.state.selection);
        if (from === to) {
          break;
        }
        const yPos = findSelectionYPosition(scrollContainerRef.current, editorContentRef.current, from);
        const commentY = yPos ?? getFallbackCommentYPosition(scrollContainerRef.current);
        setCommentSelectionRange({ from, to });
        setAddCommentYPosition(commentY);
        setShowCommentsSidebar(true);
        setIsAddingComment(true);
        setFloatingCommentBtn(null);
        break;
      }
      case "acceptChange": {
        const range = contextTrackedChange;
        if (!range)
          break;
        resolveCanonicalReviewRange({
          editor: pagedEditorRef.current?.getEditor(),
          ...range,
          resolution: "accept"
        });
        break;
      }
      case "rejectChange": {
        const range = contextTrackedChange;
        if (!range)
          break;
        resolveCanonicalReviewRange({
          editor: pagedEditorRef.current?.getEditor(),
          ...range,
          resolution: "reject"
        });
        break;
      }
      case "restartNumbering":
        executeEditorCommand2(view, restartNumbering);
        break;
      case "continueNumbering":
        executeEditorCommand2(view, continueNumbering);
        break;
      case "setNumberingValue":
        setNumberingValueDialogOpen(true);
        break;
      case "separator":
        break;
    }
  }, [
    getActiveEditorView,
    extensionManager,
    focusActiveEditor,
    onCustomContextAction,
    onCopy,
    onCut,
    onPaste,
    readOnly,
    contextSelectionFrom,
    contextSelectionTo,
    contextTrackedChange,
    setAddCommentYPosition,
    setCommentSelectionRange,
    setFloatingCommentBtn,
    setIsAddingComment,
    setShowCommentsSidebar,
    t
  ]);
  const handlePageSetupApply = useCallback24((props) => {
    if (readOnly)
      return;
    const api = getCanonicalApi();
    if (!api) {
      refuseSectionChangeBeforeReady();
      return;
    }
    const result = api.applyCanonicalSectionProperties(props);
    if (result === null)
      refuseSectionChangeBeforeReady();
  }, [readOnly, getCanonicalApi, refuseSectionChangeBeforeReady]);
  const handleLeftMarginChange = useCallback24((twips) => handlePageSetupApply({ marginLeft: twips }), [handlePageSetupApply]);
  const handleRightMarginChange = useCallback24((twips) => handlePageSetupApply({ marginRight: twips }), [handlePageSetupApply]);
  const handleTopMarginChange = useCallback24((twips) => handlePageSetupApply({ marginTop: twips }), [handlePageSetupApply]);
  const handleBottomMarginChange = useCallback24((twips) => handlePageSetupApply({ marginBottom: twips }), [handlePageSetupApply]);
  const applyRulerEdit = useCallback24((edit) => {
    const view = getActiveEditorView();
    if (!view)
      return;
    applyRulerParagraphEdit(view, edit);
  }, [getActiveEditorView]);
  const handleIndentLeftChange = useCallback24((twips) => applyRulerEdit({ type: "indentLeft", twips }), [applyRulerEdit]);
  const handleIndentRightChange = useCallback24((twips) => applyRulerEdit({ type: "indentRight", twips }), [applyRulerEdit]);
  const handleFirstLineIndentChange = useCallback24((twips) => applyRulerEdit({ type: "indentFirstLine", twips }), [applyRulerEdit]);
  const handleTabStopRemove = useCallback24((position) => applyRulerEdit({ type: "removeTabStop", position }), [applyRulerEdit]);
  const serializeCurrentDocx = useCallback24(async (options, purpose) => {
    let tripwireResult = null;
    let savedBuffer = null;
    try {
      const editor = pagedEditorRef.current?.getEditor();
      const snapshot = editor?.captureCanonicalSave();
      if (snapshot && editor) {
        const view = editor.getView();
        const editorState = view?.state;
        const { canonicalSaveDiagnosticError, serializeCanonicalSave } = await import("@stll/folio-core/docx/canonicalSave");
        const result = await serializeCanonicalSave({
          snapshot,
          options,
          featureFlags
        });
        for (const diagnostic of result.diagnostics) {
          if (!options?.onDiagnostic)
            onError?.(canonicalSaveDiagnosticError(diagnostic));
        }
        tripwireResult = result.tripwireResult;
        if (purpose === "save" && view && pagedEditorRef.current?.getEditor() === editor && editor.getView() === view && view.state.doc === editorState?.doc && editor.isCanonicalSaveCurrent(snapshot.version)) {
          editor.markCanonicalSaved(snapshot.version, result);
        }
        savedBuffer = result.buffer;
      } else {
        return null;
      }
    } catch (error) {
      onError?.(error instanceof Error ? error : new Error("Failed to save document"));
      return null;
    }
    if (tripwireResult && onSelectiveSaveTripwire) {
      onSelectiveSaveTripwire(tripwireResult);
    }
    return savedBuffer;
  }, [onError, featureFlags, onSelectiveSaveTripwire]);
  const handleSave = useCallback24(async (options) => {
    const serializationOptions = {
      onDiagnostic: options?.onDiagnostic,
      onSelectiveDecline: options?.onSelectiveDecline,
      onSerializationPath: options?.onSerializationPath,
      mode: options?.selective === false ? FOLIO_DOCX_SERIALIZATION_MODE.full : FOLIO_DOCX_SERIALIZATION_MODE.preferSelective
    };
    const buffer = await serializeCurrentDocx(serializationOptions, "save");
    if (!buffer) {
      return null;
    }
    setCommentsDirty(false);
    onSave?.(buffer);
    return buffer;
  }, [setCommentsDirty, onSave, serializeCurrentDocx]);
  const documentIO = useMemo11(() => ({
    getDocx: (options) => serializeCurrentDocx(options, "export"),
    loadDocument: loadParsedDocument,
    loadDocx: loadBuffer
  }), [loadBuffer, loadParsedDocument, serializeCurrentDocx]);
  const handleEditorError = useCallback24((error) => {
    if (CanonicalSessionRefusalError2.is(error))
      toast(canonicalRefusalNotice(error.ground, t));
    onError?.(error);
  }, [onError, t]);
  const toggleCommentsRef = useRef19(() => {});
  useImperativeHandle6(ref, () => ({
    getReadOnlyReason: () => readOnlyReason,
    getDocument: () => buildCurrentDocument(),
    find: (searchText, options) => handleFind(searchText, { ...createDefaultFindOptions(), ...options }),
    findNext: handleFindNext,
    findPrevious: handleFindPrevious,
    getFindResult,
    clearFind: resetFindResult,
    hasPendingChanges: () => {
      const pagedEditor = pagedEditorRef.current;
      if (!pagedEditor?.getView()) {
        return false;
      }
      return getCommentsDirty() || pagedEditor.getEditor().hasCanonicalPendingChanges() === true;
    },
    getEditorRef: () => pagedEditorRef.current,
    getEditor: () => pagedEditorRef.current?.getEditor() ?? null,
    save: handleSave,
    setZoom: setZoomWithViewportAnchor,
    getZoom: () => zoomRef.current,
    focus: () => {
      pagedEditorRef.current?.focus();
    },
    getCurrentPage: () => scrollPageInfo.currentPage,
    getTotalPages: () => scrollPageInfo.totalPages,
    scrollToPage: (pageNumber) => {
      pagedEditorRef.current?.scrollToPage(pageNumber);
    },
    scrollToParaId: (paraId, options) => pagedEditorRef.current?.scrollToParaId(paraId, options) ?? false,
    toggleComments: () => toggleCommentsRef.current(),
    openPrintPreview: handleDirectPrint,
    print: handleDirectPrint,
    openFind: () => {
      openFind(readFindSelectionSeed());
    },
    openReplace: () => {
      if (readOnlyReason) {
        notifyReadonlyEditAttempt();
        return;
      }
      openReplace(readFindSelectionSeed());
    },
    loadDocument: (document2) => {
      pendingSuggestionRegistryRef.current.clear();
      const editor = pagedEditorRef.current?.getEditor();
      if (editor) {
        editor.loadDocument(document2);
        return;
      }
      loadParsedDocument(document2);
    },
    loadDocumentBuffer: (buffer) => {
      pendingSuggestionRegistryRef.current.clear();
      return pagedEditorRef.current?.getEditor().loadDocx(buffer) ?? loadBuffer(buffer);
    },
    ensureEditorView: (options) => {
      pagedEditorRef.current?.ensureView(options);
    },
    createAIEditSnapshot: () => {
      const view = pagedEditorRef.current?.getView();
      return view ? createFolioAIEditSnapshot2(view.state.doc) : null;
    },
    applyDocumentOperations: ({
      undefinedReferences,
      snapshot,
      batch,
      author: operationAuthor = author
    }) => {
      assertSupportedFolioDocumentOperationVersion(batch.version);
      const unapplied = () => {
        let status = "committed";
        if (batch.dryRun === true) {
          status = "previewed";
        } else if (batch.atomic === true) {
          status = "rejected";
        }
        const skipped = batch.operations.map((operation) => ({
          id: operation.id,
          reason: "unsupportedBlock"
        }));
        return {
          version: FOLIO_DOCUMENT_OPERATION_CONTRACT_VERSION,
          status,
          applied: [],
          skipped,
          issues: getFolioDocumentOperationIssues(batch.operations, skipped),
          receipts: [],
          undoHandle: null
        };
      };
      const view = pagedEditorRef.current?.getView();
      if (!view)
        return unapplied();
      const activeBeforeCanonical = new Set(getSuggestions(view.state).map((s) => s.suggestionId));
      const canonical = getCanonicalApi()?.applyCanonicalDocumentOperations({
        undefinedReferences,
        snapshot,
        batch,
        author: operationAuthor
      });
      if (canonical) {
        if (batch.mode === "suggested" && canonical.status === "committed")
          pendingSuggestionRegistryRef.current.recordApplied({
            snapshot,
            story: { type: "main" },
            operations: batch.operations,
            applied: canonical.applied,
            author: operationAuthor,
            activeSuggestionIds: activeBeforeCanonical
          });
        return canonical;
      }
      return unapplied();
    },
    undoDocumentOperations: (undoHandle) => {
      return getCanonicalApi()?.undoCanonicalDocumentOperations(undoHandle) ?? {
        status: "rejected",
        undoHandle,
        reason: "unknownHandle"
      };
    },
    applyAIEditOperations: ({
      undefinedReferences,
      snapshot,
      operations,
      mode = "tracked-changes",
      author: operationAuthor = author
    }) => {
      const view = pagedEditorRef.current?.getView();
      if (!view) {
        return {
          applied: [],
          skipped: operations.map((operation) => ({
            id: operation.id,
            reason: "unsupportedBlock"
          }))
        };
      }
      const activeSuggestionIds = new Set(getSuggestions(view.state).map((s) => s.suggestionId));
      const canonical = getCanonicalApi()?.applyCanonicalDocumentOperations({
        undefinedReferences,
        snapshot,
        batch: {
          version: FOLIO_DOCUMENT_OPERATION_CONTRACT_VERSION,
          operations,
          mode
        },
        author: operationAuthor
      });
      if (canonical) {
        if (mode === "suggested" && canonical.status === "committed")
          pendingSuggestionRegistryRef.current.recordApplied({
            snapshot,
            story: { type: "main" },
            operations,
            applied: canonical.applied,
            author: operationAuthor,
            activeSuggestionIds
          });
        return canonical;
      }
      return {
        applied: [],
        skipped: operations.map((operation) => ({
          id: operation.id,
          reason: "unsupportedBlock"
        }))
      };
    },
    acceptAIEditOperation: (revisionId) => {
      const view = pagedEditorRef.current?.getView();
      if (!view) {
        return false;
      }
      const editor = pagedEditorRef.current?.getEditor();
      if (!editor?.getCanonicalDocument())
        return false;
      return editor.resolveCanonicalRevisions(typeof revisionId === "number" ? [revisionId] : revisionId, "accept");
    },
    rejectAIEditOperation: (revisionId) => {
      const view = pagedEditorRef.current?.getView();
      if (!view) {
        return false;
      }
      const editor = pagedEditorRef.current?.getEditor();
      if (!editor?.getCanonicalDocument())
        return false;
      return editor.resolveCanonicalRevisions(typeof revisionId === "number" ? [revisionId] : revisionId, "reject");
    },
    undo: () => {
      const undone = pagedEditorRef.current?.undo() ?? false;
      requestAnimationFrame(refreshBodyHistoryAvailability);
      return undone;
    },
    redo: () => {
      const redone = pagedEditorRef.current?.redo() ?? false;
      requestAnimationFrame(refreshBodyHistoryAvailability);
      return redone;
    },
    scrollToAIEditOperation: (revisionId) => {
      const view = pagedEditorRef.current?.getView();
      if (!view) {
        return false;
      }
      const range = findAIEditRevisionRange(view.state, revisionId);
      if (!range) {
        return false;
      }
      const { from, to } = clampRangeToDocSize(view.state.doc.content.size, range);
      const $from = view.state.doc.resolve(from);
      const $to = view.state.doc.resolve(to);
      view.dispatch(view.state.tr.setSelection(TextSelection2.between($from, $to)));
      requestAnimationFrame(() => {
        pagedEditorRef.current?.scrollToPosition(from);
      });
      return true;
    },
    scrollToBlock: (blockId, snapshot) => {
      const view = pagedEditorRef.current?.getView();
      if (!view) {
        return false;
      }
      const range = resolveFolioAIBlockRange({
        blockId,
        doc: view.state.doc,
        snapshot
      });
      if (range === null) {
        return false;
      }
      const { from, to } = range;
      const $from = view.state.doc.resolve(from);
      const $to = view.state.doc.resolve(to);
      view.dispatch(view.state.tr.setSelection(TextSelection2.between($from, $to)));
      requestAnimationFrame(() => {
        pagedEditorRef.current?.scrollToPosition(from);
      });
      return true;
    },
    highlightPassage: ({ blockId, text, snapshot }) => {
      const view = pagedEditorRef.current?.getView();
      if (!view) {
        return "none";
      }
      const passageRange = resolvePassageRange({
        blockId,
        text,
        doc: view.state.doc,
        snapshot
      });
      if (passageRange !== null) {
        pagedEditorRef.current?.setPassageHighlight(passageRange);
        requestAnimationFrame(() => {
          pagedEditorRef.current?.scrollToPosition(passageRange.from);
        });
        return "passage";
      }
      pagedEditorRef.current?.setPassageHighlight(null);
      const blockRange = resolveFolioAIBlockRange({
        blockId,
        doc: view.state.doc,
        snapshot
      });
      if (blockRange === null) {
        return "none";
      }
      const paraId = getFolioParaIdFromBlockId(blockId);
      if (paraId !== null && pagedEditorRef.current?.scrollToParaId(paraId, { highlight: {} })) {
        return "block";
      }
      const { from, to } = blockRange;
      const $from = view.state.doc.resolve(from);
      const $to = view.state.doc.resolve(to);
      view.dispatch(view.state.tr.setSelection(TextSelection2.between($from, $to)));
      requestAnimationFrame(() => {
        pagedEditorRef.current?.scrollToPosition(from);
      });
      return "block";
    },
    clearPassageHighlight: () => {
      pagedEditorRef.current?.setPassageHighlight(null);
    },
    showInDocument: (target, snapshot) => {
      const view = pagedEditorRef.current?.getView();
      if (!view) {
        return false;
      }
      const range = target.type === "textRange" ? resolveFolioAITextRange({
        range: target,
        doc: view.state.doc,
        snapshot
      }) : resolveFolioAIBlockRange({
        blockId: target.blockId,
        doc: view.state.doc,
        snapshot
      });
      if (range === null) {
        return false;
      }
      const { from, to } = range;
      const $from = view.state.doc.resolve(from);
      const $to = view.state.doc.resolve(to);
      view.dispatch(view.state.tr.setSelection(TextSelection2.between($from, $to)));
      requestAnimationFrame(() => {
        pagedEditorRef.current?.scrollToPosition(from);
      });
      return true;
    },
    getSuggestions: () => {
      const view = pagedEditorRef.current?.getView();
      return view ? getSuggestions(view.state) : [];
    },
    exportPendingSuggestions: () => {
      const editor = getCanonicalApi();
      const view = editor?.getView();
      if (!editor || !view || !editor.getCanonicalStoryProjection(OP_STORIES.MAIN))
        return [];
      const activeIds = new Set(getSuggestions(view.state).map((s) => s.suggestionId));
      return pendingSuggestionRegistryRef.current.exportPendingSuggestions({
        activeSuggestionIds: activeIds,
        snapshotForStory: (story, commentIds) => {
          if (story.type !== "main")
            return null;
          const saved = editor.captureCanonicalSave();
          return saved ? createPendingSuggestionSourceSnapshot(saved.document, commentIds) : null;
        }
      });
    },
    loadPendingSuggestions: (records) => pendingSuggestionRegistryRef.current.loadPendingSuggestions({
      records,
      snapshotForStory: (story) => {
        const view = pagedEditorRef.current?.getView();
        return story.type === "main" && view ? createFolioAIEditSnapshot2(view.state.doc) : null;
      },
      sourceSnapshotForStory: (story, commentIds) => {
        const editor = getCanonicalApi();
        if (story.type !== "main" || !editor?.getCanonicalStoryProjection(OP_STORIES.MAIN))
          return null;
        const saved = editor.captureCanonicalSave();
        return saved ? createPendingSuggestionSourceSnapshot(saved.document, commentIds) : null;
      },
      apply: (record, snapshot) => {
        const view = pagedEditorRef.current?.getView();
        if (!view)
          return { applied: [], skipped: [] };
        const canonical = getCanonicalApi()?.applyCanonicalDocumentOperations({
          undefinedReferences: "refuse",
          snapshot,
          batch: {
            version: FOLIO_DOCUMENT_OPERATION_CONTRACT_VERSION,
            operations: [record.operation],
            mode: "suggested"
          },
          author: record.author
        });
        return canonical ?? { applied: [], skipped: [] };
      },
      activeSuggestionIds: () => {
        const view = pagedEditorRef.current?.getView();
        return new Set(view ? getSuggestions(view.state).map((s) => s.suggestionId) : []);
      }
    }),
    acceptSuggestion: (suggestionId, options) => {
      const view = pagedEditorRef.current?.getView();
      if (!view) {
        return { accepted: false, appliedAs: null };
      }
      const appliedAs = getSuggestions(view.state).find((s) => s.suggestionId === suggestionId)?.appliedAs ?? null;
      const editor = pagedEditorRef.current?.getEditor();
      const accepted = editor?.getCanonicalDocument() ? editor.resolveCanonicalSuggestion(suggestionId, "accept", options?.author ?? author) : false;
      return { accepted, appliedAs: accepted ? appliedAs : null };
    },
    rejectSuggestion: (suggestionId) => {
      const view = pagedEditorRef.current?.getView();
      if (!view) {
        return false;
      }
      const editor = pagedEditorRef.current?.getEditor();
      if (!editor?.getCanonicalDocument())
        return false;
      return editor.resolveCanonicalSuggestion(suggestionId, "reject", author);
    },
    scrollToSuggestion: (suggestionId) => {
      const view = pagedEditorRef.current?.getView();
      if (!view) {
        return false;
      }
      const range = findSuggestionRange(view.state, suggestionId);
      if (!range) {
        return false;
      }
      const { from, to } = clampRangeToDocSize(view.state.doc.content.size, range);
      const $from = view.state.doc.resolve(from);
      const $to = view.state.doc.resolve(to);
      view.dispatch(view.state.tr.setSelection(TextSelection2.between($from, $to)));
      requestAnimationFrame(() => {
        pagedEditorRef.current?.scrollToPosition(from);
      });
      return true;
    },
    getTrackedChanges: () => {
      const view = pagedEditorRef.current?.getView();
      return view ? getTrackedChangesFromDoc(view.state.doc) : [];
    },
    getCommentAnchors: () => {
      const view = pagedEditorRef.current?.getView();
      return view ? getCommentAnchorsFromDoc(view.state.doc) : [];
    },
    getSelectionText: () => {
      const view = pagedEditorRef.current?.getView();
      return view ? getSelectedText(view.state) : "";
    },
    getPageText: (page) => {
      const view = pagedEditorRef.current?.getView();
      if (!view) {
        return null;
      }
      const layout = pagedEditorRef.current?.getEditor()?.getLayout() ?? null;
      return getPageTextFromLayout({
        layout,
        doc: view.state.doc,
        page,
        projection: projectMarkupView2(view.state, displayMode)
      });
    },
    getTargetPage: (target, snapshot) => {
      const view = pagedEditorRef.current?.getView();
      if (!view) {
        return null;
      }
      const range = target.type === "textRange" ? resolveFolioAITextRange({
        range: target,
        doc: view.state.doc,
        snapshot
      }) : resolveFolioAIBlockRange({
        blockId: target.blockId,
        doc: view.state.doc,
        snapshot
      });
      const layout = pagedEditorRef.current?.getEditor()?.getLayout() ?? null;
      if (range === null || layout === null) {
        return null;
      }
      return findPageNumberAtEditorPosition(layout, range.from);
    },
    getPositionPage: (position) => pagedEditorRef.current?.getEditor()?.getPositionPage(position) ?? null,
    autocomplete: delegateAutocomplete(() => pagedEditorRef.current?.getEditor()?.autocomplete ?? NO_AUTOCOMPLETE),
    getAnonymizationMatches: () => pagedEditorRef.current?.getEditor()?.getAnonymizationHighlights().matches ?? NO_ANONYMIZATION_HIGHLIGHTS2.matches,
    insertField: (field) => getActiveEditorStory().type === "body" && (pagedEditorRef.current?.getEditor()?.insertField(field) ?? false),
    updateFields: () => pagedEditorRef.current?.getEditor().updateFields() ?? Promise.resolve(false),
    getBlockRect: (blockId) => pagedEditorRef.current?.getBlockRect(blockId) ?? null,
    getBlockRects: (blockIds) => pagedEditorRef.current?.getBlockRects(blockIds) ?? new Map,
    getScrollRoot: () => pagedEditorRef.current?.getScrollRoot() ?? null,
    onLayoutChange: (listener) => pagedEditorRef.current?.onLayoutChange(listener) ?? (() => {}),
    getContentControls: (filter = {}) => {
      const view = pagedEditorRef.current?.getView();
      if (!view) {
        return [];
      }
      return findBlockSdtMatches(view.state.doc, filter).map((match) => ({
        properties: blockSdtAttrsToSdtProperties(match.node),
        path: match.path,
        pmPos: match.pos
      }));
    },
    scrollToContentControl: (filter) => {
      const view = pagedEditorRef.current?.getView();
      if (!view) {
        return false;
      }
      const match = findBlockSdtMatch(view.state.doc, filter);
      if (!match) {
        return false;
      }
      const inside = match.pos + 1;
      const $pos = view.state.doc.resolve(inside);
      view.dispatch(view.state.tr.setSelection(TextSelection2.near($pos)));
      requestAnimationFrame(() => {
        pagedEditorRef.current?.scrollToPosition(inside);
      });
      return true;
    },
    setContentControlContent: (filter, input, options = {}) => {
      const view = pagedEditorRef.current?.getView();
      if (!view) {
        return false;
      }
      const tr = typeof input === "string" ? setContentControlContentTr(view.state, filter, input, options) : setContentControlContentBlocksTr(view.state, filter, input, options);
      if (!tr) {
        return false;
      }
      view.dispatch(tr);
      return true;
    },
    setContentControlValue: (filter, input, options = {}) => {
      const view = pagedEditorRef.current?.getView();
      if (!view) {
        return false;
      }
      const tr = setContentControlValueTr(view.state, filter, input, options);
      if (!tr) {
        return false;
      }
      view.dispatch(tr);
      return true;
    },
    removeContentControl: (filter, options = {}) => {
      const view = pagedEditorRef.current?.getView();
      if (!view) {
        return false;
      }
      const tr = removeContentControlTr(view.state, filter, options);
      if (!tr) {
        return false;
      }
      view.dispatch(tr);
      return true;
    }
  }), [
    author,
    buildCurrentDocument,
    displayMode,
    readOnlyReason,
    notifyReadonlyEditAttempt,
    scrollPageInfo,
    handleFind,
    handleFindNext,
    handleFindPrevious,
    getFindResult,
    resetFindResult,
    handleSave,
    setZoomWithViewportAnchor,
    zoomRef,
    handleDirectPrint,
    openFind,
    openReplace,
    getCanonicalApi,
    loadParsedDocument,
    loadBuffer,
    updateComments,
    replaceComments,
    createComment,
    commentsRef,
    getCommentsDirty,
    getActiveEditorStory,
    refreshBodyHistoryAvailability
  ]);
  const displayModeItems = useMemo11(() => DISPLAY_MODES.map((mode) => ({
    value: mode,
    label: t(DISPLAY_MODE_LABEL_KEYS[mode])
  })), [t]);
  const activeHistoryAvailability = bodyHistoryAvailability;
  const toolbarChildren = toolbarExtra ?? null;
  const visibleCommentAuthorCount = commentAuthors.filter((commentAuthor) => visibleCommentAuthorSet.has(commentAuthor)).length;
  const allCommentAuthorsVisible = commentAuthors.length > 0 && showCommentsSidebar && visibleCommentAuthorCount === commentAuthors.length;
  const commentVisibilityLabel = visibleCommentAuthorCount === commentAuthors.length ? t("comments.showAll") : `${visibleCommentAuthorCount}/${commentAuthors.length}`;
  const showAllCommentAuthors = useCallback24(() => {
    setVisibleCommentAuthors(null);
    setShowCommentsSidebar(true);
  }, [setShowCommentsSidebar, setVisibleCommentAuthors]);
  const hideAllCommentAuthors = useCallback24(() => {
    setVisibleCommentAuthors(new Set);
    setShowCommentsSidebar(false);
    setActiveCommentId(null);
  }, [setActiveCommentId, setShowCommentsSidebar, setVisibleCommentAuthors]);
  const setCommentAuthorVisible = useCallback24((commentAuthor, visible) => {
    const next = new Set(visibleCommentAuthorSet);
    if (visible) {
      next.add(commentAuthor);
    } else {
      next.delete(commentAuthor);
    }
    setVisibleCommentAuthors(next);
    setShowCommentsSidebar(next.size > 0);
    if (next.size === 0) {
      setActiveCommentId(null);
    }
  }, [
    setActiveCommentId,
    setShowCommentsSidebar,
    setVisibleCommentAuthors,
    visibleCommentAuthorSet
  ]);
  const handleAllCommentAuthorsCheckedChange = useCallback24((checked) => {
    if (checked) {
      showAllCommentAuthors();
      return;
    }
    hideAllCommentAuthors();
  }, [hideAllCommentAuthors, showAllCommentAuthors]);
  const handleDisplayModeChange = useCallback24((value) => {
    if (isDisplayMode(value)) {
      setDisplayMode(value);
    }
  }, [setDisplayMode]);
  const handleAcceptActiveChange = useCallback24(() => {
    const view = pagedEditorRef.current?.getView();
    if (!view) {
      return;
    }
    const { from, to } = view.state.selection;
    const range = findChangeAtPosition2(view.state, from, to);
    resolveCanonicalReviewRange({
      editor: pagedEditorRef.current?.getEditor(),
      ...range,
      resolution: "accept"
    });
  }, []);
  const handleRejectActiveChange = useCallback24(() => {
    const view = pagedEditorRef.current?.getView();
    if (!view) {
      return;
    }
    const { from, to } = view.state.selection;
    const range = findChangeAtPosition2(view.state, from, to);
    resolveCanonicalReviewRange({
      editor: pagedEditorRef.current?.getEditor(),
      ...range,
      resolution: "reject"
    });
  }, []);
  const handlePreviousChange = useCallback24(() => {
    const view = pagedEditorRef.current?.getView();
    if (!view) {
      return;
    }
    const { from } = view.state.selection;
    const change = findPreviousChange(view.state, from);
    if (!change) {
      return;
    }
    view.dispatch(view.state.tr.setSelection(TextSelection2.create(view.state.doc, change.from, change.to)));
    view.focus();
    requestAnimationFrame(() => {
      pagedEditorRef.current?.scrollToPosition(change.from);
    });
  }, []);
  const handleNextChange = useCallback24(() => {
    const view = pagedEditorRef.current?.getView();
    if (!view) {
      return;
    }
    const { to } = view.state.selection;
    const change = findNextChange(view.state, to);
    if (!change) {
      return;
    }
    view.dispatch(view.state.tr.setSelection(TextSelection2.create(view.state.doc, change.from, change.to)));
    view.focus();
    requestAnimationFrame(() => {
      pagedEditorRef.current?.scrollToPosition(change.from);
    });
  }, []);
  const handleOpenInsertSymbol = useCallback24(() => setShowInsertSymbol(true), []);
  const handleEditorScroll = useCallback24((event) => {
    onScrollTopChange?.(event.currentTarget.scrollTop);
    requestAnimationFrame(syncCommentHighlightStyles);
  }, [onScrollTopChange, syncCommentHighlightStyles]);
  const handlePagedSelectionChange = useCallback24((_from, _to) => {
    const view = getActiveEditorView() ?? pagedEditorRef.current?.getView() ?? null;
    handleSelectionChange(view ? extractSelectionState(view.state) : null);
  }, [getActiveEditorView, handleSelectionChange]);
  const handleCommentClick = useCallback24((id) => setActiveCommentId(id), [setActiveCommentId]);
  const handleCommentResolve = useCallback24((id) => {
    if (applyCanonicalComment({ type: "resolve", id, status: "resolved" }) !== null)
      return;
    notifyReadonlyEditAttempt();
  }, [applyCanonicalComment, notifyReadonlyEditAttempt]);
  const handleCommentDelete = useCallback24((id) => {
    const result = applyCanonicalComment({ type: "delete", id });
    if (result === null) {
      notifyReadonlyEditAttempt();
      return;
    }
    if (result.status === "applied" && activeCommentId === id)
      setActiveCommentId(null);
  }, [
    activeCommentId,
    applyCanonicalComment,
    notifyReadonlyEditAttempt,
    setActiveCommentId
  ]);
  const handleCommentReply = useCallback24((id, text) => {
    if (applyCanonicalComment({
      type: "create",
      text,
      author,
      anchor: { kind: "reply", parentId: id }
    }) !== null)
      return;
    notifyReadonlyEditAttempt();
  }, [applyCanonicalComment, author, notifyReadonlyEditAttempt]);
  const handleAddComment = useCallback24((addText) => {
    const view = pagedEditorRef.current?.getView();
    if (!view || !commentSelectionRange) {
      return false;
    }
    const result = applyCanonicalComment({
      type: "create",
      text: addText,
      author,
      anchor: {
        kind: "selection",
        ...commentSelectionRange,
        story: "main"
      }
    });
    if (result !== null) {
      if (result?.status !== "applied")
        return false;
      setVisibleCommentAuthors((current) => {
        if (current === null)
          return null;
        const next = new Set(current);
        const created = result.comments.find(({ id }) => id === result.commentId);
        if (created)
          next.add(getCommentAuthorKey(created.author));
        return next;
      });
      if (result.commentId !== undefined)
        setActiveCommentId(result.commentId);
      setIsAddingComment(false);
      setCommentSelectionRange(null);
      setAddCommentYPosition(null);
      return true;
    }
    notifyReadonlyEditAttempt();
    return false;
  }, [
    author,
    applyCanonicalComment,
    commentSelectionRange,
    notifyReadonlyEditAttempt,
    setActiveCommentId,
    setAddCommentYPosition,
    setCommentSelectionRange,
    setIsAddingComment,
    setVisibleCommentAuthors
  ]);
  const handleTrackedChangeReply = useCallback24((revisionId, text) => {
    if (applyCanonicalComment({
      type: "create",
      text,
      author,
      anchor: { kind: "revision", story: "main", revisionId }
    }) !== null)
      return;
    notifyReadonlyEditAttempt();
  }, [applyCanonicalComment, author, notifyReadonlyEditAttempt]);
  const handleCancelAddComment = useCallback24(() => {
    setIsAddingComment(false);
    setCommentSelectionRange(null);
    setAddCommentYPosition(null);
  }, [setAddCommentYPosition, setCommentSelectionRange, setIsAddingComment]);
  const resolveSidebarChangeRevisionId = useCallback24((from, to) => {
    const entry = trackedChangesRef.current.find((candidate) => {
      return candidate.from === from && candidate.to === to;
    });
    return entry?.revisionId ?? null;
  }, []);
  const handleSidebarAcceptChange = useCallback24((from, to) => {
    const view = pagedEditorRef.current?.getView();
    if (!view) {
      return;
    }
    const revisionId = resolveSidebarChangeRevisionId(from, to);
    if (revisionId === null) {
      return;
    }
    const editor = pagedEditorRef.current?.getEditor();
    if (editor?.getCanonicalDocument())
      editor.resolveCanonicalRevisions([revisionId], "accept");
    extractTrackedChanges();
  }, [extractTrackedChanges, resolveSidebarChangeRevisionId]);
  const handleSidebarRejectChange = useCallback24((from, to) => {
    const view = pagedEditorRef.current?.getView();
    if (!view) {
      return;
    }
    const revisionId = resolveSidebarChangeRevisionId(from, to);
    if (revisionId === null) {
      return;
    }
    const editor = pagedEditorRef.current?.getEditor();
    if (editor?.getCanonicalDocument())
      editor.resolveCanonicalRevisions([revisionId], "reject");
    extractTrackedChanges();
  }, [extractTrackedChanges, resolveSidebarChangeRevisionId]);
  const commentsPageWidth = history.state?.package.document.finalSectionProperties?.pageWidth;
  const dismissCommentsDrawer = useCallback24(() => {
    if (isAddingComment) {
      handleCancelAddComment();
    }
    setPanelOverlay("none");
    setShowCommentsSidebar(false);
    setActiveCommentId(null);
  }, [
    handleCancelAddComment,
    isAddingComment,
    setActiveCommentId,
    setPanelOverlay,
    setShowCommentsSidebar
  ]);
  useEffect16(() => {
    if (isAddingComment && panelLayout.comments === "drawer") {
      setPanelOverlay("comments");
    }
  }, [isAddingComment, panelLayout.comments, setPanelOverlay]);
  const toggleComments = useCallback24(() => {
    if (commentsSurface === "drawer") {
      dismissCommentsDrawer();
      return;
    }
    if (commentsSurface === "column") {
      setShowCommentsSidebar(false);
      setActiveCommentId(null);
      return;
    }
    if (visibleCommentAuthorSet.size === 0) {
      setVisibleCommentAuthors(null);
    }
    setShowCommentsSidebar(true);
    if (layoutWithCommentsOpen().comments === "drawer") {
      setPanelOverlay("comments");
    }
  }, [
    commentsSurface,
    dismissCommentsDrawer,
    layoutWithCommentsOpen,
    setActiveCommentId,
    setPanelOverlay,
    setShowCommentsSidebar,
    setVisibleCommentAuthors,
    visibleCommentAuthorSet.size
  ]);
  const openCommentThreadCount = useMemo11(() => countOpenCommentThreads(comments), [comments]);
  useLayoutEffect12(() => {
    toggleCommentsRef.current = toggleComments;
  });
  const commentsShown = commentsSurface !== null;
  const onCommentsShownChangeRef = useRef19(onCommentsShownChange);
  useLayoutEffect12(() => {
    onCommentsShownChangeRef.current = onCommentsShownChange;
  });
  useEffect16(() => {
    onCommentsShownChangeRef.current?.({
      shown: commentsShown,
      openThreads: openCommentThreadCount
    });
  }, [commentsShown, openCommentThreadCount]);
  const outlineToggle = (() => {
    if (panelLayout.outline !== "drawer" && panelLayout.outline !== "expanded") {
      return "absent";
    }
    return panelOverlay === "outline" ? "open" : "closed";
  })();
  const commentsSidebarOverlay = useMemo11(() => {
    if (commentsSurface === null) {
      return;
    }
    return /* @__PURE__ */ jsx16(Suspense3, {
      fallback: null,
      children: /* @__PURE__ */ jsx16(CommentsSidebar, {
        surface: commentsSurface,
        onDismiss: dismissCommentsDrawer,
        activeCommentId,
        comments: visibleComments,
        anchorPositions,
        pageWidth: commentsPageWidth ? Math.round(commentsPageWidth / 15) : 816,
        columnStart: panelLayout.commentsColumnStart,
        scrollContainer,
        onCommentClick: handleCommentClick,
        onCommentResolve: handleCommentResolve,
        onCommentDelete: handleCommentDelete,
        onCommentReply: handleCommentReply,
        onAddComment: handleAddComment,
        onTrackedChangeReply: handleTrackedChangeReply,
        onCancelAddComment: handleCancelAddComment,
        onAcceptChange: handleSidebarAcceptChange,
        onRejectChange: handleSidebarRejectChange,
        isAddingComment,
        addCommentYPosition,
        topOffset: 0
      })
    });
  }, [
    activeCommentId,
    addCommentYPosition,
    anchorPositions,
    commentsPageWidth,
    handleAddComment,
    handleCancelAddComment,
    handleCommentClick,
    handleCommentDelete,
    handleCommentReply,
    handleCommentResolve,
    handleSidebarAcceptChange,
    handleSidebarRejectChange,
    handleTrackedChangeReply,
    isAddingComment,
    commentsSurface,
    dismissCommentsDrawer,
    panelLayout.commentsColumnStart,
    scrollContainer,
    visibleComments
  ]);
  const getActiveHfView = useCallback24(() => activeHfRId ? pagedEditorRef.current?.getHfView(activeHfRId) ?? null : null, [activeHfRId]);
  const insertActivePageField = useCallback24((field) => {
    if (!activeHfRId)
      return false;
    return pagedEditorRef.current?.insertHeaderFooterPageField(activeHfRId, field) ?? false;
  }, [activeHfRId]);
  const handleCanvasMouseDown = useCallback24((event) => {
    containedHandler((e) => {
      if (e.target !== e.currentTarget)
        return;
      e.preventDefault();
      pagedEditorRef.current?.focus();
    })(event);
  }, []);
  const handleOutlineHeadingClick = useCallback24((pmPos) => {
    pagedEditorRef.current?.scrollToPosition(pmPos);
    let attempts = 0;
    const flash = () => {
      attempts++;
      const container = scrollContainerRef.current;
      if (!container) {
        return;
      }
      const element = container.querySelector(`.layout-page-content ${paintedStartSelector(pmPos)}`);
      if (element) {
        delete element.dataset["folioOutlineFlash"];
        element.offsetWidth;
        element.dataset["folioOutlineFlash"] = "";
        return;
      }
      if (attempts < 30) {
        requestAnimationFrame(flash);
      }
    };
    requestAnimationFrame(flash);
  }, []);
  const handleOutlineJump = useCallback24(({ id, pmPos }) => {
    markHeadingJumped(id);
    handleOutlineHeadingClick(pmPos);
  }, [handleOutlineHeadingClick, markHeadingJumped]);
  const handleTextContextAction = useCallback24((action) => {
    handleContextMenuAction(action);
  }, [handleContextMenuAction]);
  const getBodyEditorView = useCallback24(() => pagedEditorRef.current?.getView() ?? null, []);
  const getContentControlEventRoot = useCallback24(() => {
    if (readOnly) {
      return null;
    }
    const root = containerRef.current?.querySelector(".paged-editor__pages");
    return root instanceof HTMLElement ? root : null;
  }, [readOnly]);
  const closeTableProperties = useCallback24(() => setTablePropsOpen(false), []);
  const applyTableProperties = useCallback24((props) => {
    const view = getActiveEditorView();
    if (view) {
      executeEditorCommand2(view, setTableProperties(props));
    }
  }, [getActiveEditorView]);
  const closeImagePosition = useCallback24(() => setImagePositionOpen(false), [setImagePositionOpen]);
  const closeImageProperties = useCallback24(() => setImagePropsOpen(false), [setImagePropsOpen]);
  const closePageSetup = useCallback24(() => setShowPageSetup(false), []);
  const closeFootnoteProperties = useCallback24(() => setFootnotePropsOpen(false), []);
  const closeInsertSymbol = useCallback24(() => setShowInsertSymbol(false), []);
  const insertSymbol = useCallback24((symbol) => {
    const view = getActiveEditorView();
    if (view) {
      view.dispatch(view.state.tr.insertText(symbol).scrollIntoView());
    }
  }, [getActiveEditorView]);
  const imagePropertiesCurrentData = useMemo11(() => buildImagePropertiesData(state.pmImageContext), [state.pmImageContext]);
  const { close: closeFindDialog } = findReplace;
  const findReplaceDialog = useMemo11(() => ({
    state: findReplace.state,
    onClose: () => {
      closeFindDialog();
      resetFindResult();
    },
    onFind: handleFind,
    onQueryChange: handleQueryChange,
    onFindNext: handleFindNext,
    onFindPrevious: handleFindPrevious,
    onReplace: handleReplace,
    onReplaceAll: handleReplaceAll,
    currentSearch: currentFindSearch,
    readOnly
  }), [
    currentFindSearch,
    readOnly,
    closeFindDialog,
    findReplace.state,
    handleFind,
    handleQueryChange,
    handleFindNext,
    handleFindPrevious,
    handleReplace,
    handleReplaceAll,
    resetFindResult
  ]);
  const tablePropertiesDialog = useMemo11(() => {
    const table = state.pmTableContext?.table;
    return {
      isOpen: tablePropsOpen,
      onClose: closeTableProperties,
      onApply: applyTableProperties,
      currentProps: table ? expectTableAttrs(table) : undefined
    };
  }, [
    applyTableProperties,
    closeTableProperties,
    state.pmTableContext,
    tablePropsOpen
  ]);
  const imagePositionDialog = useMemo11(() => ({
    isOpen: imagePositionOpen,
    onClose: closeImagePosition,
    onApply: handleApplyImagePosition
  }), [closeImagePosition, handleApplyImagePosition, imagePositionOpen]);
  const imagePropertiesDialog = useMemo11(() => ({
    isOpen: imagePropsOpen,
    onClose: closeImageProperties,
    onApply: handleApplyImageProperties,
    currentData: imagePropertiesCurrentData
  }), [
    closeImageProperties,
    handleApplyImageProperties,
    imagePropertiesCurrentData,
    imagePropsOpen
  ]);
  const finalSectionProperties = history.state?.package.document.finalSectionProperties;
  const pageSetupDialog = useMemo11(() => ({
    isOpen: showPageSetup,
    onClose: closePageSetup,
    onApply: handlePageSetupApply,
    currentProps: finalSectionProperties
  }), [
    closePageSetup,
    finalSectionProperties,
    handlePageSetupApply,
    showPageSetup
  ]);
  const footnotePropertiesDialog = useMemo11(() => ({
    isOpen: footnotePropsOpen,
    onClose: closeFootnoteProperties,
    onApply: handleApplyFootnoteProperties,
    footnotePr: finalSectionProperties?.footnotePr,
    endnotePr: finalSectionProperties?.endnotePr
  }), [
    closeFootnoteProperties,
    finalSectionProperties,
    footnotePropsOpen,
    handleApplyFootnoteProperties
  ]);
  const closeNumberingValueDialog = useCallback24(() => setNumberingValueDialogOpen(false), []);
  const applyNumberingValue = useCallback24((value) => {
    const view = getActiveEditorView();
    if (view) {
      executeEditorCommand2(view, setNumberingValue(value));
    }
  }, [getActiveEditorView]);
  const numberingValueDialog = useMemo11(() => ({
    isOpen: numberingValueDialogOpen,
    onClose: closeNumberingValueDialog,
    onApply: applyNumberingValue
  }), [
    applyNumberingValue,
    closeNumberingValueDialog,
    numberingValueDialogOpen
  ]);
  const insertSymbolDialog = useMemo11(() => ({
    isOpen: showInsertSymbol,
    onClose: closeInsertSymbol,
    onInsert: insertSymbol
  }), [closeInsertSymbol, insertSymbol, showInsertSymbol]);
  const containerStyle = {
    position: "relative",
    display: "flex",
    flexDirection: "column",
    height: "100%",
    width: "100%",
    backgroundColor: "var(--muted)",
    ...style
  };
  const mainContentStyle = {
    display: "flex",
    flex: 1,
    minHeight: 0,
    minWidth: 0,
    flexDirection: "row"
  };
  const panelsRowStyle = {
    position: "relative",
    display: "flex",
    flex: 1,
    minHeight: 0,
    minWidth: 0
  };
  const editorContainerStyle = {
    flex: 1,
    minHeight: 0,
    minWidth: 0,
    overflow: "auto",
    position: "relative"
  };
  if (showToolbar && !readOnlyProp)
    preloadDefaultPrimitives(components);
  if (state.documentLoad.status === "loading" && (!preserveDocumentWhileLoading || !history.state)) {
    return /* @__PURE__ */ jsx16(FolioUIOverridesProvider, {
      components,
      children: /* @__PURE__ */ jsx16("div", {
        className: `folio-root folio-editor folio-editor-loading ${className}`,
        style: containerStyle,
        "data-testid": "folio-editor",
        children: loadingIndicator || /* @__PURE__ */ jsx16(DefaultLoadingIndicator, {})
      })
    });
  }
  if (state.documentLoad.status === "error") {
    return /* @__PURE__ */ jsx16(FolioUIOverridesProvider, {
      components,
      children: /* @__PURE__ */ jsx16("div", {
        className: `folio-root folio-editor folio-editor-error ${className}`,
        style: containerStyle,
        "data-testid": "folio-editor",
        children: /* @__PURE__ */ jsx16(ParseError, {
          message: state.documentLoad.message
        })
      })
    });
  }
  if (!history.state) {
    return /* @__PURE__ */ jsx16(FolioUIOverridesProvider, {
      components,
      children: /* @__PURE__ */ jsx16("div", {
        className: `folio-root folio-editor folio-editor-empty ${className}`,
        style: containerStyle,
        "data-testid": "folio-editor",
        children: placeholder || /* @__PURE__ */ jsx16(DefaultPlaceholder, {})
      })
    });
  }
  return /* @__PURE__ */ jsx16(FolioUIOverridesProvider, {
    components,
    children: /* @__PURE__ */ jsx16(ErrorProvider, {
      children: /* @__PURE__ */ jsx16(ErrorBoundary, {
        onError: handleEditorError,
        children: /* @__PURE__ */ jsxs12("div", {
          ref: containerRef,
          className: `folio-root folio-editor${displayMode !== "all-markup" ? ` folio-root--${displayMode}` : ""}${canEditHeaderFooter ? "" : " folio-no-hf-edit"} ${className}`,
          style: containerStyle,
          "data-testid": "folio-editor",
          "data-folio-format-painter": formatPainterMode !== "off" ? "armed" : undefined,
          children: [
            /* @__PURE__ */ jsx16("div", {
              inert: isInitialFitPending,
              style: isInitialFitPending ? { ...mainContentStyle, visibility: "hidden" } : mainContentStyle,
              children: /* @__PURE__ */ jsxs12("div", {
                style: {
                  position: "relative",
                  flex: 1,
                  minHeight: 0,
                  minWidth: 0,
                  display: "flex",
                  flexDirection: "column"
                },
                children: [
                  showToolbar && !readOnlyProp && /* @__PURE__ */ jsx16("div", {
                    className: "z-50 flex flex-shrink-0 flex-col gap-0 bg-[var(--doc-page)]",
                    children: /* @__PURE__ */ jsx16(Suspense3, {
                      fallback: toolbarPlaceholder,
                      children: /* @__PURE__ */ jsx16(DocxEditorToolbar, {
                        currentFormatting: state.selectionFormatting,
                        onFormat: handleFormat,
                        onUndo: undoActiveEditor,
                        onRedo: redoActiveEditor,
                        canUndo: activeHistoryAvailability.canUndo,
                        canRedo: activeHistoryAvailability.canRedo,
                        theme: history.state.package.theme || theme || null,
                        fontFamilies,
                        showZoomControl,
                        zoom,
                        onZoomChange: setZoomWithViewportAnchor,
                        rulerVisible,
                        onToggleRuler: toggleRuler,
                        editorRef: editorContentRef,
                        onRefocusEditor: focusActiveEditor,
                        formatPainterActive: formatPainterMode !== "off",
                        onFormatPainter: handleFormatPainter,
                        onImageWrapType: handleImageWrapType,
                        onImageTransform: handleImageTransform,
                        onOpenImageProperties: handleOpenImageProperties,
                        onTableAction: handleTableAction,
                        onInsertImage,
                        onInsertTable,
                        showTableInsert,
                        onInsertPageBreak,
                        onInsertTOC,
                        onInsertSymbol: handleOpenInsertSymbol,
                        outlineToggle,
                        onToggleOutline: toggleOutlineOverlay,
                        commentsShown: commentsSurface !== null,
                        commentCount: openCommentThreadCount,
                        onToggleComments: toggleComments,
                        showReviewControls,
                        readOnly: toolbarReadOnly,
                        trackChangesOn,
                        toggleTrackChanges,
                        displayMode,
                        displayModeItems,
                        handleDisplayModeChange,
                        commentsCount: comments.length,
                        showCommentsSidebar,
                        visibleCommentAuthorCount,
                        commentVisibilityLabel,
                        allCommentAuthorsVisible,
                        handleAllCommentAuthorsCheckedChange,
                        hideAllCommentAuthors,
                        commentAuthors,
                        visibleCommentAuthorSet,
                        setCommentAuthorVisible,
                        activeTrackedChange: state.activeTrackedChange,
                        handleAcceptActiveChange,
                        handleRejectActiveChange,
                        handlePreviousChange,
                        handleNextChange,
                        ...history.state.package.styles?.styles ? {
                          documentStyles: history.state.package.styles.styles
                        } : {},
                        ...state.pmImageContext ? { imageContext: state.pmImageContext } : {},
                        ...state.pmTableContext ? { tableContext: state.pmTableContext } : {},
                        children: toolbarChildren
                      })
                    })
                  }),
                  /* @__PURE__ */ jsxs12("div", {
                    ref: attachPanelsRow,
                    className: "folio-panels-row",
                    style: panelsRowStyle,
                    "data-folio-panel-tier": panelLayout.tier,
                    "data-folio-outline": panelLayout.outline,
                    "data-folio-comments": panelLayout.comments,
                    children: [
                      panelLayout.outline !== "none" && panelLayout.outline !== "drawer" && /* @__PURE__ */ jsx16(DocumentOutline, {
                        headings: visibleOutlineHeadings,
                        available: outlineHeadings.length > 1,
                        outlineDepth,
                        onOutlineDepthChange: handleOutlineDepthChange,
                        scrollContainerRef,
                        docSize: editorController?.getView()?.state.doc.content.size ?? 0,
                        activeId: activeHeadingId,
                        onJump: handleOutlineJump,
                        surface: panelLayout.outline,
                        width: panelLayout.outlineTrackWidth,
                        expanded: panelOverlay === "outline",
                        onExpand: toggleOutlineOverlay,
                        ...panelLayout.outline === "expanded" ? { onClose: closePanelOverlay } : {}
                      }),
                      /* @__PURE__ */ jsxs12("div", {
                        ref: attachScrollContainer,
                        style: editorContainerStyle,
                        "data-folio-scroll": "",
                        onScroll: handleEditorScroll,
                        children: [
                          rulerVisible && !readOnly && /* @__PURE__ */ jsx16("div", {
                            "data-testid": "folio-horizontal-ruler",
                            style: {
                              position: "sticky",
                              top: 0,
                              zIndex: 20,
                              display: "flex",
                              justifyContent: "center",
                              flexShrink: 0,
                              paddingBlock: 4,
                              paddingLeft: 20,
                              paddingRight: 20 + panelLayout.commentsGutter,
                              minWidth: twipsToPixels2(effectiveSectionProperties?.pageWidth ?? 12240) * zoom + 40 + panelLayout.commentsGutter,
                              background: "var(--doc-canvas-surface)",
                              transition: "padding 0.2s ease"
                            },
                            children: /* @__PURE__ */ jsx16(Suspense3, {
                              fallback: horizontalRulerPlaceholder,
                              children: /* @__PURE__ */ jsx16(HorizontalRuler, {
                                sectionProps: effectiveSectionProperties ?? null,
                                zoom,
                                unit: rulerUnit,
                                editable: !readOnly,
                                onLeftMarginChange: handleLeftMarginChange,
                                onRightMarginChange: handleRightMarginChange,
                                indentLeft: state.paragraphIndentLeft,
                                indentRight: state.paragraphIndentRight,
                                onIndentLeftChange: handleIndentLeftChange,
                                onIndentRightChange: handleIndentRightChange,
                                firstLineIndent: state.paragraphFirstLineIndent,
                                hangingIndent: state.paragraphHangingIndent,
                                onFirstLineIndentChange: handleFirstLineIndentChange,
                                tabStops: state.paragraphTabs,
                                onTabStopRemove: handleTabStopRemove
                              })
                            })
                          }),
                          /* @__PURE__ */ jsx16("div", {
                            style: {
                              display: "flex",
                              flex: 1,
                              minHeight: 0,
                              position: "relative"
                            },
                            children: /* @__PURE__ */ jsxs12("div", {
                              ref: attachEditorContent,
                              style: { position: "relative", flex: 1, minWidth: 0 },
                              onMouseDown: handleCanvasMouseDown,
                              onContextMenu: handleEditorContextMenu,
                              children: [
                                rulerVisible && !readOnly && /* @__PURE__ */ jsx16("div", {
                                  style: {
                                    position: "absolute",
                                    left: 0,
                                    top: 0,
                                    zIndex: 20,
                                    paddingTop: VIEWPORT_PADDING_TOP * zoom
                                  },
                                  children: /* @__PURE__ */ jsx16(Suspense3, {
                                    fallback: null,
                                    children: /* @__PURE__ */ jsx16(VerticalRuler, {
                                      sectionProps: effectiveSectionProperties ?? null,
                                      zoom,
                                      unit: rulerUnit,
                                      editable: !readOnly,
                                      onTopMarginChange: handleTopMarginChange,
                                      onBottomMarginChange: handleBottomMarginChange
                                    })
                                  })
                                }),
                                /* @__PURE__ */ jsx16(PagedEditor, {
                                  accessibleName,
                                  ref: attachPagedEditor,
                                  document: history.state,
                                  historyShortcuts,
                                  ...onCanonicalHistory === undefined ? {} : { onCanonicalHistory },
                                  ...onCanonicalHistoryDrop === undefined ? {} : { onCanonicalHistoryDrop },
                                  ...onCanonicalPasteWarnings === undefined ? {} : { onCanonicalPasteWarnings },
                                  documentIO,
                                  documentIdentity: loadedDocumentIdentity,
                                  markupView: displayMode,
                                  showCommentHighlights,
                                  altChunkMarkerText: t("contentNotDisplayed"),
                                  ...fonts !== undefined ? { fonts } : {},
                                  theme: history.state.package.theme || theme || null,
                                  hasTitlePg,
                                  headerContent,
                                  footerContent,
                                  firstPageHeaderContent,
                                  firstPageFooterContent,
                                  headerContentRId: activeHeaderRId,
                                  footerContentRId: activeFooterRId,
                                  firstPageHeaderContentRId: activeFirstHeaderRId,
                                  firstPageFooterContentRId: activeFirstFooterRId,
                                  onHeaderFooterDoubleClick: handleHeaderFooterStoryOpen,
                                  hfEditMode: canEditHeaderFooter ? hfEditPosition : null,
                                  activeHeaderFooterRId: canEditHeaderFooter ? activeHfRId : null,
                                  onBodyClick: handleBodyClick,
                                  onActiveNoteStoryChange: handleActiveNoteStoryChange,
                                  zoom,
                                  ...pageRenderer === undefined ? {} : { pageRenderer },
                                  showMarginGuides,
                                  ...marginGuideColor !== undefined ? { marginGuideColor } : {},
                                  readOnly,
                                  onDocumentChange: applyDocumentChange,
                                  extensionManager,
                                  suggestionModeActive: editingMode === "suggesting",
                                  suggestionAuthor: author,
                                  ...onCopy !== undefined ? { onCopy } : {},
                                  ...onCut !== undefined ? { onCut } : {},
                                  ...onPaste !== undefined ? { onPaste } : {},
                                  ...onReadonlyEditAttempt !== undefined ? {
                                    onReadOnlyEditAttempt: notifyReadonlyEditAttempt
                                  } : {},
                                  onSelectionChange: handlePagedSelectionChange,
                                  ...onSelectionTextChange !== undefined ? { onSelectionTextChange } : {},
                                  onEditorViewReady: handleBodyViewReady,
                                  externalPlugins: editorPlugins,
                                  showTemplateDirectives,
                                  ...canonicalRoom !== undefined ? { canonicalRoom } : {},
                                  onHyperlinkClick: handleHyperlinkClick,
                                  onContextMenu: handleContextMenu,
                                  pageEndGutter: panelLayout.commentsGutter,
                                  anchorPositionMode: "comments",
                                  anonymizationTerms,
                                  derivedFields,
                                  onAnonymizationMatchesChange,
                                  onAnonymizationTermClick,
                                  onAutocompleteChange,
                                  selectedAnonymizationCanonical,
                                  anonymizationSelectionSeq,
                                  ...showCommentsSidebar ? { onAnchorPositionsChange: setAnchorPositions } : {},
                                  onPagesLayout: handlePagesLayout,
                                  onError: handleEditorError,
                                  scrollContainerRef,
                                  sidebarOverlay: commentsSidebarOverlay
                                }),
                                floatingCommentBtn !== null && !isAddingComment && !readOnly && /* @__PURE__ */ jsx16(Tooltip, {
                                  content: "Add comment",
                                  side: "bottom",
                                  delayMs: 300,
                                  children: /* @__PURE__ */ jsx16("button", {
                                    type: "button",
                                    "aria-label": "Add comment",
                                    onMouseDown: (e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                    },
                                    onClick: (e) => {
                                      e.stopPropagation();
                                      const view = pagedEditorRef.current?.getView();
                                      if (!view) {
                                        setFloatingCommentBtn(null);
                                        return;
                                      }
                                      const capturedRange = {
                                        from: floatingCommentBtn.from,
                                        to: floatingCommentBtn.to
                                      };
                                      const currentSelection = view.state.selection;
                                      const safeRange = resolveCommentCreationRange({
                                        docSize: view.state.doc.content.size,
                                        capturedRange,
                                        currentRange: {
                                          from: currentSelection.from,
                                          to: currentSelection.to
                                        },
                                        savedRange: lastSelectionRef.current
                                      });
                                      if (!safeRange) {
                                        setCommentSelectionRange(null);
                                        setFloatingCommentBtn(null);
                                        return;
                                      }
                                      setCommentSelectionRange(safeRange);
                                      const yPos = findSelectionYPosition(scrollContainerRef.current, editorContentRef.current, safeRange.from);
                                      setAddCommentYPosition(yPos ?? floatingCommentBtn.top);
                                      setShowCommentsSidebar(true);
                                      setIsAddingComment(true);
                                      setFloatingCommentBtn(null);
                                    },
                                    style: {
                                      position: "absolute",
                                      top: floatingCommentBtn.top,
                                      left: floatingCommentBtn.left,
                                      transform: "translate(-50%, -50%)",
                                      zIndex: 50,
                                      width: 28,
                                      height: 28,
                                      borderRadius: 6,
                                      border: "1px solid var(--doc-border)",
                                      backgroundColor: "var(--doc-page)",
                                      color: "var(--doc-text-muted)",
                                      cursor: "pointer",
                                      display: "flex",
                                      alignItems: "center",
                                      justifyContent: "center",
                                      boxShadow: "0 2px 8px var(--doc-border)",
                                      transition: "background-color 0.15s, box-shadow 0.15s"
                                    },
                                    onMouseOver: (e) => {
                                      e.currentTarget.style.backgroundColor = "rgba(26, 115, 232, 0.08)";
                                      e.currentTarget.style.boxShadow = "0 1px 4px rgba(26, 115, 232, 0.3)";
                                    },
                                    onFocus: (e) => {
                                      e.currentTarget.style.backgroundColor = "rgba(26, 115, 232, 0.08)";
                                    },
                                    onMouseOut: (e) => {
                                      e.currentTarget.style.backgroundColor = "var(--doc-canvas, #fff)";
                                      e.currentTarget.style.boxShadow = "0 1px 3px rgba(60,64,67,0.2)";
                                    },
                                    onBlur: (e) => {
                                      e.currentTarget.style.backgroundColor = "var(--doc-canvas, #fff)";
                                    },
                                    children: /* @__PURE__ */ jsx16(SquarePenIcon, {
                                      size: 16
                                    })
                                  })
                                }),
                                canEditHeaderFooter && hfEditPosition && (() => {
                                  const activeHf = (() => {
                                    if (hfEditIsFirstPage) {
                                      return (() => {
                                        if (hfEditPosition === "header") {
                                          return firstPageHeaderContent;
                                        }
                                        return firstPageFooterContent;
                                      })();
                                    }
                                    if (hfEditPosition === "header") {
                                      return headerContent;
                                    }
                                    return footerContent;
                                  })();
                                  if (!activeHf) {
                                    return null;
                                  }
                                  const parentEl = editorContentElement;
                                  if (!parentEl) {
                                    return null;
                                  }
                                  return /* @__PURE__ */ jsx16(InlineHeaderFooterEditor, {
                                    ref: hfEditorRef,
                                    position: hfEditPosition,
                                    targetSelector: hfEditPosition === "header" ? ".layout-page-header" : ".layout-page-footer",
                                    parentElement: parentEl,
                                    getActiveView: getActiveHfView,
                                    insertField: insertActivePageField,
                                    onClose: handleBodyClick,
                                    onRemove: handleRemoveHeaderFooter
                                  });
                                })()
                              ]
                            })
                          })
                        ]
                      }),
                      commentsSurface === "drawer" && /* @__PURE__ */ jsx16(PanelScrim, {
                        onDismiss: dismissCommentsDrawer
                      })
                    ]
                  }),
                  scrollPageInfo.totalPages > 1 && /* @__PURE__ */ jsx16("div", {
                    style: {
                      position: "absolute",
                      right: 24,
                      top: "50%",
                      transform: "translateY(-50%)",
                      backgroundColor: "var(--doc-text)",
                      color: "var(--doc-page)",
                      padding: "6px 12px",
                      borderRadius: "4px",
                      fontSize: "12px",
                      fontWeight: 500,
                      whiteSpace: "nowrap",
                      pointerEvents: "none",
                      zIndex: 1000,
                      opacity: scrollPageInfo.visible ? 1 : 0,
                      transition: "opacity 0.3s ease",
                      userSelect: "none"
                    },
                    "aria-live": "polite",
                    role: "status",
                    children: t("viewer.pageOfTotal", {
                      current: String(scrollPageInfo.currentPage),
                      total: String(scrollPageInfo.totalPages)
                    })
                  })
                ]
              })
            }),
            isInitialFitPending && /* @__PURE__ */ jsx16("div", {
              style: {
                position: "absolute",
                inset: 0,
                display: "flex",
                flexDirection: "column"
              },
              children: loadingIndicator || /* @__PURE__ */ jsx16(DefaultLoadingIndicator, {})
            }),
            /* @__PURE__ */ jsx16(HyperlinkPopup, {
              data: hyperlinkPopupData,
              onNavigate: handleHyperlinkPopupNavigate,
              onCopy: handleHyperlinkPopupCopy,
              onEdit: handleHyperlinkPopupEdit,
              onRemove: handleHyperlinkPopupRemove,
              onClose: handleHyperlinkPopupClose,
              readOnly
            }),
            contextMenu.isOpen && /* @__PURE__ */ jsx16(Suspense3, {
              fallback: null,
              children: /* @__PURE__ */ jsx16(TextContextMenu, {
                isOpen: contextMenu.isOpen,
                position: contextMenu.position,
                hasSelection: contextMenu.hasSelection,
                isEditable: !readOnly,
                items: contextMenuItems,
                onAction: handleTextContextAction,
                onClose: handleContextMenuClose
              })
            }),
            /* @__PURE__ */ jsx16(Suspense3, {
              fallback: null,
              children: /* @__PURE__ */ jsx16(ContentControlWidgetsOverlay, {
                getEventRoot: getContentControlEventRoot,
                getEditorView: getBodyEditorView
              })
            }),
            /* @__PURE__ */ jsx16(DocxEditorDialogs, {
              findReplace: findReplaceDialog,
              tableProperties: tablePropertiesDialog,
              imagePosition: imagePositionDialog,
              imageProperties: imagePropertiesDialog,
              pageSetup: pageSetupDialog,
              footnoteProperties: footnotePropertiesDialog,
              insertSymbol: insertSymbolDialog,
              setNumberingValue: numberingValueDialog
            }),
            /* @__PURE__ */ jsx16("input", {
              ref: imageInputRef,
              type: "file",
              accept: "image/*",
              style: { display: "none" },
              onChange: handleImageFileChange
            })
          ]
        })
      })
    })
  });
});
const DocxEditor = DocxEditorComponent;
// src/renderAsync.tsx
import React5 from "react";
import { createRoot } from "react-dom/client";
import { IntlProvider } from "use-intl";
import {
  getLoadedFolioMessages,
  loadFolioMessages
} from "@stll/folio-core/i18n/loadMessages";
import { messages as english } from "@stll/folio-core/i18n/messages/en";
import { jsx as jsx17 } from "react/jsx-runtime";
const renderAsync = (input, container, options) => {
  const { locale = "en", ...editorOptions } = options;
  return new Promise((resolve, reject) => {
    const ref = React5.createRef();
    let root = null;
    let settled = false;
    try {
      root = createRoot(container);
    } catch (error) {
      reject(error);
      return;
    }
    const handle = {
      save: async () => {
        const buffer = await (ref.current?.save() ?? Promise.resolve(null));
        if (!buffer) {
          return null;
        }
        return new Blob([buffer], {
          type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        });
      },
      getDocument: () => ref.current?.getDocument() ?? null,
      focus: () => {
        ref.current?.focus();
      },
      setZoom: (zoom) => {
        ref.current?.setZoom(zoom);
      },
      scrollToPosition: (pmPos) => {
        ref.current?.getEditorRef()?.scrollToPosition(pmPos);
      },
      scrollToPage: (pageNumber) => {
        ref.current?.scrollToPage(pageNumber);
      },
      destroy: () => {
        if (!settled) {
          settled = true;
          reject(new Error("Editor was destroyed before mounting completed."));
        }
        root?.unmount();
        root = null;
      }
    };
    const lifecycle = {
      onError(error) {
        editorOptions["onError"]?.(error);
        if (!settled) {
          settled = true;
          root?.unmount();
          root = null;
          reject(error);
        }
      },
      onChange(doc) {
        editorOptions["onChange"]?.(doc);
        if (!settled) {
          settled = true;
          resolve(handle);
        }
      }
    };
    const mountEditor = (messages) => {
      root?.render(/* @__PURE__ */ jsx17(IntlProvider, {
        locale,
        messages,
        children: /* @__PURE__ */ jsx17(DocxEditor, {
          ...editorOptions,
          documentBuffer: input,
          onError: lifecycle.onError,
          onChange: lifecycle.onChange,
          ref
        })
      }));
    };
    const loaded = getLoadedFolioMessages(locale);
    if (loaded) {
      mountEditor(loaded);
      return;
    }
    root.render(/* @__PURE__ */ jsx17("div", {
      "aria-busy": "true",
      className: `folio-root folio-editor folio-editor-loading ${editorOptions.className ?? ""}`,
      "data-testid": "folio-editor",
      style: { height: "100%", width: "100%", ...editorOptions.style },
      children: /* @__PURE__ */ jsx17(EditorLoadingIndicator, {})
    }));
    loadFolioMessages(locale).then((messages) => {
      mountEditor(messages);
      return;
    }, (error) => {
      editorOptions.onError?.(error instanceof Error ? error : new Error(String(error)));
      mountEditor(english);
      return;
    });
  });
};

// src/index.ts
import {
  insertImageFromFile as insertImageFromFile2,
  insertPageBreakInView,
  insertTableInView,
  insertTableOfContentsInView
} from "@stll/folio-core/prosemirror";
import {
  getDocumentWatermark,
  setDocumentWatermark
} from "@stll/folio-core/watermark";
import {
  createEmptyDocument
} from "@stll/folio-core/utils/createDocument";
import {
  extractDocumentStyleSet,
  extractDocumentStyleSetFromDocx,
  inspectDocumentStyles,
  inspectDocumentStylesFromDocx
} from "@stll/folio-core/style-sets/extract";
import {
  createStellaStyleDocumentPreset,
  createStellaStyleSet,
  STELLA_STYLE_SET_NAME
} from "@stll/folio-core/style-sets/stellaStyle";
import {
  DOCUMENT_PRESET_VERSION,
  DOCUMENT_STYLE_SET_VERSION
} from "@stll/folio-core/style-sets/types";
import { createDocx } from "@stll/folio-core/docx/createDocx";
import {
  deriveBlockId,
  getFolioParaIdFromBlockId as getFolioParaIdFromBlockId2,
  isFolioBlockId,
  isSequentialFolioBlockId
} from "@stll/folio-core/types/block-id";
import {
  DEFAULT_AI_SUGGESTION_PRESETS
} from "@stll/folio-core/ai-suggestions/types";
import {
  applySuggestions
} from "@stll/folio-core/ai-suggestions/apply";
import {
  createFolioAIEditSnapshot as createFolioAIEditSnapshot3,
  diffWordSegments,
  hashFolioAIBlockText,
  normalizeFolioAIBlockText
} from "@stll/folio-core/ai-edits";
import {
  resolveSuggestionAnchor,
  isSuggestionStale
} from "@stll/folio-core/ai-suggestions/conflict";
import {
  buildPositionalText
} from "@stll/folio-core/ai-suggestions/text-positions";
import {
  setAISuggestionsMeta,
  setFocusedSuggestionMeta
} from "@stll/folio-core/prosemirror/plugins/aiSuggestionDecorations";
import { scrollFolioPositionIntoView } from "@stll/folio-core/paged-layout/scrollToPmPosition";
import {
  getFolioCaretViewportRect,
  getFolioSelectionViewportRect
} from "@stll/folio-core/paged-layout/selectionViewportRect";
import {
  createAICitationDecorationsPlugin as createAICitationDecorationsPlugin2,
  setAICitationsMeta,
  setActiveCitationMeta
} from "@stll/folio-core/prosemirror/plugins/aiCitationDecorations";
import {
  getTemplateDirectives,
  scanDirectives
} from "@stll/folio-core/prosemirror/plugins/templateDirectives";
import {
  setTemplatePreviewValues
} from "@stll/folio-core/prosemirror/plugins/templatePreviewValues";
import {
  clearTemplateSlashMenu,
  consumeTemplateSlashQuery,
  getTemplateSlashMenu as getTemplateSlashMenu2,
  resetTemplateSlashQuery,
  templateSlashMenuKey
} from "@stll/folio-core/prosemirror/plugins/templateSlashMenu";
import {
  configureTiffDecoding
} from "@stll/folio-core/tiff-decoding";
import {
  configureHyphenationAssets,
  HYPHENATION_DICTIONARY_IDS,
  HyphenationDictionaryError,
  preloadHyphenationDictionaries
} from "@stll/folio-core/hyphenation";
import {
  configureFolioMessageAssets,
  FolioMessageCatalogError,
  loadFolioMessages as loadFolioMessages2,
  preloadFolioMessages
} from "@stll/folio-core/i18n/messages";
import {
  fromMarkdown,
  toMarkdown,
  toMarkdownResult
} from "@stll/folio-core/markdown";
export {
  AutocompleteCaretOverlay,
  DEFAULT_AI_SUGGESTION_PRESETS,
  DOCUMENT_PRESET_VERSION,
  DOCUMENT_STYLE_SET_VERSION,
  DocxEditor,
  FolioMessageCatalogError,
  FolioUIProvider2 as FolioUIProvider,
  FormattingBar2 as FormattingBar,
  HYPHENATION_DICTIONARY_IDS,
  HyphenationDictionaryError,
  STELLA_STYLE_SET_NAME,
  ZOOM_PRESETS,
  ZoomControl2 as ZoomControl,
  applySuggestions,
  buildPositionalText,
  clampZoom,
  clearTemplateSlashMenu,
  configureFolioMessageAssets,
  configureHyphenationAssets,
  configureTiffDecoding,
  consumeTemplateSlashQuery,
  createAICitationDecorationsPlugin2 as createAICitationDecorationsPlugin,
  createDocx,
  createEmptyDocument,
  createFolioAIEditSnapshot3 as createFolioAIEditSnapshot,
  createStellaStyleDocumentPreset,
  createStellaStyleSet,
  deriveBlockId,
  diffWordSegments,
  extractDocumentStyleSet,
  extractDocumentStyleSetFromDocx,
  formatZoom,
  fromMarkdown,
  getDocumentWatermark,
  getFolioCaretViewportRect,
  getFolioParaIdFromBlockId2 as getFolioParaIdFromBlockId,
  getFolioSelectionViewportRect,
  getTemplateDirectives,
  getTemplateSlashMenu2 as getTemplateSlashMenu,
  hashFolioAIBlockText,
  insertImageFromFile2 as insertImageFromFile,
  insertPageBreakInView,
  insertTableInView,
  insertTableOfContentsInView,
  inspectDocumentStyles,
  inspectDocumentStylesFromDocx,
  isFolioBlockId,
  isSequentialFolioBlockId,
  isSuggestionStale,
  loadFolioMessages2 as loadFolioMessages,
  normalizeFolioAIBlockText,
  parseZoom,
  preloadFolioMessages,
  preloadHyphenationDictionaries,
  renderAsync,
  resetTemplateSlashQuery,
  resolveSuggestionAnchor,
  scanDirectives,
  scrollFolioPositionIntoView,
  setAICitationsMeta,
  setAISuggestionsMeta,
  setActiveCitationMeta,
  setDocumentWatermark,
  setFocusedSuggestionMeta,
  setTemplatePreviewValues,
  templateSlashMenuKey,
  toMarkdown,
  toMarkdownResult,
  useWheelZoom
};
