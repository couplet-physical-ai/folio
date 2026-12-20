// src/docx/wmfSvg.ts
import {
  MAX_METAFILE_BITMAP_BYTES,
  metafileBitmapInfoBytes,
  renderMetafileBitmap
} from "./metafileBitmap.js";
import {
  assembleMetafileSvg,
  metafileColorRefToCss,
  metafileNumberText,
  metafilePenWidth,
  transformMetafilePoint
} from "./metafileSvgShared.js";
var PLACEABLE_KEY = 2596720087;
var HEADER_WORDS = 9;
var MAX_WMF_RECORDS = 1e4;
var MAX_WMF_POINTS = 20000;
var MAX_WMF_DIMENSION = 32768;
var MAX_WMF_OUTPUT_CHARACTERS = 1e6;
var MAX_WMF_STATE_DEPTH = 256;
var MAX_WMF_OBJECTS = 4096;
var META = {
  eof: 0,
  setBkMode: 258,
  setMapMode: 259,
  setRop2: 260,
  setPolyFillMode: 262,
  setStretchBltMode: 263,
  setTextCharExtra: 264,
  restoreDc: 295,
  selectObject: 301,
  setTextAlign: 302,
  setBkColor: 513,
  setTextColor: 521,
  setMapperFlags: 561,
  setWindowOrg: 523,
  setWindowExt: 524,
  setViewportOrg: 525,
  setViewportExt: 526,
  lineTo: 531,
  moveTo: 532,
  createPenIndirect: 762,
  createBrushIndirect: 764,
  deleteObject: 496,
  polygon: 804,
  polyline: 805,
  saveDc: 30,
  ellipse: 1048,
  rectangle: 1051,
  polyPolygon: 1336,
  escape: 1574,
  stretchDib: 3907
};
var MAP_MODE_TEXT = 1;
var MAP_MODE_ISOTROPIC = 7;
var MAP_MODE_ANISOTROPIC = 8;
var POLY_FILL_ALTERNATE = 1;
var POLY_FILL_WINDING = 2;
var R2_COPY_PEN = 13;
var PS_SOLID = 0;
var PS_NULL = 5;
var ESCAPE_COMMENT = 15;
var STRETCH_DIB_PARAMETER_BYTES = 22;
var cloneState = (state) => ({
  ...state,
  origin: { ...state.origin },
  extent: state.extent ? { ...state.extent } : null,
  viewportOrigin: { ...state.viewportOrigin },
  viewportExtent: state.viewportExtent ? { ...state.viewportExtent } : null,
  current: { ...state.current }
});
var word = (view, offset, end) => offset >= 0 && offset + 2 <= end ? view.getUint16(offset, true) : undefined;
var short = (view, offset, end) => offset >= 0 && offset + 2 <= end ? view.getInt16(offset, true) : undefined;
var dword = (view, offset, end) => offset >= 0 && offset + 4 <= end ? view.getUint32(offset, true) : undefined;
var mappedPoint = (state, point) => {
  if (state.mapMode === MAP_MODE_TEXT) {
    return {
      x: state.viewportOrigin.x + point.x - state.origin.x,
      y: state.viewportOrigin.y + point.y - state.origin.y
    };
  }
  const extent = state.extent;
  const viewportExtent = state.viewportExtent;
  if (!extent || !viewportExtent || extent.x === 0 || extent.y === 0)
    return;
  if (state.mapMode === MAP_MODE_ISOTROPIC) {
    const scale = Math.min(Math.abs(viewportExtent.x / extent.x), Math.abs(viewportExtent.y / extent.y));
    return {
      x: state.viewportOrigin.x + (point.x - state.origin.x) * Math.sign(viewportExtent.x / extent.x) * scale,
      y: state.viewportOrigin.y + (point.y - state.origin.y) * Math.sign(viewportExtent.y / extent.y) * scale
    };
  }
  return transformMetafilePoint({
    point,
    windowOrigin: state.origin,
    windowExtent: extent,
    viewportOrigin: state.viewportOrigin,
    viewportExtent,
    outputOrigin: { x: 0, y: 0 },
    maxCoordinate: MAX_WMF_DIMENSION * 100
  });
};
var UNIT_EXTENT = { x: 1, y: 1 };
var mappedPenWidth = (state, pen) => metafilePenWidth({
  width: pen?.width ?? 0,
  windowExtent: state.mapMode === MAP_MODE_TEXT ? UNIT_EXTENT : state.extent,
  viewportExtent: state.mapMode === MAP_MODE_TEXT ? UNIT_EXTENT : state.viewportExtent,
  axisScale: state.mapMode === MAP_MODE_ISOTROPIC ? "smaller" : "average"
});
var pathPoint = (command, point) => `${command}${metafileNumberText(point.x)} ${metafileNumberText(point.y)}`;
var paint = (state) => {
  if (!state.brush && !state.pen)
    return;
  const fill = state.brush?.fill ?? "none";
  const stroke = state.pen?.stroke ?? "none";
  const width = mappedPenWidth(state, state.pen);
  if (width === undefined)
    return;
  return `fill="${fill}" stroke="${stroke}" stroke-width="${metafileNumberText(width)}"`;
};
var readPoint = (view, offset, end) => {
  const x = short(view, offset, end);
  const y = short(view, offset + 2, end);
  return x === undefined || y === undefined ? undefined : { x, y };
};
var renderStretchDib = ({
  bytes,
  view,
  params,
  end,
  state,
  maxBytes
}) => {
  const bitmapStart = params + STRETCH_DIB_PARAMETER_BYTES;
  if (bitmapStart > end)
    return null;
  const bitmap = bytes.subarray(bitmapStart, end);
  const infoBytes = metafileBitmapInfoBytes(bitmap);
  if (infoBytes === undefined)
    return null;
  const x = view.getInt16(params + 20, true);
  const y = view.getInt16(params + 18, true);
  const topLeft = mappedPoint(state, { x, y });
  const bottomRight = mappedPoint(state, {
    x: x + view.getInt16(params + 16, true),
    y: y + view.getInt16(params + 14, true)
  });
  if (!topLeft || !bottomRight)
    return null;
  return renderMetafileBitmap({
    info: bitmap.subarray(0, infoBytes),
    pixels: bitmap.subarray(infoBytes),
    colorUsage: view.getUint16(params + 4, true),
    rasterOperation: view.getUint32(params, true),
    source: {
      x: view.getInt16(params + 12, true),
      y: view.getInt16(params + 10, true),
      width: view.getInt16(params + 8, true),
      height: view.getInt16(params + 6, true)
    },
    topLeft,
    bottomRight,
    maxBytes
  });
};
function renderWmfSvg(data) {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  if (bytes.byteLength < 18)
    return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let headerOffset = 0;
  let placeableOrigin = null;
  let placeableExtent = null;
  if (dword(view, 0, bytes.byteLength) === PLACEABLE_KEY) {
    if (bytes.byteLength < 40)
      return null;
    const left = short(view, 6, 22);
    const top = short(view, 8, 22);
    const right = short(view, 10, 22);
    const bottom = short(view, 12, 22);
    let checksum = 0;
    for (let offset = 0;offset < 20; offset += 2)
      checksum ^= view.getUint16(offset, true);
    if (left === undefined || top === undefined || right === undefined || bottom === undefined || checksum !== word(view, 20, 22))
      return null;
    placeableOrigin = { x: left, y: top };
    placeableExtent = { x: right - left, y: bottom - top };
    headerOffset = 22;
  }
  const type = word(view, headerOffset, bytes.byteLength);
  const headerWords = word(view, headerOffset + 2, bytes.byteLength);
  const version = word(view, headerOffset + 4, bytes.byteLength);
  const fileWords = dword(view, headerOffset + 6, bytes.byteLength);
  const objectCount = word(view, headerOffset + 10, bytes.byteLength);
  const maxRecordWords = dword(view, headerOffset + 12, bytes.byteLength);
  const parameterCount = word(view, headerOffset + 16, bytes.byteLength);
  if (type !== 1 && type !== 2 || headerWords !== HEADER_WORDS || version !== 256 && version !== 768 || fileWords === undefined || fileWords * 2 !== bytes.byteLength - headerOffset || objectCount === undefined || objectCount > MAX_WMF_OBJECTS || maxRecordWords === undefined || maxRecordWords < 3 || maxRecordWords * 2 > bytes.byteLength - headerOffset || parameterCount !== 0)
    return null;
  const initialExtent = placeableExtent;
  if (initialExtent && (initialExtent.x === 0 || initialExtent.y === 0 || Math.abs(initialExtent.x) > MAX_WMF_DIMENSION || Math.abs(initialExtent.y) > MAX_WMF_DIMENSION))
    return null;
  let state = {
    mapMode: MAP_MODE_TEXT,
    origin: placeableOrigin ?? { x: 0, y: 0 },
    extent: initialExtent,
    viewportOrigin: { x: 0, y: 0 },
    viewportExtent: initialExtent ? { x: Math.abs(initialExtent.x), y: Math.abs(initialExtent.y) } : null,
    current: { x: 0, y: 0 },
    fillRule: "evenodd",
    pen: { type: "pen", stroke: "#000000", width: 1 },
    brush: { type: "brush", fill: "#ffffff" }
  };
  let outputExtent = state.viewportExtent;
  const stack = [];
  const objects = [];
  const output = [];
  let outputCharacters = 0;
  let bitmapBytes = 0;
  let bitmapCharacters = 0;
  let points = 0;
  let records = 0;
  let offset = headerOffset + HEADER_WORDS * 2;
  let sawEof = false;
  const append = (element) => {
    outputCharacters += element.length;
    if (outputCharacters > MAX_WMF_OUTPUT_CHARACTERS)
      return false;
    output.push(element);
    return true;
  };
  const addPoints = (count) => {
    if (count <= 0 || count > MAX_WMF_POINTS - points)
      return false;
    points += count;
    return true;
  };
  const addObject = (object) => {
    let handle = objects.indexOf(null);
    if (handle < 0)
      handle = objects.length;
    if (handle >= objectCount || handle >= MAX_WMF_OBJECTS)
      return false;
    objects[handle] = object;
    return true;
  };
  while (offset + 6 <= bytes.byteLength) {
    records += 1;
    if (records > MAX_WMF_RECORDS)
      return null;
    const sizeWords = dword(view, offset, bytes.byteLength);
    const fn = word(view, offset + 4, bytes.byteLength);
    if (sizeWords === undefined || fn === undefined || sizeWords < 3)
      return null;
    const size = sizeWords * 2;
    if (size > bytes.byteLength - offset || sizeWords > maxRecordWords)
      return null;
    const end = offset + size;
    const params = offset + 6;
    switch (fn) {
      case META.eof:
        if (size !== 6 || end !== bytes.byteLength)
          return null;
        sawEof = true;
        break;
      case META.setMapMode: {
        const mode = short(view, params, end);
        if (size !== 8 || mode !== MAP_MODE_TEXT && mode !== MAP_MODE_ISOTROPIC && mode !== MAP_MODE_ANISOTROPIC)
          return null;
        state.mapMode = mode;
        break;
      }
      case META.setBkMode: {
        const mode = word(view, params, end);
        if (size !== 8 || mode !== 1 && mode !== 2)
          return null;
        break;
      }
      case META.setBkColor:
      case META.setMapperFlags:
      case META.setStretchBltMode:
      case META.setTextAlign:
      case META.setTextCharExtra:
      case META.setTextColor:
        break;
      case META.setRop2:
        if (word(view, params, end) !== R2_COPY_PEN)
          return null;
        break;
      case META.escape:
        if (word(view, params, end) !== ESCAPE_COMMENT)
          return null;
        break;
      case META.stretchDib: {
        const bitmap = renderStretchDib({
          bytes,
          view,
          params,
          end,
          state,
          maxBytes: MAX_METAFILE_BITMAP_BYTES - bitmapBytes
        });
        if (!bitmap)
          return null;
        bitmapBytes += bitmap.byteLength;
        bitmapCharacters += bitmap.element.length;
        output.push(bitmap.element);
        break;
      }
      case META.setPolyFillMode: {
        const mode = word(view, params, end);
        if (size !== 8 || mode !== POLY_FILL_ALTERNATE && mode !== POLY_FILL_WINDING)
          return null;
        state.fillRule = mode === POLY_FILL_ALTERNATE ? "evenodd" : "nonzero";
        break;
      }
      case META.setWindowOrg:
      case META.setWindowExt:
      case META.setViewportOrg:
      case META.setViewportExt: {
        const y = short(view, params, end);
        const x = short(view, params + 2, end);
        if (size !== 10 || x === undefined || y === undefined)
          return null;
        if (fn === META.setWindowOrg)
          state.origin = { x, y };
        else if (fn === META.setViewportOrg)
          state.viewportOrigin = { x, y };
        else {
          if (x === 0 || y === 0 || Math.abs(x) > MAX_WMF_DIMENSION || Math.abs(y) > MAX_WMF_DIMENSION)
            return null;
          if (fn === META.setWindowExt) {
            state.extent = { x, y };
            state.viewportExtent ??= { x: Math.abs(x), y: Math.abs(y) };
          } else {
            state.viewportExtent = { x, y };
          }
          outputExtent ??= { x: Math.abs(x), y: Math.abs(y) };
        }
        break;
      }
      case META.saveDc:
        if (size !== 6 || stack.length >= MAX_WMF_STATE_DEPTH)
          return null;
        stack.push(cloneState(state));
        break;
      case META.restoreDc: {
        const relative = short(view, params, end);
        if (size !== 8 || relative === undefined || relative >= 0 || -relative > stack.length)
          return null;
        let restored;
        for (let index = 0;index < -relative; index += 1)
          restored = stack.pop();
        if (!restored)
          return null;
        state = restored;
        break;
      }
      case META.createPenIndirect: {
        const style = word(view, params, end);
        const penStyle = (style ?? 0) & 15;
        const width = short(view, params + 2, end);
        const widthY = short(view, params + 4, end);
        const color = dword(view, params + 6, end);
        if (size !== 16 || style === undefined || width === undefined || widthY === undefined || color === undefined || widthY !== 0 || penStyle !== PS_SOLID && penStyle !== PS_NULL)
          return null;
        if (!addObject({
          type: "pen",
          stroke: penStyle === PS_NULL ? null : metafileColorRefToCss(color),
          width: Math.abs(width)
        }))
          return null;
        break;
      }
      case META.createBrushIndirect: {
        const style = word(view, params, end);
        const color = dword(view, params + 2, end);
        const hatch = word(view, params + 6, end);
        if (size !== 14 || style === undefined || color === undefined || hatch === undefined || style !== 0 && style !== 1)
          return null;
        if (!addObject({
          type: "brush",
          fill: style === 1 ? null : metafileColorRefToCss(color)
        }))
          return null;
        break;
      }
      case META.selectObject: {
        const handle = word(view, params, end);
        const object = handle === undefined ? undefined : objects[handle];
        if (size !== 8 || handle === undefined || !object)
          return null;
        if (object.type === "pen")
          state.pen = object;
        else
          state.brush = object;
        break;
      }
      case META.deleteObject: {
        const handle = word(view, params, end);
        const object = handle === undefined ? undefined : objects[handle];
        if (size !== 8 || handle === undefined || !object)
          return null;
        if (state.pen === object)
          state.pen = null;
        if (state.brush === object)
          state.brush = null;
        for (const saved of stack) {
          if (saved.pen === object)
            saved.pen = null;
          if (saved.brush === object)
            saved.brush = null;
        }
        objects[handle] = null;
        break;
      }
      case META.moveTo:
      case META.lineTo: {
        const y = short(view, params, end);
        const x = short(view, params + 2, end);
        if (size !== 10 || x === undefined || y === undefined)
          return null;
        if (fn === META.lineTo) {
          const start = mappedPoint(state, state.current);
          const finish = mappedPoint(state, { x, y });
          const stroke = state.pen?.stroke;
          const strokeWidth = mappedPenWidth(state, state.pen);
          if (!start || !finish || !stroke || strokeWidth === undefined || !append(`<path d="${pathPoint("M", start)} ${pathPoint("L", finish)}" fill="none" stroke="${stroke}" stroke-width="${metafileNumberText(strokeWidth)}"/>`))
            return null;
        }
        state.current = { x, y };
        break;
      }
      case META.polygon:
      case META.polyline: {
        const count = word(view, params, end);
        if (count === undefined || size !== 8 + count * 4 || !addPoints(count))
          return null;
        const commands = [];
        for (let index = 0;index < count; index += 1) {
          const point = readPoint(view, params + 2 + index * 4, end);
          const mapped = point && mappedPoint(state, point);
          if (!mapped)
            return null;
          commands.push(pathPoint(index === 0 ? "M" : "L", mapped));
        }
        if (fn === META.polygon)
          commands.push("Z");
        const attributes = paint(state);
        if (!attributes)
          return null;
        let shapeAttributes = attributes;
        if (fn === META.polyline) {
          const pen = state.pen;
          if (!pen?.stroke)
            return null;
          const strokeWidth = mappedPenWidth(state, pen);
          if (strokeWidth === undefined)
            return null;
          shapeAttributes = `fill="none" stroke="${pen.stroke}" stroke-width="${metafileNumberText(strokeWidth)}"`;
        } else {
          shapeAttributes += ` fill-rule="${state.fillRule}"`;
        }
        if (!append(`<path d="${commands.join(" ")}" ${shapeAttributes}/>`))
          return null;
        break;
      }
      case META.polyPolygon: {
        const polygonCount = word(view, params, end);
        if (polygonCount === undefined || polygonCount === 0)
          return null;
        const pointsStart = params + 2 + polygonCount * 2;
        if (pointsStart > end)
          return null;
        let total = 0;
        const counts = [];
        for (let index = 0;index < polygonCount; index += 1) {
          const count = word(view, params + 2 + index * 2, end);
          if (count === undefined || count < 2)
            return null;
          counts.push(count);
          total += count;
        }
        if (size !== 8 + polygonCount * 2 + total * 4 || !addPoints(total))
          return null;
        const commands = [];
        let consumed = 0;
        for (const count of counts) {
          for (let index = 0;index < count; index += 1) {
            const point = readPoint(view, pointsStart + (consumed + index) * 4, end);
            const mapped = point && mappedPoint(state, point);
            if (!mapped)
              return null;
            commands.push(pathPoint(index === 0 ? "M" : "L", mapped));
          }
          commands.push("Z");
          consumed += count;
        }
        const attributes = paint(state);
        if (!attributes || !append(`<path d="${commands.join(" ")}" ${attributes} fill-rule="${state.fillRule}"/>`))
          return null;
        break;
      }
      case META.rectangle:
      case META.ellipse: {
        const bottom = short(view, params, end);
        const right = short(view, params + 2, end);
        const top = short(view, params + 4, end);
        const left = short(view, params + 6, end);
        const first = left === undefined || top === undefined ? undefined : mappedPoint(state, { x: left, y: top });
        const second = right === undefined || bottom === undefined ? undefined : mappedPoint(state, { x: right, y: bottom });
        const attributes = paint(state);
        if (size !== 14 || !first || !second || !attributes)
          return null;
        const x = Math.min(first.x, second.x);
        const y = Math.min(first.y, second.y);
        const width = Math.abs(second.x - first.x);
        const height = Math.abs(second.y - first.y);
        if (width === 0 || height === 0)
          return null;
        const element = fn === META.rectangle ? `<rect x="${metafileNumberText(x)}" y="${metafileNumberText(y)}" width="${metafileNumberText(width)}" height="${metafileNumberText(height)}" ${attributes}/>` : `<ellipse cx="${metafileNumberText(x + width / 2)}" cy="${metafileNumberText(y + height / 2)}" rx="${metafileNumberText(width / 2)}" ry="${metafileNumberText(height / 2)}" ${attributes}/>`;
        if (!append(element))
          return null;
        break;
      }
      default:
        return null;
    }
    offset = end;
    if (sawEof)
      break;
  }
  if (!sawEof || !outputExtent || output.length === 0)
    return null;
  const width = Math.abs(outputExtent.x);
  const height = Math.abs(outputExtent.y);
  if (width <= 0 || height <= 0 || width > MAX_WMF_DIMENSION || height > MAX_WMF_DIMENSION)
    return null;
  return assembleMetafileSvg({
    width,
    height,
    elements: output,
    maxCharacters: MAX_WMF_OUTPUT_CHARACTERS + bitmapCharacters
  });
}
export {
  renderWmfSvg
};
