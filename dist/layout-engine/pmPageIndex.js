// src/layout-engine/pmPageIndex.ts
function assertExhaustiveFlowBlock(block, site) {
  const kind = block.kind ?? "<unknown>";
  throw new Error(`${site}: unhandled FlowBlock kind "${kind}". ` + "Add the case alongside the other FlowBlock switches (see types.ts).");
}
function findPageIndexContainingPmPos(layout, pmPos) {
  for (let pi = 0;pi < layout.pages.length; pi++) {
    const page = layout.pages[pi];
    if (!page)
      continue;
    for (const frag of page.fragments) {
      if (frag.pmStart == null)
        continue;
      const start = frag.pmStart;
      const end = frag.pmEnd ?? start + 1;
      if (pmPos >= start && pmPos < end) {
        return pi;
      }
    }
  }
  return null;
}
function findPageNumberAtEditorPosition(layout, pmPos) {
  const index = findPageIndexContainingPmPos(layout, pmPos) ?? (pmPos > 0 ? findPageIndexContainingPmPos(layout, pmPos - 1) : null);
  return index === null ? null : index + 1;
}
export {
  assertExhaustiveFlowBlock,
  findPageIndexContainingPmPos,
  findPageNumberAtEditorPosition
};
