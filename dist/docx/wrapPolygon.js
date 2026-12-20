// src/docx/wrapPolygon.ts
import { intAttr } from "./serializer/xmlUtils.js";
var WRAP_PATH_EXTENT = 21600;
var DEFAULT_WRAP_POLYGON = {
  edited: false,
  start: { x: 0, y: 0 },
  lineTo: [
    { x: 0, y: WRAP_PATH_EXTENT },
    { x: WRAP_PATH_EXTENT, y: WRAP_PATH_EXTENT },
    { x: WRAP_PATH_EXTENT, y: 0 },
    { x: 0, y: 0 }
  ]
};
var requiredWrapPolygon = (authored) => authored ?? DEFAULT_WRAP_POLYGON;
var wrapPolygonFor = (type, authored) => type === "tight" || type === "through" ? requiredWrapPolygon(authored) : undefined;
var copiedWrapPolygon = (polygon) => polygon === undefined ? undefined : {
  ...polygon,
  start: { ...polygon.start },
  lineTo: polygon.lineTo.map((point) => ({ ...point }))
};
var serializeWrapPolygon = (polygon) => {
  const edited = polygon.edited === undefined ? "" : ` edited="${polygon.edited ? "1" : "0"}"`;
  const lineTo = polygon.lineTo.map((point) => `<wp:lineTo x="${intAttr(point.x)}" y="${intAttr(point.y)}"/>`).join("");
  return `<wp:wrapPolygon${edited}><wp:start x="${intAttr(polygon.start.x)}" y="${intAttr(polygon.start.y)}"/>${lineTo}</wp:wrapPolygon>`;
};
export {
  copiedWrapPolygon,
  requiredWrapPolygon,
  serializeWrapPolygon,
  wrapPolygonFor
};
