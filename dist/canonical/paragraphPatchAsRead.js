// src/canonical/paragraphPatchAsRead.ts
import {
  paragraphSpacingExplicit
} from "@stll/docx-core/model";
var spacingSidesAsRead = (spacing) => paragraphSpacingExplicit(spacing);
var indentationAsRead = (indentation) => {
  const { indentFirstLine, hangingIndent, ...sides } = indentation;
  if (indentFirstLine === undefined)
    return sides;
  if (hangingIndent !== true)
    return { ...sides, indentFirstLine };
  return {
    ...sides,
    indentFirstLine: indentFirstLine === 0 ? 0 : -Math.abs(indentFirstLine),
    hangingIndent: true
  };
};
export {
  indentationAsRead,
  spacingSidesAsRead
};
