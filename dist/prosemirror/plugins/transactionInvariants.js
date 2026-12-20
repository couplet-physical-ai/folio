// src/prosemirror/plugins/transactionInvariants.ts
import { Plugin } from "prosemirror-state";
import { sliceText } from "../../utils/sliceText.js";
import { expectParagraphAttrs } from "../attrs/index.js";
import {
  effectiveParagraphNumberingReference,
  paragraphNumberingSourcesFromBoundary
} from "../numberingAttr.js";
import { createPluginKeyOwner } from "../pluginKeyOwner.js";
import { validateProseMirrorDocument } from "../validation.js";
import {
  getDocumentNumbering,
  hasDocumentNumbering
} from "./documentNumbering.js";
var areTransactionInvariantsEnabled = () => globalThis.__folioTransactionInvariants?.enabled === true;
var MAX_REPORTED_STEPS_LENGTH = 4000;
var describeSteps = (transactions) => {
  const steps = transactions.flatMap((transaction) => transaction.steps.map((step) => step.toJSON()));
  const json = JSON.stringify(steps);
  return json.length > MAX_REPORTED_STEPS_LENGTH ? `${sliceText({ text: json, units: "codeUnits", end: MAX_REPORTED_STEPS_LENGTH })}… (${json.length} characters)` : json;
};

class TransactionInvariantError extends Error {
  issues;
  steps;
  constructor(issues, transactions) {
    super(`A transaction left the editor document invalid:
${issues.map((issue) => `- ${issue.path}: ${issue.message}`).join(`
`)}
Steps: ${describeSteps(transactions)}`);
    this.name = "TransactionInvariantError";
    this.issues = issues;
    this.steps = transactions.flatMap((transaction) => transaction.steps.map((step) => step.toJSON()));
  }
}
var numberingReferenceIssues = (state) => {
  if (!hasDocumentNumbering(state)) {
    return [];
  }
  const numbering = getDocumentNumbering(state);
  const issues = [];
  state.doc.descendants((node, pos) => {
    if (node.type.name !== "paragraph") {
      return true;
    }
    const numId = effectiveParagraphNumberingReference(paragraphNumberingSourcesFromBoundary({
      numPr: expectParagraphAttrs(node).numPr,
      numPrFromStyle: expectParagraphAttrs(node).numPrFromStyle
    }))?.numId;
    if (numId !== undefined && !numbering?.hasNumbering(numId)) {
      issues.push({
        path: `paragraph at ${pos}.numPr.numId`,
        message: `Numbering definition ${numId} is missing.`,
        pos
      });
    }
    return false;
  });
  return issues;
};
var checkEditorStateInvariants = (state) => [
  ...validateProseMirrorDocument(state.doc).issues,
  ...numberingReferenceIssues(state)
];
var introducedIssues = (before, after, transactions) => {
  const mapPosition = (pos) => {
    let mapped = pos;
    for (const transaction of transactions) {
      mapped = transaction.mapping.map(mapped, 1);
    }
    return mapped;
  };
  const persisting = new Set;
  const remaining = new Map;
  for (const issue of before) {
    if (issue.pos === undefined) {
      remaining.set(issue.message, (remaining.get(issue.message) ?? 0) + 1);
    } else {
      persisting.add(`${mapPosition(issue.pos)}:${issue.message}`);
    }
  }
  return after.filter((issue) => {
    if (issue.pos !== undefined) {
      return !persisting.has(`${issue.pos}:${issue.message}`);
    }
    const count = remaining.get(issue.message) ?? 0;
    if (count === 0) {
      return true;
    }
    remaining.set(issue.message, count - 1);
    return false;
  });
};
var transactionInvariantsKey = createPluginKeyOwner("transactionInvariants");
var createTransactionInvariantPlugin = () => new Plugin({
  key: transactionInvariantsKey.createKey(),
  appendTransaction(transactions, oldState, newState) {
    if (!transactions.some((transaction) => transaction.docChanged)) {
      return null;
    }
    const issues = checkEditorStateInvariants(newState);
    if (issues.length === 0) {
      return null;
    }
    const introduced = introducedIssues(checkEditorStateInvariants(oldState), issues, transactions);
    if (introduced.length > 0) {
      throw new TransactionInvariantError(introduced, transactions);
    }
    return null;
  }
});
export {
  TransactionInvariantError,
  areTransactionInvariantsEnabled,
  checkEditorStateInvariants,
  createTransactionInvariantPlugin
};
