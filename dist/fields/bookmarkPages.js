// src/fields/bookmarkPages.ts
function buildBookmarkPageMap(pages, blocks) {
  const anchors = [];
  for (const block of blocks) {
    collectBookmarkAnchors(block, block.id, anchors);
  }
  const pageByBookmark = new Map;
  if (anchors.length === 0) {
    return pageByBookmark;
  }
  for (const page of pages) {
    for (const fragment of page.fragments) {
      for (const anchor of anchors) {
        if (!fragmentContainsAnchor(fragment, anchor)) {
          continue;
        }
        assignBookmarkPage(pageByBookmark, anchor.names, page.logicalNumber);
      }
    }
  }
  return pageByBookmark;
}
function collectBookmarkAnchors(block, topLevelId, anchors) {
  if (block.kind === "paragraph") {
    if (!block.bookmarks || block.bookmarks.length === 0) {
      return;
    }
    anchors.push({
      type: "block",
      blockId: topLevelId,
      names: [...block.bookmarks]
    });
    return;
  }
  if (block.kind === "table") {
    for (let rowIndex = 0;rowIndex < block.rows.length; rowIndex++) {
      const row = block.rows[rowIndex];
      if (!row) {
        continue;
      }
      for (const cell of row.cells) {
        for (const child of cell.blocks) {
          collectTableRowBookmarkAnchors(child, block.id, rowIndex, anchors);
        }
      }
    }
    return;
  }
  if (block.kind === "textBox") {
    for (const child of block.content) {
      collectBookmarkAnchors(child, topLevelId, anchors);
    }
  }
}
function collectTableRowBookmarkAnchors(block, tableId, rowIndex, anchors) {
  if (block.kind === "paragraph") {
    if (!block.bookmarks || block.bookmarks.length === 0) {
      return;
    }
    anchors.push({
      type: "tableRow",
      blockId: tableId,
      rowIndex,
      names: [...block.bookmarks]
    });
    return;
  }
  if (block.kind === "table") {
    for (const row of block.rows) {
      for (const cell of row.cells) {
        for (const child of cell.blocks) {
          collectTableRowBookmarkAnchors(child, tableId, rowIndex, anchors);
        }
      }
    }
    return;
  }
  if (block.kind === "textBox") {
    for (const child of block.content) {
      collectTableRowBookmarkAnchors(child, tableId, rowIndex, anchors);
    }
  }
}
function fragmentContainsAnchor(fragment, anchor) {
  if (fragment.blockId !== anchor.blockId) {
    return false;
  }
  if (anchor.type === "block") {
    return true;
  }
  return fragment.kind === "table" && anchor.rowIndex >= fragment.fromRow && anchor.rowIndex < fragment.toRow;
}
function assignBookmarkPage(pageByBookmark, names, pageNumber) {
  for (const name of names) {
    if (!pageByBookmark.has(name)) {
      pageByBookmark.set(name, pageNumber);
    }
  }
}
export {
  buildBookmarkPageMap
};
