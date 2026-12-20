import { type FolioDocxReviewer } from "../ai-edits/headless.js";
import type { FolioAIEditSnapshot } from "../ai-edits/types.js";
import type { ImportReferencedStyleDefinitionsResult } from "./style-resources.js";
type ImportStyleClosureWithNumberingOptions = {
    destination: FolioDocxReviewer;
    source: FolioDocxReviewer;
    snapshots: readonly FolioAIEditSnapshot[];
    importedHeaderFooterSnapshots: readonly FolioAIEditSnapshot[];
    numberingReferences: readonly {
        numId: number;
        level: number;
    }[];
};
/** Import numbering before styles bind to it, then rebind the source snapshots once. */
export declare const importStyleClosureWithNumbering: ({ destination, source, snapshots, importedHeaderFooterSnapshots, numberingReferences, }: ImportStyleClosureWithNumberingOptions) => {
    styleImport: ImportReferencedStyleDefinitionsResult;
    numberingStage: "unchanged" | "staged" | "conflict";
    snapshots: FolioAIEditSnapshot[];
};
export {};
