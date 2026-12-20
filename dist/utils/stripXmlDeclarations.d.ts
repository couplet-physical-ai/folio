/**
 * Remove complete `<?xml ...?>` declarations from attacker-controlled clipboard HTML.
 *
 * Linear scan instead of `/<\?xml[^>]*>/gi`: that pattern backtracks polynomially
 * when many `<?xml` openers appear with no closing `>`. An unterminated opener
 * is preserved verbatim (same as the regex, which never matched it).
 */
export declare function stripXmlDeclarations(html: string): string;
