// src/compare/note-alignment.ts
import { Result } from "better-result";
import { relationshipTargetPath } from "../docx/copiedPackageParts.js";
import { writePackageParts } from "../docx/ensureParaIds.js";
import {
  mainDocumentPartPath
} from "../docx/mainDocumentPart.js";
import { loadDocxArchive } from "../docx/server/boundedArchive.js";
import { maxOf } from "../utils/extremes.js";
import { compareDocxParseError } from "./types.js";
var NOTE_KINDS = ["footnote", "endnote"];
var MAX_ALIGNED_NOTES = 500;
var MIN_EDITED_NOTE_SIMILARITY = 0.4;
var entryNamed = (reader, path) => {
  const lower = path.replace(/^\//u, "").toLowerCase();
  return reader.paths().find((entry) => entry.toLowerCase() === lower);
};
var textOf = async (reader, path) => {
  const entry = entryNamed(reader, path);
  return entry === undefined ? undefined : await reader.text(entry);
};
var relationshipsPathOf = (part) => {
  const slash = part.lastIndexOf("/");
  return `${part.slice(0, slash + 1)}_rels/${part.slice(slash + 1)}.rels`;
};
var attribute = (element, name) => new RegExp(String.raw`\s(?:\w+:)?${name}\s*=\s*["']([^"']*)["']`, "u").exec(element)?.[1];
var noteText = (xml) => [...xml.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/gu)].map(([, text]) => text).join("").replaceAll(/\s+/gu, " ").trim();
var parseNotes = (xml, kind) => {
  const notes = [];
  const furniture = new Set;
  const element = new RegExp(String.raw`<w:${kind}(?:\s[^>]*?)?(?:/>|>[\s\S]*?</w:${kind}>)`, "gu");
  for (const [note] of xml.matchAll(element)) {
    const start = /^<[^>]*>/u.exec(note)?.[0] ?? "";
    const type = attribute(start, "type");
    const id = Number(attribute(start, "id"));
    if (!Number.isSafeInteger(id))
      return;
    if (type !== undefined && type !== "normal")
      furniture.add(id);
    else
      notes.push({ id, xml: note, text: noteText(note) });
  }
  return { notes, furniture };
};
var readNoteParts = async (reader) => {
  const mainPath = await mainDocumentPartPath(reader);
  if (mainPath === undefined)
    return;
  const mainXml = await textOf(reader, mainPath);
  const relationships = await textOf(reader, relationshipsPathOf(mainPath));
  if (mainXml === undefined)
    return;
  const declared = [
    ...(relationships ?? "").matchAll(/<(?:\w+:)?Relationship\b[^>]*>/gu)
  ].flatMap(([element]) => {
    const type = attribute(element, "Type");
    const target = attribute(element, "Target");
    const kind = NOTE_KINDS.find((name) => type?.endsWith(`/${name}s`));
    if (kind === undefined || target === undefined || attribute(element, "TargetMode") === "External")
      return [];
    const path = entryNamed(reader, relationshipTargetPath(mainPath, target));
    return path === undefined ? [] : [{ kind, path }];
  });
  const unique = [
    ...new Map(declared.map((part) => [`${part.kind}\x00${part.path}`, part])).values()
  ];
  const read = await Promise.all(unique.map(async ({ kind, path }) => ({
    kind,
    path,
    xml: await reader.text(path)
  })));
  const parts = new Map;
  for (const { kind, path, xml } of read) {
    if (xml === undefined || !xml.includes(`<w:${kind}s`))
      continue;
    const parsed = parseNotes(xml, kind);
    if (parsed === undefined)
      return;
    parts.set(kind, { path, xml, ...parsed });
  }
  return { mainPath, mainXml, parts };
};
var referenceElement = (kind) => new RegExp(String.raw`<w:${kind}Reference\b[^>]*>`, "gu");
var inReferenceOrder = (notes, mainXml, kind) => {
  const byId = new Map(notes.map((note) => [note.id, note]));
  const ordered = [];
  const seen = new Set;
  for (const [element] of mainXml.matchAll(referenceElement(kind))) {
    const note = byId.get(Number(attribute(element, "id")));
    if (note === undefined || seen.has(note.id))
      continue;
    seen.add(note.id);
    ordered.push(note);
  }
  for (const note of notes)
    if (!seen.has(note.id))
      ordered.push(note);
  return ordered;
};
var words = (text) => {
  const counts = new Map;
  for (const word of text.toLowerCase().split(/[^\p{L}\p{N}]+/u)) {
    if (word === "")
      continue;
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  return counts;
};
var similarity = (left, right) => {
  const one = words(left);
  const other = words(right);
  let shared = 0;
  let total = 0;
  for (const [word, count] of one) {
    shared += Math.min(count, other.get(word) ?? 0);
    total += count;
  }
  for (const count of other.values())
    total += count;
  return total === 0 ? 1 : 2 * shared / total;
};
var commonSubsequence = (left, right, score) => {
  const rows = left.length + 1;
  const columns = right.length + 1;
  const table = new Float64Array(rows * columns);
  for (let i = left.length - 1;i >= 0; i -= 1) {
    for (let j = right.length - 1;j >= 0; j -= 1) {
      const leftItem = left[i];
      const rightItem = right[j];
      const gain = score(leftItem, rightItem);
      const diagonal = gain > 0 ? gain + (table[(i + 1) * columns + j + 1] ?? 0) : 0;
      table[i * columns + j] = Math.max(diagonal, table[(i + 1) * columns + j] ?? 0, table[i * columns + j + 1] ?? 0);
    }
  }
  const pairs = [];
  let i = 0;
  let j = 0;
  while (i < left.length && j < right.length) {
    const here = table[i * columns + j] ?? 0;
    const gain = score(left[i], right[j]);
    if (gain > 0 && here === gain + (table[(i + 1) * columns + j + 1] ?? 0)) {
      pairs.push([i, j]);
      i += 1;
      j += 1;
    } else if (here === (table[(i + 1) * columns + j] ?? 0)) {
      i += 1;
    } else {
      j += 1;
    }
  }
  return pairs;
};
var pairNotes = (base, revised) => {
  const paired = new Map;
  const anchors = commonSubsequence(base, revised, (a, b) => a.text === b.text ? 1 : 0);
  let baseStart = 0;
  let revisedStart = 0;
  for (const [baseEnd, revisedEnd] of [
    ...anchors,
    [base.length, revised.length]
  ]) {
    const baseGap = base.slice(baseStart, baseEnd);
    const revisedGap = revised.slice(revisedStart, revisedEnd);
    const gapPairs = baseGap.length === revisedGap.length ? baseGap.map((_, index) => [index, index]) : commonSubsequence(baseGap, revisedGap, (a, b) => {
      const alike = similarity(a.text, b.text);
      return alike >= MIN_EDITED_NOTE_SIMILARITY ? alike : 0;
    });
    for (const [i, j] of gapPairs) {
      const baseNote = baseGap[i];
      const revisedNote = revisedGap[j];
      if (baseNote && revisedNote)
        paired.set(revisedNote.id, baseNote.id);
    }
    const baseAnchor = base[baseEnd];
    const revisedAnchor = revised[revisedEnd];
    if (baseAnchor && revisedAnchor)
      paired.set(revisedAnchor.id, baseAnchor.id);
    baseStart = baseEnd + 1;
    revisedStart = revisedEnd + 1;
  }
  return paired;
};
var withId = (element, id) => element.replace(/(\s(?:\w+:)?id\s*=\s*["'])[^"']*(["'])/u, (_, open, close) => `${open}${String(id)}${close}`);
var renumber = (xml, kind, element, ids) => xml.replaceAll(element === "reference" ? referenceElement(kind) : new RegExp(String.raw`<w:${kind}(?:\s[^>]*)?>`, "gu"), (start) => {
  const id = ids.get(Number(attribute(start, "id")));
  return id === undefined ? start : withId(start, id);
});
var copiedNoteOf = (note, id, basePartXml) => {
  const start = /^<[^>]*>/u.exec(note.xml)?.[0];
  if (start === undefined || start.endsWith("/>"))
    return;
  if (/\sr:\w+\s*=|<w:comment(?:Reference|RangeStart|RangeEnd)\b/u.test(note.xml))
    return;
  const root = /<w:(?:foot|end)notes\b[^>]*>/u.exec(basePartXml)?.[0] ?? "";
  const declared = new Set([...root.matchAll(/\sxmlns:(\w+)\s*=/gu)].map(([, prefix]) => prefix));
  for (const [, prefix] of note.xml.matchAll(/<\/?(\w+):|\s(\w+):\w+\s*=/gu)) {
    if (prefix !== undefined && prefix !== "xml" && !declared.has(prefix))
      return;
  }
  return `${withId(start, id)}${note.xml.slice(start.length)}`;
};
var withAddedNotes = ({
  basePart,
  kind,
  added,
  revisedInReferenceOrder,
  paired
}) => {
  const close = basePart.xml.lastIndexOf(`</w:${kind}s>`);
  if (close < 0)
    return;
  const offsetOfBaseNote = new Map;
  let searchFrom = 0;
  for (const note of basePart.notes) {
    const offset = basePart.xml.indexOf(note.xml, searchFrom);
    if (offset < 0)
      return;
    offsetOfBaseNote.set(note.id, offset);
    searchFrom = offset + note.xml.length;
  }
  const copiesAt = new Map;
  let waiting = [];
  for (const note of revisedInReferenceOrder) {
    const copy = added.get(note.id);
    if (copy !== undefined) {
      waiting.push(copy);
      continue;
    }
    const baseId = paired.get(note.id);
    const offset = baseId === undefined ? undefined : offsetOfBaseNote.get(baseId);
    if (offset === undefined || waiting.length === 0)
      continue;
    copiesAt.set(offset, [...copiesAt.get(offset) ?? [], ...waiting]);
    waiting = [];
  }
  copiesAt.set(close, [...copiesAt.get(close) ?? [], ...waiting]);
  let xml = "";
  let from = 0;
  for (const offset of [...copiesAt.keys()].toSorted((a, b) => a - b)) {
    xml += basePart.xml.slice(from, offset) + (copiesAt.get(offset) ?? []).join("");
    from = offset;
  }
  return xml + basePart.xml.slice(from);
};
var readSide = async (bytes, side) => {
  const read = await Result.tryPromise({
    try: async () => {
      const archive = await loadDocxArchive(bytes);
      return await readNoteParts({
        paths: () => archive.entries,
        text: async (path) => await archive.readEntryString(path) ?? undefined
      });
    },
    catch: (cause) => compareDocxParseError(side, cause)
  });
  if (read.isOk() || read.error.refusal.type === "limit")
    return read;
  return Result.ok(undefined);
};
var alignNoteIdentities = async (base, target) => {
  const baseRead = await readSide(base, "base");
  if (baseRead.isErr())
    return Result.err(baseRead.error);
  const targetRead = await readSide(target, "target");
  if (targetRead.isErr())
    return Result.err(targetRead.error);
  const baseParts = baseRead.value;
  const targetParts = targetRead.value;
  if (baseParts === undefined || targetParts === undefined)
    return Result.ok({ base, target });
  return Result.ok(await alignedNotePackages({ base, target, baseParts, targetParts }));
};
var alignedNotePackages = async ({
  base,
  target,
  baseParts,
  targetParts
}) => {
  const unchanged = { base, target };
  let targetMain = targetParts.mainXml;
  const targetPartXml = new Map;
  const basePartXml = new Map;
  for (const kind of NOTE_KINDS) {
    const revisedPart = targetParts.parts.get(kind);
    const basePart = baseParts.parts.get(kind);
    if (revisedPart === undefined || basePart === undefined)
      continue;
    if (revisedPart.notes.length > MAX_ALIGNED_NOTES || basePart.notes.length > MAX_ALIGNED_NOTES)
      continue;
    const revisedInReferenceOrder = inReferenceOrder(revisedPart.notes, targetParts.mainXml, kind);
    const paired = pairNotes(inReferenceOrder(basePart.notes, baseParts.mainXml, kind), revisedInReferenceOrder);
    const taken = new Set([
      ...basePart.notes.map(({ id }) => id),
      ...basePart.furniture,
      ...revisedPart.furniture
    ]);
    if ([...paired.values()].some((id) => revisedPart.furniture.has(id)))
      continue;
    let nextId = maxOf(taken, 0) + 1;
    const ids = new Map;
    const added = new Map;
    for (const note of revisedPart.notes) {
      const pairedId = paired.get(note.id);
      if (pairedId !== undefined) {
        ids.set(note.id, pairedId);
        continue;
      }
      const id = nextId;
      const copy = copiedNoteOf(note, id, basePart.xml);
      if (copy !== undefined)
        added.set(note.id, copy);
      ids.set(note.id, id);
      nextId += 1;
    }
    if ([...ids].every(([from, to]) => from === to) && added.size === 0)
      continue;
    targetMain = renumber(targetMain, kind, "reference", ids);
    targetPartXml.set(revisedPart.path, renumber(revisedPart.xml, kind, "note", ids));
    if (added.size > 0) {
      const withCopies = withAddedNotes({
        basePart,
        kind,
        added,
        revisedInReferenceOrder,
        paired
      });
      if (withCopies === undefined)
        return unchanged;
      basePartXml.set(basePart.path, withCopies);
    }
  }
  if (targetPartXml.size === 0 && basePartXml.size === 0)
    return unchanged;
  if (targetPartXml.size > 0) {
    targetPartXml.set(targetParts.mainPath, targetMain);
  }
  const rewrite = async (bytes, updates) => updates.size === 0 ? bytes : (await writePackageParts(bytes, updates)).slice().buffer;
  const written = await Result.tryPromise(async () => ({
    base: await rewrite(base, basePartXml),
    target: await rewrite(target, targetPartXml)
  }));
  return written.isOk() ? written.value : unchanged;
};
export {
  alignNoteIdentities
};
