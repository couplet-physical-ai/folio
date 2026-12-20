/**
 * `xml` with `markup` as the last child of its root element, whose qualified
 * name is `rootName`. The authored bytes around it stay as they are.
 */
export declare const appendToXmlRoot: (xml: string, { rootName, markup }: {
    rootName: string;
    markup: string;
}) => string;
