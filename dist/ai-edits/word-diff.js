// src/ai-edits/word-diff.ts
var WORD_DIFF_GRANULARITIES = Object.freeze(["word", "character"]);
var WHITESPACE = /\s/u;
var SEPARATOR_ONLY = /^[\s\p{P}]*$/u;
var CONTENT_PUNCTUATION = /[§¶]/u;
var MAX_SEPARATOR_ONLY_MATCH_UNITS = 3;
var MINIMUM_ISOLATED_MATCH_UNITS = 2;
var FRAGMENTATION_SCALE = 32;
var FRAGMENTATION_MINIMUM_AVERAGE_LENGTH = 8;
var PUNCTUATION = /^\p{P}$/u;
var MAX_EDGE_PUNCTUATION_TOKENS = 64;
var codePointAt = (value, index) => String.fromCodePoint(value.codePointAt(index) ?? 0);
var codePointBefore = (value, end) => {
  const low = value.charCodeAt(end - 1);
  const high = value.charCodeAt(end - 2);
  const isPair = low >= 56320 && low <= 57343 && high >= 55296 && high <= 56319;
  return isPair ? value.slice(end - 2, end) : value.slice(end - 1, end);
};
var pushRunTokens = (tokens, value, run, prefixStart) => {
  let wordStart = run.start;
  let pending = value.slice(prefixStart, run.start);
  let leadingMarks = 0;
  while (wordStart < run.end && leadingMarks < MAX_EDGE_PUNCTUATION_TOKENS) {
    const mark = codePointAt(value, wordStart);
    if (!PUNCTUATION.test(mark) || CONTENT_PUNCTUATION.test(mark)) {
      break;
    }
    tokens.push(pending + mark);
    pending = "";
    wordStart += mark.length;
    leadingMarks++;
  }
  let wordEnd = run.end;
  const trailing = [];
  while (wordEnd > wordStart && trailing.length < MAX_EDGE_PUNCTUATION_TOKENS) {
    const mark = codePointBefore(value, wordEnd);
    if (!PUNCTUATION.test(mark) || CONTENT_PUNCTUATION.test(mark)) {
      break;
    }
    trailing.push(mark);
    wordEnd -= mark.length;
  }
  if (wordStart < wordEnd) {
    tokens.push(pending + value.slice(wordStart, wordEnd));
    pending = "";
  }
  for (let index = trailing.length - 1;index >= 0; index--) {
    tokens.push(pending + (trailing[index] ?? ""));
    pending = "";
  }
};
var tokenizeWords = (value) => {
  const tokens = [];
  let tokenStart = 0;
  let cursor = 0;
  while (cursor < value.length) {
    while (cursor < value.length && WHITESPACE.test(value.charAt(cursor))) {
      cursor++;
    }
    if (cursor === value.length) {
      break;
    }
    const runStart = cursor;
    while (cursor < value.length && !WHITESPACE.test(value.charAt(cursor))) {
      cursor++;
    }
    pushRunTokens(tokens, value, { start: runStart, end: cursor }, tokenStart);
    tokenStart = cursor;
  }
  const last = tokens.at(-1);
  if (last === undefined) {
    return value.length === 0 ? [] : [value];
  }
  if (tokenStart < value.length) {
    tokens[tokens.length - 1] = last + value.slice(tokenStart);
  }
  return tokens;
};
var tokenizeCharacters = (value) => [...value];
var tokenize = (value, granularity) => granularity === "character" ? tokenizeCharacters(value) : tokenizeWords(value);
var comparisonKey = (token, normalization) => {
  const collapsed = normalization.whitespace === true ? token.replaceAll(/\s+/gu, " ").trim() : token;
  return normalization.case === true ? collapsed.toLowerCase() : collapsed;
};
var isSeparatorOnly = (text) => SEPARATOR_ONLY.test(text) && !CONTENT_PUNCTUATION.test(text);
var MAX_WORD_DIFF_CELLS = 4000000;
var MAX_WORD_DIFF_ANCHOR_TOKENS = 16384;
var MAX_WORD_DIFF_COMPARISON_KEY_CODE_UNITS = 1048576;
var MATCH_WEIGHTING = {
  Uniform: "uniform",
  ContentFirst: "content-first"
};
var ALIGNMENT_OPERATION = {
  Equal: 1,
  Delete: 2,
  Insert: 3
};
var hasOppositeChange = (runs, direction) => runs.some(({ type }) => type === (direction === "insertion" ? "del" : "ins"));
var fitsCellBudget = (beforeLength, afterLength, budget) => beforeLength === 0 || afterLength === 0 || beforeLength <= Math.floor(budget.remainingCells / afterLength);
var pushRun = (runs, run) => {
  const last = runs.at(-1);
  if (last?.type === "equal" && run.type === "equal") {
    last.before += run.before;
    last.after += run.after;
    last.units += run.units;
    return;
  }
  if (last?.type === "del" && run.type === "del" || last?.type === "ins" && run.type === "ins") {
    last.text += run.text;
    return;
  }
  runs.push(run);
};
var joinTokenRange = (tokens, { start, end }) => {
  return tokens.slice(start, end).join("");
};
var pushEqualRange = (runs, before, after, beforeRange, afterRange) => {
  const units = beforeRange.end - beforeRange.start;
  if (units === 0) {
    return;
  }
  pushRun(runs, {
    type: "equal",
    before: joinTokenRange(before, beforeRange),
    after: joinTokenRange(after, afterRange),
    units
  });
};
var pushChangedRange = (runs, before, after, beforeRange, afterRange) => {
  if (beforeRange.start !== beforeRange.end) {
    pushRun(runs, {
      type: "del",
      text: joinTokenRange(before, beforeRange)
    });
  }
  if (afterRange.start !== afterRange.end) {
    pushRun(runs, {
      type: "ins",
      text: joinTokenRange(after, afterRange)
    });
  }
};
var findPatienceAnchors = ({
  beforeKeys,
  afterKeys,
  beforeRange,
  afterRange,
  weighting
}) => {
  const beforeOccurrences = new Map;
  for (let index = beforeRange.start;index < beforeRange.end; index++) {
    const key = beforeKeys[index] ?? "";
    beforeOccurrences.set(key, (beforeOccurrences.get(key) ?? 0) + 1);
  }
  const afterOccurrences = new Map;
  for (let index = afterRange.start;index < afterRange.end; index++) {
    const key = afterKeys[index] ?? "";
    const occurrence = afterOccurrences.get(key);
    if (occurrence) {
      occurrence.count++;
    } else {
      afterOccurrences.set(key, { count: 1, index });
    }
  }
  const candidates = [];
  for (let beforeIndex = beforeRange.start;beforeIndex < beforeRange.end; beforeIndex++) {
    const key = beforeKeys[beforeIndex] ?? "";
    const beforeCount = beforeOccurrences.get(key);
    const afterOccurrence = afterOccurrences.get(key);
    const eligible = weighting === MATCH_WEIGHTING.Uniform || !isSeparatorOnly(key);
    if (eligible && beforeCount === 1 && afterOccurrence?.count === 1) {
      candidates.push({ beforeIndex, afterIndex: afterOccurrence.index });
    }
  }
  if (candidates.length < 2) {
    return candidates;
  }
  const predecessors = new Int32Array(candidates.length);
  predecessors.fill(-1);
  const tailCandidateIndexes = new Int32Array(candidates.length);
  let tailCount = 0;
  for (const [candidateIndex, candidate] of candidates.entries()) {
    let low = 0;
    let high = tailCount;
    while (low < high) {
      const middle = low + Math.floor((high - low) / 2);
      const tail = candidates[tailCandidateIndexes[middle] ?? -1];
      if (tail && tail.afterIndex < candidate.afterIndex) {
        low = middle + 1;
      } else {
        high = middle;
      }
    }
    if (low > 0) {
      predecessors[candidateIndex] = tailCandidateIndexes[low - 1] ?? -1;
    }
    tailCandidateIndexes[low] = candidateIndex;
    if (low === tailCount) {
      tailCount++;
    }
  }
  const anchors = [];
  let candidateIndex = tailCandidateIndexes[tailCount - 1] ?? -1;
  while (candidateIndex >= 0) {
    const candidate = candidates[candidateIndex];
    if (candidate) {
      anchors.push(candidate);
    }
    candidateIndex = predecessors[candidateIndex] ?? -1;
  }
  anchors.reverse();
  return anchors;
};
var keysEqual = (before, after, normalization) => comparisonKey(before, normalization) === comparisonKey(after, normalization);
var isTokenSubsequence = ({
  subsequence,
  sequence,
  subsequenceRange,
  sequenceRange,
  normalization
}) => {
  if (subsequenceRange.start === subsequenceRange.end) {
    return true;
  }
  let subsequenceIndex = subsequenceRange.start;
  let subsequenceKey = comparisonKey(subsequence[subsequenceIndex] ?? "", normalization);
  for (let sequenceIndex = sequenceRange.start;sequenceIndex < sequenceRange.end; sequenceIndex++) {
    if (subsequenceIndex === subsequenceRange.end) {
      return true;
    }
    const token = sequence[sequenceIndex] ?? "";
    if (subsequenceKey !== comparisonKey(token, normalization)) {
      continue;
    }
    subsequenceIndex++;
    if (subsequenceIndex < subsequenceRange.end) {
      const nextToken = subsequence[subsequenceIndex] ?? "";
      subsequenceKey = comparisonKey(nextToken, normalization);
    }
  }
  return subsequenceIndex === subsequenceRange.end;
};
var classifyMonotoneChange = ({
  before,
  after,
  beforeRange,
  afterRange,
  normalization
}) => {
  const beforeLength = beforeRange.end - beforeRange.start;
  const afterLength = afterRange.end - afterRange.start;
  if (beforeLength === afterLength) {
    for (let offset = 0;offset < beforeLength; offset++) {
      if (!keysEqual(before[beforeRange.start + offset] ?? "", after[afterRange.start + offset] ?? "", normalization)) {
        return "mixed";
      }
    }
    return "equivalent";
  }
  if (beforeLength < afterLength) {
    return isTokenSubsequence({
      subsequence: before,
      sequence: after,
      subsequenceRange: beforeRange,
      sequenceRange: afterRange,
      normalization
    }) ? "insertion" : "mixed";
  }
  return isTokenSubsequence({
    subsequence: after,
    sequence: before,
    subsequenceRange: afterRange,
    sequenceRange: beforeRange,
    normalization
  }) ? "deletion" : "mixed";
};
var alignMonotoneChange = (beforeText, afterText, before, after, normalization, change) => {
  const beforeIsSubsequence = change === "insertion";
  const subsequence = beforeIsSubsequence ? before : after;
  const sequence = beforeIsSubsequence ? after : before;
  const sequenceText = beforeIsSubsequence ? afterText : beforeText;
  const runs = [];
  let subsequenceIndex = 0;
  let sequenceOffset = 0;
  let sequenceChangeStartOffset = 0;
  for (let sequenceIndex = 0;sequenceIndex < sequence.length; sequenceIndex++) {
    const subsequenceToken = subsequence[subsequenceIndex];
    const sequenceToken = sequence[sequenceIndex];
    const sequenceTokenStart = sequenceOffset;
    sequenceOffset += sequenceToken?.length ?? 0;
    if (subsequenceToken === undefined || sequenceToken === undefined || !keysEqual(subsequenceToken, sequenceToken, normalization)) {
      continue;
    }
    if (sequenceChangeStartOffset < sequenceTokenStart) {
      const changedText = sequenceText.slice(sequenceChangeStartOffset, sequenceTokenStart);
      pushRun(runs, beforeIsSubsequence ? { type: "ins", text: changedText } : { type: "del", text: changedText });
    }
    pushRun(runs, {
      type: "equal",
      before: beforeIsSubsequence ? subsequenceToken : sequenceToken,
      after: beforeIsSubsequence ? sequenceToken : subsequenceToken,
      units: 1
    });
    subsequenceIndex++;
    sequenceChangeStartOffset = sequenceOffset;
  }
  if (sequenceChangeStartOffset < sequenceText.length) {
    const changedText = sequenceText.slice(sequenceChangeStartOffset);
    pushRun(runs, beforeIsSubsequence ? { type: "ins", text: changedText } : { type: "del", text: changedText });
  }
  return runs;
};
var alignDenseGap = ({
  before,
  after,
  beforeKeys,
  afterKeys,
  beforeRange,
  afterRange,
  runs,
  budget,
  weighting
}) => {
  const beforeLength = beforeRange.end - beforeRange.start;
  const afterLength = afterRange.end - afterRange.start;
  if (beforeLength === 0 || afterLength === 0) {
    pushChangedRange(runs, before, after, beforeRange, afterRange);
    return;
  }
  if (!fitsCellBudget(beforeLength, afterLength, budget)) {
    pushChangedRange(runs, before, after, beforeRange, afterRange);
    return;
  }
  const cellCount = beforeLength * afterLength;
  budget.remainingCells -= cellCount;
  const lengths = new Uint32Array(cellCount);
  const contentWeight = weighting === MATCH_WEIGHTING.ContentFirst ? Math.min(beforeLength, afterLength) + 1 : 1;
  const matchWeights = new Uint32Array(beforeLength);
  for (let beforeOffset = 0;beforeOffset < beforeLength; beforeOffset++) {
    const key = beforeKeys[beforeRange.start + beforeOffset] ?? "";
    matchWeights[beforeOffset] = isSeparatorOnly(key) ? 1 : contentWeight;
  }
  for (let beforeOffset = 0;beforeOffset < beforeLength; beforeOffset++) {
    const matchWeight = matchWeights[beforeOffset] ?? 1;
    for (let afterOffset = 0;afterOffset < afterLength; afterOffset++) {
      const index = beforeOffset * afterLength + afterOffset;
      const beforeKey = beforeKeys[beforeRange.start + beforeOffset];
      const afterKey = afterKeys[afterRange.start + afterOffset];
      if (beforeKey === afterKey) {
        const diagonal = beforeOffset > 0 && afterOffset > 0 ? lengths[(beforeOffset - 1) * afterLength + afterOffset - 1] ?? 0 : 0;
        lengths[index] = diagonal + matchWeight;
        continue;
      }
      const above = beforeOffset > 0 ? lengths[(beforeOffset - 1) * afterLength + afterOffset] ?? 0 : 0;
      const left = afterOffset > 0 ? lengths[index - 1] ?? 0 : 0;
      lengths[index] = Math.max(above, left);
    }
  }
  const reversedOperations = new Uint8Array(beforeLength + afterLength);
  let operationCount = 0;
  let beforeOffset = beforeLength - 1;
  let afterOffset = afterLength - 1;
  while (beforeOffset >= 0 && afterOffset >= 0) {
    if (beforeKeys[beforeRange.start + beforeOffset] === afterKeys[afterRange.start + afterOffset]) {
      reversedOperations[operationCount++] = ALIGNMENT_OPERATION.Equal;
      beforeOffset--;
      afterOffset--;
      continue;
    }
    const above = beforeOffset > 0 ? lengths[(beforeOffset - 1) * afterLength + afterOffset] ?? 0 : 0;
    const left = afterOffset > 0 ? lengths[beforeOffset * afterLength + afterOffset - 1] ?? 0 : 0;
    if (above > left) {
      reversedOperations[operationCount++] = ALIGNMENT_OPERATION.Delete;
      beforeOffset--;
    } else {
      reversedOperations[operationCount++] = ALIGNMENT_OPERATION.Insert;
      afterOffset--;
    }
  }
  while (beforeOffset >= 0) {
    reversedOperations[operationCount++] = ALIGNMENT_OPERATION.Delete;
    beforeOffset--;
  }
  while (afterOffset >= 0) {
    reversedOperations[operationCount++] = ALIGNMENT_OPERATION.Insert;
    afterOffset--;
  }
  let beforeCursor = beforeRange.start;
  let afterCursor = afterRange.start;
  for (let operationIndex = operationCount - 1;operationIndex >= 0; operationIndex--) {
    const operation = reversedOperations[operationIndex];
    if (operation === ALIGNMENT_OPERATION.Equal) {
      pushRun(runs, {
        type: "equal",
        before: before[beforeCursor] ?? "",
        after: after[afterCursor] ?? "",
        units: 1
      });
      beforeCursor++;
      afterCursor++;
      continue;
    }
    if (operation === ALIGNMENT_OPERATION.Delete) {
      pushRun(runs, { type: "del", text: before[beforeCursor] ?? "" });
      beforeCursor++;
      continue;
    }
    pushRun(runs, { type: "ins", text: after[afterCursor] ?? "" });
    afterCursor++;
  }
};
var alignGap = (options) => {
  const { beforeKeys, afterKeys, runs } = options;
  let beforeStart = options.beforeRange.start;
  let afterStart = options.afterRange.start;
  const beforeEnd = options.beforeRange.end;
  const afterEnd = options.afterRange.end;
  while (beforeStart < beforeEnd && afterStart < afterEnd && beforeKeys[beforeStart] === afterKeys[afterStart]) {
    beforeStart++;
    afterStart++;
  }
  pushEqualRange(runs, options.before, options.after, { start: options.beforeRange.start, end: beforeStart }, { start: options.afterRange.start, end: afterStart });
  let beforeMiddleEnd = beforeEnd;
  let afterMiddleEnd = afterEnd;
  while (beforeMiddleEnd > beforeStart && afterMiddleEnd > afterStart && beforeKeys[beforeMiddleEnd - 1] === afterKeys[afterMiddleEnd - 1]) {
    beforeMiddleEnd--;
    afterMiddleEnd--;
  }
  alignDenseGap({
    ...options,
    beforeRange: { start: beforeStart, end: beforeMiddleEnd },
    afterRange: { start: afterStart, end: afterMiddleEnd }
  });
  pushEqualRange(runs, options.before, options.after, { start: beforeMiddleEnd, end: beforeEnd }, { start: afterMiddleEnd, end: afterEnd });
};
var alignTokens = ({
  beforeText,
  afterText,
  before,
  after,
  normalization,
  budget,
  weighting
}) => {
  let commonPrefixLength = 0;
  let beforePrefixLength = 0;
  let afterPrefixLength = 0;
  while (commonPrefixLength < before.length && commonPrefixLength < after.length && keysEqual(before[commonPrefixLength] ?? "", after[commonPrefixLength] ?? "", normalization)) {
    beforePrefixLength += before[commonPrefixLength]?.length ?? 0;
    afterPrefixLength += after[commonPrefixLength]?.length ?? 0;
    commonPrefixLength++;
  }
  let beforeMiddleEnd = before.length;
  let afterMiddleEnd = after.length;
  let beforeSuffixLength = 0;
  let afterSuffixLength = 0;
  while (beforeMiddleEnd > commonPrefixLength && afterMiddleEnd > commonPrefixLength && keysEqual(before[beforeMiddleEnd - 1] ?? "", after[afterMiddleEnd - 1] ?? "", normalization)) {
    beforeMiddleEnd--;
    afterMiddleEnd--;
    beforeSuffixLength += before[beforeMiddleEnd]?.length ?? 0;
    afterSuffixLength += after[afterMiddleEnd]?.length ?? 0;
  }
  const beforeRange = { start: commonPrefixLength, end: beforeMiddleEnd };
  const afterRange = { start: commonPrefixLength, end: afterMiddleEnd };
  const monotoneChange = classifyMonotoneChange({
    before,
    after,
    beforeRange,
    afterRange,
    normalization
  });
  if (monotoneChange === "equivalent") {
    return {
      runs: [
        {
          type: "equal",
          before: beforeText,
          after: afterText,
          units: before.length
        }
      ],
      monotoneDirection: null
    };
  }
  const monotoneDirection = monotoneChange === "mixed" ? null : monotoneChange;
  const residualTokenCount = beforeRange.end - beforeRange.start + afterRange.end - afterRange.start;
  const runs = [];
  const fullInputFits = fitsCellBudget(before.length, after.length, budget);
  const fullInputFitsStorage = before.length + after.length <= MAX_WORD_DIFF_ANCHOR_TOKENS && beforeText.length + afterText.length <= MAX_WORD_DIFF_COMPARISON_KEY_CODE_UNITS;
  const residualCodeUnitCount = beforeText.length - beforePrefixLength - beforeSuffixLength + afterText.length - afterPrefixLength - afterSuffixLength;
  if (residualTokenCount > MAX_WORD_DIFF_ANCHOR_TOKENS || residualCodeUnitCount > MAX_WORD_DIFF_COMPARISON_KEY_CODE_UNITS) {
    if (commonPrefixLength > 0) {
      pushRun(runs, {
        type: "equal",
        before: beforeText.slice(0, beforePrefixLength),
        after: afterText.slice(0, afterPrefixLength),
        units: commonPrefixLength
      });
    }
    if (beforePrefixLength + beforeSuffixLength < beforeText.length) {
      pushRun(runs, {
        type: "del",
        text: beforeText.slice(beforePrefixLength, beforeText.length - beforeSuffixLength)
      });
    }
    if (afterPrefixLength + afterSuffixLength < afterText.length) {
      pushRun(runs, {
        type: "ins",
        text: afterText.slice(afterPrefixLength, afterText.length - afterSuffixLength)
      });
    }
    if (beforeSuffixLength > 0) {
      pushRun(runs, {
        type: "equal",
        before: beforeText.slice(beforeText.length - beforeSuffixLength),
        after: afterText.slice(afterText.length - afterSuffixLength),
        units: before.length - beforeMiddleEnd
      });
    }
    return { runs, monotoneDirection };
  }
  const beforeMiddle = before.slice(beforeRange.start, beforeRange.end);
  const afterMiddle = after.slice(afterRange.start, afterRange.end);
  const beforeKeys = beforeMiddle.map((token) => comparisonKey(token, normalization));
  const afterKeys = afterMiddle.map((token) => comparisonKey(token, normalization));
  const middleRangeBefore = { start: 0, end: beforeMiddle.length };
  const middleRangeAfter = { start: 0, end: afterMiddle.length };
  const anchors = findPatienceAnchors({
    beforeKeys,
    afterKeys,
    beforeRange: middleRangeBefore,
    afterRange: middleRangeAfter,
    weighting
  });
  if (anchors.length === 0 && fullInputFits && fullInputFitsStorage) {
    alignDenseGap({
      before,
      after,
      beforeKeys: before.map((token) => comparisonKey(token, normalization)),
      afterKeys: after.map((token) => comparisonKey(token, normalization)),
      beforeRange: { start: 0, end: before.length },
      afterRange: { start: 0, end: after.length },
      runs,
      budget,
      weighting
    });
    return { runs, monotoneDirection };
  }
  pushEqualRange(runs, before, after, { start: 0, end: commonPrefixLength }, { start: 0, end: commonPrefixLength });
  let beforeStart = 0;
  let afterStart = 0;
  for (const anchor of anchors) {
    alignGap({
      before: beforeMiddle,
      after: afterMiddle,
      beforeKeys,
      afterKeys,
      beforeRange: { start: beforeStart, end: anchor.beforeIndex },
      afterRange: { start: afterStart, end: anchor.afterIndex },
      runs,
      budget,
      weighting
    });
    pushRun(runs, {
      type: "equal",
      before: beforeMiddle[anchor.beforeIndex] ?? "",
      after: afterMiddle[anchor.afterIndex] ?? "",
      units: 1
    });
    beforeStart = anchor.beforeIndex + 1;
    afterStart = anchor.afterIndex + 1;
  }
  alignGap({
    before: beforeMiddle,
    after: afterMiddle,
    beforeKeys,
    afterKeys,
    beforeRange: { start: beforeStart, end: beforeMiddle.length },
    afterRange: { start: afterStart, end: afterMiddle.length },
    runs,
    budget,
    weighting
  });
  pushEqualRange(runs, before, after, { start: beforeMiddleEnd, end: before.length }, { start: afterMiddleEnd, end: after.length });
  return { runs, monotoneDirection };
};
var isTooFragmented = (runs, averageLength) => {
  if (averageLength < FRAGMENTATION_MINIMUM_AVERAGE_LENGTH) {
    return false;
  }
  let sumOfSquares = 0;
  for (const run of runs) {
    if (run.type === "equal") {
      sumOfSquares += run.before.length * run.before.length;
    }
  }
  return sumOfSquares * FRAGMENTATION_SCALE < averageLength * averageLength;
};
var isContentChange = (run) => run.type !== "equal" && !isSeparatorOnly(run.text);
var changeCarriesContent = (runs, { from, step }) => {
  for (let index = from;; index += step) {
    const run = runs[index];
    if (run === undefined || run.type === "equal") {
      return false;
    }
    if (isContentChange(run)) {
      return true;
    }
  }
};
var demoteRejectedMatches = (runs) => {
  const kept = [];
  for (const [index, run] of runs.entries()) {
    if (run.type !== "equal") {
      kept.push(run);
      continue;
    }
    const interruptsAChange = runs[index - 1] !== undefined || runs[index + 1] !== undefined;
    const isIsland = runs[index - 1] !== undefined && runs[index + 1] !== undefined && (changeCarriesContent(runs, { from: index - 1, step: -1 }) || changeCarriesContent(runs, { from: index + 1, step: 1 }));
    const rejected = interruptsAChange && run.units <= MAX_SEPARATOR_ONLY_MATCH_UNITS && isSeparatorOnly(run.before) || isIsland && run.units < MINIMUM_ISOLATED_MATCH_UNITS;
    if (!rejected) {
      kept.push(run);
      continue;
    }
    kept.push({ type: "del", text: run.before }, { type: "ins", text: run.after });
  }
  return kept;
};
var TOKEN_WHITESPACE = /^(\s*)(.*?)(\s*)$/su;
var splitTokenWhitespace = (token) => {
  const [, leading = "", text = "", trailing = ""] = TOKEN_WHITESPACE.exec(token) ?? [];
  return { leading, text, trailing };
};
var pushChangedText = (runs, before, after) => {
  if (before.length > 0) {
    pushRun(runs, { type: "del", text: before });
  }
  if (after.length > 0) {
    pushRun(runs, { type: "ins", text: after });
  }
};
var pushWhitespace = (runs, before, after) => {
  if (before !== after) {
    pushChangedText(runs, before, after);
    return;
  }
  if (before.length > 0) {
    pushRun(runs, { type: "equal", before, after, units: 0 });
  }
};
var separateWhitespaceChanges = (runs) => {
  const separated = [];
  for (const run of runs) {
    if (run.type !== "equal" || run.before === run.after) {
      pushRun(separated, run);
      continue;
    }
    const beforeTokens = tokenizeWords(run.before);
    const afterTokens = tokenizeWords(run.after);
    const tokenCount = Math.max(beforeTokens.length, afterTokens.length);
    for (let index = 0;index < tokenCount; index++) {
      const before = splitTokenWhitespace(beforeTokens[index] ?? "");
      const after = splitTokenWhitespace(afterTokens[index] ?? "");
      pushWhitespace(separated, before.leading, after.leading);
      if (before.text.length > 0 && after.text.length > 0) {
        pushRun(separated, {
          type: "equal",
          before: before.text,
          after: after.text,
          units: 1
        });
      } else {
        pushChangedText(separated, before.text, after.text);
      }
      pushWhitespace(separated, before.trailing, after.trailing);
    }
  }
  return separated;
};
var toSegments = (runs) => {
  const segments = [];
  const push = (type, text) => {
    if (text.length === 0) {
      return;
    }
    const last = segments.at(-1);
    if (last?.type === type) {
      last.text += text;
      return;
    }
    segments.push({ type, text });
  };
  for (const run of runs) {
    if (run.type === "equal") {
      push("equal", run.before);
      continue;
    }
    push(run.type, run.text);
  }
  return segments;
};
var orderDeletionsFirst = (runs) => {
  const ordered = [];
  let deletions = "";
  let insertions = "";
  const flush = () => {
    if (deletions.length > 0) {
      ordered.push({ type: "del", text: deletions });
    }
    if (insertions.length > 0) {
      ordered.push({ type: "ins", text: insertions });
    }
    deletions = "";
    insertions = "";
  };
  for (const run of runs) {
    if (run.type === "del") {
      deletions += run.text;
      continue;
    }
    if (run.type === "ins") {
      insertions += run.text;
      continue;
    }
    flush();
    ordered.push(run);
  }
  flush();
  return ordered;
};
var WORD_CHARACTER = /^[\p{L}\p{N}\p{M}]$/u;
var LINE_BREAK = /^[\n\r\p{Zl}\p{Zp}]$/u;
var boundaryScore = (previous, next) => {
  if (previous.length === 0 || next.length === 0) {
    return 6;
  }
  if (LINE_BREAK.test(previous) || LINE_BREAK.test(next)) {
    return 4;
  }
  const previousIsSpace = WHITESPACE.test(previous);
  const nextIsSpace = WHITESPACE.test(next);
  if (!previousIsSpace && !WORD_CHARACTER.test(previous) && nextIsSpace) {
    return 3;
  }
  if (previousIsSpace || nextIsSpace) {
    return 2;
  }
  return WORD_CHARACTER.test(previous) && WORD_CHARACTER.test(next) ? 0 : 1;
};
var splitsSurrogatePair = (text, position) => {
  const low = text.charCodeAt(position);
  const high = text.charCodeAt(position - 1);
  return low >= 56320 && low <= 57343 && high >= 55296 && high <= 56319;
};
var bestSlideStart = (window) => {
  const { text, start, length, minimumStart, maximumEnd } = window;
  const scoreAt = (position) => boundaryScore(position === 0 ? window.outsideBefore : codePointBefore(text, position), position === text.length ? window.outsideAfter : codePointAt(text, position));
  let leftmost = start;
  while (leftmost > minimumStart && text[leftmost - 1] === text[leftmost + length - 1]) {
    leftmost--;
  }
  let best = start;
  let bestScore = -1;
  for (let candidate = leftmost;candidate + length <= maximumEnd; candidate++) {
    const end = candidate + length;
    if (!splitsSurrogatePair(text, candidate) && !splitsSurrogatePair(text, end)) {
      const startScore = scoreAt(candidate);
      const endScore = scoreAt(end);
      const splitsWord = candidate !== start && (startScore === 0 || endScore === 0);
      if (!splitsWord && startScore + endScore > bestScore) {
        best = candidate;
        bestScore = startScore + endScore;
      }
    }
    if (end === text.length || text[candidate] !== text[end]) {
      break;
    }
  }
  return best;
};
var mayAbut = (first, second) => first === undefined || second === undefined || first === "equal" || second === "equal" || first === second || first === "del" && second === "ins";
var sideCodePoint = (segments, { from, step }, type) => {
  for (let index = from;index >= 0 && index < segments.length; index += step) {
    const segment = segments[index];
    if (segment === undefined || segment.text.length === 0) {
      continue;
    }
    if (segment.type === "equal" || segment.type === type) {
      return step === 1 ? codePointAt(segment.text, 0) : codePointBefore(segment.text, segment.text.length);
    }
  }
  return "";
};
var mergeAdjacentSegments = (segments) => {
  const merged = [];
  for (const segment of segments) {
    const last = merged.at(-1);
    if (segment.text.length === 0) {
      continue;
    }
    if (last?.type === segment.type) {
      last.text += segment.text;
      continue;
    }
    merged.push(segment);
  }
  return merged;
};
var slideChangesToReadableBoundaries = (segments) => {
  const slid = [
    { type: "equal", text: "" },
    ...segments,
    { type: "equal", text: "" }
  ];
  let moved = false;
  for (let index = 1;index < slid.length - 1; index++) {
    const change = slid[index];
    const previous = slid[index - 1];
    const next = slid[index + 1];
    if (change === undefined || previous === undefined || next === undefined || change.type === "equal" || previous.type !== "equal" || next.type !== "equal") {
      continue;
    }
    const text = previous.text + change.text + next.text;
    const start = bestSlideStart({
      text,
      start: previous.text.length,
      length: change.text.length,
      minimumStart: mayAbut(slid[index - 2]?.type, change.type) ? 0 : 1,
      maximumEnd: mayAbut(change.type, slid[index + 2]?.type) ? text.length : text.length - 1,
      outsideBefore: sideCodePoint(slid, { from: index - 2, step: -1 }, change.type),
      outsideAfter: sideCodePoint(slid, { from: index + 2, step: 1 }, change.type)
    });
    if (start === previous.text.length) {
      continue;
    }
    moved = true;
    const end = start + change.text.length;
    previous.text = text.slice(0, start);
    change.text = text.slice(start, end);
    next.text = text.slice(end);
  }
  return moved ? mergeAdjacentSegments(slid) : segments;
};
var wholeStringReplacement = (before, after) => {
  const segments = [];
  if (before.length > 0) {
    segments.push({ type: "del", text: before });
  }
  if (after.length > 0) {
    segments.push({ type: "ins", text: after });
  }
  return segments;
};
var diffWordSegmentsWithBudget = (before, after, options, budget) => {
  if (before === after) {
    return before.length === 0 ? [] : [{ type: "equal", text: before }];
  }
  const granularity = options.granularity ?? "word";
  const requestedNormalization = options.normalization ?? {};
  const normalization = granularity === "word" ? { ...requestedNormalization, whitespace: true } : requestedNormalization;
  const whitespaceIsSignificant = granularity === "word" && requestedNormalization.whitespace !== true;
  const weighting = granularity === "word" ? MATCH_WEIGHTING.ContentFirst : MATCH_WEIGHTING.Uniform;
  const beforeTokens = tokenize(before, granularity);
  const afterTokens = tokenize(after, granularity);
  if (beforeTokens.length === 0 && afterTokens.length === 0) {
    return [];
  }
  if (beforeTokens.length === 0 || afterTokens.length === 0) {
    return wholeStringReplacement(before, after);
  }
  const aligned = alignTokens({
    beforeText: before,
    afterText: after,
    before: beforeTokens,
    after: afterTokens,
    normalization,
    budget,
    weighting
  });
  let surviving = demoteRejectedMatches(aligned.runs);
  const monotoneDirection = aligned.monotoneDirection;
  if (monotoneDirection !== null && hasOppositeChange(surviving, monotoneDirection)) {
    const unanchoredFitsStorage = beforeTokens.length + afterTokens.length <= MAX_WORD_DIFF_ANCHOR_TOKENS && before.length + after.length <= MAX_WORD_DIFF_COMPARISON_KEY_CODE_UNITS;
    if (unanchoredFitsStorage && fitsCellBudget(beforeTokens.length, afterTokens.length, budget)) {
      const unanchored = [];
      alignDenseGap({
        before: beforeTokens,
        after: afterTokens,
        beforeKeys: beforeTokens.map((token) => comparisonKey(token, normalization)),
        afterKeys: afterTokens.map((token) => comparisonKey(token, normalization)),
        beforeRange: { start: 0, end: beforeTokens.length },
        afterRange: { start: 0, end: afterTokens.length },
        runs: unanchored,
        budget,
        weighting
      });
      surviving = hasOppositeChange(unanchored, monotoneDirection) ? alignMonotoneChange(before, after, beforeTokens, afterTokens, normalization, monotoneDirection) : unanchored;
    } else {
      surviving = hasOppositeChange(aligned.runs, monotoneDirection) ? alignMonotoneChange(before, after, beforeTokens, afterTokens, normalization, monotoneDirection) : aligned.runs;
    }
  }
  if (aligned.monotoneDirection === null && surviving.some(isContentChange) && isTooFragmented(surviving, (before.length + after.length) / 2)) {
    return wholeStringReplacement(before, after);
  }
  let marked = whitespaceIsSignificant ? separateWhitespaceChanges(surviving) : surviving;
  if (monotoneDirection !== null && hasOppositeChange(marked, monotoneDirection)) {
    const monotoneRuns = alignMonotoneChange(before, after, beforeTokens, afterTokens, normalization, monotoneDirection);
    marked = whitespaceIsSignificant ? separateWhitespaceChanges(monotoneRuns) : monotoneRuns;
  }
  const segments = toSegments(orderDeletionsFirst(marked));
  const equalRunsAreExact = requestedNormalization.case !== true && requestedNormalization.whitespace !== true;
  return granularity === "word" && equalRunsAreExact ? slideChangesToReadableBoundaries(segments) : segments;
};
var createWordDiffSession = (options = {}) => {
  const resolvedOptions = {
    granularity: options.granularity ?? "word",
    normalization: { ...options.normalization }
  };
  const budget = { remainingCells: MAX_WORD_DIFF_CELLS };
  return {
    diff: (before, after) => diffWordSegmentsWithBudget(before, after, resolvedOptions, budget)
  };
};
var WORD_DIFF_SESSION = /* @__PURE__ */ Symbol("folio.wordDiffSession");
var hasWordDiffSession = (options) => WORD_DIFF_SESSION in options;
var createScopedWordDiffOptions = (options) => ({
  ...options,
  [WORD_DIFF_SESSION]: createWordDiffSession(options)
});
var wordDiffSessionFromOptions = (options) => {
  if (options && hasWordDiffSession(options)) {
    return options[WORD_DIFF_SESSION];
  }
  return createWordDiffSession(options);
};
var diffWordSegments = (before, after, options = {}) => diffWordSegmentsWithBudget(before, after, options, {
  remainingCells: MAX_WORD_DIFF_CELLS
});
export {
  MAX_EDGE_PUNCTUATION_TOKENS,
  WORD_DIFF_GRANULARITIES,
  createScopedWordDiffOptions,
  createWordDiffSession,
  diffWordSegments,
  tokenizeWords,
  wordDiffSessionFromOptions
};
