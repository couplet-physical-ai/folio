// src/display-list/selectDisplayPages.ts
var selectDisplayPages = (list, pageIndices) => {
  const kept = [...new Set(pageIndices)].filter((index) => Number.isInteger(index) && index >= 0 && index < list.pages.length);
  const remap = new Map(kept.map((original, next) => [original, next]));
  const relink = (link) => {
    if (link.target.kind !== "page")
      return [link];
    const pageIndex = remap.get(link.target.pageIndex);
    return pageIndex === undefined ? [] : [{ ...link, target: { ...link.target, pageIndex } }];
  };
  const pages = kept.flatMap((index) => {
    const page = list.pages[index];
    return page === undefined ? [] : [{ ...page, links: page.links.flatMap(relink) }];
  });
  return {
    ...list,
    pages,
    outline: list.outline.flatMap((entry) => {
      const pageIndex = remap.get(entry.pageIndex);
      return pageIndex === undefined ? [] : [{ ...entry, pageIndex }];
    }),
    unsupported: list.unsupported.flatMap((entry) => {
      if (entry.scope === "document") {
        return pages.length === 0 ? [] : [{ ...entry, pageIndex: 0 }];
      }
      const pageIndex = remap.get(entry.pageIndex);
      return pageIndex === undefined ? [] : [{ ...entry, pageIndex }];
    })
  };
};
export {
  selectDisplayPages
};
