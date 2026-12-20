// src/docx/hyperlinkParser.ts
import { isValidOoxmlNumericId } from "@stll/docx-core";
import { sanitizeExternalUrl } from "../utils/urlSecurity.js";
import {
  parseBookmarkEnd as parseSharedBookmarkEnd,
  parseBookmarkStart as parseSharedBookmarkStart
} from "./bookmarkParser.js";
import {
  CAPTURE,
  dispatchChildrenWithContext,
  ownedElsewhere,
  withPreservedChildren
} from "./containerChildren.js";
import { inlineWrapperOf } from "./inlineWrapperParser.js";
import { preserveLinkedSdt } from "./linkedSdtPreservation.js";
import {
  parseCopyOriginMarker,
  parseKeptCutMarker,
  parseMarkupRangeMarker,
  parseMoveBookmarkMarker
} from "./markupRangeMarker.js";
import {
  preservedInlineCapture,
  preserveInlineChild,
  withLooseFieldMarkupPreserved
} from "./preservedRunContent.js";
import { standalonePreviewLedger } from "./previewBudget.js";
import { RELATIONSHIP_TYPES, resolveRelationshipIdOfType } from "./relsParser.js";
import { parseRun } from "./runParser.js";
import { runHoldsPayload } from "./runPayload.js";
import { tagSplitPiece } from "./splitRevisionPieces.js";
import {
  findChildren,
  getAttribute,
  getAttributeByNamespaceUri,
  mergeXmlnsDeclarations,
  parseOnOffAttribute,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
function parseBookmarkStart(node) {
  return { ...parseSharedBookmarkStart(node), ...parseKeptCutMarker(node) };
}
function parseBookmarkEnd(node) {
  return { ...parseSharedBookmarkEnd(node), ...parseKeptCutMarker(node) };
}
function parseHyperlink(node, rels, styles = null, theme = null, media = null, rootXmlns = {}, previews = standalonePreviewLedger()) {
  const hyperlink = parseHyperlinkShell(node, rels);
  const inScopeXmlns = mergeXmlnsDeclarations(rootXmlns, node);
  const children = [];
  const preserved = dispatchChildrenWithContext({
    element: node,
    container: "w:hyperlink",
    capturePosition: () => children.length,
    handlers: HYPERLINK_CHILD_HANDLERS,
    context: {
      push: (child) => {
        children.push(child);
      },
      styles,
      theme,
      rels,
      media,
      previews,
      inScopeXmlns
    }
  });
  hyperlink.children = withPreservedChildren(children, preserved, preservedInlineCapture);
  return hyperlink;
}
function parseHyperlinkShell(node, rels) {
  const hyperlink = {
    type: "hyperlink",
    children: []
  };
  const rId = getAttribute(node, "r", "id");
  if (rId) {
    hyperlink.rId = rId;
    const resolved = resolveRelationshipIdOfType(rels, rId, RELATIONSHIP_TYPES.hyperlink);
    if (resolved.status === "resolved") {
      const safeHref = sanitizeExternalUrl(resolved.relationship.target);
      if (safeHref) {
        hyperlink.href = resolved.relationship.target;
      }
    }
  }
  const anchor = getAttribute(node, "w", "anchor");
  if (anchor) {
    hyperlink.anchor = anchor;
    if (!hyperlink.href) {
      hyperlink.href = `#${anchor}`;
    }
  }
  const tooltip = getAttribute(node, "w", "tooltip");
  if (tooltip) {
    hyperlink.tooltip = tooltip;
  }
  const tgtFrame = getAttribute(node, "w", "tgtFrame");
  if (tgtFrame) {
    hyperlink.target = tgtFrame;
  }
  const history = parseOnOffAttribute(node, "w", "history");
  if (history !== undefined) {
    hyperlink.history = history;
  }
  const docLocation = getAttribute(node, "w", "docLocation");
  if (docLocation) {
    hyperlink.docLocation = docLocation;
  }
  return hyperlink;
}
var linkedInlineWrapper = (element) => (child, context) => {
  context.push(parseLinkedInlineWrapper(element, child, context));
};
var linkedRangeMarker = (type) => (child, { push }) => {
  const id = getAttributeByNamespaceUri(child, WORDPROCESSINGML_NAMESPACE_URIS, "id");
  if (id === null || !isValidOoxmlNumericId(id)) {
    push(preserveInlineChild(child));
    return;
  }
  switch (type) {
    case "moveFromRangeStart":
    case "moveToRangeStart":
      push({
        type,
        ...parseMoveBookmarkMarker(child),
        ...parseKeptCutMarker(child)
      });
      return;
    case "commentRangeStart":
    case "commentRangeEnd":
      push({
        type,
        ...parseMarkupRangeMarker(child),
        ...parseKeptCutMarker(child)
      });
      return;
    case "moveFromRangeEnd":
    case "moveToRangeEnd":
      push({
        type,
        ...parseMarkupRangeMarker(child),
        ...parseCopyOriginMarker(child),
        ...parseKeptCutMarker(child)
      });
      return;
    default: {
      const unsupported = type;
      return unsupported;
    }
  }
};
var HYPERLINK_CHILD_HANDLERS = {
  r: (child, {
    push,
    styles,
    theme,
    rels,
    media,
    previews,
    inScopeXmlns
  }) => {
    const run = withLooseFieldMarkupPreserved(parseRun(child, styles, theme, rels, media, inScopeXmlns, previews), child);
    if (runHoldsPayload(run)) {
      push(run);
    }
    for (const commentReference of findChildren(child, "w", "commentReference")) {
      const commentId = Number.parseInt(getAttributeByNamespaceUri(commentReference, WORDPROCESSINGML_NAMESPACE_URIS, "id") ?? "", 10);
      if (Number.isFinite(commentId)) {
        push({
          type: "commentReference",
          id: commentId
        });
      }
    }
  },
  bookmarkStart: (child, { push }) => {
    push(parseBookmarkStart(child));
  },
  bookmarkEnd: (child, { push }) => {
    push(parseBookmarkEnd(child));
  },
  bdo: linkedInlineWrapper("bdo"),
  dir: linkedInlineWrapper("dir"),
  customXml: linkedInlineWrapper("customXml"),
  smartTag: linkedInlineWrapper("smartTag"),
  del: CAPTURE,
  ins: CAPTURE,
  moveFrom: CAPTURE,
  moveTo: CAPTURE,
  commentRangeEnd: linkedRangeMarker("commentRangeEnd"),
  commentRangeStart: linkedRangeMarker("commentRangeStart"),
  customXmlDelRangeEnd: CAPTURE,
  customXmlDelRangeStart: CAPTURE,
  customXmlInsRangeEnd: CAPTURE,
  customXmlInsRangeStart: CAPTURE,
  customXmlMoveFromRangeEnd: CAPTURE,
  customXmlMoveFromRangeStart: CAPTURE,
  customXmlMoveToRangeEnd: CAPTURE,
  customXmlMoveToRangeStart: CAPTURE,
  fldSimple: (child, { push }) => {
    push(preserveInlineChild(child));
  },
  hyperlink: (child, { push }) => {
    push(preserveInlineChild(child));
  },
  moveFromRangeEnd: linkedRangeMarker("moveFromRangeEnd"),
  moveFromRangeStart: linkedRangeMarker("moveFromRangeStart"),
  moveToRangeEnd: linkedRangeMarker("moveToRangeEnd"),
  moveToRangeStart: linkedRangeMarker("moveToRangeStart"),
  permEnd: CAPTURE,
  permStart: CAPTURE,
  proofErr: CAPTURE,
  sdt: (child, { push }) => {
    push(preserveLinkedSdt(child));
  },
  subDoc: CAPTURE
};
var LINKED_SMART_TAG_PROPERTIES_OWNER = ownedElsewhere({
  container: "run-level-content",
  child: "smartTagPr",
  reader: "inlineWrapperParser#inlineWrapperOf"
});
var LINKED_CUSTOM_XML_PROPERTIES_OWNER = ownedElsewhere({
  container: "run-level-content",
  child: "customXmlPr",
  reader: "inlineWrapperParser#inlineWrapperOf"
});
var LINKED_INLINE_WRAPPER_HANDLERS = {
  ...HYPERLINK_CHILD_HANDLERS,
  customXmlPr: LINKED_CUSTOM_XML_PROPERTIES_OWNER,
  smartTagPr: LINKED_SMART_TAG_PROPERTIES_OWNER,
  pPr: CAPTURE
};
var parseLinkedInlineWrapper = (element, node, context) => {
  const inScopeXmlns = mergeXmlnsDeclarations(context.inScopeXmlns, node);
  const content = [];
  const preserved = dispatchChildrenWithContext({
    element: node,
    container: "run-level-content",
    capturePosition: () => content.length,
    handlers: LINKED_INLINE_WRAPPER_HANDLERS,
    context: {
      ...context,
      inScopeXmlns,
      push: (child) => {
        content.push(child);
      }
    }
  });
  const wrapper = inlineWrapperOf(element, node, withPreservedChildren(content, preserved, preservedInlineCapture));
  tagSplitPiece(node, wrapper);
  return wrapper;
};
function getHyperlinkText(hyperlink) {
  let text = "";
  for (const run of getHyperlinkRuns(hyperlink)) {
    for (const content of run.content) {
      if (content.type === "text") {
        text += content.text;
      } else if (content.type === "tab") {
        text += "\t";
      }
    }
  }
  return text;
}
function isExternalLink(hyperlink) {
  if (hyperlink.href) {
    return sanitizeExternalUrl(hyperlink.href) !== undefined;
  }
  return !!hyperlink.rId && !hyperlink.anchor;
}
function isInternalLink(hyperlink) {
  return !!hyperlink.anchor;
}
function getHyperlinkUrl(hyperlink) {
  return hyperlink.href;
}
function hasContent(hyperlink) {
  return getHyperlinkRuns(hyperlink).length > 0;
}
function getHyperlinkRuns(hyperlink) {
  const runs = [];
  const collect = (items) => {
    for (const item of items) {
      if (item.type === "run") {
        runs.push(item);
        continue;
      }
      if (item.type === "inlineWrapper") {
        collect(item.content);
        continue;
      }
      if (item.type === "complexField")
        runs.push(...item.fieldResult);
    }
  };
  collect(hyperlink.children);
  return runs;
}
function resolveHyperlinkUrl(hyperlink, rels) {
  const resolved = resolveRelationshipIdOfType(rels, hyperlink.rId, RELATIONSHIP_TYPES.hyperlink);
  if (resolved.status === "resolved") {
    const safeHref = sanitizeExternalUrl(resolved.relationship.target);
    if (safeHref) {
      hyperlink.href = resolved.relationship.target;
      return hyperlink.href;
    }
  }
  if (hyperlink.anchor && !hyperlink.href) {
    hyperlink.href = `#${hyperlink.anchor}`;
    return hyperlink.href;
  }
  return hyperlink.href;
}
function createInternalHyperlink(anchor, children, options) {
  return {
    type: "hyperlink",
    anchor,
    href: `#${anchor}`,
    ...options?.tooltip !== undefined ? { tooltip: options.tooltip } : {},
    children
  };
}
function createExternalHyperlink(url, children, options) {
  return {
    type: "hyperlink",
    href: url,
    ...options?.tooltip !== undefined ? { tooltip: options.tooltip } : {},
    ...options?.target !== undefined ? { target: options.target } : {},
    children
  };
}
export {
  HYPERLINK_CHILD_HANDLERS,
  createExternalHyperlink,
  createInternalHyperlink,
  getHyperlinkRuns,
  getHyperlinkText,
  getHyperlinkUrl,
  hasContent,
  isExternalLink,
  isInternalLink,
  parseHyperlink,
  parseHyperlinkShell,
  resolveHyperlinkUrl
};
