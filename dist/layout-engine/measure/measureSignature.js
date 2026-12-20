// src/layout-engine/measure/measureSignature.ts
var LINE_FIELD_READERS = {
  fromRun: (line) => line.fromRun,
  fromChar: (line) => line.fromChar,
  toRun: (line) => line.toRun,
  toChar: (line) => line.toChar,
  width: (line) => line.width,
  hangingPunctuationWidth: (line) => line.hangingPunctuationWidth,
  ascent: (line) => line.ascent,
  descent: (line) => line.descent,
  lineHeight: (line) => line.lineHeight,
  textHeight: (line) => line.textHeight,
  characterFillBand: (line) => line.characterFillBand && `${line.characterFillBand.topPx}/${line.characterFillBand.heightPx}`,
  justificationPaint: (line) => line.justificationPaint && `${line.justificationPaint.type}/${line.justificationPaint.contractionPx}`,
  leftOffset: (line) => line.leftOffset,
  rightOffset: (line) => line.rightOffset,
  floatSkipBefore: (line) => line.floatSkipBefore,
  discretionaryHyphen: (line) => line.discretionaryHyphen?.runIndex,
  renderedPageBreakBefore: (line) => line.renderedPageBreakBefore,
  fieldText: (line) => line.fieldText && JSON.stringify([...line.fieldText].map(([runIndex, text]) => [
    runIndex,
    text.type,
    text.type === "fixed" ? text.text : text.measureText
  ]))
};
var LINE_READERS = Object.values(LINE_FIELD_READERS);
function appendLines(lines, from, to, parts) {
  const end = Math.min(to, lines.length);
  for (let index = Math.max(0, from);index < end; index++) {
    const line = lines[index];
    let signature = "l";
    for (const read of LINE_READERS) {
      signature += `,${String(read(line) ?? "")}`;
    }
    parts.push(signature);
  }
}
function appendRow(row, parts) {
  parts.push(`r${row.height}`);
  for (const cell of row.cells) {
    parts.push(`c${cell.width},${cell.height},${cell.colSpan ?? ""},${cell.rowSpan ?? ""}`);
    for (const measure of cell.blocks) {
      appendMeasure(measure, parts);
    }
  }
}
function appendTable(measure, parts) {
  parts.push(`t${measure.totalWidth},${measure.totalHeight},${measure.bandSkipBefore ?? ""},${measure.columnWidths.join(" ")}`);
}
function appendRows(measure, from, to, parts) {
  const end = Math.min(to, measure.rows.length);
  for (let index = Math.max(0, from);index < end; index++) {
    appendRow(measure.rows[index], parts);
  }
}
function appendMeasure(measure, parts) {
  switch (measure.kind) {
    case "paragraph":
      parts.push(`p${measure.totalHeight}`);
      appendLines(measure.lines, 0, measure.lines.length, parts);
      return;
    case "table":
      appendTable(measure, parts);
      appendRows(measure, 0, measure.rows.length, parts);
      return;
    case "textBox":
      parts.push(`x${measure.width},${measure.height}`);
      for (const inner of measure.innerMeasures) {
        appendMeasure(inner, parts);
      }
      return;
    case "image":
      parts.push(`i${measure.width},${measure.height},${measure.bandSkipBefore ?? ""}`);
      return;
    case "sectionBreak":
    case "pageBreak":
    case "columnBreak":
      parts.push(measure.kind);
      return;
    default: {
      const unhandled = measure;
      throw new TypeError(`Unhandled measure ${String(unhandled)}`);
    }
  }
}
function measureSignature(measure) {
  const parts = [];
  appendMeasure(measure, parts);
  return parts.join(";");
}
function fragmentMeasureSignature(fragment, measure) {
  const parts = [];
  if (fragment.kind === "paragraph" && measure.kind === "paragraph") {
    appendLines(measure.lines, fragment.fromLine, fragment.toLine, parts);
  } else if (fragment.kind === "table" && measure.kind === "table") {
    appendTable(measure, parts);
    appendRows(measure, 0, fragment.headerRowCount ?? 0, parts);
    appendRows(measure, fragment.fromRow, fragment.toRow, parts);
  } else {
    appendMeasure(measure, parts);
  }
  return parts.join(";");
}
export {
  fragmentMeasureSignature,
  measureSignature
};
