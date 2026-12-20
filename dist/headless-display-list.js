// src/headless-display-list.ts
import { Result } from "better-result";
import { survivingComments } from "@stll/docx-core/ops";
import {
  buildEveryPage
} from "./display-list/build/buildDisplayList.js";
import { displayCommentsFrom } from "./display-list/build/commentAnnotations.js";
import { readVectorPicture } from "./display-list/build/vectorPicture.js";
import {
  layoutDocxHeadless
} from "./headless-layout.js";
import { MAX_PDF_DOCUMENT_PNG_PIXELS, MAX_PDF_PNG_PIXELS } from "./pdf/images.js";
import { convertTiffToPng } from "./pdf/tiff.js";
var layoutHeadlessDisplayList = async (input, { cellTextMode, clock, metadata }) => {
  const laidOut = await layoutDocxHeadless(input, { pageGap: 0, clock });
  if (laidOut.isErr())
    return Result.err(laidOut.error);
  const { value } = laidOut;
  const tiffPixelBudget = { remainingPixels: MAX_PDF_DOCUMENT_PNG_PIXELS };
  const builder = buildEveryPage({
    cellTextMode,
    splitRowText: "visible",
    splitFootnoteText: "visible",
    layout: value.layout,
    blockLookup: value.blockLookup,
    documentFeatures: value.documentFeatures,
    ...value.furniture,
    embeddedFonts: value.embeddedFonts,
    readVectorPicture,
    readTiffImage: (bytes) => {
      const converted = convertTiffToPng(bytes, {
        budget: tiffPixelBudget,
        maxPixels: MAX_PDF_PNG_PIXELS
      });
      return converted.isOk() ? {
        format: "png",
        bytes: converted.value.bytes,
        pixelWidth: converted.value.pixelWidth,
        pixelHeight: converted.value.pixelHeight
      } : { reason: converted.error.message };
    },
    ...value.document.package.document.comments === undefined ? {} : { comments: displayCommentsFrom(survivingComments(value.document)) },
    ...metadata === undefined ? {} : { metadata }
  });
  return Result.ok({
    laidOut: value,
    list: builder.snapshot(),
    imageOf: builder.imageOf
  });
};
export {
  layoutHeadlessDisplayList
};
