/**
 * OMML → MathML conversion.
 *
 * Office Math Markup Language (OMML, namespace
 * `http://schemas.openxmlformats.org/officeDocument/2006/math`) is what
 * `<m:oMath>` / `<m:oMathPara>` carry inside `.docx`. OMML and MathML cover
 * the same equation primitives, and Microsoft ships an XSLT
 * (`OMML2MML.XSL`) that maps the two for Office's "save as MathML" feature.
 *
 * This module is a focused TypeScript implementation that walks the parsed
 * XML tree produced by folio's parser (`XmlElement` from `./xmlParser`) and
 * emits a MathML XML string suitable for direct injection into the DOM via
 * `innerHTML` on a `<math>` host element. All Tier 1 desktop browsers
 * render MathML Core natively (Firefox, Safari, Chromium ≥ 24 — Igalia's
 * MathML revival shipped in Chrome 109, 2023), so the painter does not need
 * KaTeX or MathJax on top.
 *
 * Coverage targets the OMML elements that appear in legal-doc and
 * expert-report use cases: fractions, sub/superscripts, n-ary operators
 * (Σ ∫ ∏ ⋃), radicals, delimiters, matrices, accents, plus the run/text
 * primitives. Unknown OMML elements degrade to a `<mrow>` of their
 * children rather than dropping content.
 *
 * Structural mapping is informed by Microsoft's public OMML2MML.XSL
 * (BSD-style licence) — we borrow the element correspondence table but
 * implement against folio's own `XmlElement` rather than vendoring the
 * stylesheet.
 */
import type { MathLayoutNode } from "../types/mathLayout.js";
import { type XmlElement } from "./xmlParser.js";
/**
 * Return the shared run size when every OMML math run explicitly carries
 * the same `w:sz`. Mixed or partially specified equations inherit surrounding
 * text size instead.
 */
export declare function sharedMathRunFontSize(ommlXml: string): number | undefined;
/**
 * Convert an OMML element (`<m:oMath>` or `<m:oMathPara>`) into a MathML
 * XML string.
 *
 * The returned string is the full `<math>...</math>` element including the
 * MathML namespace, ready to set via `Element.innerHTML` or
 * `Range.createContextualFragment`. Returns `null` if `omml` is not an
 * OMML root element or contains no convertible children.
 */
export declare function ommlToMathml(omml: XmlElement): string | null;
/** Use the painted tree so only visible tokens contribute to the estimate. */
export declare const projectMathLayout: (ommlXml: string) => MathLayoutNode | undefined;
