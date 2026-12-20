// src/prosemirror/extensions/nodes/BlockSdtExtension.ts
import { onOffFromDataset } from "../../conversion/sdtAttrs.js";
import { createNodeExtension } from "../create.js";
var BlockSdtExtension = createNodeExtension({
  name: "blockSdt",
  schemaNodeName: "blockSdt",
  nodeSpec: {
    group: "block",
    content: "block+",
    isolating: true,
    defining: true,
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
      _originallyEmpty: { default: false },
      _preserved: { default: null },
      rawEndPropertiesXml: { default: null },
      endProperties: { default: null },
      rawSdtChildrenBeforeContent: { default: null },
      rawSdtChildrenAfterContent: { default: null }
    },
    parseDOM: [
      {
        tag: "div.docx-block-sdt",
        getAttrs(dom) {
          if (!(dom instanceof HTMLElement)) {
            return false;
          }
          const idRaw = dom.dataset["sdtId"];
          const id = idRaw ? Number.parseInt(idRaw, 10) : null;
          return {
            sdtType: dom.dataset["sdtType"] ?? "richText",
            alias: dom.dataset["alias"] ?? null,
            tag: dom.dataset["tag"] ?? null,
            id: id !== null && !Number.isNaN(id) ? id : null,
            lock: dom.dataset["lock"] ?? null,
            placeholder: dom.dataset["placeholder"] ?? null,
            showingPlaceholder: onOffFromDataset(dom.dataset["showingPlaceholder"]),
            dateFormat: dom.dataset["dateFormat"] ?? null,
            dateValueISO: dom.dataset["dateValueIso"] ?? null,
            listItems: dom.dataset["listItems"] ?? null,
            dropdownLastValue: dom.dataset["dropdownLastValue"] ?? null,
            checked: onOffFromDataset(dom.dataset["checked"]),
            _originallyEmpty: dom.dataset["originallyEmpty"] === "true",
            _preserved: null,
            rawEndPropertiesXml: null,
            endProperties: null,
            rawSdtChildrenBeforeContent: null,
            rawSdtChildrenAfterContent: null
          };
        }
      }
    ],
    toDOM(node) {
      const attrs = node.attrs;
      const data = {
        class: `docx-block-sdt docx-block-sdt-${String(attrs["sdtType"])}`,
        "data-sdt-type": String(attrs["sdtType"])
      };
      if (attrs["alias"]) {
        data["data-alias"] = String(attrs["alias"]);
      }
      if (attrs["tag"]) {
        data["data-tag"] = String(attrs["tag"]);
      }
      if (attrs["id"] !== null && attrs["id"] !== undefined) {
        data["data-sdt-id"] = String(attrs["id"]);
      }
      if (attrs["lock"]) {
        data["data-lock"] = String(attrs["lock"]);
      }
      if (attrs["placeholder"]) {
        data["data-placeholder"] = String(attrs["placeholder"]);
      }
      if (attrs["showingPlaceholder"] !== null && attrs["showingPlaceholder"] !== undefined) {
        data["data-showing-placeholder"] = String(attrs["showingPlaceholder"]);
      }
      if (attrs["dateFormat"]) {
        data["data-date-format"] = String(attrs["dateFormat"]);
      }
      if (attrs["dateValueISO"]) {
        data["data-date-value-iso"] = String(attrs["dateValueISO"]);
      }
      if (attrs["listItems"]) {
        data["data-list-items"] = String(attrs["listItems"]);
      }
      if (attrs["dropdownLastValue"]) {
        data["data-dropdown-last-value"] = String(attrs["dropdownLastValue"]);
      }
      if (attrs["checked"] !== null && attrs["checked"] !== undefined) {
        data["data-checked"] = String(attrs["checked"]);
      }
      if (attrs["_originallyEmpty"]) {
        data["data-originally-empty"] = "true";
      }
      return ["div", data, 0];
    }
  }
});
export {
  BlockSdtExtension
};
