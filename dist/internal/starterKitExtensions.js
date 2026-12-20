// src/internal/starterKitExtensions.ts
import { DocExtension } from "../prosemirror/extensions/core/DocExtension.js";
import { ParagraphExtension } from "../prosemirror/extensions/core/ParagraphExtension.js";
import { TextExtension } from "../prosemirror/extensions/core/TextExtension.js";
import {
  historyKeyboardShortcuts,
  redoCommand,
  undoCommand
} from "../prosemirror/extensions/core/historyCommands.js";
import { createExtension } from "../prosemirror/extensions/create.js";
import { AutoBidiDetectionExtension } from "../prosemirror/extensions/features/AutoBidiDetectionExtension.js";
import { BaseKeymapExtension } from "../prosemirror/extensions/features/BaseKeymapExtension.js";
import { BidiShortcutExtension } from "../prosemirror/extensions/features/BidiShortcutExtension.js";
import { ContentControlWidgetsExtension } from "../prosemirror/extensions/features/ContentControlWidgetsExtension.js";
import { DropCursorExtension } from "../prosemirror/extensions/features/DropCursorExtension.js";
import { EmptyParagraphFormatExtension } from "../prosemirror/extensions/features/EmptyParagraphFormatExtension.js";
import { GapCursorExtension } from "../prosemirror/extensions/features/GapCursorExtension.js";
import { ImageDragExtension } from "../prosemirror/extensions/features/ImageDragExtension.js";
import { ImagePasteExtension } from "../prosemirror/extensions/features/ImagePasteExtension.js";
import { JoinedRunStyleExtension } from "../prosemirror/extensions/features/JoinedRunStyleExtension.js";
import { ListExtension } from "../prosemirror/extensions/features/ListExtension.js";
import { PasteCleanupExtension } from "../prosemirror/extensions/features/PasteCleanupExtension.js";
import { PasteStyleInlinerExtension } from "../prosemirror/extensions/features/PasteStyleInlinerExtension.js";
import { SelectionTrackerExtension } from "../prosemirror/extensions/features/SelectionTrackerExtension.js";
import {
  MARK_EXTENSIONS,
  MARK_NESTING_ORDER
} from "../prosemirror/extensions/markRegistry.js";
import { BlockBookmarkBoundaryExtension } from "../prosemirror/extensions/nodes/BlockBookmarkBoundaryExtension.js";
import { BlockCommentRangeBoundaryExtension } from "../prosemirror/extensions/nodes/BlockCommentRangeBoundaryExtension.js";
import { BlockCustomXmlExtension } from "../prosemirror/extensions/nodes/BlockCustomXmlExtension.js";
import { BlockMoveRangeBoundaryExtension } from "../prosemirror/extensions/nodes/BlockMoveRangeBoundaryExtension.js";
import { BlockSdtExtension } from "../prosemirror/extensions/nodes/BlockSdtExtension.js";
import { BookmarkBoundaryExtension } from "../prosemirror/extensions/nodes/BookmarkBoundaryExtension.js";
import { CommentRangeBoundaryExtension } from "../prosemirror/extensions/nodes/CommentRangeBoundaryExtension.js";
import { CommentReferenceExtension } from "../prosemirror/extensions/nodes/CommentReferenceExtension.js";
import {
  FieldExtension,
  StructuredFieldExtension
} from "../prosemirror/extensions/nodes/FieldExtension.js";
import { HardBreakExtension } from "../prosemirror/extensions/nodes/HardBreakExtension.js";
import { HorizontalRuleExtension } from "../prosemirror/extensions/nodes/HorizontalRuleExtension.js";
import { ImageExtension } from "../prosemirror/extensions/nodes/ImageExtension.js";
import { MathExtension } from "../prosemirror/extensions/nodes/MathExtension.js";
import { MoveRangeBoundaryExtension } from "../prosemirror/extensions/nodes/MoveRangeBoundaryExtension.js";
import { NoteMarkerExtension } from "../prosemirror/extensions/nodes/NoteMarkerExtension.js";
import { PageBreakExtension } from "../prosemirror/extensions/nodes/PageBreakExtension.js";
import { PageBreakRunExtension } from "../prosemirror/extensions/nodes/PageBreakRunExtension.js";
import { PreservedBlockExtension } from "../prosemirror/extensions/nodes/PreservedBlockExtension.js";
import { PreservedXmlExtension } from "../prosemirror/extensions/nodes/PreservedXmlExtension.js";
import { RangeAnchorExtension } from "../prosemirror/extensions/nodes/RangeAnchorExtension.js";
import { RenderedPageBreakExtension } from "../prosemirror/extensions/nodes/RenderedPageBreakExtension.js";
import { SdtExtension } from "../prosemirror/extensions/nodes/SdtExtension.js";
import { ShapeExtension } from "../prosemirror/extensions/nodes/ShapeExtension.js";
import { SymbolExtension } from "../prosemirror/extensions/nodes/SymbolExtension.js";
import { TabExtension } from "../prosemirror/extensions/nodes/TabExtension.js";
import { createTableExtensions } from "../prosemirror/extensions/nodes/TableExtension.js";
import { TextBoxAnchorExtension } from "../prosemirror/extensions/nodes/TextBoxAnchorExtension.js";
import { TextBoxExtension } from "../prosemirror/extensions/nodes/TextBoxExtension.js";
function createStarterKitExtensions(options = {}) {
  const disabled = options.disable ? new Set(options.disable) : new Set;
  const extensions = [];
  let internalClipboardToken;
  const getInternalClipboardToken = () => {
    internalClipboardToken ??= globalThis.crypto.randomUUID();
    return internalClipboardToken;
  };
  function add(name, ext) {
    if (!disabled.has(name)) {
      extensions.push(ext);
    }
  }
  add("doc", DocExtension());
  add("text", TextExtension());
  add("paragraph", ParagraphExtension());
  add("history", createExtension({
    name: "history",
    onSchemaReady: () => ({
      commands: { undo: undoCommand, redo: redoCommand },
      ...options.historyShortcuts !== "host" && {
        keyboardShortcuts: historyKeyboardShortcuts
      }
    })
  })());
  for (const name of MARK_NESTING_ORDER) {
    add(name, MARK_EXTENSIONS[name]({ getInternalClipboardToken }));
  }
  add("bookmarkBoundary", BookmarkBoundaryExtension({ getInternalClipboardToken }));
  add("blockBookmarkBoundary", BlockBookmarkBoundaryExtension({ getInternalClipboardToken }));
  add("blockMoveRangeBoundary", BlockMoveRangeBoundaryExtension({ getInternalClipboardToken }));
  add("blockCommentRangeBoundary", BlockCommentRangeBoundaryExtension());
  add("commentReference", CommentReferenceExtension({ getInternalClipboardToken }));
  add("commentRangeBoundary", CommentRangeBoundaryExtension({ getInternalClipboardToken }));
  add("moveRangeBoundary", MoveRangeBoundaryExtension({ getInternalClipboardToken }));
  add("rangeAnchor", RangeAnchorExtension({ getInternalClipboardToken }));
  add("hardBreak", HardBreakExtension());
  add("tab", TabExtension());
  add("symbol", SymbolExtension());
  add("preservedXml", PreservedXmlExtension());
  add("noteMarker", NoteMarkerExtension());
  add("image", ImageExtension());
  add("textBox", TextBoxExtension());
  add("textBoxAnchor", TextBoxAnchorExtension({ getInternalClipboardToken }));
  add("shape", ShapeExtension());
  add("imageDrag", ImageDragExtension());
  add("imagePaste", ImagePasteExtension());
  add("dropCursor", DropCursorExtension());
  add("gapCursor", GapCursorExtension());
  add("horizontalRule", HorizontalRuleExtension());
  add("pageBreak", PageBreakExtension());
  add("pageBreakRun", PageBreakRunExtension());
  add("renderedPageBreak", RenderedPageBreakExtension());
  add("field", FieldExtension({ getInternalClipboardToken }));
  add("field", StructuredFieldExtension({ getInternalClipboardToken }));
  add("sdt", SdtExtension());
  add("blockSdt", BlockSdtExtension());
  add("blockCustomXml", BlockCustomXmlExtension());
  add("preservedBlock", PreservedBlockExtension());
  add("math", MathExtension());
  if (!disabled.has("table")) {
    extensions.push(...createTableExtensions());
  }
  add("pasteCleanup", PasteCleanupExtension({ getInternalClipboardToken }));
  add("pasteStyleInliner", PasteStyleInlinerExtension());
  add("list", ListExtension());
  add("baseKeymap", BaseKeymapExtension());
  add("emptyParagraphFormat", EmptyParagraphFormatExtension());
  add("joinedRunStyle", JoinedRunStyleExtension());
  add("selectionTracker", options.onSelectionChange === undefined ? SelectionTrackerExtension() : SelectionTrackerExtension({
    onSelectionChange: options.onSelectionChange
  }));
  add("bidiShortcut", BidiShortcutExtension());
  add("autoBidiDetection", AutoBidiDetectionExtension());
  add("contentControlWidgets", ContentControlWidgetsExtension());
  return extensions;
}
export {
  createStarterKitExtensions
};
