// src/utils/extremes.ts
var maxOf = (values, floor = Number.NEGATIVE_INFINITY) => {
  let result = floor;
  for (const value of values) {
    result = Math.max(result, value);
  }
  return result;
};
var minOf = (values, ceiling = Number.POSITIVE_INFINITY) => {
  let result = ceiling;
  for (const value of values) {
    result = Math.min(result, value);
  }
  return result;
};
export {
  maxOf,
  minOf
};
