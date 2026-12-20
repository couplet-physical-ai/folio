// src/export-pdf.ts
import { Result, TaggedError } from "better-result";
import { selectDisplayPages } from "./display-list/selectDisplayPages.js";
import {
  buildPdfExportFidelityReport
} from "./export-pdf-fidelity.js";
import {
  createFieldClock,
  DEFAULT_FIELD_LOCALE,
  DEFAULT_FIELD_TIME_ZONE
} from "./fields/fieldClock.js";
import { installHeadlessMeasureProvider } from "./fonts/headlessMeasure.js";
import { layoutHeadlessDisplayList } from "./headless-display-list.js";
import {
  getMeasureProvider,
  setMeasureProvider
} from "./layout-engine/measure/measureProvider.js";
import { writePdf } from "./pdf/writePdf.js";
var ExportPdfErrorBase = TaggedError("ExportPdfError");

class ExportPdfError extends ExportPdfErrorBase {
}
var toFontRequest = ({
  family,
  weight,
  italic,
  fallbacks,
  generic
}) => ({
  family,
  bold: weight >= 700,
  italic,
  fallbacks: [...fallbacks, generic]
});
var exportQueue = Promise.resolve();
var runExclusively = (run) => {
  const previous = exportQueue;
  const current = previous.then(run, run);
  exportQueue = current.then(() => {
    return;
  }, () => {
    return;
  });
  return current;
};
var buildDocxDisplayList = (input, options) => buildForTarget(input, options, "interactive");
var buildForTarget = (input, options, cellTextMode) => runExclusively(async () => {
  const callerProvider = getMeasureProvider();
  try {
    return await buildWithHeadlessProvider(input, cellTextMode, options);
  } finally {
    setMeasureProvider(callerProvider);
  }
});
var exportDocxToPdf = async (input, options) => {
  const clock = createFieldClock({
    instant: new Date(Date.parse(options.timestamp)),
    timeZone: options.timeZone ?? DEFAULT_FIELD_TIME_ZONE,
    locale: options.locale ?? DEFAULT_FIELD_LOCALE
  });
  if (clock.isErr()) {
    return Result.err(new ExportPdfError({
      message: `timestamp, timeZone or locale is invalid: ${clock.error.message}`,
      cause: clock.error
    }));
  }
  const built = await buildForTarget(input, {
    fonts: options.fonts,
    clock: clock.value,
    ...options.metadata === undefined ? {} : { metadata: options.metadata }
  }, "print");
  if (built.isErr())
    return Result.err(built.error);
  const list = options.pages === undefined ? built.value.list : selectDisplayPages(built.value.list, options.pages);
  const written = await writeDisplayListPdf(list, options);
  if (written.isErr())
    return Result.err(written.error);
  const diagnostics = {
    unsupported: [...list.unsupported, ...written.value.unsupported],
    layoutGaps: built.value.layoutGaps,
    measurementSubstitutions: built.value.measurementSubstitutions,
    embeddingSubstitutions: written.value.embeddingSubstitutions,
    unencodable: written.value.unencodable
  };
  return Result.ok({
    bytes: written.value.bytes,
    pageCount: written.value.pageCount,
    ...diagnostics,
    fidelity: buildPdfExportFidelityReport(diagnostics)
  });
};
var writeDisplayListPdf = async (list, options) => {
  const written = await writePdf(list, {
    fonts: { load: (face) => options.fonts.load(toFontRequest(face)) },
    timestamp: options.timestamp,
    ...options.producer === undefined ? {} : { producer: options.producer }
  });
  if (written.isErr()) {
    return Result.err(new ExportPdfError({
      message: written.error.message,
      cause: written.error
    }));
  }
  return Result.ok({
    bytes: written.value.bytes,
    pageCount: list.pages.length,
    embeddingSubstitutions: written.value.substitutions,
    unencodable: written.value.unencodable,
    unsupported: written.value.unsupported
  });
};
var buildWithHeadlessProvider = async (input, cellTextMode, options) => {
  const headless = installHeadlessMeasureProvider(options.fonts);
  const built = await layoutHeadlessDisplayList(input, {
    cellTextMode,
    clock: options.clock,
    ...options.metadata === undefined ? {} : { metadata: options.metadata }
  });
  if (built.isErr()) {
    return Result.err(new ExportPdfError({
      message: built.error.message,
      cause: built.error
    }));
  }
  const { laidOut, list } = built.value;
  return Result.ok({
    list,
    layoutGaps: laidOut.unsupported,
    measurementSubstitutions: headless.substitutions()
  });
};
export {
  ExportPdfError,
  buildDocxDisplayList,
  exportDocxToPdf,
  writeDisplayListPdf
};
