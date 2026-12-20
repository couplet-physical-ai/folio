// src/prosemirror/containerFinalParagraph.ts
var isAContainerChild = (node, paragraphTypeName) => node.type.name === paragraphTypeName || node.type.spec["tableRole"] === "table";
var nothingFollowsIn = (parent, fromIndex, paragraphTypeName) => {
  for (let index = fromIndex;index < parent.childCount; index++) {
    if (isAContainerChild(parent.child(index), paragraphTypeName)) {
      return false;
    }
  }
  return true;
};
var paragraphEndsItsContainer = (at, paragraphTypeName) => nothingFollowsIn(at.parent, at.index() + 1, paragraphTypeName);
var containerEndsAt = (at, paragraphTypeName) => nothingFollowsIn(at.parent, at.index(), paragraphTypeName);
var finalParagraphsOf = (doc, paragraphTypeName) => {
  const found = [];
  const collect = (node, contentStart) => {
    let last = null;
    node.forEach((child, offset) => {
      const position = contentStart + offset;
      if (child.type.name === paragraphTypeName) {
        last = { position, node: child };
      } else if (isAContainerChild(child, paragraphTypeName)) {
        last = null;
      }
      if (!child.isTextblock && child.childCount > 0) {
        collect(child, position + 1);
      }
    });
    if (last !== null) {
      found.push(last);
    }
  };
  collect(doc, 0);
  return found;
};
var marksAnAddedBreak = (node) => {
  const mark = node.attrs["pPrMark"];
  if (typeof mark !== "object" || mark === null || !("kind" in mark)) {
    return false;
  }
  return mark.kind === "ins" || mark.kind === "moveTo";
};
var addedBreakCarrierBefore = ({
  at,
  paragraphTypeName,
  canCrossTable
}) => {
  let position = at.pos;
  for (let index = at.index() - 1;index >= 0; index--) {
    const sibling = at.parent.child(index);
    position -= sibling.nodeSize;
    if (sibling.type.name !== paragraphTypeName) {
      if (isAContainerChild(sibling, paragraphTypeName) && !canCrossTable?.(sibling)) {
        return null;
      }
      continue;
    }
    if (sibling.attrs["pPrMark"] == null) {
      return { position, node: sibling };
    }
    if (!marksAnAddedBreak(sibling)) {
      return null;
    }
  }
  return null;
};
export {
  addedBreakCarrierBefore,
  containerEndsAt,
  finalParagraphsOf,
  paragraphEndsItsContainer
};
