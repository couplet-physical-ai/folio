/**
 * The body text a date content control shows for its bound ISO date.
 *
 * The `w:dateFormat` tokens (yyyy/MM/dd/MMMM/HH/mm/ss/AM/PM, etc.) are the
 * ones `formatDate` implements for the fields engine; reusing it keeps both
 * surfaces consistent. One owner for the headless helpers and the editor
 * command, so the two cannot write different bodies for one date.
 */
/**
 * `isoDate` written in `dateFormat`, or `isoDate` unchanged when it does not
 * parse or there is no format: degrading is better than corrupting the body.
 */
export declare const formatSdtDateBody: (isoDate: string, dateFormat: string | undefined) => string;
