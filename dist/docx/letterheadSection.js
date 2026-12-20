// src/docx/letterheadSection.ts
import { escapeXmlAttribute } from "@stll/docx-core";
import { DOCX_CONFORMANCE_CLASSES } from "@stll/docx-core/model";
import { SEQUENCE_CHILDREN } from "@stll/docx-core/schema";
import { getXmlSourceRange } from "@stll/docx-core/xml";
import { spliceXml } from "./selectiveXmlPatch.js";
import {
  materializeReplayFragment,
  replayDestinationOf
} from "./storyBlockReplay.js";
import { captureSourceProfileXml, captureVerbatimXml } from "./verbatimCapture.js";
import {
  cloneWithXmlnsDeclarations,
  findChildByNamespaceUri,
  getChildElements,
  getLocalName,
  getNamespaceUri,
  NAMESPACES,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
import { appendToXmlRoot } from "./xmlRootInsertion.js";
var STRICT_WORDPROCESSINGML_NS = "http://purl.oclc.org/ooxml/wordprocessingml/main";
var STRICT_RELATIONSHIPS_NS = "http://purl.oclc.org/ooxml/officeDocument/relationships";
var captureLetterheadFragment = (element, target) => {
  const fragment = cloneWithXmlnsDeclarations(element, {});
  return getNamespaceUri(target) === STRICT_WORDPROCESSINGML_NS ? captureSourceProfileXml(fragment, DOCX_CONFORMANCE_CLASSES.STRICT) : captureVerbatimXml(fragment);
};
var letterheadRelationshipNamespace = (target) => getNamespaceUri(target) === STRICT_WORDPROCESSINGML_NS ? STRICT_RELATIONSHIPS_NS : NAMESPACES.r;
var SECTION_CHILD_ORDINALS = new Map(SEQUENCE_CHILDREN["section-properties"].map((name, index) => [name, index]));
var prefixFor = (bindings, uri, fallback) => {
  for (const [prefix, bound] of bindings) {
    if (prefix && bound === uri)
      return { prefix, declaration: "" };
  }
  return {
    prefix: fallback,
    declaration: ` xmlns:${fallback}="${escapeXmlAttribute(uri)}"`
  };
};
var applyLetterheadSection = ({
  targetDocXml,
  targetBody,
  targetSectPr,
  lhDocXml,
  lhSectPr,
  refs
}) => {
  const container = targetSectPr ?? targetBody;
  const range = getXmlSourceRange(container);
  const namespace = getNamespaceUri(container);
  if (!range || !container.name || !namespace || !WORDPROCESSINGML_NAMESPACE_URIS.has(namespace))
    return;
  const destination = replayDestinationOf(container);
  const word = prefixFor(destination.bindings, namespace, "w");
  const rel = prefixFor(destination.bindings, letterheadRelationshipNamespace(container), word.prefix === "r" ? "rel" : "r");
  const pending = new Map;
  for (const family of ["header", "footer"]) {
    const name = `${family}Reference`;
    const markup = refs.filter((ref) => ref.family === family).map(({ type, rId }) => `<${word.prefix}:${name}${word.declaration}${rel.declaration} ${word.prefix}:type="${type}" ${rel.prefix}:id="${escapeXmlAttribute(rId)}"/>`).join("");
    pending.set(name, markup);
  }
  for (const name of ["pgSz", "pgMar", "titlePg"]) {
    const element = findChildByNamespaceUri(lhSectPr, WORDPROCESSINGML_NAMESPACE_URIS, name);
    if (!element) {
      if (name === "titlePg")
        pending.set(name, "");
      continue;
    }
    if (getNamespaceUri(element) !== namespace) {
      pending.set(name, captureLetterheadFragment(element, container));
      continue;
    }
    const bounds = getXmlSourceRange(element);
    if (!bounds)
      return;
    const xml = materializeReplayFragment({
      xml: lhDocXml.slice(bounds.start, bounds.end),
      element,
      sourceNamespace: namespace,
      destination
    });
    if (xml === null)
      return;
    pending.set(name, xml);
  }
  const source = targetDocXml.slice(range.start, range.end);
  const edits = [];
  const takeBefore = (limit) => {
    let markup = "";
    for (const [name, xml] of pending) {
      const ordinal = SECTION_CHILD_ORDINALS.get(name);
      if (ordinal !== undefined && ordinal < limit) {
        markup += xml;
        pending.delete(name);
      }
    }
    return markup;
  };
  if (targetSectPr) {
    const replaced = new Set(pending.keys());
    for (const child of getChildElements(targetSectPr)) {
      if (!WORDPROCESSINGML_NAMESPACE_URIS.has(getNamespaceUri(child) ?? ""))
        continue;
      const name = getLocalName(child.name);
      const bounds = getXmlSourceRange(child);
      if (!bounds)
        return;
      const start = bounds.start - range.start;
      if (replaced.has(name)) {
        edits.push({ start, end: bounds.end - range.start, newXml: "" });
        continue;
      }
      const ordinal = SECTION_CHILD_ORDINALS.get(name);
      if (ordinal === undefined)
        continue;
      const markup = takeBefore(ordinal);
      if (markup)
        edits.push({ start, end: start, newXml: markup });
    }
  }
  const patched = spliceXml(source, edits);
  if (patched === null)
    return;
  const tail = takeBefore(Infinity);
  if (pending.size > 0)
    return;
  const markup = targetSectPr ? tail : `<${word.prefix}:sectPr${word.declaration}>${tail}</${word.prefix}:sectPr>`;
  const newXml = markup ? appendToXmlRoot(patched, { rootName: container.name, markup }) : patched;
  return spliceXml(targetDocXml, [{ ...range, newXml }]) ?? undefined;
};
export {
  applyLetterheadSection,
  captureLetterheadFragment,
  letterheadRelationshipNamespace
};
