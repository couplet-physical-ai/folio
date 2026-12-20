// src/prosemirror/indexedNodeLookup.ts
var LINEAR_SCAN_LIMIT = 16;
var childOffsetCache = new WeakMap;
var childOffsets = (fragment) => {
  const cached = childOffsetCache.get(fragment);
  if (cached) {
    return cached;
  }
  const offsets = new Int32Array(fragment.childCount + 1);
  let pos = 0;
  fragment.forEach((child, _offset, index) => {
    offsets[index] = pos;
    pos += child.nodeSize;
  });
  offsets[fragment.childCount] = pos;
  childOffsetCache.set(fragment, offsets);
  return offsets;
};
var firstChildEndingAfter = (fragment, pos) => {
  if (fragment.childCount <= LINEAR_SCAN_LIMIT) {
    let start = 0;
    for (let index = 0;index < fragment.childCount; index++) {
      const end = start + fragment.child(index).nodeSize;
      if (end > pos) {
        return [index, start];
      }
      start = end;
    }
    return [fragment.childCount, start];
  }
  const offsets = childOffsets(fragment);
  let low = 0;
  let high = fragment.childCount;
  while (low < high) {
    const middle = low + high >>> 1;
    if (offsets[middle + 1] > pos) {
      high = middle;
    } else {
      low = middle + 1;
    }
  }
  return [low, offsets[low]];
};
var visitBetween = (parent, from, to, visit, nodeStart) => {
  const fragment = parent.content;
  let [index, pos] = firstChildEndingAfter(fragment, from);
  for (;pos < to; index++) {
    const child = fragment.child(index);
    const end = pos + child.nodeSize;
    if (visit(child, nodeStart + pos, parent, index) !== false && child.content.size) {
      const start = pos + 1;
      visitBetween(child, Math.max(0, from - start), Math.min(child.content.size, to - start), visit, nodeStart + start);
    }
    pos = end;
  }
};
var nodesBetweenIndexed = (doc, from, to, visit) => {
  visitBetween(doc, from, to, visit, 0);
};
var findChildIndex = (fragment, pos) => {
  if (pos === 0) {
    return [0, 0];
  }
  if (pos === fragment.size) {
    return [fragment.childCount, pos];
  }
  if (pos > fragment.size || pos < 0) {
    throw new RangeError(`Position ${String(pos)} outside of fragment (${fragment.toString()})`);
  }
  const [index, start] = firstChildEndingAfter(fragment, pos - 1);
  const end = start + fragment.child(index).nodeSize;
  return end === pos ? [index + 1, end] : [index, start];
};
var nodeAtIndexed = (doc, pos) => {
  let rest = pos;
  for (let node = doc;; ) {
    const [index, offset] = findChildIndex(node.content, rest);
    const child = node.maybeChild(index);
    if (!child) {
      return null;
    }
    if (offset === rest || child.isText) {
      return child;
    }
    rest -= offset + 1;
    node = child;
  }
};
var enclosingParagraphIndexed = (doc, pos) => {
  if (!(pos >= 0 && pos <= doc.content.size)) {
    throw new RangeError(`Position ${String(pos)} out of range`);
  }
  let paragraph = null;
  let start = 0;
  let parentOffset = pos;
  for (let node = doc;; ) {
    const [index, offset] = findChildIndex(node.content, parentOffset);
    const rest = parentOffset - offset;
    if (!rest) {
      return paragraph;
    }
    const child = node.child(index);
    if (child.isText) {
      return paragraph;
    }
    if (child.type.name === "paragraph") {
      paragraph = { node: child, pos: start + offset };
    }
    parentOffset = rest - 1;
    start += offset + 1;
    node = child;
  }
};
export {
  enclosingParagraphIndexed,
  nodeAtIndexed,
  nodesBetweenIndexed
};
