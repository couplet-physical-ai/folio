// src/prosemirror/extensions/features/BaseKeymapExtension.ts
import {
  baseKeymap,
  deleteSelection,
  joinBackward,
  joinForward,
  selectAll,
  selectParentNode,
  splitBlock
} from "prosemirror-commands";
import { EditorState, TextSelection } from "prosemirror-state";
import { mergeTextFormatting } from "../../../utils/textFormattingMerge.js";
import {
  expectCharacterStyleMarkAttrs,
  expectParagraphAttrs,
  expectRunFormattingOverrideMarkAttrs
} from "../../attrs/index.js";
import { clearIndentOnBackspace } from "../../commands/clearParagraphIndent.js";
import { deleteBesideInlineAnchor } from "../../commands/deleteBesideInlineAnchor.js";
import { keepSectionBreaksOnSurvivingMarks } from "../../commands/sectionBreak.js";
import { getDocumentStyleResolver } from "../../plugins/documentStyleState.js";
import { RUN_FORMATTING_MARK_NAMES } from "../../runFormattingMarkNames.js";
import { authoredRunFormattingFromAttrs } from "../../runFormattingProvenance.js";
import { paragraphAttrsFromResolvedStyle } from "../../styles/resolvedStyleAttrs.js";
import { createExtension } from "../create.js";
import {
  marksToTextFormatting,
  textFormattingToMarks
} from "../marks/markUtils.js";
import { Priority } from "../types.js";
function chainCommands(...commands) {
  return (state, dispatch, view) => {
    for (const cmd of commands) {
      if (cmd(state, dispatch, view)) {
        return true;
      }
    }
    return false;
  };
}
var INHERITED_PARA_ATTRS = [
  { attr: "defaultTextFormatting", formattingFields: ["runProperties"] },
  { attr: "styleId", formattingFields: ["styleId"] },
  { attr: "_tableOfContentsLevel", formattingFields: [] },
  {
    attr: "lineSpacing",
    formattingFields: ["lineSpacing", "spacingPreservedAttributes"]
  },
  {
    attr: "lineSpacingRule",
    formattingFields: ["lineSpacingRule", "spacingPreservedAttributes"]
  },
  { attr: "snapToGrid", formattingFields: ["snapToGrid"] },
  {
    attr: "spaceAfter",
    formattingFields: ["spaceAfter", "spacingPreservedAttributes"]
  },
  {
    attr: "spaceBefore",
    formattingFields: ["spaceBefore", "spacingPreservedAttributes"]
  },
  { attr: "spacingExplicit", formattingFields: ["spacingExplicit"] },
  { attr: "spacingFromDocDefaults", formattingFields: [] },
  { attr: "spacingFromImplicitDefaultStyle", formattingFields: [] },
  { attr: "contextualSpacing", formattingFields: ["contextualSpacing"] }
];
var STYLE_MARK_NAMES = new Set(["fontFamily", "fontSize", "textColor"]);
var directFormattingFromMarks = (marks) => {
  const override = marks.find(({ type }) => type.name === "runFormattingOverride");
  const directFormatting = override ? authoredRunFormattingFromAttrs(expectRunFormattingOverrideMarkAttrs(override)) : undefined;
  const characterStyle = marks.find(({ type }) => type.name === "characterStyle");
  if (!characterStyle) {
    return directFormatting;
  }
  return {
    ...directFormatting,
    styleId: expectCharacterStyleMarkAttrs(characterStyle).styleId
  };
};
var marksForParagraphFormatting = (formatting, directFormatting, schema) => {
  const marks = textFormattingToMarks(formatting, schema, {
    authoredCarrier: "preserve",
    directFormatting,
    overrideFormatting: directFormatting
  });
  if (formatting.styleId) {
    marks.push(schema.mark("characterStyle", { styleId: formatting.styleId }));
  }
  return marks;
};
function applyNextParagraphStyle(tr, sourcePara, newPara, resolver) {
  const nextStyleId = resolver.getNextStyleId(sourcePara.attrs["styleId"]);
  if (!nextStyleId) {
    return false;
  }
  const resolved = resolver.resolveParagraphStyle(nextStyleId);
  const styleName = resolver.getStyle(nextStyleId)?.name;
  const { $from } = tr.selection;
  tr.setNodeMarkup($from.before(), undefined, {
    ...newPara.attrs,
    styleId: nextStyleId,
    ...paragraphAttrsFromResolvedStyle(resolved, {
      styleId: nextStyleId,
      ...styleName ? { styleName } : {}
    })
  });
  tr.setStoredMarks(resolved.runFormatting ? textFormattingToMarks(resolved.runFormatting, tr.doc.type.schema) : []);
  return true;
}
var blockBoundaryDeletion = (state) => {
  if (!(state.selection instanceof TextSelection) || state.selection.empty)
    return null;
  const tr = state.tr.deleteSelection();
  return tr.doc.resolve(tr.mapping.map(state.selection.from)).parent.isTextblock ? null : tr;
};
var splitBlockClearBorders = (state, dispatch, view) => {
  const deletion = blockBoundaryDeletion(state);
  const splitState = deletion ? EditorState.create({
    doc: deletion.doc,
    selection: deletion.selection,
    storedMarks: deletion.storedMarks
  }) : state;
  const { $from: preSplitFrom } = splitState.selection;
  const sourcePara = preSplitFrom.parent.type.name === "paragraph" ? preSplitFrom.parent : null;
  const preMarks = splitState.storedMarks || preSplitFrom.marks();
  const caretFormattingMarks = preMarks.filter((mark) => RUN_FORMATTING_MARK_NAMES.has(mark.type.name));
  const resolver = getDocumentStyleResolver(state);
  const splitResult = { tr: null };
  const capturingDispatch = dispatch ? (tr) => {
    splitResult.tr = tr;
  } : undefined;
  if (!splitBlock(splitState, capturingDispatch, view)) {
    return false;
  }
  if (dispatch && splitResult.tr !== null) {
    if (deletion) {
      for (const step of splitResult.tr.steps)
        deletion.step(step);
      deletion.setSelection(splitResult.tr.selection.getBookmark().resolve(deletion.doc));
      deletion.setStoredMarks(splitResult.tr.storedMarks);
      splitResult.tr = deletion;
    }
    const tr = splitResult.tr;
    const { $from } = tr.selection;
    const newPara = $from.parent;
    if (newPara.type.name === "paragraph") {
      if (resolver !== null && sourcePara !== null && newPara.content.size === 0 && applyNextParagraphStyle(tr, sourcePara, newPara, resolver)) {
        const directFormatting = directFormattingFromMarks(caretFormattingMarks);
        if (directFormatting && Object.keys(directFormatting).length > 0) {
          const nextParagraph = tr.selection.$from.parent;
          const nextStyleFormatting = expectParagraphAttrs(nextParagraph).defaultTextFormatting;
          const defaultTextFormatting = mergeTextFormatting(nextStyleFormatting, directFormatting) ?? directFormatting;
          tr.setNodeMarkup(tr.selection.$from.before(), undefined, {
            ...nextParagraph.attrs,
            defaultTextFormatting
          });
          tr.setStoredMarks(marksForParagraphFormatting(defaultTextFormatting, directFormatting, state.schema));
        }
        dispatch(tr.scrollIntoView());
        return true;
      }
      const newAttrs = { ...newPara.attrs };
      let attrsChanged = false;
      if (sourcePara) {
        const sourceAttrs = expectParagraphAttrs(sourcePara);
        const addedAttrs = expectParagraphAttrs(newPara);
        const originalFormatting = {
          ...addedAttrs._originalFormatting
        };
        const resolvedFormatting = {
          ...addedAttrs._resolvedFormatting
        };
        for (const { attr, formattingFields } of INHERITED_PARA_ATTRS) {
          const srcVal = sourceAttrs[attr];
          if (srcVal !== null && newAttrs[attr] === null) {
            newAttrs[attr] = srcVal;
            attrsChanged = true;
          }
          if (newAttrs[attr] !== srcVal)
            continue;
          for (const field of formattingFields) {
            const original = sourceAttrs._originalFormatting?.[field];
            if (original !== undefined)
              Reflect.set(originalFormatting, field, original);
            const resolved = sourceAttrs._resolvedFormatting?.[field];
            if (resolved !== undefined)
              Reflect.set(resolvedFormatting, field, resolved);
          }
        }
        if (Object.keys(originalFormatting).length > 0) {
          newAttrs["_originalFormatting"] = originalFormatting;
          attrsChanged = true;
        }
        if (Object.keys(resolvedFormatting).length > 0) {
          newAttrs["_resolvedFormatting"] = resolvedFormatting;
          attrsChanged = true;
        }
      }
      if (newAttrs["borders"]) {
        newAttrs["borders"] = null;
        attrsChanged = true;
      }
      if (attrsChanged) {
        tr.setNodeMarkup($from.before(), undefined, newAttrs);
      }
      if (newPara.textContent.length === 0) {
        let effectiveMarks = caretFormattingMarks;
        if (effectiveMarks.length === 0 && sourcePara) {
          const dtf = expectParagraphAttrs(sourcePara).defaultTextFormatting;
          if (dtf) {
            const allMarks = textFormattingToMarks(dtf, state.schema);
            effectiveMarks = allMarks.filter((m) => STYLE_MARK_NAMES.has(m.type.name));
          }
        }
        if (effectiveMarks.length > 0) {
          const previousFormatting = newAttrs["defaultTextFormatting"] ?? undefined;
          const markFormatting = marksToTextFormatting(effectiveMarks);
          const defaultTextFormatting = mergeTextFormatting(previousFormatting, markFormatting) ?? markFormatting;
          tr.setNodeMarkup($from.before(), undefined, {
            ...newAttrs,
            defaultTextFormatting
          });
          tr.setStoredMarks(effectiveMarks);
        }
      }
    }
    dispatch(tr.scrollIntoView());
  }
  return true;
};
var BaseKeymapExtension = createExtension({
  name: "baseKeymap",
  priority: Priority.Low,
  onSchemaReady(_ctx) {
    return {
      keyboardShortcuts: {
        ...baseKeymap,
        Enter: splitBlockClearBorders,
        Backspace: keepSectionBreaksOnSurvivingMarks(chainCommands(deleteSelection, deleteBesideInlineAnchor(joinBackward, "backward"), clearIndentOnBackspace, joinBackward)),
        Delete: keepSectionBreaksOnSurvivingMarks(chainCommands(deleteSelection, deleteBesideInlineAnchor(joinForward, "forward"), joinForward)),
        "Mod-a": selectAll,
        Escape: selectParentNode
      }
    };
  }
});
export {
  BaseKeymapExtension,
  splitBlockClearBorders
};
