// src/fields/seqValues.ts
import { parseFieldInstruction } from "../docx/fieldParser.js";
function buildSeqValues(blocks) {
  const counters = new Map;
  const values = new Map;
  walkBlocks(blocks, counters, values);
  return values;
}
function walkBlocks(blocks, counters, values) {
  for (const block of blocks) {
    if (block.kind === "paragraph") {
      for (const run of block.runs) {
        if (run.kind !== "field" || run.pmStart === undefined) {
          continue;
        }
        const parsed = parseFieldInstruction(run.instruction || run.fieldType);
        if (parsed.type !== "SEQ") {
          continue;
        }
        const id = parsed.argument ?? "";
        const reset = parsed.switches.find((s) => s.switch.toLowerCase() === "r")?.value;
        const repeat = parsed.switches.some((s) => s.switch.toLowerCase() === "c");
        let value;
        if (reset !== undefined) {
          value = Number.parseInt(reset, 10) || 1;
        } else if (repeat) {
          value = counters.get(id) ?? 0;
        } else {
          value = (counters.get(id) ?? 0) + 1;
        }
        counters.set(id, value);
        values.set(run.pmStart, value);
      }
    } else if (block.kind === "table") {
      for (const row of block.rows) {
        for (const cell of row.cells) {
          walkBlocks(cell.blocks, counters, values);
        }
      }
    } else if (block.kind === "textBox") {
      walkBlocks(block.content, counters, values);
    }
  }
}
export {
  buildSeqValues
};
