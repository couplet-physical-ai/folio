// src/canonical/canonicalJoinedReceipts.ts
var addJoinedParagraphReceipts = ({
  absorptions,
  operations,
  applied
}) => {
  if (!absorptions?.length)
    return;
  const firstJoin = new Map;
  for (const join of absorptions) {
    if (!firstJoin.has(join.absorbed))
      firstJoin.set(join.absorbed, join);
    if (!firstJoin.has(join.survivor))
      firstJoin.set(join.survivor, join);
  }
  for (const operation of operations) {
    const entry = applied.get(operation.id);
    if (entry === undefined || entry.paragraphIdentity !== undefined || !("blockId" in operation))
      continue;
    const join = firstJoin.get(operation.blockId);
    if (join === undefined)
      continue;
    entry.paragraphIdentity = {
      type: "joined",
      blockId: join.survivor,
      retiredBlockId: join.absorbed
    };
  }
};
export {
  addJoinedParagraphReceipts
};
