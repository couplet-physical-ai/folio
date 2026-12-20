// src/docx/parseContext.ts
import {
  MAX_RETAINED_PARSE_WARNINGS_PER_CODE
} from "@stll/docx-core/model";
var PACKAGE_PART = "package";
var createParseWarningCollector = (part = PACKAGE_PART) => {
  const retained = [];
  const retainedByCode = new Map;
  const suppressedByCode = new Map;
  const record = (location, report) => {
    const count = report.count ?? 1;
    const kept = retainedByCode.get(report.code) ?? 0;
    if (kept >= MAX_RETAINED_PARSE_WARNINGS_PER_CODE) {
      suppressedByCode.set(report.code, (suppressedByCode.get(report.code) ?? 0) + count);
      return;
    }
    retainedByCode.set(report.code, kept + 1);
    retained.push({
      code: report.code,
      ...report.identityKind === undefined ? {} : { identityKind: report.identityKind },
      location: {
        ...location,
        ...report.element === undefined ? {} : { element: report.element },
        ...report.at === undefined ? {} : { at: report.at }
      },
      ...report.value === undefined ? {} : { value: report.value },
      ...report.detail === undefined ? {} : { detail: report.detail },
      count
    });
  };
  const contextAt = (location) => ({
    warn: (report) => {
      record(location, report);
    },
    scoped: (next) => {
      const at = next.at ?? location.at;
      return contextAt({
        part: next.part ?? location.part,
        ...location.element === undefined ? {} : { element: location.element },
        ...at === undefined ? {} : { at }
      });
    }
  });
  return {
    context: contextAt({ part }),
    warnings: () => [
      ...retained,
      ...[...suppressedByCode.entries()].sort(([left], [right]) => left < right ? -1 : 1).map(([code, count]) => ({
        code,
        location: { part },
        count,
        detail: `${String(count)} further occurrence(s) were counted but not retained.`
      }))
    ]
  };
};
export {
  createParseWarningCollector
};
