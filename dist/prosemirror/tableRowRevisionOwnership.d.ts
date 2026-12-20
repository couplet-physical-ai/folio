type TableRowRevisionCompanionOptions = {
    row: {
        id: number;
        author?: string | undefined;
        date?: string | null | undefined;
    };
    candidate: {
        id: unknown;
        author: unknown;
        date: unknown;
    };
};
/**
 * A row's structural and inline marks can share a revision id. Word can also
 * mint separate ids for them, so a matching author and known date count too.
 */
export declare const isTableRowRevisionCompanion: ({ row, candidate, }: TableRowRevisionCompanionOptions) => boolean;
export {};
