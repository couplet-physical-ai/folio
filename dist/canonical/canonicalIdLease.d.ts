import type { Document } from "@stll/docx-core/model";
import { type IdLease, type LeasedId, type LeasedIdCensus } from "@stll/docx-core/ops";
/**
 * What a session holding an id lease may mint: the lease above every id it
 * minted, and the ids its documents have held, which an edit may restore.
 */
export declare class CanonicalIdLease {
    private current;
    private census;
    private readonly seen;
    private readonly floors;
    constructor(lease: IdLease, document: Document);
    get lease(): IdLease;
    /**
     * The ids `after` introduces, or the first one this session may not mint:
     * every new id lies in the lease or restores one its documents held.
     */
    judge(after: Document): {
        type: "allowed";
        census: LeasedIdCensus;
        ids: readonly LeasedId[];
    } | {
        type: "outside";
        id: LeasedId;
    };
    /**
     * The ids another actor's sequenced edit introduces. The authority checked
     * them against that actor's lease, so they are taken as they come; once
     * published they are held like this session's own.
     */
    admit(after: Document): {
        type: "allowed";
        census: LeasedIdCensus;
        ids: readonly LeasedId[];
    };
    /** Record a published commit: its ids are held, the lease moves past them. */
    commit(census: LeasedIdCensus, ids: readonly LeasedId[]): void;
    /** Add granted blocks, never below an id this session already minted. */
    extend(lease: IdLease): void;
}
