// src/docx/metafileSvg.ts
import {
  MAX_METAFILE_BITMAP_BYTES,
  renderMetafileBitmap
} from "./metafileBitmap.js";
import {
  EMF_PLUS_HEADER,
  EMF_PLUS_SIGNATURE,
  renderPlusStream
} from "./metafilePlus.js";
import {
  assembleMetafileSvg,
  metafileColorRefToCss,
  metafileNumberText,
  metafilePenWidth,
  transformMetafilePoint
} from "./metafileSvgShared.js";
var EMF_SIGNATURE = 1179469088;
var MAX_EMF_RECORDS = 1e4;
var MAX_EMF_POINTS = 20000;
var MAX_EMF_DIMENSION = 1e5;
var MAX_EMF_SVG_CHARACTERS = 1e6;
var MAX_EMF_STATE_DEPTH = 256;
var EMR = {
  header: 1,
  setWindowExtEx: 9,
  setWindowOrgEx: 10,
  setViewportExtEx: 11,
  setViewportOrgEx: 12,
  setBrushOrgEx: 13,
  eof: 14,
  setMapperFlags: 16,
  setMapMode: 17,
  setBackgroundMode: 18,
  setPolyFillMode: 19,
  setRop2: 20,
  setStretchBltMode: 21,
  setTextAlign: 22,
  setTextColor: 24,
  setBackgroundColor: 25,
  moveToEx: 27,
  saveDc: 33,
  restoreDc: 34,
  selectObject: 37,
  createPen: 38,
  createBrushIndirect: 39,
  deleteObject: 40,
  setMiterLimit: 58,
  beginPath: 59,
  endPath: 60,
  closeFigure: 61,
  fillPath: 62,
  strokeAndFillPath: 63,
  strokePath: 64,
  selectClipPath: 67,
  comment: 70,
  extSelectClipRgn: 75,
  stretchDibits: 81,
  polyBezierTo16: 88,
  polylineTo16: 89,
  polyPolygon16: 91,
  extCreatePen: 95,
  setIcmMode: 98
};
var MAP_MODE_TEXT = 1;
var MAP_MODE_ANISOTROPIC = 8;
var POLY_FILL_ALTERNATE = 1;
var POLY_FILL_WINDING = 2;
var STOCK_OBJECT_FLAG = 2147483648;
var R2_COPY_PEN = 13;
var RGN_AND = 1;
var RGN_COPY = 5;
var RGN_DATA_HEADER_BYTES = 32;
var RDH_RECTANGLES = 1;
var STRETCH_DIBITS_HEADER_BYTES = 80;
var DEFAULT_MITER_LIMIT = 10;
var MAX_MITER_LIMIT = 1000;
var PS_SOLID = 0;
var PS_NULL = 5;
var PS_STYLE_MASK = 15;
var PS_ENDCAP_MASK = 3840;
var PS_JOIN_MASK = 61440;
var PS_TYPE_MASK = 983040;
var PS_GEOMETRIC = 65536;
var BS_SOLID = 0;
var EMF_PLUS_DUAL_FLAG = 1;
var initialState = () => ({
  mapMode: MAP_MODE_TEXT,
  windowOrigin: { x: 0, y: 0 },
  windowExtent: { x: 1, y: 1 },
  viewportOrigin: { x: 0, y: 0 },
  viewportExtent: { x: 1, y: 1 },
  fillRule: "nonzero",
  brush: null,
  pen: null,
  currentPoint: { x: 0, y: 0 },
  clip: null,
  miterLimit: DEFAULT_MITER_LIMIT
});
var cloneState = (state) => ({
  ...state,
  windowOrigin: { ...state.windowOrigin },
  windowExtent: { ...state.windowExtent },
  viewportOrigin: { ...state.viewportOrigin },
  viewportExtent: { ...state.viewportExtent },
  currentPoint: { ...state.currentPoint }
});
var int16 = (view, offset, end) => offset >= 0 && offset + 2 <= end ? view.getInt16(offset, true) : undefined;
var uint32 = (view, offset, end) => offset >= 0 && offset + 4 <= end ? view.getUint32(offset, true) : undefined;
var int32 = (view, offset, end) => offset >= 0 && offset + 4 <= end ? view.getInt32(offset, true) : undefined;
var stockPen = (color) => ({
  type: "pen",
  stroke: { color, width: 0, cap: "round", join: "round" }
});
var stockObject = (handle) => {
  switch (handle) {
    case 2147483648:
    case 2147483666:
      return { type: "brush", fill: "#ffffff" };
    case 2147483649:
      return { type: "brush", fill: "#c0c0c0" };
    case 2147483650:
      return { type: "brush", fill: "#808080" };
    case 2147483651:
      return { type: "brush", fill: "#404040" };
    case 2147483652:
      return { type: "brush", fill: "#000000" };
    case 2147483653:
      return { type: "brush", fill: null };
    case 2147483654:
      return stockPen("#ffffff");
    case 2147483655:
    case 2147483667:
      return stockPen("#000000");
    case 2147483656:
      return { type: "pen", stroke: null };
    case 2147483658:
    case 2147483659:
    case 2147483660:
    case 2147483661:
    case 2147483662:
    case 2147483664:
    case 2147483665:
      return { type: "font" };
    default:
      return;
  }
};
var commentKeepsEmfComplete = (view, offset, end) => {
  if (uint32(view, offset + 12, end) !== EMF_PLUS_SIGNATURE) {
    return true;
  }
  const firstRecord = uint32(view, offset + 16, end);
  if (firstRecord === undefined) {
    return true;
  }
  const type = firstRecord & 65535;
  const flags = firstRecord >>> 16;
  return type !== EMF_PLUS_HEADER || (flags & EMF_PLUS_DUAL_FLAG) !== 0;
};
var UNIT_EXTENT = { x: 1, y: 1 };
var mappingExtents = (state) => state.mapMode === MAP_MODE_TEXT ? { windowExtent: UNIT_EXTENT, viewportExtent: UNIT_EXTENT } : {
  windowExtent: state.windowExtent,
  viewportExtent: state.viewportExtent
};
var mappedPoint = (state, bounds, x, y) => transformMetafilePoint({
  point: { x, y },
  windowOrigin: state.windowOrigin,
  viewportOrigin: state.viewportOrigin,
  ...mappingExtents(state),
  outputOrigin: { x: bounds.left, y: bounds.top },
  maxCoordinate: MAX_EMF_DIMENSION * 100
});
var pathPoint = (command, point) => `${command}${metafileNumberText(point.x)} ${metafileNumberText(point.y)}`;
var selectGraphicsObject = (state, objects, handle) => {
  const object = handle >= STOCK_OBJECT_FLAG ? stockObject(handle) : objects.get(handle);
  if (!object) {
    return false;
  }
  switch (object.type) {
    case "brush":
      state.brush = object;
      break;
    case "pen":
      state.pen = object;
      break;
    case "font":
      break;
    default:
  }
  return true;
};
var strokeAttributes = (state, stroke) => {
  const width = metafilePenWidth({
    width: stroke.width,
    ...mappingExtents(state),
    axisScale: "average"
  });
  if (width === undefined || width > MAX_EMF_DIMENSION) {
    return;
  }
  const miterLimit = stroke.join === "miter" ? ` stroke-miterlimit="${metafileNumberText(state.miterLimit)}"` : "";
  return `stroke="${stroke.color}" stroke-width="${metafileNumberText(width)}" stroke-linecap="${stroke.cap}" stroke-linejoin="${stroke.join}"${miterLimit}`;
};
var fillAttributes = (state, brush) => brush.fill === null ? null : `fill="${brush.fill}" fill-rule="${state.fillRule}"`;
var lineCap = (style) => {
  switch (style & PS_ENDCAP_MASK) {
    case 0:
      return "round";
    case 256:
      return "square";
    case 512:
      return "butt";
    default:
      return;
  }
};
var lineJoin = (style) => {
  switch (style & PS_JOIN_MASK) {
    case 0:
      return "round";
    case 4096:
      return "bevel";
    case 8192:
      return "miter";
    default:
      return;
  }
};
var readExtPen = (view, offset, end) => {
  const style = uint32(view, offset + 28, end);
  const width = uint32(view, offset + 32, end);
  const brushStyle = uint32(view, offset + 36, end);
  const color = uint32(view, offset + 40, end);
  if (style === undefined || width === undefined || brushStyle === undefined || color === undefined) {
    return;
  }
  if ((style & PS_STYLE_MASK) === PS_NULL) {
    return { type: "pen", stroke: null };
  }
  const penType = style & PS_TYPE_MASK;
  const cap = lineCap(style);
  const join = lineJoin(style);
  if ((style & PS_STYLE_MASK) !== PS_SOLID || (style & ~(PS_STYLE_MASK | PS_ENDCAP_MASK | PS_JOIN_MASK | PS_TYPE_MASK)) !== 0 || penType !== 0 && penType !== PS_GEOMETRIC || penType !== PS_GEOMETRIC && width > 1 || brushStyle !== BS_SOLID || !cap || !join) {
    return;
  }
  return {
    type: "pen",
    stroke: {
      color: metafileColorRefToCss(color),
      width: penType === PS_GEOMETRIC ? width : 0,
      cap,
      join
    }
  };
};
var readPen = (view, offset, end) => {
  const style = uint32(view, offset + 12, end);
  const width = int32(view, offset + 16, end);
  const color = uint32(view, offset + 24, end);
  if (style === PS_NULL) {
    return { type: "pen", stroke: null };
  }
  if (style !== PS_SOLID || width === undefined || width < 0 || color === undefined) {
    return;
  }
  return {
    type: "pen",
    stroke: {
      color: metafileColorRefToCss(color),
      width,
      cap: "round",
      join: "round"
    }
  };
};
var readMiterLimit = (view, offset, end) => {
  const raw = uint32(view, offset + 8, end);
  if (raw === undefined) {
    return;
  }
  const limit = raw <= MAX_MITER_LIMIT ? raw : view.getFloat32(offset + 8, true);
  return limit >= 1 && limit <= MAX_MITER_LIMIT ? limit : undefined;
};
var regionClipShape = ({
  view,
  offset,
  end,
  bounds,
  maxRectangles
}) => {
  const count = uint32(view, offset + 8, end);
  if (uint32(view, offset, end) !== RGN_DATA_HEADER_BYTES || uint32(view, offset + 4, end) !== RDH_RECTANGLES || count === undefined || count === 0 || count > maxRectangles || end - offset !== RGN_DATA_HEADER_BYTES + count * 16) {
    return;
  }
  const limit = MAX_EMF_DIMENSION * 100;
  const commands = [];
  for (let index = 0;index < count; index += 1) {
    const rectangle = offset + RGN_DATA_HEADER_BYTES + index * 16;
    const left = view.getInt32(rectangle, true) - bounds.left;
    const top = view.getInt32(rectangle + 4, true) - bounds.top;
    const right = view.getInt32(rectangle + 8, true) - bounds.left;
    const bottom = view.getInt32(rectangle + 12, true) - bounds.top;
    if (right <= left || bottom <= top || [left, top, right, bottom].some((value) => Math.abs(value) > limit)) {
      return;
    }
    commands.push(`M${left} ${top}H${right}V${bottom}H${left}Z`);
  }
  return {
    shape: `<path d="${commands.join(" ")}"/>`,
    rectangles: count
  };
};
var clipId = (clip) => `emf-clip-${clip.id}`;
var clipElement = (clip) => {
  const parent = clip.parent ? ` clip-path="url(#${clipId(clip.parent)})"` : "";
  return `<clipPath id="${clipId(clip)}"${parent}>${clip.shape}</clipPath>`;
};
var renderStretchDibits = ({
  bytes,
  view,
  offset,
  end,
  state,
  bounds,
  maxBytes
}) => {
  if (end - offset < STRETCH_DIBITS_HEADER_BYTES) {
    return null;
  }
  const x = view.getInt32(offset + 24, true);
  const y = view.getInt32(offset + 28, true);
  const infoStart = offset + view.getUint32(offset + 48, true);
  const infoEnd = infoStart + view.getUint32(offset + 52, true);
  const pixelsStart = offset + view.getUint32(offset + 56, true);
  const pixelsEnd = pixelsStart + view.getUint32(offset + 60, true);
  if (infoEnd > end || pixelsEnd > end) {
    return null;
  }
  const topLeft = mappedPoint(state, bounds, x, y);
  const bottomRight = mappedPoint(state, bounds, x + view.getInt32(offset + 72, true), y + view.getInt32(offset + 76, true));
  if (!topLeft || !bottomRight) {
    return null;
  }
  return renderMetafileBitmap({
    info: bytes.subarray(infoStart, infoEnd),
    pixels: bytes.subarray(pixelsStart, pixelsEnd),
    colorUsage: view.getUint32(offset + 64, true),
    rasterOperation: view.getUint32(offset + 68, true),
    source: {
      x: view.getInt32(offset + 32, true),
      y: view.getInt32(offset + 36, true),
      width: view.getInt32(offset + 40, true),
      height: view.getInt32(offset + 44, true)
    },
    topLeft,
    bottomRight,
    maxBytes
  });
};
function renderEmfSvg(data) {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  if (bytes.byteLength < 88) {
    return null;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const headerType = uint32(view, 0, bytes.byteLength);
  const headerSize = uint32(view, 4, bytes.byteLength);
  const signature = uint32(view, 40, bytes.byteLength);
  const declaredBytes = uint32(view, 48, bytes.byteLength);
  const declaredRecords = uint32(view, 52, bytes.byteLength);
  const left = int32(view, 8, bytes.byteLength);
  const top = int32(view, 12, bytes.byteLength);
  const right = int32(view, 16, bytes.byteLength);
  const bottom = int32(view, 20, bytes.byteLength);
  if (headerType !== EMR.header || headerSize === undefined || headerSize < 88 || headerSize % 4 !== 0 || headerSize > bytes.byteLength || signature !== EMF_SIGNATURE || declaredBytes !== bytes.byteLength || declaredRecords === undefined || declaredRecords < 2 || declaredRecords > MAX_EMF_RECORDS || left === undefined || top === undefined || right === undefined || bottom === undefined) {
    return null;
  }
  const width = right - left;
  const height = bottom - top;
  if (width <= 0 || height <= 0 || width > MAX_EMF_DIMENSION || height > MAX_EMF_DIMENSION) {
    return null;
  }
  const bounds = { left, top, width, height };
  const objects = new Map;
  const stack = [];
  let state = initialState();
  let offset = headerSize;
  let recordCount = 1;
  let pointCount = 0;
  let pathState = { type: "idle" };
  const rendered = [];
  let bitmapBytes = 0;
  let bitmapCharacters = 0;
  const comments = [];
  let requiresPlus = false;
  let sawEof = false;
  let clipCount = 0;
  const usedClips = new Set;
  const draw = (element) => {
    const { clip } = state;
    if (!clip) {
      rendered.push(element);
      return;
    }
    for (let used = clip;used && !usedClips.has(used); used = used.parent) {
      usedClips.add(used);
    }
    rendered.push(`<g clip-path="url(#${clipId(clip)})">${element}</g>`);
  };
  const selectClip = (shape, mode) => {
    const parent = mode === RGN_AND ? state.clip : null;
    const depth = (parent?.depth ?? 0) + 1;
    if (depth > MAX_EMF_STATE_DEPTH) {
      return false;
    }
    state.clip = { id: clipCount, shape, parent, depth };
    clipCount += 1;
    return true;
  };
  const takeCompletedPath = (recordType) => {
    switch (pathState.type) {
      case "completed": {
        const { commands } = pathState;
        if (recordType === EMR.strokeAndFillPath) {
          for (const [index, command] of commands.entries()) {
            const next = commands.at(index + 1);
            if ((next === undefined || next.startsWith("M")) && (command.startsWith("L") || command.startsWith("C"))) {
              commands[index] = command + " Z";
            }
          }
        }
        const pathData = commands.join(" ");
        pathState = { type: "idle" };
        return pathData;
      }
      case "idle":
      case "building":
        return;
      default:
        return;
    }
  };
  while (offset + 8 <= bytes.byteLength && recordCount < MAX_EMF_RECORDS) {
    const type = uint32(view, offset, bytes.byteLength);
    const size = uint32(view, offset + 4, bytes.byteLength);
    if (type === undefined || size === undefined || size < 8 || size % 4 !== 0 || size > bytes.byteLength - offset) {
      return null;
    }
    const end = offset + size;
    recordCount += 1;
    switch (type) {
      case EMR.eof:
        if (size !== 20 || end !== bytes.byteLength || recordCount !== declaredRecords) {
          return null;
        }
        sawEof = true;
        break;
      case EMR.setMapMode: {
        const mode = int32(view, offset + 8, end);
        if (size !== 12 || mode !== MAP_MODE_TEXT && mode !== MAP_MODE_ANISOTROPIC) {
          return null;
        }
        state.mapMode = mode;
        break;
      }
      case EMR.setBackgroundMode:
      case EMR.setBackgroundColor:
      case EMR.setBrushOrgEx:
      case EMR.setIcmMode:
      case EMR.setMapperFlags:
      case EMR.setStretchBltMode:
      case EMR.setTextAlign:
      case EMR.setTextColor:
        break;
      case EMR.setMiterLimit: {
        const limit = readMiterLimit(view, offset, end);
        if (size !== 12 || limit === undefined) {
          return null;
        }
        state.miterLimit = limit;
        break;
      }
      case EMR.setRop2:
        if (uint32(view, offset + 8, end) !== R2_COPY_PEN) {
          return null;
        }
        break;
      case EMR.extSelectClipRgn: {
        const dataBytes = uint32(view, offset + 8, end);
        const mode = uint32(view, offset + 12, end);
        if (dataBytes === undefined || mode === undefined || dataBytes > size - 16) {
          return null;
        }
        if (dataBytes === 0) {
          if (mode !== RGN_COPY) {
            return null;
          }
          state.clip = null;
          break;
        }
        if (mode !== RGN_COPY && mode !== RGN_AND) {
          return null;
        }
        const region = regionClipShape({
          view,
          offset: offset + 16,
          end: offset + 16 + dataBytes,
          bounds,
          maxRectangles: Math.floor((MAX_EMF_POINTS - pointCount) / 4)
        });
        if (!region || !selectClip(region.shape, mode)) {
          return null;
        }
        pointCount += region.rectangles * 4;
        break;
      }
      case EMR.selectClipPath: {
        const mode = uint32(view, offset + 8, end);
        if (size !== 12 || mode !== RGN_COPY && mode !== RGN_AND) {
          return null;
        }
        const pathData = takeCompletedPath(type);
        if (pathData === undefined || !selectClip(`<path d="${pathData}" clip-rule="${state.fillRule}"/>`, mode)) {
          return null;
        }
        break;
      }
      case EMR.comment:
        requiresPlus ||= !commentKeepsEmfComplete(view, offset, end);
        comments.push(new DataView(view.buffer, view.byteOffset + offset, size));
        break;
      case EMR.stretchDibits: {
        const bitmap = renderStretchDibits({
          bytes,
          view,
          offset,
          end,
          state,
          bounds,
          maxBytes: MAX_METAFILE_BITMAP_BYTES - bitmapBytes
        });
        if (!bitmap) {
          return null;
        }
        bitmapBytes += bitmap.byteLength;
        bitmapCharacters += bitmap.element.length;
        draw(bitmap.element);
        break;
      }
      case EMR.setPolyFillMode: {
        const mode = uint32(view, offset + 8, end);
        if (size !== 12 || mode !== POLY_FILL_ALTERNATE && mode !== POLY_FILL_WINDING) {
          return null;
        }
        state.fillRule = mode === POLY_FILL_ALTERNATE ? "evenodd" : "nonzero";
        break;
      }
      case EMR.setWindowOrgEx:
      case EMR.setWindowExtEx:
      case EMR.setViewportOrgEx:
      case EMR.setViewportExtEx: {
        const x = int32(view, offset + 8, end);
        const y = int32(view, offset + 12, end);
        if (size !== 16 || x === undefined || y === undefined) {
          return null;
        }
        if (type === EMR.setWindowOrgEx) {
          state.windowOrigin = { x, y };
        } else if (type === EMR.setWindowExtEx) {
          if (state.mapMode === MAP_MODE_ANISOTROPIC) {
            if (x === 0 || y === 0) {
              return null;
            }
            state.windowExtent = { x, y };
          }
        } else if (type === EMR.setViewportOrgEx) {
          state.viewportOrigin = { x, y };
        } else if (state.mapMode === MAP_MODE_ANISOTROPIC) {
          if (x === 0 || y === 0) {
            return null;
          }
          state.viewportExtent = { x, y };
        }
        break;
      }
      case EMR.saveDc:
        if (size !== 8 || stack.length >= MAX_EMF_STATE_DEPTH) {
          return null;
        }
        stack.push(cloneState(state));
        break;
      case EMR.restoreDc: {
        const relative = int32(view, offset + 8, end);
        if (size !== 12 || relative === undefined || relative >= 0 || -relative > stack.length) {
          return null;
        }
        let restored;
        for (let index = 0;index < -relative; index += 1) {
          restored = stack.pop();
        }
        if (!restored) {
          return null;
        }
        state = restored;
        break;
      }
      case EMR.createBrushIndirect: {
        const handle = uint32(view, offset + 8, end);
        const style = uint32(view, offset + 12, end);
        const color = uint32(view, offset + 16, end);
        if (size !== 24 || handle === undefined || handle >= STOCK_OBJECT_FLAG || objects.has(handle) || style === undefined || color === undefined) {
          return null;
        }
        if (style !== 0 && style !== 1) {
          return null;
        }
        objects.set(handle, {
          type: "brush",
          fill: style === 1 ? null : metafileColorRefToCss(color)
        });
        break;
      }
      case EMR.extCreatePen:
      case EMR.createPen: {
        const handle = uint32(view, offset + 8, end);
        const pen = type === EMR.createPen ? size === 28 && readPen(view, offset, end) : (size === 52 || size === 56) && uint32(view, offset + 16, end) === 0 && uint32(view, offset + 24, end) === 0 && uint32(view, offset + 48, end) === 0 && readExtPen(view, offset, end);
        if (!pen || handle === undefined || handle >= STOCK_OBJECT_FLAG || objects.has(handle)) {
          return null;
        }
        objects.set(handle, pen);
        break;
      }
      case EMR.selectObject: {
        const handle = uint32(view, offset + 8, end);
        if (size !== 12 || handle === undefined || !selectGraphicsObject(state, objects, handle)) {
          return null;
        }
        break;
      }
      case EMR.deleteObject: {
        const handle = uint32(view, offset + 8, end);
        if (size !== 12 || handle === undefined) {
          return null;
        }
        const object = objects.get(handle);
        if (object === state.brush) {
          state.brush = null;
        } else if (object === state.pen) {
          state.pen = null;
        }
        for (const savedState of stack) {
          if (object === savedState.brush) {
            savedState.brush = null;
          } else if (object === savedState.pen) {
            savedState.pen = null;
          }
        }
        objects.delete(handle);
        break;
      }
      case EMR.beginPath: {
        if (size !== 8) {
          return null;
        }
        switch (pathState.type) {
          case "idle":
            pathState = { type: "building", commands: [] };
            break;
          case "building":
          case "completed":
            return null;
          default:
        }
        break;
      }
      case EMR.moveToEx: {
        const x = int32(view, offset + 8, end);
        const y = int32(view, offset + 12, end);
        if (size !== 16 || x === undefined || y === undefined) {
          return null;
        }
        state.currentPoint = { x, y };
        switch (pathState.type) {
          case "idle":
          case "completed":
            break;
          case "building": {
            const mapped = mappedPoint(state, bounds, x, y);
            if (!mapped) {
              return null;
            }
            pathState.commands.push(pathPoint("M", mapped));
            break;
          }
          default:
        }
        break;
      }
      case EMR.polyBezierTo16:
      case EMR.polylineTo16: {
        const segmentPoints = type === EMR.polyBezierTo16 ? 3 : 1;
        let commands;
        switch (pathState.type) {
          case "building":
            commands = pathState.commands;
            break;
          case "idle":
          case "completed":
            return null;
          default:
            return null;
        }
        const count = uint32(view, offset + 24, end);
        if (count === undefined || count === 0 || count % segmentPoints !== 0 || count > MAX_EMF_POINTS - pointCount || size !== 28 + count * 4) {
          return null;
        }
        pointCount += count;
        if (commands.length === 0) {
          const mapped = mappedPoint(state, bounds, state.currentPoint.x, state.currentPoint.y);
          if (!mapped) {
            return null;
          }
          commands.push(pathPoint("M", mapped));
        }
        const segment = [];
        for (let index = 0;index < count; index += 1) {
          const pointOffset = offset + 28 + index * 4;
          const x = int16(view, pointOffset, end);
          const y = int16(view, pointOffset + 2, end);
          if (x === undefined || y === undefined) {
            return null;
          }
          const mapped = mappedPoint(state, bounds, x, y);
          if (!mapped) {
            return null;
          }
          segment.push(`${metafileNumberText(mapped.x)} ${metafileNumberText(mapped.y)}`);
          state.currentPoint = { x, y };
          if (segment.length === segmentPoints) {
            commands.push(`${segmentPoints === 3 ? "C" : "L"}${segment.join(" ")}`);
            segment.length = 0;
          }
        }
        break;
      }
      case EMR.polyPolygon16: {
        const polygonCount = uint32(view, offset + 24, end);
        const totalPoints = uint32(view, offset + 28, end);
        if (polygonCount === undefined || totalPoints === undefined || polygonCount === 0 || totalPoints === 0 || polygonCount > totalPoints || totalPoints > MAX_EMF_POINTS - pointCount || polygonCount > Math.floor((end - (offset + 32)) / 4)) {
          return null;
        }
        const pointsOffset = offset + 32 + polygonCount * 4;
        if (size !== 32 + polygonCount * 4 + totalPoints * 4) {
          return null;
        }
        pointCount += totalPoints;
        let consumedPoints = 0;
        const polygonPath = [];
        for (let polygonIndex = 0;polygonIndex < polygonCount; polygonIndex += 1) {
          const count = uint32(view, offset + 32 + polygonIndex * 4, end);
          if (count === undefined || count < 2 || count > totalPoints - consumedPoints) {
            return null;
          }
          for (let index = 0;index < count; index += 1) {
            const pointOffset = pointsOffset + (consumedPoints + index) * 4;
            const x = int16(view, pointOffset, end);
            const y = int16(view, pointOffset + 2, end);
            if (x === undefined || y === undefined) {
              return null;
            }
            const mapped = mappedPoint(state, bounds, x, y);
            if (!mapped) {
              return null;
            }
            polygonPath.push(pathPoint(index === 0 ? "M" : "L", mapped));
          }
          polygonPath.push("Z");
          consumedPoints += count;
        }
        if (consumedPoints !== totalPoints) {
          return null;
        }
        switch (pathState.type) {
          case "building":
            pathState.commands.push(...polygonPath);
            break;
          case "idle":
          case "completed": {
            const fill = state.brush && fillAttributes(state, state.brush);
            const stroke = state.pen?.stroke ? strokeAttributes(state, state.pen.stroke) : null;
            if (!fill || stroke === undefined) {
              return null;
            }
            draw(`<path d="${polygonPath.join(" ")}" ${fill}${stroke === null ? "" : ` ${stroke}`}/>`);
            break;
          }
          default:
        }
        break;
      }
      case EMR.closeFigure: {
        if (size !== 8) {
          return null;
        }
        switch (pathState.type) {
          case "building":
            pathState.commands.push("Z");
            break;
          case "idle":
          case "completed":
            return null;
          default:
        }
        break;
      }
      case EMR.endPath: {
        if (size !== 8) {
          return null;
        }
        switch (pathState.type) {
          case "building":
            if (pathState.commands.length === 0) {
              return null;
            }
            pathState = { type: "completed", commands: pathState.commands };
            break;
          case "idle":
          case "completed":
            return null;
          default:
        }
        break;
      }
      case EMR.fillPath:
      case EMR.strokePath:
      case EMR.strokeAndFillPath: {
        const { brush, pen } = state;
        const fills = type !== EMR.strokePath;
        const strokes = type !== EMR.fillPath;
        if (size !== 24 || fills && !brush || strokes && !pen) {
          return null;
        }
        const fill = fills && brush ? fillAttributes(state, brush) : null;
        const stroke = strokes && pen?.stroke ? strokeAttributes(state, pen.stroke) : null;
        const pathData = takeCompletedPath(type);
        if (pathData === undefined || stroke === undefined) {
          return null;
        }
        if (fill !== null || stroke !== null) {
          draw(`<path d="${pathData}" ${fill ?? 'fill="none"'}${stroke === null ? "" : ` ${stroke}`}/>`);
        }
        break;
      }
      default:
        return null;
    }
    offset = end;
    if (sawEof) {
      break;
    }
  }
  if (!sawEof || offset !== bytes.byteLength || recordCount !== declaredRecords) {
    return null;
  }
  if (comments.length === recordCount - 2) {
    const elements = renderPlusStream({
      comments,
      origin: bounds,
      maxCoordinate: MAX_EMF_DIMENSION * 100,
      maxShapes: MAX_EMF_POINTS / 4,
      maxRecords: MAX_EMF_RECORDS
    });
    return elements ? assembleMetafileSvg({
      width,
      height,
      elements,
      maxCharacters: MAX_EMF_SVG_CHARACTERS
    }) : null;
  }
  if (requiresPlus || rendered.length === 0)
    return null;
  switch (pathState.type) {
    case "idle":
      break;
    case "building":
    case "completed":
      return null;
    default:
  }
  const clipDefinitions = [...usedClips].toSorted((first, second) => first.id - second.id).map(clipElement);
  return assembleMetafileSvg({
    width,
    height,
    elements: clipDefinitions.length === 0 ? rendered : [`<defs>${clipDefinitions.join("")}</defs>`, ...rendered],
    maxCharacters: MAX_EMF_SVG_CHARACTERS + bitmapCharacters
  });
}
export {
  renderEmfSvg
};
