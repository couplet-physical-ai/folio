// src/docx/selectiveXmlPatch.ts
import { panic, Result } from "better-result";
import { scanStreamingXmlElements } from "@stll/docx-core/xml";
import { resolveNamespaceUri } from "@stll/docx-core/xml/namespaces";
import { patchBreaksCommentRangeBalance } from "./commentRangeIntegrity.js";
import { resolveParagraphIdentities } from "./paraIdAttribute.js";
import {
  readRootNamespaceBindings,
  usedNamespacePrefixes
} from "./serializer/partNamespaces.js";
import { captureVerbatimXml } from "./verbatimCapture.js";
import {
  hasCanonicalWordprocessingPrefixes,
  matchCloseTag,
  matchOpenTag,
  PARAGRAPH_SCAN_NAMES,
  resolveSelectiveScanPrefixes,
  splicesAsCanonical
} from "./wordprocessingPrefixes.js";
import {
  cloneElement,
  findAttributeByNamespaceUri,
  getAttributeByNamespaceUri,
  getChildElements,
  getLocalName,
  getNamespacePrefix,
  getNamespaceUri,
  NAMESPACES,
  parseXml,
  parseXmlDocument,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
function isXmlNameBoundary(char) {
  return char === " " || char === "\t" || char === `
` || char === "\r" || char === ">" || char === "/";
}
function findParagraphOffsets(xml, paraId) {
  const escaped = escapeRegExp(paraId);
  const pattern = new RegExp(`<w:p[\\s][^>]*w14:paraId\\s*=\\s*(["'])${escaped}\\1`, "gu");
  const matches = [];
  let match;
  while ((match = pattern.exec(xml)) !== null) {
    matches.push(match.index);
  }
  if (matches.length === 0) {
    return null;
  }
  if (matches.length > 1) {
    return null;
  }
  const start = matches[0];
  let pos = start;
  let depth = 0;
  while (pos < xml.length) {
    const tagStart = xml.indexOf("<", pos);
    if (tagStart === -1) {
      break;
    }
    if (xml.startsWith("<w:p", tagStart)) {
      const charAfterTag = xml[tagStart + 4];
      if (isXmlNameBoundary(charAfterTag)) {
        const tagEnd = xml.indexOf(">", tagStart);
        if (tagEnd === -1) {
          break;
        }
        if (xml[tagEnd - 1] === "/") {
          if (depth === 0) {
            return { start, end: tagEnd + 1 };
          }
        } else {
          depth++;
        }
        pos = tagEnd + 1;
      } else {
        pos = tagStart + 1;
      }
    } else if (xml.startsWith("</w:p>", tagStart)) {
      depth--;
      if (depth === 0) {
        return { start, end: tagStart + 6 };
      }
      pos = tagStart + 6;
    } else {
      pos = tagStart + 1;
    }
  }
  return null;
}
function extractParagraphXml(serializedXml, paraId) {
  const offsets = findParagraphOffsets(serializedXml, paraId);
  if (!offsets) {
    return null;
  }
  return serializedXml.slice(offsets.start, offsets.end);
}
function buildParagraphOffsetIndex(xml) {
  const seenCount = new Map;
  const ranges = new Map;
  for (const { start, end, paraId } of scanParagraphs(xml)) {
    if (paraId === undefined) {
      continue;
    }
    seenCount.set(paraId, (seenCount.get(paraId) ?? 0) + 1);
    if (end > start) {
      ranges.set(paraId, { start, end });
    }
  }
  const index = new Map;
  for (const [id, range] of ranges) {
    if (seenCount.get(id) === 1) {
      index.set(id, range);
    }
  }
  return index;
}
var NO_CONTAINERS = {
  fallback: 0,
  alternateContent: 0,
  textBox: 0,
  tableCell: 0
};
var sameScanState = (a, b) => a.openParagraphs === b.openParagraphs && a.depth.fallback === b.depth.fallback && a.depth.alternateContent === b.depth.alternateContent && a.depth.textBox === b.depth.textBox && a.depth.tableCell === b.depth.tableCell;
var scanParagraphElements = (xml, { mcPrefixes, entry = NO_CONTAINERS, checkpoints = [] }) => {
  const paragraphs = [];
  const open = [];
  const depth = { ...entry };
  const containers = [
    { key: "fallback", prefixes: mcPrefixes, name: "Fallback" },
    { key: "alternateContent", prefixes: mcPrefixes, name: "AlternateContent" },
    { key: "textBox", prefixes: ["w"], name: "txbxContent" },
    { key: "tableCell", prefixes: ["w"], name: "tc" }
  ];
  const states = new Map;
  let checkpoint = 0;
  const state = () => ({
    depth: { ...depth },
    openParagraphs: open.length
  });
  const recordUntil = (tagStart, pos) => {
    while (checkpoint < checkpoints.length && (checkpoints[checkpoint] ?? Infinity) <= tagStart) {
      const offset = checkpoints[checkpoint];
      states.set(offset, pos <= offset ? state() : null);
      checkpoint += 1;
    }
  };
  let pos = 0;
  let stopped = false;
  scan:
    while (pos < xml.length) {
      const tagStart = xml.indexOf("<", pos);
      if (tagStart === -1) {
        break;
      }
      recordUntil(tagStart, pos);
      if (xml.startsWith("</w:p>", tagStart)) {
        const slot = open.pop();
        const end = tagStart + "</w:p>".length;
        const paragraph = slot === undefined ? undefined : paragraphs[slot];
        if (paragraph) {
          paragraph.end = end;
        }
        pos = end;
        continue;
      }
      for (const { key, prefixes, name } of containers) {
        const closeLength = matchCloseTag(xml, tagStart, prefixes, name);
        if (closeLength !== -1) {
          depth[key] = Math.max(0, depth[key] - 1);
          pos = tagStart + closeLength;
          continue scan;
        }
        if (matchOpenTag(xml, tagStart, prefixes, name) !== -1) {
          const tagEnd = xml.indexOf(">", tagStart);
          if (tagEnd === -1) {
            stopped = true;
            break scan;
          }
          if (xml[tagEnd - 1] !== "/") {
            depth[key] += 1;
          }
          pos = tagEnd + 1;
          continue scan;
        }
      }
      if (!xml.startsWith("<w:p", tagStart) || !isXmlNameBoundary(xml[tagStart + 4])) {
        pos = tagStart + 1;
        continue;
      }
      const tagEnd = xml.indexOf(">", tagStart);
      if (tagEnd === -1) {
        stopped = true;
        break;
      }
      const openTag = xml.slice(tagStart, tagEnd + 1);
      const paraId = /\bw14:paraId\s*=\s*(?<quote>["'])(?<id>[^"']+)\k<quote>/u.exec(openTag)?.groups?.["id"];
      const container = {
        inFallback: depth.fallback > 0,
        inAlternateContent: depth.alternateContent > 0,
        textBoxDepth: depth.textBox,
        tableDepth: depth.tableCell
      };
      if (xml[tagEnd - 1] === "/") {
        paragraphs.push({ start: tagStart, end: tagEnd + 1, paraId, container });
      } else {
        open.push(paragraphs.length);
        paragraphs.push({ start: tagStart, end: tagStart, paraId, container });
      }
      pos = tagEnd + 1;
    }
  if (!stopped)
    recordUntil(Infinity, pos);
  for (const offset of checkpoints.slice(checkpoint))
    states.set(offset, null);
  return { paragraphs, checkpoints: states, end: state(), stopped };
};
var scanMcPrefixes = (xml) => {
  const resolution = resolveSelectiveScanPrefixes(xml);
  return resolution.type === "resolved" ? resolution.prefixes.mc : ["mc"];
};
function scanParagraphs(xml) {
  return scanParagraphElements(xml, { mcPrefixes: scanMcPrefixes(xml) }).paragraphs;
}
function countParagraphElements(xml) {
  let count = 0;
  const pattern = /<w:p[\s>]/gu;
  let match;
  while ((match = pattern.exec(xml)) !== null) {
    const idx = match.index;
    if (isXmlNameBoundary(xml[idx + 4])) {
      count++;
    }
  }
  return count;
}
function collectParaIds(xml) {
  const ids = new Map;
  const pattern = /w14:paraId\s*=\s*(?<quote>["'])(?<id>[^"']+)\k<quote>/gu;
  let match;
  while ((match = pattern.exec(xml)) !== null) {
    const id = match.groups["id"];
    ids.set(id, (ids.get(id) ?? 0) + 1);
  }
  return ids;
}
var MINTED_PARA_ID_ATTRIBUTE = /\sw14:(paraId|textId)="[^"]*"/gu;
var withoutMintedIds = (paragraphXml, sourceOpenTag) => {
  const tagEnd = paragraphXml.indexOf(">");
  if (tagEnd === -1) {
    return paragraphXml;
  }
  const openTag = paragraphXml.slice(0, tagEnd + 1).replace(MINTED_PARA_ID_ATTRIBUTE, (attribute, name) => {
    const sourceAttribute = new RegExp(`\\bw14:${name}\\s*=\\s*(["'])[^"']*\\1`, "u");
    return sourceAttribute.test(sourceOpenTag) ? attribute : "";
  });
  return openTag + paragraphXml.slice(tagEnd + 1);
};
var storyOf = ({ textBoxDepth }) => textBoxDepth > 0 ? "text-box" : "main";
var sameContainer = (a, b) => a.inAlternateContent === b.inAlternateContent && a.textBoxDepth === b.textBoxDepth && a.tableDepth === b.tableDepth;
var addressableParagraphs = (xml, paragraphs) => {
  const stories = new Map;
  const ordinals = new Map;
  const byParaId = new Map;
  for (const paragraph of paragraphs) {
    if (paragraph.container.inFallback) {
      continue;
    }
    const story = storyOf(paragraph.container);
    const sequence = stories.get(story) ?? [];
    ordinals.set(paragraph, sequence.length);
    sequence.push(paragraph);
    stories.set(story, sequence);
    if (paragraph.paraId !== undefined) {
      const named = byParaId.get(paragraph.paraId) ?? [];
      named.push(paragraph);
      byParaId.set(paragraph.paraId, named);
    }
  }
  return {
    story: (story) => stories.get(story) ?? [],
    ordinal: (paragraph) => ordinals.get(paragraph) ?? -1,
    named: (paraId) => byParaId.get(paraId) ?? [],
    text: ({ start, end }) => xml.slice(start, end)
  };
};
var fallbackParaIds = (paragraphs) => new Set(paragraphs.filter(({ container, paraId }) => container.inFallback && paraId !== undefined).map(({ paraId }) => paraId));
var bodyOf = (root) => {
  const bodies = getChildElements(root).filter((child) => getLocalName(child.name) === "body" && WORDPROCESSINGML_NAMESPACE_URIS.has(getNamespaceUri(child) ?? ""));
  return bodies.length === 1 ? bodies[0] : undefined;
};
var readsInBody = (xml, body) => {
  try {
    parseXml(`<root><body>${xml}</body></root>`, body.namespaceScope);
    return true;
  } catch {
    return false;
  }
};
var firstStartingAt = (paragraphs, offset) => {
  let low = 0;
  let high = paragraphs.length;
  while (low < high) {
    const middle = low + high >>> 1;
    if (paragraphs[middle].start < offset)
      low = middle + 1;
    else
      high = middle;
  }
  return low;
};
var replayedParagraphs = ({
  original,
  originalScan,
  mcPrefixes,
  originalRoot,
  splices
}) => {
  const body = bodyOf(originalRoot);
  if (!body)
    return null;
  const regions = [];
  const replacementXml = new Map;
  const replacementNamed = new Map;
  let previousEnd = 0;
  for (const { start, end, newXml } of splices) {
    if (start < previousEnd || end < start)
      return null;
    previousEnd = end;
    const entry = originalScan.checkpoints.get(start);
    const exit = originalScan.checkpoints.get(end);
    if (!entry || !exit || entry.openParagraphs !== 0 || exit.openParagraphs !== 0 || !readsInBody(newXml, body))
      return null;
    const replacement = scanParagraphElements(newXml, {
      mcPrefixes,
      entry: entry.depth
    });
    if (replacement.stopped || !sameScanState(replacement.end, exit))
      return null;
    const paragraphs = replacement.paragraphs.filter(({ container }) => !container.inFallback);
    for (const paragraph of paragraphs) {
      replacementXml.set(paragraph, newXml);
      if (paragraph.paraId !== undefined) {
        const named = replacementNamed.get(paragraph.paraId) ?? [];
        named.push(paragraph);
        replacementNamed.set(paragraph.paraId, named);
      }
    }
    regions.push({ start, end, paragraphs });
  }
  const regionsUpTo = (offset) => {
    let low = 0;
    let high = regions.length;
    while (low < high) {
      const middle = low + high >>> 1;
      if (regions[middle].start <= offset)
        low = middle + 1;
      else
        high = middle;
    }
    return low;
  };
  const replaced = ({ start }) => {
    const region = regions[regionsUpTo(start) - 1];
    return region !== undefined && start < region.end;
  };
  const stories = new Map;
  const storyView = (story) => {
    const cached = stories.get(story);
    if (cached)
      return cached;
    const own = original.story(story);
    const sequence = [];
    const shifts = [];
    const replacementOrdinals = new Map;
    let next = 0;
    for (const region of regions) {
      const first = firstStartingAt(own, region.start);
      const after = firstStartingAt(own, region.end);
      for (let index = next;index < first; index += 1) {
        sequence.push(own[index]);
      }
      for (const paragraph of region.paragraphs) {
        if (storyOf(paragraph.container) !== story)
          continue;
        replacementOrdinals.set(paragraph, sequence.length);
        sequence.push(paragraph);
      }
      next = Math.max(next, after);
      shifts.push(sequence.length - next);
    }
    for (let index = next;index < own.length; index += 1) {
      sequence.push(own[index]);
    }
    const view = { sequence, shifts, replacementOrdinals };
    stories.set(story, view);
    return view;
  };
  return {
    story: (story) => storyView(story).sequence,
    ordinal: (paragraph) => {
      const view = storyView(storyOf(paragraph.container));
      if (replacementXml.has(paragraph))
        return view.replacementOrdinals.get(paragraph) ?? -1;
      const ordinal = original.ordinal(paragraph);
      if (ordinal === -1 || replaced(paragraph))
        return -1;
      const before = regionsUpTo(paragraph.start);
      return ordinal + (before === 0 ? 0 : view.shifts[before - 1] ?? 0);
    },
    named: (paraId) => [
      ...original.named(paraId).filter((paragraph) => !replaced(paragraph)),
      ...replacementNamed.get(paraId) ?? []
    ],
    text: (paragraph) => {
      const xml = replacementXml.get(paragraph);
      return xml === undefined ? original.text(paragraph) : xml.slice(paragraph.start, paragraph.end);
    }
  };
};
var rootElementName = (xml) => /<(?<name>[A-Za-z_][\w.-]*(?::[\w.-]+)?)/u.exec(xml)?.groups?.["name"];
var nearestSharedParaId = (own, other, paragraph, step) => {
  const sequence = own.story(storyOf(paragraph.container));
  for (let ordinal = own.ordinal(paragraph) + step;ordinal >= 0 && ordinal < sequence.length; ordinal += step) {
    const paraId = sequence[ordinal]?.paraId;
    if (paraId !== undefined && own.named(paraId).length === 1 && other.named(paraId).length === 1) {
      return paraId;
    }
  }
  return null;
};
var routeChangedParagraphs = (originalXml, serialized, changedIds) => {
  if (!splicesAsCanonical(originalXml, PARAGRAPH_SCAN_NAMES)) {
    return {
      type: "refused",
      reason: `non-canonical-wordprocessingml-prefix: ${rootElementName(originalXml) ?? "unknown"}`
    };
  }
  const serializedXml = typeof serialized === "string" ? serialized : serialized.xml;
  const replay = typeof serialized === "string" ? undefined : serialized.replay;
  const replayedSplices = replay?.source === originalXml ? replay.splices : undefined;
  const mcPrefixes = scanMcPrefixes(originalXml);
  const originalScan = scanParagraphElements(originalXml, {
    mcPrefixes,
    checkpoints: replayedSplices?.flatMap(({ start, end }) => [start, end])
  });
  const original = addressableParagraphs(originalXml, originalScan.paragraphs);
  const originalRoot = replayedSplices === undefined ? undefined : parseXmlDocument(originalXml);
  const fromReplay = replayedSplices !== undefined && originalRoot ? replayedParagraphs({
    original,
    originalScan,
    mcPrefixes,
    originalRoot,
    splices: replayedSplices
  }) : null;
  const serializedParagraphs = fromReplay ?? addressableParagraphs(serializedXml, scanParagraphs(serializedXml));
  let originalFallbackIds;
  const storyAlignment = new Map;
  const storyAligned = (story) => {
    let aligned = storyAlignment.get(story);
    if (aligned === undefined) {
      aligned = resolveParagraphIdentities({
        sourceParaIds: original.story(story).map(({ paraId }) => paraId),
        serializedParaIds: serializedParagraphs.story(story).map(({ paraId }) => paraId)
      }).ordinalsAligned;
      storyAlignment.set(story, aligned);
    }
    return aligned;
  };
  const splices = [];
  for (const id of changedIds) {
    const inOriginal = original.named(id);
    const inSerialized = serializedParagraphs.named(id);
    if (inOriginal.length > 1) {
      return { type: "refused", reason: `duplicate-paraId-in-original: ${id}` };
    }
    if (inOriginal.length === 1 && inSerialized.length === 0) {
      return {
        type: "refused",
        reason: `paraId-not-found-in-serialized: ${id}`
      };
    }
    if (inSerialized.length === 0) {
      return { type: "refused", reason: `paraId-not-found-in-original: ${id}` };
    }
    if (inSerialized.length > 1) {
      return {
        type: "refused",
        reason: `duplicate-paraId-in-serialized: ${id}`
      };
    }
    const replacement = inSerialized[0];
    if (replacement.end <= replacement.start) {
      return { type: "refused", reason: `unterminated-paragraph: ${id}` };
    }
    const newXml = serializedParagraphs.text(replacement);
    const authored = inOriginal[0];
    let source;
    if (authored) {
      source = authored;
    } else {
      originalFallbackIds ??= fallbackParaIds(originalScan.paragraphs);
      if (originalFallbackIds.has(id)) {
        return { type: "refused", reason: `paraId-only-in-fallback: ${id}` };
      }
      const story = storyOf(replacement.container);
      if (!storyAligned(story)) {
        return {
          type: "refused",
          reason: `unaligned-paragraph-ordinals: ${id}`
        };
      }
      const positional = original.story(story)[serializedParagraphs.ordinal(replacement)];
      if (!positional) {
        return {
          type: "refused",
          reason: `paraId-not-found-in-original: ${id}`
        };
      }
      source = positional;
    }
    if (source.end <= source.start) {
      return { type: "refused", reason: `unterminated-paragraph: ${id}` };
    }
    if (source.container.inAlternateContent) {
      return {
        type: "refused",
        reason: `paragraph-in-alternate-content: ${id}`
      };
    }
    if (!sameContainer(source.container, replacement.container)) {
      return { type: "refused", reason: `container-changed: ${id}` };
    }
    if (authored && (nearestSharedParaId(original, serializedParagraphs, source, -1) !== nearestSharedParaId(serializedParagraphs, original, replacement, -1) || nearestSharedParaId(original, serializedParagraphs, source, 1) !== nearestSharedParaId(serializedParagraphs, original, replacement, 1))) {
      return { type: "refused", reason: `paragraph-moved: ${id}` };
    }
    splices.push({
      start: source.start,
      end: source.end,
      newXml: authored ? newXml : withoutMintedIds(newXml, original.text(source))
    });
  }
  if (!spliceSupportsRootNamespaces({
    originalXml,
    serializedXml,
    fragments: splices.map(({ newXml }) => newXml),
    ...originalRoot ? { originalRoot } : {},
    ...fromReplay && originalRoot ? { serializedRoot: originalRoot } : {}
  })) {
    return { type: "refused", reason: "root-namespace-requirements-changed" };
  }
  const candidate = spliceXml(originalXml, splices);
  if (candidate === null) {
    return { type: "refused", reason: "unsafe-paragraph-splices" };
  }
  if (!splicesAsCanonical(candidate, PARAGRAPH_SCAN_NAMES)) {
    return { type: "refused", reason: "replacement-namespace-conflict" };
  }
  return { type: "routed", xml: candidate };
};
function validatePatchSafety(originalXml, serializedXml, changedIds) {
  if (changedIds.size === 0) {
    return { safe: true };
  }
  const routing = routeChangedParagraphs(originalXml, serializedXml, changedIds);
  return routing.type === "refused" ? { safe: false, reason: routing.reason } : { safe: true };
}
function buildPatchedDocumentXml(originalXml, serialized, changedIds) {
  if (changedIds.size === 0) {
    return originalXml;
  }
  const routing = routeChangedParagraphs(originalXml, serialized, changedIds);
  return routing.type === "refused" ? null : routing.xml;
}
function buildPatchedNoteXml(originalXml, serializedXml, changedIds) {
  return buildPatchedDocumentXml(originalXml, serializedXml, changedIds);
}
var spliceXml = (xml, splices) => {
  const piecesFromEnd = [];
  let unpatchedEnd = xml.length;
  for (const { start, end, newXml } of [...splices].toSorted((a, b) => b.start - a.start)) {
    if (end > unpatchedEnd)
      return null;
    piecesFromEnd.push(xml.slice(end, unpatchedEnd), newXml);
    unpatchedEnd = start;
  }
  piecesFromEnd.push(xml.slice(0, unpatchedEnd));
  const result = piecesFromEnd.reverse().join("");
  return patchBreaksCommentRangeBalance(xml, result) ? null : result;
};
var MARKUP_COMPATIBILITY = new Set([NAMESPACES.mc]);
var ignorablePrefixes = (element) => {
  const prefixes = new Map;
  for (const prefix of (getAttributeByNamespaceUri(element, MARKUP_COMPATIBILITY, "Ignorable") ?? "").split(/\s+/u).filter(Boolean)) {
    const uri = resolveNamespaceUri(element.namespaceScope, prefix);
    if (uri)
      prefixes.set(uri, prefix);
  }
  return prefixes;
};
var spliceSupportsRootNamespaces = ({
  originalXml,
  serializedXml,
  fragments,
  originalRoot,
  serializedRoot
}) => {
  const original = originalRoot ?? parseXmlDocument(originalXml);
  const serialized = serializedRoot ?? parseXmlDocument(serializedXml);
  if (!original || !serialized)
    return false;
  const originalBindings = readRootNamespaceBindings(originalXml);
  const serializedBindings = readRootNamespaceBindings(serializedXml);
  const ignorableUris = (element) => new Set(ignorablePrefixes(element).keys());
  const originalNamespaceUses = new Set;
  const collectSourceNamespaces = (element) => {
    const uri = getNamespaceUri(element);
    if (uri)
      originalNamespaceUses.add(uri);
    for (const attribute of Object.keys(element.attributes ?? {})) {
      if (attribute === "xmlns" || attribute.startsWith("xmlns:"))
        continue;
      const prefix = getNamespacePrefix(attribute);
      const attributeUri = prefix ? resolveNamespaceUri(element.namespaceScope, prefix) : undefined;
      if (attributeUri)
        originalNamespaceUses.add(attributeUri);
    }
    for (const child of element.elements ?? [])
      collectSourceNamespaces(child);
  };
  collectSourceNamespaces(original);
  const originalIgnorable = ignorableUris(original);
  const serializedIgnorable = ignorableUris(serialized);
  const inheritedPrefixes = new Set;
  const visit = (element, ancestorIgnorableUris) => {
    const localIgnorableUris = new Set(ancestorIgnorableUris);
    for (const uri of ignorableUris(element))
      localIgnorableUris.add(uri);
    const requirePrefix = (prefix) => {
      const localUri = resolveNamespaceUri(element.namespaceScope, prefix);
      if (!localUri)
        inheritedPrefixes.add(prefix);
      const uri = localUri ?? serializedBindings.get(prefix);
      if (!uri)
        return false;
      return !serializedIgnorable.has(uri) || originalNamespaceUses.has(uri) || originalIgnorable.has(uri) || localIgnorableUris.has(uri);
    };
    const namePrefix = element.name?.split(":").at(0);
    if (namePrefix && namePrefix !== element.name && !requirePrefix(namePrefix))
      return false;
    for (const attribute of Object.keys(element.attributes ?? {})) {
      if (attribute === "xmlns" || attribute.startsWith("xmlns:"))
        continue;
      const prefix = attribute.split(":").at(0);
      if (prefix && prefix !== attribute && !requirePrefix(prefix))
        return false;
    }
    for (const child of element.elements ?? []) {
      if (!visit(child, localIgnorableUris))
        return false;
    }
    return true;
  };
  const shared = new Map;
  for (const [prefix, uri] of originalBindings)
    if (serializedBindings.get(prefix) === uri)
      shared.set(prefix, uri);
  const sharedScope = { bindings: shared };
  for (const fragment of fragments) {
    const read = Result.try(() => parseXml(fragment, sharedScope));
    const parsed = read.isOk() ? getChildElements(read.value).find(({ type }) => type === "element") : undefined;
    if (!parsed)
      return false;
    if (!visit(parsed, new Set))
      return false;
  }
  for (const prefix of inheritedPrefixes) {
    const serializedUri = serializedBindings.get(prefix);
    if (serializedUri === undefined || originalBindings.get(prefix) !== serializedUri)
      return false;
  }
  return true;
};
function scanElementRange(xml, start, openLiteral, closeTag) {
  const afterOpenIndex = openLiteral.length;
  let pos = start;
  let depth = 0;
  while (pos < xml.length) {
    const tagStart = xml.indexOf("<", pos);
    if (tagStart === -1) {
      break;
    }
    if (xml.startsWith(openLiteral, tagStart)) {
      if (!isXmlNameBoundary(xml[tagStart + afterOpenIndex])) {
        pos = tagStart + 1;
        continue;
      }
      const tagEnd = xml.indexOf(">", tagStart);
      if (tagEnd === -1) {
        break;
      }
      if (xml[tagEnd - 1] === "/") {
        if (depth === 0) {
          return { start, end: tagEnd + 1 };
        }
      } else {
        depth++;
      }
      pos = tagEnd + 1;
    } else if (xml.startsWith(closeTag, tagStart)) {
      depth--;
      if (depth === 0) {
        return { start, end: tagStart + closeTag.length };
      }
      pos = tagStart + closeTag.length;
    } else {
      pos = tagStart + 1;
    }
  }
  return null;
}
function findElementByIdAttr(xml, openLiteral, closeTag, idAttr, id) {
  const pattern = new RegExp(`${escapeRegExp(openLiteral)}[\\s][^>]*${escapeRegExp(idAttr)}="${escapeRegExp(id)}"`, "gu");
  const matches = [];
  let match;
  while ((match = pattern.exec(xml)) !== null) {
    matches.push(match.index);
  }
  if (matches.length !== 1) {
    return null;
  }
  return scanElementRange(xml, matches[0], openLiteral, closeTag);
}
function extractElementByIdAttr(xml, openLiteral, closeTag, idAttr, id) {
  const offsets = findElementByIdAttr(xml, openLiteral, closeTag, idAttr, id);
  return offsets ? xml.slice(offsets.start, offsets.end) : null;
}
var qualifiedName = (prefix, localName) => prefix.length === 0 ? localName : `${prefix}:${localName}`;
var collectNoteElementSyntax = (xml, elementName) => {
  const byId = new Map;
  let root;
  scanStreamingXmlElements(xml, ({ element, parent, nameEnd }) => {
    if (parent === undefined) {
      root = element;
      return;
    }
    if (parent !== root || getLocalName(element.name) !== elementName || !WORDPROCESSINGML_NAMESPACE_URIS.has(getNamespaceUri(element) ?? "")) {
      return;
    }
    const idAttribute = findAttributeByNamespaceUri(element, WORDPROCESSINGML_NAMESPACE_URIS, "id");
    if (!element.name || !idAttribute) {
      return;
    }
    const spelling = idAttribute.value.trim();
    if (!/^[+-]?\d+$/u.test(spelling) || !Number.isSafeInteger(Number(spelling)))
      return;
    const id = String(Number(spelling));
    const offsets = scanElementRange(xml, nameEnd - element.name.length - 1, `<${element.name}`, `</${element.name}>`);
    if (!offsets)
      return;
    const syntax = {
      offsets,
      elementPrefix: getNamespacePrefix(element.name) ?? "",
      attributePrefix: getNamespacePrefix(idAttribute.name) ?? ""
    };
    const entries = byId.get(id);
    if (entries) {
      entries.push(syntax);
    } else {
      byId.set(id, [syntax]);
    }
  });
  return byId;
};
var extractNoteElement = (xml, syntax) => xml.slice(syntax.offsets.start, syntax.offsets.end);
var spliceSourceRootOf = (sourceXml, targetXml) => {
  const rootOf = (xml) => {
    const tag = openingTagOf(xml);
    return tag === null ? null : parseXmlDocument(`${tag.replace(/\/$/u, "")}/>`);
  };
  const source = rootOf(sourceXml);
  const target = rootOf(targetXml);
  const ignored = target === null ? new Map : ignorablePrefixes(target);
  const xmlnsDeclarations = collectXmlnsFromOpeningTag(sourceXml);
  const compatibility = Object.entries(xmlnsDeclarations).find(([name, uri]) => name.startsWith("xmlns:") && uri === NAMESPACES.mc);
  return {
    xmlnsDeclarations,
    ignorable: source === null ? [] : [...ignorablePrefixes(source)].flatMap(([uri, prefix]) => ignored.has(uri) ? [] : [prefix]),
    compatibilityPrefix: compatibility?.[0].slice("xmlns:".length)
  };
};
var rewriteWordprocessingPrefixes = (xml, { source, target, sourceRoot }) => {
  let rewritten = "";
  let quote = null;
  let insideTag = false;
  for (let index = 0;index < xml.length; index++) {
    const character = xml[index];
    if (!insideTag) {
      rewritten += character;
      insideTag = character === "<";
      continue;
    }
    if (quote) {
      rewritten += character;
      if (character === quote) {
        quote = null;
      }
      continue;
    }
    if (character === '"' || character === "'") {
      quote = character;
      rewritten += character;
      continue;
    }
    if (character === ">") {
      insideTag = false;
      rewritten += character;
      continue;
    }
    const previous = xml[index - 1];
    const isElementName = previous === "<" || previous === "/" && xml[index - 2] === "<";
    const sourcePrefix = isElementName ? source.elementPrefix : source.attributePrefix;
    if (sourcePrefix.length > 0 && xml.startsWith(`${sourcePrefix}:`, index)) {
      const targetPrefix = isElementName ? target.elementPrefix : target.attributePrefix;
      rewritten += targetPrefix.length === 0 ? "" : `${targetPrefix}:`;
      index += sourcePrefix.length;
      continue;
    }
    rewritten += character;
  }
  return withIgnorablePrefixes(withXmlnsDeclarations(rewritten, sourceRoot.xmlnsDeclarations), sourceRoot);
};
var paragraphRanges = (xml, wordPrefix) => {
  const ranges = [];
  const paragraphName = qualifiedName(wordPrefix, "p");
  const openLiteral = `<${paragraphName}`;
  const closeTag = `</${paragraphName}>`;
  let pos = 0;
  while (pos < xml.length) {
    const start = xml.indexOf(openLiteral, pos);
    if (start === -1) {
      break;
    }
    if (!isXmlNameBoundary(xml[start + openLiteral.length])) {
      pos = start + 1;
      continue;
    }
    const range = scanElementRange(xml, start, openLiteral, closeTag);
    if (!range) {
      break;
    }
    ranges.push(range);
    pos = range.end;
  }
  return ranges;
};
var OPENING_PARA_ID = /^<[^>]*?\sw14:paraId="(?<id>[^"]*)"/u;
var openingParaId = (paragraph) => OPENING_PARA_ID.exec(paragraph)?.groups?.["id"];
var noteGaps = (note, ranges) => {
  const gaps = [];
  let cursor = 0;
  for (const range of ranges) {
    gaps.push(note.slice(cursor, range.start));
    cursor = range.end;
  }
  gaps.push(note.slice(cursor));
  return gaps;
};
var noteShapeChanged = (baseline, current) => {
  const baselineRanges = paragraphRanges(baseline.note, baseline.prefix);
  const currentRanges = paragraphRanges(current.note, current.prefix);
  if (baselineRanges.length !== currentRanges.length) {
    return true;
  }
  const currentGaps = noteGaps(current.note, currentRanges);
  if (noteGaps(baseline.note, baselineRanges).some((gap, index) => gap !== currentGaps[index])) {
    return true;
  }
  return baselineRanges.some((range, index) => {
    const baselineId = openingParaId(baseline.note.slice(range.start, range.end));
    const currentRange = currentRanges[index];
    return baselineId !== undefined && baselineId !== openingParaId(current.note.slice(currentRange.start, currentRange.end));
  });
};
var collectChangedNoteParaIds = (baselineXml, currentXml) => {
  const changed = new Set;
  const baselineIds = collectParaIds(baselineXml);
  const baselineOffsets = buildParagraphOffsetIndex(baselineXml);
  const currentOffsets = buildParagraphOffsetIndex(currentXml);
  for (const [id, count] of collectParaIds(currentXml)) {
    if (count !== 1 || baselineIds.get(id) !== 1) {
      continue;
    }
    const before = baselineOffsets.get(id);
    const after = currentOffsets.get(id);
    if (before && after && baselineXml.slice(before.start, before.end) !== currentXml.slice(after.start, after.end)) {
      changed.add(id);
    }
  }
  return changed;
};
function buildPatchedNotePartXml({
  originalXml,
  baselineXml,
  serializedXml,
  replacementXml,
  elementName,
  changedParaIds
}) {
  const currentElements = collectNoteElementSyntax(serializedXml, elementName);
  const baselineElements = collectNoteElementSyntax(baselineXml, elementName);
  const originalElements = collectNoteElementSyntax(originalXml, elementName);
  const replacementElements = collectNoteElementSyntax(replacementXml, elementName);
  const replacementRoot = spliceSourceRootOf(replacementXml, originalXml);
  const paragraphSplices = [];
  const noteSplices = [];
  const serializedParaIds = collectParaIds(serializedXml);
  const effectiveChangedParaIds = changedParaIds ?? collectChangedNoteParaIds(baselineXml, serializedXml);
  const unroutedChangedParaIds = new Set([...effectiveChangedParaIds].filter((paraId) => serializedParaIds.has(paraId)));
  const addedNotes = [];
  for (const [id, currentSyntaxEntries] of currentElements) {
    const originalSyntaxEntries = originalElements.get(id);
    const replacementSyntaxEntries = replacementElements.get(id);
    if (originalSyntaxEntries === undefined) {
      const replacementSyntax = currentSyntaxEntries.length === 1 && replacementSyntaxEntries?.length === 1 ? replacementSyntaxEntries[0] : undefined;
      const replacementNote = replacementSyntax ? extractNoteElement(replacementXml, replacementSyntax) : null;
      if (!replacementSyntax || !replacementNote) {
        return { type: "refused", reason: "unroutable-paragraph" };
      }
      for (const paraId of collectParaIds(replacementNote).keys()) {
        unroutedChangedParaIds.delete(paraId);
      }
      addedNotes.push({ note: replacementNote, syntax: replacementSyntax });
      continue;
    }
    if (currentSyntaxEntries.length !== 1 || !originalSyntaxEntries?.length || replacementSyntaxEntries?.length !== 1) {
      return { type: "refused", reason: "unroutable-paragraph" };
    }
    const currentSyntax = currentSyntaxEntries[0];
    const originalSyntax = originalSyntaxEntries.at(0);
    const replacementSyntax = replacementSyntaxEntries[0];
    if (!currentSyntax || !originalSyntax || !replacementSyntax) {
      return { type: "refused", reason: "unroutable-paragraph" };
    }
    const currentNote = extractNoteElement(serializedXml, currentSyntax);
    const originalOffsets = originalSyntax.offsets;
    const replacementNote = extractNoteElement(replacementXml, replacementSyntax);
    const originalNote = originalXml.slice(originalOffsets.start, originalOffsets.end);
    const currentParagraphs = paragraphRanges(currentNote, currentSyntax.elementPrefix);
    const originalParagraphs = paragraphRanges(originalNote, originalSyntax.elementPrefix);
    const replacementParagraphs = paragraphRanges(replacementNote, replacementSyntax.elementPrefix);
    const noteChangedParaIds = [...collectParaIds(currentNote).keys()].filter((paraId) => unroutedChangedParaIds.has(paraId));
    const baselineSyntaxEntries = baselineElements.get(id);
    const baselineSyntax = baselineSyntaxEntries?.length === 1 ? baselineSyntaxEntries[0] : undefined;
    const baselineNote = baselineSyntax ? extractNoteElement(baselineXml, baselineSyntax) : null;
    const reshaped = baselineSyntax !== undefined && baselineNote !== null && baselineNote !== currentNote && noteShapeChanged({ note: baselineNote, prefix: baselineSyntax.elementPrefix }, { note: currentNote, prefix: currentSyntax.elementPrefix });
    if (noteChangedParaIds.length === 0 && !reshaped) {
      continue;
    }
    const wholeNoteSplice = {
      start: originalOffsets.start,
      end: originalOffsets.end,
      newXml: rewriteWordprocessingPrefixes(replacementNote, {
        source: replacementSyntax,
        target: originalSyntax,
        sourceRoot: replacementRoot
      })
    };
    noteSplices.push(wholeNoteSplice);
    if (reshaped || currentParagraphs.length !== originalParagraphs.length || currentParagraphs.length !== replacementParagraphs.length) {
      for (const paraId of noteChangedParaIds) {
        unroutedChangedParaIds.delete(paraId);
      }
      paragraphSplices.push(wholeNoteSplice);
      continue;
    }
    for (let index = 0;index < currentParagraphs.length; index++) {
      const currentRange = currentParagraphs[index];
      const originalRange = originalParagraphs[index];
      const replacementRange = replacementParagraphs[index];
      if (!currentRange || !originalRange || !replacementRange) {
        return { type: "refused", reason: "unroutable-paragraph" };
      }
      const currentParagraph = currentNote.slice(currentRange.start, currentRange.end);
      const routedIds = [...collectParaIds(currentParagraph).keys()].filter((paraId) => unroutedChangedParaIds.has(paraId));
      if (routedIds.length === 0) {
        continue;
      }
      for (const paraId of routedIds) {
        unroutedChangedParaIds.delete(paraId);
      }
      paragraphSplices.push({
        start: originalOffsets.start + originalRange.start,
        end: originalOffsets.start + originalRange.end,
        newXml: rewriteWordprocessingPrefixes(replacementNote.slice(replacementRange.start, replacementRange.end), {
          source: replacementSyntax,
          target: originalSyntax,
          sourceRoot: replacementRoot
        })
      });
    }
  }
  for (const [id, baselineSyntaxEntries] of baselineElements) {
    if (currentElements.has(id) || baselineSyntaxEntries.length !== 1) {
      continue;
    }
    const originalSyntaxEntries = originalElements.get(id);
    if (!originalSyntaxEntries?.length) {
      return { type: "refused", reason: "unroutable-paragraph" };
    }
    for (const { offsets } of originalSyntaxEntries) {
      const removal = { ...offsets, newXml: "" };
      paragraphSplices.push(removal);
      noteSplices.push(removal);
    }
  }
  if (unroutedChangedParaIds.size > 0) {
    return { type: "refused", reason: "unroutable-paragraph" };
  }
  if (addedNotes.length > 0) {
    const appended = appendNotesSplice({
      originalElements,
      addedNotes,
      sourceRoot: replacementRoot
    });
    if (!appended) {
      return { type: "refused", reason: "unroutable-paragraph" };
    }
    paragraphSplices.push(appended);
    noteSplices.push(appended);
  }
  const patched = spliceXml(originalXml, paragraphSplices);
  if (patched !== null) {
    return { type: "patched", xml: patched };
  }
  const wholeNotes = spliceXml(originalXml, noteSplices);
  return wholeNotes === null ? { type: "refused", reason: "comment-range-balance" } : { type: "patched", xml: wholeNotes };
}
var appendNotesSplice = ({
  originalElements,
  addedNotes,
  sourceRoot
}) => {
  let last = null;
  for (const entries of originalElements.values()) {
    for (const syntax of entries) {
      const offsets = syntax.offsets;
      if (!last || offsets.end > last.end) {
        last = { end: offsets.end, syntax };
      }
    }
  }
  if (!last) {
    return null;
  }
  const target = last.syntax;
  return {
    start: last.end,
    end: last.end,
    newXml: addedNotes.map(({ note, syntax }) => rewriteWordprocessingPrefixes(note, {
      source: syntax,
      target,
      sourceRoot
    })).join("")
  };
};
function findFirstElement(xml, openLiteral, closeTag) {
  let pos = 0;
  while (pos < xml.length) {
    const idx = xml.indexOf(openLiteral, pos);
    if (idx === -1) {
      return null;
    }
    if (isXmlNameBoundary(xml[idx + openLiteral.length])) {
      return scanElementRange(xml, idx, openLiteral, closeTag);
    }
    pos = idx + 1;
  }
  return null;
}
function collectElementIds(xml, openLiteral, idAttr) {
  const ids = new Map;
  const pattern = new RegExp(`${escapeRegExp(openLiteral)}[\\s][^>]*?${escapeRegExp(idAttr)}="(?<id>[^"]+)"`, "gu");
  let match;
  while ((match = pattern.exec(xml)) !== null) {
    const id = match.groups["id"];
    ids.set(id, (ids.get(id) ?? 0) + 1);
  }
  return ids;
}
var NUMBERING_OPEN_LITERAL = {
  abstractNum: "<w:abstractNum",
  num: "<w:num"
};
var NUMBERING_CLOSE_TAG = {
  abstractNum: "</w:abstractNum>",
  num: "</w:num>"
};
var NUMBERING_ID_ATTR = {
  abstractNum: "w:abstractNumId",
  num: "w:numId"
};
var LEVEL_OPEN_LITERAL = "<w:lvl";
var LEVEL_CLOSE_TAG = "</w:lvl>";
var LEVEL_ID_ATTR = "w:ilvl";
function findNumberingElementOffsets(xml, kind, id) {
  return findElementByIdAttr(xml, NUMBERING_OPEN_LITERAL[kind], NUMBERING_CLOSE_TAG[kind], NUMBERING_ID_ATTR[kind], id);
}
function extractNumberingElementXml(xml, kind, id) {
  return extractElementByIdAttr(xml, NUMBERING_OPEN_LITERAL[kind], NUMBERING_CLOSE_TAG[kind], NUMBERING_ID_ATTR[kind], id);
}
function buildNumberingElementOffsetIndex(xml, kind) {
  const index = new Map;
  const openLiteral = NUMBERING_OPEN_LITERAL[kind];
  const pattern = new RegExp(`${escapeRegExp(openLiteral)}[\\s][^>]*?${escapeRegExp(NUMBERING_ID_ATTR[kind])}="(?<id>[^"]+)"`, "gu");
  let match;
  while ((match = pattern.exec(xml)) !== null) {
    const id = match.groups["id"];
    if (index.has(id)) {
      index.set(id, null);
      continue;
    }
    index.set(id, scanElementRange(xml, match.index, openLiteral, NUMBERING_CLOSE_TAG[kind]));
  }
  return index;
}
var CUSTOM_NUM_FMT_PATTERN = /<w:numFmt w:val="custom"(?: w:format="(?<format>[^"]*)")?\/>/u;
function collectChangedNumberingDefs(baselineXml, currentXml) {
  const changedForKind = (kind) => {
    const changed = new Set;
    const baselineIndex = buildNumberingElementOffsetIndex(baselineXml, kind);
    const currentIndex = buildNumberingElementOffsetIndex(currentXml, kind);
    for (const [id, afterRange] of currentIndex) {
      const beforeRange = baselineIndex.get(id);
      if (!beforeRange || !afterRange) {
        continue;
      }
      const before = baselineXml.slice(beforeRange.start, beforeRange.end);
      const after = currentXml.slice(afterRange.start, afterRange.end);
      if (before !== after) {
        changed.add(id);
      }
    }
    return changed;
  };
  return {
    abstractNums: changedForKind("abstractNum"),
    nums: changedForKind("num")
  };
}
function extractLevelNumFmtElement(levelXml) {
  const alt = findFirstElement(levelXml, "<mc:AlternateContent", "</mc:AlternateContent>");
  if (alt) {
    return levelXml.slice(alt.start, alt.end);
  }
  const match = /<w:numFmt\b[^>]*\/>/u.exec(levelXml);
  return match ? match[0] : null;
}
function originalCustomNumFmtFormat(numFmtElement) {
  for (const match of numFmtElement.matchAll(/<w:numFmt\b[^>]*\/>/gu)) {
    const tag = match[0];
    if (!/\bw:val="custom"/u.test(tag)) {
      continue;
    }
    return /\bw:format="(?<format>[^"]*)"/u.exec(tag)?.groups?.["format"] ?? null;
  }
  return null;
}
function openingTagOf(elementXml) {
  let tagStart = elementXml.indexOf("<");
  while (tagStart !== -1 && (elementXml.startsWith("<?", tagStart) || elementXml.startsWith("<!--", tagStart))) {
    const comment = elementXml.startsWith("<!--", tagStart);
    const endMarker = comment ? "-->" : "?>";
    const end = elementXml.indexOf(endMarker, tagStart);
    if (end === -1) {
      return null;
    }
    tagStart = elementXml.indexOf("<", end + endMarker.length);
  }
  if (tagStart === -1) {
    return null;
  }
  let tagEnd = tagStart + 1;
  let quote = null;
  while (tagEnd < elementXml.length) {
    const character = elementXml[tagEnd];
    if (character === quote) {
      quote = null;
    } else if (quote === null && (character === '"' || character === "'")) {
      quote = character;
    } else if (quote === null && character === ">") {
      break;
    }
    tagEnd += 1;
  }
  return elementXml.slice(tagStart, tagEnd);
}
function collectXmlnsFromOpeningTag(elementXml) {
  const out = {};
  const openTag = openingTagOf(elementXml);
  if (openTag === null) {
    return out;
  }
  const pattern = /\s(?<name>xmlns(?::[\w.-]+)?)="(?<uri>[^"]*)"/gu;
  let match;
  while ((match = pattern.exec(openTag)) !== null) {
    out[match.groups["name"]] = match.groups["uri"];
  }
  return out;
}
function withXmlnsDeclarations(fragmentXml, xmlnsDecls) {
  const own = collectXmlnsFromOpeningTag(fragmentXml);
  const additions = Object.entries(xmlnsDecls).filter(([name]) => !(name in own)).map(([name, uri]) => ` ${name}="${uri}"`);
  if (additions.length === 0) {
    return fragmentXml;
  }
  let nameEnd = 1;
  while (nameEnd < fragmentXml.length && !isXmlNameBoundary(fragmentXml[nameEnd])) {
    nameEnd += 1;
  }
  return fragmentXml.slice(0, nameEnd) + additions.join("") + fragmentXml.slice(nameEnd);
}
function withIgnorablePrefixes(fragmentXml, { ignorable, compatibilityPrefix }) {
  const openTag = openingTagOf(fragmentXml);
  if (openTag === null || compatibilityPrefix === undefined || collectXmlnsFromOpeningTag(fragmentXml)[`xmlns:${compatibilityPrefix}`] !== NAMESPACES.mc) {
    return fragmentXml;
  }
  const own = new RegExp(`\\s${escapeRegExp(compatibilityPrefix)}:Ignorable="(?<prefixes>[^"]*)"`, "u").exec(openTag);
  const listed = (own?.groups?.["prefixes"] ?? "").split(/\s+/u).filter(Boolean);
  const used = usedNamespacePrefixes(fragmentXml);
  const added = ignorable.filter((prefix) => used.has(prefix) && !listed.includes(prefix));
  if (added.length === 0) {
    return fragmentXml;
  }
  const tagEnd = openTag.endsWith("/") ? openTag.length - 1 : openTag.length;
  const start = own?.index ?? tagEnd;
  return spliceXml(fragmentXml, [
    {
      start,
      end: start + (own?.[0].length ?? 0),
      newXml: ` ${compatibilityPrefix}:Ignorable="${[...listed, ...added].join(" ")}"`
    }
  ]) ?? panic("An attribute splice broke a comment range.");
}
function restoreLevelNumFmts(originalDefXml, currentDefXml) {
  const replacements = [];
  for (const [ilvl, count] of collectElementIds(currentDefXml, LEVEL_OPEN_LITERAL, LEVEL_ID_ATTR)) {
    if (count !== 1) {
      continue;
    }
    const curOffsets = findElementByIdAttr(currentDefXml, LEVEL_OPEN_LITERAL, LEVEL_CLOSE_TAG, LEVEL_ID_ATTR, ilvl);
    if (!curOffsets) {
      continue;
    }
    const curLevel = currentDefXml.slice(curOffsets.start, curOffsets.end);
    const custom = CUSTOM_NUM_FMT_PATTERN.exec(curLevel);
    if (!custom) {
      continue;
    }
    const origLevel = extractElementByIdAttr(originalDefXml, LEVEL_OPEN_LITERAL, LEVEL_CLOSE_TAG, LEVEL_ID_ATTR, ilvl);
    const currentFormat = custom.groups?.["format"] ?? null;
    const original = origLevel ? extractLevelNumFmtElement(origLevel) : null;
    if (!original || !origLevel || originalCustomNumFmtFormat(original) !== currentFormat) {
      continue;
    }
    const ancestorXmlns = {
      ...collectXmlnsFromOpeningTag(originalDefXml),
      ...collectXmlnsFromOpeningTag(origLevel)
    };
    const restoredLevel = spliceXml(curLevel, [
      {
        start: custom.index,
        end: custom.index + custom[0].length,
        newXml: withXmlnsDeclarations(original, ancestorXmlns)
      }
    ]);
    if (restoredLevel === null) {
      continue;
    }
    replacements.push({
      start: curOffsets.start,
      end: curOffsets.end,
      newXml: restoredLevel
    });
  }
  return spliceXml(currentDefXml, replacements) ?? currentDefXml;
}
function buildPatchedNumberingXml(originalXml, currentXml, changed) {
  if (changed.abstractNums.size === 0 && changed.nums.size === 0) {
    return originalXml;
  }
  const replacements = [];
  const collect = (kind, ids) => {
    for (const id of ids) {
      const origOffsets = findNumberingElementOffsets(originalXml, kind, id);
      if (!origOffsets) {
        return false;
      }
      const reserialized = extractNumberingElementXml(currentXml, kind, id);
      if (reserialized === null) {
        return false;
      }
      const originalDefXml = originalXml.slice(origOffsets.start, origOffsets.end);
      const newXml = restoreLevelNumFmts(originalDefXml, reserialized);
      replacements.push({
        start: origOffsets.start,
        end: origOffsets.end,
        newXml
      });
    }
    return true;
  };
  if (!collect("abstractNum", changed.abstractNums) || !collect("num", changed.nums)) {
    return null;
  }
  return spliceXml(originalXml, replacements);
}
function collectAddedNumberingDefs(baselineXml, currentXml) {
  const addedForKind = (kind) => {
    const added = new Set;
    const baselineIndex = buildNumberingElementOffsetIndex(baselineXml, kind);
    const currentIndex = buildNumberingElementOffsetIndex(currentXml, kind);
    for (const [id, range] of currentIndex) {
      if (range && !baselineIndex.has(id)) {
        added.add(id);
      }
    }
    return added;
  };
  return {
    abstractNums: addedForKind("abstractNum"),
    nums: addedForKind("num")
  };
}
var NUMBERING_CLOSE_ROOT = "</w:numbering>";
var NUMBERING_CLEANUP_MARKER = "<w:numIdMacAtCleanup";
var numberingDefinitionIdentity = (element) => {
  if (!WORDPROCESSINGML_NAMESPACE_URIS.has(getNamespaceUri(element) ?? ""))
    return null;
  const kind = getLocalName(element.name);
  if (kind !== "abstractNum" && kind !== "num")
    return null;
  const id = getAttributeByNamespaceUri(element, WORDPROCESSINGML_NAMESPACE_URIS, kind === "num" ? "numId" : "abstractNumId");
  return id === null ? null : { kind, id };
};
var patchNumberingByNamespace = ({
  original,
  currentXml,
  changed,
  added
}) => {
  const current = parseXmlDocument(currentXml);
  if (!current)
    return null;
  const replacements = new Map;
  const namespaceDeclarations = Object.fromEntries(Object.entries(current.attributes ?? {}).filter(([name]) => name === "xmlns" || name.startsWith("xmlns:")));
  for (const child of getChildElements(current)) {
    const identity = numberingDefinitionIdentity(child);
    if (!identity)
      continue;
    const detached = parseXmlDocument(captureVerbatimXml(cloneElement(child, {
      attributes: { ...namespaceDeclarations, ...child.attributes }
    })));
    if (!detached)
      return null;
    replacements.set(`${identity.kind}:${identity.id}`, detached);
  }
  const elements = [];
  for (const child of original.elements ?? []) {
    const identity = numberingDefinitionIdentity(child);
    if (!identity || !changed[identity.kind === "num" ? "nums" : "abstractNums"].has(identity.id)) {
      elements.push(child);
      continue;
    }
    const replacement = replacements.get(`${identity.kind}:${identity.id}`);
    if (!replacement)
      return null;
    elements.push(replacement);
  }
  for (const [kind, ids] of [
    ["abstractNum", added.abstractNums],
    ["num", added.nums]
  ]) {
    for (const id of ids) {
      const replacement = replacements.get(`${kind}:${id}`);
      if (!replacement)
        return null;
      const firstNum = kind === "abstractNum" ? elements.findIndex((child) => numberingDefinitionIdentity(child)?.kind === "num") : -1;
      elements.splice(firstNum < 0 ? elements.length : firstNum, 0, replacement);
    }
  }
  return captureVerbatimXml(cloneElement(original, { elements }));
};
var patchNumberingDefinitions = ({
  originalXml,
  baselineXml,
  currentXml
}) => {
  const changed = collectChangedNumberingDefs(baselineXml, currentXml);
  const added = collectAddedNumberingDefs(baselineXml, currentXml);
  if (changed.abstractNums.size === 0 && changed.nums.size === 0 && added.abstractNums.size === 0 && added.nums.size === 0) {
    return originalXml;
  }
  const original = parseXmlDocument(originalXml);
  if (!original || getLocalName(original.name) !== "numbering" || !WORDPROCESSINGML_NAMESPACE_URIS.has(getNamespaceUri(original) ?? ""))
    return null;
  if (getNamespacePrefix(original.name ?? "") !== "w" || !hasCanonicalWordprocessingPrefixes(originalXml)) {
    return patchNumberingByNamespace({ original, currentXml, changed, added });
  }
  const spliced = buildPatchedNumberingXml(originalXml, currentXml, changed);
  return spliced === null ? null : appendNumberingDefs(spliced, currentXml, added);
};
function appendNumberingDefs(xml, currentXml, added) {
  if (added.abstractNums.size === 0 && added.nums.size === 0) {
    return xml;
  }
  const rootClose = xml.lastIndexOf(NUMBERING_CLOSE_ROOT);
  if (rootClose < 0) {
    return null;
  }
  const abstractXmls = [];
  for (const id of added.abstractNums) {
    const def = extractNumberingElementXml(currentXml, "abstractNum", id);
    if (def === null) {
      return null;
    }
    abstractXmls.push(restoreClonedLevelNumFmts(xml, currentXml, def, id));
  }
  const numXmls = [];
  for (const id of added.nums) {
    const def = extractNumberingElementXml(currentXml, "num", id);
    if (def === null) {
      return null;
    }
    numXmls.push(def);
  }
  const firstNum = findFirstElement(xml, NUMBERING_OPEN_LITERAL.num, NUMBERING_CLOSE_TAG.num);
  const cleanupMarker = xml.indexOf(NUMBERING_CLEANUP_MARKER);
  const instancesEnd = cleanupMarker < 0 ? rootClose : cleanupMarker;
  const abstractInsertAt = firstNum ? firstNum.start : instancesEnd;
  const head = xml.slice(0, abstractInsertAt);
  const middle = xml.slice(abstractInsertAt, instancesEnd);
  const tail = xml.slice(instancesEnd);
  return head + abstractXmls.join("") + middle + numXmls.join("") + tail;
}
function restoreClonedLevelNumFmts(originalXml, currentXml, addedDefXml, addedId) {
  if (!CUSTOM_NUM_FMT_PATTERN.test(addedDefXml)) {
    return addedDefXml;
  }
  const addedBody = stripAbstractNumId(addedDefXml, addedId);
  const originalIds = collectElementIds(originalXml, NUMBERING_OPEN_LITERAL.abstractNum, NUMBERING_ID_ATTR.abstractNum);
  for (const [id] of originalIds) {
    const candidate = extractNumberingElementXml(currentXml, "abstractNum", id);
    if (candidate === null || stripAbstractNumId(candidate, id) !== addedBody) {
      continue;
    }
    const originalDef = extractNumberingElementXml(originalXml, "abstractNum", id);
    if (originalDef !== null) {
      return restoreLevelNumFmts(originalDef, addedDefXml);
    }
  }
  return restoreLevelNumFmts("", addedDefXml);
}
var stripAbstractNumId = (defXml, id) => defXml.replace(`${NUMBERING_ID_ATTR.abstractNum}="${id}"`, "");
function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
}
export {
  appendNumberingDefs,
  buildParagraphOffsetIndex,
  buildPatchedDocumentXml,
  buildPatchedNotePartXml,
  buildPatchedNoteXml,
  buildPatchedNumberingXml,
  collectAddedNumberingDefs,
  collectChangedNoteParaIds,
  collectChangedNumberingDefs,
  collectParaIds,
  countParagraphElements,
  extractParagraphXml,
  findParagraphOffsets,
  isXmlNameBoundary,
  patchNumberingDefinitions,
  scanParagraphs,
  spliceSupportsRootNamespaces,
  spliceXml,
  validatePatchSafety
};
