// src/docx/listModelNormalization.ts
import { panic } from "better-result";
import { finalizeParagraphFormatting } from "@stll/docx-core/model";
import {
  DOCUMENT_OP_TYPES,
  OP_STORIES,
  paragraphPropertySnapshotToken,
  registerParagraphPropertySnapshot,
  replaceStoryBody,
  reviewFieldsOf,
  storyBody,
  textBoxContentsIn,
  withBodyContent,
  withParagraphRenderings
} from "@stll/docx-core/ops";
import {
  effectiveParagraphNumberingReference,
  paragraphNumberingSourcesFromBoundary
} from "../prosemirror/numberingAttr.js";
import { listLevelModelIndentation } from "../prosemirror/styles/resolvedStyleAttrs.js";
import { createStyleResolver } from "../prosemirror/styles/styleResolver.js";
import { canonicalJson } from "../utils/canonicalJson.js";
import {
  foldListNumberFields,
  planParagraphListNumberFold,
  unfoldedListNumberContent
} from "./foldedListNumberFields.js";
import {
  computeListMarker,
  counterCellOf,
  listCounterStep,
  replayListCounterStep,
  restoreListCounters,
  snapshotListCounters,
  startedLevelKey
} from "./listMarkerComputation.js";
import { listRenderingDefinitionsMatch } from "./listRendering.js";
import { computeListRendering, getCachedNumberingMap } from "./numberingParser.js";
import {
  assignParagraphIndentationProjection,
  cloneParagraphWithPropertySource,
  paragraphFormattingWithAuthoredIndentation,
  sameParagraphIndentationProjection,
  sealParagraphFacts,
  withStatedIndentationBaseline
} from "./paragraphPropertySource.js";
var CHECKPOINT_SPACING = 32;
var paragraphsIn = (block) => {
  switch (block.type) {
    case "paragraph":
      return [block];
    case "blockSdt":
    case "blockCustomXml":
      return block.content.flatMap(paragraphsIn);
    case "table":
      return block.rows.flatMap((row) => row.cells.flatMap((cell) => cell.content.flatMap(paragraphsIn)));
    default:
      return [];
  }
};
var recordOf = (input, settled, steps, before) => {
  const paragraphs = paragraphsIn(input);
  for (const paragraph of paragraphs)
    sealParagraphFacts(paragraph);
  return {
    input,
    settled,
    snapshotTokens: paragraphs.map(paragraphPropertySnapshotToken),
    steps,
    before
  };
};
var stillSettled = (block, record) => {
  if (!record.settled || block !== record.input)
    return false;
  const paragraphs = paragraphsIn(block);
  return paragraphs.length === record.snapshotTokens.length && paragraphs.every((paragraph, index) => paragraphPropertySnapshotToken(paragraph) === record.snapshotTokens[index]);
};
var storyKey = (story) => {
  if (story === OP_STORIES.MAIN)
    return story;
  return "rId" in story ? `${story.kind}:${story.rId}` : `${story.kind}:${String(story.id)}`;
};
var freshCounters = (numbering) => ({
  numbering,
  listCounters: new Map,
  abstractCounters: new Map,
  startedLevels: new Set
});
var countersAt = (records, index, counters) => {
  let from = Math.min(index, records.length);
  while (from > 0 && records[from]?.before === undefined)
    from -= 1;
  const before = records[from]?.before;
  if (before !== undefined)
    restoreListCounters(counters, before);
  else
    from = 0;
  for (let at = from;at < index; at += 1)
    for (const step of (records[at] ?? panic("A list normalization lost a block.")).steps)
      replayListCounterStep(counters, step);
  return from;
};

class CounterView {
  bindings = new Map;
  arrays = new Map;
  counters;
  constructor(counters) {
    this.counters = counters;
    for (const values of counters.listCounters.values())
      this.bind(values);
    for (const values of counters.abstractCounters.values())
      this.bind(values);
  }
  bind(values) {
    const cell = counterCellOf(values);
    this.bindings.set(cell, (this.bindings.get(cell) ?? 0) + 1);
    this.arrays.set(cell, values);
  }
  unbind(values) {
    const cell = counterCellOf(values);
    const left = (this.bindings.get(cell) ?? panic("A list counter array was not bound.")) - 1;
    if (left > 0)
      this.bindings.set(cell, left);
    else {
      this.bindings.delete(cell);
      this.arrays.delete(cell);
    }
  }
  advanced(advance) {
    if (advance === null)
      return;
    if (advance.listBefore !== advance.counters) {
      if (advance.listBefore !== undefined)
        this.unbind(advance.listBefore);
      this.bind(advance.counters);
    }
    if (advance.abstractNumId !== null && advance.abstractBefore !== advance.counters) {
      if (advance.abstractBefore !== undefined)
        this.unbind(advance.abstractBefore);
      this.bind(advance.counters);
    }
  }
  cells() {
    return this.arrays.keys();
  }
  cell(cell) {
    return this.arrays.get(cell);
  }
}
var cellOrNone = (values) => values === undefined ? undefined : counterCellOf(values);
var samePart = (part, left, right) => {
  const l = left.counters;
  const r = right.counters;
  const id = Number(part.slice(1));
  switch (part[0]) {
    case "n":
      return cellOrNone(l.listCounters.get(id)) === cellOrNone(r.listCounters.get(id));
    case "a":
      return cellOrNone(l.abstractCounters.get(id)) === cellOrNone(r.abstractCounters.get(id));
    case "s":
      return l.startedLevels.has(id) === r.startedLevels.has(id);
    default: {
      const a = left.cell(id);
      const b = right.cell(id);
      if (a === undefined || b === undefined)
        return a === b;
      return a.length === b.length && a.every((value, level) => Object.is(value, b[level]));
    }
  }
};
var partsOf = (advance) => {
  if (advance === null)
    return [];
  const parts = [
    `n${String(advance.numId)}`,
    `s${String(startedLevelKey(advance.numId, advance.level))}`,
    `c${String(counterCellOf(advance.counters))}`
  ];
  if (advance.abstractNumId !== null)
    parts.push(`a${String(advance.abstractNumId)}`);
  if (advance.listBefore !== undefined)
    parts.push(`c${String(counterCellOf(advance.listBefore))}`);
  if (advance.abstractBefore !== undefined)
    parts.push(`c${String(counterCellOf(advance.abstractBefore))}`);
  return parts;
};
var differingParts = (left, right) => {
  const parts = new Set;
  for (const view of [left, right]) {
    for (const numId of view.counters.listCounters.keys())
      parts.add(`n${String(numId)}`);
    for (const abstractNumId of view.counters.abstractCounters.keys())
      parts.add(`a${String(abstractNumId)}`);
    for (const started of view.counters.startedLevels)
      parts.add(`s${String(started)}`);
    for (const cell of view.cells())
      parts.add(`c${String(cell)}`);
  }
  for (const part of parts)
    if (samePart(part, left, right))
      parts.delete(part);
  return parts;
};

class ListNormalizationCache {
  inputs;
  runs = new Map;
  normalized = new Map;
  spacing;
  constructor({
    checkpointSpacing = CHECKPOINT_SPACING
  } = {}) {
    this.spacing = checkpointSpacing;
  }
  use(inputs) {
    if (this.inputs !== undefined && this.inputs.styles === inputs.styles && this.inputs.numbering === inputs.numbering)
      return;
    this.inputs = inputs;
    this.runs = new Map;
  }
  normalizedBlocks(story) {
    return this.normalized.get(storyKey(story)) ?? 0;
  }
  story(story, blocks, counters, normalize) {
    const key = storyKey(story);
    const old = this.runs.get(key) ?? [];
    const length = blocks.length;
    const shift = length - old.length;
    const settledAt = (index, oldIndex) => {
      const record = old[oldIndex];
      const block = blocks[index];
      return record !== undefined && block !== undefined && stillSettled(block, record);
    };
    let prefix = 0;
    while (prefix < length && settledAt(prefix, prefix))
      prefix += 1;
    let suffix = 0;
    while (suffix < length - prefix && suffix < old.length - prefix && settledAt(length - 1 - suffix, old.length - 1 - suffix))
      suffix += 1;
    let sinceCheckpoint = prefix - countersAt(old, prefix, counters);
    let records = old.slice(0, prefix);
    const replaced = [];
    let normalized = 0;
    const next = (index) => {
      const block = blocks[index] ?? panic("A story lost a block.");
      const before = sinceCheckpoint >= this.spacing ? snapshotListCounters(counters) : undefined;
      if (before !== undefined)
        sinceCheckpoint = 0;
      const advances = [];
      const steps = [];
      const { output, settled } = normalize(block, (advance) => {
        advances.push(advance);
        steps.push(listCounterStep(advance));
      });
      sinceCheckpoint += 1;
      normalized += 1;
      if (output !== block)
        replaced.push([index, output]);
      records.push(recordOf(output, output === block ? settled : true, steps, before));
      return advances;
    };
    let index = prefix;
    for (;index < length - suffix; index += 1)
      next(index);
    if (index < length) {
      const earlier = freshCounters(counters.numbering);
      countersAt(old, index - shift, earlier);
      const live = new CounterView(counters);
      const was = new CounterView(earlier);
      const differing = differingParts(live, was);
      while (differing.size > 0 && index < length) {
        const advances = next(index);
        for (const advance of advances)
          live.advanced(advance);
        const record = old[index - shift] ?? panic("A kept list normalization lost a block.");
        const advancesBefore = record.steps.map((step) => replayListCounterStep(earlier, step));
        for (const advance of advancesBefore)
          was.advanced(advance);
        for (const part of [...advances, ...advancesBefore].flatMap(partsOf))
          if (samePart(part, live, was))
            differing.delete(part);
          else
            differing.add(part);
        index += 1;
      }
      records = records.concat(old.slice(index - shift));
    }
    this.runs.set(key, records);
    this.normalized.set(key, normalized);
    return replaced;
  }
  held(story, blocks, replaced) {
    const key = storyKey(story);
    const records = this.runs.get(key);
    if (records === undefined)
      return;
    let next;
    for (const [index, output] of replaced) {
      const block = blocks[index];
      const record = records[index];
      if (block === undefined || block === output || record === undefined || record.input !== output)
        continue;
      next ??= [...records];
      next[index] = recordOf(block, record.settled, record.steps, record.before);
    }
    if (next !== undefined)
      this.runs.set(key, next);
  }
}
var normalizeContainedBlocks = (blocks, inputs, counters, observe) => {
  let changed = false;
  const next = blocks.map((block) => {
    const output = normalizeBlock(block, inputs, counters, observe);
    if (output !== block)
      changed = true;
    return output;
  });
  return changed ? next : blocks;
};
var normalizeBlock = (paragraph, inputs, counters, observe) => {
  const { styles, story, recordInverse } = inputs;
  const { numbering } = counters;
  if (paragraph.type === "blockSdt" || paragraph.type === "blockCustomXml") {
    const content = normalizeContainedBlocks(paragraph.content, inputs, counters, observe);
    return content === paragraph.content ? paragraph : { ...paragraph, content: [...content] };
  }
  if (paragraph.type === "table") {
    let rowsChanged = false;
    const rows = paragraph.rows.map((row) => {
      let cellsChanged = false;
      const cells = row.cells.map((cell) => {
        const content = normalizeContainedBlocks(cell.content, inputs, counters, observe);
        if (content === cell.content)
          return cell;
        cellsChanged = true;
        return { ...cell, content: [...content] };
      });
      if (!cellsChanged)
        return row;
      rowsChanged = true;
      return { ...row, cells };
    });
    return rowsChanged ? { ...paragraph, rows } : paragraph;
  }
  if (paragraph.type !== "paragraph")
    return paragraph;
  const stated = withStatedIndentationBaseline(paragraph);
  if (stated !== paragraph)
    return normalizeBlock(stated, inputs, counters, observe);
  registerParagraphPropertySnapshot({
    paragraph,
    snapshot: paragraphFormattingWithAuthoredIndentation(paragraph)
  });
  const formatting = paragraph.formatting;
  const next = cloneParagraphWithPropertySource(paragraph, {});
  const styleNumbering = formatting?.styleId ? styles.resolveParagraphStyle(formatting.styleId).paragraphFormatting?.numPr : undefined;
  if (styleNumbering !== undefined && (formatting?.numPr === undefined || formatting.numPr.kind === "levelOnly")) {
    next.formatting = { ...formatting, numPrFromStyle: styleNumbering };
  }
  if (formatting?.numPrFromStyle !== undefined && (formatting.styleId !== undefined && styleNumbering === undefined || formatting.numPr?.kind === "reference" || formatting.numPr?.kind === "none")) {
    next.formatting = { ...formatting };
    delete next.formatting.numPrFromStyle;
  }
  const numPr = effectiveParagraphNumberingReference(paragraphNumberingSourcesFromBoundary({
    numPr: next.formatting?.numPr,
    numPrFromStyle: next.formatting?.numPrFromStyle
  }));
  if (paragraph.listRendering === undefined && formatting?.numPrFromStyle === undefined && next.formatting?.numPrFromStyle === undefined && (numPr?.kind !== "reference" || numbering === null)) {
    observe(computeListMarker(paragraph, counters));
    return paragraph;
  }
  const definition = numPr?.kind === "reference" && numbering !== null ? computeListRendering(numPr, numbering) : null;
  const cached = paragraph.listRendering;
  const rendering = definition !== null && cached !== undefined && listRenderingDefinitionsMatch(cached, definition) ? { ...cached } : definition;
  const authoredFormatting = paragraphFormattingWithAuthoredIndentation(next);
  const inherited = listLevelModelIndentation({
    styleFormatting: styles.resolveParagraphStyle(next.formatting?.styleId).paragraphFormatting,
    numberingSource: next.formatting?.numPr?.kind === "reference" || next.formatting?.numPrFromStyle === undefined ? "paragraph" : "style",
    numPr: numPr?.kind === "reference" ? { numId: numPr.numId, ilvl: numPr.ilvl ?? 0 } : undefined,
    numbering
  });
  assignParagraphIndentationProjection({
    paragraph: next,
    authored: authoredFormatting,
    inherited
  });
  if (rendering === null)
    delete next.listRendering;
  else {
    const fields = foldListNumberFields(paragraph.content.map(unfoldedListNumberContent), () => {
      return;
    }).fieldCount;
    if (fields === 0)
      delete rendering.implicitChildLevelAdvances;
    else
      rendering.implicitChildLevelAdvances = fields;
    const template = rendering.markerTemplate ?? rendering.marker;
    const fold = planParagraphListNumberFold(paragraph.content, !rendering.isBullet && template !== "" && !template.includes("\t"));
    if (fold.suffix === undefined)
      delete rendering.foldedMarkerSuffix;
    else
      rendering.foldedMarkerSuffix = fold.suffix;
    const child = numbering?.getLevel(rendering.numId, rendering.level + 1)?.pPr;
    if (fold.suffix !== undefined && child?.hangingIndent === true && child.indentFirstLine !== undefined && child.indentFirstLine < 0)
      rendering.markerSecondSlotOffsetTwips = -child.indentFirstLine;
    else
      delete rendering.markerSecondSlotOffsetTwips;
    rendering.marker = rendering.foldedMarkerSuffix !== undefined && !template.includes("\t") ? `${template}	${rendering.foldedMarkerSuffix}` : template;
    next.listRendering = rendering;
  }
  observe(computeListMarker(next, counters));
  registerParagraphPropertySnapshot({
    paragraph: next,
    snapshot: authoredFormatting
  });
  const finalizedFormatting = finalizeParagraphFormatting(next.formatting);
  if (finalizedFormatting === undefined)
    delete next.formatting;
  if (canonicalJson(next.formatting) !== canonicalJson(formatting))
    recordInverse(() => ({
      type: DOCUMENT_OP_TYPES.SET_PARAGRAPH_REVIEW,
      story,
      blockId: paragraph.paraId ?? panic("Canonical numbering normalization requires paragraph identities."),
      expected: reviewFieldsOf(next),
      review: reviewFieldsOf(paragraph)
    }));
  if (finalizeParagraphFormatting(formatting) === formatting && sameParagraphIndentationProjection({ left: next, right: paragraph }) && canonicalJson(next.formatting) === canonicalJson(formatting) && canonicalJson(next.listRendering) === canonicalJson(cached)) {
    return paragraph;
  }
  return next;
};
var renderedParagraphs = (block, output) => {
  if (block === output)
    return [];
  if (block.type === "paragraph" && output.type === "paragraph")
    return [[block, output]];
  const within = (blocks, outputs) => blocks.length === outputs.length ? blocks.flatMap((child, index) => {
    const rendered = outputs[index];
    return rendered === undefined ? [] : renderedParagraphs(child, rendered);
  }) : panic("List normalization replaces only paragraphs.");
  if (block.type === "table" && output.type === "table")
    return block.rows.flatMap((row, rowIndex) => row.cells.flatMap((cell, cellIndex) => {
      const renderedCell = output.rows[rowIndex]?.cells[cellIndex];
      return renderedCell === undefined ? panic("List normalization replaces only paragraphs.") : within(cell.content, renderedCell.content);
    }));
  if (block.type === "blockSdt" && output.type === "blockSdt" || block.type === "blockCustomXml" && output.type === "blockCustomXml")
    return within(block.content, output.content);
  return panic("List normalization replaces only paragraphs.");
};
var normalizeListModelRendering = (document, { inverse: inverseMode = "record", cache } = {}) => {
  const inverse = [];
  let recorded = 0;
  const recordInverse = (operation) => {
    recorded += 1;
    if (inverseMode === "record")
      inverse.unshift(operation());
  };
  const packageInputs = {
    styles: document.package.styles,
    numbering: document.package.numbering
  };
  cache?.use(packageInputs);
  const styles = createStyleResolver(packageInputs.styles);
  const numbering = packageInputs.numbering === undefined ? null : getCachedNumberingMap(packageInputs.numbering);
  const replacedIn = (body, story) => {
    const counters = freshCounters(numbering);
    const inputs = {
      styles,
      story,
      recordInverse
    };
    return cache === undefined ? body.content.flatMap((block, index) => {
      const output = normalizeBlock(block, inputs, counters, () => {});
      return output === block ? [] : [[index, output]];
    }) : cache.story(story, body.content, counters, (block, observe) => {
      const before = recorded;
      const output = normalizeBlock(block, inputs, counters, observe);
      return { output, settled: output === block && recorded === before };
    });
  };
  const withReplaced = (target, story, body, replaced) => {
    const renderings = new Map;
    let byPlace = false;
    for (const [index, output] of replaced) {
      const block = body.content[index];
      if (block === undefined)
        return panic("List normalization replaces only paragraphs.");
      for (const [paragraph, rendered] of renderedParagraphs(block, output)) {
        const known = renderings.get(paragraph);
        if (known !== undefined && known !== rendered)
          byPlace = true;
        renderings.set(paragraph, rendered);
      }
    }
    const rendered = byPlace ? undefined : withParagraphRenderings({ document: target, story, renderings });
    if (rendered !== undefined)
      return rendered;
    const content = [...body.content];
    for (const [index, output] of replaced)
      content[index] = output;
    return replaceStoryBody({
      document: target,
      story,
      body: { ...body, ...withBodyContent(body, content) }
    });
  };
  const pkg = document.package;
  const stories = [
    { story: OP_STORIES.MAIN, body: pkg.document },
    ...[...pkg.headers ?? []].map(([rId, body]) => ({
      story: { kind: "header", rId },
      body
    })),
    ...[...pkg.footers ?? []].map(([rId, body]) => ({
      story: { kind: "footer", rId },
      body
    })),
    ...(pkg.footnotes ?? []).map((body) => ({
      story: { kind: "footnote", id: body.id },
      body
    })),
    ...(pkg.endnotes ?? []).map((body) => ({
      story: { kind: "endnote", id: body.id },
      body
    }))
  ];
  const renderedInTextBoxes = (target, story) => {
    const renderings = new Map;
    const inputs = { styles, story, recordInverse };
    for (const content of textBoxContentsIn(target, story)) {
      const counters = freshCounters(numbering);
      for (const block of content)
        for (const [paragraph, rendered] of renderedParagraphs(block, normalizeBlock(block, inputs, counters, () => {}))) {
          const known = renderings.get(paragraph);
          if (known !== undefined && known !== rendered)
            panic("A text box paragraph stands at one place.");
          renderings.set(paragraph, rendered);
        }
    }
    return renderings;
  };
  let normalized = document;
  for (const { story, body } of stories) {
    const replaced = replacedIn(body, story);
    normalized = withReplaced(normalized, story, body, replaced);
    if (cache !== undefined && replaced.length > 0)
      cache.held(story, storyBody(normalized, story).content, replaced);
    const boxRenderings = renderedInTextBoxes(normalized, story);
    if (boxRenderings.size > 0)
      normalized = withParagraphRenderings({
        document: normalized,
        story,
        renderings: boxRenderings
      }) ?? panic("A text box paragraph stands at one place.");
  }
  return { document: normalized, inverse };
};
export {
  ListNormalizationCache,
  normalizeListModelRendering
};
