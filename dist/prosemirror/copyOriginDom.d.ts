import { type CopyOriginAncestorList } from "@stll/docx-core/ops";
export declare const INTERNAL_CLIPBOARD_TOKEN_ATTRIBUTE = "data-docx-internal-clipboard";
export declare const COPY_ORIGIN_ANCESTORS_ATTRIBUTE = "data-docx-copy-origin-ancestors";
export declare const isInternalClipboardDom: (dom: HTMLElement, expectedToken: string | undefined) => boolean;
export declare const copyOriginAncestorsFromInternalDom: (dom: HTMLElement, expectedToken: string | undefined) => CopyOriginAncestorList | undefined | false;
export declare const copyOriginDomAttribute: (value: CopyOriginAncestorList | undefined, internalClipboardToken: string | undefined) => Record<string, string>;
