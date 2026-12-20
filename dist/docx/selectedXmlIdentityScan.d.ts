import { scanStreamingXmlElements } from "@stll/docx-core/xml";
/** Identity census follows the parser's first-Choice, otherwise-Fallback policy. */
export declare const scanSelectedStreamingXmlElements: (xml: string, visitor: Parameters<typeof scanStreamingXmlElements>[1]) => {
    status: "unsupported";
} | {
    status: "scanned";
};
