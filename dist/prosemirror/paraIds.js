// src/prosemirror/paraIds.ts
import { Fragment } from "prosemirror-model";
import {
  recreateProseNodeWithParagraphPropertySource,
  setProseParagraphMarkupWithPropertySource,
  transferProseParagraphPropertySource
} from "../docx/paragraphPropertySource.js";
import { prosePositionalParagraphId } from "../docx/unnamedParagraphIds.js";
import { deterministicHexId } from "../utils/hexId.js";
import { ignoreTrackedChanges } from "./paragraphChangeTrackerMeta.js";
import { createPluginKeyOwner } from "./pluginKeyOwner.js";
var paraIdAllocatorKey = createPluginKeyOwner("paraIdAllocator");
var isUsableParaId = (value) => typeof value === "string" && value.length > 0 && value !== "00000000";
var isOmittedGridCell = (node) => (node.type.spec["tableRole"] === "cell" || node.type.spec["tableRole"] === "header_cell") && (node.attrs["_omittedGridSlot"] === "before" || node.attrs["_omittedGridSlot"] === "after");
var visitAuthoredParagraphs = (doc, visit) => {
  doc.descendants((node, pos) => {
    if (isOmittedGridCell(node))
      return false;
    if (node.type.name !== "paragraph")
      return true;
    visit(node, pos);
    return false;
  });
};
var planLoadParaIds = (doc) => {
  const paragraphs = [];
  const taken = new Set;
  visitAuthoredParagraphs(doc, (node) => {
    paragraphs.push(node);
    const id = node.attrs["paraId"];
    if (isUsableParaId(id)) {
      taken.add(id);
      return;
    }
    const positional = prosePositionalParagraphId(node);
    if (positional !== undefined)
      taken.add(positional);
  });
  const kept = new Set;
  return paragraphs.map((paragraph, index) => {
    const id = paragraph.attrs["paraId"];
    if (isUsableParaId(id) && !kept.has(id)) {
      kept.add(id);
      return null;
    }
    const positional = prosePositionalParagraphId(paragraph);
    if (positional !== undefined && !kept.has(positional)) {
      kept.add(positional);
      return positional;
    }
    const seed = `${paragraph.textContent}:${String(index + 1)}`;
    let minted = deterministicHexId(seed);
    for (let salt = 1;taken.has(minted); salt++) {
      minted = deterministicHexId(`${seed}:${String(salt)}`);
    }
    taken.add(minted);
    return minted;
  });
};
var mintedParagraphAttrs = (paragraph, paraId) => ({
  ...paragraph.attrs,
  paraId,
  ...paragraph.type.spec.attrs?.["idStability"] !== undefined && {
    idStability: "positional"
  }
});
var ensureParaIdsInDoc = (doc) => {
  const plan = planLoadParaIds(doc);
  if (plan.every((paraId) => paraId === null)) {
    return doc;
  }
  let ordinal = 0;
  const rewrite = (parent) => {
    let changed = false;
    const children = [];
    parent.forEach((child) => {
      if (isOmittedGridCell(child)) {
        children.push(child);
        return;
      }
      let next = child;
      if (child.type.name === "paragraph") {
        const minted = plan[ordinal];
        ordinal += 1;
        if (minted !== null && minted !== undefined) {
          next = recreateProseNodeWithParagraphPropertySource(child, {
            attrs: mintedParagraphAttrs(child, minted)
          });
        }
        const paraId = next.attrs["paraId"];
        if (typeof paraId === "string") {
          transferProseParagraphPropertySource(next, child, paraId);
        }
      } else if (child.childCount > 0) {
        const content = rewrite(child);
        if (content !== child.content) {
          next = recreateProseNodeWithParagraphPropertySource(child, {
            content
          });
        }
      }
      if (next !== child) {
        changed = true;
      }
      children.push(next);
    });
    return changed ? Fragment.fromArray(children) : parent.content;
  };
  return recreateProseNodeWithParagraphPropertySource(doc, {
    content: rewrite(doc)
  });
};
var ensureParaIdsInState = (state) => {
  const plan = planLoadParaIds(state.doc);
  if (plan.every((paraId) => paraId === null)) {
    return state;
  }
  const tr = state.tr;
  let ordinal = 0;
  visitAuthoredParagraphs(state.doc, (node, pos) => {
    const minted = plan[ordinal];
    ordinal += 1;
    if (minted !== null && minted !== undefined) {
      setProseParagraphMarkupWithPropertySource({
        attrs: mintedParagraphAttrs(node, minted),
        ownership: "transfer-allocated-id",
        pos,
        transaction: tr
      });
    }
  });
  ignoreTrackedChanges(tr);
  tr.setMeta(paraIdAllocatorKey, "allocated");
  tr.setMeta("addToHistory", false);
  return state.apply(tr);
};
export {
  ensureParaIdsInDoc,
  ensureParaIdsInState,
  isUsableParaId,
  paraIdAllocatorKey,
  visitAuthoredParagraphs
};
