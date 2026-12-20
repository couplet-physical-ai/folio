// src/docx/serializer/partNamespaces.ts
import { TaggedError } from "better-result";
import {
  assertValidOoxmlNumericIds,
  escapeXmlAttribute
} from "@stll/docx-core";
import { OOXML_NS } from "@stll/docx-core/xml/namespaces";
import { FOLIO_REVIEW_HISTORY_NAMESPACE } from "../reviewHistoryNamespace.js";
import { toTransitionalNamespaceUri } from "../transitionalSpelling.js";
var UnboundNamespacePrefixErrorBase = TaggedError("UnboundNamespacePrefixError");
var OOXML_NAMESPACES = {
  wpc: { uri: OOXML_NS.wpc, ignorable: false },
  cx: {
    uri: "http://schemas.microsoft.com/office/drawing/2014/chartex",
    ignorable: false
  },
  cx1: {
    uri: "http://schemas.microsoft.com/office/drawing/2015/9/8/chartex",
    ignorable: false
  },
  cx2: {
    uri: "http://schemas.microsoft.com/office/drawing/2015/10/21/chartex",
    ignorable: false
  },
  cx3: {
    uri: "http://schemas.microsoft.com/office/drawing/2016/5/9/chartex",
    ignorable: false
  },
  cx4: {
    uri: "http://schemas.microsoft.com/office/drawing/2016/5/10/chartex",
    ignorable: false
  },
  cx5: {
    uri: "http://schemas.microsoft.com/office/drawing/2016/5/11/chartex",
    ignorable: false
  },
  cx6: {
    uri: "http://schemas.microsoft.com/office/drawing/2016/5/12/chartex",
    ignorable: false
  },
  cx7: {
    uri: "http://schemas.microsoft.com/office/drawing/2016/5/13/chartex",
    ignorable: false
  },
  cx8: {
    uri: "http://schemas.microsoft.com/office/drawing/2016/5/14/chartex",
    ignorable: false
  },
  mc: { uri: OOXML_NS.mc, ignorable: false },
  aink: {
    uri: "http://schemas.microsoft.com/office/drawing/2016/ink",
    ignorable: false
  },
  am3d: {
    uri: "http://schemas.microsoft.com/office/drawing/2017/model3d",
    ignorable: false
  },
  o: { uri: OOXML_NS.o, ignorable: false },
  oel: {
    uri: "http://schemas.microsoft.com/office/2019/extlst",
    ignorable: false
  },
  r: { uri: OOXML_NS.r, ignorable: false },
  m: { uri: OOXML_NS.m, ignorable: false },
  v: { uri: OOXML_NS.v, ignorable: false },
  wp14: { uri: OOXML_NS.wp14, ignorable: true },
  wp: { uri: OOXML_NS.wp, ignorable: false },
  w10: { uri: "urn:schemas-microsoft-com:office:word", ignorable: false },
  w: { uri: OOXML_NS.w, ignorable: false },
  w14: { uri: OOXML_NS.w14, ignorable: true },
  w15: { uri: OOXML_NS.w15, ignorable: true },
  w16cex: {
    uri: "http://schemas.microsoft.com/office/word/2018/wordml/cex",
    ignorable: true
  },
  w16cid: {
    uri: "http://schemas.microsoft.com/office/word/2016/wordml/cid",
    ignorable: true
  },
  w16: {
    uri: "http://schemas.microsoft.com/office/word/2018/wordml",
    ignorable: true
  },
  w16du: {
    uri: "http://schemas.microsoft.com/office/word/2023/wordml/word16du",
    ignorable: true
  },
  w16sdtdh: {
    uri: "http://schemas.microsoft.com/office/word/2020/wordml/sdtdatahash",
    ignorable: true
  },
  w16se: {
    uri: "http://schemas.microsoft.com/office/word/2015/wordml/symex",
    ignorable: true
  },
  folio: { uri: FOLIO_REVIEW_HISTORY_NAMESPACE, ignorable: true },
  wpg: { uri: OOXML_NS.wpg, ignorable: false },
  wpi: {
    uri: "http://schemas.microsoft.com/office/word/2010/wordprocessingInk",
    ignorable: false
  },
  wne: {
    uri: "http://schemas.microsoft.com/office/word/2006/wordml",
    ignorable: false
  },
  wps: { uri: OOXML_NS.wps, ignorable: false },
  a: { uri: OOXML_NS.a, ignorable: false },
  pic: { uri: OOXML_NS.pic, ignorable: false }
};
var NAMESPACE_TABLE = new Map(Object.entries(OOXML_NAMESPACES));

class UnboundNamespacePrefixError extends UnboundNamespacePrefixErrorBase {
}
var XMLNS_ATTRIBUTE_PREFIX = "xmlns:";
var RESERVED_PREFIX = "xml";
var isWhitespace = (character) => character === " " || character === "\t" || character === `
` || character === "\r";
var isNameBoundary = (character) => isWhitespace(character) || character === ">" || character === "/" || character === "=";
var namePrefix = (qualifiedName) => {
  const colon = qualifiedName.indexOf(":");
  if (colon <= 0) {
    return;
  }
  const prefix = qualifiedName.slice(0, colon);
  return prefix === RESERVED_PREFIX ? undefined : prefix;
};
var scanXmlNames = (xml, rootTagOnly) => {
  const used = new Set;
  const declared = new Map;
  const length = xml.length;
  let index = 0;
  while (index < length) {
    const tagStart = xml.indexOf("<", index);
    if (tagStart === -1) {
      break;
    }
    index = tagStart + 1;
    if (xml.startsWith("?", index)) {
      const end = xml.indexOf("?>", index);
      if (end === -1) {
        break;
      }
      index = end + 2;
      continue;
    }
    if (xml.startsWith("!--", index)) {
      const end = xml.indexOf("-->", index);
      if (end === -1) {
        break;
      }
      index = end + 3;
      continue;
    }
    if (xml.startsWith("![CDATA[", index)) {
      const end = xml.indexOf("]]>", index);
      if (end === -1) {
        break;
      }
      index = end + 3;
      continue;
    }
    if (xml.startsWith("!", index)) {
      const end = xml.indexOf(">", index);
      if (end === -1) {
        break;
      }
      index = end + 1;
      continue;
    }
    if (xml.startsWith("/", index)) {
      index += 1;
    }
    const nameStart = index;
    while (index < length && !isNameBoundary(xml[index] ?? ">")) {
      index += 1;
    }
    const elementPrefix = namePrefix(xml.slice(nameStart, index));
    if (elementPrefix) {
      used.add(elementPrefix);
    }
    while (index < length) {
      const character = xml[index] ?? ">";
      if (isWhitespace(character) || character === "/") {
        index += 1;
        continue;
      }
      if (character === ">") {
        index += 1;
        break;
      }
      const attributeStart = index;
      while (index < length && !isNameBoundary(xml[index] ?? ">")) {
        index += 1;
      }
      const attributeName = xml.slice(attributeStart, index);
      while (index < length && isWhitespace(xml[index] ?? ">")) {
        index += 1;
      }
      let value = "";
      if (xml[index] === "=") {
        index += 1;
        while (index < length && isWhitespace(xml[index] ?? ">")) {
          index += 1;
        }
        const quote = xml[index];
        if (quote === '"' || quote === "'") {
          const valueEnd = xml.indexOf(quote, index + 1);
          if (valueEnd === -1) {
            index = length;
            break;
          }
          value = xml.slice(index + 1, valueEnd);
          index = valueEnd + 1;
        }
      }
      if (attributeName.startsWith(XMLNS_ATTRIBUTE_PREFIX)) {
        declared.set(attributeName.slice(XMLNS_ATTRIBUTE_PREFIX.length), value);
        continue;
      }
      const attributePrefix = namePrefix(attributeName);
      if (attributePrefix) {
        used.add(attributePrefix);
      }
    }
    if (rootTagOnly) {
      break;
    }
  }
  return { used, declared };
};
var readRootNamespaceBindings = (partXml) => scanXmlNames(partXml, true).declared;
var usedNamespacePrefixes = (xml) => scanXmlNames(xml, false).used;
var serializePartElement = ({
  partPath,
  rootName,
  rootAttributes,
  baselinePrefixes,
  sourceBindings,
  body
}) => {
  const openingTag = `<${rootName}${rootAttributes ? ` ${rootAttributes}` : ""}`;
  const fromRoot = scanXmlNames(`${openingTag}/>`, true);
  const { used, declared } = scanXmlNames(body, false);
  const required = new Set([...fromRoot.used, ...used]);
  const bindings = new Map;
  for (const prefix of baselinePrefixes) {
    bindings.set(prefix, OOXML_NAMESPACES[prefix].uri);
  }
  const unbound = [];
  for (const prefix of required) {
    if (bindings.has(prefix)) {
      continue;
    }
    const sourceBinding = sourceBindings?.get(prefix);
    const uri = NAMESPACE_TABLE.get(prefix)?.uri ?? (sourceBinding === undefined ? undefined : toTransitionalNamespaceUri(sourceBinding));
    if (uri !== undefined) {
      bindings.set(prefix, uri);
      continue;
    }
    if (!declared.has(prefix)) {
      unbound.push(prefix);
    }
  }
  if (unbound.length > 0) {
    const prefixes = unbound.sort();
    throw new UnboundNamespacePrefixError({
      message: `${partPath} uses namespace prefixes bound to no URI: ${prefixes.join(", ")}`,
      partPath,
      prefixes
    });
  }
  const hasIgnorable = [...bindings.keys()].some((prefix) => NAMESPACE_TABLE.get(prefix)?.ignorable === true);
  if (hasIgnorable) {
    bindings.set("mc", OOXML_NAMESPACES.mc.uri);
  }
  const baseline = new Set(baselinePrefixes);
  const extra = new Set([...bindings.keys()].filter((prefix) => !baseline.has(prefix)));
  const orderedPrefixes = [
    ...baselinePrefixes,
    ...[...NAMESPACE_TABLE.keys()].filter((prefix) => extra.has(prefix)),
    ...[...extra].filter((prefix) => !NAMESPACE_TABLE.has(prefix)).sort()
  ];
  const attributes = orderedPrefixes.map((prefix) => `xmlns:${prefix}="${escapeXmlAttribute(bindings.get(prefix))}"`);
  const ignorable = orderedPrefixes.filter((prefix) => NAMESPACE_TABLE.get(prefix)?.ignorable === true);
  if (ignorable.length > 0) {
    attributes.push(`mc:Ignorable="${ignorable.join(" ")}"`);
  }
  const xml = `${openingTag} ${attributes.join(" ")}>${body}</${rootName}>`;
  assertValidOoxmlNumericIds(xml, partPath);
  return xml;
};
export {
  OOXML_NAMESPACES,
  UnboundNamespacePrefixError,
  readRootNamespaceBindings,
  serializePartElement,
  usedNamespacePrefixes
};
