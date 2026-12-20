// src/docx/automaticNoteMarkImport.ts
import { PARSE_WARNING_CODES } from "@stll/docx-core/model";
import {
  getChildElements,
  getLocalName,
  getNamespaceUri,
  NAMESPACES,
  selectAlternateContentBranch,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
var misplacedMark = /* @__PURE__ */ Symbol("misplaced automatic note mark");
var markMisplacedAutomaticNoteMarks = ({
  root,
  note,
  context
}) => {
  const visit = (element, scope) => {
    const { story, runParent } = scope;
    const namespace = getNamespaceUri(element);
    const local = getLocalName(element.name);
    if (namespace === NAMESPACES.mc && local === "AlternateContent") {
      const branch = selectAlternateContentBranch(element);
      if (branch !== undefined)
        for (const child of getChildElements(branch))
          visit(child, scope);
      return;
    }
    const word = WORDPROCESSINGML_NAMESPACE_URIS.has(namespace ?? "");
    if (word && runParent && (local === "footnoteRef" || local === "endnoteRef")) {
      const kind = local === "footnoteRef" ? "footnote" : "endnote";
      if (kind !== story && !(misplacedMark in element)) {
        Object.assign(element, { [misplacedMark]: true });
        context?.warn({
          code: PARSE_WARNING_CODES.misplacedNoteMark,
          element: element.name ?? local
        });
      }
      return;
    }
    const children = getChildElements(element);
    if (children.length === 0)
      return;
    const childScope = {
      story: word && local === "txbxContent" ? null : story,
      runParent: word && local === "r"
    };
    for (const child of children)
      visit(child, childScope);
  };
  visit(root, { story: note ?? null, runParent: false });
};
var isMisplacedAutomaticNoteMark = (element) => misplacedMark in element;
export {
  isMisplacedAutomaticNoteMark,
  markMisplacedAutomaticNoteMarks
};
