// src/layout-painter/sdtBoundary.ts
import {
  readPaintedContentControlKey,
  writePaintedContentControlKey
} from "../utils/paintedPositions.js";
function applySdtDataAttrs(el, sdtGroups) {
  if (!sdtGroups || sdtGroups.length === 0) {
    return;
  }
  el.dataset["sdtBoundary"] = "true";
  const innermost = sdtGroups.at(-1);
  if (innermost) {
    el.dataset["sdtId"] = innermost.id;
    writePaintedContentControlKey(el, innermost.pmPos);
    el.dataset["sdtType"] = innermost.sdtType;
    if (innermost.position) {
      el.dataset["sdtPosition"] = innermost.position;
    }
    if (innermost.alias) {
      el.dataset["sdtAlias"] = innermost.alias;
    }
    if (innermost.tag) {
      el.dataset["sdtTag"] = innermost.tag;
    }
    if (innermost.sdtId !== undefined) {
      el.dataset["sdtOoxmlId"] = String(innermost.sdtId);
    }
    if (innermost.lock) {
      el.dataset["sdtLock"] = innermost.lock;
    }
    if (innermost.showingPlaceholder) {
      el.dataset["sdtShowingPlaceholder"] = "true";
    }
    if (innermost.checked !== undefined) {
      el.dataset["sdtChecked"] = String(innermost.checked);
    }
    if (innermost.dateFormat) {
      el.dataset["sdtDateFormat"] = innermost.dateFormat;
    }
    if (innermost.listItemsJson) {
      el.dataset["sdtListItems"] = innermost.listItemsJson;
    }
  }
  el.dataset["sdtStack"] = JSON.stringify(sdtGroups.map((g) => ({
    id: g.id,
    sdtType: g.sdtType,
    tag: g.tag ?? null,
    alias: g.alias ?? null
  })));
}
function enclosingSdtGroupIds(doc, from, to) {
  const ids = new Set;
  const max = doc.content.size;
  const collect = (pos) => {
    const $pos = doc.resolve(Math.max(0, Math.min(pos, max)));
    for (let d = 1;d <= $pos.depth; d++) {
      if ($pos.node(d).type.name === "blockSdt") {
        ids.add(String($pos.before(d)));
      }
    }
  };
  collect(from);
  if (to !== from) {
    collect(to);
  }
  return ids;
}
function applySdtFocus(container, focusedIds) {
  const boxes = container.querySelectorAll("[data-sdt-boundary]");
  for (const box of boxes) {
    const id = readPaintedContentControlKey(box);
    const on = id != null && focusedIds.has(id);
    if (on !== box.classList.contains("is-focused")) {
      box.classList.toggle("is-focused", on);
    }
  }
}
export {
  applySdtDataAttrs,
  applySdtFocus,
  enclosingSdtGroupIds
};
