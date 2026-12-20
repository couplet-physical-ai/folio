// src/docx/importedIdCollisions.ts
import { panic } from "better-result";
import {
  IMPORTED_ID_COLLISION_KINDS,
  PARSE_WARNING_CODES
} from "@stll/docx-core/model";
import { resolveNamespaceUri } from "@stll/docx-core/xml/namespaces";
import { paraIdAttribute, textIdAttribute } from "./paraIdAttribute.js";
import { REVISION_ELEMENT_NAMES } from "./revisionIdNormalization.js";
import { scanSelectedStreamingXmlElements } from "./selectedXmlIdentityScan.js";
import { OOXML_NAMESPACES } from "./serializer/partNamespaces.js";
import { toTransitionalNamespaceUri } from "./transitionalSpelling.js";
import {
  getLocalName,
  getNamespaceUri,
  NAMESPACES
} from "./xmlParser.js";
var WORD_2010_NAMESPACE = "http://schemas.microsoft.com/office/word/2010/wordml";
var PACKAGE_RELATIONSHIP_NAMESPACE = "http://schemas.openxmlformats.org/package/2006/relationships";
var paragraphIdentityForKind = (kind, element) => {
  switch (kind) {
    case IMPORTED_ID_COLLISION_KINDS.paraId:
      return paraIdAttribute(element);
    case IMPORTED_ID_COLLISION_KINDS.textId:
      return textIdAttribute(element);
    default:
      return;
  }
};
var IMPORTED_ID_COLLISION_REGISTRY = {
  bookmark: {
    kind: IMPORTED_ID_COLLISION_KINDS.bookmark,
    scope: "part",
    sites: [{ namespace: NAMESPACES.w, elements: new Set(["bookmarkStart"]) }],
    attribute: "id",
    attributeNamespace: NAMESPACES.w,
    encoding: "decimal"
  },
  comment: {
    kind: IMPORTED_ID_COLLISION_KINDS.comment,
    scope: "part",
    sites: [{ namespace: NAMESPACES.w, elements: new Set(["comment"]) }],
    attribute: "id",
    attributeNamespace: NAMESPACES.w,
    encoding: "decimal"
  },
  footnote: {
    kind: IMPORTED_ID_COLLISION_KINDS.footnote,
    scope: "part",
    sites: [{ namespace: NAMESPACES.w, elements: new Set(["footnote"]) }],
    attribute: "id",
    attributeNamespace: NAMESPACES.w,
    encoding: "decimal"
  },
  endnote: {
    kind: IMPORTED_ID_COLLISION_KINDS.endnote,
    scope: "part",
    sites: [{ namespace: NAMESPACES.w, elements: new Set(["endnote"]) }],
    attribute: "id",
    attributeNamespace: NAMESPACES.w,
    encoding: "decimal"
  },
  revision: {
    kind: IMPORTED_ID_COLLISION_KINDS.revision,
    scope: "package",
    sites: [{ namespace: NAMESPACES.w, elements: REVISION_ELEMENT_NAMES }],
    attribute: "id",
    attributeNamespace: NAMESPACES.w,
    encoding: "decimal"
  },
  paraId: {
    kind: IMPORTED_ID_COLLISION_KINDS.paraId,
    scope: "part",
    sites: [
      { namespace: NAMESPACES.w, elements: new Set(["p"]) },
      { namespace: NAMESPACES.w15, elements: new Set(["commentEx"]) },
      {
        namespace: OOXML_NAMESPACES.w16cex.uri,
        elements: new Set(["comment"])
      }
    ],
    attribute: "paraId",
    attributeNamespace: WORD_2010_NAMESPACE,
    encoding: "hex"
  },
  textId: {
    kind: IMPORTED_ID_COLLISION_KINDS.textId,
    scope: "part",
    sites: [{ namespace: NAMESPACES.w, elements: new Set(["p"]) }],
    attribute: "textId",
    attributeNamespace: WORD_2010_NAMESPACE,
    encoding: "hex"
  },
  numId: {
    kind: IMPORTED_ID_COLLISION_KINDS.numId,
    scope: "part",
    sites: [{ namespace: NAMESPACES.w, elements: new Set(["num"]) }],
    attribute: "numId",
    attributeNamespace: NAMESPACES.w,
    encoding: "decimal"
  },
  abstractNumId: {
    kind: IMPORTED_ID_COLLISION_KINDS.abstractNumId,
    scope: "part",
    sites: [{ namespace: NAMESPACES.w, elements: new Set(["abstractNum"]) }],
    attribute: "abstractNumId",
    attributeNamespace: NAMESPACES.w,
    encoding: "decimal"
  },
  drawing: {
    kind: IMPORTED_ID_COLLISION_KINDS.drawing,
    scope: "package",
    sites: [{ namespace: NAMESPACES.wp, elements: new Set(["docPr"]) }],
    attribute: "id",
    attributeNamespace: null,
    encoding: "decimal"
  },
  relationship: {
    kind: IMPORTED_ID_COLLISION_KINDS.relationship,
    scope: "part",
    sites: [
      {
        namespace: PACKAGE_RELATIONSHIP_NAMESPACE,
        elements: new Set(["Relationship"])
      }
    ],
    attribute: "Id",
    attributeNamespace: null,
    encoding: "string"
  }
};
var COLLISION_RULES = Object.values(IMPORTED_ID_COLLISION_REGISTRY);
var IDENTITY_NAMES = new Set(COLLISION_RULES.map((rule) => rule.attribute));
var IDENTITY_ASSIGNMENT = new RegExp(`(?:${[...IDENTITY_NAMES].map((name) => name.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&")).join("|")})\\s*=`, "u");
var RULES_BY_LOCAL_NAME = (() => {
  const index = new Map;
  for (const rule of COLLISION_RULES) {
    for (const site of rule.sites) {
      for (const localName of site.elements) {
        let rules = index.get(localName);
        if (rules === undefined) {
          rules = [];
          index.set(localName, rules);
        }
        let entry = rules.find((candidate) => candidate.rule === rule);
        if (entry === undefined) {
          entry = { rule, namespaces: new Set };
          rules.push(entry);
        }
        entry.namespaces.add(site.namespace);
      }
    }
  }
  return index;
})();
var normalizedIdentity = (value, encoding) => {
  if (encoding === "string")
    return value;
  if (encoding === "hex")
    return /^[0-9a-f]{8}$/iu.test(value) ? value.toUpperCase() : undefined;
  const spelling = value.trim();
  if (!/^[+-]?\d+$/u.test(spelling))
    return;
  const digits = spelling.replace(/^[+-]?0*/u, "");
  return digits === "" ? "0" : `${spelling.startsWith("-") ? "-" : ""}${digits}`;
};
var diagnoseImportedIdCollisions = (parts, context) => {
  const packageSeen = new Map;
  for (const [part, xml] of parts) {
    if (!IDENTITY_ASSIGNMENT.test(xml))
      continue;
    const partSeen = new Map;
    const scoped = context.scoped({ part });
    scanSelectedStreamingXmlElements(xml, ({ element, attributeValueSpans }) => {
      if (element.name === undefined)
        return;
      const candidates = RULES_BY_LOCAL_NAME.get(getLocalName(element.name));
      if (candidates === undefined)
        return;
      const namespace = toTransitionalNamespaceUri(getNamespaceUri(element) ?? "");
      for (const { rule, namespaces } of candidates) {
        const kind = rule.kind;
        if (!namespaces.has(namespace))
          continue;
        const paragraphIdentity = paragraphIdentityForKind(kind, element);
        const seen = rule.scope === "package" ? packageSeen : partSeen;
        for (const [name, rawValue] of Object.entries(element.attributes ?? {})) {
          if (getLocalName(name) !== rule.attribute || rawValue === undefined)
            continue;
          const colon = name.indexOf(":");
          const attributeNamespace = colon < 0 ? null : toTransitionalNamespaceUri(resolveNamespaceUri(element.namespaceScope, name.slice(0, colon)) ?? "");
          if (rule.encoding === "hex") {
            if (String(rawValue) !== paragraphIdentity)
              continue;
          } else if (attributeNamespace !== rule.attributeNamespace)
            continue;
          const value = String(rawValue);
          const identity = normalizedIdentity(value, rule.encoding);
          if (identity === undefined)
            continue;
          const key = `${kind}:${identity}`;
          const span = attributeValueSpans.get(name);
          if (span === undefined)
            panic("Missing imported identity source span");
          const offset = span.start;
          const first = seen.get(key);
          if (first === undefined) {
            seen.set(key, { part, offset });
            break;
          }
          scoped.warn({
            code: PARSE_WARNING_CODES.duplicateImportedId,
            identityKind: kind,
            element: element.name,
            at: `offset ${offset}`,
            value,
            detail: `${kind} identity repeats the definition at offset ${first.offset} in ${first.part}.`
          });
          break;
        }
      }
    });
  }
};
export {
  IMPORTED_ID_COLLISION_REGISTRY,
  diagnoseImportedIdCollisions
};
