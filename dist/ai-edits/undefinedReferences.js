// src/ai-edits/undefinedReferences.ts
import { panic } from "better-result";
import { isNumberingReference } from "../docx/numberingReference.js";
import { defaultHeadingStyle } from "../utils/createDocument.js";
import { classifyResourceReference } from "./referenceClassification.js";
var styleDefinitionLookup = (resolver) => ({
  get: (styleId) => resolver.getStyle(styleId),
  paragraphStyles: () => resolver.getParagraphStyles()
});
var operationParagraphStyleReferences = (operation) => {
  switch (operation.type) {
    case "insertAfterBlock":
    case "insertBeforeBlock":
    case "replaceBlock":
      return [{ path: "styleId", styleId: operation.styleId }];
    case "setBlockParagraphProperties":
      return [
        { path: "properties.styleId", styleId: operation.properties.styleId }
      ];
    case "splitBlock":
      return [
        {
          path: "firstParagraphProperties.styleId",
          styleId: operation.firstParagraphProperties?.styleId
        },
        {
          path: "secondParagraphProperties.styleId",
          styleId: operation.secondParagraphProperties?.styleId
        }
      ];
    case "mergeBlockWithNext":
      return [
        {
          path: "mergedParagraphProperties.styleId",
          styleId: operation.mergedParagraphProperties?.styleId
        }
      ];
    default:
      return [];
  }
};
var indexHeadingStyles = (definitions) => {
  const ids = new Set;
  let normal = false;
  for (const { styleId, type } of definitions?.styles ?? []) {
    ids.add(styleId);
    normal ||= styleId === "Normal" && type === "paragraph";
  }
  return { ids, normal };
};
var addHeadingStyles = ({
  definitions,
  operations,
  lookup
}) => {
  let index;
  const additions = [];
  for (const operation of operations) {
    for (const { styleId } of operationParagraphStyleReferences(operation)) {
      if (styleId == null)
        continue;
      index ??= lookup();
      if (index.ids.has(styleId) || additions.some((heading) => heading.styleId === styleId))
        continue;
      const heading = defaultHeadingStyle(styleId);
      if (heading === undefined)
        continue;
      if (!index.normal) {
        delete heading.basedOn;
        delete heading.next;
      }
      additions.push(heading);
    }
  }
  if (additions.length === 0)
    return definitions;
  const key = additions.map(({ styleId }) => styleId).join(",");
  const cached = index?.versions?.get(key);
  if (cached !== undefined)
    return cached;
  const augmented = {
    ...definitions,
    styles: [...definitions?.styles ?? [], ...additions]
  };
  index?.versions?.set(key, augmented);
  return augmented;
};
var withOperationHeadingStyles = (definitions, operations) => {
  const index = indexHeadingStyles(definitions);
  return addHeadingStyles({ definitions, operations, lookup: () => index });
};
var createOperationHeadingStyles = () => {
  const indexes = new WeakMap;
  const empty = {
    ...indexHeadingStyles(undefined),
    versions: new Map
  };
  return (definitions, operation) => addHeadingStyles({
    definitions,
    operations: [operation],
    lookup: () => {
      if (definitions === undefined)
        return empty;
      const existing = indexes.get(definitions);
      if (existing !== undefined)
        return existing;
      const index = {
        ...indexHeadingStyles(definitions),
        versions: new Map
      };
      indexes.set(definitions, index);
      return index;
    }
  });
};
var findUndefinedParagraphStyleReference = ({
  operation,
  definitions,
  undefinedReferences
}) => {
  if (definitions === null) {
    return;
  }
  for (const { path, styleId } of operationParagraphStyleReferences(operation)) {
    if (styleId === null || styleId === undefined) {
      continue;
    }
    const reference = classifyResourceReference({
      kind: "style",
      id: styleId,
      sourceDefines: (id) => definitions.get(id) !== undefined,
      destinationDefines: (id) => definitions.get(id) !== undefined
    });
    if (undefinedReferences === "keep")
      continue;
    if (reference !== "sourceDefined") {
      return { path, styleId, definedAs: undefined };
    }
    const definition = definitions.get(styleId) ?? panic("A classified style lost its definition");
    if (definition.type !== "paragraph") {
      return { path, styleId, definedAs: definition.type };
    }
  }
  return;
};
var MAX_LISTED_PARAGRAPH_STYLES = 12;
var describeUndefinedParagraphStyle = ({ path, styleId, definedAs }, definitions) => {
  const defined = (definitions?.paragraphStyles() ?? []).map((style) => style.styleId);
  let available = "it defines no visible paragraph styles";
  if (defined.length > 0) {
    const listed = defined.slice(0, MAX_LISTED_PARAGRAPH_STYLES).join(", ");
    available = `its paragraph styles include ${listed}${defined.length > MAX_LISTED_PARAGRAPH_STYLES ? ", …" : ""}`;
  }
  const names = definedAs === undefined ? "names no style in this document" : `names a ${definedAs} style, not a paragraph style`;
  return `${path} "${styleId}" ${names} (${available}).`;
};
var statedNumberingInstance = (numbering) => numbering?.kind === "reference" && isNumberingReference(numbering.numId) ? numbering.numId : undefined;
var operationNumberingReferences = (operation) => {
  switch (operation.type) {
    case "insertAfterBlock":
    case "insertBeforeBlock":
      return [{ path: "numbering", numbering: operation.numbering }];
    case "setBlockParagraphProperties":
      return [
        {
          path: "properties.numbering",
          numbering: operation.properties.numbering
        }
      ];
    case "splitBlock":
      return [
        {
          path: "firstParagraphProperties.numbering",
          numbering: operation.firstParagraphProperties?.numbering
        },
        {
          path: "secondParagraphProperties.numbering",
          numbering: operation.secondParagraphProperties?.numbering
        }
      ];
    case "mergeBlockWithNext":
      return [
        {
          path: "mergedParagraphProperties.numbering",
          numbering: operation.mergedParagraphProperties?.numbering
        }
      ];
    default:
      return [];
  }
};
var findUndefinedNumberingReference = ({
  operation,
  instanceIds,
  undefinedReferences
}) => {
  if (instanceIds === null) {
    return;
  }
  for (const { path, numbering } of operationNumberingReferences(operation)) {
    const numId = statedNumberingInstance(numbering);
    if (numId === undefined)
      continue;
    const reference = classifyResourceReference({
      kind: "numbering",
      id: numId,
      sourceDefines: (id) => instanceIds.has(id),
      destinationDefines: (id) => instanceIds.has(id)
    });
    if (undefinedReferences !== "keep" && reference !== "sourceDefined") {
      return { path, numId };
    }
  }
  return;
};
var MAX_LISTED_NUMBERING_INSTANCES = 12;
var describeUndefinedNumbering = ({ path, numId }, instanceIds) => {
  const defined = [...instanceIds ?? []].sort((left, right) => left - right);
  let available = "it defines none";
  if (defined.length > 0) {
    const listed = defined.slice(0, MAX_LISTED_NUMBERING_INSTANCES).join(", ");
    available = `it defines ${listed}${defined.length > MAX_LISTED_NUMBERING_INSTANCES ? ", …" : ""}`;
  }
  return `${path}.numId ${String(numId)} names no numbering instance in this document (${available}).`;
};
var findUndefinedOperationReference = ({
  operation,
  styles,
  numberingInstanceIds,
  undefinedReferences
}) => {
  const style = findUndefinedParagraphStyleReference({
    operation,
    definitions: styles,
    undefinedReferences
  });
  if (style !== undefined)
    return {
      reason: "missingStyle",
      message: describeUndefinedParagraphStyle(style, styles)
    };
  const numbering = findUndefinedNumberingReference({
    operation,
    instanceIds: numberingInstanceIds,
    undefinedReferences
  });
  if (numbering !== undefined)
    return {
      reason: "missingNumbering",
      message: describeUndefinedNumbering(numbering, numberingInstanceIds)
    };
  return;
};
export {
  createOperationHeadingStyles,
  findUndefinedOperationReference,
  styleDefinitionLookup,
  withOperationHeadingStyles
};
