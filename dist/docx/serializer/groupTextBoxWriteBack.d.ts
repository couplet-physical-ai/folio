/**
 * Put the text of a DrawingML group's text boxes back into the group.
 *
 * The parser lifts each text box out of a group into a text box shape right
 * after the group's drawing, and the drawing replays the group's authored XML.
 * Written as they stand, the two would put every text box in the document
 * twice: once inside the group and once as a drawing of its own. So before a
 * paragraph is written, each lifted text box is matched to the group it came
 * from, its content is written into that group's XML when it changed, and it
 * writes nothing itself.
 *
 * A text box goes back only into the group drawing it stands behind, past
 * the other text boxes lifted out of that group alone: the parser puts them
 * there and the editor keeps them there. It goes back when it is in the
 * drawing's revision, the group lifts a text box at its path that still holds
 * the text it was read from, and no text box before it went back to that
 * place or one after it. Any other text box is written as the ordinary text
 * box it now is: its text is never lost, nor written into a group that did
 * not hold it, nor into a group it does not stand behind.
 */
import type { Paragraph, ParagraphContent, ShapeTextBody } from "../../types/document.js";
type SerializeTextBody = (blocks: ShapeTextBody["content"]) => string;
/**
 * The paragraph content as it should be written: lifted text boxes dropped,
 * and the drawing of each group whose text changed carrying the new text.
 *
 * Returns the paragraph's own content when it holds no lifted text box.
 */
export declare const writeGroupTextBoxesBack: (paragraph: Paragraph, serializeTextBody: SerializeTextBody) => readonly ParagraphContent[];
export {};
