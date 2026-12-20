/**
 * Localized relative position labels for `REF \p` and `PAGEREF \p` fields
 * (ECMA-376 Part 1 §17.16.5.45 and §17.16.5.51).
 *
 * Labels are selected by the field's OOXML language (`w:lang`), never the host
 * application's UI locale.
 */
export type RelativePositionLabels = {
    readonly above: string;
    readonly below: string;
    /** Template containing `{page}` placeholder(s) for cross-page PAGEREF `\p`. */
    readonly onPage: string;
};
declare const RELATIVE_POSITION_LABELS: {
    readonly ar: {
        readonly above: "أعلى";
        readonly below: "أدناه";
        readonly onPage: "في صفحة {page}";
    };
    readonly cs: {
        readonly above: "výše";
        readonly below: "níže";
        readonly onPage: "na straně {page}";
    };
    readonly da: {
        readonly above: "ovenfor";
        readonly below: "nedenfor";
        readonly onPage: "på side {page}";
    };
    readonly de: {
        readonly above: "oben";
        readonly below: "unten";
        readonly onPage: "auf Seite {page}";
    };
    readonly en: {
        readonly above: "above";
        readonly below: "below";
        readonly onPage: "on page {page}";
    };
    readonly es: {
        readonly above: "arriba";
        readonly below: "abajo";
        readonly onPage: "en la página {page}";
    };
    readonly fi: {
        readonly above: "yllä";
        readonly below: "alla";
        readonly onPage: "sivulla {page}";
    };
    readonly fr: {
        readonly above: "ci-dessus";
        readonly below: "ci-dessous";
        readonly onPage: "page {page}";
    };
    readonly he: {
        readonly above: "למעלה";
        readonly below: "למטה";
        readonly onPage: "בעמוד {page}";
    };
    readonly hi: {
        readonly above: "ऊपर";
        readonly below: "नीचे";
        readonly onPage: "पृष्ठ {page} पर";
    };
    readonly id: {
        readonly above: "di atas";
        readonly below: "di bawah";
        readonly onPage: "di halaman {page}";
    };
    readonly it: {
        readonly above: "sopra";
        readonly below: "sotto";
        readonly onPage: "a pagina {page}";
    };
    readonly ja: {
        readonly above: "上";
        readonly below: "下";
        readonly onPage: "{page} ページ";
    };
    readonly ko: {
        readonly above: "위";
        readonly below: "아래";
        readonly onPage: "{page}페이지";
    };
    readonly nb: {
        readonly above: "ovenfor";
        readonly below: "nedenfor";
        readonly onPage: "på side {page}";
    };
    readonly nl: {
        readonly above: "boven";
        readonly below: "onder";
        readonly onPage: "op pagina {page}";
    };
    readonly no: {
        readonly above: "ovenfor";
        readonly below: "nedenfor";
        readonly onPage: "på side {page}";
    };
    readonly pl: {
        readonly above: "powyżej";
        readonly below: "poniżej";
        readonly onPage: "na stronie {page}";
    };
    readonly pt: {
        readonly above: "acima";
        readonly below: "abaixo";
        readonly onPage: "na página {page}";
    };
    readonly ru: {
        readonly above: "выше";
        readonly below: "ниже";
        readonly onPage: "на странице {page}";
    };
    readonly sk: {
        readonly above: "vyššie";
        readonly below: "nižšie";
        readonly onPage: "na strane {page}";
    };
    readonly sv: {
        readonly above: "ovan";
        readonly below: "nedan";
        readonly onPage: "på sidan {page}";
    };
    readonly tr: {
        readonly above: "yukarıda";
        readonly below: "aşağıda";
        readonly onPage: "sayfa {page}";
    };
    readonly zh: {
        readonly above: "上方";
        readonly below: "下方";
        readonly onPage: "第 {page} 页";
    };
};
export type SupportedPositionLanguage = keyof typeof RELATIVE_POSITION_LABELS;
/** Extract the primary BCP-47 language subtag from an OOXML `w:lang` value. */
export declare function primaryLanguageSubtag(language: string | undefined): string;
/** Return the relative-position label set for `language`, defaulting to English. */
export declare function getRelativePositionLabels(language: string | undefined): RelativePositionLabels;
export type FormatRelativePositionOptions = {
    language: string | undefined;
    relation: "above" | "below" | "onPage";
    formattedPage?: string;
};
/**
 * Format a relative position label for `REF \p` or `PAGEREF \p`.
 * Replaces every `{page}` placeholder in the `onPage` template.
 */
export declare function formatRelativePosition({ language, relation, formattedPage, }: FormatRelativePositionOptions): string;
export {};
