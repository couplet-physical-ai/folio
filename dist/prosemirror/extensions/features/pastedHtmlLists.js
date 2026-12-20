// src/prosemirror/extensions/features/pastedHtmlLists.ts
import { panic } from "better-result";
import { Fragment, Slice } from "prosemirror-model";
import { mintListInstance } from "../../../docx/listNumberingInstances.js";
import { NO_NUMBERING_IDS_IN_USE } from "../../../docx/numberingIds.js";
import {
  createNumberingMap
} from "../../../docx/numberingParser.js";
import { expectParagraphAttrs } from "../../attrs/index.js";
import { completeNumberingForDoc } from "../../listInstanceReferences.js";
import { listItemAttrs } from "../../listNumbering.js";
import { getPackageNumberingDefinitions } from "../../plugins/documentNumbering.js";
var isList = (element) => element.localName === "ul" || element.localName === "ol";
var hasListHint = (node) => node?.type.name === "paragraph" && Boolean(expectParagraphAttrs(node)._pastedHtmlList);
var flattenPastedHtmlLists = (html) => {
  if (!/<(?:ul|ol)\b/iu.test(html)) {
    return html;
  }
  const owner = document.implementation.createHTMLDocument("");
  const host = owner.createElement("div");
  host.innerHTML = html;
  let nextGroup = 0;
  const flatten = (list, level) => {
    const fragment = owner.createDocumentFragment();
    const group = ++nextGroup;
    const kind = list.localName === "ul" ? "bullet" : "numbered";
    const rawStart = Number(list.getAttribute("start"));
    const start = Number.isSafeInteger(rawStart) && rawStart > 0 ? rawStart : undefined;
    for (const item of Array.from(list.children)) {
      if (item.localName !== "li") {
        continue;
      }
      let paragraph = owner.createElement("p");
      let emitted = false;
      const mark = (element) => {
        element.setAttribute("data-folio-list-group", String(group));
        element.setAttribute("data-folio-list-level", String(Math.min(level, 8)));
        element.setAttribute("data-folio-list-kind", kind);
        if (start !== undefined) {
          element.setAttribute("data-folio-list-start", String(start));
        }
      };
      const flush = () => {
        if (!paragraph.hasChildNodes()) {
          return;
        }
        mark(paragraph);
        fragment.append(paragraph);
        paragraph = owner.createElement("p");
        emitted = true;
      };
      for (const child of Array.from(item.childNodes)) {
        if (child instanceof Element && isList(child)) {
          flush();
          fragment.append(flatten(child, level + 1));
        } else if (child instanceof Element && child.localName === "p") {
          flush();
          mark(child);
          fragment.append(child);
          emitted = true;
        } else if (child.nodeType !== Node.TEXT_NODE || child.textContent?.trim()) {
          paragraph.append(child);
        }
      }
      flush();
      if (!emitted) {
        mark(paragraph);
        fragment.append(paragraph);
      }
    }
    return fragment;
  };
  for (const list of Array.from(host.querySelectorAll("ul,ol"))) {
    if (!list.parentNode || list.parentElement?.closest("ul,ol")) {
      continue;
    }
    list.replaceWith(flatten(list, 0));
  }
  return host.innerHTML;
};
var numberPastedHtmlLists = (slice, view) => {
  let hasList = false;
  slice.content.descendants((node) => {
    if (hasListHint(node)) {
      hasList = true;
      return false;
    }
    return !hasList;
  });
  if (!hasList) {
    return slice;
  }
  const startsWithList = hasListHint(slice.content.firstChild);
  const endsWithList = hasListHint(slice.content.lastChild);
  const source = completeNumberingForDoc(getPackageNumberingDefinitions(view.state) ?? undefined, view.state.doc);
  let definitions = source;
  let numbering = null;
  const groups = new Map;
  let changed = false;
  const convert = (node) => {
    let result = node;
    if (node.type.name === "paragraph") {
      const attrs = expectParagraphAttrs(node);
      const hint = attrs._pastedHtmlList;
      if (hint) {
        let group = groups.get(hint.group);
        if (!group || group.kind !== hint.kind) {
          const minted = mintListInstance(definitions, {
            kind: hint.kind,
            ...hint.start === undefined ? {} : { start: hint.start }
          }, NO_NUMBERING_IDS_IN_USE);
          definitions = minted.definitions;
          numbering = createNumberingMap(definitions);
          group = { numId: minted.numId, kind: hint.kind };
          groups.set(hint.group, group);
        }
        if (!numbering) {
          panic("Pasted list group has no numbering definition");
        }
        const { _pastedHtmlList: _consumed, ...unhinted } = attrs;
        result = node.type.create(listItemAttrs(unhinted, { numId: group.numId, ilvl: hint.level }, numbering), node.content, node.marks);
        changed = true;
      }
    }
    if (result.childCount === 0) {
      return result;
    }
    const children = [];
    result.forEach((child) => children.push(convert(child)));
    return result.copy(Fragment.fromArray(children));
  };
  const children = [];
  slice.content.forEach((node) => children.push(convert(node)));
  return changed ? new Slice(Fragment.fromArray(children), startsWithList ? 0 : slice.openStart, endsWithList ? 0 : slice.openEnd) : slice;
};
export {
  flattenPastedHtmlLists,
  numberPastedHtmlLists
};
