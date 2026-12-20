// src/utils/tiffDecode.ts
var hasDecoderFunctions = (value) => (typeof value === "object" || typeof value === "function") && value !== null && "decode" in value && typeof value.decode === "function" && "decodeImage" in value && typeof value.decodeImage === "function" && "toRGBA8" in value && typeof value.toRGBA8 === "function";
var tiffDecoderOf = (imported) => {
  if (hasDecoderFunctions(imported)) {
    return imported;
  }
  const fallback = typeof imported === "object" && imported !== null && "default" in imported ? imported.default : undefined;
  return hasDecoderFunctions(fallback) ? fallback : undefined;
};
var readTiffTagNumber = (tag) => {
  if (typeof tag === "number") {
    return tag;
  }
  if (Array.isArray(tag) || tag instanceof Uint8Array || tag instanceof Uint16Array || tag instanceof Uint32Array) {
    const first = tag[0];
    if (typeof first === "number") {
      return first;
    }
  }
  return;
};
var decodeFirstTiffImage = (decoder, tiff, maxPixels) => {
  const firstImage = decoder.decode(tiff)[0];
  if (!firstImage) {
    return null;
  }
  const declaredWidth = readTiffTagNumber(firstImage["t256"]);
  const declaredHeight = readTiffTagNumber(firstImage["t257"]);
  if (!declaredWidth || !declaredHeight) {
    return null;
  }
  if (declaredWidth * declaredHeight > maxPixels) {
    return null;
  }
  decoder.decodeImage(tiff, firstImage);
  const rgba = decoder.toRGBA8(firstImage);
  const { width, height } = firstImage;
  if (rgba.length === 0 || !width || !height) {
    return null;
  }
  return { width, height, rgba };
};
var isDecodedTiff = (value) => typeof value === "object" && value !== null && "width" in value && typeof value.width === "number" && "height" in value && typeof value.height === "number" && "rgba" in value && value.rgba instanceof Uint8Array && value.rgba.length === value.width * value.height * 4;
export {
  decodeFirstTiffImage,
  isDecodedTiff,
  tiffDecoderOf
};
