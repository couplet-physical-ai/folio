// src/prosemirror/canonicalMarkupDocument.ts
import {
  findStoryBody,
  OP_STORIES,
  resolvedMarkupDocumentView,
  sameStory
} from "@stll/docx-core/ops";
import { writableCopy } from "../types/documentModel.js";
import { commentRecordsOf } from "./commentRecords.js";
import { proseDocToBlocks } from "./conversion/fromProseDoc.js";
import {
  markupViewSources,
  markupViewStateSources
} from "./conversion/markupViewSource.js";
import { storyConversionOptions } from "./conversion/storyConversionOptions.js";
import {
  footnoteToProseDoc,
  headerFooterToProseDoc,
  toProseDoc
} from "./conversion/toProseDoc.js";
import {
  projectDetachedText,
  projectIndependentMarkup
} from "./independentMarkupProjection.js";
import { getStatedDocumentNumbering } from "./plugins/documentNumbering.js";
import { getDocumentStyleResolver } from "./plugins/documentStyleState.js";
import { styleResolverSource } from "./styles/styleResolver.js";
var detachedModel = (state) => {
  const numbering = getStatedDocumentNumbering(state);
  const comments = commentRecordsOf(state);
  const resolver = getDocumentStyleResolver(state);
  const definitions = resolver === null ? undefined : styleResolverSource(resolver);
  const styles = definitions === undefined ? undefined : writableCopy(definitions);
  return {
    package: {
      document: {
        content: proseDocToBlocks(state.doc, undefined, styles),
        ...comments === null ? {} : { comments: [...comments] }
      },
      ...numbering === null ? {} : { numbering },
      ...styles === undefined ? {} : { styles }
    }
  };
};
var canonicalMarkupDocument = ({
  state,
  decision
}) => {
  const converted = markupViewStateSources.get(state) ?? markupViewSources.get(state.doc);
  const authoritative = converted?.document;
  if (authoritative === undefined) {
    const detached = projectDetachedText(state.doc, decision);
    if (detached !== undefined)
      return { ...detached, partial: false };
  }
  const source = authoritative ?? detachedModel(state);
  const resolved = resolvedMarkupDocumentView(source, decision);
  const story = converted?.story ?? OP_STORIES.MAIN;
  const partial = resolved.unresolved.some((unresolved) => sameStory(unresolved, story));
  if (resolved.document === source)
    return { doc: state.doc, partial };
  if (story === OP_STORIES.MAIN) {
    const projected = resolved.independentInline === undefined ? undefined : projectIndependentMarkup({
      doc: state.doc,
      changes: resolved.independentInline
    });
    if (projected !== undefined)
      return { ...projected, partial };
    const projectedDoc = toProseDoc(resolved.document, converted?.options);
    return {
      doc: authoritative === undefined ? state.doc.type.create(state.doc.attrs, projectedDoc.content) : projectedDoc,
      partial
    };
  }
  const body = findStoryBody(resolved.document, story);
  if (body === undefined)
    return { doc: state.doc, partial: true };
  const {
    styles: storyStyles,
    theme,
    numbering: storyNumbering
  } = resolved.document.package;
  const options = converted?.options ?? storyConversionOptions({
    styles: storyStyles,
    theme,
    numbering: storyNumbering
  });
  return {
    doc: story.kind === "header" || story.kind === "footer" ? headerFooterToProseDoc(body.content, options) : footnoteToProseDoc(body.content, options),
    partial
  };
};
export {
  canonicalMarkupDocument
};
