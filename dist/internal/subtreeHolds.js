// src/internal/subtreeHolds.ts
var subtreeHolds = (carries) => {
  const known = new WeakMap;
  const holds = (node) => {
    if (node.childCount === 0)
      return carries(node);
    const kept = known.get(node);
    if (kept !== undefined)
      return kept;
    let held = carries(node);
    for (let index = 0;!held && index < node.childCount; index += 1)
      held = holds(node.child(index));
    known.set(node, held);
    return held;
  };
  return holds;
};
export {
  subtreeHolds
};
