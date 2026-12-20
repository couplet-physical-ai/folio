// src/layout-bridge/convert/noteReferences.ts
function collectNoteRefs(blocks, idKey) {
  const refs = [];
  const walk = (containerBlocks) => {
    for (const block of containerBlocks) {
      if (block.kind === "paragraph") {
        for (const run of block.runs) {
          if (run.kind !== "text") {
            continue;
          }
          const noteId = run[idKey];
          if (noteId !== undefined) {
            refs.push({ noteId, pmPos: run.pmStart ?? 0 });
          }
        }
      } else if (block.kind === "table") {
        for (const row of block.rows) {
          for (const cell of row.cells) {
            walk(cell.blocks);
          }
        }
      } else if (block.kind === "textBox") {
        walk(block.content);
      }
    }
  };
  walk(blocks);
  return refs;
}
export {
  collectNoteRefs
};
