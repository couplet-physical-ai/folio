// src/content-controls/errors.ts
import { TaggedError } from "better-result";
var ContentControlTypeErrorBase = TaggedError("ContentControlTypeError");
var ContentControlBoundErrorBase = TaggedError("ContentControlBoundError");
var ContentControlLockedErrorBase = TaggedError("ContentControlLockedError");

class ContentControlLockedError extends ContentControlLockedErrorBase {
}

class ContentControlBoundError extends ContentControlBoundErrorBase {
}

class ContentControlTypeError extends ContentControlTypeErrorBase {
}
export {
  ContentControlBoundError,
  ContentControlLockedError,
  ContentControlTypeError
};
