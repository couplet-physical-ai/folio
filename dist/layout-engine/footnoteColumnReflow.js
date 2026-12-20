// src/layout-engine/footnoteColumnReflow.ts
function isFlowFragment(fragment) {
  switch (fragment.kind) {
    case "paragraph":
      return true;
    case "table":
      return !fragment.isFloating;
    case "image":
      return !fragment.isAnchored;
    case "textBox":
      return !fragment.isPositioned;
    default: {
      const exhaustive = fragment;
      return exhaustive;
    }
  }
}
function hasFootnoteColumnOverlap(layout) {
  for (const page of layout.pages) {
    if ((page.columns?.count ?? 1) < 2 || !page.footnoteReservedHeight) {
      continue;
    }
    const bodyBottom = page.size.h - page.margins.bottom - page.footnoteReservedHeight;
    if (page.fragments.some((fragment) => isFlowFragment(fragment) && fragment.y + fragment.height > bodyBottom)) {
      return true;
    }
  }
  return false;
}
function growFootnoteReserveFloors(layout, initialReserveFloors) {
  const next = new Map;
  for (const page of layout.pages) {
    if ((page.footnoteIds?.length ?? 0) === 0) {
      continue;
    }
    const observed = page.footnoteReservedHeight ?? 0;
    const callerFloor = initialReserveFloors?.get(page.number) ?? 0;
    const floor = Math.max(callerFloor, observed);
    if (floor > 0) {
      next.set(page.number, floor);
    }
  }
  return next;
}
function reserveFloorFingerprint(floors) {
  return JSON.stringify([...floors.entries()].sort(([leftPage], [rightPage]) => leftPage - rightPage));
}
function clearOrphanedFootnoteReservations(layout) {
  let pagesChanged = false;
  const pages = layout.pages.map((page) => {
    if ((page.footnoteIds?.length ?? 0) > 0 || page.footnoteReservedHeight === undefined) {
      return page;
    }
    pagesChanged = true;
    const cleanedPage = { ...page };
    delete cleanedPage.footnoteReservedHeight;
    return cleanedPage;
  });
  if (!pagesChanged) {
    return layout;
  }
  return { ...layout, pages };
}
function getPassBudget(layout) {
  const fragmentCount = layout.pages.reduce((count, page) => count + page.fragments.length, 0);
  const footnoteCount = new Set(layout.pages.flatMap((page) => page.footnoteIds ?? [])).size;
  return layout.pages.length + fragmentCount + footnoteCount + 1;
}
function reflowFootnoteColumns({
  initialLayout,
  initialReserveFloors,
  runLayout
}) {
  let layout = initialLayout;
  if (!hasFootnoteColumnOverlap(layout)) {
    return clearOrphanedFootnoteReservations(layout);
  }
  const seenReserveStates = new Set;
  const passBudget = getPassBudget(layout);
  for (let pass = 0;pass < passBudget; pass += 1) {
    const reserveFloors = growFootnoteReserveFloors(layout, initialReserveFloors);
    const reserveState = reserveFloorFingerprint(reserveFloors);
    if (seenReserveStates.has(reserveState)) {
      return clearOrphanedFootnoteReservations(layout);
    }
    seenReserveStates.add(reserveState);
    layout = runLayout(reserveFloors);
    if (!hasFootnoteColumnOverlap(layout)) {
      return clearOrphanedFootnoteReservations(layout);
    }
  }
  return clearOrphanedFootnoteReservations(layout);
}
export {
  reflowFootnoteColumns
};
