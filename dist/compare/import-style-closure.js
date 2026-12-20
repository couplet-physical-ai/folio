// src/compare/import-style-closure.ts
import {
  getFolioDocxComparisonAccess
} from "../ai-edits/headless.js";
import {
  remapFolioAIEditSnapshotNumberingReferences,
  remapFolioAIEditSnapshotStyleReferences
} from "../ai-edits/snapshot.js";
import { createStyleResolver } from "../prosemirror/styles/styleResolver.js";
var importStyleClosureWithNumbering = ({
  destination,
  source,
  snapshots,
  importedHeaderFooterSnapshots,
  numberingReferences
}) => {
  const access = getFolioDocxComparisonAccess(destination);
  const numbering = getFolioDocxComparisonAccess(source).numberingDefinitions();
  const numberingReferenceMap = access.planTargetNumberingReferences(numbering, numberingReferences);
  const staged = numberingReferenceMap === null ? { status: "conflict" } : access.stageTargetNumbering(numbering, numberingReferences, numberingReferenceMap);
  const styleImport = access.stageTargetStyles({
    source,
    snapshots,
    importedHeaderFooterSnapshots,
    ...numberingReferenceMap !== null && { numberingReferenceMap },
    ...staged.status === "staged" && {
      numberingStyleLinks: staged.styleLinks
    }
  });
  const numberingStage = staged.status;
  const reboundSnapshots = snapshots.map((snapshot) => {
    const styleRebound = styleImport.status === "unalignable" ? snapshot : remapFolioAIEditSnapshotStyleReferences({
      snapshot,
      styleIdMap: styleImport.styleIdMap,
      ...styleImport.clearedStyleIds !== undefined && {
        clearedStyleIds: styleImport.clearedStyleIds
      },
      defaultParagraphStyleId: styleImport.defaultParagraphStyleId,
      importedStyleResolver: createStyleResolver(styleImport.styles),
      reconcileAuthoredFormatting: true
    });
    return numberingReferenceMap === null ? styleRebound : remapFolioAIEditSnapshotNumberingReferences(styleRebound, numberingReferenceMap);
  });
  return { styleImport, numberingStage, snapshots: reboundSnapshots };
};
export {
  importStyleClosureWithNumbering
};
