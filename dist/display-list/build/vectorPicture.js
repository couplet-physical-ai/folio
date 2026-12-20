// src/display-list/build/vectorPicture.ts
import { Result, TaggedError } from "better-result";
import {
  getAttributes,
  getChildElements,
  getLocalName,
  getTextContent,
  parseXmlDocument
} from "../../docx/xmlParser.js";
import { pxToPt } from "../../layout-engine/measure/measureHelpers.js";
import { directionOf } from "../../shaping/placeRun.js";
import { buildGlyphs, glyphRunText } from "./glyphs.js";
var VectorPictureErrorBase = TaggedError("VectorPictureError");

class VectorPictureError extends VectorPictureErrorBase {
}
var refuse = (message) => {
  throw new VectorPictureError({ message });
};
var MAX_PICTURE_COMMANDS = 400000;
var MIN_VIEW_BOX_SIDE = 0.000001;
var PICTURE_SIDE_PX = 1000;
var MIN_PICTURE_SIDE_PX = 0.01;
var MAX_COORDINATE_PX = 1e7;
var CIRCLE_CURVE_FACTOR = 0.5523;
var IDENTITY = [1, 0, 0, 1, 0, 0];
var composeMatrix = (outer, inner) => [
  outer[0] * inner[0] + outer[2] * inner[1],
  outer[1] * inner[0] + outer[3] * inner[1],
  outer[0] * inner[2] + outer[2] * inner[3],
  outer[1] * inner[2] + outer[3] * inner[3],
  outer[0] * inner[4] + outer[2] * inner[5] + outer[4],
  outer[1] * inner[4] + outer[3] * inner[5] + outer[5]
];
var mapPoint = ([a, b, c, d, e, f], x, y) => ({ xPx: a * x + c * y + e, yPx: b * x + d * y + f });
var scaleOf = ([a, b, c, d]) => Math.sqrt(Math.abs(a * d - b * c));
var keepsProportions = ([a, b, c, d]) => {
  const tolerance = 0.000001 * (a * a + b * b + c * c + d * d);
  return Math.abs(a * c + b * d) <= tolerance && Math.abs(a * a + b * b - c * c - d * d) <= tolerance;
};
var NUMBER_SOURCE = String.raw`[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?`;
var NUMBER_PATTERN = new RegExp(`^${NUMBER_SOURCE}$`, "iu");
var MAX_SVG_NUMBER = 10000000000;
var numberIn = (raw) => {
  const value = NUMBER_PATTERN.test(raw) ? Number(raw) : Number.NaN;
  return Math.abs(value) <= MAX_SVG_NUMBER ? value : refuse("an SVG length that is not a plain number");
};
var numbersIn = (raw) => raw.trim().split(/[\s,]+/u).filter((part) => part !== "").map(numberIn);
var CSS_COLORS = new Map([
  ["aqua", "00ffff"],
  ["black", "000000"],
  ["blue", "0000ff"],
  ["fuchsia", "ff00ff"],
  ["gray", "808080"],
  ["green", "008000"],
  ["grey", "808080"],
  ["lime", "00ff00"],
  ["maroon", "800000"],
  ["navy", "000080"],
  ["olive", "808000"],
  ["purple", "800080"],
  ["red", "ff0000"],
  ["silver", "c0c0c0"],
  ["teal", "008080"],
  ["white", "ffffff"],
  ["yellow", "ffff00"]
]);
var colorIn = (raw) => {
  const name = raw.trim().toLowerCase();
  if (name === "none") {
    return;
  }
  const hex = CSS_COLORS.get(name) ?? /^#([0-9a-f]+)$/u.exec(name)?.at(1);
  const digits = hex?.length === 3 ? [...hex].map((digit) => digit + digit).join("") : hex;
  if (digits?.length !== 6) {
    return refuse(`the SVG colour ${raw} is not supported`);
  }
  const channels = Number.parseInt(digits, 16);
  return {
    r: channels >> 16,
    g: channels >> 8 & 255,
    b: channels & 255,
    a: 1
  };
};
var TRANSFORM_PATTERN = /\s*([a-z]+)\s*\(([^()]*)\)\s*,?/iuy;
var transformStep = (name, values) => {
  const [p = 0, q, r, s, t, u] = values;
  if (values.length === 0) {
    return refuse(`the SVG transform ${name} has no values`);
  }
  if (name === "translate" && values.length <= 2) {
    return [1, 0, 0, 1, p, q ?? 0];
  }
  if (name === "scale" && values.length <= 2) {
    return [p, 0, 0, q ?? p, 0, 0];
  }
  if (name === "rotate" && (values.length === 1 || values.length === 3)) {
    const radians = p * Math.PI / 180;
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    const x = q ?? 0;
    const y = r ?? 0;
    return [cos, sin, -sin, cos, x - cos * x + sin * y, y - sin * x - cos * y];
  }
  if (name === "matrix" && values.length === 6 && q !== undefined && r !== undefined && s !== undefined && t !== undefined && u !== undefined) {
    return [p, q, r, s, t, u];
  }
  return refuse(`the SVG transform ${name} is not supported`);
};
var transformIn = (raw) => {
  let matrix = IDENTITY;
  let offset = 0;
  const text = raw?.trim() ?? "";
  while (offset < text.length) {
    TRANSFORM_PATTERN.lastIndex = offset;
    const match = TRANSFORM_PATTERN.exec(text);
    const name = match?.at(1);
    const values = match?.at(2);
    if (name === undefined || values === undefined) {
      return refuse(`the SVG transform ${text} cannot be read`);
    }
    matrix = composeMatrix(matrix, transformStep(name, numbersIn(values)));
    offset = TRANSFORM_PATTERN.lastIndex;
  }
  return matrix;
};
var INITIAL_PAINT = {
  fill: { r: 0, g: 0, b: 0, a: 1 },
  fillRule: "nonzero",
  clipRule: "nonzero",
  stroke: undefined,
  strokeWidth: 1,
  cap: "butt",
  join: "miter",
  miterLimit: 4
};
var oneOf = (raw, allowed) => allowed.find((value) => value === raw) ?? refuse(`the SVG value ${raw} is not supported`);
var FILL_RULES = ["nonzero", "evenodd"];
var LINE_CAPS = ["butt", "round", "square"];
var LINE_JOINS = ["miter", "round", "bevel"];
var paintAttributes = {
  fill: (raw) => ({ fill: colorIn(raw) }),
  "fill-rule": (raw) => ({ fillRule: oneOf(raw, FILL_RULES) }),
  "clip-rule": (raw) => ({ clipRule: oneOf(raw, FILL_RULES) }),
  stroke: (raw) => ({ stroke: colorIn(raw) }),
  "stroke-width": (raw) => ({ strokeWidth: numberIn(raw) }),
  "stroke-linecap": (raw) => ({ cap: oneOf(raw, LINE_CAPS) }),
  "stroke-linejoin": (raw) => ({ join: oneOf(raw, LINE_JOINS) }),
  "stroke-miterlimit": (raw) => {
    const miterLimit = numberIn(raw);
    return miterLimit >= 1 ? { miterLimit } : refuse(`the SVG miter limit ${raw} is below 1`);
  }
};
var ELEMENT_ATTRIBUTES = {
  svg: ["viewBox", "width", "height"],
  g: [],
  defs: [],
  clipPath: [],
  path: ["d"],
  rect: ["x", "y", "width", "height", "rx"],
  ellipse: ["cx", "cy", "rx", "ry"],
  line: ["x1", "y1", "x2", "y2"],
  image: ["x", "y", "width", "height", "href", "preserveAspectRatio"],
  text: ["x", "y", "font-family", "font-size"]
};
var SHARED_ATTRIBUTES = new Set([
  "id",
  "transform",
  "clip-path"
]);
var isUnpainted = (name) => name === "xmlns" || name.startsWith("xmlns:") || name.startsWith("data-");
var checkedAttributes = (element, name) => {
  const allowed = ELEMENT_ATTRIBUTES[name] ?? refuse(`the SVG element ${name} is not supported`);
  const attributes = getAttributes(element);
  for (const attribute of Object.keys(attributes)) {
    if (!allowed.includes(attribute) && !SHARED_ATTRIBUTES.has(attribute) && !Object.hasOwn(paintAttributes, attribute) && !isUnpainted(attribute)) {
      refuse(`the SVG attribute ${attribute} is not supported`);
    }
  }
  return attributes;
};
var paintOf = (attributes, inherited) => {
  const own = Object.entries(paintAttributes).flatMap(([name, read]) => {
    const raw = attributes[name];
    return raw === undefined ? [] : [read(raw)];
  });
  return Object.assign({}, inherited, ...own);
};
var moveTo = (point) => ({ op: "M", ...point });
var lineTo = (point) => ({ op: "L", ...point });
var curveTo = (control1, control2, end) => ({
  op: "C",
  x1Px: control1.xPx,
  y1Px: control1.yPx,
  x2Px: control2.xPx,
  y2Px: control2.yPx,
  ...end
});
var CLOSE = { op: "Z" };
var PATH_TOKEN_PATTERN = new RegExp(String.raw`[\s,]*(?:([MLHVCQZ])|(${NUMBER_SOURCE}))[\s,]*`, "iuy");
var PATH_ARGUMENTS = new Map([
  ["M", 2],
  ["L", 2],
  ["H", 1],
  ["V", 1],
  ["C", 6],
  ["Q", 4]
]);
var pathCommands = (data, matrix) => {
  const tokens = [];
  let offset = 0;
  while (offset < data.length) {
    PATH_TOKEN_PATTERN.lastIndex = offset;
    const match = PATH_TOKEN_PATTERN.exec(data);
    if (match === null) {
      return refuse("the SVG path data cannot be read");
    }
    tokens.push(match[1] ?? Number(match[2]));
    offset = PATH_TOKEN_PATTERN.lastIndex;
  }
  if (tokens.length > 0 && tokens[0] !== "M") {
    return refuse("SVG path data that does not start with a move");
  }
  const commands = [];
  let command = "";
  let x = 0;
  let y = 0;
  let startX = 0;
  let startY = 0;
  let index = 0;
  while (index < tokens.length) {
    const token = tokens[index];
    if (typeof token === "string") {
      command = token;
      index += 1;
      if (command === "Z") {
        commands.push(CLOSE);
        x = startX;
        y = startY;
        continue;
      }
    }
    const count = PATH_ARGUMENTS.get(command);
    const values = tokens.slice(index, index + (count ?? 0)).filter((value) => typeof value === "number");
    if (count === undefined || values.length !== count) {
      return refuse(`the SVG path command ${command} is not supported`);
    }
    index += count;
    const [p = 0, q = 0, r = 0, s = 0, t = 0, u = 0] = values;
    switch (command) {
      case "M":
        [x, y] = [p, q];
        [startX, startY] = [p, q];
        commands.push(moveTo(mapPoint(matrix, x, y)));
        command = "L";
        break;
      case "L":
        [x, y] = [p, q];
        commands.push(lineTo(mapPoint(matrix, x, y)));
        break;
      case "H":
        x = p;
        commands.push(lineTo(mapPoint(matrix, x, y)));
        break;
      case "V":
        y = p;
        commands.push(lineTo(mapPoint(matrix, x, y)));
        break;
      case "C":
        commands.push(curveTo(mapPoint(matrix, p, q), mapPoint(matrix, r, s), mapPoint(matrix, t, u)));
        [x, y] = [t, u];
        break;
      default:
        commands.push(curveTo(mapPoint(matrix, x + 2 * (p - x) / 3, y + 2 * (q - y) / 3), mapPoint(matrix, r + 2 * (p - r) / 3, s + 2 * (q - s) / 3), mapPoint(matrix, r, s)));
        [x, y] = [r, s];
    }
  }
  return commands;
};
var roundedBoxCommands = ({ left, top, right, bottom, rx, ry }, matrix) => {
  const at = (x, y) => mapPoint(matrix, x, y);
  if (rx === 0 || ry === 0) {
    return [
      moveTo(at(left, top)),
      lineTo(at(right, top)),
      lineTo(at(right, bottom)),
      lineTo(at(left, bottom)),
      CLOSE
    ];
  }
  const dx = rx * (1 - CIRCLE_CURVE_FACTOR);
  const dy = ry * (1 - CIRCLE_CURVE_FACTOR);
  return [
    moveTo(at(left + rx, top)),
    lineTo(at(right - rx, top)),
    curveTo(at(right - dx, top), at(right, top + dy), at(right, top + ry)),
    lineTo(at(right, bottom - ry)),
    curveTo(at(right, bottom - dy), at(right - dx, bottom), at(right - rx, bottom)),
    lineTo(at(left + rx, bottom)),
    curveTo(at(left + dx, bottom), at(left, bottom - dy), at(left, bottom - ry)),
    lineTo(at(left, top + ry)),
    curveTo(at(left, top + dy), at(left + dx, top), at(left + rx, top)),
    CLOSE
  ];
};
var SHAPES = ["path", "rect", "ellipse", "line"];
var shapeCommands = (shape, attributes, matrix) => {
  const length = (name) => numberIn(attributes[name] ?? "0");
  switch (shape) {
    case "path":
      return pathCommands(attributes["d"] ?? "", matrix);
    case "line":
      return [
        moveTo(mapPoint(matrix, length("x1"), length("y1"))),
        lineTo(mapPoint(matrix, length("x2"), length("y2")))
      ];
    case "rect": {
      const width = length("width");
      const height = length("height");
      const radius = Math.max(0, length("rx"));
      return width <= 0 || height <= 0 ? [] : roundedBoxCommands({
        left: length("x"),
        top: length("y"),
        right: length("x") + width,
        bottom: length("y") + height,
        rx: Math.min(radius, width / 2),
        ry: Math.min(radius, height / 2)
      }, matrix);
    }
    case "ellipse": {
      const rx = length("rx");
      const ry = length("ry");
      return rx <= 0 || ry <= 0 ? [] : roundedBoxCommands({
        left: length("cx") - rx,
        top: length("cy") - ry,
        right: length("cx") + rx,
        bottom: length("cy") + ry,
        rx,
        ry
      }, matrix);
    }
    default:
      return refuse(`the SVG element ${String(shape)} is not supported`);
  }
};
var CLIP_REFERENCE_PATTERN = /^url\(#([^()]+)\)$/u;
var collectClipPaths = (element, into) => {
  for (const child of getChildElements(element)) {
    if (getLocalName(child.name) === "clipPath") {
      into.set(getAttributes(child)["id"] ?? "", child);
    } else {
      collectClipPaths(child, into);
    }
  }
};
var hasOwnText = ({ elements = [] }) => elements.some(({ text, cdata }) => String(text ?? cdata ?? "").trim() !== "");
var clipShapeOf = (definition) => {
  const [child, ...others] = getChildElements(definition);
  const shape = SHAPES.find((name) => name === getLocalName(child?.name));
  if (child === undefined || shape === undefined || others.length > 0 || getChildElements(child).length > 0) {
    return refuse("an SVG clip path that is not one shape");
  }
  return { child, shape };
};

class PictureReader {
  marks = [];
  omissions = new Set;
  commandCount = 0;
  clipPaths;
  fonts;
  images;
  constructor({
    clipPaths,
    fonts,
    images
  }) {
    this.clipPaths = clipPaths;
    this.fonts = fonts;
    this.images = images;
  }
  spend(commands) {
    this.commandCount += commands;
    if (this.commandCount > MAX_PICTURE_COMMANDS) {
      refuse("the SVG holds more than one picture may draw");
    }
  }
  push(mark) {
    this.spend(1);
    for (const clip of mark.clips) {
      this.spend(clip.commands.length);
    }
    if (!isWithinReach(mark)) {
      refuse("an SVG shape lies too far outside its picture");
    }
    this.marks.push(mark);
  }
  clipsFor(reference, matrix) {
    return reference === undefined ? [] : this.clipChain(this.clipNamed(reference), matrix);
  }
  clipNamed(reference) {
    const id = CLIP_REFERENCE_PATTERN.exec(reference)?.at(1);
    return (id === undefined ? undefined : this.clipPaths.get(id)) ?? refuse(`the SVG clip path ${reference} cannot be found`);
  }
  clipChain(first, matrix) {
    const clips = [];
    let definition = first;
    let space = matrix;
    while (definition !== undefined) {
      const own = this.clipOf(definition, space);
      this.spend(own.clip.commands.length + 1);
      clips.unshift(own.clip);
      if (clips.length > this.clipPaths.size) {
        return refuse("an SVG clip path that names itself");
      }
      space = own.space;
      definition = own.next;
    }
    return clips;
  }
  clipOf(definition, outer) {
    const attributes = checkedAttributes(definition, "clipPath");
    const { child, shape } = clipShapeOf(definition);
    const shapeAttributes = checkedAttributes(child, shape);
    if (shapeAttributes["clip-path"] !== undefined) {
      return refuse("an SVG clip path whose shape is clipped itself");
    }
    const space = composeMatrix(outer, transformIn(attributes["transform"]));
    const commands = shapeCommands(shape, shapeAttributes, composeMatrix(space, transformIn(shapeAttributes["transform"])));
    const next = attributes["clip-path"];
    return {
      clip: {
        commands,
        rule: paintOf(shapeAttributes, paintOf(attributes, INITIAL_PAINT)).clipRule
      },
      space,
      next: next === undefined ? undefined : this.clipNamed(next)
    };
  }
  scopeOf(attributes, outer) {
    const matrix = composeMatrix(outer.matrix, transformIn(attributes["transform"]));
    const own = this.clipsFor(attributes["clip-path"], matrix);
    return {
      matrix,
      clips: own.length === 0 ? outer.clips : [...outer.clips, ...own],
      paint: paintOf(attributes, outer.paint)
    };
  }
  readChildren(container, scope) {
    for (const child of getChildElements(container)) {
      this.readElement(child, scope);
    }
  }
  readElement(element, outer) {
    const name = getLocalName(element.name);
    const attributes = checkedAttributes(element, name);
    if (name === "defs" || name === "clipPath") {
      const definitions = name === "defs" ? getChildElements(element) : [element];
      for (const definition of definitions) {
        if (getLocalName(definition.name) !== "clipPath") {
          refuse("an SVG definition that is not a clip path");
        }
        this.spend(this.clipOf(definition, outer.matrix).clip.commands.length + 1);
      }
      return;
    }
    const scope = this.scopeOf(attributes, outer);
    const shape = SHAPES.find((candidate) => candidate === name);
    if (name !== "g" && name !== "text" && getChildElements(element).length > 0) {
      refuse(`an SVG ${name} that holds other elements`);
    }
    if (shape !== undefined) {
      this.readShape(shape, attributes, scope);
    } else if (name === "g") {
      this.readChildren(element, scope);
    } else if (name === "image") {
      this.readImage(attributes, scope);
    } else if (name === "text") {
      this.readText(element, attributes, scope);
    } else {
      refuse(`the SVG element ${name} is not supported here`);
    }
  }
  readShape(shape, attributes, { matrix, clips, paint }) {
    const commands = shapeCommands(shape, attributes, IDENTITY);
    this.spend(commands.length);
    const fill = shape === "line" ? undefined : paint.fill;
    const stroke = paint.stroke === undefined || paint.strokeWidth <= 0 ? undefined : {
      color: paint.stroke,
      widthPx: paint.strokeWidth,
      cap: paint.cap,
      join: paint.join,
      miterLimit: paint.miterLimit
    };
    if (commands.length === 0 || scaleOf(matrix) === 0 || fill === undefined && stroke === undefined) {
      return;
    }
    this.push(placePath({
      kind: "path",
      path: { commands, rule: paint.fillRule },
      clips,
      ...fill === undefined ? {} : { fill },
      ...stroke === undefined ? {} : { stroke }
    }, matrix));
  }
  readImage(attributes, { matrix, clips }) {
    const { x = "0", y = "0", width = "0", height = "0", href } = attributes;
    if (attributes["preserveAspectRatio"] !== "none" || href === undefined) {
      refuse("an SVG picture that keeps its own proportions");
      return;
    }
    const widthPx = numberIn(width);
    const heightPx = numberIn(height);
    if (widthPx <= 0 || heightPx <= 0 || scaleOf(matrix) === 0) {
      return;
    }
    const ref = this.images.intern(href);
    const source = ref === undefined ? undefined : this.images.snapshot().at(ref);
    if (ref === undefined || source === undefined) {
      this.omissions.add(this.images.failureFor(href) ?? "a picture could not be decoded");
      return;
    }
    const placed = composeMatrix(matrix, [
      widthPx,
      0,
      0,
      heightPx,
      numberIn(x),
      numberIn(y)
    ]);
    if (source.format !== "svg") {
      this.push({ kind: "image", image: ref, matrix: placed, clips });
      return;
    }
    if (source.vector?.status !== "drawn") {
      this.omissions.add(source.vector?.reason ?? "an SVG picture was not read");
      return;
    }
    const { picture } = source.vector;
    for (const omission of picture.omissions) {
      this.omissions.add(omission);
    }
    const nested = composeMatrix(placed, [
      1 / picture.widthPx,
      0,
      0,
      1 / picture.heightPx,
      0,
      0
    ]);
    const frame = {
      commands: roundedBoxCommands({
        left: 0,
        top: 0,
        right: picture.widthPx,
        bottom: picture.heightPx,
        rx: 0,
        ry: 0
      }, nested),
      rule: "nonzero"
    };
    const framed = [...clips, frame];
    for (const mark of picture.marks) {
      this.spend(mark.kind === "path" ? mark.path.commands.length : 0);
      this.push(transformMark(mark, nested, framed));
    }
  }
  readText(element, attributes, { matrix, clips, paint }) {
    const scale = scaleOf(matrix);
    const fontSizePx = numberIn(attributes["font-size"] ?? "16") * scale;
    if (paint.stroke !== undefined || hasOwnText(element)) {
      refuse("SVG text that is outlined or not in lines");
    }
    const lines = getChildElements(element).map((line) => {
      const {
        x = attributes["x"] ?? "0",
        dy = "0",
        ...others
      } = getAttributes(line);
      if (getLocalName(line.name) !== "tspan" || Object.keys(others).length > 0 || getChildElements(line).length > 0) {
        refuse("SVG text that is not plain lines");
      }
      return { line, x, dy };
    });
    if (paint.fill === undefined || !(fontSizePx > 0)) {
      return;
    }
    const style = {
      fontFamily: attributes["font-family"] ?? "Arial",
      fontSize: pxToPt(fontSizePx)
    };
    let y = numberIn(attributes["y"] ?? "0");
    for (const { line, x, dy } of lines) {
      y += numberIn(dy);
      const text = getTextContent(line).replaceAll(/\s+/gu, " ").trim();
      if (text === "") {
        continue;
      }
      const glyphs = buildGlyphs({
        text,
        style,
        allCaps: false,
        spaceDeltaPx: 0,
        collapsed: false
      });
      const { xPx, yPx } = mapPoint(matrix, numberIn(x), y);
      const [a, b, c, d] = matrix;
      this.push({
        kind: "text",
        run: {
          kind: "glyphRun",
          font: this.fonts.intern({
            fontFamily: style.fontFamily ?? "Arial",
            measureStyle: style
          }),
          fontSizePx,
          color: paint.fill,
          xPx: 0,
          baselineYPx: 0,
          ...glyphRunText(glyphs),
          direction: directionOf(text)
        },
        matrix: [a / scale, b / scale, c / scale, d / scale, xPx, yPx],
        clips
      });
    }
  }
}
var transformCommand = (command, matrix) => {
  switch (command.op) {
    case "M":
      return moveTo(mapPoint(matrix, command.xPx, command.yPx));
    case "L":
      return lineTo(mapPoint(matrix, command.xPx, command.yPx));
    case "C":
      return curveTo(mapPoint(matrix, command.x1Px, command.y1Px), mapPoint(matrix, command.x2Px, command.y2Px), mapPoint(matrix, command.xPx, command.yPx));
    case "Z":
      return command;
    default:
      return command;
  }
};
var transformPath = ({ commands, rule }, matrix) => ({
  commands: commands.map((command) => transformCommand(command, matrix)),
  rule
});
var placePath = ({ path, fill, stroke, clips }, matrix) => {
  const base = {
    kind: "path",
    clips,
    ...fill === undefined ? {} : { fill }
  };
  if (stroke === undefined) {
    return { ...base, path: transformPath(path, matrix) };
  }
  const scale = scaleOf(matrix);
  const scaled = { ...stroke, widthPx: stroke.widthPx * scale };
  if (keepsProportions(matrix)) {
    return { ...base, path: transformPath(path, matrix), stroke: scaled };
  }
  const [a, b, c, d, e, f] = matrix;
  return {
    ...base,
    path: transformPath(path, [scale, 0, 0, scale, 0, 0]),
    stroke: scaled,
    matrix: [a / scale, b / scale, c / scale, d / scale, e, f]
  };
};
var isNear = (value) => Math.abs(value) <= MAX_COORDINATE_PX;
var isPathNear = ({ commands }) => commands.every((command) => {
  switch (command.op) {
    case "M":
    case "L":
      return isNear(command.xPx) && isNear(command.yPx);
    case "C":
      return isNear(command.x1Px) && isNear(command.y1Px) && isNear(command.x2Px) && isNear(command.y2Px) && isNear(command.xPx) && isNear(command.yPx);
    case "Z":
      return true;
    default:
      return false;
  }
});
var isWithinReach = (mark) => {
  if (!mark.clips.every(isPathNear) || !(mark.matrix ?? IDENTITY).every(isNear)) {
    return false;
  }
  switch (mark.kind) {
    case "path":
      return isPathNear(mark.path) && isNear(mark.stroke?.widthPx ?? 0);
    case "text":
      return isNear(mark.run.fontSizePx);
    case "image":
      return true;
    default:
      return false;
  }
};
var transformMark = (mark, matrix, outerClips) => {
  const clips = [
    ...outerClips,
    ...mark.clips.map((clip) => transformPath(clip, matrix))
  ];
  switch (mark.kind) {
    case "path":
      return placePath({ ...mark, clips }, composeMatrix(matrix, mark.matrix ?? IDENTITY));
    case "text":
      return {
        kind: "text",
        run: mark.run,
        matrix: composeMatrix(matrix, mark.matrix),
        clips
      };
    case "image":
      return {
        kind: "image",
        image: mark.image,
        matrix: composeMatrix(matrix, mark.matrix),
        clips
      };
    default:
      return mark;
  }
};
var readPicture = ({
  svg,
  fonts,
  images
}) => {
  const root = Result.try(() => parseXmlDocument(svg)).unwrapOr(null);
  if (root === null || getLocalName(root.name) !== "svg") {
    return refuse("the SVG cannot be read");
  }
  const attributes = checkedAttributes(root, "svg");
  const [x = 0, y = 0, width = 0, height = 0, ...rest] = numbersIn(attributes["viewBox"] ?? "");
  if (Math.min(width, height) < MIN_VIEW_BOX_SIDE || rest.length > 0) {
    return refuse("the SVG has no view box");
  }
  const scale = PICTURE_SIDE_PX / Math.max(width, height);
  if (Math.min(width, height) * scale < MIN_PICTURE_SIDE_PX) {
    return refuse("the SVG view box is too thin to draw");
  }
  if (attributes["transform"] !== undefined || attributes["clip-path"] !== undefined) {
    return refuse("an SVG that moves or clips its own root");
  }
  const clipPaths = new Map;
  collectClipPaths(root, clipPaths);
  const reader = new PictureReader({ clipPaths, fonts, images });
  reader.readChildren(root, {
    matrix: [scale, 0, 0, scale, -x * scale, -y * scale],
    clips: [],
    paint: paintOf(attributes, INITIAL_PAINT)
  });
  return {
    widthPx: width * scale,
    heightPx: height * scale,
    marks: reader.marks,
    omissions: [...reader.omissions]
  };
};
var readVectorPicture = (options) => Result.try({
  try: () => readPicture(options),
  catch: (cause) => {
    if (cause instanceof VectorPictureError) {
      return cause;
    }
    throw cause;
  }
});
export {
  VectorPictureError,
  composeMatrix,
  readVectorPicture
};
