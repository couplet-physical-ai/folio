// src/docx/storyBlockReplay.ts
import { escapeXmlAttribute } from "@stll/docx-core";
import { DOCX_CONFORMANCE_CLASSES } from "@stll/docx-core/model";
import {
  getXmlSourceRange,
  parseStreamingXml,
  parseStreamingXmlWithSourceRanges
} from "@stll/docx-core/xml";
import { canonicalJson } from "../utils/canonicalJson.js";
import {
  spliceXml
} from "./selectiveXmlPatch.js";
import { TRANSITIONAL_NAMESPACE_BY_STRICT_URI } from "./strictValueEncodings.gen.js";
import {
  captureSourceProfileXml,
  hasReplayOpeningDeclarations,
  isSafeCapturedXmlDocument,
  isSafeCompactReplayFragment,
  prepareCompactReplaySuffix
} from "./verbatimCapture.js";
import {
  getAttributeByNamespaceUri,
  getChildElements,
  getLocalName,
  getNamespaceUri,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
var savedFingerprint = (value) => {
  if (value === null || value === undefined)
    return "null";
  if (Array.isArray(value))
    return `[${value.map(savedFingerprint).join(",")}]`;
  if (typeof value !== "object")
    return JSON.stringify(value) ?? "null";
  const paragraph = "type" in value && value.type === "paragraph";
  const entries = Object.entries(value).filter(([key, entry]) => entry !== undefined && !(paragraph && key === "listRendering")).toSorted(([left], [right]) => left.localeCompare(right));
  return `{${entries.map(([key, entry]) => `${JSON.stringify(key)}:${savedFingerprint(entry)}`).join(",")}}`;
};
var BLOCK_ELEMENT_NAMES = {
  paragraph: "p",
  table: "tbl",
  blockSdt: "sdt",
  blockCustomXml: "customXml",
  preservedBlock: null,
  bookmarkStart: "bookmarkStart",
  bookmarkEnd: "bookmarkEnd",
  commentRangeStart: "commentRangeStart",
  commentRangeEnd: "commentRangeEnd",
  moveFromRangeStart: "moveFromRangeStart",
  moveFromRangeEnd: "moveFromRangeEnd",
  moveToRangeStart: "moveToRangeStart",
  moveToRangeEnd: "moveToRangeEnd"
};
var modelMatchesElement = ({
  value,
  element,
  mode
}) => {
  if (value === undefined)
    return false;
  if (mode === "source" && getLocalName(element.name) === "AlternateContent" && getNamespaceUri(element) === "http://schemas.openxmlformats.org/markup-compatibility/2006" && (value.type === "paragraph" || value.type === "table"))
    return true;
  const name = BLOCK_ELEMENT_NAMES[value.type];
  if (name !== null)
    return getLocalName(element.name) === name && WORDPROCESSINGML_NAMESPACE_URIS.has(getNamespaceUri(element) ?? "");
  if (value.type !== "preservedBlock")
    return false;
  const parsed = parseStreamingXmlWithSourceRanges(value.xml, element.namespaceScope);
  if (parsed.status !== "parsed")
    return false;
  const roots = getChildElements(parsed.value);
  const root = roots.at(0);
  const normalize = (uri) => uri === undefined ? undefined : TRANSITIONAL_NAMESPACE_BY_STRICT_URI.get(uri) ?? uri;
  return roots.length === 1 && root !== undefined && getLocalName(root.name) === getLocalName(element.name) && normalize(getNamespaceUri(root)) === normalize(getNamespaceUri(element));
};
var XML_TOKEN = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<(?:"[^"]*"|'[^']*'|[^'">])*>/u;
var XML_ATTRIBUTE = /([^\s=<>/]+)(\s*=\s*)(["'])(.*?)\3/gsu;
var storyOfElement = (root, ignoredChild) => {
  if (!WORDPROCESSINGML_NAMESPACE_URIS.has(getNamespaceUri(root) ?? ""))
    return null;
  if (root.elements?.some((child) => child.type === "text" && String(child.text ?? "").trim() !== ""))
    return null;
  const children = getChildElements(root);
  const blocks = [];
  for (const element of children) {
    if (getLocalName(element.name) === ignoredChild && WORDPROCESSINGML_NAMESPACE_URIS.has(getNamespaceUri(element) ?? ""))
      continue;
    const range = getXmlSourceRange(element);
    if (!range)
      return null;
    blocks.push({ element, ...range });
  }
  const range = getXmlSourceRange(root);
  return range ? { root, blocks, range } : null;
};
var readStory = (xml, scope, ignoredChild) => {
  const parsed = parseStreamingXmlWithSourceRanges(xml, scope);
  if (parsed.status !== "parsed")
    return null;
  const roots = getChildElements(parsed.value);
  const root = roots.at(0);
  if (roots.length !== 1 || !root)
    return null;
  return storyOfElement(root, ignoredChild);
};
var effectiveBindings = (element) => {
  const bindings = new Map;
  let scope = element.namespaceScope;
  while (scope) {
    for (const [prefix, uri] of scope.bindings)
      if (!bindings.has(prefix))
        bindings.set(prefix, uri);
    scope = scope.parent;
  }
  return bindings;
};
var replayDestinationOf = (...elements) => {
  const markupCompatibilityUri = "http://schemas.openxmlformats.org/markup-compatibility/2006";
  const ignorableUris = new Set;
  for (const element of elements) {
    const value = getAttributeByNamespaceUri(element, new Set([markupCompatibilityUri]), "Ignorable");
    const scope = effectiveBindings(element);
    for (const prefix of replayIgnorablePrefixes(value ?? "")) {
      const uri = scope.get(prefix);
      if (uri !== undefined)
        ignorableUris.add(uri);
    }
  }
  const innermost = elements.at(-1);
  return {
    bindings: innermost === undefined ? new Map : effectiveBindings(innermost),
    ignorableUris
  };
};
var validationToken = /* @__PURE__ */ Symbol("replay-fragment-validation");
var fragmentStates = new WeakMap;
var usesPrefix = (xml, prefix) => {
  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
  return new RegExp(`(?:^|[<\\s"'/])${escaped}(?=[:\\s"'])`, "u").test(xml);
};
var needsIgnorable = ({
  xml,
  plan,
  destination,
  prefix
}) => {
  if (!usesPrefix(xml, prefix))
    return false;
  const uri = plan.scope.get(prefix);
  return uri === undefined || !destination.ignorableUris.has(uri);
};
var destinationSuffix = (xml, plan, destination) => {
  const additions = [];
  const ignorable = plan.addedIgnorable?.filter((prefix) => needsIgnorable({ xml, plan, destination, prefix }));
  const keepsIgnorable = plan.ignorableAttribute !== undefined && ignorable !== undefined && ignorable.length > 0;
  if (keepsIgnorable)
    additions.push(` ${plan.ignorableAttribute}="${escapeXmlAttribute(ignorable.join(" "))}"`);
  const compatibilityPrefix = keepsIgnorable ? plan.ignorableAttribute?.slice(0, plan.ignorableAttribute.indexOf(":")) : undefined;
  for (const { prefix, uri } of plan.bindings) {
    if (destination.bindings.get(prefix) === uri)
      continue;
    if (prefix !== "" && prefix !== compatibilityPrefix && !usesPrefix(xml, prefix) && !(ignorable ?? []).includes(prefix))
      continue;
    const name = prefix === "" ? "xmlns" : `xmlns:${prefix}`;
    additions.push(` ${name}="${escapeXmlAttribute(uri)}"`);
  }
  return additions.join("");
};
var bindFragmentOpening = ({
  xml,
  opening,
  plan,
  strict,
  state,
  destination
}) => {
  const { ignorableAttribute, escapedIgnorable, compact } = plan;
  const suffix = compact?.serialized ?? plan.suffix;
  const replacedOpening = ignorableAttribute !== undefined && opening.includes(ignorableAttribute) ? opening.replace(XML_ATTRIBUTE, (match, name, assignment, quote) => name === ignorableAttribute ? `${name}${assignment}${quote}${escapedIgnorable}${quote}` : match) : opening;
  const close = opening.endsWith("/>") ? replacedOpening.length - 2 : replacedOpening.length - 1;
  const materialized = replacedOpening.slice(0, close) + suffix + replacedOpening.slice(close) + xml.slice(opening.length);
  const valid = state?.valid;
  if (valid?.has(materialized) !== true) {
    const compactSafe = !strict && compact !== undefined && replacedOpening === opening && isSafeCompactReplayFragment({ xml, suffix: compact });
    if (!compactSafe && !isSafeCapturedXmlDocument(materialized))
      return null;
    valid?.add(materialized);
  }
  if (!strict && destination !== undefined) {
    const needed = plan.ignorable.filter((prefix) => needsIgnorable({ xml, plan, destination, prefix }));
    const ownOpening = replacedOpening === opening || needed.length === 0 ? opening : opening.replace(XML_ATTRIBUTE, (match, name, assignment, quote) => name === ignorableAttribute ? `${name}${assignment}${quote}${escapeXmlAttribute(needed.join(" "))}${quote}` : match);
    const ownClose = opening.endsWith("/>") ? ownOpening.length - 2 : ownOpening.length - 1;
    return ownOpening.slice(0, ownClose) + destinationSuffix(xml, plan, destination) + ownOpening.slice(ownClose) + xml.slice(opening.length);
  }
  if (!strict)
    return materialized;
  const parsed = parseStreamingXml(materialized);
  if (parsed.status !== "parsed")
    return null;
  const root = getChildElements(parsed.value).at(0);
  return root === undefined ? null : captureSourceProfileXml(root, DOCX_CONFORMANCE_CLASSES.STRICT);
};
var createReplayFragmentValidation = () => {
  const token = Object.freeze({ [validationToken]: true });
  fragmentStates.set(token, { valid: new Set });
  return token;
};
var replayIgnorablePrefixes = (value) => [
  ...new Set(value.trim().split(/\s+/u).filter(Boolean))
];
var materializeReplayFragment = ({
  xml,
  element,
  sourceNamespace,
  generatedRoot,
  validation,
  destination
}) => {
  const strict = TRANSITIONAL_NAMESPACE_BY_STRICT_URI.has(sourceNamespace);
  const first = XML_TOKEN.exec(xml);
  if (!first || first.index !== 0 || first[0].startsWith("<!") || first[0].startsWith("<?"))
    return null;
  const opening = first[0];
  const state = validation === undefined ? undefined : fragmentStates.get(validation);
  const sibling = state === undefined || hasReplayOpeningDeclarations(element) ? undefined : state;
  const scope = element.namespaceScope;
  const cached = sibling?.opening;
  if (cached !== undefined && cached.scope === scope && cached.root === generatedRoot)
    return bindFragmentOpening({
      xml,
      opening,
      plan: cached.plan,
      strict,
      state,
      destination
    });
  const additions = [];
  const bindings = effectiveBindings(element);
  const markupCompatibilityUri = "http://schemas.openxmlformats.org/markup-compatibility/2006";
  const ignorableUris = new Set([markupCompatibilityUri]);
  const inheritedIgnorable = generatedRoot === undefined ? null : getAttributeByNamespaceUri(generatedRoot, ignorableUris, "Ignorable");
  const localIgnorable = getAttributeByNamespaceUri(element, ignorableUris, "Ignorable");
  const ignorable = replayIgnorablePrefixes(`${inheritedIgnorable ?? ""} ${localIgnorable ?? ""}`);
  let ignorableAttribute;
  let escapedIgnorable = "";
  let addedIgnorable;
  if (ignorable.length > 0) {
    const localAttribute = Object.keys(element.attributes ?? {}).find((name) => {
      const colon = name.indexOf(":");
      return colon > 0 && getLocalName(name) === "Ignorable" && bindings.get(name.slice(0, colon)) === markupCompatibilityUri;
    });
    const compatibilityPrefix = localAttribute?.slice(0, localAttribute.indexOf(":")) ?? [...bindings].find(([prefix, uri]) => prefix !== "" && uri === markupCompatibilityUri)?.[0];
    if (compatibilityPrefix === undefined || ignorable.some((prefix) => !bindings.has(prefix)))
      return null;
    ignorableAttribute = `${compatibilityPrefix}:Ignorable`;
    escapedIgnorable = escapeXmlAttribute(ignorable.join(" "));
    if (localIgnorable === null) {
      additions.push(` ${ignorableAttribute}="${escapedIgnorable}"`);
      addedIgnorable = ignorable;
    }
  }
  const added = [];
  for (const [prefix, uri] of bindings) {
    const name = prefix === "" ? "xmlns" : `xmlns:${prefix}`;
    if (element.attributes?.[name] !== undefined)
      continue;
    additions.push(` ${name}="${escapeXmlAttribute(uri)}"`);
    added.push({ prefix, uri });
  }
  const suffix = additions.join("");
  const plan = {
    suffix,
    ignorableAttribute,
    escapedIgnorable,
    bindings: added,
    addedIgnorable,
    ignorable,
    scope: bindings,
    compact: sibling !== undefined && !strict ? prepareCompactReplaySuffix(suffix) : undefined
  };
  if (sibling !== undefined)
    sibling.opening = { scope, root: generatedRoot, plan };
  return bindFragmentOpening({
    xml,
    opening,
    plan,
    strict,
    state,
    destination
  });
};
var paragraphIdentity = (value) => value.type === "paragraph" ? value.paraId?.toUpperCase() : undefined;
var addCandidate = ({ map, key, index }) => {
  const queue = map.get(key);
  if (queue)
    queue.indices.push(index);
  else
    map.set(key, { indices: [index], cursor: 0 });
};
var takeCandidate = (queue, used) => {
  if (!queue)
    return;
  while (queue.cursor < queue.indices.length) {
    const candidate = queue.indices[queue.cursor];
    queue.cursor += 1;
    if (candidate !== undefined && !used.has(candidate))
      return candidate;
  }
  return;
};
var isContainerBlock = (block) => block?.type === "table" || block?.type === "blockSdt" || block?.type === "blockCustomXml";
var readSourceStory = (story, baselineContent, ignoredChild) => {
  if (story.blocks.length !== baselineContent.length || story.blocks.some((block, index) => !modelMatchesElement({
    value: baselineContent[index],
    element: block.element,
    mode: "source"
  })))
    return null;
  const ignored = ignoredChild === undefined ? undefined : getChildElements(story.root).find((child) => getLocalName(child.name) === ignoredChild && WORDPROCESSINGML_NAMESPACE_URIS.has(getNamespaceUri(child) ?? ""));
  return {
    rootName: story.root.name,
    namespace: getNamespaceUri(story.root) ?? "",
    range: story.range,
    blocks: story.blocks.map(({ element, start, end }, index) => ({
      start,
      end,
      element: isContainerBlock(baselineContent[index]) ? element : undefined
    })),
    ignoredStart: ignored && getXmlSourceRange(ignored)?.start,
    fingerprints: baselineContent.map(savedFingerprint)
  };
};
var replayStoryBlocks = ({
  sourceXml,
  serializedXml,
  source,
  generated,
  baselineContent,
  currentContent,
  generatedRoot,
  validation,
  destination
}) => {
  if (getLocalName(source.rootName) !== getLocalName(generated.root.name) || generated.blocks.length !== currentContent.length || generated.blocks.some((block, index) => !modelMatchesElement({
    value: currentContent[index],
    element: block.element,
    mode: "generated"
  })))
    return null;
  const { fingerprints } = source;
  const identities = new Map;
  const byFingerprint = new Map;
  for (const [index, block] of baselineContent.entries()) {
    const fingerprint = fingerprints[index];
    if (fingerprint === undefined)
      return null;
    addCandidate({ map: byFingerprint, key: fingerprint, index });
    const identity = paragraphIdentity(block);
    if (identity !== undefined)
      addCandidate({ map: identities, key: identity, index });
  }
  const used = new Set;
  const fragments = [];
  for (const [index, block] of currentContent.entries()) {
    const fingerprint = savedFingerprint(block);
    const identity = paragraphIdentity(block);
    let originalIndex = takeCandidate(identity === undefined ? undefined : identities.get(identity), used) ?? takeCandidate(byFingerprint.get(fingerprint), used);
    if (originalIndex === undefined && (block.type === "table" || block.type === "blockSdt" || block.type === "blockCustomXml") && !used.has(index)) {
      const baseline = baselineContent[index];
      if (baseline?.type === block.type)
        originalIndex = index;
    }
    if (originalIndex !== undefined)
      used.add(originalIndex);
    const original = originalIndex === undefined ? undefined : source.blocks[originalIndex];
    if (originalIndex !== undefined && original && fingerprints[originalIndex] === fingerprint) {
      fragments.push(sourceXml.slice(original.start, original.end));
      continue;
    }
    const replacement = generated.blocks[index];
    if (!replacement)
      return null;
    if (original && originalIndex !== undefined && original.element) {
      const nested = replayNestedBlock({
        sourceXml,
        serializedXml,
        sourceElement: original.element,
        generatedElement: replacement.element,
        baseline: baselineContent[originalIndex],
        current: block,
        generatedRoot
      });
      if (nested !== null) {
        fragments.push(nested);
        continue;
      }
    }
    const fragment = materializeReplayFragment({
      xml: serializedXml.slice(replacement.start, replacement.end),
      element: replacement.element,
      sourceNamespace: source.namespace,
      generatedRoot,
      validation,
      destination
    });
    if (fragment === null)
      return null;
    fragments.push(fragment);
  }
  const splices = source.blocks.map((block, index) => ({
    start: block.start,
    end: block.end,
    newXml: index === source.blocks.length - 1 ? fragments.slice(index).join("") : fragments[index] ?? ""
  }));
  if (source.blocks.length === 0 && fragments.length > 0) {
    const opening = XML_TOKEN.exec(sourceXml.slice(source.range.start, source.range.end))?.[0];
    if (!opening || !source.rootName)
      return null;
    if (opening.endsWith("/>")) {
      splices.push({
        start: source.range.start,
        end: source.range.end,
        newXml: `${opening.slice(0, -2)}>${fragments.join("")}</${source.rootName}>`
      });
    } else {
      const close = source.ignoredStart ?? sourceXml.lastIndexOf("</", source.range.end - 1);
      if (close < source.range.start)
        return null;
      splices.push({ start: close, end: close, newXml: fragments.join("") });
    }
  }
  return splices;
};
var replayBlocks = ({
  sourceXml,
  baselineContent,
  currentContent,
  serializedXml,
  ignoredChild
}, scope) => {
  const sourceStory = readStory(sourceXml, scope?.source, ignoredChild);
  const generated = readStory(serializedXml, scope?.generated, ignoredChild);
  const source = sourceStory && readSourceStory(sourceStory, baselineContent, ignoredChild);
  if (!source || !generated)
    return null;
  const splices = replayStoryBlocks({
    sourceXml,
    serializedXml,
    source,
    generated,
    baselineContent,
    currentContent,
    generatedRoot: scope?.generatedRoot ?? generated.root,
    destination: replayDestinationOf(sourceStory.root)
  });
  return splices === null ? null : spliceXml(sourceXml, splices);
};
var buildStoryBlockReplay = (options) => replayBlocks(options);
var withoutChildren = (value, key) => Object.fromEntries(Object.entries(value).filter(([name]) => name !== key));
var wordChildren = (element, name) => getChildElements(element).filter((child) => getLocalName(child.name) === name && WORDPROCESSINGML_NAMESPACE_URIS.has(getNamespaceUri(child) ?? ""));
var replayNestedBlock = ({
  sourceXml,
  serializedXml,
  sourceElement,
  generatedElement,
  baseline,
  current,
  generatedRoot
}) => {
  if (baseline === undefined || baseline.type !== current.type)
    return null;
  const sourceRange = getXmlSourceRange(sourceElement);
  if (!sourceRange)
    return null;
  const splices = [];
  const nestedContent = (sourceContainer, generatedContainer, before, after) => {
    const sourceContentRange = getXmlSourceRange(sourceContainer);
    const generatedContentRange = getXmlSourceRange(generatedContainer);
    if (!sourceContentRange || !generatedContentRange)
      return false;
    const patched = replayBlocks({
      sourceXml: sourceXml.slice(sourceContentRange.start, sourceContentRange.end),
      serializedXml: serializedXml.slice(generatedContentRange.start, generatedContentRange.end),
      baselineContent: before,
      currentContent: after
    }, {
      source: sourceContainer.namespaceScope,
      generated: generatedContainer.namespaceScope,
      generatedRoot
    });
    if (patched === null)
      return false;
    splices.push({
      start: sourceContentRange.start - sourceRange.start,
      end: sourceContentRange.end - sourceRange.start,
      newXml: patched
    });
    return true;
  };
  switch (current.type) {
    case "blockSdt":
    case "blockCustomXml": {
      if (baseline.type !== "blockSdt" && baseline.type !== "blockCustomXml" || canonicalJson(withoutChildren(baseline, "content")) !== canonicalJson(withoutChildren(current, "content")))
        return null;
      if (current.type === "blockCustomXml") {
        if (!nestedContent(sourceElement, generatedElement, baseline.content, current.content))
          return null;
        break;
      }
      const sourceChildren = wordChildren(sourceElement, "sdtContent");
      const generatedChildren = wordChildren(generatedElement, "sdtContent");
      const sourceContainer = sourceChildren.at(0);
      const generatedContainer = generatedChildren.at(0);
      if (sourceChildren.length !== 1 || generatedChildren.length !== 1 || !sourceContainer || !generatedContainer || !nestedContent(sourceContainer, generatedContainer, baseline.content, current.content))
        return null;
      break;
    }
    case "table": {
      if (baseline.type !== "table" || baseline.rows.length !== current.rows.length || canonicalJson(withoutChildren(baseline, "rows")) !== canonicalJson(withoutChildren(current, "rows")))
        return null;
      const sourceRows = wordChildren(sourceElement, "tr");
      const generatedRows = wordChildren(generatedElement, "tr");
      if (sourceRows.length !== current.rows.length || generatedRows.length !== current.rows.length)
        return null;
      for (const [rowIndex, row] of current.rows.entries()) {
        const beforeRow = baseline.rows[rowIndex];
        const sourceRow = sourceRows[rowIndex];
        const generatedRow = generatedRows[rowIndex];
        if (beforeRow === undefined || beforeRow.cells.length !== row.cells.length || canonicalJson(withoutChildren(beforeRow, "cells")) !== canonicalJson(withoutChildren(row, "cells")) || !sourceRow || !generatedRow)
          return null;
        const sourceCells = wordChildren(sourceRow, "tc");
        const generatedCells = wordChildren(generatedRow, "tc");
        if (sourceCells.length !== row.cells.length || generatedCells.length !== row.cells.length)
          return null;
        for (const [cellIndex, cell] of row.cells.entries()) {
          const beforeCell = beforeRow.cells[cellIndex];
          const sourceCell = sourceCells[cellIndex];
          const generatedCell = generatedCells[cellIndex];
          if (beforeCell === undefined || canonicalJson(withoutChildren(beforeCell, "content")) !== canonicalJson(withoutChildren(cell, "content")) || !sourceCell || !generatedCell)
            return null;
          if (!replayCellContent({
            sourceXml,
            serializedXml,
            sourceCell,
            generatedCell,
            before: beforeCell.content,
            after: cell.content,
            sourceRangeStart: sourceRange.start,
            splices,
            generatedRoot
          }))
            return null;
        }
      }
      break;
    }
    case "paragraph":
    case "preservedBlock":
    case "bookmarkStart":
    case "bookmarkEnd":
    case "commentRangeStart":
    case "commentRangeEnd":
    case "moveFromRangeStart":
    case "moveFromRangeEnd":
    case "moveToRangeStart":
    case "moveToRangeEnd":
      return null;
    default: {
      const unreachable = current;
      return unreachable;
    }
  }
  return spliceXml(sourceXml.slice(sourceRange.start, sourceRange.end), splices);
};
var replayCellContent = ({
  sourceXml,
  serializedXml,
  sourceCell,
  generatedCell,
  before,
  after,
  sourceRangeStart,
  splices,
  generatedRoot
}) => {
  const sourceRange = getXmlSourceRange(sourceCell);
  const generatedRange = getXmlSourceRange(generatedCell);
  if (!sourceRange || !generatedRange)
    return false;
  const sourceProperties = wordChildren(sourceCell, "tcPr");
  const generatedProperties = wordChildren(generatedCell, "tcPr");
  if (sourceProperties.length > 1 || generatedProperties.length > 1)
    return false;
  const sourceProperty = sourceProperties.at(0);
  const generatedProperty = generatedProperties.at(0);
  const sourceView = sourceXml.slice(sourceRange.start, sourceRange.end);
  let generatedView = serializedXml.slice(generatedRange.start, generatedRange.end);
  const baselineContent = [...before];
  const currentContent = [...after];
  if (sourceProperty !== undefined) {
    if (getChildElements(sourceCell).at(0) !== sourceProperty || !generatedProperty || getChildElements(generatedCell).at(0) !== generatedProperty)
      return false;
    const range = getXmlSourceRange(sourceProperty);
    if (!range)
      return false;
    const propertyXml = materializeReplayFragment({
      xml: sourceXml.slice(range.start, range.end),
      element: sourceProperty,
      sourceNamespace: getNamespaceUri(sourceCell) ?? ""
    });
    if (propertyXml === null)
      return false;
    const property = {
      type: "preservedBlock",
      xml: propertyXml
    };
    baselineContent.unshift(property);
    currentContent.unshift(property);
  } else if (generatedProperty !== undefined) {
    const range = getXmlSourceRange(generatedProperty);
    if (!range)
      return false;
    const stripped = spliceXml(generatedView, [
      {
        start: range.start - generatedRange.start,
        end: range.end - generatedRange.start,
        newXml: ""
      }
    ]);
    if (stripped === null)
      return false;
    generatedView = stripped;
  }
  const patched = replayBlocks({
    sourceXml: sourceView,
    serializedXml: generatedView,
    baselineContent,
    currentContent
  }, {
    source: sourceCell.namespaceScope,
    generated: generatedCell.namespaceScope,
    generatedRoot
  });
  if (patched === null)
    return false;
  splices.push({
    start: sourceRange.start - sourceRangeStart,
    end: sourceRange.end - sourceRangeStart,
    newXml: patched
  });
  return true;
};
var readDocumentStory = (xml) => {
  const document = readStory(xml);
  if (!document || getLocalName(document.root.name) !== "document")
    return null;
  const bodies = wordChildren(document.root, "body");
  const body = bodies.at(0);
  if (bodies.length !== 1 || !body || wordChildren(body, "sectPr").length > 1 || wordChildren(document.root, "background").length > 1)
    return null;
  const range = getXmlSourceRange(body);
  return range ? { document, body, range } : null;
};
var sourceDocuments = new WeakMap;
var readSourceDocument = (sourceXml, baseline) => {
  const cached = sourceDocuments.get(baseline);
  if (cached?.xml === sourceXml)
    return cached.read;
  const source = readDocumentStory(sourceXml);
  const body = source && storyOfElement(source.body, "sectPr");
  const story = body && readSourceStory(body, baseline.content, "sectPr");
  const read = source && story ? {
    bodyRange: source.range,
    bodyScope: source.body.namespaceScope,
    story,
    destination: replayDestinationOf(source.document.root, source.body)
  } : null;
  sourceDocuments.set(baseline, { xml: sourceXml, read });
  return read;
};
var canReplayDocumentSource = (sourceXml, baseline) => readSourceDocument(sourceXml, baseline) !== null;
var buildDocumentBlockReplay = ({
  sourceXml,
  serializedXml,
  baseline,
  current,
  validation
}) => {
  const source = readSourceDocument(sourceXml, baseline);
  const generatedStory = readDocumentStory(serializedXml);
  if (!source || !generatedStory)
    return null;
  const { bodyRange: sourceRange, bodyScope: sourceBodyScope } = source;
  const { document: generated, body: generatedBody } = generatedStory;
  const generatedBlocks = storyOfElement(generatedBody, "sectPr");
  if (!generatedBlocks)
    return null;
  const bodySplices = replayStoryBlocks({
    sourceXml,
    serializedXml,
    source: source.story,
    generated: generatedBlocks,
    baselineContent: baseline.content,
    currentContent: current.content,
    generatedRoot: generated.root,
    validation,
    destination: source.destination
  });
  if (bodySplices === null)
    return null;
  const replayed = bodySplices.filter(({ start, end, newXml }) => newXml !== sourceXml.slice(start, end));
  let blocksOnly = replayed.every(({ start, end }) => start !== sourceRange.start || end !== sourceRange.end);
  let bodyXml = spliceXml(sourceXml.slice(sourceRange.start, sourceRange.end), bodySplices.map(({ start, end, newXml }) => ({
    start: start - sourceRange.start,
    end: end - sourceRange.start,
    newXml
  })));
  if (bodyXml === null)
    return null;
  const replaceMetadata = (xml, sourceContainer, generatedContainer, name) => {
    const before = wordChildren(sourceContainer, name);
    const after = wordChildren(generatedContainer, name);
    if (before.length > 1 || after.length > 1)
      return null;
    const old = before.at(0);
    const next = after.at(0);
    const containerRange = getXmlSourceRange(sourceContainer);
    const oldRange = old && getXmlSourceRange(old);
    const nextRange = next && getXmlSourceRange(next);
    if (!containerRange || old && !oldRange || next && !nextRange)
      return null;
    const replacement = next && nextRange ? materializeReplayFragment({
      xml: serializedXml.slice(nextRange.start, nextRange.end),
      element: next,
      sourceNamespace: getNamespaceUri(sourceContainer) ?? "",
      generatedRoot: generated.root
    }) : "";
    if (replacement === null)
      return null;
    if (oldRange)
      return spliceXml(xml, [
        {
          start: oldRange.start - containerRange.start,
          end: oldRange.end - containerRange.start,
          newXml: replacement
        }
      ]);
    if (!next)
      return xml;
    const insertion = name === "background" ? XML_TOKEN.exec(xml)?.[0].length ?? -1 : xml.lastIndexOf("</");
    if (insertion < 0)
      return null;
    return spliceXml(xml, [
      { start: insertion, end: insertion, newXml: replacement }
    ]);
  };
  if (canonicalJson(baseline.finalSectionProperties) !== canonicalJson(current.finalSectionProperties)) {
    const reparsed = parseStreamingXmlWithSourceRanges(bodyXml, sourceBodyScope);
    if (reparsed.status !== "parsed")
      return null;
    const root = getChildElements(reparsed.value).at(0);
    if (!root)
      return null;
    bodyXml = replaceMetadata(bodyXml, root, generatedBody, "sectPr");
    if (bodyXml === null)
      return null;
    blocksOnly = false;
  }
  let result = spliceXml(sourceXml, [
    { start: sourceRange.start, end: sourceRange.end, newXml: bodyXml }
  ]);
  if (result === null)
    return null;
  if (canonicalJson(baseline.background) !== canonicalJson(current.background)) {
    const reparsed = readStory(result);
    if (!reparsed)
      return null;
    const rootXml = result.slice(reparsed.range.start, reparsed.range.end);
    const replaced = replaceMetadata(rootXml, reparsed.root, generated.root, "background");
    if (replaced === null)
      return null;
    result = spliceXml(result, [
      {
        start: reparsed.range.start,
        end: reparsed.range.end,
        newXml: replaced
      }
    ]);
    if (result === null)
      return null;
    blocksOnly = false;
  }
  return {
    xml: result,
    replay: blocksOnly ? { source: sourceXml, splices: replayed } : undefined
  };
};
export {
  buildDocumentBlockReplay,
  buildStoryBlockReplay,
  canReplayDocumentSource,
  createReplayFragmentValidation,
  materializeReplayFragment,
  replayDestinationOf,
  replayIgnorablePrefixes
};
