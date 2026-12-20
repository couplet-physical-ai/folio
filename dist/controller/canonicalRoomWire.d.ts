import { Result } from "better-result";
import * as v from "valibot";
import { type IdBlock, type IdLease, IdLeaseRefusal } from "@stll/docx-core/ops";
import type { CanonicalRoomSubmission } from "./canonicalRoomTransport.js";
declare const SUBMISSION: v.VariantSchema<"type", [v.ObjectSchema<{
    readonly type: v.LiteralSchema<"ack", undefined>;
    readonly opId: v.StringSchema<undefined>;
    readonly rev: v.SchemaWithPipe<readonly [v.NumberSchema<undefined>, v.IntegerAction<number, undefined>, v.MinValueAction<number, 0, undefined>]>;
}, undefined>, v.ObjectSchema<{
    readonly type: v.LiteralSchema<"reject", undefined>;
    readonly opId: v.StringSchema<undefined>;
    readonly reason: v.ObjectSchema<{
        readonly reason: v.PicklistSchema<("blockConflict" | "conflict" | "invalidBatch" | "invalidOperation" | "notAdmitted" | "outsideIdLease" | "partConflict" | "staleBase" | "tableRequiresExclusiveEdit" | "unsupportedPair" | "unsupportedSchema")[], undefined>;
        readonly message: v.StringSchema<undefined>;
        readonly opId: v.ExactOptionalSchema<v.StringSchema<undefined>, undefined>;
        readonly opType: v.ExactOptionalSchema<v.PicklistSchema<("addNote" | "createComment" | "createHeaderFooter" | "createNumberingInstance" | "deleteBlocks" | "deleteColumn" | "deleteComment" | "deleteNumberingInstance" | "deleteRange" | "deleteRow" | "deleteTable" | "insertBlocks" | "insertColumn" | "insertContent" | "insertRow" | "insertTable" | "insertText" | "joinBlocks" | "joinInline" | "mergeCells" | "removeHeaderFooter" | "removeNote" | "replaceBlocks" | "replaceInline" | "resolveRevision" | "restoreCommentState" | "restoreStoryParts" | "setCellProps" | "setCommentResolution" | "setContainerBlocks" | "setContentControl" | "setCustomXmlMarkup" | "setPackageResources" | "setParagraphProps" | "setParagraphReview" | "setRevisionInfo" | "setRowProps" | "setRunProps" | "setSectionEndpoint" | "setSectionProps" | "setTable" | "setTableGrid" | "setTableProps" | "setTableRows" | "splitBlock" | "splitCell" | "splitInline" | "updateCommentContent")[], undefined>, undefined>;
        readonly overType: v.ExactOptionalSchema<v.PicklistSchema<("addNote" | "createComment" | "createHeaderFooter" | "createNumberingInstance" | "deleteBlocks" | "deleteColumn" | "deleteComment" | "deleteNumberingInstance" | "deleteRange" | "deleteRow" | "deleteTable" | "insertBlocks" | "insertColumn" | "insertContent" | "insertRow" | "insertTable" | "insertText" | "joinBlocks" | "joinInline" | "mergeCells" | "removeHeaderFooter" | "removeNote" | "replaceBlocks" | "replaceInline" | "resolveRevision" | "restoreCommentState" | "restoreStoryParts" | "setCellProps" | "setCommentResolution" | "setContainerBlocks" | "setContentControl" | "setCustomXmlMarkup" | "setPackageResources" | "setParagraphProps" | "setParagraphReview" | "setRevisionInfo" | "setRowProps" | "setRunProps" | "setSectionEndpoint" | "setSectionProps" | "setTable" | "setTableGrid" | "setTableProps" | "setTableRows" | "splitBlock" | "splitCell" | "splitInline" | "updateCommentContent")[], undefined>, undefined>;
        readonly idKind: v.ExactOptionalSchema<v.PicklistSchema<("comment" | "control" | "paragraph" | "revision")[], undefined>, undefined>;
        readonly part: v.ExactOptionalSchema<v.PicklistSchema<("comments" | "headersFooters" | "media" | "notes" | "numbering" | "relationships" | "revisions" | "sections" | "settings" | "styles")[], undefined>, undefined>;
    }, undefined>;
    readonly headRev: v.SchemaWithPipe<readonly [v.NumberSchema<undefined>, v.IntegerAction<number, undefined>, v.MinValueAction<number, 0, undefined>]>;
}, undefined>, v.ObjectSchema<{
    readonly type: v.LiteralSchema<"disconnected", undefined>;
    readonly opId: v.StringSchema<undefined>;
}, undefined>], undefined>;
declare const GRANTED: v.VariantSchema<"ok", [v.ObjectSchema<{
    readonly ok: v.LiteralSchema<true, undefined>;
    readonly lease: v.ObjectSchema<{
        readonly blocks: v.ArraySchema<v.ObjectSchema<{
            readonly kind: v.PicklistSchema<("comment" | "control" | "paragraph" | "revision")[], undefined>;
            readonly start: v.SchemaWithPipe<readonly [v.NumberSchema<undefined>, v.SafeIntegerAction<number, undefined>, v.MinValueAction<number, 1, undefined>]>;
            readonly end: v.SchemaWithPipe<readonly [v.NumberSchema<undefined>, v.SafeIntegerAction<number, undefined>, v.MinValueAction<number, 1, undefined>]>;
        }, undefined>, undefined>;
    }, undefined>;
}, undefined>, v.ObjectSchema<{
    readonly ok: v.LiteralSchema<false, undefined>;
    readonly refusal: v.ObjectSchema<{
        readonly reason: v.PicklistSchema<("exhausted" | "invalidState" | "notAdmitted" | "notDue" | "unavailable")[], undefined>;
        readonly message: v.StringSchema<undefined>;
        readonly kind: v.ExactOptionalSchema<v.PicklistSchema<("comment" | "control" | "paragraph" | "revision")[], undefined>, undefined>;
    }, undefined>;
}, undefined>], undefined>;
declare const RENEWED: v.VariantSchema<"ok", [v.ObjectSchema<{
    readonly ok: v.LiteralSchema<true, undefined>;
    readonly block: v.ObjectSchema<{
        readonly kind: v.PicklistSchema<("comment" | "control" | "paragraph" | "revision")[], undefined>;
        readonly start: v.SchemaWithPipe<readonly [v.NumberSchema<undefined>, v.SafeIntegerAction<number, undefined>, v.MinValueAction<number, 1, undefined>]>;
        readonly end: v.SchemaWithPipe<readonly [v.NumberSchema<undefined>, v.SafeIntegerAction<number, undefined>, v.MinValueAction<number, 1, undefined>]>;
    }, undefined>;
}, undefined>, v.ObjectSchema<{
    readonly ok: v.LiteralSchema<false, undefined>;
    readonly refusal: v.ObjectSchema<{
        readonly reason: v.PicklistSchema<("exhausted" | "invalidState" | "notAdmitted" | "notDue" | "unavailable")[], undefined>;
        readonly message: v.StringSchema<undefined>;
        readonly kind: v.ExactOptionalSchema<v.PicklistSchema<("comment" | "control" | "paragraph" | "revision")[], undefined>, undefined>;
    }, undefined>;
}, undefined>], undefined>;
declare const FRAME: v.VariantSchema<"type", [v.ObjectSchema<{
    readonly type: v.LiteralSchema<"discover", undefined>;
    readonly from: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>]>;
}, undefined>, v.ObjectSchema<{
    readonly type: v.LiteralSchema<"leader", undefined>;
    readonly term: v.SchemaWithPipe<readonly [v.NumberSchema<undefined>, v.SafeIntegerAction<number, undefined>, v.MinValueAction<number, 1, undefined>]>;
    readonly headRev: v.SchemaWithPipe<readonly [v.NumberSchema<undefined>, v.SafeIntegerAction<number, undefined>, v.MinValueAction<number, 0, undefined>]>;
}, undefined>, v.ObjectSchema<{
    readonly type: v.LiteralSchema<"submit", undefined>;
    readonly term: v.SchemaWithPipe<readonly [v.NumberSchema<undefined>, v.SafeIntegerAction<number, undefined>, v.MinValueAction<number, 1, undefined>]>;
    readonly from: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>]>;
    readonly batch: v.UnknownSchema;
}, undefined>, v.ObjectSchema<{
    readonly type: v.LiteralSchema<"answer", undefined>;
    readonly term: v.SchemaWithPipe<readonly [v.NumberSchema<undefined>, v.SafeIntegerAction<number, undefined>, v.MinValueAction<number, 1, undefined>]>;
    readonly to: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>]>;
    readonly outcome: v.UnknownSchema;
}, undefined>, v.ObjectSchema<{
    readonly type: v.LiteralSchema<"catchUp", undefined>;
    readonly term: v.SchemaWithPipe<readonly [v.NumberSchema<undefined>, v.SafeIntegerAction<number, undefined>, v.MinValueAction<number, 1, undefined>]>;
    readonly from: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>]>;
    readonly afterRev: v.SchemaWithPipe<readonly [v.NumberSchema<undefined>, v.SafeIntegerAction<number, undefined>, v.MinValueAction<number, 0, undefined>]>;
}, undefined>, v.ObjectSchema<{
    readonly type: v.LiteralSchema<"sequenced", undefined>;
    readonly term: v.SchemaWithPipe<readonly [v.NumberSchema<undefined>, v.SafeIntegerAction<number, undefined>, v.MinValueAction<number, 1, undefined>]>;
    readonly to: v.ExactOptionalSchema<v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>]>, undefined>;
    readonly batches: v.ArraySchema<v.UnknownSchema, undefined>;
}, undefined>, v.ObjectSchema<{
    readonly type: v.LiteralSchema<"lease", undefined>;
    readonly term: v.SchemaWithPipe<readonly [v.NumberSchema<undefined>, v.SafeIntegerAction<number, undefined>, v.MinValueAction<number, 1, undefined>]>;
    readonly from: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>]>;
    readonly request: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>]>;
    readonly actor: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>]>;
    readonly kind: v.ExactOptionalSchema<v.PicklistSchema<("comment" | "control" | "paragraph" | "revision")[], undefined>, undefined>;
}, undefined>, v.ObjectSchema<{
    readonly type: v.LiteralSchema<"leaseAnswer", undefined>;
    readonly term: v.SchemaWithPipe<readonly [v.NumberSchema<undefined>, v.SafeIntegerAction<number, undefined>, v.MinValueAction<number, 1, undefined>]>;
    readonly to: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>]>;
    readonly request: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>]>;
    readonly answer: v.UnknownSchema;
}, undefined>, v.ObjectSchema<{
    readonly type: v.LiteralSchema<"presence", undefined>;
    readonly from: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>]>;
    readonly state: v.UnknownSchema;
}, undefined>, v.ObjectSchema<{
    readonly type: v.LiteralSchema<"presenceQuery", undefined>;
    readonly from: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>]>;
}, undefined>], undefined>;
/** One message between a room's contexts; the module header lists them. */
export type CanonicalRoomFrame = v.InferOutput<typeof FRAME>;
export declare const encodeRoomFrame: (frame: CanonicalRoomFrame) => string;
/** A frame as another context sent it; undefined when it is malformed. */
export declare const decodeRoomFrame: (text: string) => CanonicalRoomFrame | undefined;
export type CanonicalWireSubmission = v.InferOutput<typeof SUBMISSION>;
export declare const encodeRoomSubmission: (outcome: CanonicalRoomSubmission) => CanonicalWireSubmission;
/** A submission's answer as another context sent it; undefined when malformed. */
export declare const decodeRoomSubmission: (value: unknown) => CanonicalRoomSubmission | undefined;
export type CanonicalWireLeaseGrant = v.InferOutput<typeof GRANTED>;
export type CanonicalWireLeaseRenewal = v.InferOutput<typeof RENEWED>;
export declare const encodeLeaseGrant: (result: Result<IdLease, IdLeaseRefusal>) => CanonicalWireLeaseGrant;
export declare const decodeLeaseGrant: (value: unknown) => Result<IdLease, IdLeaseRefusal> | undefined;
export declare const encodeLeaseRenewal: (result: Result<IdBlock, IdLeaseRefusal>) => CanonicalWireLeaseRenewal;
export declare const decodeLeaseRenewal: (value: unknown) => Result<IdBlock, IdLeaseRefusal> | undefined;
/**
 * The answer a transport gives a lease call it can no longer forward: the
 * room closed or stopped following its journal before the authority
 * answered. Both lease decoders read it as an `unavailable` refusal.
 */
export declare const UNAVAILABLE_LEASE_ANSWER: CanonicalWireLeaseGrant & CanonicalWireLeaseRenewal;
/**
 * A value as JSON carries it: what a structured clone or a Yjs document
 * would otherwise keep (undefined fields, class instances) is dropped here,
 * on the sending side, so every context reads the same thing.
 */
export declare const toWireJson: (value: unknown) => unknown;
export {};
