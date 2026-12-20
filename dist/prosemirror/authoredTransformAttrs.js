// src/prosemirror/authoredTransformAttrs.ts
var cssTransform = (rotation, flipH, flipV) => {
  const parts = [];
  if (rotation !== null && rotation !== 0) {
    parts.push(`rotate(${rotation}deg)`);
  }
  if (flipH === true) {
    parts.push("scaleX(-1)");
  }
  if (flipV === true) {
    parts.push("scaleY(-1)");
  }
  return parts.length > 0 ? parts.join(" ") : undefined;
};
var authoredTransformAttrs = (transform) => {
  const docxRotation = transform?.rotation ?? null;
  const docxFlipH = transform?.flipH ?? null;
  const docxFlipV = transform?.flipV ?? null;
  return {
    docxFlipH,
    docxFlipV,
    docxRotation,
    transform: cssTransform(docxRotation, docxFlipH, docxFlipV)
  };
};
var transformFromCss = (css) => {
  if (!css) {
    return;
  }
  const transform = {};
  const rotateMatch = /rotate\((?<deg>[-\d.]+)deg\)/u.exec(css);
  if (rotateMatch) {
    const rotation = Number.parseFloat(rotateMatch.groups["deg"]);
    if (Number.isFinite(rotation)) {
      transform.rotation = rotation;
    }
  }
  if (css.includes("scaleX(-1)")) {
    transform.flipH = true;
  }
  if (css.includes("scaleY(-1)")) {
    transform.flipV = true;
  }
  if (transform.rotation === undefined && !transform.flipH && !transform.flipV) {
    return;
  }
  return transform;
};
var readAuthoredTransform = (attrs) => {
  const { docxFlipH, docxFlipV, docxRotation } = attrs;
  if (docxRotation == null && docxFlipH == null && docxFlipV == null) {
    return transformFromCss(attrs.transform);
  }
  return {
    ...docxRotation == null ? {} : { rotation: docxRotation },
    ...docxFlipH == null ? {} : { flipH: docxFlipH },
    ...docxFlipV == null ? {} : { flipV: docxFlipV }
  };
};
export {
  authoredTransformAttrs,
  readAuthoredTransform
};
