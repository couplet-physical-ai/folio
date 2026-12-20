// src/utils/tiffDecoder.worker.ts
import * as utif from "utif2";
import {
  decodeFirstTiffImage,
  tiffDecoderOf
} from "./tiffDecode.js";
var decoder = tiffDecoderOf(utif);
var decodeRequest = (request) => {
  if (decoder === undefined) {
    return null;
  }
  try {
    return decodeFirstTiffImage(decoder, request.tiff, request.maxPixels);
  } catch {
    return null;
  }
};
if (typeof self !== "undefined" && typeof addEventListener === "function") {
  const workerScope = self;
  addEventListener("message", (event) => {
    const decoded = decodeRequest(event.data);
    workerScope.postMessage(decoded, decoded === null ? [] : [decoded.rgba.buffer]);
  });
}
