// src/controller/canonicalContentControlValue.ts
import { panic, Result } from "better-result";
import {
  blockControlHolding,
  DOCUMENT_OP_TYPES,
  storyBody
} from "@stll/docx-core/ops";
import {
  CanonicalSessionError
} from "../canonical/canonicalSession.js";
import {
  ContentControlBoundError,
  ContentControlLockedError,
  ContentControlTypeError
} from "../content-controls/errors.js";
import {
  setContentControlValue
} from "../content-controls/index.js";
import {
  CANONICAL_CONDITION,
  CANONICAL_RULE
} from "../types/canonicalCapabilities.js";
import { readModel } from "../types/documentModel.js";
var refuse = (message, ground) => Result.err(new CanonicalSessionError({ ground, message, reason: "refused" }));
var prepareContentControlValue = (session, state, command) => {
  const node = session.projection.doc.nodeAt(command.at);
  if (node?.type.name !== "blockSdt")
    return refuse("The content control is no longer there.", {
      condition: CANONICAL_CONDITION.stale
    });
  let paragraphsOnly = node.childCount > 0;
  node.forEach((child) => {
    if (child.type.name !== "paragraph")
      paragraphsOnly = false;
  });
  if (!paragraphsOnly)
    return refuse("A control that holds more than paragraphs has no value.", {
      condition: CANONICAL_CONDITION.invalidRequest
    });
  const from = session.projection.addressAt(command.at + 2);
  if (from.isErr())
    return from;
  const to = session.projection.addressAt(command.at + node.nodeSize - 2);
  if (to.isErr())
    return to;
  const document = readModel(session.document);
  const held = blockControlHolding(storyBody(document, from.value.story).content, from.value.blockId);
  if (held === undefined)
    return refuse("The content control is no longer there.", {
      condition: CANONICAL_CONDITION.stale
    });
  const { control } = held;
  const controlId = control.properties.id;
  if (controlId === undefined)
    return refuse("A content control without an id cannot be set.", {
      condition: CANONICAL_CONDITION.invalidRequest
    });
  let next;
  try {
    next = setContentControlValue({ package: { document: { content: [control] } } }, { id: controlId }, command.input).package.document.content.at(0);
  } catch (error) {
    if (error instanceof ContentControlLockedError)
      return refuse(error.message, {
        rule: CANONICAL_RULE.contentControlLock
      });
    if (error instanceof ContentControlTypeError || error instanceof ContentControlBoundError)
      return refuse(error.message, {
        condition: CANONICAL_CONDITION.invalidRequest
      });
    throw error;
  }
  if (next?.type !== "blockSdt")
    return panic("A control's value keeps it a block-level control.");
  const [paragraph] = next.content;
  if (paragraph?.type !== "paragraph")
    return panic("A control's value is shown in one paragraph.");
  const op = {
    type: DOCUMENT_OP_TYPES.SET_CONTENT_CONTROL,
    story: from.value.story,
    controlId,
    blockIds: held.paragraphs.map(({ paraId }) => paraId ?? panic("A projected paragraph needs an identity.")),
    expected: structuredClone(control.properties),
    properties: next.properties
  };
  const intent = {
    type: "replaceFragment",
    from: from.value,
    to: to.value,
    paragraphs: [paragraph],
    openStart: 1,
    openEnd: 1
  };
  return session.prepareIntents(state, {
    intents: [intent],
    resourceOps: [op]
  });
};
export {
  prepareContentControlValue
};
