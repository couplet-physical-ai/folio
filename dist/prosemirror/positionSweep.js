// src/prosemirror/positionSweep.ts
var CHUNK_SIZE = 128;
var cursorBefore = (left, right) => left.chunk < right.chunk || left.chunk === right.chunk && left.index < right.index;

class Lane {
  chunks = [];
  assoc;
  constructor(assoc) {
    this.assoc = assoc;
  }
  get isEmpty() {
    return this.chunks.length === 0;
  }
  load(entries) {
    for (let start = 0;start < entries.length; start += CHUNK_SIZE) {
      const slice = entries.slice(start, start + CHUNK_SIZE);
      this.chunks.push({
        shift: 0,
        values: slice.map(([value]) => value),
        ids: slice.map(([, id]) => id)
      });
    }
  }
  insert(value, id) {
    const last = this.chunks.at(-1);
    if (!last) {
      this.chunks.push({ shift: 0, values: [value], ids: [id] });
      return;
    }
    const cursor = this.bound(value, true);
    const chunkIndex = Math.min(cursor.chunk, this.chunks.length - 1);
    const chunk = this.chunks[chunkIndex];
    const index = cursor.chunk === chunkIndex ? cursor.index : chunk.values.length;
    chunk.values.splice(index, 0, value - chunk.shift);
    chunk.ids.splice(index, 0, id);
    if (chunk.values.length > 2 * CHUNK_SIZE) {
      this.chunks.splice(chunkIndex + 1, 0, {
        shift: chunk.shift,
        values: chunk.values.splice(CHUNK_SIZE),
        ids: chunk.ids.splice(CHUNK_SIZE)
      });
    }
  }
  bound(value, strict) {
    const passes = (candidate) => strict ? candidate > value : candidate >= value;
    let low = 0;
    let high = this.chunks.length;
    while (low < high) {
      const middle = low + high >>> 1;
      const chunk = this.chunks[middle];
      if (passes(chunk.values.at(-1) + chunk.shift)) {
        high = middle;
      } else {
        low = middle + 1;
      }
    }
    const chunk = this.chunks[low];
    if (!chunk) {
      return { chunk: this.chunks.length, index: 0 };
    }
    let first = 0;
    let last = chunk.values.length;
    while (first < last) {
      const middle = first + last >>> 1;
      if (passes(chunk.values[middle] + chunk.shift)) {
        last = middle;
      } else {
        first = middle + 1;
      }
    }
    return { chunk: low, index: first };
  }
  forEachBetween(start, end, visit) {
    for (let chunkIndex = start.chunk;chunkIndex <= end.chunk; chunkIndex++) {
      const chunk = this.chunks[chunkIndex];
      if (!chunk) {
        return;
      }
      const first = chunkIndex === start.chunk ? start.index : 0;
      const last = chunkIndex === end.chunk ? end.index : chunk.values.length;
      for (let index = first;index < last; index++) {
        visit(chunk, index);
      }
    }
  }
  shiftFrom(start, end, delta) {
    if (delta === 0) {
      return;
    }
    const stop = end ?? { chunk: this.chunks.length, index: 0 };
    for (let chunkIndex = start.chunk;chunkIndex <= stop.chunk; chunkIndex++) {
      const chunk = this.chunks[chunkIndex];
      if (!chunk) {
        return;
      }
      const first = chunkIndex === start.chunk ? start.index : 0;
      const last = chunkIndex === stop.chunk ? stop.index : chunk.values.length;
      if (first === 0 && last === chunk.values.length) {
        chunk.shift += delta;
        continue;
      }
      for (let index = first;index < last; index++) {
        chunk.values[index] += delta;
      }
    }
  }
  apply(map, deletedAcross) {
    if (this.chunks.length === 0) {
      return;
    }
    const ranges = [];
    let previousEnd = { chunk: 0, index: 0 };
    map.forEach((oldStart, oldEnd, newStart, newEnd) => {
      const lower = this.bound(oldStart, false);
      const start = cursorBefore(lower, previousEnd) ? previousEnd : lower;
      const end = this.bound(oldEnd, true);
      ranges.push({
        start,
        end,
        delta: newEnd - newStart - (oldEnd - oldStart)
      });
      previousEnd = end;
    });
    let cursor = { chunk: 0, index: 0 };
    let delta = 0;
    for (const range of ranges) {
      this.shiftFrom(cursor, range.start, delta);
      this.forEachBetween(range.start, range.end, (chunk, index) => {
        const result = map.mapResult(chunk.values[index] + chunk.shift, this.assoc);
        chunk.values[index] = result.pos - chunk.shift;
        if (result.deletedAcross) {
          deletedAcross[chunk.ids[index]] = true;
        }
      });
      delta += range.delta;
      cursor = range.end;
    }
    this.shiftFrom(cursor, null, delta);
  }
  collect(positions) {
    for (const chunk of this.chunks) {
      for (let index = 0;index < chunk.values.length; index++) {
        positions[chunk.ids[index]] = chunk.values[index] + chunk.shift;
      }
    }
  }
}
var hasMirrors = (mapping) => {
  for (let index = mapping.from;index < mapping.to; index++) {
    if (mapping.getMirror(index) !== undefined) {
      return true;
    }
  }
  return false;
};
var mapPerStep = (mappings, queries) => queries.map(({ pos, assoc, from }) => {
  let mapped = pos;
  let deletedAcross = false;
  let offset = 0;
  for (const mapping of mappings) {
    const length = mapping.to - mapping.from;
    if (from < offset + length) {
      const result = mapping.slice(mapping.from + Math.max(0, from - offset), mapping.to).mapResult(mapped, assoc);
      mapped = result.pos;
      deletedAcross ||= result.deletedAcross;
    }
    offset += length;
  }
  return { pos: mapped, deletedAcross };
});
var sweepPositions = (mappings, queries) => {
  if (queries.length === 0) {
    return [];
  }
  if (mappings.some(hasMirrors)) {
    return mapPerStep(mappings, queries);
  }
  const maps = mappings.flatMap((mapping) => mapping.maps.slice(mapping.from, mapping.to));
  const order = queries.map((query, id) => ({
    id,
    from: Math.min(Math.max(query.from, 0), maps.length)
  })).sort((left, right) => left.from - right.from || left.id - right.id);
  const backward = new Lane(-1);
  const forward = new Lane(1);
  const deletedAcross = queries.map(() => false);
  let next = 0;
  const enter = (step) => {
    const entering = new Map([
      [backward, []],
      [forward, []]
    ]);
    for (;next < order.length && order[next].from === step; next++) {
      const { id } = order[next];
      const query = queries[id];
      entering.get(query.assoc < 0 ? backward : forward).push([query.pos, id]);
    }
    for (const [lane, entries] of entering) {
      if (lane.isEmpty) {
        lane.load(entries.sort((left, right) => left[0] - right[0]));
        continue;
      }
      for (const [value, id] of entries) {
        lane.insert(value, id);
      }
    }
  };
  for (let step = 0;step < maps.length; step++) {
    if (next < order.length && order[next].from === step) {
      enter(step);
    }
    const map = maps[step];
    backward.apply(map, deletedAcross);
    forward.apply(map, deletedAcross);
  }
  if (next < order.length) {
    enter(maps.length);
  }
  const positions = queries.map(({ pos }) => pos);
  backward.collect(positions);
  forward.collect(positions);
  return positions.map((pos, id) => ({
    pos,
    deletedAcross: deletedAcross[id] ?? false
  }));
};
export {
  sweepPositions
};
