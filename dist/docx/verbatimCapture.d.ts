declare const UntranslatableStrictNamespaceErrorBase: TaggedErrorClass<"UntranslatableStrictNamespaceError">;
/**
 * The one way to turn parsed markup into a string a rebuilt part replays.
 *
 * folio parses Strict and Transitional packages and rebuilds every package as
 * Transitional. Modeled properties are re-serialized, so they come out
 * Transitional whatever the source was; content the parser keeps verbatim —
 * raw property XML, drawing and shape bodies, text-box markup, unmodeled
 * extensions — does not, and a Strict fragment copied under a Transitional root
 * changes meaning: the namespaces it declares stay Strict while the root is
 * not, and its values are spelled the way Strict spells them (`155.85pt`,
 * `20%`) where the Transitional attribute is a number.
 *
 * A fragment is therefore converted here, at capture, where its own namespace
 * scope still says which conformance class produced it. Nothing downstream has
 * to know: {@link captureVerbatimXml} is the only producer of replayed markup,
 * and a fragment that carries no Strict namespace passes through byte for byte.
 */
import { type TaggedErrorClass } from "better-result";
import { assertXmlResourceLimits } from "@stll/docx-core/xml/limits";
import type { DocxConformanceClass } from "../types/document.js";
import { type XmlElement, type XmlNamespaceScope } from "./xmlParser.js";
/** A Strict fragment uses a namespace that has no Transitional counterpart. */
export declare class UntranslatableStrictNamespaceError extends UntranslatableStrictNamespaceErrorBase<{
    message: string;
    uri: string;
}> {
}
export declare const captureVerbatimXml: (element: XmlElement) => string;
type SanitizeCapturedXmlOptions = {
    allowedLocalNames: ReadonlySet<string>;
    allowedNamespaceUris: ReadonlySet<string>;
    inheritedNamespaceScope?: XmlNamespaceScope;
    requiredNamespaceBindings?: ReadonlyMap<string, string>;
    transform?: (element: XmlElement) => XmlElement;
    validate?: (element: XmlElement) => boolean;
};
type ReplayLimits = NonNullable<Parameters<typeof assertXmlResourceLimits>[0]["limits"]>;
export declare const hasReplayOpeningDeclarations: ({ attributes, }: XmlElement) => boolean;
declare const compactSuffixToken: unique symbol;
type ReplaySuffix = {
    readonly [compactSuffixToken]: true;
    readonly serialized: string;
    readonly inherited: XmlNamespaceScope;
    readonly limits: Readonly<ReplayLimits>;
};
/** Prepare the exact namespace and compatibility attributes the replay writer adds. */
export declare const prepareCompactReplaySuffix: (suffix: string) => ReplaySuffix | undefined;
type ReplayInput = {
    xml: string;
    suffix: ReplaySuffix;
};
/** Prove that the compact tree has the same bounds and namespace meaning after binding. */
export declare const isSafeCompactReplayFragment: ({ xml, suffix, }: ReplayInput) => boolean;
/** Validate a complete XML part immediately before package output. */
export declare const isSafeCapturedXmlDocument: (xml: string) => boolean;
/**
 * {@link sanitizeCapturedXmlElement} over fixed options, memoized by source
 * string.
 *
 * Sanitizing is a pure function of the string and the options, and a capture
 * is fixed when it is parsed, so every save after the first would otherwise
 * re-parse and re-validate the same markup. The key is the string rather than
 * the object holding it: editor round-trips copy capture holders, but the
 * string they carry is the one the parser produced. `transform` and `validate`
 * must therefore depend on nothing but the element they are given.
 */
export declare const createCapturedXmlSanitizer: (options: SanitizeCapturedXmlOptions) => ((xml: string | undefined) => string | null);
export declare const captureSourceProfileXml: (element: XmlElement, conformance: DocxConformanceClass | undefined) => string;
export {};
