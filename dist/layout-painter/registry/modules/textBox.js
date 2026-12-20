// src/layout-painter/registry/modules/textBox.ts
import { renderNestedTable } from "../../renderTable.js";
import { renderTextBoxFragment } from "../../renderTextBox.js";
var textBoxModule = {
  kind: "textBox",
  render({ fragment, block, measure, context, doc }) {
    return renderTextBoxFragment(fragment, block, measure, context, {
      document: doc,
      renderTable: renderNestedTable
    });
  }
};
export {
  textBoxModule
};
