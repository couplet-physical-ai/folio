// src/docx/containerChildren.ts
import {
  preservedChildGap
} from "@stll/docx-core/model";
import {
  SEQUENCE_CHILDREN
} from "@stll/docx-core/schema";
import { OOXML_NS } from "@stll/docx-core/xml/namespaces";
import { TRANSITIONAL_NAMESPACE_BY_STRICT_URI } from "./strictValueEncodings.gen.js";
import { captureVerbatimXml } from "./verbatimCapture.js";
import {
  getLocalName,
  getNamespaceUri,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
var CAPTURE = "capture";
var keptUnless = (taken) => taken ? undefined : CAPTURE;
var OWNED_ELSEWHERE = "owned-elsewhere";
var CLAIMS = new Map;
var ownedElsewhereClaims = () => [
  ...CLAIMS.values()
];
var ownedElsewhere = (claim) => {
  CLAIMS.set(`${claim.container}/${claim.child}#${claim.reader}`, claim);
  return { disposition: OWNED_ELSEWHERE, ...claim };
};
var DROPPED_WITH_ITS_WRAPPER = "dropped-with-its-wrapper";
var transitionalNamespaceOf = (namespace) => TRANSITIONAL_NAMESPACE_BY_STRICT_URI.get(namespace) ?? namespace;
var ownDisposition = (table, key) => table !== undefined && Object.hasOwn(table, key) ? table[key] : undefined;
var dispatchChildren = (options) => dispatchChildrenWithContext({ ...options, context: undefined });
var dispatchChildrenWithContext = ({
  element,
  handlers,
  capturePosition,
  undeclared,
  undeclaredNamespaces,
  context
}) => {
  if (!element.elements)
    return;
  let children;
  const declared = handlers;
  for (const child of element.elements) {
    if (child.type !== "element")
      continue;
    const localName = getLocalName(child.name);
    const namespace = getNamespaceUri(child);
    const isDeclaredNamespace = namespace === undefined || WORDPROCESSINGML_NAMESPACE_URIS.has(namespace);
    const disposition = isDeclaredNamespace ? ownDisposition(declared, localName) ?? ownDisposition(undeclared, localName) : ownDisposition(undeclared, localName) ?? ownDisposition(undeclaredNamespaces, transitionalNamespaceOf(namespace));
    if (disposition === undefined || disposition === CAPTURE || typeof disposition === "function" && disposition(child, context) === CAPTURE) {
      children ??= [];
      children.push({
        index: capturePosition(child),
        xml: captureVerbatimXml(child)
      });
    }
  }
  return children === undefined ? undefined : { children };
};
var withPreservedChildren = (modelled, preserved, wrap) => {
  const captures = preserved?.children;
  if (captures === undefined || captures.length === 0) {
    return [...modelled];
  }
  const byIndex = new Map;
  for (const child of captures) {
    const { xml } = child;
    const slot = preservedChildGap(child, modelled.length);
    const bucket = byIndex.get(slot);
    if (bucket) {
      bucket.push(wrap(xml, child));
      continue;
    }
    byIndex.set(slot, [wrap(xml, child)]);
  }
  const items = [];
  for (const [index, item] of modelled.entries()) {
    items.push(...byIndex.get(index) ?? [], item);
  }
  items.push(...byIndex.get(modelled.length) ?? []);
  return items;
};
var serializeWithPreservedChildren = (modelled, preserved) => withPreservedChildren(modelled, preserved, (xml) => xml).join("");
var sequencePositions = (container, element) => {
  let positions;
  return (child) => {
    positions ??= computeSequencePositions(container, element);
    return positions.get(child) ?? -1;
  };
};
var SEQUENCE_ORDINALS = new Map;
var sequenceOrdinals = (container) => {
  const cached = SEQUENCE_ORDINALS.get(container);
  if (cached !== undefined) {
    return cached;
  }
  const ordinals = new Map;
  const declared = SEQUENCE_CHILDREN[container];
  for (const [at, name] of declared.entries()) {
    if (!ordinals.has(name)) {
      ordinals.set(name, at);
    }
  }
  SEQUENCE_ORDINALS.set(container, ordinals);
  return ordinals;
};
var EXTENSION_PLACEMENT = {
  "run-properties": { namespaces: new Set([OOXML_NS.w14]), after: "oMath" }
};
var computeSequencePositions = (container, element) => {
  const ordinals = sequenceOrdinals(container);
  const extension = EXTENSION_PLACEMENT[container];
  const extensionAt = extension === undefined ? -1 : ordinals.get(extension.after) ?? -1;
  const positions = new Map;
  if (!element.elements)
    return positions;
  let previous = -1;
  for (const child of element.elements) {
    if (child.type !== "element")
      continue;
    const namespace = getNamespaceUri(child);
    const isDeclaredNamespace = namespace === undefined || WORDPROCESSINGML_NAMESPACE_URIS.has(namespace);
    const isExtension = namespace !== undefined && extension?.namespaces.has(namespace) === true && extensionAt !== -1;
    let at = -1;
    if (isDeclaredNamespace) {
      at = ordinals.get(getLocalName(child.name)) ?? -1;
    } else if (isExtension) {
      at = extensionAt;
    }
    if (at !== -1) {
      previous = at;
    }
    positions.set(child, at === -1 ? previous : at);
  }
  return positions;
};
export {
  CAPTURE,
  DROPPED_WITH_ITS_WRAPPER,
  dispatchChildren,
  dispatchChildrenWithContext,
  keptUnless,
  ownedElsewhere,
  ownedElsewhereClaims,
  sequencePositions,
  serializeWithPreservedChildren,
  transitionalNamespaceOf,
  withPreservedChildren
};
