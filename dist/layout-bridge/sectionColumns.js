// src/layout-bridge/sectionColumns.ts
import { twipsToPixels } from "../paged-layout/sectionGeometry.js";
var DEFAULT_COLUMN_SPACE_TWIPS = 720;
function getColumns(sectionProps) {
  const authoredColumns = sectionProps?.columns;
  const count = sectionProps?.columnCount ?? authoredColumns?.length ?? 1;
  if (count <= 1)
    return;
  const gap = twipsToPixels(sectionProps?.columnSpace ?? DEFAULT_COLUMN_SPACE_TWIPS);
  const columns = {
    count,
    gap,
    equalWidth: sectionProps?.equalWidth ?? true
  };
  if (sectionProps?.equalWidth === false && authoredColumns?.length === count && authoredColumns.every(({ width }) => width !== undefined)) {
    columns.widths = authoredColumns.map(({ width }) => twipsToPixels(width ?? 0));
    columns.gaps = authoredColumns.slice(0, -1).map(({ space }) => twipsToPixels(space ?? sectionProps.columnSpace ?? DEFAULT_COLUMN_SPACE_TWIPS));
  }
  if (sectionProps?.separator !== undefined)
    columns.separator = sectionProps.separator;
  return columns;
}
export {
  getColumns
};
