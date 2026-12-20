// src/prosemirror/extensions/nodes/FieldExtension.ts
import { Plugin } from "prosemirror-state";
import { parseFieldInstruction } from "../../../docx/fieldParser.js";
import {
  expectFieldAttrs,
  isValidEmptyFieldResultRuns,
  isValidFieldCode
} from "../../attrs/index.js";
import { RUN_CONTENT_INLINE_NODE_NAMES } from "../../runContentProjection.js";
import {
  isInsideField,
  selectionOutsideFields,
  STRUCTURED_FIELD_NODE_NAME
} from "../../structuredFieldSelection.js";
import { createNodeExtension } from "../create.js";
var createFieldAttrs = () => ({
  fieldType: { default: "UNKNOWN" },
  instruction: { default: "" },
  displayText: { default: "" },
  _numberedRefBaseline: { default: undefined },
  fieldKind: { default: "simple" },
  fldLock: { default: null },
  dirty: { default: null },
  fieldResultIsFallback: { default: null },
  formFieldDataXml: { default: null },
  _docxEmptyResultRuns: { default: null },
  _docxFieldCode: { default: null }
});
var statedFlag = (value) => value === undefined ? null : value === "true";
var readEmptyResultRuns = (value) => {
  if (value === undefined)
    return null;
  try {
    const parsed = JSON.parse(value);
    return isValidEmptyFieldResultRuns(parsed) ? parsed : null;
  } catch {
    return null;
  }
};
var readFieldCode = (value) => {
  if (value === undefined)
    return null;
  try {
    const parsed = JSON.parse(value);
    return isValidFieldCode(parsed) ? parsed : null;
  } catch {
    return null;
  }
};
var readFieldDomAttrs = (dom) => {
  const emptyResultRuns = readEmptyResultRuns(dom.dataset["emptyResultRuns"]);
  return {
    fieldType: dom.dataset["fieldType"] ?? "UNKNOWN",
    instruction: dom.dataset["instruction"] ?? "",
    displayText: (emptyResultRuns === null ? undefined : dom.dataset["displayText"]) ?? dom.textContent ?? "",
    fieldKind: dom.dataset["fieldKind"] ?? "simple",
    fldLock: statedFlag(dom.dataset["fldLock"]),
    dirty: statedFlag(dom.dataset["dirty"]),
    fieldResultIsFallback: statedFlag(dom.dataset["fieldResultIsFallback"]),
    formFieldDataXml: dom.dataset["formFieldDataXml"] ?? null,
    _docxEmptyResultRuns: emptyResultRuns,
    _docxFieldCode: readFieldCode(dom.dataset["fieldCode"])
  };
};
var getFieldDomAttrs = (node) => {
  const {
    fieldType,
    instruction,
    fieldKind,
    fldLock,
    dirty,
    fieldResultIsFallback,
    formFieldDataXml,
    _docxEmptyResultRuns,
    _docxFieldCode
  } = expectFieldAttrs(node);
  return {
    class: `docx-field docx-field-${fieldType.toLowerCase()}`,
    "data-field-type": fieldType,
    "data-instruction": instruction,
    "data-field-kind": fieldKind,
    ...fldLock === undefined ? {} : { "data-fld-lock": String(fldLock) },
    ...dirty === undefined ? {} : { "data-dirty": String(dirty) },
    ...fieldResultIsFallback === undefined ? {} : { "data-field-result-is-fallback": String(fieldResultIsFallback) },
    ...formFieldDataXml === undefined ? {} : { "data-form-field-data-xml": formFieldDataXml },
    ..._docxEmptyResultRuns === undefined ? {} : { "data-empty-result-runs": JSON.stringify(_docxEmptyResultRuns) },
    ..._docxFieldCode === undefined ? {} : { "data-field-code": JSON.stringify(_docxFieldCode) },
    style: "outline: 1px solid var(--doc-field-outline, rgba(200,200,200,0.4)); padding: 0 1px; border-radius: 2px;"
  };
};
var getFieldVisibleText = (node) => {
  const { fieldType, instruction, displayText } = expectFieldAttrs(node);
  if (displayText) {
    return displayText;
  }
  switch (fieldType) {
    case "PAGE":
      return "{page}";
    case "NUMPAGES":
      return "{pages}";
    case "DATE":
    case "TIME":
    case "CREATEDATE":
    case "SAVEDATE":
      return new Date().toLocaleDateString();
    case "MERGEFIELD":
      return `«${getMergeFieldName(instruction)}»`;
    default:
      return `{${fieldType}}`;
  }
};
var FieldExtension = createNodeExtension({
  name: "field",
  schemaNodeName: "field",
  nodeSpec: (options) => ({
    inline: true,
    group: "inline",
    atom: true,
    selectable: true,
    attrs: createFieldAttrs(),
    leafText: getFieldVisibleText,
    parseDOM: [
      {
        tag: "span.docx-field:not([data-field-structured])",
        getAttrs: readFieldDomAttrs
      }
    ],
    toDOM(node) {
      const { displayText, _docxEmptyResultRuns } = expectFieldAttrs(node);
      return [
        "span",
        {
          ...getFieldDomAttrs(node),
          ...options.getInternalClipboardToken ? {
            "data-docx-internal-clipboard": options.getInternalClipboardToken()
          } : {},
          ..._docxEmptyResultRuns ? { "data-display-text": displayText } : {}
        },
        getFieldVisibleText(node)
      ];
    }
  })
});
var StructuredFieldExtension = createNodeExtension({
  name: STRUCTURED_FIELD_NODE_NAME,
  schemaNodeName: STRUCTURED_FIELD_NODE_NAME,
  nodeSpec: (options) => ({
    inline: true,
    group: "inline",
    content: `(${[
      ...RUN_CONTENT_INLINE_NODE_NAMES,
      "bookmarkBoundary",
      "commentRangeBoundary",
      "commentReference",
      "rangeAnchor",
      "sdt"
    ].join(" | ")})+`,
    atom: true,
    selectable: true,
    attrs: createFieldAttrs(),
    parseDOM: [
      {
        tag: 'span.docx-field[data-field-structured="true"]',
        getAttrs(dom) {
          const fieldKind = dom.dataset["fieldKind"];
          const hasHyperlink = dom.querySelector("a[href]") !== null;
          if (fieldKind === "complex" && hasHyperlink || fieldKind !== "simple" && fieldKind !== "complex") {
            return false;
          }
          return readFieldDomAttrs(dom);
        }
      }
    ],
    toDOM(node) {
      return [
        "span",
        {
          ...getFieldDomAttrs(node),
          "data-field-structured": "true",
          contenteditable: "false",
          ...options.getInternalClipboardToken ? {
            "data-docx-internal-clipboard": options.getInternalClipboardToken()
          } : {}
        },
        0
      ];
    }
  }),
  onSchemaReady: () => ({
    plugins: [
      new Plugin({
        props: {
          handleDrop(view, { clientX: left, clientY: top }) {
            const target = view.posAtCoords({ left, top });
            return target !== null && isInsideField(view.state.doc, target.pos);
          }
        },
        appendTransaction(_transactions, oldState, newState) {
          const outside = selectionOutsideFields(newState, oldState);
          return outside === undefined ? null : newState.tr.setSelection(outside);
        }
      })
    ]
  })
});
function getMergeFieldName(instruction) {
  return parseFieldInstruction(instruction).argument ?? "";
}
export {
  FieldExtension,
  StructuredFieldExtension
};
