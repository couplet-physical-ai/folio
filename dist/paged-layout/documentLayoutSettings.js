// src/paged-layout/documentLayoutSettings.ts
import { resolveAnchorLayoutInCellCompatibility } from "../layout-engine/anchorLayoutInCellCompatibility.js";
import { resolveJustificationCompatibility } from "../layout-engine/justificationCompatibility.js";
import { keepNextOverflowForCompatibility } from "../layout-engine/keepNextCompatibility.js";
import { resolveLineBreakRules } from "../layout-engine/lineBreakRulesCompatibility.js";
import { columnBalancingForCompatibility } from "../layout-engine/noColumnBalanceCompatibility.js";
import { paragraphStartBreakSpacingForCompatibility } from "../layout-engine/paragraphStartBreakCompatibility.js";
import { tableHeaderGroupStartForCompatibility } from "../layout-engine/tableHeaderCompatibility.js";
import {
  resolveTableIndentCompatibility,
  resolveTableSideBorderAlignment
} from "../layout-engine/tableIndentCompatibility.js";
var resolveAutomaticHyphenation = (settings) => {
  if (settings?.autoHyphenation !== true) {
    return;
  }
  const automaticHyphenation = {
    enabled: true
  };
  if (settings.doNotHyphenateCaps !== undefined) {
    automaticHyphenation.doNotHyphenateCaps = settings.doNotHyphenateCaps;
  }
  if (settings.consecutiveHyphenLimit !== undefined) {
    automaticHyphenation.consecutiveLineLimit = settings.consecutiveHyphenLimit;
  }
  if (settings.hyphenationZoneTwips !== undefined) {
    automaticHyphenation.hyphenationZoneTwips = settings.hyphenationZoneTwips;
  }
  return automaticHyphenation;
};
var resolveDocumentLayoutSettings = (settings, options) => {
  const normalizedSettings = settings ?? undefined;
  const compatibilityMode = normalizedSettings?.compatibilityMode;
  const defaultTabStopTwips = options?.defaultTabStopTwips ?? normalizedSettings?.defaultTabStop;
  const lineBreakRules = resolveLineBreakRules(normalizedSettings);
  const justificationCompatibility = resolveJustificationCompatibility(compatibilityMode);
  const tableIndentCompatibility = resolveTableIndentCompatibility(compatibilityMode);
  const tableSideBorderAlignment = resolveTableSideBorderAlignment(compatibilityMode);
  const forceAnchorLayoutInCell = resolveAnchorLayoutInCellCompatibility(compatibilityMode);
  const automaticHyphenation = resolveAutomaticHyphenation(normalizedSettings);
  const storyFlowOptions = {};
  if (defaultTabStopTwips !== undefined) {
    storyFlowOptions.defaultTabStopTwips = defaultTabStopTwips;
  }
  if (lineBreakRules !== undefined) {
    storyFlowOptions.lineBreakRules = lineBreakRules;
  }
  if (normalizedSettings?.doNotUseHTMLParagraphAutoSpacing === true) {
    storyFlowOptions.doNotUseHTMLParagraphAutoSpacing = true;
  }
  if (justificationCompatibility !== undefined) {
    storyFlowOptions.justificationCompatibility = justificationCompatibility;
  }
  if (tableIndentCompatibility !== undefined) {
    storyFlowOptions.tableIndentCompatibility = tableIndentCompatibility;
  }
  if (tableSideBorderAlignment !== undefined) {
    storyFlowOptions.tableSideBorderAlignment = tableSideBorderAlignment;
  }
  if (forceAnchorLayoutInCell) {
    storyFlowOptions.forceAnchorLayoutInCell = true;
  }
  if (automaticHyphenation !== undefined) {
    storyFlowOptions.automaticHyphenation = automaticHyphenation;
  }
  const bodyFlowOptions = {
    ...storyFlowOptions
  };
  if (normalizedSettings?.splitPageBreakAndParagraphMark === true) {
    bodyFlowOptions.splitPageBreakAndParagraphMark = true;
  }
  if (normalizedSettings?.gutterAtTop === true) {
    bodyFlowOptions.gutterAtTop = true;
  }
  const layoutOptions = {
    columnBalancing: columnBalancingForCompatibility(normalizedSettings?.noColumnBalance, compatibilityMode),
    tableHeaderGroupStart: tableHeaderGroupStartForCompatibility(compatibilityMode),
    keepNextOverflow: keepNextOverflowForCompatibility(compatibilityMode),
    paragraphStartBreakSpacing: paragraphStartBreakSpacingForCompatibility(compatibilityMode)
  };
  return {
    bodyFlowOptions,
    storyFlowOptions,
    layoutOptions
  };
};
export {
  resolveDocumentLayoutSettings
};
