// src/content-controls/findContentControls.ts
import { decodeOoxmlSymbolCharacter } from "../utils/ooxmlSymbol.js";
function matches(control, filter) {
  if (filter.pmPos !== undefined) {
    return false;
  }
  if (filter.tag !== undefined && control.properties.tag !== filter.tag) {
    return false;
  }
  if (filter.alias !== undefined && control.properties.alias !== filter.alias) {
    return false;
  }
  if (filter.id !== undefined && control.properties.id !== filter.id) {
    return false;
  }
  if (filter.sdtType !== undefined && control.properties.sdtType !== filter.sdtType) {
    return false;
  }
  return true;
}
function walk(blocks, filter, out, ancestry, path, location) {
  for (let i = 0;i < blocks.length; i += 1) {
    const block = blocks[i];
    if (!block) {
      continue;
    }
    if (block.type === "blockSdt") {
      if (matches(block, filter)) {
        out.push({
          control: block,
          ancestry: [...ancestry],
          path: [...path, i],
          location
        });
      }
      walk(block.content, filter, out, [...ancestry, block], [...path, i], location);
    } else if (block.type === "table") {
      for (let r = 0;r < block.rows.length; r += 1) {
        const row = block.rows[r];
        if (!row) {
          continue;
        }
        for (let c = 0;c < row.cells.length; c += 1) {
          const cell = row.cells[c];
          if (!cell) {
            continue;
          }
          walk(cell.content, filter, out, ancestry, [...path, i, r, c], location);
        }
      }
    }
  }
}
function findContentControls(doc, filter = {}) {
  const out = [];
  walk(doc.package.document.content, filter, out, [], [], { kind: "body" });
  for (const footnote of doc.package.footnotes ?? []) {
    walk(footnote.content, filter, out, [], [], {
      kind: "footnote",
      noteId: footnote.id
    });
  }
  for (const endnote of doc.package.endnotes ?? []) {
    walk(endnote.content, filter, out, [], [], {
      kind: "endnote",
      noteId: endnote.id
    });
  }
  return out;
}
function findContentControl(doc, filter) {
  for (const match of findContentControls(doc, filter)) {
    return match;
  }
  return null;
}
function getContentControlText(control) {
  const parts = [];
  const visit = (blocks) => {
    for (const block of blocks) {
      if (block.type === "paragraph") {
        const paraText = [];
        for (const item of block.content) {
          if (item.type === "run") {
            for (const child of item.content) {
              if (child.type === "text") {
                paraText.push(child.text);
              } else if (child.type === "symbol") {
                paraText.push(decodeOoxmlSymbolCharacter(child.char) ?? "");
              }
            }
          }
        }
        parts.push(paraText.join(""));
      } else if (block.type === "table") {
        for (const row of block.rows) {
          for (const cell of row.cells) {
            visit(cell.content);
          }
        }
      } else if (block.type === "blockSdt") {
        visit(block.content);
      }
    }
  };
  visit(control.content);
  return parts.join(`
`);
}
export {
  findContentControl,
  findContentControls,
  getContentControlText
};
