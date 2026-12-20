// src/docx/wordprocessingPrefixes.ts
import {
  getLocalName,
  getNamespacePrefix,
  getNamespaceUri,
  NAMESPACES,
  parseXmlDocument,
  resolveAttributeNamespaceUri,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
var XMLNS = "xmlns";
var isWhitespace = (character) => character === " " || character === "\t" || character === `
` || character === "\r";
var tagEnd = (xml, start) => {
  let quote = null;
  for (let index = start + 1;index < xml.length; index += 1) {
    const character = xml[index];
    if (quote !== null) {
      if (character === quote) {
        quote = null;
      }
      continue;
    }
    if (character === '"' || character === "'") {
      quote = character;
    } else if (character === ">") {
      return index + 1;
    }
  }
  return -1;
};
var declarationsIn = (tag) => {
  const declarations = [];
  const pattern = /\sxmlns(?::(?<prefix>[^\s=/>]+))?\s*=\s*(?<quote>["'])(?<uri>[\s\S]*?)\k<quote>/gu;
  for (const match of tag.matchAll(pattern)) {
    declarations.push({
      prefix: match.groups?.["prefix"] ?? "",
      uri: match.groups?.["uri"] ?? ""
    });
  }
  return declarations;
};
var OPAQUE_REGIONS = [
  { open: "<!--", close: "-->" },
  { open: "<![CDATA[", close: "]]>" },
  { open: "<?", close: "?>" }
];
var visitDeclaringStartTags = (xml, visit) => {
  let seenRoot = false;
  let pos = 0;
  scan:
    while (pos < xml.length) {
      const start = xml.indexOf("<", pos);
      if (start === -1) {
        break;
      }
      for (const { open, close } of OPAQUE_REGIONS) {
        if (xml.startsWith(open, start)) {
          const closeStart = xml.indexOf(close, start + open.length);
          if (closeStart === -1) {
            return false;
          }
          pos = closeStart + close.length;
          continue scan;
        }
      }
      const next = xml[start + 1];
      if (next === "!" || next === "/") {
        const end = xml.indexOf(">", start);
        if (end === -1) {
          return false;
        }
        pos = end + 1;
        continue;
      }
      const end = tagEnd(xml, start);
      if (end === -1) {
        return false;
      }
      const isRoot = !seenRoot;
      seenRoot = true;
      const tag = xml.slice(start, end);
      if (isRoot || tag.includes(XMLNS)) {
        visit(tag, isRoot);
      }
      pos = end;
    }
  return seenRoot;
};
var MAIN_URIS = WORDPROCESSINGML_NAMESPACE_URIS;
var W14_URI = NAMESPACES.w14;
var MC_URI = NAMESPACES.mc;
var NESTED_BINDINGS = { strict: "strict", scoped: "scoped" };
var slotOf = (uri) => {
  if (MAIN_URIS.has(uri))
    return "main";
  if (uri === W14_URI)
    return "w14";
  if (uri === MC_URI)
    return "mc";
  return null;
};
var CONVENTIONAL_PREFIX = {
  main: "w",
  w14: "w14",
  mc: "mc"
};
var resolvePrefixes = (xml, nestedBindings) => {
  const bound = { main: [], w14: [], mc: [] };
  const rootPrefixes = new Map;
  const nested = [];
  const complete = visitDeclaringStartTags(xml, (tag, isRoot) => {
    for (const declaration of declarationsIn(tag)) {
      if (!isRoot) {
        nested.push(declaration);
        continue;
      }
      rootPrefixes.set(declaration.prefix, declaration.uri);
      const slot = slotOf(declaration.uri);
      if (slot !== null) {
        bound[slot].push(declaration.prefix);
      }
    }
  });
  if (!complete) {
    return {
      type: "unsupported",
      reason: "no root element or unterminated markup"
    };
  }
  const declared = {
    main: bound.main.length > 0,
    w14: bound.w14.length > 0,
    mc: bound.mc.length > 0
  };
  for (const slot of ["main", "w14", "mc"]) {
    if (declared[slot]) {
      if (slot !== "main" && bound[slot].includes("")) {
        return {
          type: "unsupported",
          reason: `${slot} is bound only as the default namespace`
        };
      }
      continue;
    }
    const conventional = CONVENTIONAL_PREFIX[slot];
    if (rootPrefixes.has(conventional)) {
      if (slot === "main") {
        return {
          type: "unsupported",
          reason: `no WordprocessingML binding; ${conventional} is bound to another namespace`
        };
      }
      continue;
    }
    bound[slot].push(conventional);
  }
  const inUse = new Map;
  for (const slot of ["main", "w14", "mc"]) {
    for (const prefix of bound[slot]) {
      inUse.set(prefix, slot);
    }
  }
  for (const { prefix, uri } of nestedBindings === NESTED_BINDINGS.strict ? nested : []) {
    const slot = slotOf(uri);
    const spelling = prefix === "" ? "the default namespace" : `prefix ${prefix}`;
    if (slot !== null) {
      if (!bound[slot].includes(prefix)) {
        return {
          type: "unsupported",
          reason: `a nested element binds ${slot} under ${spelling}`
        };
      }
      continue;
    }
    if (inUse.has(prefix)) {
      return {
        type: "unsupported",
        reason: `a nested element rebinds ${spelling} to ${uri === "" ? "no namespace" : uri}`
      };
    }
  }
  const only = (prefixes, prefix) => prefixes.length === 1 && prefixes[0] === prefix;
  const canonical = only(bound.main, "w") && only(bound.w14, "w14") && only(bound.mc, "mc");
  return {
    type: "resolved",
    prefixes: {
      main: bound.main,
      w14: bound.w14,
      w14Declared: declared.w14,
      mc: bound.mc,
      mcDeclared: declared.mc,
      canonical
    }
  };
};
var resolveWordprocessingPrefixes = (xml) => resolvePrefixes(xml, NESTED_BINDINGS.strict);
var resolveSelectiveScanPrefixes = (xml) => resolvePrefixes(xml, NESTED_BINDINGS.scoped);
var escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
var splicesAsCanonical = (xml, localNames) => {
  const resolution = resolveWordprocessingPrefixes(xml);
  if (resolution.type === "resolved" && resolution.prefixes.canonical)
    return true;
  const relaxed = resolveSelectiveScanPrefixes(xml);
  if (relaxed.type !== "resolved")
    return false;
  const { prefixes } = relaxed;
  const only = (list, prefix) => list.length === 1 && list[0] === prefix;
  const aliases = prefixes.main.filter((prefix) => prefix !== "w");
  if (!prefixes.main.includes("w") || aliases.includes("") || !only(prefixes.w14, "w14") || prefixes.mc.length === 0) {
    return false;
  }
  const names = localNames.map(escapeRegExp).join("|");
  if (!aliases.every((alias) => !new RegExp(`[<\\s/]${escapeRegExp(alias)}:(?:${names})[\\s/>=]`, "u").test(xml))) {
    return false;
  }
  const root = parseXmlDocument(xml);
  if (!root)
    return false;
  const mainNames = new Set(localNames.filter((name) => name !== "paraId" && name !== "textId"));
  const idNames = new Set(["paraId", "textId"]);
  const mcNames = new Set(["Fallback", "AlternateContent"]);
  const visit = (element) => {
    if (element.type !== "element")
      return true;
    const name = element.name ?? "";
    const local = getLocalName(name);
    const prefix = getNamespacePrefix(name) ?? "";
    const uri = getNamespaceUri(element) ?? "";
    if (prefix === "mc" && uri !== MC_URI || mainNames.has(local) && WORDPROCESSINGML_NAMESPACE_URIS.has(uri) !== (prefix === "w") || mcNames.has(local) && uri === MC_URI !== prefixes.mc.includes(prefix)) {
      return false;
    }
    for (const attribute of Object.keys(element.attributes ?? {})) {
      const attributePrefix = getNamespacePrefix(attribute);
      if (attributePrefix === "mc" && resolveAttributeNamespaceUri(element, attribute) !== MC_URI) {
        return false;
      }
      if (!idNames.has(getLocalName(attribute)))
        continue;
      if (resolveAttributeNamespaceUri(element, attribute) === W14_URI !== (attributePrefix === "w14")) {
        return false;
      }
    }
    return (element.elements ?? []).every(visit);
  };
  return visit(root);
};
var PARAGRAPH_SCAN_NAMES = [
  "p",
  "tc",
  "txbxContent",
  "paraId",
  "textId"
];
var hasCanonicalWordprocessingPrefixes = (xml) => {
  const resolution = resolveWordprocessingPrefixes(xml);
  return resolution.type === "resolved" && resolution.prefixes.canonical;
};
var openTagLiteral = (prefix, localName) => prefix === "" ? `<${localName}` : `<${prefix}:${localName}`;
var closeTagLiteral = (prefix, localName) => prefix === "" ? `</${localName}>` : `</${prefix}:${localName}>`;
var matchOpenTag = (xml, start, prefixes, localName) => {
  for (const prefix of prefixes) {
    const literal = openTagLiteral(prefix, localName);
    if (!xml.startsWith(literal, start))
      continue;
    const after = xml[start + literal.length];
    if (after === ">" || after === "/" || isWhitespace(after)) {
      return literal.length;
    }
  }
  return -1;
};
var matchCloseTag = (xml, start, prefixes, localName) => {
  for (const prefix of prefixes) {
    const literal = closeTagLiteral(prefix, localName);
    if (xml.startsWith(literal, start)) {
      return literal.length;
    }
  }
  return -1;
};
export {
  PARAGRAPH_SCAN_NAMES,
  closeTagLiteral,
  hasCanonicalWordprocessingPrefixes,
  matchCloseTag,
  matchOpenTag,
  openTagLiteral,
  resolveSelectiveScanPrefixes,
  resolveWordprocessingPrefixes,
  splicesAsCanonical
};
