// src/prosemirror/extensions/core/DocExtension.ts
import { PROSE_PARAGRAPH_SOURCE_CONTRACT_ATTR } from "../../../docx/paragraphPropertySource.js";
import { createNodeExtension } from "../create.js";
var DocExtension = createNodeExtension({
  name: "doc",
  schemaNodeName: "doc",
  nodeSpec: {
    attrs: {
      [PROSE_PARAGRAPH_SOURCE_CONTRACT_ATTR]: { default: null },
      _finalSectionStart: { default: null },
      _adjustLineHeightInTable: { default: false },
      _doNotUseIndentAsNumberingTabStop: { default: false }
    },
    content: "(paragraph | horizontalRule | pageBreak | table | textBox | blockSdt | blockCustomXml | preservedBlock | blockBookmarkBoundary | blockMoveRangeBoundary | blockCommentRangeBoundary)+"
  }
});
export {
  DocExtension
};
