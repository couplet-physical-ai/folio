// src/docx/server/templatePlan/story.ts
import { parseFieldType } from "../../fieldParser.js";
import { readParagraphNumbering } from "../../numberingReference.js";
import { paraIdAttribute } from "../../paraIdAttribute.js";
import { getLocalName } from "../../xmlParser.js";
import {
  elementChildren,
  MARKUP_COMPATIBILITY_NAMESPACE,
  MATH_NAMESPACE,
  relationshipAttr,
  twipsOrNull,
  wAttr,
  wChild,
  wChildVal,
  wName
} from "./xml.js";
var PAGE_FIXED = new Set([
  "page",
  "margin",
  "leftMargin",
  "rightMargin",
  "insideMargin",
  "outsideMargin"
]);
var SHAPE_GRAPHIC = "wordprocessingShape";
var SHAPE_CONTENT = new Set([
  "pic",
  "blip",
  "txbx",
  "txbxContent",
  "linkedTxbx"
]);
var isPageShape = (object) => {
  let anchors = 0;
  let fixed = false;
  let plain = true;
  let shapes = 0;
  const stack = [object];
  for (let element = stack.pop();element !== undefined; element = stack.pop()) {
    const local = getLocalName(element.name);
    if (local === "Fallback") {
      continue;
    }
    if (local === "anchor") {
      anchors += 1;
    } else if (local === "inline") {
      plain = false;
    } else if (local === "positionH") {
      fixed = PAGE_FIXED.has(String(element.attributes?.["relativeFrom"] ?? ""));
    } else if (local === "graphicData") {
      shapes += 1;
      plain &&= String(element.attributes?.["uri"] ?? "").endsWith(SHAPE_GRAPHIC);
    } else if (SHAPE_CONTENT.has(local)) {
      plain = false;
    }
    stack.push(...elementChildren(element));
  }
  return anchors === 1 && shapes === 1 && fixed && plain;
};
var NOTE_REFERENCE_MARK = "￼";
var SELF_NUMBERING_FIELDS = new Set([
  "AUTONUM",
  "AUTONUMLGL",
  "AUTONUMOUT",
  "LISTNUM"
]);
var CODE_ONLY_FIELDS = new Set(["TC", "MACROBUTTON"]);
var isCodeOnlyField = (kind) => CODE_ONLY_FIELDS.has(kind);
var isSelfNumberingField = (kind) => SELF_NUMBERING_FIELDS.has(kind);
var FORM_FIELDS = new Set([
  "FORMTEXT",
  "FORMCHECKBOX",
  "FORMDROPDOWN"
]);
var isFormField = (field) => FORM_FIELDS.has(field.kind) && field.formData !== undefined;
var createStoryState = (options = {}) => ({
  fields: [],
  open: [],
  paragraphOrdinal: 0,
  comments: 0,
  trackedChanges: 0,
  formattingRevisions: 0,
  strayFieldEnds: 0,
  keepsRevisions: options.keepsRevisions === true,
  untaggedRevisions: 0
});
var endStory = (state) => {
  state.strayFieldEnds += state.open.length;
  state.open = [];
};
var CHARACTER_INDENTS = [
  "leftChars",
  "startChars",
  "hangingChars",
  "firstLineChars"
];
var ownIndent = (indent) => {
  const hanging = twipsOrNull(wAttr(indent, "hanging"));
  return {
    left: twipsOrNull(wAttr(indent, "left") ?? wAttr(indent, "start")),
    firstLine: hanging === null ? twipsOrNull(wAttr(indent, "firstLine")) : -hanging
  };
};
var SWITCHED_ON = new Set(["1", "true", "on"]);
var ownSpacing = (spacing) => {
  const side = (name) => SWITCHED_ON.has(wAttr(spacing, `${name}Autospacing`) ?? "") || wAttr(spacing, `${name}Lines`) !== null ? null : twipsOrNull(wAttr(spacing, name));
  return { before: side("before"), after: side("after") };
};
var TOGGLE_OFF = new Set(["0", "false", "off"]);
var toggleOf = (element) => element === null ? null : !TOGGLE_OFF.has(wAttr(element, "val") ?? "1");
var REVISION_INCLUDED = new Set(["ins", "moveTo"]);
var REVISION_EXCLUDED = new Set(["del", "moveFrom"]);
var TRANSPARENT_WRAPPERS = new Set(["smartTag", "customXml", "dir", "bdo"]);
var PROPERTY_REVISIONS = new Set([
  "rPrChange",
  "pPrChange",
  "sectPrChange",
  "tblPrChange",
  "trPrChange",
  "tcPrChange",
  "numberingChange"
]);
var OBJECT_RUN_CHILDREN = new Set(["drawing", "pict", "object"]);
var IGNORED_RUN_CHILDREN = new Set([
  "rPr",
  "lastRenderedPageBreak",
  "footnoteRef",
  "endnoteRef",
  "annotationRef",
  "separator",
  "continuationSeparator",
  "delText",
  "delInstrText"
]);
var IGNORED_INLINE_CHILDREN = new Set([
  "pPr",
  "rPr",
  "sdtPr",
  "sdtEndPr",
  "smartTagPr",
  "customXmlPr",
  "commentRangeStart",
  "commentRangeEnd",
  "proofErr",
  "permStart",
  "permEnd",
  "moveFromRangeStart",
  "moveFromRangeEnd",
  "moveToRangeStart",
  "moveToRangeEnd",
  "customXmlInsRangeStart",
  "customXmlInsRangeEnd",
  "customXmlDelRangeStart",
  "customXmlDelRangeEnd",
  "customXmlMoveFromRangeStart",
  "customXmlMoveFromRangeEnd",
  "customXmlMoveToRangeStart",
  "customXmlMoveToRangeEnd"
]);
var CONTENT_REVISIONS = new Set(["ins", "del", "moveFrom", "moveTo"]);
var REPLACEMENT_CHARACTER = "�";
var FIRST_SURROGATE = 55296;
var LAST_SURROGATE = 57343;
var FIRST_PRINTABLE = 32;
var symbolText = (element) => {
  const code = Number.parseInt(wAttr(element, "char") ?? "", 16);
  return Number.isInteger(code) && code >= FIRST_PRINTABLE && code <= 1114111 && (code < FIRST_SURROGATE || code > LAST_SURROGATE) ? String.fromCodePoint(code) : REPLACEMENT_CHARACTER;
};
var countContentRevisions = (element) => {
  let count = 0;
  const stack = [element];
  while (stack.length > 0) {
    const node = stack.pop();
    if (node === undefined) {
      continue;
    }
    if (CONTENT_REVISIONS.has(wName(node) ?? "")) {
      count += 1;
    }
    stack.push(...elementChildren(node));
  }
  return count;
};
var textOf = (element) => (element.elements ?? []).map((child) => child.type === "text" ? String(child.text ?? "") : "").join("");
var BODY_TEXT_OUTLINE_LEVEL = 9;
var headingLevelOf = (value) => {
  const level = value === null ? Number.NaN : Number.parseInt(value, 10);
  return Number.isInteger(level) && level >= 0 && level < BODY_TEXT_OUTLINE_LEVEL ? level : null;
};
var fieldKindOf = (instruction) => {
  const known = parseFieldType(instruction);
  if (known !== "UNKNOWN") {
    return known;
  }
  return /^\s*\\?(?<name>[A-Za-z][A-Za-z0-9]*)/u.exec(instruction)?.groups?.["name"]?.toUpperCase() ?? "UNKNOWN";
};
var inCode = (state) => state.open.some(({ phase }) => phase === "code");
var pushAtom = (walk, atom) => {
  const { state, read } = walk;
  if (inCode(state)) {
    return;
  }
  const fields = state.open.map(({ field }) => field.index);
  for (const { field } of state.open) {
    field.result += atom.text;
  }
  read.atoms.push({ ...atom, fields });
  walk.textLength += atom.text.length;
};
var beginField = (walk, instruction) => {
  const { state, read } = walk;
  const field = {
    index: state.fields.length,
    instruction,
    kind: fieldKindOf(instruction),
    result: "",
    resultStart: -1,
    paragraphOrdinal: read.ordinal,
    endParagraphOrdinal: read.ordinal,
    closed: false,
    nestedInCode: inCode(state)
  };
  state.fields.push(field);
  read.fieldIndices.push(field.index);
  return field;
};
var checkboxOf = (control, content) => {
  const properties = wChild(control, "sdtPr");
  const isCheckbox = elementChildren(properties ?? control).some((child) => getLocalName(child.name) === "checkbox");
  const [run, ...others] = elementChildren(content);
  const texts = run === undefined ? [] : elementChildren(run).filter((child) => wName(child) !== "rPr");
  return properties !== null && isCheckbox && run !== undefined && others.length === 0 && wName(run) === "r" && texts.length === 1 && wName(texts[0] ?? run) === "t" ? properties : null;
};
var deletedTextOf = (child) => {
  switch (wName(child)) {
    case "delText":
      return textOf(child);
    case "tab":
      return "\t";
    case "cr":
      return `
`;
    case "br":
      return wAttr(child, "type") === null ? `
` : null;
    default:
      return null;
  }
};
var readDeletedRun = (run, walk, { link, revision, control }) => {
  let deleted = "";
  for (const child of elementChildren(run)) {
    const name = wName(child);
    const text = deletedTextOf(child);
    if (text !== null) {
      deleted += text;
    } else if (name !== "rPr" && name !== "lastRenderedPageBreak") {
      walk.state.untaggedRevisions += 1;
    }
  }
  if (deleted !== "") {
    pushAtom(walk, {
      kind: "text",
      text: "",
      runProperties: wChild(run, "rPr"),
      link,
      element: null,
      revision: { ...revision, deleted },
      ...control === undefined ? {} : { control }
    });
  }
};
var pushCommentMark = (walk, kind, element, link) => {
  const id = wAttr(element, "id");
  if (id === null || inCode(walk.state)) {
    return;
  }
  walk.read.commentMarks.push({
    kind,
    id,
    atomIndex: walk.read.atoms.length,
    link
  });
};
var readRun = (run, walk, context) => {
  const { link, revision, checkbox, control } = context;
  const { state, read } = walk;
  const runProperties = wChild(run, "rPr");
  if (wChild(runProperties, "rPrChange") !== null) {
    state.formattingRevisions += 1;
  }
  if (revision?.kind === "del") {
    readDeletedRun(run, walk, {
      link,
      revision,
      ...control === undefined ? {} : { control }
    });
    return;
  }
  const atom = (kind, text, element) => {
    pushAtom(walk, {
      kind,
      text,
      runProperties,
      link,
      element,
      ...revision === undefined ? {} : { revision },
      ...checkbox === undefined || kind !== "text" ? {} : { checkbox },
      ...control === undefined ? {} : { control }
    });
  };
  const object = (element) => {
    if (inCode(state)) {
      return;
    }
    read.inlineObjects += 1;
    read.pageShapes += isPageShape(element) ? 1 : 0;
    const inside = countContentRevisions(element);
    state.trackedChanges += inside;
    state.untaggedRevisions += state.keepsRevisions ? inside : 0;
    atom("object", "", element);
  };
  for (const child of elementChildren(run)) {
    const name = wName(child);
    if (name === null) {
      if (child.namespaceUri === MARKUP_COMPATIBILITY_NAMESPACE && getLocalName(child.name) === "AlternateContent") {
        object(child);
      } else if (!inCode(state)) {
        read.unsupported.push(child.name ?? "");
      }
      continue;
    }
    switch (name) {
      case "t":
        atom("text", textOf(child), null);
        break;
      case "tab":
      case "ptab":
        atom("tab", "\t", child);
        break;
      case "cr":
        atom("lineBreak", `
`, child);
        break;
      case "br": {
        const type = wAttr(child, "type");
        if (type === "page" || type === "column") {
          atom("pageBreak", "", child);
        } else {
          atom("lineBreak", `
`, child);
        }
        break;
      }
      case "noBreakHyphen":
        atom("noBreakHyphen", "‑", child);
        break;
      case "softHyphen":
        atom("softHyphen", "­", child);
        break;
      case "sym":
        atom("symbol", symbolText(child), child);
        break;
      case "footnoteReference":
        atom("footnoteReference", NOTE_REFERENCE_MARK, child);
        break;
      case "endnoteReference":
        atom("endnoteReference", NOTE_REFERENCE_MARK, child);
        break;
      case "commentReference":
        state.comments += 1;
        pushCommentMark(walk, "reference", child, link);
        break;
      case "fldChar": {
        const type = wAttr(child, "fldCharType");
        if (type === "begin") {
          const field = beginField(walk, "");
          const formData = wChild(child, "ffData");
          if (formData !== null) {
            field.formData = formData;
          }
          state.open.push({ field, phase: "code" });
        } else if (type === "separate") {
          const top = state.open.at(-1);
          if (top === undefined || top.phase === "result") {
            state.strayFieldEnds += 1;
          } else {
            top.phase = "result";
            top.field.kind = fieldKindOf(top.field.instruction);
            top.field.resultStart = top.field.paragraphOrdinal === read.ordinal ? walk.textLength : 0;
          }
        } else if (type === "end") {
          const top = state.open.pop();
          if (top === undefined) {
            state.strayFieldEnds += 1;
          } else {
            top.field.kind = fieldKindOf(top.field.instruction);
            top.field.endParagraphOrdinal = read.ordinal;
            top.field.closed = true;
            if (top.phase === "code" && isSelfNumberingField(top.field.kind)) {
              pushAtom(walk, {
                kind: "selfNumber",
                text: "",
                runProperties,
                link,
                element: null,
                instruction: top.field.instruction.trim()
              });
            } else if (top.phase === "code" && isCodeOnlyField(top.field.kind)) {
              pushAtom(walk, {
                kind: "codeField",
                text: "",
                runProperties,
                link,
                element: null,
                instruction: top.field.instruction.trim()
              });
            } else if (top.field.result === "" && top.field.formData !== undefined && isFormField(top.field)) {
              pushAtom(walk, {
                kind: "formField",
                text: "",
                runProperties,
                link,
                element: null,
                instruction: top.field.instruction.trim(),
                formData: top.field.formData
              });
            }
          }
        }
        break;
      }
      case "instrText": {
        const top = state.open.at(-1);
        if (top !== undefined && top.phase === "code") {
          top.field.instruction += textOf(child);
        }
        break;
      }
      default:
        if (OBJECT_RUN_CHILDREN.has(name)) {
          object(child);
        } else if (!IGNORED_RUN_CHILDREN.has(name) && !inCode(state)) {
          read.unsupported.push(name);
        }
        break;
    }
  }
};
var revisionOf = (element, name) => {
  if (name !== "ins" && name !== "del") {
    return null;
  }
  return {
    kind: name,
    author: wAttr(element, "author") ?? "",
    date: wAttr(element, "date")
  };
};
var readInline = (container, walk, context) => {
  const { state, read } = walk;
  for (const child of elementChildren(container)) {
    const name = wName(child);
    if (name === null) {
      if (child.namespaceUri === MATH_NAMESPACE && !inCode(state) && (getLocalName(child.name) === "oMath" || getLocalName(child.name) === "oMathPara")) {
        read.inlineObjects += 1;
        const inside = countContentRevisions(child);
        state.trackedChanges += inside;
        state.untaggedRevisions += state.keepsRevisions ? inside : 0;
        pushAtom(walk, {
          kind: "object",
          text: "",
          runProperties: null,
          link: context.link,
          element: child,
          ...context.revision === undefined ? {} : { revision: context.revision },
          ...context.control === undefined ? {} : { control: context.control }
        });
      } else if (!inCode(state)) {
        read.unsupported.push(child.name ?? "");
      }
      continue;
    }
    if (name === "r") {
      readRun(child, walk, context);
    } else if (name === "hyperlink") {
      const relationshipId = relationshipAttr(child, "id");
      const anchor = wAttr(child, "anchor");
      let link = context.link;
      if (relationshipId !== null) {
        link = { kind: "relationship", relationshipId, anchor };
      } else if (anchor !== null) {
        link = { kind: "anchor", anchor };
      }
      readInline(child, walk, {
        link,
        ...context.control === undefined ? {} : { control: context.control }
      });
    } else if (name === "fldSimple") {
      const field = beginField(walk, wAttr(child, "instr") ?? "");
      field.resultStart = walk.textLength;
      state.open.push({ field, phase: "result" });
      readInline(child, walk, context);
      state.open.pop();
      field.closed = true;
      if (field.result === "" && isSelfNumberingField(field.kind)) {
        pushAtom(walk, {
          kind: "selfNumber",
          text: "",
          runProperties: null,
          link: context.link,
          element: null,
          instruction: field.instruction.trim(),
          ...context.control === undefined ? {} : { control: context.control }
        });
      }
    } else if (REVISION_INCLUDED.has(name) || REVISION_EXCLUDED.has(name)) {
      state.trackedChanges += 1;
      const kept = state.keepsRevisions ? revisionOf(child, name) : null;
      const outer = context.revision;
      if (kept !== null && outer !== undefined) {
        if (kept.kind === "del" && outer.kind === "ins" && !outer.within) {
          kept.within = { author: outer.author, date: outer.date };
        } else {
          state.untaggedRevisions += 1;
        }
      }
      if (kept !== null) {
        readInline(child, walk, { ...context, revision: kept });
        continue;
      }
      state.untaggedRevisions += state.keepsRevisions ? 1 : 0;
      if (REVISION_INCLUDED.has(name)) {
        readInline(child, walk, context);
      }
    } else if (name === "sdt") {
      const content = wChild(child, "sdtContent");
      if (content !== null) {
        const checkbox = checkboxOf(child, content);
        const properties = wChild(child, "sdtPr");
        if (checkbox === null && context.control === undefined && properties !== null) {
          const control = { properties, text: "" };
          const first = read.atoms.length;
          readInline(content, walk, { ...context, control });
          control.text = read.atoms.slice(first).map(({ text }) => text).join("");
        } else {
          readInline(content, walk, checkbox === null ? context : { ...context, checkbox });
        }
      }
    } else if (TRANSPARENT_WRAPPERS.has(name)) {
      readInline(child, walk, context);
    } else if (name === "bookmarkStart") {
      read.bookmarks.push({
        name: wAttr(child, "name") ?? "",
        id: wAttr(child, "id") ?? "",
        atomIndex: read.atoms.length
      });
    } else if (name === "bookmarkEnd") {
      read.bookmarkEnds.push({
        id: wAttr(child, "id") ?? "",
        atomIndex: read.atoms.length
      });
    } else if (name === "commentRangeStart" || name === "commentRangeEnd") {
      pushCommentMark(walk, name === "commentRangeStart" ? "start" : "end", child, context.link);
    } else if (!IGNORED_INLINE_CHILDREN.has(name) && !inCode(state)) {
      read.unsupported.push(name);
    }
  }
};
var readTrackedMark = (mark, walk) => {
  const inserted = wChild(mark, "ins");
  if (wChild(mark, "del") !== null) {
    walk.state.untaggedRevisions += 1;
  } else if (inserted !== null) {
    pushAtom(walk, {
      kind: "text",
      text: "",
      runProperties: null,
      link: null,
      element: null,
      revision: {
        kind: "ins",
        author: wAttr(inserted, "author") ?? "",
        date: wAttr(inserted, "date"),
        mark: true
      }
    });
  }
};
var readParagraph = (element, state) => {
  const properties = wChild(element, "pPr");
  const mark = wChild(properties, "rPr");
  const hasTrackedMark = wChild(mark, "ins") !== null || wChild(mark, "del") !== null || wChild(mark, "moveFrom") !== null || wChild(mark, "moveTo") !== null;
  if (hasTrackedMark) {
    state.trackedChanges += 1;
  }
  for (const child of elementChildren(properties)) {
    if (PROPERTY_REVISIONS.has(wName(child) ?? "")) {
      state.formattingRevisions += 1;
    }
  }
  const outline = wChildVal(properties, "outlineLvl");
  const read = {
    element,
    ordinal: state.paragraphOrdinal,
    styleId: wChildVal(properties, "pStyle"),
    language: wChildVal(wChild(properties, "rPr"), "lang"),
    numPr: readParagraphNumbering(wChild(properties, "numPr")),
    paraId: paraIdAttribute(element) ?? null,
    outlineLevel: headingLevelOf(outline),
    atoms: [],
    text: "",
    fieldIndices: [],
    openFieldsAtStart: state.open.length,
    bookmarks: [],
    bookmarkEnds: [],
    commentMarks: [],
    inlineObjects: 0,
    pageShapes: 0,
    unsupported: [],
    hasSectionBreak: wChild(properties, "sectPr") !== null,
    pageBreakBefore: toggleOf(wChild(properties, "pageBreakBefore")),
    alignment: wChildVal(properties, "jc"),
    spacing: ownSpacing(wChild(properties, "spacing")),
    indent: ownIndent(wChild(properties, "ind")),
    indentInCharacters: CHARACTER_INDENTS.some((name) => {
      const value = wAttr(wChild(properties, "ind"), name);
      return value !== null && !/^[+-]?0*$/u.test(value.trim());
    }),
    hasTrackedMark,
    markHidden: toggleOf(wChild(mark, "vanish")) === true
  };
  state.paragraphOrdinal += 1;
  const walk = { state, read, textLength: 0 };
  for (const open of state.open) {
    if (open.phase === "result" && open.field.result !== "") {
      open.field.result += `
`;
    }
  }
  readInline(element, walk, { link: null });
  if (state.keepsRevisions) {
    readTrackedMark(mark, walk);
  }
  read.text = read.atoms.map(({ text }) => text).join("");
  return read;
};
var BLOCK_WRAPPERS = new Set(["customXml"]);
var ROW_REVISIONS = ["ins", "del"];
var CELL_REVISIONS = ["cellIns", "cellDel", "cellMerge"];
var hasRevisionChild = (properties, names) => names.some((name) => wChild(properties, name) !== null);
var IGNORED_BLOCK_CHILDREN = new Set([
  "sectPr",
  "bookmarkStart",
  "bookmarkEnd",
  "proofErr",
  "permStart",
  "permEnd",
  "commentRangeStart",
  "commentRangeEnd",
  "moveFromRangeStart",
  "moveFromRangeEnd",
  "moveToRangeStart",
  "moveToRangeEnd",
  "tblPr",
  "tblGrid",
  "tblPrEx",
  "trPr",
  "tcPr",
  "sdtPr",
  "sdtEndPr",
  "customXmlPr"
]);
var walkRows = (container, visitor, depth, rowCounter) => {
  for (const child of elementChildren(container)) {
    const name = wName(child);
    if (name === "tr") {
      if (hasRevisionChild(wChild(child, "trPr"), ROW_REVISIONS)) {
        visitor.tracked(child);
      }
      const row = rowCounter.row;
      rowCounter.row += 1;
      let col = 0;
      const walkCells = (rowContainer) => {
        for (const cell of elementChildren(rowContainer)) {
          const cellName = wName(cell);
          if (cellName === "tc") {
            if (hasRevisionChild(wChild(cell, "tcPr"), CELL_REVISIONS)) {
              visitor.tracked(cell);
            }
            visitor.cellStart(row, col);
            col += 1;
            walkBlocks(cell, visitor, depth + 1);
          } else if (cellName === "bookmarkEnd") {
            visitor.bookmarkEnd?.(cell);
          } else if (cellName === "sdt") {
            const content = wChild(cell, "sdtContent");
            if (content !== null) {
              walkCells(content);
            }
          } else if (cellName !== null && BLOCK_WRAPPERS.has(cellName)) {
            walkCells(cell);
          } else if (cellName !== null && CONTENT_REVISIONS.has(cellName)) {
            visitor.tracked(cell);
            if (REVISION_INCLUDED.has(cellName)) {
              walkCells(cell);
            }
          }
        }
      };
      walkCells(child);
    } else if (name === "bookmarkEnd") {
      visitor.bookmarkEnd?.(child);
    } else if (name === "sdt") {
      const content = wChild(child, "sdtContent");
      if (content !== null) {
        walkRows(content, visitor, depth, rowCounter);
      }
    } else if (name !== null && BLOCK_WRAPPERS.has(name)) {
      walkRows(child, visitor, depth, rowCounter);
    } else if (name !== null && CONTENT_REVISIONS.has(name)) {
      visitor.tracked(child);
      if (REVISION_INCLUDED.has(name)) {
        walkRows(child, visitor, depth, rowCounter);
      }
    }
  }
};
var walkBlocks = (container, visitor, depth = 0) => {
  for (const child of elementChildren(container)) {
    const name = wName(child);
    if (name === "p") {
      visitor.paragraph(child, depth);
    } else if (name === "tbl") {
      visitor.tableStart(child, depth);
      walkRows(child, visitor, depth, { row: 0 });
      visitor.tableEnd(child);
    } else if (name === "sdt") {
      const content = wChild(child, "sdtContent");
      if (content !== null) {
        walkBlocks(content, visitor, depth);
      }
    } else if (name !== null && BLOCK_WRAPPERS.has(name)) {
      walkBlocks(child, visitor, depth);
    } else if (name !== null && CONTENT_REVISIONS.has(name)) {
      visitor.tracked(child);
      if (REVISION_INCLUDED.has(name)) {
        walkBlocks(child, visitor, depth);
      }
    } else if (name === "bookmarkEnd") {
      visitor.bookmarkEnd?.(child);
    } else if (name === null || !IGNORED_BLOCK_CHILDREN.has(name)) {
      visitor.unread(child);
    }
  }
};
export {
  FORM_FIELDS,
  NOTE_REFERENCE_MARK,
  createStoryState,
  endStory,
  isCodeOnlyField,
  isFormField,
  isPageShape,
  isSelfNumberingField,
  readParagraph,
  toggleOf,
  walkBlocks
};
