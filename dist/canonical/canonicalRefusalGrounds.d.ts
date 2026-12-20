import type { DocumentOpRefusalReason } from "@stll/docx-core/ops";
import { type CanonicalRefusalGround } from "../types/canonicalCapabilities.js";
/** The refusal ground a document operation refused for `reason` reports. */
export declare const groundForDocumentOpRefusal: (reason: DocumentOpRefusalReason) => CanonicalRefusalGround;
