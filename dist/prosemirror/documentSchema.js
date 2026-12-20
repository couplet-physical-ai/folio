// src/prosemirror/documentSchema.ts
import { panic } from "better-result";
var documentMarkType = (state, type) => type.schema === state.schema ? type : state.schema.marks[type.name] ?? panic(`The document schema has no mark ${type.name}`);
export {
  documentMarkType
};
