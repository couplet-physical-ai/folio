// src/docx/server/templatePlan/apply.ts
import { Result } from "better-result";
import { readDocxZip } from "@stll/docx-core/zip";
import { registerContentTypeParts } from "../../contentTypeRegistry.js";
import { RELATIONSHIP_TYPES, resolveRelativePath } from "../../relsParser.js";
import { documentContentTypes } from "../../templateContentTypes.js";
import { getLocalName, NAMESPACES } from "../../xmlParser.js";
import { appendToXmlRoot } from "../../xmlRootInsertion.js";
import {
  analyzeDocument,
  analyzeSource,
  viewOf
} from "./blocks.js";
import {
  bookmarkIdsOf,
  freezeFields,
  inheritedReferencesXml,
  sectionPropertiesXml,
  setKeepShiftReturnSpacing,
  setTrackingOff,
  setUpdateFieldsOnOpen,
  withoutContained,
  withSourceHyphenation
} from "./builders.js";
import { outputDocumentProperties } from "./documentProperties.js";
import { removeInvisibleEffects } from "./effects.js";
import {
  embeddedContentType,
  extensionOf,
  isPicturePart
} from "./embeddedParts.js";
import {
  controlPropertiesXml,
  createRelationshipsEditor,
  noteXml,
  paragraphContentXml,
  paragraphXml,
  tableXml,
  templateCharacterStyles
} from "./emit.js";
import { readHeaderFooterParts } from "./inspect.js";
import { styleNumbering } from "./labels.js";
import { linkStyleFor } from "./linkStyle.js";
import { guarded, readPartText, relationshipsPathFor } from "./package.js";
import {
  fieldSeparatorRun,
  openFieldEndRun,
  resolvePlan,
  withPlanColors
} from "./plan.js";
import { readStoryResources } from "./resources.js";
import {
  COMMENT_PARTS,
  commentParagraphIds,
  commentPartPath,
  entriesMarkup,
  highestCommentId,
  keptExtensionEntries,
  placedCommentMarks,
  readCommentExtension,
  readSourceComments,
  withEntriesOnly
} from "./sourceComments.js";
import {
  baseSectionOf,
  copyPartContent,
  keptSectionEnds,
  outputSectionStarts,
  plannedHeaderWrites
} from "./sourceHeaders.js";
import { sourceTableStylesFor } from "./tableStyle.js";
import { TemplatePlanError } from "./types.js";
import { reportTemplatePlanOutput } from "./verify.js";
import {
  elementChildren,
  escapeXmlAttribute,
  innerRangeOf,
  integerOrNull,
  isW,
  maxOf,
  partPrefixes,
  rangeOf,
  readRawPart,
  sliceWithSplices,
  spliceXml,
  twipsOrNull,
  walkElements,
  wAttr,
  wChild,
  wChildren,
  wName
} from "./xml.js";
var CONTENT_TYPES_PATH = "[Content_Types].xml";
var referencedNoteIds = (documentXml, w, kind) => {
  const ids = new Set;
  const reference = new RegExp(`<${w}:${kind}Reference\\b[^>]*?\\b${w}:id="([^"]*)"`, "gu");
  for (const match of documentXml.matchAll(reference)) {
    ids.add(match[1] ?? "");
  }
  return ids;
};
var FAMILY_CONTENT_TYPES = {
  header: "application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml",
  footer: "application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"
};
var WORDPROCESSINGML_CONTENT_TYPE_PREFIX = "application/vnd.openxmlformats-officedocument.wordprocessingml.";
var RELATIONSHIPS_NAMESPACE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
var NOTE_PARTS = {
  footnote: {
    origin: "footnotes",
    fileName: "footnotes.xml",
    root: "footnotes",
    contentType: `${WORDPROCESSINGML_CONTENT_TYPE_PREFIX}footnotes+xml`,
    relationshipType: RELATIONSHIP_TYPES.footnotes
  },
  endnote: {
    origin: "endnotes",
    fileName: "endnotes.xml",
    root: "endnotes",
    contentType: `${WORDPROCESSINGML_CONTENT_TYPE_PREFIX}endnotes+xml`,
    relationshipType: RELATIONSHIP_TYPES.endnotes
  }
};
var unreadable = (part, message) => new TemplatePlanError({ code: "xml-unreadable", message, part });
var directoryOf = (path) => {
  const slash = path.lastIndexOf("/");
  return slash === -1 ? "" : path.slice(0, slash + 1);
};
var RANGE_MARKERS = [
  ["bookmarkStart", "bookmarkEnd"],
  ["commentRangeStart", "commentRangeEnd"]
];
var REVISION_ID_OFFSET = 1e5;
var orphanMarkerSplices = ({
  kept,
  replaced
}) => {
  const splices = [];
  for (const [startName, endName] of RANGE_MARKERS) {
    const starts = new Map;
    const ends = new Map;
    for (const block of kept) {
      walkElements(block, (element) => {
        let side = null;
        if (isW(element, startName)) {
          side = starts;
        } else if (isW(element, endName)) {
          side = ends;
        }
        const range = rangeOf(element);
        const id = wAttr(element, "id");
        if (side === null || range === null || id === null || replaced.some(({ start, end }) => range.start >= start && range.end <= end)) {
          return;
        }
        side.set(id, [...side.get(id) ?? [], element]);
      });
    }
    for (const [own, other] of [
      [starts, ends],
      [ends, starts]
    ]) {
      for (const [id, elements] of own) {
        if (other.has(id)) {
          continue;
        }
        for (const element of elements) {
          const range = rangeOf(element);
          if (range !== null) {
            splices.push({ ...range, newXml: "" });
          }
        }
      }
    }
  }
  return splices;
};
var LEVEL_CHILD_ORDER = [
  "start",
  "numFmt",
  "lvlRestart",
  "pStyle",
  "isLgl",
  "suff",
  "lvlText",
  "lvlPicBulletId",
  "legacy",
  "lvlJc",
  "pPr",
  "rPr"
];
var AFTER_INDENT = [
  "contextualSpacing",
  "mirrorIndents",
  "suppressOverlap",
  "jc",
  "textDirection",
  "textAlignment",
  "textboxTightWrap",
  "outlineLvl",
  "divId",
  "cnfStyle",
  "rPr",
  "sectPr",
  "pPrChange"
];
var levelPropertiesXml = ({
  part,
  level,
  w,
  indent
}) => {
  const properties = wChild(level, "pPr");
  const existing = wChild(properties, "ind");
  const stated = (name) => twipsOrNull(wAttr(existing, name));
  const hanging = indent.hanging ?? (indent.firstLine === undefined ? stated("hanging") : null);
  const firstLine = indent.firstLine ?? (indent.hanging === undefined ? stated("firstLine") : null);
  const values = [
    ["left", indent.left ?? stated("left") ?? stated("start")],
    ["right", wAttr(existing, "right") ?? wAttr(existing, "end")],
    ["hanging", hanging],
    ["firstLine", firstLine]
  ];
  const attributes = values.flatMap(([name, value]) => value === null ? [] : [` ${w}:${name}="${escapeXmlAttribute(String(value))}"`]).join("");
  const indentXml = `<${w}:ind${attributes}/>`;
  const range = properties === null ? null : rangeOf(properties);
  if (properties === null || range === null) {
    return `<${w}:pPr>${indentXml}</${w}:pPr>`;
  }
  const existingRange = existing === null ? null : rangeOf(existing);
  if (existingRange !== null) {
    return sliceWithSplices(part.xml, range, [
      { ...existingRange, newXml: indentXml }
    ]);
  }
  const inner = innerRangeOf(part.xml, properties);
  if (inner === null) {
    const name = properties.name ?? `${w}:pPr`;
    return `${part.xml.slice(range.start, range.end - 2).trimEnd()}>${indentXml}</${name}>`;
  }
  const later = AFTER_INDENT.map((name) => wChild(properties, name)).find((element) => element !== null);
  const laterRange = later === undefined || later === null ? null : rangeOf(later);
  const at = laterRange?.start ?? inner.end;
  return `${part.xml.slice(range.start, at)}${indentXml}${part.xml.slice(at, range.end)}`;
};
var levelRunPropertiesXml = ({
  part,
  level,
  w,
  font
}) => {
  const face = escapeXmlAttribute(font);
  const fontsXml = `<${w}:rFonts ${w}:ascii="${face}" ${w}:hAnsi="${face}" ${w}:eastAsia="${face}" ${w}:cs="${face}" ${w}:hint="default"/>`;
  const properties = wChild(level, "rPr");
  const range = properties === null ? null : rangeOf(properties);
  if (properties === null || range === null) {
    return `<${w}:rPr>${fontsXml}</${w}:rPr>`;
  }
  const existing = wChild(properties, "rFonts");
  const existingRange = existing === null ? null : rangeOf(existing);
  if (existingRange !== null) {
    return sliceWithSplices(part.xml, range, [
      { ...existingRange, newXml: fontsXml }
    ]);
  }
  const inner = innerRangeOf(part.xml, properties);
  if (inner === null) {
    const name = properties.name ?? `${w}:rPr`;
    return `${part.xml.slice(range.start, range.end - 2).trimEnd()}>${fontsXml}</${name}>`;
  }
  const style = wChild(properties, "rStyle");
  const styleRange = style === null ? null : rangeOf(style);
  const at = styleRange?.end ?? inner.start;
  return `${part.xml.slice(range.start, at)}${fontsXml}${part.xml.slice(at, range.end)}`;
};
var BUILT_IN_LISTS = new Set([
  "NUMBERDEFAULT",
  "OUTLINEDEFAULT",
  "LEGALDEFAULT"
]);
var namedListOf = (instruction) => {
  const match = /^\s*LISTNUM\s+(?:"([^"]+)"|([^\s"\\]+))/iu.exec(instruction);
  const name = match?.[1] ?? match?.[2] ?? null;
  return name === null || BUILT_IN_LISTS.has(name.toUpperCase()) ? null : name;
};
var namedListsOf = (resolved) => {
  const names = new Set;
  for (const paragraph of new Set(resolved.byBlockId.values())) {
    for (const { block } of paragraph.parts) {
      for (const atom of block.read?.atoms ?? []) {
        const name = atom.kind === "selfNumber" && atom.instruction !== undefined ? namedListOf(atom.instruction) : null;
        if (name !== null) {
          names.add(name);
        }
      }
    }
  }
  return names;
};
var PACKAGE_BOUND_LIST_CHILDREN = new Set([
  "nsid",
  "tmpl",
  "numStyleLink",
  "styleLink"
]);
var copiedListsOf = (source, template, names, firstNumId) => {
  const copied = { abstracts: [], nums: [] };
  const w = partPrefixes(template.root)?.w;
  if (names.size === 0 || w === undefined || partPrefixes(source.root)?.w !== w) {
    return copied;
  }
  const nameOf = (element) => wAttr(wChild(element, "name"), "val");
  const templateLists = wChildren(template.root, "abstractNum");
  const defined = new Set(templateLists.map(nameOf));
  let abstractNumId = maxOf(templateLists.map((element) => integerOrNull(wAttr(element, "abstractNumId")) ?? 0), 0) + 1;
  const foreign = new RegExp(`<\\/?(?!${w}:)[\\w.-]+:|\\s(?!${w}:)[\\w.-]+:[\\w.-]+=`, "u");
  for (const element of wChildren(source.root, "abstractNum")) {
    const name = nameOf(element);
    const inner = innerRangeOf(source.xml, element);
    if (name === null || !names.has(name) || defined.has(name) || inner === null) {
      continue;
    }
    const left = elementChildren(element).flatMap((child) => {
      const bound = PACKAGE_BOUND_LIST_CHILDREN.has(wName(child) ?? "") ? child : wChild(child, "pStyle");
      const range = bound === null ? null : rangeOf(bound);
      return range === null ? [] : [{ ...range, newXml: "" }];
    });
    const body = sliceWithSplices(source.xml, inner, left);
    if (body === null || foreign.test(body)) {
      continue;
    }
    const numId = firstNumId + copied.nums.length;
    copied.abstracts.push(`<${w}:abstractNum ${w}:abstractNumId="${abstractNumId}">${body}</${w}:abstractNum>`);
    copied.nums.push(`<${w}:num ${w}:numId="${numId}"><${w}:abstractNumId ${w}:val="${abstractNumId}"/></${w}:num>`);
    defined.add(name);
    abstractNumId += 1;
  }
  return copied;
};
var PACKAGE_BOUND_LEVEL_CHILDREN = new Set([
  "pStyle",
  "lvlPicBulletId"
]);
var carriedSourceListsOf = (source, template, lists, firstAbstractNumId) => {
  const carried = { abstracts: [], nums: [] };
  const w = partPrefixes(template.root)?.w;
  if (lists.length === 0) {
    return carried;
  }
  if (w === undefined) {
    return null;
  }
  const templateDeclarations = template.root.attributes ?? {};
  const declarations = Object.entries(source.root.attributes ?? {}).filter(([name, value]) => name.startsWith("xmlns:") && value !== undefined && templateDeclarations[name] !== value).map(([name, value]) => ` ${name}="${escapeXmlAttribute(String(value))}"`).join("");
  const abstracts = wChildren(source.root, "abstractNum");
  const abstractById = new Map(abstracts.map((element) => [
    integerOrNull(wAttr(element, "abstractNumId")),
    element
  ]));
  const definitionOf = (abstract) => {
    const link = wAttr(wChild(abstract, "numStyleLink"), "val");
    return (link === null ? undefined : abstracts.find((element) => element !== abstract && wAttr(wChild(element, "styleLink"), "val") === link)) ?? abstract;
  };
  const contentOf = (element) => {
    const inner = innerRangeOf(source.xml, element);
    if (inner === null) {
      return "";
    }
    const left = elementChildren(element).flatMap((child) => {
      const bound = PACKAGE_BOUND_LIST_CHILDREN.has(wName(child) ?? "") ? [child] : elementChildren(child).filter((grandchild) => PACKAGE_BOUND_LEVEL_CHILDREN.has(wName(grandchild) ?? ""));
      return bound.flatMap((node) => {
        const range = rangeOf(node);
        return range === null ? [] : [{ ...range, newXml: "" }];
      });
    });
    return sliceWithSplices(source.xml, inner, left);
  };
  const copiedIds = new Map;
  for (const { sourceNumId, numId } of lists) {
    const num = wChildren(source.root, "num").find((element) => integerOrNull(wAttr(element, "numId")) === sourceNumId);
    const abstract = abstractById.get(integerOrNull(wAttr(wChild(num, "abstractNumId"), "val")));
    if (num === undefined || abstract === undefined) {
      return null;
    }
    const definition = definitionOf(abstract);
    let abstractNumId = copiedIds.get(definition);
    if (abstractNumId === undefined) {
      const body = contentOf(definition);
      if (body === null) {
        return null;
      }
      abstractNumId = firstAbstractNumId + copiedIds.size;
      copiedIds.set(definition, abstractNumId);
      carried.abstracts.push(`<${w}:abstractNum ${w}:abstractNumId="${abstractNumId}"${declarations}>${body}</${w}:abstractNum>`);
    }
    const overrides = wChildren(num, "lvlOverride").map((override) => {
      const range = rangeOf(override);
      if (range === null) {
        return "";
      }
      const inner = innerRangeOf(source.xml, override);
      if (inner === null) {
        return source.xml.slice(range.start, range.end);
      }
      const content = contentOf(override);
      return content === null ? "" : source.xml.slice(range.start, inner.start) + content + source.xml.slice(inner.end, range.end);
    }).join("");
    carried.nums.push(`<${w}:num ${w}:numId="${numId}"${declarations}><${w}:abstractNumId ${w}:val="${abstractNumId}"/>${overrides}</${w}:num>`);
  }
  return carried;
};
var editNumbering = (part, { patches, mints, copied }) => {
  const prefixes = partPrefixes(part.root);
  if (prefixes === null) {
    return Result.err(unreadable(part.path, "The numbering part binds no WordprocessingML prefix."));
  }
  const { w } = prefixes;
  const splices = [];
  const insertions = new Map;
  const insert = (offset, xml) => {
    insertions.set(offset, [...insertions.get(offset) ?? [], xml]);
  };
  for (const patch of patches) {
    const abstract = wChildren(part.root, "abstractNum").find((element) => integerOrNull(wAttr(element, "abstractNumId")) === patch.abstractNumId);
    const level = wChildren(abstract, "lvl").find((element) => integerOrNull(wAttr(element, "ilvl")) === patch.ilvl);
    const levelRange = level === undefined ? null : rangeOf(level);
    if (level === undefined || levelRange === null) {
      return Result.err(new TemplatePlanError({
        code: "numbering-unknown",
        message: `The numbering part has no level ${patch.ilvl} in list definition ${patch.abstractNumId}.`
      }));
    }
    if (elementChildren(level).some((child) => wName(child) === null)) {
      return Result.err(new TemplatePlanError({
        code: "unsupported-content",
        message: `Level ${patch.ilvl} of list definition ${patch.abstractNumId} holds markup a patch cannot change.`
      }));
    }
    const valued = (name, value) => `<${w}:${name} ${w}:val="${escapeXmlAttribute(value)}"/>`;
    const properties = patch.indent === undefined ? undefined : levelPropertiesXml({ part, level, w, indent: patch.indent });
    const runProperties = patch.font === undefined ? undefined : levelRunPropertiesXml({ part, level, w, font: patch.font });
    if (properties === null || runProperties === null) {
      return Result.err(unreadable(part.path, "The numbering part could not be patched."));
    }
    const planned = {
      ...patch.start === undefined ? {} : { start: valued("start", String(patch.start)) },
      ...patch.numFmt === undefined ? {} : { numFmt: valued("numFmt", patch.numFmt) },
      ...patch.isLgl === undefined ? {} : {
        isLgl: patch.isLgl ? `<${w}:isLgl/>` : valued("isLgl", "0")
      },
      ...patch.suff === undefined ? {} : { suff: valued("suff", patch.suff) },
      ...patch.lvlText === undefined ? {} : { lvlText: valued("lvlText", patch.lvlText) },
      ...properties === undefined ? {} : { pPr: properties },
      ...runProperties === undefined ? {} : { rPr: runProperties }
    };
    const inner = innerRangeOf(part.xml, level);
    for (const [index, name] of LEVEL_CHILD_ORDER.entries()) {
      const xml = planned[name];
      if (xml === undefined) {
        continue;
      }
      const existing = wChild(level, name);
      const existingRange = existing === null ? null : rangeOf(existing);
      if (existingRange !== null) {
        splices.push({ ...existingRange, newXml: xml });
        continue;
      }
      if (inner === null) {
        insert(levelRange.end - 2, "");
        continue;
      }
      const later = LEVEL_CHILD_ORDER.slice(index + 1).map((following) => wChild(level, following)).find((element) => element !== null);
      const laterRange = later === undefined || later === null ? null : rangeOf(later);
      insert(laterRange?.start ?? inner.end, xml);
    }
    if (inner === null) {
      const children = LEVEL_CHILD_ORDER.flatMap((name) => {
        const xml = planned[name];
        return xml === undefined ? [] : [xml];
      }).join("");
      insertions.delete(levelRange.end - 2);
      splices.push({
        start: levelRange.end - 2,
        end: levelRange.end,
        newXml: `>${children}</${level.name ?? `${w}:lvl`}>`
      });
    }
  }
  if (copied.abstracts.length > 0) {
    const lastAbstract = wChildren(part.root, "abstractNum").at(-1);
    const firstNum = wChild(part.root, "num");
    const at = (lastAbstract === undefined ? null : rangeOf(lastAbstract)?.end) ?? (firstNum === null ? null : rangeOf(firstNum)?.start) ?? innerRangeOf(part.xml, part.root)?.end;
    if (at === undefined) {
      return Result.err(unreadable(part.path, "The numbering part has no place for a list."));
    }
    insert(at, copied.abstracts.join(""));
  }
  if (mints.length > 0 || copied.nums.length > 0) {
    const nums = wChildren(part.root, "num");
    const markup = mints.map(({ numId, baseNumId, abstractNumId, starts }) => {
      const base = nums.find((element) => integerOrNull(wAttr(element, "numId")) === baseNumId);
      const inherited = new Map;
      for (const override of wChildren(base, "lvlOverride")) {
        const level = integerOrNull(wAttr(override, "ilvl"));
        if (level !== null) {
          inherited.set(level, override);
        }
      }
      const raw = (element) => {
        const range = element === null || element === undefined ? null : rangeOf(element);
        return range === null ? "" : part.xml.slice(range.start, range.end);
      };
      const overrides = [
        ...new Set([...inherited.keys(), ...starts.keys()])
      ].toSorted((left, right) => left - right).map((level) => {
        const start = starts.get(level);
        const kept = inherited.get(level);
        if (start === undefined) {
          return raw(kept);
        }
        const startOverride = (prefix) => `<${prefix}:startOverride ${prefix}:val="${start}"/>`;
        const keptRange = kept === undefined ? null : rangeOf(kept);
        const keptInner = kept === undefined ? null : innerRangeOf(part.xml, kept);
        const keptPrefix = kept?.name?.includes(":") ? kept.name.slice(0, kept.name.indexOf(":")) : null;
        if (kept === undefined || keptRange === null || keptInner === null || keptPrefix === null) {
          return `<${w}:lvlOverride ${w}:ilvl="${level}">${startOverride(w)}</${w}:lvlOverride>`;
        }
        const replaced = wChild(kept, "startOverride");
        const replacedRange = replaced === null ? null : rangeOf(replaced);
        const rest = replacedRange === null ? part.xml.slice(keptInner.start, keptInner.end) : part.xml.slice(keptInner.start, replacedRange.start) + part.xml.slice(replacedRange.end, keptInner.end);
        return part.xml.slice(keptRange.start, keptInner.start) + startOverride(keptPrefix) + rest + part.xml.slice(keptInner.end, keptRange.end);
      }).join("");
      return `<${w}:num ${w}:numId="${numId}"><${w}:abstractNumId ${w}:val="${abstractNumId}"/>${overrides}</${w}:num>`;
    }).join("") + copied.nums.join("");
    const lastNum = nums.at(-1);
    const cleanup = wChild(part.root, "numIdMacAtCleanup");
    const inner = innerRangeOf(part.xml, part.root);
    const at = (lastNum === undefined ? null : rangeOf(lastNum)?.end) ?? (cleanup === null ? null : rangeOf(cleanup)?.start) ?? inner?.end;
    if (at === undefined) {
      return Result.err(unreadable(part.path, "The numbering part has no place for a new list."));
    }
    insert(at, markup);
  }
  for (const [offset, xmls] of insertions) {
    splices.push({ start: offset, end: offset, newXml: xmls.join("") });
  }
  const edited = spliceXml(part.xml, splices);
  return edited === null ? Result.err(unreadable(part.path, "The numbering part could not be patched.")) : Result.ok(edited);
};
var OUTLINE_SWITCH = /\\u(?![A-Za-z])/u;
var outlineSwitchSplices = (xml, element, separatorEnd) => {
  const pieces = [];
  walkElements(element, (child) => {
    const range = rangeOf(child);
    if (isW(child, "instrText") && range !== null && range.end <= separatorEnd) {
      pieces.push(child);
    }
  });
  const code = pieces.map((piece) => {
    const inner = innerRangeOf(xml, piece);
    return inner === null ? "" : xml.slice(inner.start, inner.end);
  }).join("");
  const last = pieces.at(-1);
  const inner = last === undefined ? null : innerRangeOf(xml, last);
  if (inner === null || OUTLINE_SWITCH.test(code)) {
    return [];
  }
  const ends = xml.slice(inner.start, inner.end).endsWith(" ");
  return [
    { start: inner.end, end: inner.end, newXml: ends ? "\\u " : " \\u " }
  ];
};
var blockControlsOf = (body) => {
  const out = [];
  const membersOf = (content) => {
    const members = [];
    for (const child of elementChildren(content)) {
      const name = wName(child);
      if (name === "p" || name === "tbl") {
        members.push(child);
      } else if (name === "sdt") {
        const inner = membersOf(wChild(child, "sdtContent"));
        const properties = wChild(child, "sdtPr");
        if (properties === null) {
          members.push(...inner);
        } else if (inner.length > 0) {
          out.push({ element: child, properties, members: inner });
          members.push(child);
        }
      }
    }
    return members;
  };
  membersOf(body);
  return out;
};
var wholeSourceOf = (item) => {
  if (item.kind === "table") {
    return item.block.element;
  }
  if (item.kind === "paragraph" && item.paragraph.parts.length === 1) {
    return item.paragraph.parts[0]?.block.element ?? null;
  }
  return null;
};
var wrapBlockControls = (body, sources, controls, w) => {
  for (const control of controls) {
    const at = sources.indexOf(control.members[0] ?? null);
    const count = control.members.length;
    const whole = at !== -1 && control.members.every((member, index) => sources[at + index] === member);
    if (!whole) {
      continue;
    }
    const inner = body.slice(at, at + count).join("");
    body.splice(at, count, `<${w}:sdt>${controlPropertiesXml(control.properties, w)}<${w}:sdtContent>${inner}</${w}:sdtContent></${w}:sdt>`);
    sources.splice(at, count, control.element);
  }
};
var writeOutput = async ({
  source,
  template,
  plan,
  resolved
}) => {
  const { pkg } = template;
  const documentPrefixes = partPrefixes(template.document.root);
  const bodyInner = innerRangeOf(template.document.xml, template.body);
  if (documentPrefixes === null || bodyInner === null) {
    return Result.err(unreadable(pkg.documentPath, "The template body cannot be rewritten."));
  }
  const documentDirectory = directoryOf(pkg.documentPath);
  const parts = new Map;
  const readTemplateText = async (path) => await readPartText(pkg, path);
  const sourceResources = await readStoryResources(source);
  if (Result.isError(sourceResources)) {
    return sourceResources;
  }
  const sourceMedia = new Map;
  for (const [path, bytes] of sourceResources.value.media) {
    sourceMedia.set(path, {
      bytes,
      extension: extensionOf(path),
      relationshipType: sourceResources.value.mediaTypes.get(path) ?? RELATIONSHIP_TYPES.image
    });
  }
  const documentRelationshipsXml = await readTemplateText(pkg.documentRelationshipsPath);
  if (Result.isError(documentRelationshipsXml)) {
    return documentRelationshipsXml;
  }
  const documentRelationships = createRelationshipsEditor(pkg.documentRelationshipsPath, documentRelationshipsXml.value);
  if (documentRelationships === null) {
    return Result.err(unreadable(pkg.documentRelationshipsPath, "The template's relationships part is not a relationships part."));
  }
  const takenPaths = new Set([...pkg.paths].map((path) => path.toLowerCase()));
  const notePartState = async (kind) => {
    const existing = kind === "footnote" ? template.footnotes : template.endnotes;
    const path = existing.path ?? `${documentDirectory}${NOTE_PARTS[kind].fileName}`;
    const prefixes = existing.part === null ? documentPrefixes : partPrefixes(existing.part.root);
    if (prefixes === null) {
      return Result.err(unreadable(path, "The notes part binds no WordprocessingML prefix."));
    }
    const relationshipsPath = relationshipsPathFor(path);
    const relationshipsXml = await readTemplateText(pkg.paths.has(relationshipsPath) ? relationshipsPath : null);
    if (Result.isError(relationshipsXml)) {
      return relationshipsXml;
    }
    const relationships = createRelationshipsEditor(relationshipsPath, relationshipsXml.value);
    if (relationships === null) {
      return Result.err(unreadable(relationshipsPath, "A notes relationships part is not a relationships part."));
    }
    return Result.ok({
      kind,
      path,
      existing,
      prefixes,
      relationships,
      nextId: maxOf(existing.usedIds, 0) + 1,
      pathTaken: existing.path === null && takenPaths.has(path.toLowerCase()),
      allocated: new Map
    });
  };
  const footnoteState = await notePartState("footnote");
  if (Result.isError(footnoteState)) {
    return footnoteState;
  }
  const endnoteState = await notePartState("endnote");
  if (Result.isError(endnoteState)) {
    return endnoteState;
  }
  const noteParts = {
    footnote: footnoteState.value,
    endnote: endnoteState.value
  };
  const media = new Map;
  const mediaPaths = new Set;
  let unsupportedMedia = null;
  let revisionId = maxOf(bookmarkIdsOf(template.document.root), 0) + REVISION_ID_OFFSET;
  let drawingId = 0;
  const noteDrawingIds = (root) => {
    walkElements(root, (element) => {
      if (getLocalName(element.name) !== "docPr") {
        return;
      }
      const id = integerOrNull(String(element.attributes?.["id"] ?? ""));
      if (id !== null && id > drawingId) {
        drawingId = id;
      }
    });
  };
  noteDrawingIds(template.document.root);
  for (const notes of [template.footnotes, template.endnotes]) {
    if (notes.part !== null) {
      noteDrawingIds(notes.part.root);
    }
  }
  const headersAndFooters = await readHeaderFooterParts(template);
  if (Result.isError(headersAndFooters)) {
    return headersAndFooters;
  }
  const headerFooterParts = headersAndFooters.value;
  for (const part of headerFooterParts) {
    noteDrawingIds(part.root);
  }
  let commentIdOf;
  const linkStyle = linkStyleFor(template, source);
  const sourceTableStyles = sourceTableStylesFor(template, source);
  const shared = {
    commentId: (mark) => commentIdOf?.(mark) ?? null,
    sourceFields: source.story.state.fields,
    linkAnchor: (name) => resolved.linkAnchors.get(name) ?? null,
    styles: {
      ...templateCharacterStyles(template),
      hyperlink: linkStyle.styleId
    },
    hasStyle: (styleId) => template.styles.has(styleId),
    sourceTableStyle: sourceTableStyles.styleFor,
    sourceRelationships: sourceResources.value.relationships,
    sourceMedia,
    resolveSourceTarget: sourceResources.value.resolveTarget,
    noteId: (kind, sourceId) => {
      const state = noteParts[kind];
      const known = state.allocated.get(sourceId);
      if (known !== undefined) {
        return known;
      }
      const id = state.nextId;
      state.nextId += 1;
      state.allocated.set(sourceId, id);
      return id;
    },
    addMedia: (sourcePath, sourceItem) => {
      let entry = media.get(sourcePath);
      if (entry === undefined) {
        if (embeddedContentType(sourceItem.relationshipType, sourceItem.extension) === undefined) {
          unsupportedMedia ??= sourcePath;
        }
        const folder = isPicturePart(sourceItem.relationshipType) ? "media" : "embeddings";
        let index = media.size + 1;
        let path = `${documentDirectory}${folder}/placed${index}.${sourceItem.extension}`;
        while (pkg.paths.has(path) || mediaPaths.has(path)) {
          index += 1;
          path = `${documentDirectory}${folder}/placed${index}.${sourceItem.extension}`;
        }
        mediaPaths.add(path);
        entry = { path, media: sourceItem };
        media.set(sourcePath, entry);
      }
      return `/${entry.path}`;
    },
    nextDrawingId: () => {
      drawingId += 1;
      return drawingId;
    },
    nextRevisionId: () => {
      revisionId += 1;
      return revisionId;
    }
  };
  const documentContext = {
    ...shared,
    prefixes: documentPrefixes,
    relationships: documentRelationships
  };
  let carriedComments = null;
  if (plan.comments === "keep") {
    const sourceComments = await readSourceComments(source);
    if (Result.isError(sourceComments)) {
      return sourceComments;
    }
    if (sourceComments.value !== null) {
      const placed = placedCommentMarks([...new Set(resolved.byBlockId.values())].map(({ segments }) => segments));
      const templatePath = commentPartPath(template, COMMENT_PARTS.comments.type);
      const templateXml = await readTemplateText(templatePath);
      if (Result.isError(templateXml)) {
        return templateXml;
      }
      const templatePart = templatePath === null || templateXml.value === null ? null : readRawPart(templatePath, templateXml.value);
      let path = templatePart?.path ?? null;
      if (path === null) {
        let index = 1;
        path = `${documentDirectory}${COMMENT_PARTS.comments.fileName}`;
        while (takenPaths.has(path.toLowerCase())) {
          index += 1;
          path = `${documentDirectory}comments${index}.xml`;
        }
      }
      const relationshipsPath = relationshipsPathFor(path);
      const existing = templatePart === null || !pkg.paths.has(relationshipsPath) ? Result.ok(null) : await readTemplateText(relationshipsPath);
      if (Result.isError(existing)) {
        return existing;
      }
      const relationships = createRelationshipsEditor(relationshipsPath, existing.value);
      if (relationships === null) {
        return Result.err(unreadable(relationshipsPath, "A relationships part is not one."));
      }
      const offset = highestCommentId(templatePart?.root ?? null) + 1;
      const outputId = (id) => {
        const number = integerOrNull(id);
        return number === null ? id : String(number + offset);
      };
      const target = {
        relationships,
        addMedia: shared.addMedia,
        nextDrawingId: shared.nextDrawingId,
        readSourceBytes: async (at) => await source.pkg.readBytes(at),
        resolveSourceTarget: (fromPart, at) => resolveRelativePath(relationshipsPathFor(fromPart), at),
        hasStyle: (styleId) => template.styles.has(styleId)
      };
      const carried = [];
      const carriedIds = new Set;
      const markup = [];
      for (const [id, comment] of sourceComments.value.byId) {
        if (!placed.reference.has(id)) {
          continue;
        }
        const copy = await copyPartContent(sourceComments.value.part, target, { keepParagraphIds: true, blockId: outputId }, [comment]);
        if (copy.unsupported > 0) {
          continue;
        }
        carried.push(comment);
        carriedIds.add(id);
        markup.push(copy.markup);
      }
      commentIdOf = ({ kind, id }) => carriedIds.has(id) && (kind === "reference" || placed.start.has(id) && placed.end.has(id)) ? outputId(id) : null;
      carriedComments = {
        source: sourceComments.value,
        carried,
        templatePart,
        path,
        markup: markup.join(""),
        relationships
      };
    }
  }
  const instructions = new Map(resolved.references.map(({ reference, instruction }) => [
    reference,
    instruction
  ]));
  const instructionOf = (segment) => segment.kind === "reference" ? instructions.get(segment.reference) ?? null : null;
  const bodySection = baseSectionOf(template.body, plan.bodySection);
  const otherBase = bodySection !== wChild(template.body, "sectPr");
  const inherited = bodySection === null ? [] : inheritedReferencesXml(template.document.xml, template.body, bodySection);
  const carriedParts = [];
  const sectionReferences = [...inherited];
  const sectionOverrides = new Map;
  const laterSectionPart = async (write) => {
    const { w, wUri, r } = documentPrefixes;
    let index = 1;
    const free = (candidate) => !pkg.paths.has(candidate) && carriedParts.every((carried) => carried.path !== candidate);
    while (!free(`${documentDirectory}${write.family}${index}.xml`)) {
      index += 1;
    }
    const path = `${documentDirectory}${write.family}${index}.xml`;
    const id = documentRelationships.add({
      type: RELATIONSHIP_TYPES[write.family],
      target: `${write.family}${index}.xml`,
      external: false
    });
    const overrides = sectionOverrides.get(write.section) ?? new Map;
    overrides.set(`${write.family}Reference:${write.kind}`, `<${w}:${write.family}Reference ${w}:type="${write.kind}" ${r}:id="${escapeXmlAttribute(id)}"/>`);
    sectionOverrides.set(write.section, overrides);
    const templatePart = write.templatePath === null ? undefined : headerFooterParts.find(({ path: at }) => at === write.templatePath);
    const seedPath = templatePart === undefined ? null : relationshipsPathFor(templatePart.path);
    const seed = seedPath === null || !pkg.paths.has(seedPath) ? Result.ok(null) : await readTemplateText(seedPath);
    if (Result.isError(seed)) {
      return seed;
    }
    const relationshipsPath = relationshipsPathFor(path);
    const relationships = createRelationshipsEditor(relationshipsPath, seed.value);
    if (relationships === null) {
      return Result.err(unreadable(relationshipsPath, "A relationships part is not one."));
    }
    const copy = await copyPartContent(write.source, {
      relationships,
      addMedia: shared.addMedia,
      nextDrawingId: shared.nextDrawingId,
      readSourceBytes: async (target) => await source.pkg.readBytes(target),
      resolveSourceTarget: (fromPart, target) => resolveRelativePath(relationshipsPathFor(fromPart), target),
      hasStyle: (styleId) => template.styles.has(styleId)
    });
    const root = write.family === "header" ? "hdr" : "ftr";
    carriedParts.push({
      family: write.family,
      path,
      createdXml: templatePart === undefined ? `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><${w}:${root} xmlns:${w}="${wUri}" xmlns:${r}="${NAMESPACES.r}">${copy.markup}</${w}:${root}>` : appendToXmlRoot(templatePart.xml, {
        rootName: templatePart.root.name ?? "",
        markup: copy.markup
      }),
      markup: copy.markup,
      relationships,
      seededRelationships: seed.value
    });
    return Result.ok(undefined);
  };
  if (plan.sourceHeaders === "keep") {
    const planned = await plannedHeaderWrites(source, template, outputSectionStarts(source, keptSectionEnds(resolved)), bodySection);
    if (Result.isError(planned)) {
      return planned;
    }
    const { w, wUri, r } = documentPrefixes;
    for (const write of planned.value.writes) {
      if (write.section !== undefined) {
        const later = await laterSectionPart({
          ...write,
          section: write.section
        });
        if (Result.isError(later)) {
          return later;
        }
        continue;
      }
      let path = write.templatePath;
      if (path === null) {
        let index = 1;
        const free = (candidate) => !pkg.paths.has(candidate) && carriedParts.every((carried) => carried.path !== candidate);
        while (!free(`${documentDirectory}${write.family}${index}.xml`)) {
          index += 1;
        }
        path = `${documentDirectory}${write.family}${index}.xml`;
        const id = documentRelationships.add({
          type: RELATIONSHIP_TYPES[write.family],
          target: `${write.family}${index}.xml`,
          external: false
        });
        sectionReferences.push(`<${w}:${write.family}Reference ${w}:type="${write.kind}" ${r}:id="${escapeXmlAttribute(id)}"/>`);
      }
      const relationshipsPath = relationshipsPathFor(path);
      const existing = write.templatePath === null || !pkg.paths.has(relationshipsPath) ? Result.ok(null) : await readTemplateText(relationshipsPath);
      if (Result.isError(existing)) {
        return existing;
      }
      const relationships = createRelationshipsEditor(relationshipsPath, existing.value);
      if (relationships === null) {
        return Result.err(unreadable(relationshipsPath, "A relationships part is not one."));
      }
      const copy = await copyPartContent(write.source, {
        relationships,
        addMedia: shared.addMedia,
        nextDrawingId: shared.nextDrawingId,
        readSourceBytes: async (target) => await source.pkg.readBytes(target),
        resolveSourceTarget: (fromPart, target) => resolveRelativePath(relationshipsPathFor(fromPart), target),
        hasStyle: (styleId) => template.styles.has(styleId)
      });
      const root = write.family === "header" ? "hdr" : "ftr";
      carriedParts.push({
        family: write.family,
        path,
        createdXml: write.templatePath === null ? `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><${w}:${root} xmlns:${w}="${wUri}" xmlns:${r}="${NAMESPACES.r}">${copy.markup}</${w}:${root}>` : null,
        markup: copy.markup,
        relationships,
        seededRelationships: null
      });
    }
  }
  const sectionEnds = resolved.items.flatMap((item) => item.kind === "paragraph" && item.paragraph.endsSection !== null ? [item.paragraph] : []);
  const sectionReferencesOf = (position) => {
    const overrides = sectionOverrides.get(position) ?? new Map;
    const keyOf = (xml) => {
      const name = /^<[^:\s]+:(headerReference|footerReference)/u.exec(xml)?.[1];
      const kind = /:type="([^"]+)"/u.exec(xml)?.[1] ?? "default";
      return `${name ?? ""}:${kind}`;
    };
    return {
      inherited: [
        ...sectionReferences.filter((xml) => !overrides.has(keyOf(xml))),
        ...overrides.values()
      ],
      replaced: new Set(overrides.keys())
    };
  };
  const sectionXmlOf = new Map;
  for (const [position, paragraph] of sectionEnds.entries()) {
    const section = paragraph.endsSection;
    const xml = bodySection === null || section === null ? null : sectionPropertiesXml(template.document.xml, bodySection, documentContext.prefixes.w, {
      first: position === 0,
      page: section.page,
      start: position === 0 ? null : section.start ?? "nextPage",
      ...sectionReferencesOf(position)
    });
    if (xml === null) {
      return Result.err(unreadable(pkg.documentPath, "A section could not be built."));
    }
    sectionXmlOf.set(paragraph, xml);
  }
  const emitOf = (paragraph) => ({
    paragraph,
    bookmark: resolved.bookmarks.get(paragraph),
    sectionXml: sectionXmlOf.get(paragraph) ?? null,
    instructionOf,
    styleBindsList: styleNumbering(paragraph.styleId ?? template.defaultStyleId, template.styles, template.numbering)?.kind === "reference"
  });
  const templateSplices = [
    ...freezeFields(template.document, resolved.freezeKinds).splices
  ];
  const replaced = [];
  const slots = [
    ...resolved.nestedSlots,
    ...resolved.items.flatMap((item) => item.kind === "slot" ? [item] : [])
  ];
  for (const { templateBlock, paragraph } of slots) {
    const content = paragraphContentXml(emitOf(paragraph), documentContext);
    if (Result.isError(content)) {
      return content;
    }
    const range = rangeOf(templateBlock.element);
    if (range === null) {
      return Result.err(unreadable(pkg.documentPath, "A slot paragraph has no source range."));
    }
    const inner = innerRangeOf(template.document.xml, templateBlock.element);
    if (inner === null) {
      const name = templateBlock.element.name ?? `${documentPrefixes.w}:p`;
      templateSplices.push({
        start: range.end - 2,
        end: range.end,
        newXml: `>${content.value}</${name}>`
      });
      continue;
    }
    const properties = wChild(templateBlock.element, "pPr");
    const start = (properties === null ? null : rangeOf(properties)?.end) ?? inner.start;
    templateSplices.push({ start, end: inner.end, newXml: content.value });
    replaced.push({ start, end: inner.end });
  }
  for (const { element } of resolved.emptied) {
    const inner = innerRangeOf(template.document.xml, element);
    if (inner === null) {
      continue;
    }
    const properties = wChild(element, "pPr");
    const start = (properties === null ? null : rangeOf(properties)?.end) ?? inner.start;
    templateSplices.push({ start, end: inner.end, newXml: "" });
    replaced.push({ start, end: inner.end });
  }
  for (const { element } of resolved.emptiedContents.keys()) {
    const start = rangeOf(fieldSeparatorRun(element) ?? element)?.end;
    const inner = innerRangeOf(template.document.xml, element);
    if (start === undefined || inner === null) {
      continue;
    }
    if (plan.fields?.contentsOutlineLevels === true) {
      templateSplices.push(...outlineSwitchSplices(template.document.xml, element, start));
    }
    const { w } = documentContext.prefixes;
    templateSplices.push({
      start,
      end: inner.end,
      newXml: `<${w}:r><${w}:fldChar ${w}:fldCharType="end"/></${w}:r>`
    });
    replaced.push({ start, end: inner.end });
  }
  for (const { element } of resolved.contentsTails) {
    const end = openFieldEndRun(element);
    const endRange = end === null ? null : rangeOf(end);
    const inner = innerRangeOf(template.document.xml, element);
    if (endRange === null || inner === null) {
      continue;
    }
    const properties = wChild(element, "pPr");
    const start = (properties === null ? null : rangeOf(properties)?.end) ?? inner.start;
    templateSplices.push({ start, end: endRange.end, newXml: "" });
    replaced.push({ start, end: endRange.end });
  }
  const keptElements = [
    ...resolved.keptTemplateBlocks.map(({ element }) => element),
    ...resolved.items.flatMap((item) => item.kind === "slot" ? [item.templateBlock.element] : []),
    ...bodySection === null ? [] : [bodySection]
  ];
  templateSplices.push(...orphanMarkerSplices({ kept: keptElements, replaced }));
  const documentSplices = withoutContained(templateSplices);
  const keptXml = (element) => {
    const range = rangeOf(element);
    const xml = range === null ? null : sliceWithSplices(template.document.xml, range, documentSplices);
    return xml === null ? Result.err(unreadable(pkg.documentPath, "A template block could not be carried over.")) : Result.ok(xml);
  };
  const body = [];
  const bodySources = [];
  for (const item of resolved.items) {
    let xml;
    switch (item.kind) {
      case "template":
        xml = keptXml(item.block.element);
        break;
      case "slot":
        xml = keptXml(item.templateBlock.element);
        break;
      case "paragraph":
        xml = paragraphXml(emitOf(item.paragraph), documentContext);
        break;
      case "separator":
        xml = Result.ok(`<${documentContext.prefixes.w}:p/>`);
        break;
      case "table":
        xml = tableXml({
          table: item.block.element,
          styleId: item.styleId,
          width: item.width,
          paragraphOf: (element) => {
            const paragraph = item.cells.get(element);
            return paragraph === undefined ? Result.ok("") : paragraphXml(emitOf(paragraph), documentContext);
          }
        }, documentContext);
        break;
      default:
        return item;
    }
    if (Result.isError(xml)) {
      return xml;
    }
    body.push(xml.value);
    bodySources.push(wholeSourceOf(item));
  }
  wrapBlockControls(body, bodySources, blockControlsOf(source.body), documentContext.prefixes.w);
  if (bodySection !== null) {
    const { lastSection } = plan;
    const split = sectionEnds.length > 0 || lastSection !== undefined;
    const rebuilt = split || otherBase || sectionReferences.length > 0 || sectionOverrides.size > 0 ? sectionPropertiesXml(template.document.xml, bodySection, documentContext.prefixes.w, {
      first: sectionEnds.length === 0,
      page: lastSection?.page,
      start: sectionEnds.length === 0 ? null : lastSection?.start ?? "nextPage",
      ...sectionReferencesOf(sectionEnds.length)
    }) : null;
    const section = rebuilt === null ? keptXml(bodySection) : Result.ok(rebuilt);
    if (Result.isError(section)) {
      return section;
    }
    body.push(section.value);
  }
  const documentXml = spliceXml(template.document.xml, [
    { start: bodyInner.start, end: bodyInner.end, newXml: body.join("") }
  ]);
  if (documentXml === null) {
    return Result.err(unreadable(pkg.documentPath, "The new body could not be written."));
  }
  parts.set(pkg.documentPath, documentXml);
  const newContentTypes = [];
  for (const kind of ["footnote", "endnote"]) {
    const state = noteParts[kind];
    const definition = NOTE_PARTS[kind];
    const sourceNotes = kind === "footnote" ? source.footnotes : source.endnotes;
    const context = {
      ...shared,
      prefixes: state.prefixes,
      relationships: state.relationships
    };
    const { w } = state.prefixes;
    const markup = [];
    for (const [sourceId, id] of state.allocated) {
      const note = sourceNotes.byId.get(sourceId);
      const xml = note === undefined ? Result.ok(`<${w}:${kind} ${w}:id="${id}"><${w}:p/></${w}:${kind}>`) : noteXml({
        kind,
        id,
        note,
        source,
        fields: sourceNotes.state.fields
      }, context);
      if (Result.isError(xml)) {
        return xml;
      }
      markup.push(xml.value);
    }
    let partXml = null;
    if (state.existing.part !== null) {
      const referenced = referencedNoteIds(documentXml, documentPrefixes.w, kind);
      const orphans = [];
      for (const element of elementChildren(state.existing.part.root)) {
        const type = wAttr(element, "type");
        const id = wAttr(element, "id");
        const range = rangeOf(element);
        if (isW(element, kind) && (type === null || type === "normal") && id !== null && !referenced.has(id) && range !== null) {
          orphans.push(range);
        }
      }
      const inOrphan = ({ start, end }) => orphans.some((range) => start >= range.start && end <= range.end);
      const frozen = spliceXml(state.existing.part.xml, [
        ...freezeFields(state.existing.part, resolved.freezeKinds).splices.filter((splice) => !inOrphan(splice)),
        ...orphans.map(({ start, end }) => ({ start, end, newXml: "" }))
      ]);
      if (frozen === null) {
        return Result.err(unreadable(state.path, "The notes part could not be rewritten."));
      }
      const appended = markup.length === 0 ? frozen : appendToXmlRoot(frozen, {
        rootName: state.existing.part.root.name ?? "",
        markup: markup.join("")
      });
      partXml = appended === state.existing.part.xml ? null : appended;
    } else if (markup.length > 0) {
      if (state.pathTaken) {
        return Result.err(new TemplatePlanError({
          code: "unsupported-content",
          message: `The template keeps another part at ${state.path}, where its ${kind}s would go.`,
          part: state.path
        }));
      }
      const separators = [-1, 0].map((id, index) => `<${w}:${kind} ${w}:type="${index === 0 ? "separator" : "continuationSeparator"}" ${w}:id="${id}"><${w}:p><${w}:r><${w}:${index === 0 ? "separator" : "continuationSeparator"}/></${w}:r></${w}:p></${w}:${kind}>`).join("");
      partXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><${w}:${definition.root} xmlns:${w}="${state.prefixes.wUri}" xmlns:${state.prefixes.r}="${RELATIONSHIPS_NAMESPACE}">${separators}${markup.join("")}</${w}:${definition.root}>`;
      documentRelationships.add({
        type: definition.relationshipType,
        target: definition.fileName,
        external: false
      });
      newContentTypes.push({
        partName: `/${state.path}`,
        contentType: definition.contentType
      });
    }
    if (partXml !== null) {
      parts.set(state.path, partXml);
    }
    const relationshipsXml = state.relationships.xml();
    if (relationshipsXml !== null) {
      parts.set(state.relationships.path, relationshipsXml);
    }
  }
  if (carriedComments !== null && carriedComments.carried.length > 0) {
    const { w, wUri, r } = documentPrefixes;
    const { templatePart, path, markup, relationships } = carriedComments;
    if (templatePart === null) {
      parts.set(path, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><${w}:comments xmlns:${w}="${wUri}" xmlns:${r}="${NAMESPACES.r}">${markup}</${w}:comments>`);
      documentRelationships.add({
        type: COMMENT_PARTS.comments.type,
        target: path.slice(documentDirectory.length),
        external: false
      });
      newContentTypes.push({
        partName: `/${path}`,
        contentType: COMMENT_PARTS.comments.contentType
      });
    } else {
      parts.set(path, appendToXmlRoot(templatePart.xml, {
        rootName: templatePart.root.name ?? "",
        markup
      }));
    }
    const commentRelationships = relationships.xml();
    if (commentRelationships !== null) {
      parts.set(relationships.path, commentRelationships);
    }
    const entries = keptExtensionEntries(carriedComments.source.extensions, commentParagraphIds(carriedComments.carried));
    for (const extension of carriedComments.source.extensions) {
      const kept = entries.get(extension.kind) ?? [];
      const own = await readCommentExtension(template, extension.kind);
      if (Result.isError(own)) {
        return own;
      }
      if (own.value !== null) {
        if (kept.length > 0) {
          parts.set(own.value.path, appendToXmlRoot(own.value.xml, {
            rootName: own.value.root.name ?? "",
            markup: entriesMarkup(extension.root, kept)
          }));
        }
        continue;
      }
      const xml = withEntriesOnly(extension, kept);
      if (xml === null) {
        return Result.err(unreadable(extension.path, "A comments part could not be copied."));
      }
      const { fileName, type, contentType } = COMMENT_PARTS[extension.kind];
      let extensionPath = `${documentDirectory}${fileName}`;
      for (let index = 2;takenPaths.has(extensionPath.toLowerCase()) || parts.has(extensionPath); index += 1) {
        extensionPath = `${documentDirectory}${fileName.replace(".xml", String(index))}.xml`;
      }
      parts.set(extensionPath, xml);
      documentRelationships.add({
        type,
        target: extensionPath.slice(documentDirectory.length),
        external: false
      });
      newContentTypes.push({ partName: `/${extensionPath}`, contentType });
    }
  }
  if (unsupportedMedia !== null) {
    return Result.err(new TemplatePlanError({
      code: "unsupported-content",
      message: "A picture or embedded object of the source is in a format the output cannot declare.",
      part: unsupportedMedia
    }));
  }
  for (const { family, path, createdXml } of carriedParts) {
    if (createdXml !== null) {
      newContentTypes.push({
        partName: `/${path}`,
        contentType: FAMILY_CONTENT_TYPES[family]
      });
    }
  }
  for (const { path, media: item } of media.values()) {
    parts.set(path, item.bytes);
    newContentTypes.push({
      partName: `/${path}`,
      contentType: embeddedContentType(item.relationshipType, item.extension) ?? ""
    });
  }
  const documentRelationshipsOut = documentRelationships.xml();
  if (documentRelationshipsOut !== null) {
    parts.set(pkg.documentRelationshipsPath, documentRelationshipsOut);
  }
  const contentTypes = await readTemplateText(CONTENT_TYPES_PATH);
  if (Result.isError(contentTypes)) {
    return contentTypes;
  }
  const documentTypes = contentTypes.value === null ? null : documentContentTypes(contentTypes.value, `/${pkg.documentPath}`);
  if (documentTypes !== null && documentTypes !== contentTypes.value) {
    parts.set(CONTENT_TYPES_PATH, documentTypes);
  }
  if (newContentTypes.length > 0) {
    if (documentTypes === null) {
      return Result.err(new TemplatePlanError({
        code: "part-missing",
        message: "The template has no content-type registry.",
        part: CONTENT_TYPES_PATH
      }));
    }
    const typesRoot = readRawPart(CONTENT_TYPES_PATH, documentTypes)?.root;
    if (typesRoot === undefined || getLocalName(typesRoot.name) !== "Types" || typesRoot.namespaceUri !== NAMESPACES.ct) {
      return Result.err(unreadable(CONTENT_TYPES_PATH, "The template's content-type registry is not one."));
    }
    parts.set(CONTENT_TYPES_PATH, registerContentTypeParts(documentTypes, newContentTypes));
  }
  const patches = plan.numberingPatches ?? [];
  const numberingPart = template.numberingPath === null || template.numberingXml === null ? null : readRawPart(template.numberingPath, template.numberingXml);
  const sourceNumbering = source.numberingPath === null || source.numberingXml === null ? null : readRawPart(source.numberingPath, source.numberingXml);
  const copied = numberingPart === null || sourceNumbering === null ? { abstracts: [], nums: [] } : copiedListsOf(sourceNumbering, numberingPart, namedListsOf(resolved), maxOf([
    ...wChildren(numberingPart.root, "num").map((element) => integerOrNull(wAttr(element, "numId")) ?? 0),
    ...resolved.mints.map(({ numId }) => numId),
    ...resolved.sourceLists.map(({ numId }) => numId)
  ], 0) + 1);
  const carriedLists = numberingPart === null || sourceNumbering === null ? null : carriedSourceListsOf(sourceNumbering, numberingPart, resolved.sourceLists, maxOf(wChildren(numberingPart.root, "abstractNum").map((element) => integerOrNull(wAttr(element, "abstractNumId")) ?? 0), 0) + 1 + copied.abstracts.length);
  if (carriedLists === null && resolved.sourceLists.length > 0) {
    return Result.err(new TemplatePlanError({
      code: "numbering-unknown",
      message: "A source list the plan keeps cannot be carried."
    }));
  }
  copied.abstracts.push(...carriedLists?.abstracts ?? []);
  copied.nums.push(...carriedLists?.nums ?? []);
  if (patches.length > 0 || resolved.mints.length > 0 || copied.nums.length > 0) {
    if (numberingPart === null) {
      return Result.err(new TemplatePlanError({
        code: "numbering-unknown",
        message: "The template has no numbering part to patch."
      }));
    }
    const numbering = editNumbering(numberingPart, {
      patches,
      mints: resolved.mints,
      copied
    });
    if (Result.isError(numbering)) {
      return numbering;
    }
    parts.set(numberingPart.path, numbering.value);
  }
  if (resolved.freezeKinds.size > 0) {
    for (const part of headerFooterParts) {
      const { splices } = freezeFields(part, resolved.freezeKinds);
      if (splices.length === 0) {
        continue;
      }
      const frozen = spliceXml(part.xml, splices);
      if (frozen === null) {
        return Result.err(unreadable(part.path, "A header or footer could not be rewritten."));
      }
      parts.set(part.path, frozen);
    }
  }
  for (const {
    path,
    createdXml,
    markup,
    relationships,
    seededRelationships
  } of carriedParts) {
    let xml = createdXml;
    if (xml === null) {
      const part = headerFooterParts.find((candidate) => candidate.path === path);
      const current = parts.get(path);
      if (part === undefined) {
        return Result.err(unreadable(path, "A header or footer could not be read to append to."));
      }
      xml = appendToXmlRoot(typeof current === "string" ? current : part.xml, {
        rootName: part.root.name ?? "",
        markup
      });
    }
    const written = readRawPart(path, xml);
    const frozen = written === null || resolved.freezeKinds.size === 0 ? xml : spliceXml(xml, freezeFields(written, resolved.freezeKinds).splices);
    if (written === null || frozen === null) {
      return Result.err(unreadable(path, "A header or footer could not be written."));
    }
    parts.set(path, frozen);
    const relationshipsXml = relationships.xml() ?? seededRelationships;
    if (relationshipsXml !== null) {
      parts.set(relationships.path, relationshipsXml);
    }
  }
  const updateOnOpen = plan.fields?.updateOnOpen;
  if (updateOnOpen !== undefined) {
    const settingsPath = pkg.partPath("settings");
    const settingsXml = await readTemplateText(settingsPath);
    if (Result.isError(settingsXml)) {
      return settingsXml;
    }
    if (settingsPath === null || settingsXml.value === null) {
      if (updateOnOpen) {
        return Result.err(new TemplatePlanError({
          code: "part-missing",
          message: "The template has no settings part to set update-on-open in."
        }));
      }
    } else {
      const settings = setUpdateFieldsOnOpen(settingsXml.value, updateOnOpen);
      if (settings === null) {
        return Result.err(unreadable(settingsPath, "The settings part could not be updated."));
      }
      if (settings !== settingsXml.value) {
        parts.set(settingsPath, settings);
      }
    }
  }
  if (plan.compat?.doNotExpandShiftReturn === true) {
    const settingsPath = pkg.partPath("settings");
    const written = settingsPath === null ? undefined : parts.get(settingsPath);
    const settingsXml = typeof written === "string" ? Result.ok(written) : await readTemplateText(settingsPath);
    if (Result.isError(settingsXml)) {
      return settingsXml;
    }
    if (settingsPath === null || settingsXml.value === null) {
      return Result.err(new TemplatePlanError({
        code: "part-missing",
        message: "The template has no settings part to set a compatibility setting in."
      }));
    }
    const settings = setKeepShiftReturnSpacing(settingsXml.value);
    if (settings === null) {
      return Result.err(unreadable(settingsPath, "The settings part could not be updated."));
    }
    if (settings !== settingsXml.value) {
      parts.set(settingsPath, settings);
    }
  }
  {
    const settingsPath = pkg.partPath("settings");
    const sourceSettings = await readPartText(source.pkg, source.pkg.partPath("settings"));
    if (Result.isError(sourceSettings)) {
      return sourceSettings;
    }
    const written = settingsPath === null ? undefined : parts.get(settingsPath);
    const settingsXml = typeof written === "string" ? Result.ok(written) : await readTemplateText(settingsPath);
    if (Result.isError(settingsXml)) {
      return settingsXml;
    }
    const settings = settingsXml.value === null || sourceSettings.value === null ? null : withSourceHyphenation(settingsXml.value, sourceSettings.value, source.stylesXml);
    if (settingsPath !== null && settings !== null && settings !== settingsXml.value) {
      parts.set(settingsPath, settings);
    }
  }
  if (linkStyle.definition !== null && linkStyle.styleId !== null && template.stylesPath !== null && template.stylesXml !== null) {
    const reference = new RegExp(String.raw`:rStyle [\w.-]+:val="${linkStyle.styleId}"`, "u");
    const used = [...parts.values()].some((xml) => typeof xml === "string" && reference.test(xml));
    const written = parts.get(template.stylesPath);
    const stylesXml = typeof written === "string" ? written : template.stylesXml;
    const root = readRawPart(template.stylesPath, stylesXml)?.root;
    if (used && root !== undefined) {
      const prefix = (root.name ?? "w:styles").split(":").at(0) ?? "w";
      parts.set(template.stylesPath, appendToXmlRoot(stylesXml, {
        rootName: root.name ?? "",
        markup: linkStyle.definition(prefix)
      }));
    }
  }
  if (template.stylesPath !== null && template.stylesXml !== null) {
    const used = new Set;
    for (const xml of parts.values()) {
      if (typeof xml !== "string") {
        continue;
      }
      for (const match of xml.matchAll(/:tblStyle [\w.-]+:val="(?<id>[^"]+)"/gu)) {
        const id = match.groups?.["id"];
        if (id !== undefined) {
          used.add(id);
        }
      }
    }
    const written = parts.get(template.stylesPath);
    const stylesXml = typeof written === "string" ? written : template.stylesXml;
    const root = readRawPart(template.stylesPath, stylesXml)?.root;
    const prefix = (root?.name ?? "w:styles").split(":").at(0) ?? "w";
    const definitions = sourceTableStyles.definitions(prefix, used);
    if (root !== undefined && definitions.length > 0) {
      parts.set(template.stylesPath, appendToXmlRoot(stylesXml, {
        rootName: root.name ?? "",
        markup: definitions.join("")
      }));
    }
  }
  if (plan.trackedChanges === "keep") {
    const settingsPath = pkg.partPath("settings");
    const written = settingsPath === null ? undefined : parts.get(settingsPath);
    const settingsXml = typeof written === "string" ? Result.ok(written) : await readTemplateText(settingsPath);
    if (Result.isError(settingsXml)) {
      return settingsXml;
    }
    const settings = settingsXml.value === null ? null : setTrackingOff(settingsXml.value);
    if (settingsPath !== null && settings !== null && settings !== settingsXml.value) {
      parts.set(settingsPath, settings);
    }
  }
  if (plan.textEffects !== "keep") {
    const kept = [
      [pkg.documentPath, documentXml],
      [template.numberingPath, template.numberingXml],
      [template.stylesPath, template.stylesXml],
      ...headerFooterParts.map(({ path, xml }) => [
        path,
        xml
      ])
    ];
    for (const [path, original] of kept) {
      const written = path === null ? undefined : parts.get(path);
      const xml = typeof written === "string" ? written : original;
      if (path === null || xml === null) {
        continue;
      }
      const part = readRawPart(path, xml);
      const plain = part === null ? null : removeInvisibleEffects(part);
      if (plain === null) {
        return Result.err(unreadable(path, "A part could not be read for its text effects."));
      }
      if (plain.removed.length > 0) {
        parts.set(path, plain.xml);
      }
    }
  }
  const properties = await outputDocumentProperties({
    source: source.pkg,
    template: pkg
  });
  for (const [path, xml] of properties) {
    parts.set(path, xml);
  }
  return await Result.tryPromise({
    try: async () => {
      const zip = await readDocxZip(pkg.bytes);
      for (const [path, content] of parts) {
        const current = zip.entry(path);
        zip.set(path, content, current === undefined ? {} : { modified: current.modified });
      }
      return await zip.generate();
    },
    catch: (cause) => new TemplatePlanError({
      code: "archive-unreadable",
      message: "The output package could not be written.",
      cause
    })
  });
};
var applyUnguarded = async ({
  source,
  template,
  plan,
  options
}) => {
  const analyzedSource = (await analyzeSource(source, viewOf(plan))).map((document) => withPlanColors(document, plan));
  if (Result.isError(analyzedSource)) {
    return analyzedSource;
  }
  const analyzedTemplate = await analyzeDocument(template);
  if (Result.isError(analyzedTemplate)) {
    return analyzedTemplate;
  }
  const resolved = resolvePlan(analyzedSource.value, analyzedTemplate.value, plan);
  if (Result.isError(resolved)) {
    return resolved;
  }
  const written = await writeOutput({
    source: analyzedSource.value,
    template: analyzedTemplate.value,
    plan,
    resolved: resolved.value
  });
  if (Result.isError(written)) {
    return written;
  }
  const report = await reportTemplatePlanOutput({
    source: analyzedSource.value,
    template: analyzedTemplate.value,
    output: written.value,
    plan,
    resolved: resolved.value,
    options
  });
  if (Result.isError(report)) {
    return report;
  }
  if (!report.value.ok) {
    return Result.err(new TemplatePlanError({
      code: "verification-failed",
      message: `The output failed verification: ${report.value.issues.slice(0, 3).map(({ message }) => message).join(" ")}`,
      report: report.value
    }));
  }
  return Result.ok({ docx: written.value, report: report.value });
};
var applyTemplatePlan = async (input) => await guarded(async () => await applyUnguarded(input));
export {
  applyTemplatePlan,
  namedListOf
};
