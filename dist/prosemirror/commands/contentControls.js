// src/prosemirror/commands/contentControls.ts
import { checkboxDisplayContent } from "../../content-controls/checkboxDisplay.js";
import {
  ContentControlBoundError,
  ContentControlLockedError,
  ContentControlTypeError
} from "../../content-controls/errors.js";
import { isContentLocked } from "../../content-controls/mutateContentControls.js";
import { formatSdtDateBody } from "../../content-controls/sdtDate.js";
import {
  preservedSdtChild,
  withoutPreservedSdtChild
} from "../../docx/sdtProperties.js";
import { expectBlockSdtAttrs } from "../attrs/index.js";
import { withCanonicalCommand } from "../canonicalCommands.js";
import { SUGGESTION_BYPASS_META } from "../suggestionCommands.js";
function nodeMatchesFilter(node, pos, filter) {
  if (node.type.name !== "blockSdt") {
    return false;
  }
  if (filter.pmPos !== undefined && pos !== filter.pmPos) {
    return false;
  }
  const attrs = node.attrs;
  if (filter.tag !== undefined && attrs["tag"] !== filter.tag) {
    return false;
  }
  if (filter.alias !== undefined && attrs["alias"] !== filter.alias) {
    return false;
  }
  if (filter.id !== undefined && attrs["id"] !== filter.id) {
    return false;
  }
  if (filter.sdtType !== undefined && attrs["sdtType"] !== filter.sdtType) {
    return false;
  }
  return true;
}
function findBlockSdtMatches(doc, filter = {}) {
  const matches = [];
  doc.descendants((node, pos, _parent, index) => {
    if (node.type.name !== "blockSdt") {
      return true;
    }
    if (nodeMatchesFilter(node, pos, filter)) {
      matches.push({ node, pos, path: [...resolvePath(doc, pos), index] });
    }
    return true;
  });
  return matches;
}
function findBlockSdtMatch(doc, filter) {
  for (const match of findBlockSdtMatches(doc, filter)) {
    return match;
  }
  return null;
}
function resolvePath(doc, pos) {
  const $pos = doc.resolve(pos);
  const path = [];
  for (let depth = 1;depth <= $pos.depth; depth += 1) {
    path.push($pos.index(depth - 1));
  }
  return path;
}
function blockSdtAttrsToSdtProperties(node) {
  const attrs = expectBlockSdtAttrs(node);
  const props = { sdtType: attrs.sdtType };
  if (attrs.alias !== undefined) {
    props.alias = attrs.alias;
  }
  if (attrs.tag !== undefined) {
    props.tag = attrs.tag;
  }
  if (typeof attrs.id === "number") {
    props.id = attrs.id;
  }
  if (attrs.lock !== undefined) {
    props.lock = attrs.lock;
  }
  if (attrs.placeholder !== undefined) {
    props.placeholder = attrs.placeholder;
  }
  if (attrs.showingPlaceholder !== undefined) {
    props.showingPlaceholder = attrs.showingPlaceholder;
  }
  if (attrs.dateFormat !== undefined) {
    props.dateFormat = attrs.dateFormat;
  }
  if (attrs.dateValueISO !== undefined) {
    props.dateValueISO = attrs.dateValueISO;
  }
  if (attrs.listItems) {
    const parsed = parseListItemsAttr(attrs.listItems);
    if (parsed) {
      props.listItems = parsed;
    }
  }
  if (typeof attrs.dropdownLastValue === "string") {
    props.dropdownLastValue = attrs.dropdownLastValue;
  }
  if (typeof attrs.checked === "boolean") {
    props.checked = attrs.checked;
  }
  return props;
}
function parseListItemsAttr(raw) {
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return null;
    }
    const items = [];
    for (const entry of parsed) {
      if (entry !== null && typeof entry === "object" && "displayText" in entry && "value" in entry && typeof entry.displayText === "string" && typeof entry.value === "string") {
        items.push(entry);
      }
    }
    return items.length > 0 ? items : null;
  } catch {
    return null;
  }
}
function attrsToProperties(node) {
  const attrs = node.attrs;
  const sdtType = String(attrs["sdtType"] ?? "richText");
  const props = { sdtType };
  if (attrs["alias"]) {
    props.alias = String(attrs["alias"]);
  }
  if (attrs["tag"]) {
    props.tag = String(attrs["tag"]);
  }
  if (typeof attrs["id"] === "number") {
    props.id = attrs["id"];
  }
  return props;
}
function throwLockedNode(node, lock) {
  const props = attrsToProperties(node);
  throw new ContentControlLockedError({
    message: `Control "${props.tag ?? props.alias ?? "(unnamed)"}" has w:lock=${lock}.`,
    lock,
    ...props.tag !== undefined ? { tag: props.tag } : {},
    ...props.alias !== undefined ? { alias: props.alias } : {}
  });
}
function ensureContentNotLocked(node, options) {
  if (options.force) {
    return;
  }
  const lock = node.attrs["lock"];
  if (isContentLocked(lock)) {
    throwLockedNode(node, lock);
  }
}
function ensureSdtNotLocked(node, options) {
  if (options.force) {
    return;
  }
  const lock = node.attrs["lock"];
  if (lock === "sdtLocked" || lock === "sdtContentLocked") {
    throwLockedNode(node, lock);
  }
}
var preservedOf = (node) => {
  const value = node.attrs["_preserved"];
  return value === null || value === undefined ? undefined : value;
};
function ensureContentNotBound(node, options) {
  const preserved = preservedOf(node);
  const attrs = preservedSdtChild(preserved, "dataBinding");
  if (attrs === undefined) {
    return {};
  }
  if (!options.force) {
    const xpathMatch = /\bxpath="(?<xpath>[^"]*)"/iu.exec(attrs);
    const storeMatch = /\bstoreItemID="(?<storeItemID>[^"]*)"/iu.exec(attrs);
    const props = attrsToProperties(node);
    throw new ContentControlBoundError({
      message: `Control "${props.tag ?? props.alias ?? "(unnamed)"}" is bound to ${xpathMatch?.groups?.["xpath"] ?? "(unknown xpath)"}. Word regenerates the body from the bound XML on open; pass { force: true } to strip the binding inline, or remove it explicitly before writing.`,
      xpath: xpathMatch?.groups?.["xpath"] ?? "",
      ...storeMatch?.groups?.["storeItemID"] !== undefined ? { storeItemID: storeMatch.groups["storeItemID"] } : {},
      ...props.tag !== undefined ? { tag: props.tag } : {},
      ...props.alias !== undefined ? { alias: props.alias } : {}
    });
  }
  return {
    _preserved: withoutPreservedSdtChild(preserved, "dataBinding") ?? null
  };
}
function paragraphFromText(schema, text) {
  if (text.length === 0) {
    return schema.node("paragraph", {}, []);
  }
  return schema.node("paragraph", {}, [schema.text(text)]);
}
function replaceBlockSdtChildren(state, match, children, propertyOverrides = {}) {
  const next = state.schema.node("blockSdt", { ...match.node.attrs, showingPlaceholder: false, ...propertyOverrides }, children.length === 0 ? [paragraphFromText(state.schema, "")] : children);
  return state.tr.replaceWith(match.pos, match.pos + match.node.nodeSize, next).setMeta(SUGGESTION_BYPASS_META, true);
}
function setContentControlContentTr(state, filter, input, options = {}) {
  const match = findBlockSdtMatch(state.doc, filter);
  if (!match) {
    return null;
  }
  ensureContentNotLocked(match.node, options);
  const bindingOverride = ensureContentNotBound(match.node, options);
  if (typeof input !== "string") {
    throw new ContentControlTypeError({
      message: "Block-content fill must go through `setContentControlContentBlocksTr` (avoids a schema/plugin import cycle); pass a string here.",
      sdtType: match.node.attrs["sdtType"] ?? "richText",
      reason: "PM-direct path takes string input only"
    });
  }
  return replaceBlockSdtChildren(state, match, [paragraphFromText(state.schema, input)], bindingOverride);
}
function replaceBlockSdtChildrenForFill(state, filter, children, options = {}) {
  const match = findBlockSdtMatch(state.doc, filter);
  if (!match) {
    return null;
  }
  ensureContentNotLocked(match.node, options);
  const bindingOverride = ensureContentNotBound(match.node, options);
  return replaceBlockSdtChildren(state, match, children, bindingOverride);
}
function setContentControlValueTr(state, filter, input, options = {}) {
  const match = findBlockSdtMatch(state.doc, filter);
  if (!match) {
    return null;
  }
  ensureContentNotLocked(match.node, options);
  const bindingOverride = ensureContentNotBound(match.node, options);
  const sdtType = match.node.attrs["sdtType"];
  if (input.kind === "dropdown") {
    if (sdtType !== "dropdown" && sdtType !== "comboBox") {
      throw new ContentControlTypeError({
        message: `Cannot set dropdown value on a ${sdtType} control.`,
        sdtType,
        reason: "kind=dropdown requires sdtType=dropdown|comboBox"
      });
    }
    const listItemsAttr = match.node.attrs["listItems"];
    let display = input.value;
    if (typeof listItemsAttr === "string" && listItemsAttr) {
      let items = null;
      try {
        const parsed = JSON.parse(listItemsAttr);
        if (Array.isArray(parsed)) {
          items = parsed;
        }
      } catch {
        items = null;
      }
      const item = items?.find((i) => i.value === input.value);
      if (!item && !options.force && items !== null) {
        throw new ContentControlTypeError({
          message: `Value "${input.value}" not in the control's list items.`,
          sdtType,
          reason: "value not in listItems"
        });
      }
      if (item) {
        display = item.displayText;
      }
    }
    return replaceBlockSdtChildren(state, match, [paragraphFromText(state.schema, display)], { dropdownLastValue: input.value, ...bindingOverride });
  }
  if (input.kind === "checkbox") {
    if (sdtType !== "checkbox") {
      throw new ContentControlTypeError({
        message: `Cannot toggle checkbox on a ${sdtType} control.`,
        sdtType,
        reason: "kind=checkbox requires sdtType=checkbox"
      });
    }
    const display = checkboxDisplayContent(preservedSdtChild(preservedOf(match.node), "checkbox"), input.checked);
    let content = display.type === "symbol" ? state.schema.node("symbol", {
      font: display.font,
      char: display.char
    }) : state.schema.text(display.text);
    const sourceParagraph = match.node.firstChild;
    const sourceInline = sourceParagraph?.firstChild;
    if (sourceInline && sourceInline.marks.length > 0) {
      content = content.mark(sourceInline.marks);
    }
    const paragraph = state.schema.node("paragraph", sourceParagraph?.type.name === "paragraph" ? sourceParagraph.attrs : {}, [content]);
    return replaceBlockSdtChildren(state, match, [paragraph], {
      checked: input.checked,
      ...bindingOverride
    });
  }
  if (sdtType !== "date") {
    throw new ContentControlTypeError({
      message: `Cannot set date on a ${sdtType} control.`,
      sdtType,
      reason: "kind=date requires sdtType=date"
    });
  }
  const dateFormatAttr = match.node.attrs["dateFormat"];
  const display = formatSdtDateBody(input.date, typeof dateFormatAttr === "string" ? dateFormatAttr : undefined);
  return replaceBlockSdtChildren(state, match, [paragraphFromText(state.schema, display)], {
    dateValueISO: input.date,
    ...bindingOverride
  });
}
function isRepeatingSection(node) {
  return preservedSdtChild(preservedOf(node), "repeatingSection") !== undefined;
}
function removeContentControlTr(state, filter, options = {}) {
  const match = findBlockSdtMatch(state.doc, filter);
  if (!match) {
    return null;
  }
  ensureSdtNotLocked(match.node, options);
  if (options.keepContent) {
    if (isRepeatingSection(match.node) && !options.force) {
      throw new ContentControlTypeError({
        message: "Refusing to unwrap a w15:repeatingSection — would orphan its w15 row items.",
        sdtType: match.node.attrs["sdtType"] ?? "richText",
        reason: "repeatingSection unwrap orphans items"
      });
    }
    const children = [];
    for (let i = 0;i < match.node.childCount; i += 1) {
      children.push(match.node.child(i));
    }
    return state.tr.replaceWith(match.pos, match.pos + match.node.nodeSize, children).setMeta(SUGGESTION_BYPASS_META, true);
  }
  const $pos = state.doc.resolve(match.pos);
  const parent = $pos.parent;
  if (parent.childCount === 1) {
    return state.tr.replaceWith(match.pos, match.pos + match.node.nodeSize, paragraphFromText(state.schema, "")).setMeta(SUGGESTION_BYPASS_META, true);
  }
  return state.tr.delete(match.pos, match.pos + match.node.nodeSize).setMeta(SUGGESTION_BYPASS_META, true);
}
var setContentControlValueCommand = (pmPos, input) => withCanonicalCommand((state, dispatch) => {
  const tr = setContentControlValueTr(state, { pmPos }, input);
  if (!tr)
    return false;
  dispatch?.(tr);
  return true;
}, () => [{ type: "setContentControlValue", at: pmPos, input }]);
export {
  blockSdtAttrsToSdtProperties,
  findBlockSdtMatch,
  findBlockSdtMatches,
  removeContentControlTr,
  replaceBlockSdtChildrenForFill,
  setContentControlContentTr,
  setContentControlValueCommand,
  setContentControlValueTr
};
