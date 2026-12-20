// src/utils/mergeDocumentContent.ts
import {
  createNumberingIdAllocator,
  numberingNumIdsTaken
} from "../docx/numberingIds.js";
import { paragraphNumberingReferenceId } from "../docx/numberingReference.js";
import { cloneParagraphWithoutPropertySource } from "../docx/paragraphPropertySource.js";
function mergeDocumentContent(target, source) {
  const targetNumbering = target.package.numbering;
  const sourceNumbering = source.package.numbering;
  if (sourceNumbering === undefined || sourceNumbering.abstractNums.length === 0 && sourceNumbering.nums.length === 0) {
    return {
      ...target,
      package: {
        ...target.package,
        document: {
          ...target.package.document,
          content: [
            ...target.package.document.content,
            ...source.package.document.content
          ]
        }
      }
    };
  }
  const remappedSource = remapContentNumbering(source.package.document.content, sourceNumbering);
  return {
    ...target,
    package: {
      ...target.package,
      document: {
        ...target.package.document,
        content: [
          ...target.package.document.content,
          ...remappedSource.content
        ]
      },
      numbering: {
        abstractNums: [
          ...targetNumbering?.abstractNums ?? [],
          ...remappedSource.numbering.abstractNums
        ],
        nums: [
          ...targetNumbering?.nums ?? [],
          ...remappedSource.numbering.nums
        ]
      }
    }
  };
  function remapContentNumbering(content, numbering) {
    const existingAbstractIds = [
      ...(targetNumbering?.abstractNums ?? []).map(({ abstractNumId }) => abstractNumId),
      ...numbering.abstractNums.map(({ abstractNumId }) => abstractNumId)
    ];
    const existingNumIds = [
      ...numberingNumIdsTaken(targetNumbering),
      ...numberingNumIdsTaken(numbering)
    ];
    const abstractIds = createNumberingIdAllocator("abstract", existingAbstractIds);
    const numIds = createNumberingIdAllocator("num", existingNumIds);
    const abstractNumIdRemap = new Map;
    const remappedAbstractNums = numbering.abstractNums.map((abstractNum) => {
      const remappedAbstractNumId = abstractIds.next();
      abstractNumIdRemap.set(abstractNum.abstractNumId, remappedAbstractNumId);
      return { ...abstractNum, abstractNumId: remappedAbstractNumId };
    });
    const numIdRemap = new Map;
    const remappedNums = numbering.nums.map((num) => {
      const remappedNumId = numIds.next();
      numIdRemap.set(num.numId, remappedNumId);
      return {
        ...num,
        numId: remappedNumId,
        abstractNumId: abstractNumIdRemap.get(num.abstractNumId) ?? num.abstractNumId
      };
    });
    return {
      content: content.map((block) => remapBlock(block, numIdRemap, abstractNumIdRemap)),
      numbering: { abstractNums: remappedAbstractNums, nums: remappedNums }
    };
  }
}
function remapBlock(block, numIdRemap, abstractNumIdRemap) {
  if (block.type === "paragraph") {
    return remapParagraph(block, numIdRemap, abstractNumIdRemap);
  }
  if (block.type === "table") {
    return remapTable(block, numIdRemap, abstractNumIdRemap);
  }
  if ((block.type === "blockSdt" || block.type === "blockCustomXml") && Array.isArray(block.content)) {
    return {
      ...block,
      content: block.content.map((child) => remapBlock(child, numIdRemap, abstractNumIdRemap))
    };
  }
  return block;
}
function remapTable(table, numIdRemap, abstractNumIdRemap) {
  return {
    ...table,
    rows: table.rows.map((row) => ({
      ...row,
      cells: row.cells.map((cell) => ({
        ...cell,
        content: cell.content.map((item) => remapBlock(item, numIdRemap, abstractNumIdRemap))
      }))
    }))
  };
}
function remapParagraph(paragraph, numIdRemap, abstractNumIdRemap) {
  const numPr = paragraph.formatting?.numPr;
  const numId = paragraphNumberingReferenceId(numPr);
  const remappedNumId = numId === undefined ? undefined : numIdRemap.get(numId);
  if (remappedNumId === undefined || numPr?.kind !== "reference") {
    return paragraph;
  }
  return cloneParagraphWithoutPropertySource(paragraph, {
    formatting: {
      ...paragraph.formatting,
      numPr: { ...numPr, numId: remappedNumId }
    },
    ...paragraph.listRendering && {
      listRendering: remapListRendering(paragraph.listRendering, remappedNumId, abstractNumIdRemap)
    }
  });
}
function remapListRendering(rendering, remappedNumId, abstractNumIdRemap) {
  return {
    ...rendering,
    numId: remappedNumId,
    ...rendering.abstractNumId !== undefined && {
      abstractNumId: abstractNumIdRemap.get(rendering.abstractNumId) ?? rendering.abstractNumId
    }
  };
}
export {
  mergeDocumentContent
};
