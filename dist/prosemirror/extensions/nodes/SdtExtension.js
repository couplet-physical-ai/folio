// src/prosemirror/extensions/nodes/SdtExtension.ts
import { expectSdtAttrs } from "../../attrs/index.js";
import { onOffFromDataset } from "../../conversion/sdtAttrs.js";
import { createNodeExtension } from "../create.js";
var INLINE_CONTENT_CONTROL_NODE_NAME = "sdt";
var SdtExtension = createNodeExtension({
  name: INLINE_CONTENT_CONTROL_NODE_NAME,
  schemaNodeName: INLINE_CONTENT_CONTROL_NODE_NAME,
  nodeSpec: {
    inline: true,
    group: "inline",
    content: "inline*",
    attrs: {
      sdtType: { default: "richText" },
      alias: { default: null },
      tag: { default: null },
      id: { default: null },
      lock: { default: null },
      placeholder: { default: null },
      showingPlaceholder: { default: null },
      dateFormat: { default: null },
      dateValueISO: { default: null },
      listItems: { default: null },
      dropdownLastValue: { default: null },
      checked: { default: null },
      _preserved: { default: null },
      rawEndPropertiesXml: { default: null },
      endProperties: { default: null },
      _docxEnclosingRevisionIds: { default: null }
    },
    parseDOM: [
      {
        tag: "span.docx-sdt",
        getAttrs(dom) {
          if (!(dom instanceof HTMLElement)) {
            return false;
          }
          const el = dom;
          const idRaw = el.dataset["sdtId"];
          const id = idRaw ? Number.parseInt(idRaw, 10) : null;
          return {
            sdtType: el.dataset["sdtType"] || "richText",
            alias: el.dataset["alias"] || null,
            tag: el.dataset["tag"] || null,
            id: id !== null && !Number.isNaN(id) ? id : null,
            lock: el.dataset["lock"] || null,
            placeholder: el.dataset["placeholder"] || null,
            showingPlaceholder: onOffFromDataset(el.dataset["showingPlaceholder"]),
            dateFormat: el.dataset["dateFormat"] || null,
            dateValueISO: el.dataset["dateValueIso"] || null,
            listItems: el.dataset["listItems"] || null,
            dropdownLastValue: el.dataset["dropdownLastValue"] || null,
            checked: onOffFromDataset(el.dataset["checked"]),
            _preserved: null,
            rawEndPropertiesXml: null,
            endProperties: null,
            _docxEnclosingRevisionIds: null
          };
        }
      }
    ],
    toDOM(node) {
      const attrs = expectSdtAttrs(node);
      const dataAttrs = {
        class: `docx-sdt docx-sdt-${attrs.sdtType}`,
        "data-sdt-type": attrs.sdtType
      };
      if (attrs.alias) {
        dataAttrs["data-alias"] = attrs.alias;
      }
      if (attrs.tag) {
        dataAttrs["data-tag"] = attrs.tag;
      }
      if (typeof attrs.id === "number") {
        dataAttrs["data-sdt-id"] = String(attrs.id);
      }
      if (attrs.lock) {
        dataAttrs["data-lock"] = attrs.lock;
      }
      if (attrs.placeholder) {
        dataAttrs["data-placeholder"] = attrs.placeholder;
      }
      if (attrs.showingPlaceholder !== null && attrs.showingPlaceholder !== undefined) {
        dataAttrs["data-showing-placeholder"] = String(attrs.showingPlaceholder);
      }
      if (attrs.dateFormat) {
        dataAttrs["data-date-format"] = attrs.dateFormat;
      }
      if (attrs.dateValueISO) {
        dataAttrs["data-date-value-iso"] = attrs.dateValueISO;
      }
      if (attrs.listItems) {
        dataAttrs["data-list-items"] = attrs.listItems;
      }
      if (attrs.dropdownLastValue) {
        dataAttrs["data-dropdown-last-value"] = attrs.dropdownLastValue;
      }
      if (attrs.checked !== undefined) {
        dataAttrs["data-checked"] = String(attrs.checked);
      }
      if (attrs.sdtType === "checkbox") {
        dataAttrs["style"] = "border: 1px solid #ccc; border-radius: 3px; padding: 0 2px; display: inline;";
      } else {
        dataAttrs["style"] = "border-bottom: 1px dashed #999; padding: 0 1px; display: inline;";
      }
      return ["span", dataAttrs, 0];
    }
  }
});
export {
  INLINE_CONTENT_CONTROL_NODE_NAME,
  SdtExtension
};
