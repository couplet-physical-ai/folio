// src/layout-painter/registry/modules/table.ts
import { renderTableFragment } from "../../renderTable.js";
var tableModule = {
  kind: "table",
  render({ fragment, block, measure, context, doc }) {
    return renderTableFragment(fragment, block, measure, context, {
      document: doc
    });
  }
};
export {
  tableModule
};
