// src/prosemirror/lockedControls.ts
import {
  contentControlLockAllows,
  firstLockedControlViolation
} from "@stll/docx-core/model";
var CONTROL_NODE_NAMES = new Set(["sdt", "blockSdt"]);
var lockOf = (node) => {
  if (!CONTROL_NODE_NAMES.has(node.type.name))
    return null;
  const lock = node.attrs["lock"];
  switch (lock) {
    case "contentLocked":
    case "sdtContentLocked":
    case "sdtLocked":
      return lock;
    default:
      return null;
  }
};
var spansByDoc = new WeakMap;
var lockedControlSpans = (doc) => {
  const known = spansByDoc.get(doc);
  if (known !== undefined)
    return known;
  const spans = [];
  doc.descendants((node, pos) => {
    const lock = lockOf(node);
    if (lock !== null)
      spans.push({
        lock,
        from: pos,
        to: pos + node.nodeSize,
        contentFrom: pos + 1,
        contentTo: pos + node.nodeSize - 1
      });
    return true;
  });
  spansByDoc.set(doc, spans);
  return spans;
};
var lockedControlViolationIn = (doc, touches) => touches.length === 0 ? null : firstLockedControlViolation(lockedControlSpans(doc), touches);
var ANNOTATION_MARKS = new Set([
  "comment",
  "runIdentity"
]);
var IDENTITY_ATTRS = new Set(["paraId", "textId"]);
var sameAttrs = (left, right) => {
  const keys = new Set([
    ...Object.keys(left.attrs),
    ...Object.keys(right.attrs)
  ]);
  for (const key of keys) {
    if (IDENTITY_ATTRS.has(key))
      continue;
    if (JSON.stringify(left.attrs[key]) !== JSON.stringify(right.attrs[key]))
      return false;
  }
  return true;
};
var contentMarks = (node) => node.marks.filter((mark) => !ANNOTATION_MARKS.has(mark.type.name));
var sameLockedContent = (left, right) => {
  if (left.type !== right.type)
    return false;
  if (left.isText && left.text !== right.text)
    return false;
  if (!sameAttrs(left, right))
    return false;
  const leftMarks = contentMarks(left);
  const rightMarks = contentMarks(right);
  if (leftMarks.length !== rightMarks.length || leftMarks.some((mark, index) => {
    const other = rightMarks[index];
    return other === undefined || !mark.eq(other);
  }))
    return false;
  return sameLockedChildren(left, right);
};
function sameLockedChildren(left, right) {
  if (left.childCount !== right.childCount)
    return false;
  for (let index = 0;index < left.childCount; index += 1)
    if (!sameLockedContent(left.child(index), right.child(index)))
      return false;
  return true;
}
var survivorOf = (transform, span, before) => {
  const { mapping, doc } = transform;
  for (const startSide of [1, -1])
    for (const endSide of [-1, 1]) {
      const start = mapping.map(span.from, startSide);
      const end = mapping.map(span.to, endSide);
      const after = doc.nodeAt(start);
      if (after?.type === before.type && start + after.nodeSize === end)
        return after;
    }
  return null;
};
var lockedControlViolationOfTransform = (transform) => {
  if (!transform.docChanged)
    return null;
  for (const span of lockedControlSpans(transform.before)) {
    const before = transform.before.nodeAt(span.from);
    if (before === null)
      continue;
    const after = survivorOf(transform, span, before);
    let change = null;
    if (after === null)
      change = "removeControl";
    else if (!sameLockedChildren(before, after))
      change = "editContent";
    if (change !== null && !contentControlLockAllows(span.lock, change))
      return { lock: span.lock, change };
  }
  return null;
};
export {
  lockedControlSpans,
  lockedControlViolationIn,
  lockedControlViolationOfTransform
};
