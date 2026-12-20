// src/docx/blockContentParser.ts
import { blockCustomXmlShell } from "./blockCustomXmlShell.js";
import { parseBookmarkEnd, parseBookmarkStart } from "./bookmarkParser.js";
import {
  CAPTURE,
  dispatchChildrenWithContext,
  ownedElsewhere,
  withPreservedChildren
} from "./containerChildren.js";
import { withCustomXmlMarkupRevisions } from "./customXmlMarkupRevisions.js";
import {
  computeListMarker
} from "./listMarkerComputation.js";
import {
  BLOCK_COMMENT_RANGE_MARKER_HANDLERS,
  BLOCK_MOVE_RANGE_MARKER_HANDLERS
} from "./markupRangeMarker.js";
import { parseParagraph } from "./paragraphParser.js";
import { enrichParagraphTextBoxes } from "./paragraphTextBoxEnrichment.js";
import { standalonePreviewLedger } from "./previewBudget.js";
import { captureSdtSiblingMarkers, parseSdtProperties } from "./sdtProperties.js";
import { parseTable } from "./tableParser.js";
import {
  findWordprocessingChild,
  getAttribute,
  getChildElements,
  getLocalName,
  mergeXmlnsDeclarations,
  selectAlternateContentBranch
} from "./xmlParser.js";
var withContainerXmlns = (state, element) => ({
  ...state,
  options: {
    ...state.options,
    rootXmlns: mergeXmlnsDeclarations(state.options.rootXmlns ?? {}, element)
  }
});
var BLOCK_CHILD_OWNERS = {
  sectPr: ownedElsewhere({
    container: "block-content",
    child: "sectPr",
    reader: "documentParser#parseDocumentBody"
  }),
  tcPr: ownedElsewhere({
    container: "block-content",
    child: "tcPr",
    reader: "tableParser#parseTableCell"
  })
};
var countContainedListMarkers = (blocks, counters) => {
  for (const block of blocks) {
    if (block.type === "paragraph")
      computeListMarker(block, counters);
    else if (block.type === "table")
      for (const row of block.rows)
        for (const cell of row.cells)
          countContainedListMarkers(cell.content, counters);
    else if (block.type === "blockSdt" || block.type === "blockCustomXml")
      countContainedListMarkers(block.content, counters);
  }
};
function futureFieldEnds(parent) {
  const capacity = new Map;
  let ends = 0;
  function scan(container) {
    for (const child of getChildElements(container).reverse()) {
      const kind = getLocalName(child.name);
      if (kind === "tbl")
        continue;
      if (kind !== "p") {
        const branch = kind === "AlternateContent" ? selectAlternateContentBranch(child) : child;
        if (branch)
          scan(branch);
        continue;
      }
      capacity.set(child, ends);
      for (const run of getChildElements(child).reverse()) {
        if (getLocalName(run.name) !== "r")
          continue;
        const marker = findWordprocessingChild(run, "fldChar");
        if (!marker)
          continue;
        const type = getAttribute(marker, "w", "fldCharType");
        if (type === "end")
          ends++;
        if (type === "begin" && ends > 0)
          ends--;
      }
    }
  }
  return (paragraph) => {
    if (!capacity.size)
      scan(parent);
    return capacity.get(paragraph) ?? 0;
  };
}
var parseBlockContent = (parent, styles, theme, numbering, rels, media, options) => parseBlockContentWithState(parent, styles, theme, numbering, rels, media, {
  listCounters: new Map,
  abstractCounters: new Map,
  startedLevels: new Set,
  fieldSeparators: [],
  futureFieldEnds: futureFieldEnds(parent),
  options: {
    ...options,
    rootXmlns: mergeXmlnsDeclarations(options?.rootXmlns ?? {}, parent),
    previews: options?.previews ?? standalonePreviewLedger()
  }
});
var BLOCK_CONTENT_UNDECLARED = {
  AlternateContent: (child, { resources: { styles, theme, numbering, rels, media }, state, modelled }) => {
    const selectedBranch = selectAlternateContentBranch(child);
    if (!selectedBranch) {
      return;
    }
    modelled.push(...parseBlockContentWithState(selectedBranch, styles, theme, numbering, rels, media, withContainerXmlns(withContainerXmlns(state, child), selectedBranch)));
  }
};
var parseBlockCustomXml = (child, styles, theme, numbering, rels, media, state) => {
  return {
    type: "blockCustomXml",
    ...blockCustomXmlShell(child),
    content: parseBlockContentWithState(child, styles, theme, numbering, rels, media, withContainerXmlns(state, child))
  };
};
var BLOCK_CONTENT_HANDLERS = {
  p: (child, {
    resources: { styles, theme, numbering, rels, media },
    state,
    modelled
  }) => {
    const paragraph = parseParagraph(child, styles, theme, numbering, rels, media, {
      ...state.options,
      runConsolidation: "deferred",
      fieldSeparators: state.fieldSeparators
    });
    enrichParagraphTextBoxes(paragraph, child, styles, theme, numbering, rels, media, parseTable, state.options.previews, state.options.context);
    if (state.fieldSeparators.length) {
      const excess = state.fieldSeparators.length - state.futureFieldEnds(child);
      if (excess > 0)
        state.fieldSeparators.splice(0, excess);
    }
    if (state.fieldSeparators.includes(false)) {
      paragraph.instructionContinues = true;
      modelled.push(paragraph);
      return;
    }
    computeListMarker(paragraph, {
      numbering,
      listCounters: state.listCounters,
      abstractCounters: state.abstractCounters,
      startedLevels: state.startedLevels
    });
    modelled.push(paragraph);
  },
  tbl: (child, {
    resources: { styles, theme, numbering, rels, media },
    state,
    modelled
  }) => {
    const table = parseTable(child, styles, theme, numbering, rels, media, state.options);
    if (!table) {
      const hasUnmodeledTableContent = child.elements?.some((tableChild) => {
        const localName = getLocalName(tableChild.name ?? "");
        return localName !== "tblPr" && localName !== "tblGrid";
      }) ?? false;
      return hasUnmodeledTableContent ? CAPTURE : undefined;
    }
    countContainedListMarkers([table], {
      numbering,
      listCounters: state.listCounters,
      abstractCounters: state.abstractCounters,
      startedLevels: state.startedLevels
    });
    modelled.push(table);
    return;
  },
  sdt: (child, {
    resources: { styles, theme, numbering, rels, media },
    state,
    modelled
  }) => {
    modelled.push(parseBlockSdt(child, styles, theme, numbering, rels, media, state));
  },
  customXml: (child, {
    resources: { styles, theme, numbering, rels, media },
    state,
    modelled
  }) => {
    modelled.push(parseBlockCustomXml(child, styles, theme, numbering, rels, media, state));
  },
  bookmarkStart: (child, { modelled }) => {
    modelled.push(parseBookmarkStart(child));
  },
  bookmarkEnd: (child, { modelled }) => {
    modelled.push(parseBookmarkEnd(child));
  },
  ...BLOCK_MOVE_RANGE_MARKER_HANDLERS,
  ...BLOCK_COMMENT_RANGE_MARKER_HANDLERS,
  ...BLOCK_CHILD_OWNERS,
  altChunk: CAPTURE,
  customXmlDelRangeEnd: CAPTURE,
  customXmlDelRangeStart: CAPTURE,
  customXmlInsRangeEnd: CAPTURE,
  customXmlInsRangeStart: CAPTURE,
  customXmlMoveFromRangeEnd: CAPTURE,
  customXmlMoveFromRangeStart: CAPTURE,
  customXmlMoveToRangeEnd: CAPTURE,
  customXmlMoveToRangeStart: CAPTURE,
  del: CAPTURE,
  ins: CAPTURE,
  moveFrom: CAPTURE,
  moveTo: CAPTURE,
  permEnd: CAPTURE,
  permStart: CAPTURE,
  proofErr: CAPTURE
};
var parseBlockContentWithState = (parent, styles, theme, numbering, rels, media, state) => {
  const modelled = [];
  const preserved = dispatchChildrenWithContext({
    element: parent,
    container: "block-content",
    capturePosition: () => modelled.length,
    undeclared: BLOCK_CONTENT_UNDECLARED,
    handlers: BLOCK_CONTENT_HANDLERS,
    context: {
      resources: { styles, theme, numbering, rels, media },
      state,
      modelled
    }
  });
  return withCustomXmlMarkupRevisions(withPreservedChildren(modelled, preserved, (xml) => ({
    type: "preservedBlock",
    xml
  })));
};
var parseBlockSdt = (child, styles, theme, numbering, rels, media, state) => {
  const sdtContent = findWordprocessingChild(child, "sdtContent");
  const properties = parseSdtProperties(findWordprocessingChild(child, "sdtPr"), findWordprocessingChild(child, "sdtEndPr"));
  const captured = captureSdtSiblingMarkers(child);
  if (captured.before.length > 0) {
    properties.rawSdtChildrenBeforeContent = captured.before;
  }
  if (captured.after.length > 0) {
    properties.rawSdtChildrenAfterContent = captured.after;
  }
  return {
    type: "blockSdt",
    properties,
    content: sdtContent ? parseBlockContentWithState(sdtContent, styles, theme, numbering, rels, media, withContainerXmlns(withContainerXmlns(state, child), sdtContent)) : []
  };
};
export {
  BLOCK_CONTENT_HANDLERS,
  parseBlockContent
};
