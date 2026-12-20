// src/utils/outlineHeadings.ts
import { findPageIndexContainingPmPos } from "../layout-engine/pmPageIndex.js";
var sameHeading = (a, b) => Object.values({
  id: a.id === b.id,
  text: a.text === b.text,
  level: a.level === b.level,
  pmPos: a.pmPos === b.pmPos,
  pageNumber: (a.pageNumber ?? null) === (b.pageNumber ?? null)
}).every(Boolean);
var layoutPageNumber = (layout, pmPos) => {
  const pageIndex = findPageIndexContainingPmPos(layout, pmPos);
  return pageIndex === null ? null : layout.pages[pageIndex]?.number ?? null;
};
var resolveOutlineHeadings = ({
  collected,
  layout,
  previous
}) => {
  const previousById = new Map(previous.map((heading) => [heading.id, heading]));
  let changed = collected.length !== previous.length;
  const next = [];
  for (const [index, heading] of collected.entries()) {
    const before = previousById.get(heading.id);
    const pageNumber = (layout && layoutPageNumber(layout, heading.pmPos)) ?? before?.pageNumber ?? null;
    const resolved = {
      id: heading.id,
      text: heading.text,
      level: heading.level,
      pmPos: heading.pmPos,
      pageNumber
    };
    const kept = before && sameHeading(before, resolved) ? before : resolved;
    if (kept !== previous[index]) {
      changed = true;
    }
    next.push(kept);
  }
  return changed ? next : previous;
};
export {
  resolveOutlineHeadings
};
