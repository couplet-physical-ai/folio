// src/docx/server/templatePlan/builders.ts
import { SETTINGS_CHILDREN } from "@stll/docx-core/schema";
import { sliceText } from "../../../utils/sliceText.js";
import { updateSettingsOnOffChild } from "../../settingsHeaderFooterUpdate.js";
import { sha256Hex } from "./package.js";
import {
  elementChildren,
  escapeXmlAttribute,
  escapeXmlText,
  innerRangeOf,
  isW,
  partPrefixes,
  rangeOf,
  readRawPart,
  spliceXml,
  walkElements,
  wAttr,
  wChild,
  wChildren,
  wName
} from "./xml.js";
var RELATIONSHIPS_NAMESPACE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
var REF_BOOKMARK_PREFIX = "_Ref";
var REF_BOOKMARK_DIGITS = 9;
var REF_BOOKMARK_SPACE = 10 ** REF_BOOKMARK_DIGITS;
var mintRefBookmarkName = (seed, taken) => {
  let value = Number.parseInt(sha256Hex(seed).slice(0, 12), 16) % REF_BOOKMARK_SPACE;
  for (;; ) {
    const name = `${REF_BOOKMARK_PREFIX}${String(value).padStart(REF_BOOKMARK_DIGITS, "0")}`;
    if (!taken.has(name)) {
      taken.add(name);
      return name;
    }
    value = (value + 1) % REF_BOOKMARK_SPACE;
  }
};
var bookmarkIdsOf = (root) => {
  const ids = [];
  walkElements(root, (element) => {
    if (!isW(element, "bookmarkStart") && !isW(element, "bookmarkEnd")) {
      return;
    }
    const id = Number.parseInt(wAttr(element, "id") ?? "", 10);
    if (Number.isInteger(id)) {
      ids.push(id);
    }
  });
  return ids;
};
var bookmarkStartXml = ({
  prefix,
  id,
  name
}) => `<${prefix}:bookmarkStart ${prefix}:id="${id}" ${prefix}:name="${escapeXmlAttribute(name)}"/>`;
var bookmarkEndXml = ({
  prefix,
  id
}) => `<${prefix}:bookmarkEnd ${prefix}:id="${id}"/>`;
var wrapParagraphContentInBookmark = ({
  paragraphXml,
  prefixes,
  id,
  name
}) => {
  const declared = `<wrap xmlns:${prefixes.w}="${prefixes.wUri}" xmlns:${prefixes.r}="${RELATIONSHIPS_NAMESPACE}">${paragraphXml}</wrap>`;
  const offset = declared.indexOf(">") + 1;
  const part = readRawPart("paragraph", declared);
  const paragraph = part === null ? undefined : elementChildren(part.root).at(0);
  if (part === null || paragraph === undefined || !isW(paragraph, "p") || elementChildren(part.root).length !== 1) {
    return null;
  }
  const start = bookmarkStartXml({ prefix: prefixes.w, id, name });
  const end = bookmarkEndXml({ prefix: prefixes.w, id });
  const inner = innerRangeOf(declared, paragraph);
  if (inner === null) {
    const name_ = paragraph.name ?? `${prefixes.w}:p`;
    return `${paragraphXml.slice(0, paragraphXml.lastIndexOf("/>"))}>${start}${end}</${name_}>`;
  }
  const properties = wChild(paragraph, "pPr");
  const propertiesEnd = properties === null ? null : rangeOf(properties)?.end ?? null;
  const startAt = (propertiesEnd ?? inner.start) - offset;
  const endAt = inner.end - offset;
  return spliceXml(paragraphXml, startAt === endAt ? [{ start: startAt, end: startAt, newXml: `${start}${end}` }] : [
    { start: startAt, end: startAt, newXml: start },
    { start: endAt, end: endAt, newXml: end }
  ]);
};
var complexFieldXml = ({
  prefix,
  instruction,
  resultRunsXml,
  runPropertiesXml
}) => {
  const char = (type) => `<${prefix}:r>${runPropertiesXml}<${prefix}:fldChar ${prefix}:fldCharType="${type}"/></${prefix}:r>`;
  return `${char("begin")}<${prefix}:r>${runPropertiesXml}<${prefix}:instrText xml:space="preserve">${escapeXmlText(instruction)}</${prefix}:instrText></${prefix}:r>${char("separate")}${resultRunsXml}${char("end")}`;
};
var REF_SWITCH = /^\\[fhnprtw]$/u;
var FORMAT_SWITCH = "\\*";
var CASE_FORMAT = /^(?:lower|upper|firstcap)$/iu;
var LOOK_FORMAT = /^(?:mergeformat|charformat)$/iu;
var refCaseFormat = (instruction) => {
  const name = /\\\*\s*(?<name>lower|upper|firstcap)\b/iu.exec(instruction)?.groups?.["name"]?.toLowerCase();
  return name === "lower" || name === "upper" || name === "firstcap" ? name : null;
};
var applyRefCaseFormat = (text, format) => {
  switch (format) {
    case "lower":
      return text.toLowerCase();
    case "upper":
      return text.toUpperCase();
    case "firstcap": {
      const initial = sliceText({ text, units: "graphemes", end: 1 });
      return initial.toUpperCase() + text.slice(initial.length);
    }
    case null:
      return text;
    default:
      return format;
  }
};
var refFieldInstruction = (bookmark, switches) => {
  const parts = switches.trim().split(/\s+/u).filter(Boolean);
  let cases = 0;
  let looks = 0;
  for (const [index, part] of parts.entries()) {
    const afterFormat = parts[index - 1] === FORMAT_SWITCH;
    if (part === FORMAT_SWITCH) {
      const format = parts[index + 1] ?? "";
      cases += CASE_FORMAT.test(format) ? 1 : 0;
      looks += LOOK_FORMAT.test(format) ? 1 : 0;
      if (cases > 1 || looks > 1 || !(CASE_FORMAT.test(format) || LOOK_FORMAT.test(format))) {
        return null;
      }
    } else if (!afterFormat && !REF_SWITCH.test(part)) {
      return null;
    }
  }
  return ` REF ${bookmark} ${parts.join(" ")}${parts.length === 0 ? "" : " "}`;
};
var PAGEREF_SWITCH = /\\[hp](?![A-Za-z])|\\#\s*(?:"[^"\\]*"|[^\s"\\]+)|\\\*\s*(?:mergeformat|charformat)\b/giu;
var pagerefFieldInstruction = (bookmark, switches) => {
  const rest = switches.replace(PAGEREF_SWITCH, "").trim();
  if (rest !== "") {
    return null;
  }
  const parts = switches.match(PAGEREF_SWITCH) ?? [];
  return ` PAGEREF ${bookmark} ${parts.join(" ")}${parts.length === 0 ? "" : " "}`;
};
var fieldBookmarkOf = (instruction) => /^\s*(?:REF|PAGEREF|NOTEREF)\s+"?(?<name>[^\s"\\]+)/iu.exec(instruction)?.groups?.["name"] ?? null;
var setUpdateFieldsOnOpen = (settingsXml, enabled) => updateSettingsOnOffChild(settingsXml, "updateFields", enabled ? true : undefined);
var setTrackingOff = (settingsXml) => updateSettingsOnOffChild(settingsXml, "trackRevisions", undefined);
var HYPHENATION_SETTINGS = ["autoHyphenation", "doNotHyphenateCaps"];
var onOffSetting = (root, name) => {
  const setting = wChild(root, name);
  return setting === null ? null : !SWITCHED_OFF.has(wAttr(setting, "val") ?? "1");
};
var paragraphsHyphenate = (stylesXml) => {
  const root = stylesXml === null ? null : readRawPart("word/styles.xml", stylesXml)?.root;
  if (root === null || root === undefined) {
    return true;
  }
  const defaults = wChild(wChild(wChild(root, "docDefaults"), "pPrDefault"), "pPr");
  const normal = wChildren(root, "style").find((style) => wAttr(style, "type") === "paragraph" && !SWITCHED_OFF.has(wAttr(style, "default") ?? "0"));
  const suppressed = onOffSetting(wChild(normal ?? null, "pPr"), "suppressAutoHyphens") ?? onOffSetting(defaults, "suppressAutoHyphens");
  return suppressed !== true;
};
var withSourceHyphenation = (settingsXml, sourceSettingsXml, sourceStylesXml) => {
  const template = settingsRoot(settingsXml);
  const source = settingsRoot(sourceSettingsXml);
  if (template === null || source === null) {
    return null;
  }
  const on = onOffSetting;
  if (on(source.root, "autoHyphenation") !== true || on(template.root, "autoHyphenation") !== null || !paragraphsHyphenate(sourceStylesXml)) {
    return settingsXml;
  }
  let xml = settingsXml;
  for (const name of HYPHENATION_SETTINGS) {
    if (xml !== null && on(source.root, name) === true && on(template.root, name) === null) {
      xml = updateSettingsOnOffChild(xml, name, true);
    }
  }
  return xml;
};
var SHIFT_RETURN = "doNotExpandShiftReturn";
var COMPAT_BEFORE_SHIFT_RETURN = new Set([
  "useSingleBorderforContiguousCells",
  "wpJustification",
  "noTabHangInd",
  "noLeading",
  "spaceForUL",
  "noColumnBalance",
  "balanceSingleByteDoubleByteWidth",
  "noExtraLineSpacing",
  "doNotLeaveBackslashAlone",
  "ulTrailSpace"
]);
var SWITCHED_OFF = new Set(["0", "false", "off"]);
var SETTINGS_CHILD_ORDINALS = new Map(SETTINGS_CHILDREN.map((name, index) => [name, index]));
var settingsRoot = (settingsXml) => {
  const part = readRawPart("word/settings.xml", settingsXml);
  return part !== null && isW(part.root, "settings") ? part : null;
};
var keepsShiftReturnSpacing = (settingsXml) => {
  const setting = wChild(wChild(settingsRoot(settingsXml)?.root, "compat"), SHIFT_RETURN);
  return setting !== null && !SWITCHED_OFF.has(wAttr(setting, "val") ?? "1");
};
var settingsElement = (root, localName, inner) => {
  const prefixes = partPrefixes(root);
  const name = prefixes === null ? `folioW:${localName}` : `${prefixes.w}:${localName}`;
  const binding = prefixes === null ? ` xmlns:folioW="${escapeXmlAttribute(root.namespaceUri ?? "")}"` : "";
  return inner === null ? `<${name}${binding}/>` : `<${name}${binding}>${inner}</${name}>`;
};
var setKeepShiftReturnSpacing = (settingsXml) => {
  const part = settingsRoot(settingsXml);
  if (part === null) {
    return null;
  }
  if (keepsShiftReturnSpacing(settingsXml)) {
    return settingsXml;
  }
  const { root } = part;
  const setting = settingsElement(root, SHIFT_RETURN, null);
  const compat = wChild(root, "compat");
  if (compat === null) {
    const compatOrder = SETTINGS_CHILD_ORDINALS.get("compat") ?? 0;
    const wrapper = settingsElement(root, "compat", setting);
    const inner = innerRangeOf(settingsXml, root);
    if (inner === null) {
      const range = rangeOf(root);
      return range === null || root.name === undefined ? null : spliceXml(settingsXml, [
        {
          start: range.end - 2,
          end: range.end,
          newXml: `>${wrapper}</${root.name}>`
        }
      ]);
    }
    const following = elementChildren(root).find((child) => {
      const name = wName(child);
      return name === null || (SETTINGS_CHILD_ORDINALS.get(name) ?? -1) > compatOrder;
    });
    const at = following === undefined ? inner.end : rangeOf(following)?.start;
    return at === undefined ? null : spliceXml(settingsXml, [{ start: at, end: at, newXml: wrapper }]);
  }
  const range = rangeOf(compat);
  const inner = innerRangeOf(settingsXml, compat);
  if (range === null) {
    return null;
  }
  if (inner === null) {
    return spliceXml(settingsXml, [
      {
        start: range.start,
        end: range.end,
        newXml: settingsElement(root, "compat", setting)
      }
    ]);
  }
  const stated = wChild(compat, SHIFT_RETURN);
  const statedRange = stated === null ? null : rangeOf(stated);
  if (statedRange !== null) {
    return spliceXml(settingsXml, [{ ...statedRange, newXml: setting }]);
  }
  const following = elementChildren(compat).find((child) => {
    const name = wName(child);
    return name === null || !COMPAT_BEFORE_SHIFT_RETURN.has(name);
  });
  const at = following === undefined ? inner.end : rangeOf(following)?.start;
  return at === undefined ? null : spliceXml(settingsXml, [{ start: at, end: at, newXml: setting }]);
};
var SECTION_BEFORE_TYPE = new Set([
  "headerReference",
  "footerReference",
  "footnotePr",
  "endnotePr"
]);
var PAGE_NUMBER_KEPT = ["fmt", "chapStyle", "chapSep"];
var MARGINS_KEPT = ["header", "footer", "gutter"];
var inheritedReferencesXml = (xml, body, last) => {
  const keyOf = (reference) => {
    const name = wName(reference);
    return name === "headerReference" || name === "footerReference" ? `${name}:${wAttr(reference, "type") ?? "default"}` : null;
  };
  const referencesOf = (sectPr) => elementChildren(sectPr).flatMap((child) => {
    const key = keyOf(child);
    return key === null ? [] : [[key, child]];
  });
  const inEffect = new Map;
  for (const block of elementChildren(body)) {
    const sectPr = wName(block) === "p" ? wChild(wChild(block, "pPr"), "sectPr") : null;
    if (sectPr !== null && sectPr === last) {
      break;
    }
    for (const [key, reference] of referencesOf(sectPr)) {
      inEffect.set(key, reference);
    }
  }
  const own = new Set(referencesOf(last).map(([key]) => key));
  return [...inEffect].flatMap(([key, reference]) => {
    const range = own.has(key) ? null : rangeOf(reference);
    return range === null ? [] : [xml.slice(range.start, range.end)];
  });
};
var sectionPropertiesXml = (xml, sectPr, w, { first, page, start, inherited = [], replaced }) => {
  const attributes = (element, names) => names.map((name) => [name, wAttr(element, name)]).filter(([, value]) => value !== null).map(([name, value]) => ` ${w}:${name}="${escapeXmlAttribute(value ?? "")}"`).join("");
  const type = start === null ? "" : `<${w}:type ${w}:val="${start}"/>`;
  const out = [...inherited];
  let typeWritten = type === "";
  for (const child of elementChildren(sectPr)) {
    const name = wName(child);
    if (!typeWritten && (name === null || !SECTION_BEFORE_TYPE.has(name))) {
      out.push(type);
      typeWritten = true;
    }
    if (name === "sectPrChange" || (name === "headerReference" || name === "footerReference") && replaced?.has(`${name}:${wAttr(child, "type") ?? "default"}`) === true || name === "type" && start !== null || name === "titlePg" && !first) {
      continue;
    }
    if (name === "pgSz" && page !== undefined) {
      out.push(`<${w}:pgSz ${w}:w="${page.width}" ${w}:h="${page.height}"${page.orientation === "landscape" ? ` ${w}:orient="landscape"` : ""}/>`);
      continue;
    }
    if (name === "pgMar" && page?.margins !== undefined) {
      const { top, right, bottom, left } = page.margins;
      out.push(`<${w}:pgMar ${w}:top="${top}" ${w}:right="${right}" ${w}:bottom="${bottom}" ${w}:left="${left}"${attributes(child, MARGINS_KEPT)}/>`);
      continue;
    }
    if (name === "pgNumType" && !first) {
      const kept = attributes(child, PAGE_NUMBER_KEPT);
      if (kept !== "") {
        out.push(`<${w}:pgNumType${kept}/>`);
      }
      continue;
    }
    const range = rangeOf(child);
    if (range === null) {
      return null;
    }
    out.push(xml.slice(range.start, range.end));
  }
  if (!typeWritten) {
    out.push(type);
  }
  return `<${w}:sectPr>${out.join("")}</${w}:sectPr>`;
};
var fieldKindOfInstruction = (instruction) => /^\s*\\?(?<name>[A-Za-z][A-Za-z0-9]*)/u.exec(instruction)?.groups?.["name"]?.toUpperCase() ?? "";
var textOf = (element) => (element.elements ?? []).map((child) => child.type === "text" ? String(child.text ?? "") : "").join("");
var withoutContained = (splices) => {
  const kept = [];
  let coveredUntil = -1;
  for (const splice of splices.toSorted((left, right) => left.start - right.start || right.end - left.end)) {
    if (splice.start < coveredUntil) {
      continue;
    }
    kept.push(splice);
    coveredUntil = Math.max(coveredUntil, splice.end);
  }
  return kept;
};
var freezeFields = (part, kinds) => {
  const splices = [];
  const counts = new Map;
  const count = (instruction) => {
    const kind = fieldKindOfInstruction(instruction);
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
  };
  const remove = (element) => {
    const range = rangeOf(element);
    if (range !== null) {
      splices.push({ ...range, newXml: "" });
    }
  };
  const open = [];
  const wanted = (instruction) => kinds.has(fieldKindOfInstruction(instruction));
  const codeOwner = (fields = open) => fields.find(({ phase }) => phase === "code");
  const freeze = (field, closing) => {
    field.frozen = true;
    count(field.instruction);
    for (const pending of field.pending) {
      remove(pending);
    }
    remove(closing);
  };
  const visitRunChild = (child) => {
    if (wName(child) !== "fldChar") {
      const top = open.at(-1);
      if (wName(child) === "instrText" && top?.phase === "code") {
        top.instruction += textOf(child);
      }
      const owner = codeOwner();
      if (owner === undefined) {
        visit(child);
      } else {
        owner.pending.push(child);
      }
      return;
    }
    const type = wAttr(child, "fldCharType");
    if (type === "begin") {
      const owner = codeOwner();
      const field = {
        pending: [],
        instruction: "",
        phase: "code",
        candidate: owner === undefined,
        frozen: false
      };
      (owner ?? field).pending.push(child);
      open.push(field);
      return;
    }
    const top = open.at(-1);
    if (top === undefined) {
      return;
    }
    if (type === "separate") {
      if (top.phase === "result") {
        return;
      }
      const owner = codeOwner(open.slice(0, -1));
      top.phase = "result";
      if (owner !== undefined) {
        owner.pending.push(child);
      } else if (top.candidate && wanted(top.instruction)) {
        freeze(top, child);
      }
      return;
    }
    if (type === "end") {
      open.pop();
      const owner = codeOwner();
      if (owner !== undefined) {
        owner.pending.push(child);
      } else if (top.frozen) {
        remove(child);
      } else if (top.candidate && top.phase === "code" && wanted(top.instruction)) {
        freeze(top, child);
      }
    }
  };
  const visit = (element) => {
    const name = wName(element);
    if (name === "r") {
      for (const child of elementChildren(element)) {
        if (wName(child) !== "rPr") {
          visitRunChild(child);
        }
      }
      return;
    }
    if (name === "fldSimple") {
      const owner = codeOwner();
      if (owner !== undefined) {
        owner.pending.push(element);
        return;
      }
      const instruction = wAttr(element, "instr") ?? "";
      const range = rangeOf(element);
      const declaresPrefix = Object.keys(element.attributes ?? {}).some((attribute) => attribute === "xmlns" || attribute.startsWith("xmlns:"));
      if (wanted(instruction) && range !== null && !declaresPrefix) {
        count(instruction);
        const inner = innerRangeOf(part.xml, element);
        if (inner === null) {
          splices.push({ ...range, newXml: "" });
          return;
        }
        splices.push({ start: range.start, end: inner.start, newXml: "" }, { start: inner.end, end: range.end, newXml: "" });
      }
    }
    for (const child of elementChildren(element)) {
      visit(child);
    }
  };
  visit(part.root);
  return {
    splices: withoutContained(splices),
    frozen: [...counts].map(([kind, total]) => ({ kind, count: total }))
  };
};
export {
  applyRefCaseFormat,
  bookmarkEndXml,
  bookmarkIdsOf,
  bookmarkStartXml,
  complexFieldXml,
  fieldBookmarkOf,
  freezeFields,
  inheritedReferencesXml,
  keepsShiftReturnSpacing,
  mintRefBookmarkName,
  pagerefFieldInstruction,
  paragraphsHyphenate,
  refCaseFormat,
  refFieldInstruction,
  sectionPropertiesXml,
  setKeepShiftReturnSpacing,
  setTrackingOff,
  setUpdateFieldsOnOpen,
  withSourceHyphenation,
  withoutContained,
  wrapParagraphContentInBookmark
};
