// src/docx/sdtPropertiesPatch.ts
import { escapeXmlAttribute } from "@stll/docx-core";
import {
  findChild,
  getAttribute,
  OOXML_NAMESPACE_SCOPE,
  parseXml
} from "./xmlParser.js";
function withoutAttr(attrs, localName) {
  const SUFFIX = `${localName}=`;
  let out = attrs;
  let searchFrom = 0;
  while (searchFrom < out.length) {
    const hitIdx = out.indexOf(SUFFIX, searchFrom);
    if (hitIdx === -1) {
      break;
    }
    let nameStart = hitIdx;
    while (nameStart > 0 && /[A-Za-z0-9_-]/u.test(out[nameStart - 1] ?? "")) {
      nameStart -= 1;
    }
    if (nameStart > 0 && out[nameStart - 1] === ":") {
      nameStart -= 1;
      while (nameStart > 0 && /[A-Za-z0-9_-]/u.test(out[nameStart - 1] ?? "")) {
        nameStart -= 1;
      }
    }
    if (nameStart === 0 || !/\s/u.test(out[nameStart - 1] ?? "")) {
      searchFrom = hitIdx + SUFFIX.length;
      continue;
    }
    const quoteIdx = hitIdx + SUFFIX.length;
    const quote = out[quoteIdx];
    if (quote !== '"' && quote !== "'") {
      searchFrom = hitIdx + SUFFIX.length;
      continue;
    }
    const closeIdx = out.indexOf(quote, quoteIdx + 1);
    if (closeIdx === -1) {
      break;
    }
    out = `${out.slice(0, nameStart - 1)}${out.slice(closeIdx + 1)}`;
    searchFrom = nameStart - 1;
  }
  return out;
}
var withCheckedState = (xml, checked) => {
  const val = checked ? "1" : "0";
  const opened = /<(?<prefix>\w+):checked\b[^>]*>[\s\S]*?<\/\w+:checked>/giu;
  if (/<\w+:checked\b[^>]*>[\s\S]*?<\/\w+:checked>/iu.test(xml)) {
    return xml.replaceAll(opened, (_match, prefix) => `<${prefix}:checked ${prefix}:val="${val}"/>`);
  }
  if (/<\w+:checked\b[^>]*\/>/iu.test(xml)) {
    return xml.replaceAll(/<(?<prefix>\w+):checked\b[^>]*\/>/giu, (_match, prefix) => `<${prefix}:checked ${prefix}:val="${val}"/>`);
  }
  return xml.replace(/<(?<prefix>\w+):checkbox\b[^>]*>/iu, (match, prefix) => `${match}<${prefix}:checked ${prefix}:val="${val}"/>`);
};
var withDateState = (xml, props) => {
  const fullDate = props.dateValueISO;
  const format = props.dateFormat;
  if (fullDate === undefined && format === undefined) {
    return xml;
  }
  const capturedDate = parseXml(xml, OOXML_NAMESPACE_SCOPE).elements?.at(0);
  if ((fullDate === undefined || getAttribute(capturedDate, "w", "fullDate") === fullDate) && (format === undefined || getAttribute(findChild(capturedDate, "w", "dateFormat"), "w", "val") === format)) {
    return xml;
  }
  const attributes = (prefix, matched) => fullDate === undefined ? matched : `${withoutAttr(matched, "fullDate")} ${prefix}:fullDate="${escapeXmlAttribute(fullDate)}"`;
  const formatChild = (prefix) => format === undefined ? "" : `<${prefix}:dateFormat ${prefix}:val="${escapeXmlAttribute(format)}"/>`;
  const opened = /<(?<prefix>\w+):date\b(?<attrs>[^>]*)>(?<inner>[\s\S]*?)<\/\w+:date>/iu;
  if (opened.test(xml)) {
    return xml.replace(opened, (_match, prefix, matchedAttrs, inner) => {
      const body = inner.replaceAll(/<\w+:dateFormat\b[^>]*(?:\/>|>[\s\S]*?<\/\w+:dateFormat>)/giu, "");
      return `<${prefix}:date${attributes(prefix, matchedAttrs)}>${formatChild(prefix)}${body}</${prefix}:date>`;
    });
  }
  return xml.replace(/<(?<prefix>\w+):date\b(?<attrs>[^/>]*)\/>/iu, (_match, prefix, matchedAttrs) => `<${prefix}:date${attributes(prefix, matchedAttrs)}>${formatChild(prefix)}</${prefix}:date>`);
};
var withLastValue = (xml, lastValue) => {
  const escaped = escapeXmlAttribute(lastValue);
  const opened = /<(?<prefix>\w+):(?<name>dropDownList|comboBox)\b(?<attrs>[^>]*)>(?<inner>[\s\S]*?)<\/\w+:(?:dropDownList|comboBox)>/iu;
  if (opened.test(xml)) {
    return xml.replace(opened, (_match, prefix, name, attrs, inner) => `<${prefix}:${name}${withoutAttr(attrs, "lastValue")} ${prefix}:lastValue="${escaped}">${inner}</${prefix}:${name}>`);
  }
  return xml.replace(/<(?<prefix>\w+):(?<name>dropDownList|comboBox)\b(?<attrs>[^/>]*)\/>/iu, (_match, prefix, name, attrs) => `<${prefix}:${name}${withoutAttr(attrs, "lastValue")} ${prefix}:lastValue="${escaped}"/>`);
};
var withModelledControlState = (xml, props) => {
  switch (props.sdtType) {
    case "checkbox":
      return typeof props.checked === "boolean" ? withCheckedState(xml, props.checked) : xml;
    case "date":
      return withDateState(xml, props);
    case "dropdown":
    case "comboBox":
      return props.dropdownLastValue === undefined ? xml : withLastValue(xml, props.dropdownLastValue);
    case "richText":
    case "plainText":
    case "picture":
    case "buildingBlockGallery":
    case "group":
    case "unknown":
      return xml;
    default: {
      const exhaustive = props.sdtType;
      return exhaustive;
    }
  }
};
export {
  withModelledControlState
};
