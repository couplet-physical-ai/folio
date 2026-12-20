// src/pdf/writePdf.ts
import { Result, TaggedError } from "better-result";
import { createHash } from "node:crypto";
import { UNSUPPORTED_CONSTRUCT } from "../display-list/unsupportedConstructs.js";
import { getShaper } from "../shaping/shaper.js";
import { encodeUtf8 } from "../utils/textEncoding.js";
import {
  collectResources,
  renderContentStream
} from "./contentStream.js";
import {
  prepareFonts
} from "./fonts.js";
import {
  decodeImage,
  MAX_PDF_DOCUMENT_PNG_PIXELS
} from "./images.js";
import {
  createPdfDocument,
  pdfArray,
  pdfAsciiString,
  pdfDict,
  pdfFlateStream,
  pdfName,
  pdfNull,
  pdfNumber,
  pdfNumberArray,
  pdfStream,
  pdfTextString
} from "./objects.js";
import { displayPointToPdf, pxToPt } from "./pageSpace.js";
import { collectUsage, paintPage, paintPicture } from "./paint.js";
var WritePdfErrorBase = TaggedError("WritePdfError");

class WritePdfError extends WritePdfErrorBase {
}
var DEFAULT_PRODUCER = "folio";
var UNENCODABLE_SAMPLE = 5;
var HEX_DIGITS = 4;
var formatCodePoint = (codePoint) => `U+${codePoint.toString(16).toUpperCase().padStart(HEX_DIGITS, "0")}`;
var describeUnencodable = (points) => {
  const named = points.slice(0, UNENCODABLE_SAMPLE).map(({ codePoint }) => formatCodePoint(codePoint)).join(", ");
  const rest = points.length - Math.min(points.length, UNENCODABLE_SAMPLE);
  const suffix = rest === 0 ? "" : `, and ${String(rest)} more`;
  return `no supplied face can encode ${String(points.length)} code point${points.length === 1 ? "" : "s"}: ${named}${suffix}`;
};
var PROC_SET = ["PDF", "Text", "ImageB", "ImageC", "ImageI"];
var pad = (value, width) => String(value).padStart(width, "0");
var YEAR_DIGITS = 4;
var FIELD_DIGITS = 2;
var formatPdfDate = (timestamp) => {
  const milliseconds = Date.parse(timestamp);
  if (Number.isNaN(milliseconds)) {
    return Result.err(new WritePdfError({
      message: `timestamp is not an ISO-8601 instant: ${timestamp}`
    }));
  }
  const date = new Date(milliseconds);
  return Result.ok(`D:${pad(date.getUTCFullYear(), YEAR_DIGITS)}${pad(date.getUTCMonth() + 1, FIELD_DIGITS)}${pad(date.getUTCDate(), FIELD_DIGITS)}${pad(date.getUTCHours(), FIELD_DIGITS)}${pad(date.getUTCMinutes(), FIELD_DIGITS)}${pad(date.getUTCSeconds(), FIELD_DIGITS)}+00'00'`);
};
var asciiUri = (href) => {
  const LAST_ASCII = 126;
  let out = "";
  for (const character of href) {
    out += (character.codePointAt(0) ?? 0) <= LAST_ASCII ? character : encodeURIComponent(character);
  }
  return out;
};
var buildImageObject = (document, samples) => {
  const alphaRef = samples.alpha === undefined ? undefined : document.add(pdfFlateStream([
    ["Type", pdfName("XObject")],
    ["Subtype", pdfName("Image")],
    ["Width", pdfNumber(samples.widthPx)],
    ["Height", pdfNumber(samples.heightPx)],
    ["ColorSpace", pdfName("DeviceGray")],
    ["BitsPerComponent", pdfNumber(samples.alpha.bitsPerComponent)]
  ], samples.alpha.data));
  const entries = [
    ["Type", pdfName("XObject")],
    ["Subtype", pdfName("Image")],
    ["Width", pdfNumber(samples.widthPx)],
    ["Height", pdfNumber(samples.heightPx)],
    ["ColorSpace", samples.colorSpace],
    ["BitsPerComponent", pdfNumber(samples.bitsPerComponent)],
    [
      "Decode",
      samples.decode === undefined ? undefined : pdfNumberArray(samples.decode)
    ],
    ["SMask", alphaRef]
  ];
  return samples.encoding === "jpeg" ? document.add(pdfStream(pdfDict([...entries, ["Filter", pdfName("DCTDecode")]]), samples.data)) : document.add(pdfFlateStream(entries, samples.data));
};
var buildResources = ({
  resources,
  fontRefs,
  imageRefs
}) => {
  const fontEntries = [...resources.fontNames].map(([resourceIndex, name]) => [name, fontRefs.get(resourceIndex)]);
  const imageEntries = [...resources.imageNames].map(([imageIndex, name]) => [name, imageRefs.get(imageIndex)]);
  const stateEntries = [...resources.extGStateNames].map(([alpha, name]) => [
    name,
    pdfDict([
      ["Type", pdfName("ExtGState")],
      ["ca", pdfNumber(Number(alpha))],
      ["CA", pdfNumber(Number(alpha))]
    ])
  ]);
  return pdfDict([
    ["ProcSet", pdfArray(PROC_SET.map(pdfName))],
    ["Font", fontEntries.length === 0 ? undefined : pdfDict(fontEntries)],
    ["XObject", imageEntries.length === 0 ? undefined : pdfDict(imageEntries)],
    [
      "ExtGState",
      stateEntries.length === 0 ? undefined : pdfDict(stateEntries)
    ]
  ]);
};
var buildPictureObject = ({
  document,
  picture,
  parts,
  fontRefs,
  imageRefs
}) => {
  const resources = collectResources(parts);
  return document.add(pdfFlateStream([
    ["Type", pdfName("XObject")],
    ["Subtype", pdfName("Form")],
    ["BBox", pdfNumberArray([0, 0, picture.widthPx, picture.heightPx])],
    ["Group", pdfDict([["S", pdfName("Transparency")]])],
    ["Resources", buildResources({ resources, fontRefs, imageRefs })]
  ], encodeUtf8(renderContentStream(parts, resources))));
};
var buildDestination = ({
  pageRefs,
  pages,
  pageIndex,
  yPx
}) => {
  const pageRef = pageRefs[pageIndex];
  const page = pages[pageIndex];
  if (pageRef === undefined || page === undefined) {
    return Result.err(new WritePdfError({
      message: `destination names page ${String(pageIndex)}, which does not exist`
    }));
  }
  const point = displayPointToPdf(page.heightPx, 0, yPx);
  return Result.ok(pdfArray([pageRef, pdfName("XYZ"), pdfNull, pdfNumber(point.y), pdfNull]));
};
var buildLinkAnnotation = ({
  document,
  link,
  page,
  pages,
  pageRefs
}) => {
  const topLeft = displayPointToPdf(page.heightPx, link.rect.xPx, link.rect.yPx);
  const bottomRight = displayPointToPdf(page.heightPx, link.rect.xPx + link.rect.widthPx, link.rect.yPx + link.rect.heightPx);
  let action;
  let destination;
  switch (link.target.kind) {
    case "external":
      action = pdfDict([
        ["S", pdfName("URI")],
        ["URI", pdfAsciiString(asciiUri(link.target.href))]
      ]);
      break;
    case "page": {
      const built = buildDestination({
        pageRefs,
        pages,
        pageIndex: link.target.pageIndex,
        yPx: link.target.yPx
      });
      if (built.isErr()) {
        return Result.err(built.error);
      }
      destination = built.value;
      break;
    }
    default: {
      const unreachable = link.target;
      return Result.err(new WritePdfError({
        message: `unhandled link target: ${JSON.stringify(unreachable)}`
      }));
    }
  }
  return Result.ok(document.add(pdfDict([
    ["Type", pdfName("Annot")],
    ["Subtype", pdfName("Link")],
    [
      "Rect",
      pdfNumberArray([
        Math.min(topLeft.x, bottomRight.x),
        Math.min(topLeft.y, bottomRight.y),
        Math.max(topLeft.x, bottomRight.x),
        Math.max(topLeft.y, bottomRight.y)
      ])
    ],
    ["Border", pdfNumberArray([0, 0, 0])],
    [
      "Contents",
      link.tooltip === undefined ? undefined : pdfTextString(link.tooltip)
    ],
    ["A", action],
    ["Dest", destination]
  ])));
};
var buildCommentAnnotation = ({
  document,
  comment,
  page
}) => {
  const rect = comment.rects.at(-1);
  if (rect === undefined) {
    return Result.err(new WritePdfError({
      message: `comment ${String(comment.commentId)} has no anchor rectangle`
    }));
  }
  const topLeft = displayPointToPdf(page.heightPx, rect.xPx, rect.yPx);
  const bottomRight = displayPointToPdf(page.heightPx, rect.xPx + rect.widthPx, rect.yPx + rect.heightPx);
  return Result.ok(document.add(pdfDict([
    ["Type", pdfName("Annot")],
    ["Subtype", pdfName("Text")],
    [
      "Rect",
      pdfNumberArray([
        Math.min(topLeft.x, bottomRight.x),
        Math.min(topLeft.y, bottomRight.y),
        Math.max(topLeft.x, bottomRight.x),
        Math.max(topLeft.y, bottomRight.y)
      ])
    ],
    ["Contents", pdfTextString(comment.contents)],
    ["T", pdfTextString(comment.author)],
    ["Name", pdfName("Comment")],
    ["NM", pdfAsciiString(`folio-comment-${String(comment.commentId)}`)]
  ])));
};
var buildOutlineTree = (entries, document) => {
  const roots = [];
  const ancestors = [];
  for (const entry of entries) {
    const node = { entry, children: [], ref: document.allocate() };
    while ((ancestors.at(-1)?.entry.level ?? -1) >= entry.level) {
      ancestors.pop();
    }
    const parent = ancestors.at(-1);
    if (parent === undefined) {
      roots.push(node);
    } else {
      parent.children.push(node);
    }
    ancestors.push(node);
  }
  return roots;
};
var openDescendantCount = (nodes) => nodes.reduce((total, node) => total + 1 + openDescendantCount(node.children), 0);
var defineOutlineNodes = ({
  document,
  nodes,
  parentRef,
  pages,
  pageRefs
}) => {
  for (const [index, node] of nodes.entries()) {
    const destination = buildDestination({
      pageRefs,
      pages,
      pageIndex: node.entry.pageIndex,
      yPx: node.entry.yPx
    });
    if (destination.isErr()) {
      return destination.error;
    }
    const childCount = openDescendantCount(node.children);
    document.define(node.ref, pdfDict([
      ["Title", pdfTextString(node.entry.title)],
      ["Parent", parentRef],
      ["Prev", nodes[index - 1]?.ref],
      ["Next", nodes[index + 1]?.ref],
      ["First", node.children.at(0)?.ref],
      ["Last", node.children.at(-1)?.ref],
      ["Count", childCount === 0 ? undefined : pdfNumber(childCount)],
      ["Dest", destination.value]
    ]));
    const error = defineOutlineNodes({
      document,
      nodes: node.children,
      parentRef: node.ref,
      pages,
      pageRefs
    });
    if (error !== null) {
      return error;
    }
  }
  return null;
};
var writePdf = async (list, options) => {
  if (list.pages.length === 0) {
    return Result.err(new WritePdfError({ message: "a PDF needs at least one page" }));
  }
  const stamp = formatPdfDate(options.timestamp);
  if (stamp.isErr()) {
    return Result.err(stamp.error);
  }
  const usage = collectUsage(list.pages, list.fonts.length, list.images);
  if (usage.isErr()) {
    return Result.err(new WritePdfError({ message: usage.error.message, cause: usage.error }));
  }
  const document = createPdfDocument();
  const catalogRef = document.allocate();
  const pagesRef = document.allocate();
  const infoRef = document.allocate();
  const pageRefs = list.pages.map(() => document.allocate());
  const shaper = usage.value.shapedRunsByFont.size === 0 ? null : await getShaper();
  const { byFontIndex, fontRefByResourceIndex, substitutions, unencodable } = prepareFonts({
    document,
    faces: list.fonts,
    usedCodePoints: usage.value.codePointsByFont,
    shapedRuns: usage.value.shapedRunsByFont,
    shaper,
    source: options.fonts
  });
  if (options.strictGlyphCoverage === true && unencodable.length > 0) {
    return Result.err(new WritePdfError({ message: describeUnencodable(unencodable) }));
  }
  const imageRefs = new Map;
  const unsupported = [];
  const pictures = new Map;
  const pngPixelBudget = { remainingPixels: MAX_PDF_DOCUMENT_PNG_PIXELS };
  for (const [imageIndex, pageIndices] of [...usage.value.imagePages].sort(([left], [right]) => left - right)) {
    const source = list.images[imageIndex];
    if (source === undefined) {
      return Result.err(new WritePdfError({
        message: `image ${String(imageIndex)} is outside the image table`
      }));
    }
    const report = (construct, reason) => {
      for (const pageIndex of pageIndices) {
        unsupported.push({
          construct,
          pageIndex,
          detail: `image ${String(imageIndex)}: ${reason}`
        });
      }
    };
    if (source.format === "svg") {
      if (source.vector?.status !== "drawn") {
        report(UNSUPPORTED_CONSTRUCT.imageFormat, source.vector?.reason ?? "the SVG was not read for PDF");
        continue;
      }
      pictures.set(imageIndex, source.vector.picture);
      for (const omission of source.vector.picture.omissions) {
        report(UNSUPPORTED_CONSTRUCT.pictureOmission, omission);
      }
      continue;
    }
    const decoded = decodeImage(source, pngPixelBudget);
    if (decoded.isErr()) {
      report(UNSUPPORTED_CONSTRUCT.imageFormat, decoded.error.message);
      continue;
    }
    imageRefs.set(imageIndex, buildImageObject(document, decoded.value));
  }
  const rasters = new Set(imageRefs.keys());
  for (const [imageIndex, picture] of pictures) {
    imageRefs.set(imageIndex, buildPictureObject({
      document,
      picture,
      parts: paintPicture({ picture, fonts: byFontIndex, images: rasters }),
      fontRefs: fontRefByResourceIndex,
      imageRefs
    }));
  }
  const paintedImages = new Set(imageRefs.keys());
  const outlineRoots = buildOutlineTree(list.outline, document);
  const outlineRef = outlineRoots.length === 0 ? undefined : document.allocate();
  const commentLocations = new Map;
  for (const [pageIndex, page] of list.pages.entries()) {
    for (const comment of page.comments) {
      commentLocations.set(comment.commentId, { pageIndex, comment });
    }
  }
  for (const [pageIndex, page] of list.pages.entries()) {
    const pageRef = pageRefs[pageIndex];
    if (pageRef === undefined) {
      return Result.err(new WritePdfError({
        message: `page ${String(pageIndex)} lost its object`
      }));
    }
    const parts = paintPage({
      page,
      fonts: byFontIndex,
      images: paintedImages,
      pictures
    });
    const resources = collectResources(parts);
    const contentRef = document.add(pdfFlateStream([], encodeUtf8(renderContentStream(parts, resources))));
    const annotationRefs = [];
    for (const link of page.links) {
      const annotation = buildLinkAnnotation({
        document,
        link,
        page,
        pages: list.pages,
        pageRefs
      });
      if (annotation.isErr()) {
        return Result.err(annotation.error);
      }
      annotationRefs.push(annotation.value);
    }
    for (const {
      pageIndex: commentPageIndex,
      comment
    } of commentLocations.values()) {
      if (commentPageIndex !== pageIndex) {
        continue;
      }
      const annotation = buildCommentAnnotation({ document, comment, page });
      if (annotation.isErr()) {
        return Result.err(annotation.error);
      }
      annotationRefs.push(annotation.value);
    }
    document.define(pageRef, pdfDict([
      ["Type", pdfName("Page")],
      ["Parent", pagesRef],
      [
        "MediaBox",
        pdfNumberArray([0, 0, pxToPt(page.widthPx), pxToPt(page.heightPx)])
      ],
      [
        "Resources",
        buildResources({
          resources,
          fontRefs: fontRefByResourceIndex,
          imageRefs
        })
      ],
      ["Contents", contentRef],
      [
        "Annots",
        annotationRefs.length === 0 ? undefined : pdfArray(annotationRefs)
      ]
    ]));
  }
  if (outlineRef !== undefined) {
    const error = defineOutlineNodes({
      document,
      nodes: outlineRoots,
      parentRef: outlineRef,
      pages: list.pages,
      pageRefs
    });
    if (error !== null) {
      return Result.err(error);
    }
    document.define(outlineRef, pdfDict([
      ["Type", pdfName("Outlines")],
      ["First", outlineRoots.at(0)?.ref],
      ["Last", outlineRoots.at(-1)?.ref],
      ["Count", pdfNumber(openDescendantCount(outlineRoots))]
    ]));
  }
  document.define(pagesRef, pdfDict([
    ["Type", pdfName("Pages")],
    ["Kids", pdfArray(pageRefs)],
    ["Count", pdfNumber(pageRefs.length)]
  ]));
  document.define(catalogRef, pdfDict([
    ["Type", pdfName("Catalog")],
    ["Pages", pagesRef],
    ["Outlines", outlineRef],
    [
      "PageMode",
      outlineRef === undefined ? undefined : pdfName("UseOutlines")
    ]
  ]));
  const { metadata } = list;
  document.define(infoRef, pdfDict([
    [
      "Title",
      metadata.title === undefined ? undefined : pdfTextString(metadata.title)
    ],
    [
      "Author",
      metadata.author === undefined ? undefined : pdfTextString(metadata.author)
    ],
    [
      "Subject",
      metadata.subject === undefined ? undefined : pdfTextString(metadata.subject)
    ],
    [
      "Keywords",
      metadata.keywords === undefined ? undefined : pdfTextString(metadata.keywords)
    ],
    ["Producer", pdfTextString(options.producer ?? DEFAULT_PRODUCER)],
    ["CreationDate", pdfAsciiString(stamp.value)],
    ["ModDate", pdfAsciiString(stamp.value)]
  ]));
  return Result.ok({
    bytes: document.serialize({
      rootRef: catalogRef,
      infoRef,
      idHex: (body) => createHash("sha256").update(body).digest("hex").toUpperCase()
    }),
    substitutions,
    unencodable,
    unsupported
  });
};
export {
  WritePdfError,
  writePdf
};
