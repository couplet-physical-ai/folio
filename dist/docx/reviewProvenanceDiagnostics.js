// src/docx/reviewProvenanceDiagnostics.ts
import { PARSE_WARNING_CODES } from "@stll/docx-core/model";
import { scanStreamingXmlElements } from "@stll/docx-core/xml";
import { sliceText } from "../utils/sliceText.js";
import { FOLIO_REVIEW_HISTORY_NAMESPACE } from "./reviewHistoryNamespace.js";
import { reviewProvenanceIssue } from "./reviewResolutionProvenance.js";
import { getLocalName, resolveAttributeNamespaceUri } from "./xmlParser.js";
var QUOTED_VALUE_LIMIT = 200;
var diagnoseReviewProvenance = (parts, context) => {
  for (const [part, xml] of parts) {
    if (!xml.includes(FOLIO_REVIEW_HISTORY_NAMESPACE))
      continue;
    const scoped = context.scoped({ part });
    scanStreamingXmlElements(xml, ({ element }) => {
      for (const [name, value] of Object.entries(element.attributes ?? {})) {
        if (!name.includes(":") || name.startsWith("xmlns:") || resolveAttributeNamespaceUri(element, name) !== FOLIO_REVIEW_HISTORY_NAMESPACE)
          continue;
        const encoded = String(value);
        const issue = reviewProvenanceIssue(getLocalName(name), encoded);
        if (issue === undefined)
          continue;
        scoped.warn({
          code: PARSE_WARNING_CODES.reviewProvenanceDropped,
          ...element.name === undefined ? {} : { element: element.name },
          value: encoded.length > QUOTED_VALUE_LIMIT ? `${sliceText({ text: encoded, units: "codeUnits", end: QUOTED_VALUE_LIMIT })}...` : encoded,
          detail: issue === "unsupportedVersion" ? `${getLocalName(name)}: unsupported version` : `${getLocalName(name)}: invalid value`
        });
      }
    });
  }
};
export {
  diagnoseReviewProvenance
};
