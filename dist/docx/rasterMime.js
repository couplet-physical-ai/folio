// src/docx/rasterMime.ts
var RASTER_SIGNATURES = [
  {
    mimeType: "image/png",
    chunks: [{ offset: 0, bytes: [137, 80, 78, 71] }]
  },
  { mimeType: "image/jpeg", chunks: [{ offset: 0, bytes: [255, 216] }] },
  {
    mimeType: "image/gif",
    chunks: [{ offset: 0, bytes: [71, 73, 70, 56] }]
  },
  { mimeType: "image/bmp", chunks: [{ offset: 0, bytes: [66, 77] }] },
  {
    mimeType: "image/webp",
    chunks: [
      { offset: 0, bytes: [82, 73, 70, 70] },
      { offset: 8, bytes: [87, 69, 66, 80] }
    ]
  },
  {
    mimeType: "image/tiff",
    chunks: [{ offset: 0, bytes: [73, 73, 42, 0] }]
  },
  {
    mimeType: "image/tiff",
    chunks: [{ offset: 0, bytes: [77, 77, 0, 42] }]
  },
  {
    mimeType: "image/tiff",
    chunks: [{ offset: 0, bytes: [73, 73, 43, 0] }]
  },
  {
    mimeType: "image/tiff",
    chunks: [{ offset: 0, bytes: [77, 77, 0, 43] }]
  }
];
var RASTER_MIME_TYPES = new Set(RASTER_SIGNATURES.map(({ mimeType }) => mimeType));
var detectRasterMimeType = (data) => {
  const bytes = new Uint8Array(data);
  return RASTER_SIGNATURES.find(({ chunks }) => chunks.every(({ offset, bytes: signature }) => signature.every((byte, index) => bytes[offset + index] === byte)))?.mimeType;
};
export {
  RASTER_MIME_TYPES,
  detectRasterMimeType
};
