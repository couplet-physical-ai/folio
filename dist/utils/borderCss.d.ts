/**
 * The one OOXML border style → CSS `border-style` table.
 *
 * There were three of these and they covered different amounts of the
 * enumeration. `TableExtension` rendered the nine `thinThick`/`thickThin` gap
 * styles as `double` and `dashDotStroked` as `dashed`; the layout bridge and
 * `formatToStyle` fell through to `solid`, so a table cell and the paragraph
 * above it painted the same authored border differently. The three agreed
 * wherever they overlapped, so this table is their union rather than a new
 * decision: a rendering decision per enumeration member is a table, and a table
 * has one owner.
 *
 * Totality is the point of the `satisfies`: `ST_Border` is generated from the
 * committed schema graph, so a schema refresh that adds a member fails the
 * build here rather than quietly painting it as a plain line.
 */
import { type BorderStyleValue, type PresetLineDashVal, type PresetLineDashValue } from "@stll/docx-core/model";
import type { DeepReadonly } from "../types/documentModel.js";
/** The CSS `border-style` keywords folio paints a border with, in one tuple. */
export declare const CSS_BORDER_STYLE_VALUES: readonly ["none", "solid", "double", "dotted", "dashed", "groove", "ridge", "inset", "outset"];
/** The CSS `border-style` keywords folio paints a border with. */
export type CssBorderStyle = (typeof CSS_BORDER_STYLE_VALUES)[number];
/**
 * Read the CSS keyword an editor attribute carries into the union folio paints.
 *
 * The attribute is a bare `string` because a host may write any CSS keyword
 * into it. A keyword folio does not paint is not guessed at: the caller gets
 * `undefined` and applies its own default.
 */
export declare const cssBorderStyleOf: (value: string | undefined) => CssBorderStyle | undefined;
/**
 * Every `ST_Border` member's CSS rendering.
 *
 * The art borders (`apples` … `zigZagStitch`) and the gap-patterned line
 * styles degrade to a plain line, which is how Word itself degrades where the
 * specialised glyphs are unavailable; folio paints the underlying line and
 * round-trips the member. `custom` names art supplied by a relationship, so it
 * degrades the same way.
 */
export declare const CSS_BORDER_STYLES: {
    readonly nil: "none";
    readonly none: "none";
    readonly single: "solid";
    readonly thick: "solid";
    readonly double: "double";
    readonly dotted: "dotted";
    readonly dashed: "dashed";
    readonly dotDash: "dashed";
    readonly dotDotDash: "dotted";
    readonly triple: "double";
    readonly thinThickSmallGap: "double";
    readonly thickThinSmallGap: "double";
    readonly thinThickThinSmallGap: "double";
    readonly thinThickMediumGap: "double";
    readonly thickThinMediumGap: "double";
    readonly thinThickThinMediumGap: "double";
    readonly thinThickLargeGap: "double";
    readonly thickThinLargeGap: "double";
    readonly thinThickThinLargeGap: "double";
    readonly wave: "solid";
    readonly doubleWave: "double";
    readonly dashSmallGap: "dashed";
    readonly dashDotStroked: "dashed";
    readonly threeDEmboss: "ridge";
    readonly threeDEngrave: "groove";
    readonly outset: "outset";
    readonly inset: "inset";
    readonly apples: "solid";
    readonly archedScallops: "solid";
    readonly babyPacifier: "solid";
    readonly babyRattle: "solid";
    readonly balloons3Colors: "solid";
    readonly balloonsHotAir: "solid";
    readonly basicBlackDashes: "solid";
    readonly basicBlackDots: "solid";
    readonly basicBlackSquares: "solid";
    readonly basicThinLines: "solid";
    readonly basicWhiteDashes: "solid";
    readonly basicWhiteDots: "solid";
    readonly basicWhiteSquares: "solid";
    readonly basicWideInline: "solid";
    readonly basicWideMidline: "solid";
    readonly basicWideOutline: "solid";
    readonly bats: "solid";
    readonly birds: "solid";
    readonly birdsFlight: "solid";
    readonly cabins: "solid";
    readonly cakeSlice: "solid";
    readonly candyCorn: "solid";
    readonly celticKnotwork: "solid";
    readonly certificateBanner: "solid";
    readonly chainLink: "solid";
    readonly champagneBottle: "solid";
    readonly checkedBarBlack: "solid";
    readonly checkedBarColor: "solid";
    readonly checkered: "solid";
    readonly christmasTree: "solid";
    readonly circlesLines: "solid";
    readonly circlesRectangles: "solid";
    readonly classicalWave: "solid";
    readonly clocks: "solid";
    readonly compass: "solid";
    readonly confetti: "solid";
    readonly confettiGrays: "solid";
    readonly confettiOutline: "solid";
    readonly confettiStreamers: "solid";
    readonly confettiWhite: "solid";
    readonly cornerTriangles: "solid";
    readonly couponCutoutDashes: "solid";
    readonly couponCutoutDots: "solid";
    readonly crazyMaze: "solid";
    readonly creaturesButterfly: "solid";
    readonly creaturesFish: "solid";
    readonly creaturesInsects: "solid";
    readonly creaturesLadyBug: "solid";
    readonly crossStitch: "solid";
    readonly cup: "solid";
    readonly decoArch: "solid";
    readonly decoArchColor: "solid";
    readonly decoBlocks: "solid";
    readonly diamondsGray: "solid";
    readonly doubleD: "solid";
    readonly doubleDiamonds: "solid";
    readonly earth1: "solid";
    readonly earth2: "solid";
    readonly earth3: "solid";
    readonly eclipsingSquares1: "solid";
    readonly eclipsingSquares2: "solid";
    readonly eggsBlack: "solid";
    readonly fans: "solid";
    readonly film: "solid";
    readonly firecrackers: "solid";
    readonly flowersBlockPrint: "solid";
    readonly flowersDaisies: "solid";
    readonly flowersModern1: "solid";
    readonly flowersModern2: "solid";
    readonly flowersPansy: "solid";
    readonly flowersRedRose: "solid";
    readonly flowersRoses: "solid";
    readonly flowersTeacup: "solid";
    readonly flowersTiny: "solid";
    readonly gems: "solid";
    readonly gingerbreadMan: "solid";
    readonly gradient: "solid";
    readonly handmade1: "solid";
    readonly handmade2: "solid";
    readonly heartBalloon: "solid";
    readonly heartGray: "solid";
    readonly hearts: "solid";
    readonly heebieJeebies: "solid";
    readonly holly: "solid";
    readonly houseFunky: "solid";
    readonly hypnotic: "solid";
    readonly iceCreamCones: "solid";
    readonly lightBulb: "solid";
    readonly lightning1: "solid";
    readonly lightning2: "solid";
    readonly mapPins: "solid";
    readonly mapleLeaf: "solid";
    readonly mapleMuffins: "solid";
    readonly marquee: "solid";
    readonly marqueeToothed: "solid";
    readonly moons: "solid";
    readonly mosaic: "solid";
    readonly musicNotes: "solid";
    readonly northwest: "solid";
    readonly ovals: "solid";
    readonly packages: "solid";
    readonly palmsBlack: "solid";
    readonly palmsColor: "solid";
    readonly paperClips: "solid";
    readonly papyrus: "solid";
    readonly partyFavor: "solid";
    readonly partyGlass: "solid";
    readonly pencils: "solid";
    readonly people: "solid";
    readonly peopleWaving: "solid";
    readonly peopleHats: "solid";
    readonly poinsettias: "solid";
    readonly postageStamp: "solid";
    readonly pumpkin1: "solid";
    readonly pushPinNote2: "solid";
    readonly pushPinNote1: "solid";
    readonly pyramids: "solid";
    readonly pyramidsAbove: "solid";
    readonly quadrants: "solid";
    readonly rings: "solid";
    readonly safari: "solid";
    readonly sawtooth: "solid";
    readonly sawtoothGray: "solid";
    readonly scaredCat: "solid";
    readonly seattle: "solid";
    readonly shadowedSquares: "solid";
    readonly sharksTeeth: "solid";
    readonly shorebirdTracks: "solid";
    readonly skyrocket: "solid";
    readonly snowflakeFancy: "solid";
    readonly snowflakes: "solid";
    readonly sombrero: "solid";
    readonly southwest: "solid";
    readonly stars: "solid";
    readonly starsTop: "solid";
    readonly stars3d: "solid";
    readonly starsBlack: "solid";
    readonly starsShadowed: "solid";
    readonly sun: "solid";
    readonly swirligig: "solid";
    readonly tornPaper: "solid";
    readonly tornPaperBlack: "solid";
    readonly trees: "solid";
    readonly triangleParty: "solid";
    readonly triangles: "solid";
    readonly triangle1: "solid";
    readonly triangle2: "solid";
    readonly triangleCircle1: "solid";
    readonly triangleCircle2: "solid";
    readonly shapes1: "solid";
    readonly shapes2: "solid";
    readonly twistedLines1: "solid";
    readonly twistedLines2: "solid";
    readonly vine: "solid";
    readonly waveline: "solid";
    readonly weavingAngles: "solid";
    readonly weavingBraid: "solid";
    readonly weavingRibbon: "solid";
    readonly weavingStrips: "solid";
    readonly whiteFlowers: "solid";
    readonly woodwork: "solid";
    readonly xIllusions: "solid";
    readonly zanyTriangles: "solid";
    readonly zigZag: "solid";
    readonly zigZagStitch: "solid";
    readonly custom: "solid";
};
/**
 * Whether a laid-out border paints a line.
 *
 * Only an explicit `none` does not: a border with a width but no style paints
 * the CSS initial `solid`, which is what the measurers and the painter have
 * always assumed. The argument is a CSS keyword, never an `ST_Border` member —
 * `nil` cannot reach here, which is what typing `BorderStyle.style` bought.
 */
export declare const paintsCssBorder: (style: CssBorderStyle | undefined) => boolean;
/**
 * The thickness a painted stroke of `authoredWidth` px takes: a sub-pixel
 * width as authored, anything else at least the 1px hairline (also the width
 * of a stroke that states none).
 */
export declare const paintedStrokeWidth: (authoredWidth: number | undefined) => number;
/**
 * The CSS `border-style` for a parsed `w:val`.
 *
 * A token the schema does not declare paints as a plain line: the member is
 * kept for the round trip, but nothing can be inferred about how it draws.
 */
export declare const cssBorderStyle: (style: DeepReadonly<BorderStyleValue> | undefined) => CssBorderStyle;
/**
 * The CSS `border-style` for a parsed `a:prstDash@val`.
 *
 * A token the schema does not declare paints as a plain line, the way an
 * undeclared `ST_Border` member does: the member is kept for the round trip,
 * but nothing can be inferred about how it draws.
 */
export declare const cssBorderStyleForDash: (dash: PresetLineDashValue | undefined) => CssBorderStyle;
/** The preset dash an authored CSS border style serializes to. */
export declare const presetDashForCssBorderStyle: (style: string | undefined) => PresetLineDashVal;
