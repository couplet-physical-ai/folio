// src/prosemirror/revisionCarriers.ts
import {
  isDeferredParagraphJoin,
  PARAGRAPH_MARK_CHANGE_KINDS
} from "@stll/docx-core/model";
import { expectTextBoxAttrs } from "./attrs/index.js";
import { getInlineDisplayText } from "./inlineDisplayText.js";
function isPPrMarkAttr(value) {
  if (typeof value !== "object" || value === null || !("kind" in value) || !("info" in value)) {
    return false;
  }
  const { kind, info } = value;
  if (!isParagraphMarkChangeKind(kind)) {
    return false;
  }
  if (typeof info !== "object" || info === null) {
    return false;
  }
  return "id" in info && typeof info.id === "number";
}
var paragraphMarkWasAdded = (kind) => kind === "ins" || kind === "moveTo";
var PROPERTY_REVISION_SITES = {
  runPropertyChange: { kind: "runPropertyChange", resolution: "inline-mark" },
  paragraphPropertyChange: {
    kind: "paragraphPropertyChange",
    resolution: "paragraph-pass",
    nodeTypes: ["paragraph"],
    path: ["_propertyChanges"],
    carrier: "paragraphPropertiesChanged",
    range: "paragraph-boundary"
  },
  paragraphMarkPropertyChange: {
    kind: "paragraphMarkPropertyChange",
    resolution: "paragraph-pass",
    nodeTypes: ["paragraph"],
    path: ["_markPropertyChange"],
    carrier: "paragraphPropertiesChanged",
    range: "paragraph-boundary"
  },
  sectionPropertyChange: {
    kind: "sectionPropertyChange",
    resolution: "paragraph-pass",
    nodeTypes: ["paragraph"],
    path: ["_sectionProperties", "propertyChanges"],
    carrier: "sectionPropertiesChanged",
    range: "paragraph-boundary"
  },
  tablePropertyChange: {
    kind: "tablePropertyChange",
    resolution: "node-attrs",
    nodeTypes: ["table"],
    attr: "tblPrChange",
    carrier: "tablePropertiesChanged",
    range: "whole-node"
  },
  tablePropertyExceptionChange: {
    kind: "tablePropertyExceptionChange",
    resolution: "node-attrs",
    nodeTypes: ["tableRow"],
    attr: "tblPrExChange",
    carrier: "tablePropertyExceptionsChanged",
    range: "whole-node"
  },
  tableRowPropertyChange: {
    kind: "tableRowPropertyChange",
    resolution: "node-attrs",
    nodeTypes: ["tableRow"],
    attr: "trPrChange",
    carrier: "rowPropertiesChanged",
    range: "whole-node"
  },
  tableCellPropertyChange: {
    kind: "tableCellPropertyChange",
    resolution: "node-attrs",
    nodeTypes: ["tableCell", "tableHeader"],
    attr: "tcPrChange",
    carrier: "cellPropertiesChanged",
    range: "whole-node"
  }
};
var NODE_PROPERTY_REVISION_SITES = Object.values(PROPERTY_REVISION_SITES).flatMap((site) => site.resolution === "inline-mark" ? [] : [site]);
var nodePropertyRevisionSites = (nodeTypeName) => NODE_PROPERTY_REVISION_SITES.filter(({ nodeTypes }) => nodeTypes.some((name) => name === nodeTypeName));
var PARAGRAPH_MARK_KIND_CARRIERS = {
  ins: "paragraphMarkInserted",
  moveTo: "paragraphMarkInserted",
  del: "paragraphMarkDeleted",
  moveFrom: "paragraphMarkDeleted"
};
var TEXT_BOX_RUN_REVISION_CARRIERS = {
  insertion: "insertion",
  moveTo: "insertion",
  deletion: "deletion",
  moveFrom: "deletion"
};
var isParagraphMarkChangeKind = (value) => PARAGRAPH_MARK_CHANGE_KINDS.some((kind) => kind === value);
var isObjectRecord = (value) => typeof value === "object" && value !== null;
var propertyRevisionMetadata = (value) => {
  if (!isObjectRecord(value) || typeof value["id"] !== "number") {
    return null;
  }
  return {
    id: value["id"],
    author: typeof value["author"] === "string" ? value["author"] : "",
    date: typeof value["date"] === "string" ? value["date"] : null
  };
};
var propertyRevisionRecords = (node, site) => {
  const path = site.resolution === "node-attrs" ? [site.attr] : site.path;
  let value = node.attrs;
  for (const key of path) {
    if (!isObjectRecord(value)) {
      return [];
    }
    value = value[key];
  }
  if (Array.isArray(value))
    return value.filter(isObjectRecord);
  return isObjectRecord(value) ? [value] : [];
};
var appendPropertyCarriers = ({
  carriers,
  changes,
  type,
  node,
  from,
  to
}) => {
  let text = null;
  for (const change of changes) {
    if (!isObjectRecord(change)) {
      continue;
    }
    const metadata = propertyRevisionMetadata(change["info"]);
    if (!metadata) {
      continue;
    }
    text ??= getInlineDisplayText(node);
    carriers.push({ ...metadata, type, text, from, to });
  }
};
var getFolioNodeRevisionCarriers = (node, nodePos) => {
  const carriers = [];
  if (node.type.name === "blockCustomXml") {
    for (const [attr, type] of [
      ["insertion", "insertion"],
      ["deletion", "deletion"]
    ]) {
      const record = node.attrs[attr];
      if (!isObjectRecord(record))
        continue;
      const metadata = propertyRevisionMetadata(record["info"]);
      if (!metadata)
        continue;
      carriers.push({
        ...metadata,
        type,
        text: node.textContent,
        from: nodePos,
        to: nodePos + node.nodeSize
      });
    }
  }
  if (node.type.name === "textBox") {
    const { _docxPlacement, _docxTrackedChange } = expectTextBoxAttrs(node);
    const metadata = _docxPlacement === "standalone" && _docxTrackedChange !== undefined ? propertyRevisionMetadata(_docxTrackedChange.info) : null;
    if (metadata && _docxTrackedChange !== undefined)
      carriers.push({
        ...metadata,
        type: TEXT_BOX_RUN_REVISION_CARRIERS[_docxTrackedChange.type],
        text: node.textContent,
        from: nodePos,
        to: nodePos + node.nodeSize
      });
  }
  if (node.type.name === "paragraph") {
    const paragraphText = getInlineDisplayText(node);
    const paragraphMark = node.attrs["pPrMark"];
    if (isPPrMarkAttr(paragraphMark)) {
      const paragraphMarkKind = PARAGRAPH_MARK_KIND_CARRIERS[paragraphMark.kind];
      const metadata = isDeferredParagraphJoin(paragraphMark) ? null : propertyRevisionMetadata(paragraphMark.info);
      if (metadata) {
        carriers.push({
          ...metadata,
          type: paragraphMarkKind,
          text: paragraphText,
          from: nodePos + node.nodeSize - 1,
          to: nodePos + node.nodeSize
        });
      }
      const deletion = paragraphMark["deletion"];
      const deletionMetadata = isObjectRecord(deletion) ? propertyRevisionMetadata(deletion["info"]) : null;
      if (deletionMetadata) {
        carriers.push({
          ...deletionMetadata,
          type: "paragraphMarkDeleted",
          text: paragraphText,
          from: nodePos + node.nodeSize - 1,
          to: nodePos + node.nodeSize
        });
      }
    }
  }
  for (const site of nodePropertyRevisionSites(node.type.name)) {
    const range = site.range === "paragraph-boundary" ? { from: nodePos + node.nodeSize - 1, to: nodePos + node.nodeSize } : { from: nodePos, to: nodePos + node.nodeSize };
    appendPropertyCarriers({
      carriers,
      changes: propertyRevisionRecords(node, site),
      type: site.carrier,
      node,
      ...range
    });
  }
  return carriers;
};
export {
  PROPERTY_REVISION_SITES,
  getFolioNodeRevisionCarriers,
  isPPrMarkAttr,
  nodePropertyRevisionSites,
  paragraphMarkWasAdded,
  propertyRevisionMetadata,
  propertyRevisionRecords
};
