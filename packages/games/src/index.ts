import { piecSekund } from "./piec-sekund.ts";
import { rankingZnajomych } from "./ranking-znajomych.ts";
import { wyznania } from "./anonimowe-wyznania.ts";
import type { GameDefinition } from "./core.ts";
import { bezFiltra } from "./bez-filtra.ts";
import { balon } from "./balon.ts";
import { chinczyk } from "./chinczyk.ts";
import { dziesiatki } from "./dziesiatki.ts";
import { inny } from "./inny.ts";
import { kalambury } from "./kalambury.ts";
import { kampusTour } from "./kampus-tour.ts";
import { kapsle } from "./kapsle.ts";
import { kat } from "./kat.ts";
import { klocki } from "./klocki.ts";
import { kolo } from "./kolo.ts";
import { kolor } from "./kolor.ts";
import { kropki } from "./kropki.ts";
import { liczenie } from "./liczenie.ts";
import { mapa } from "./mapa.ts";
import { memory } from "./memory.ts";
import { minigolf } from "./minigolf.ts";
import { literowka } from "./literowka.ts";
import { nozyczki } from "./nozyczki.ts";
import { obrot } from "./obrot.ts";
import { panstwaMiasta } from "./panstwa-miasta.ts";
import { kropkiIKreski } from "./kropki-i-kreski.ts";
import { licytacja } from "./licytacja.ts";
import { labirynt } from "./labirynt.ts";
import { piecWRzedzie } from "./piec-w-rzedzie.ts";
import { przytrzymaj } from "./przytrzymaj.ts";
import { refleks } from "./refleks.ts";
import { rok } from "./rok.ts";
import { rytm } from "./rytm.ts";
import { schulte } from "./schulte.ts";
import { sudoku } from "./sudoku.ts";
import { simon } from "./simon.ts";
import { kubki } from "./kubki.ts";
import { mafia } from "./mafia.ts";
import { podPrzykrywka } from "./pod-przykrywka.ts";
import { tajniacy } from "./tajniacy.ts";
import { czolko, KIM } from "./czolko.ts";
import { podrobka } from "./podrobka.ts";
import { poprawka } from "./poprawka.ts";
import { sledzenie } from "./sledzenie.ts";
import { srodek } from "./srodek.ts";
import { statki } from "./statki.ts";
import { stoj } from "./stoj.ts";
import { stoper } from "./stoper.ts";
import { stroop } from "./stroop.ts";
import { tort } from "./tort.ts";
import { sloik } from "./sloik.ts";
import { wieza } from "./wieza.ts";
import { wPamieci } from "./w-pamieci.ts";
import { zakupy } from "./zakupy.ts";
import { wyscigKurczakow } from "./wyscig-kurczakow.ts";
import { zaslona } from "./zaslona.ts";

export { piecSekund, type View as PiecSekundView } from "./piec-sekund.ts";
export { rankingZnajomych, type View as RankingZnajomychView } from "./ranking-znajomych.ts";
export { wyznania, type View as WyznaniaView } from "./anonimowe-wyznania.ts";
export { ROUNDS as POLL_ROUNDS, VOTE_SECONDS as POLL_VOTE_SECONDS, REVEAL_SECONDS as POLL_REVEAL_SECONDS } from "./glosowanie.ts";
export { ROTATIONS as PIEC_SEKUND_ROTATIONS, SECONDS as PIEC_SEKUND_SECONDS } from "./piec-sekund.ts";
export * from "./core.ts";
export * from "./lobby.ts";
export * from "./look.ts";
export {
  bezFiltra, type View as BezFiltraView, type Move as BezFiltraMove,
  HAND_SIZE as BEZ_FILTRA_HAND_SIZE, ROTATIONS as BEZ_FILTRA_ROTATIONS,
  SUBMIT_SECONDS as BEZ_FILTRA_SUBMIT_SECONDS, READ_SECONDS as BEZ_FILTRA_READ_SECONDS, PICK_SECONDS as BEZ_FILTRA_PICK_SECONDS,
  REVEAL_SECONDS as BEZ_FILTRA_REVEAL_SECONDS,
} from "./bez-filtra.ts";
export { ANSWERS as BEZ_FILTRA_ANSWERS, GAP as BEZ_FILTRA_GAP, fillGap as bezFiltraFillGap } from "./bez-filtra-deck.ts";
export {
  tajniacy, teamsReady as tajniacyTeamsReady,
  type View as TajniacyView, type Team as TajniacyTeam, type Card as TajniacyCard,
  SIDE as TAJNIACY_SIDE,
  TEAM_SECONDS as TAJNIACY_TEAM_SECONDS, CLUE_SECONDS as TAJNIACY_CLUE_SECONDS, GUESS_SECONDS as TAJNIACY_GUESS_SECONDS,
} from "./tajniacy.ts";
export {
  ACTIONS as MAFIA_ACTIONS, type Action as MafiaAction, type Known as MafiaKnown, type Play as MafiaPlay, cardCount as mafiaCardCount, played as mafiaPlayed,
  mafia, mafiaCount, bestNose as mafiaBestNose, type View as MafiaView, type Role as MafiaRole, type Side as MafiaSide, type Entry as MafiaEntry,
  DEAL_SECONDS as MAFIA_DEAL_SECONDS, NIGHT_SECONDS as MAFIA_NIGHT_SECONDS, TALK_SECONDS as MAFIA_TALK_SECONDS, TALK_PLAYER_SECONDS as MAFIA_TALK_PLAYER_SECONDS,
  VOTE_SECONDS as MAFIA_VOTE_SECONDS, RUNOFF_SECONDS as MAFIA_RUNOFF_SECONDS,
} from "./mafia.ts";
export {
  podPrzykrywka, type View as PodPrzykrywkaView, type Role as PodPrzykrywkaRole, type Won as PodPrzykrywkaWon,
  ROUNDS as POD_PRZYKRYWKA_ROUNDS, BLANK_FROM as POD_PRZYKRYWKA_BLANK_FROM, GUESS_MAX as POD_PRZYKRYWKA_GUESS_MAX,
  CLUE_SECONDS as POD_PRZYKRYWKA_CLUE_SECONDS, TALK_SECONDS as POD_PRZYKRYWKA_TALK_SECONDS, TALK_PLAYER_SECONDS as POD_PRZYKRYWKA_TALK_PLAYER_SECONDS,
  VOTE_SECONDS as POD_PRZYKRYWKA_VOTE_SECONDS,
} from "./pod-przykrywka.ts";
export * from "./nick.ts";
export * from "./turniej.ts";
export * from "./wieczor.ts";
export * from "./profil.ts";
export * from "./impreza.ts";
// Gra sali bez `GameDefinition`: jej zasady woła wprost serwer, więc cały moduł idzie pod jedną nazwą zamiast trzydziestu z przedrostkiem.
export * as ktoZNas from "./kto-z-nas.ts";
export * as tajnaMisja from "./tajna-misja.ts";
export { TRACK as CHINCZYK_TRACK, type View as ChinczykView } from "./chinczyk.ts";
export {
  ALLOWANCE as KAMPUS_ALLOWANCE,
  BOARD as KAMPUS_BOARD,
  CARDS as KAMPUS_CARDS,
  CHARACTERS as KAMPUS_CHARACTERS,
  GROUPS as KAMPUS_GROUPS,
  baseRent as kampusBaseRent,
  buildCost as kampusBuildCost,
  LANDMARK as KAMPUS_LANDMARK,
  LEVEL_RENT as KAMPUS_LEVEL_RENT,
  maxLevel as kampusMaxLevel,
  ROUNDS as KAMPUS_ROUNDS,
  setOf as kampusSetOf,
  UTILITY_RATES as KAMPUS_UTILITY_RATES,
  type Event as KampusEvent,
  type Move as KampusMove,
  type Stats as KampusStats,
  type TileKind as KampusTileKind,
  type View as KampusTourView,
} from "./kampus-tour.ts";
export {
  AIM_SECONDS as KAPSLE_AIM_SECONDS,
  BOUNCE as KAPSLE_BOUNCE,
  CAP_RADIUS as KAPSLE_CAP_RADIUS,
  CONTACT_ITERATIONS as KAPSLE_CONTACT_ITERATIONS,
  DECELERATION as KAPSLE_DECELERATION,
  DUEL_BOUNCE as KAPSLE_DUEL_BOUNCE,
  EPSILON as KAPSLE_EPSILON,
  FULL_DRAG as KAPSLE_FULL_DRAG,
  GAP_DEGREES as KAPSLE_GAP_DEGREES,
  HIT_SPEED as KAPSLE_HIT_SPEED,
  MAX_FRAMES as KAPSLE_MAX_FRAMES,
  MAX_POWER as KAPSLE_MAX_POWER,
  MAX_SECONDS as KAPSLE_MAX_SECONDS,
  MIN_DRAG as KAPSLE_MIN_DRAG,
  OVERLAP_ITERATIONS as KAPSLE_OVERLAP_ITERATIONS,
  OVERLAP_TOLERANCE as KAPSLE_OVERLAP_TOLERANCE,
  RANGE_PER_POWER as KAPSLE_RANGE_PER_POWER,
  REVEAL_SECONDS as KAPSLE_REVEAL_SECONDS,
  RIM as KAPSLE_RIM,
  RINGS as KAPSLE_RINGS,
  ROUNDS as KAPSLE_ROUNDS,
  SHORT_ROUNDS as KAPSLE_SHORT_ROUNDS,
  SAMPLE_SECONDS as KAPSLE_SAMPLE_SECONDS,
  START_CLEARANCE as KAPSLE_START_CLEARANCE,
  START_RADII as KAPSLE_START_RADII,
  START_SHIFT as KAPSLE_START_SHIFT,
  STEP as KAPSLE_STEP,
  TABLE_RADIUS as KAPSLE_TABLE_RADIUS,
  gapAngles as kapsleGapAngles,
  GOALS as KAPSLE_GOALS,
  RING as KAPSLE_RING,
  TARGET as KAPSLE_TARGET,
  islands as kapsleIslands,
  pointsAt as kapslePointsAt,
  pointsIn as kapslePointsIn,
  shotFromDrag as kapsleShotFromDrag,
  type Move as KapsleMove,
  type Layout as KapsleLayout,
  type Point as KapslePoint,
  type Replay as KapsleReplay,
  type Shot as KapsleShot,
  type View as KapsleView,
} from "./kapsle.ts";
export {
  BALL_RADIUS as MINIGOLF_BALL_RADIUS,
  COURSE_HEIGHT as MINIGOLF_COURSE_HEIGHT,
  COURSE_WIDTH as MINIGOLF_COURSE_WIDTH,
  CUP_RADIUS as MINIGOLF_CUP_RADIUS,
  CYCLE_TICKS as MINIGOLF_CYCLE_TICKS,
  FAILED as MINIGOLF_FAILED,
  MAX_POWER as MINIGOLF_MAX_POWER,
  MAX_STROKES as MINIGOLF_MAX_STROKES,
  PLAY_SECONDS as MINIGOLF_PLAY_SECONDS,
  PORTAL_RADIUS as MINIGOLF_PORTAL_RADIUS,
  REVEAL_SECONDS as MINIGOLF_REVEAL_SECONDS,
  TICKS_PER_SECOND as MINIGOLF_TICKS_PER_SECOND,
  gateClosed as minigolfGateClosed,
  inside as minigolfInside,
  roll as minigolfRoll,
  shotFromDrag as minigolfShotFromDrag,
  wallsOf as minigolfWallsOf,
  type Course as MinigolfCourse,
  type Gate as MinigolfGate,
  arrange as minigolfArrange,
  type Move as MinigolfMove,
  type State as MinigolfState,
  type Point as MinigolfPoint,
  type Roll as MinigolfRoll,
  type Shot as MinigolfShot,
  type View as MinigolfView,
} from "./minigolf.ts";
export { HOLES as MINIGOLF_HOLES } from "./minigolfHoles.ts";
export {
  CENTRE as WYSCIG_CENTRE,
  CLEAN as WYSCIG_CLEAN,
  jumpLength as wyscigJumpLength,
  MAX_CHARGE as WYSCIG_MAX_CHARGE,
  MAX_STREAK as WYSCIG_MAX_STREAK,
  PACE as WYSCIG_PACE,
  RUN_TICKS as WYSCIG_RUN_TICKS,
  STUN as WYSCIG_STUN,
  TICKS_PER_SECOND as WYSCIG_TICKS_PER_SECOND,
  createRun as createWyscigRun,
  createTrack as createWyscigTrack,
  replayRun as replayWyscigRun,
  stepRun as stepWyscigRun,
  HEATS as WYSCIG_HEATS,
  livePosition as wyscigLivePosition,
  liveValue as wyscigLiveValue,
  RUN_SECONDS as WYSCIG_RUN_SECONDS,
  SHORT_HEATS as WYSCIG_SHORT_HEATS,
  type HitKind as WyscigHitKind,
  type Move as WyscigMove,
  type Result as WyscigResult,
  type Run as WyscigRun,
  type View as WyscigView,
} from "./wyscig-kurczakow.ts";
export {
  courseOf as wyscigCourseOf,
  isClosed as isWyscigClosed,
  logAt as wyscigLogAt,
  type Course as WyscigCourse,
  type Hammer as WyscigHammer,
  type Track as WyscigTrack,
} from "./wyscigTrack.ts";
export {
  ANSWER_MAX as PM_ANSWER_MAX,
  CATEGORIES as PM_CATEGORIES,
  fits as pmFits,
  type Move as PanstwaMiastaMove,
  type View as PanstwaMiastaView,
} from "./panstwa-miasta.ts";
export {
  ANSWER_MAX as KALAMBURY_ANSWER_MAX,
  BATCH_POINTS as KALAMBURY_BATCH_POINTS,
  ERASER as KALAMBURY_ERASER,
  HALF_SECONDS as KALAMBURY_HALF_SECONDS,
  INKS as KALAMBURY_INKS,
  MAX_POINTS as KALAMBURY_MAX_POINTS,
  type Move as KalamburyMove,
  SIDE as KALAMBURY_SIDE,
  type Stroke as KalamburyStroke,
  type View as KalamburyView,
} from "./kalambury.ts";
export type { View as PiecWRzedzieView } from "./piec-w-rzedzie.ts";
export { edgeCount as kreskiEdgeCount, edgeEnds as kreskiEdgeEnds, boxEdges as kreskiBoxEdges, TURN_SECONDS as KRESKI_TURN_SECONDS, type Move as KropkiIKreskiMove, type View as KropkiIKreskiView } from "./kropki-i-kreski.ts";
export { atGoal as labiryntAtGoal, type Cell as LabiryntCell, pawnMoves as labiryntPawnMoves, stepsToGoal as labiryntSteps, type View as LabiryntView, type Wall as LabiryntWall, wallError as labiryntWallError } from "./labirynt.ts";
export { SYMBOLS as MEMORY_SYMBOLS, type View as MemoryView } from "./memory.ts";
export { COUNTED as REFLEKS_COUNTED, PENALTY_MS as REFLEKS_PENALTY_MS, ROUNDS as REFLEKS_ROUNDS, score as refleksScore, type View as RefleksView } from "./refleks.ts";
export { GAP_MS as SIMON_GAP_MS, litMs as simonLitMs, START as SIMON_START, type View as SimonView } from "./simon.ts";
export { PENALTY_MS as SCHULTE_PENALTY_MS, SIZE as SCHULTE_SIZE, total as schulteTotal, type View as SchulteView } from "./schulte.ts";
export { giveUp as stoperGiveUp, TARGETS_MS as STOPER_TARGETS_MS, VISIBLE_MS as STOPER_VISIBLE_MS, type View as StoperView } from "./stoper.ts";
export { answer as stroopAnswer, COLORS as STROOP_COLORS, TWIST_MS as STROOP_TWIST_MS, type View as StroopView } from "./stroop.ts";
export type { View as LiczenieView } from "./liczenie.ts";
export type { Symbol as InnySymbol, View as InnyView } from "./inny.ts";
export { SIDE as DZIESIATKI_SIDE, take as dziesiatkiTake, TARGET as DZIESIATKI_TARGET, type View as DziesiatkiView } from "./dziesiatki.ts";
export { type Cells as ObrotCells, fit as obrotFit, score as obrotScore, TILT as OBROT_TILT, TILT_MS as OBROT_TILT_MS, type Trial as ObrotTrial, type View as ObrotView } from "./obrot.ts";
export { board as literowkaBoard, fix as literowkaFix, FLIP_MS as LITEROWKA_FLIP_MS, score as literowkaScore, type View as LiterowkaView } from "./literowka.ts";
export { ATTEMPTS as KOLO_ATTEMPTS, COUNTED as KOLO_COUNTED, drawings as koloDrawings, judge as koloJudge, MAX_POINTS as KOLO_MAX_POINTS, type Point as KoloPoint, total as koloTotal, type View as KoloView } from "./kolo.ts";
export { COUNT as KOLOR_COUNT, distance as kolorDistance, type Hsb, hints as kolorHints, hsbToRgb as kolorHsbToRgb, SHOW_MS as KOLOR_SHOW_MS, type View as KolorView } from "./kolor.ts";
export { MAX_ANSWER as KAT_MAX_ANSWER, type Round as KatRound, SHOW_MS as KAT_SHOW_MS, type View as KatView } from "./kat.ts";
export { BALLOONS as BALON_BALLOONS, MAX_SAFE as BALON_MAX_SAFE, MIN_SAFE as BALON_MIN_SAFE, score as balonScore, spare as balonSpare, type View as BalonView } from "./balon.ts";
export { MAX_ANSWER as W_PAMIECI_MAX_ANSWER, ROUNDS as W_PAMIECI_ROUNDS, type Round as WPamieciRound, SHOW_MS as W_PAMIECI_SHOW_MS, showMs as wPamieciShowMs, value as wPamieciValue, type View as WPamieciView } from "./w-pamieci.ts";
export { ROUNDS as KROPKI_ROUNDS, SHOW_MS as KROPKI_SHOW_MS, type View as KropkiView } from "./kropki.ts";
export { MAX_YEAR as ROK_MAX_YEAR, MIN_YEAR as ROK_MIN_YEAR, REVEAL_MS as ROK_REVEAL_MS, ROUND_MS as ROK_ROUND_MS, ROUNDS as ROK_ROUNDS, type Event as RokEvent, type View as RokView, worst as rokWorst } from "./rok.ts";
export { BALLS as SLEDZENIE_BALLS, MOVE_MS as SLEDZENIE_MOVE_MS, moveMs as sledzenieMoveMs, RADIUS as SLEDZENIE_RADIUS, ROUNDS as SLEDZENIE_ROUNDS, SHOW_MS as SLEDZENIE_SHOW_MS, SPEED_START as SLEDZENIE_SPEED_START, SPEED_STEP as SLEDZENIE_SPEED_STEP, TARGETS as SLEDZENIE_TARGETS, position as sledzeniePosition, type Ball as SledzenieBall, type Move as SledzenieMove, type Result as SledzenieResult, type State as SledzenieState, type View as SledzenieView } from "./sledzenie.ts";
export {
  type Body as SloikBody,
  clearHeight as sloikClearHeight,
  createJar as createSloikJar,
  type Drop as SloikDrop,
  dropFruit as dropSloikFruit,
  DROP_Y as SLOIK_DROP_Y,
  isSettled as isSloikSettled,
  type Jar as SloikJar,
  JAR_HEIGHT as SLOIK_JAR_HEIGHT,
  JAR_WIDTH as SLOIK_JAR_WIDTH,
  MAX_TICKS as SLOIK_MAX_TICKS,
  MIN_GAP as SLOIK_MIN_GAP,
  OVERFLOW as SLOIK_OVERFLOW,
  QUEUE_LENGTH as SLOIK_QUEUE_LENGTH,
  RADII as SLOIK_RADII,
  step as stepSloik,
  TICKS_PER_SECOND as SLOIK_TICKS_PER_SECOND,
  type View as SloikView,
  WALL_MS as SLOIK_WALL_MS,
} from "./sloik.ts";
export {
  type Board as KlockiBoard,
  cellsLeft as klockiCellsLeft,
  closing as klockiClosing,
  COUNT as KLOCKI_COUNT,
  discard as klockiDiscard,
  fits as klockiFits,
  fitsAnywhere as klockiFitsAnywhere,
  isEnded as klockiIsEnded,
  place as klockiPlace,
  type ShapeId as KlockiShapeId,
  SHAPES as KLOCKI_SHAPES,
  SIZE as KLOCKI_SIZE,
  SLOTS as KLOCKI_SLOTS,
  STARS as KLOCKI_STARS,
  stars as klockiStars,
  start as klockiStart,
  type Step as KlockiStep,
  type Trial as KlockiTrial,
  TRIAL_MS as KLOCKI_TRIAL_MS,
  type View as KlockiView,
} from "./klocki.ts";
export {
  createHaul as createRybyHaul,
  type Haul as RybyHaul,
  type HaulFish as RybyHaulFish,
  haulPhase as rybyHaulPhase,
  isHaulInput as isRybyHaulInput,
  MAX_DISTANCE as RYBY_MAX_DISTANCE,
  replayHaul as replayRybyHaul,
  type Size as RybySize,
  stepHaul as stepRybyHaul,
  type Temperament as RybyTemperament,
  TICKS_PER_SECOND as RYBY_TICKS_PER_SECOND,
} from "./ryby.ts";
export { type Bonus as RybyBonus, GEAR as RYBY_GEAR, type Gear as RybyGear, type GearItem as RybyGearItem, isOpen as isRybyWaterOpen, medal as rybyMedal, ODDS as RYBY_ODDS, SPECIES as RYBY_SPECIES, type SpeciesId as RybySpeciesId, speciesOf as rybySpecies, type Water as RybyWater, WATERS as RYBY_WATERS } from "./rybyGatunki.ts";
export {
  act as rybyAct,
  type Action as RybyAction,
  actionSchema as rybyActionSchema,
  type AlbumEntry as RybyAlbumEntry,
  type BeatenRecord as RybyBeatenRecord,
  type Catch as RybyCatch,
  type Event as RybyEvent,
  newSave as newRybySave,
  type PlayerState as RybyPlayerState,
  type PublicSave as RybyPublicSave,
  publicSave as rybyPublicSave,
  readSave as readRybySave,
  type RecordNews as RybyRecordNews,
  type RecordsView as RybyRecordsView,
  type Refusal as RybyRefusal,
  type Run as RybyRun,
  type TileView as RybyTileView,
} from "./rybyWyprawa.ts";
export {
  actAttempt as actRybyAttempt,
  type Attempt as RybyAttempt,
  CONTEST as RYBY_CONTEST,
  type ContestAction as RybyContestAction,
  contestActionSchema as rybyContestActionSchema,
  contestPoints as rybyContestPoints,
  type ContestPlace as RybyContestPlace,
  type ContestRefusal as RybyContestRefusal,
  type ContestRow as RybyContestRow,
  contestTable as rybyContestTable,
  type ContestView as RybyContestView,
  contestWater as rybyContestWater,
  publicAttempt as publicRybyAttempt,
  type PublicAttempt as PublicRybyAttempt,
  startAttempt as startRybyAttempt,
} from "./rybyZawody.ts";
export { BASE as WIEZA_BASE, build as wiezaBuild, GROW_FROM as WIEZA_GROW_FROM, left as wiezaLeft, LEVELS as WIEZA_LEVELS, MAX_STOP_MS as WIEZA_MAX_STOP_MS, MIN_WIDTH as WIEZA_MIN_WIDTH, START_WIDTH as WIEZA_START_WIDTH, type View as WiezaView } from "./wieza.ts";
export { ACCEPT_PX as SRODEK_ACCEPT_PX, COUNTED as SRODEK_COUNTED, dropped as srodekDropped, error as srodekError, KINDS as SRODEK_KINDS, type Line as SrodekLine, lines as srodekLines, MAX_ERROR as SRODEK_MAX_ERROR, nearest as srodekNearest, pointAt as srodekPointAt, total as srodekTotal, offset as srodekOffset, type Point as SrodekPoint, project as srodekProject, ROUNDS as SRODEK_ROUNDS, type View as SrodekView } from "./srodek.ts";
export { ASPECT as MAPA_ASPECT, distance as mapaDistance, error as mapaError, locate as mapaLocate, MAX_ERROR as MAPA_MAX_ERROR, place as mapaPlace, type Point as MapaPoint, ROUNDS as MAPA_ROUNDS, type View as MapaView } from "./mapa.ts";
export { OUTLINE as MAPA_OUTLINE } from "./mapa-dane.ts";
export { DURATION_MS as STOJ_DURATION_MS, ERROR_COST as STOJ_ERROR_COST, FAST_MS as STOJ_FAST_MS, MIN_REACTION_MS as STOJ_MIN_REACTION_MS, oldScore as stojOldScore, points as stojPoints, SCHEDULE as STOJ_SCHEDULE, score as stojScore, VISIBLE as STOJ_VISIBLE, type View as StojView } from "./stoj.ts";
export { BEATS as RYTM_BEATS, deviation as rytmDeviation, GUARD_MS as RYTM_GUARD_MS, TAPS as RYTM_TAPS, type View as RytmView, windowOf as rytmWindow } from "./rytm.ts";
export { deviation as przytrzymajDeviation, ROUNDS as PRZYTRZYMAJ_ROUNDS, type View as PrzytrzymajView } from "./przytrzymaj.ts";
export { LIST as ZAKUPY_LIST, MAX_MS as ZAKUPY_MAX_MS, score as zakupyScore, SHELF as ZAKUPY_SHELF, SHOW_MS as ZAKUPY_SHOW_MS, type View as ZakupyView } from "./zakupy.ts";
export { deviation as zaslonaDeviation, ROUNDS as ZASLONA_ROUNDS, type View as ZaslonaView } from "./zaslona.ts";
export { type Cake as TortCake, CAKES as TORT_CAKES, error as tortError, MAX_ERROR as TORT_MAX_ERROR, type Slice as TortSlice, slices as tortSlices, type View as TortView } from "./tort.ts";
export { ballAt as kubkiBallAt, moveCup as kubkiMoveCup, ROUNDS as KUBKI_ROUNDS, showMs as kubkiShowMs, swapMs as kubkiSwapMs, type Round as KubkiRound, type View as KubkiView } from "./kubki.ts";
export { BLANKS as SUDOKU_BLANKS, PENALTY_MS as SUDOKU_PENALTY_MS, total as sudokuTotal, type View as SudokuView } from "./sudoku.ts";
export {
  CHOOSE_SECONDS as LICYTACJA_CHOOSE_SECONDS,
  HAND as LICYTACJA_HAND,
  PRIZES as LICYTACJA_PRIZES,
  REVEAL_SECONDS as LICYTACJA_REVEAL_SECONDS,
  ROUNDS as LICYTACJA_ROUNDS,
  type Move as LicytacjaMove,
  type RoundRecord as LicytacjaRound,
  type View as LicytacjaView,
} from "./licytacja.ts";
export {
  CHECK_SECONDS as CZOLKO_CHECK_SECONDS,
  COUNTDOWN_SECONDS as CZOLKO_COUNTDOWN_SECONDS,
  MAX_WORDS as CZOLKO_MAX_WORDS,
  PLAY_SECONDS as CZOLKO_PLAY_SECONDS,
  READY_SECONDS as CZOLKO_READY_SECONDS,
  LOCAL_MAX as CZOLKO_LOCAL_MAX,
  KIM as CZOLKO_KIM,
  KIM_SECONDS as CZOLKO_KIM_SECONDS,
  czolko,
  type State as CzolkoState,
  type Move as CzolkoMove,
  type TurnRecord as CzolkoTurn,
  type View as CzolkoView,
} from "./czolko.ts";
export {
  ANSWER_MAX as PODROBKA_ANSWER_MAX,
  ROUNDS as PODROBKA_ROUNDS,
  SUMMARY_SECONDS as PODROBKA_SUMMARY_SECONDS,
  VOTE_SECONDS as PODROBKA_VOTE_SECONDS,
  WRITE_SECONDS as PODROBKA_WRITE_SECONDS,
  type Move as PodrobkaMove,
  type View as PodrobkaView,
} from "./podrobka.ts";
export {
  after as poprawkaAfter,
  arrange as poprawkaArrange,
  CARDS as POPRAWKA_CARDS,
  fits as poprawkaFits,
  GRADES as POPRAWKA_GRADES,
  HAND_BIG as POPRAWKA_HAND_BIG,
  HAND_SMALL as POPRAWKA_HAND_SMALL,
  inGame as poprawkaInGame,
  KOLOKWIUM_DRAW as POPRAWKA_KOLOKWIUM_DRAW,
  MAX_HAND as POPRAWKA_MAX_HAND,
  MIN_TURNS as POPRAWKA_MIN_TURNS,
  SUBJECTS as POPRAWKA_SUBJECTS,
  swapTargets as poprawkaSwapTargets,
  TURN_SECONDS as POPRAWKA_TURN_SECONDS,
  turnLimit as poprawkaTurnLimit,
  type Card as PoprawkaCard,
  type Event as PoprawkaEvent,
  type Move as PoprawkaMove,
  type State as PoprawkaState,
  type Subject as PoprawkaSubject,
  type Symbol as PoprawkaSymbol,
  type View as PoprawkaView,
} from "./poprawka.ts";
export { accepts as nozyczkiAccepts, type Cut as NozyczkiCut, error as nozyczkiError, half as nozyczkiHalf, MAX_ERROR as NOZYCZKI_MAX_ERROR, MIN_CUT as NOZYCZKI_MIN_CUT, type Point as NozyczkiPoint, share as nozyczkiShare, SHAPES as NOZYCZKI_SHAPES, split as nozyczkiSplit, type View as NozyczkiView } from "./nozyczki.ts";
export { DURATION_MS as QUIZ_DURATION_MS, BLOCK_MS as QUIZ_BLOCK_MS, type QuizMove } from "./quiz.ts";
export { around as shipAround, isValidFleet, MODES as STATKI_MODES, randomFleet, type Rules as StatkiRules, type Ship, shipCells, type Shot, type View as StatkiView } from "./statki.ts";

// ponytail: `any`, bo każda gra ma inny stan i ruch; platforma rozmawia z nimi tylko przez GameDefinition
// Bez prototypu: gameId przychodzi z sieci, a GAMES["constructor"] na zwykłym obiekcie zwróciłoby funkcję zamiast gry.
export const GAMES: Record<string, GameDefinition<any, any>> = Object.assign(Object.create(null), {
  [piecWRzedzie.id]: piecWRzedzie,
  [labirynt.id]: labirynt,
  [kropkiIKreski.id]: kropkiIKreski,
  [statki.id]: statki,
  [chinczyk.id]: chinczyk,
  [kampusTour.id]: kampusTour,
  [memory.id]: memory,
  [poprawka.id]: poprawka,
  [refleks.id]: refleks,
  [simon.id]: simon,
  [stoper.id]: stoper,
  [schulte.id]: schulte,
  [stroop.id]: stroop,
  [liczenie.id]: liczenie,
  [kolo.id]: kolo,
  [kolor.id]: kolor,
  [kropki.id]: kropki,
  [rok.id]: rok,
  [srodek.id]: srodek,
  [stoj.id]: stoj,
  [sledzenie.id]: sledzenie,
  [kubki.id]: kubki,
  [wieza.id]: wieza,
  [sloik.id]: sloik,
  [klocki.id]: klocki,
  [rytm.id]: rytm,
  [inny.id]: inny,
  [obrot.id]: obrot,
  [literowka.id]: literowka,
  [mapa.id]: mapa,
  [kat.id]: kat,
  [przytrzymaj.id]: przytrzymaj,
  [balon.id]: balon,
  [wPamieci.id]: wPamieci,
  [dziesiatki.id]: dziesiatki,
  [tort.id]: tort,
  [zakupy.id]: zakupy,
  [zaslona.id]: zaslona,
  [nozyczki.id]: nozyczki,
  [sudoku.id]: sudoku,
  [panstwaMiasta.id]: panstwaMiasta,
  [kalambury.id]: kalambury,
  [podrobka.id]: podrobka,
  [czolko.id]: czolko,
  [tajniacy.id]: tajniacy,
  [mafia.id]: mafia,
  [podPrzykrywka.id]: podPrzykrywka,
  [wyznania.id]: wyznania,
  [rankingZnajomych.id]: rankingZnajomych,
  [piecSekund.id]: piecSekund,
  [bezFiltra.id]: bezFiltra,
  [licytacja.id]: licytacja,
  [kapsle.id]: kapsle,
  [minigolf.id]: minigolf,
  [wyscigKurczakow.id]: wyscigKurczakow,
});

/** Gry, w które można grać samemu: wszystkie z rekordami, także dłuższe (`long`). */
export const SOLO_GAME_IDS = Object.keys(GAMES).filter((id) => GAMES[id].minPlayers === 1);

/** Id mini-gier (gry solo bez dłuższych): pula turnieju, wyzwania dnia i losowania oraz lista na ekranie mini-gier. */
export const MINI_GAME_IDS = SOLO_GAME_IDS.filter((id) => !GAMES[id].long);

/** Zawody: wszyscy grają naraz i widzą się nawzajem, liczy się pokonanie innych, nie rekord. Grupa kafli w lobby i skład Igrzysk. */
export const ZAWODY_IDS: string[] = [kapsle.id, minigolf.id, wyscigKurczakow.id];

/** Gry przy stołach imprezy: krótkie i dla kilku osób naraz. Turniej, Szybka seria i Igrzyska działają obok tej listy. */
export const PARTY_GAME_IDS: string[] = [statki.id, kalambury.id, podrobka.id, czolko.id, tajniacy.id, wyznania.id, rankingZnajomych.id, piecSekund.id, bezFiltra.id, ...ZAWODY_IDS, panstwaMiasta.id, ...MINI_GAME_IDS];

/** Gry dużego stołu imprezy: ludzie siadają raz, a gospodarz wybiera i zmienia grę przy stole. */
export const LARGE_GAME_IDS: string[] = [tajniacy.id, mafia.id, podPrzykrywka.id, czolko.id];

/** Miejsca przy dużym stole. */
export const LARGE_SEATS = Math.max(...LARGE_GAME_IDS.map((id) => GAMES[id].maxPlayers));

/** Gry, w które gra się wyłącznie przy dużym stole; Tajniacy działają też w zwykłym pokoju. */
const LARGE_ONLY: string[] = [mafia.id, podPrzykrywka.id];

/** Czy grę można wybrać w tym pokoju. Sama liczba osób nie zatrzymałaby w lobby wyboru gry, która działa tylko przy dużym stole. */
export function canPick(gameId: string, party: { large?: true } | null): boolean {
  if (party?.large) return LARGE_GAME_IDS.includes(gameId);
  return Object.hasOwn(GAMES, gameId) && !LARGE_ONLY.includes(gameId) && (!party || PARTY_GAME_IDS.includes(gameId));
}

/** Tryby gry do wyboru w tym pokoju. Przy dużym stole Czółko ma tylko „Kim jestem?”: telefon krążący przy czole nie jest dla piętnastu osób. */
export function modesOf(gameId: string, party: { large?: true } | null) {
  const { modes } = GAMES[gameId];
  return party?.large && gameId === czolko.id ? modes?.filter((m) => m.id === KIM) : modes;
}

/** Nazwa gry przy dużym stole: z trybem, gdy jest tam tylko jeden. */
export function largeName(gameId: string): string {
  const modes = modesOf(gameId, { large: true });
  return modes?.length === 1 ? `${GAMES[gameId].name}: ${modes[0].name}` : GAMES[gameId].name;
}

/** Klucz licznika powtórek na imprezie: wszystkie mini-gry to jedna gra, reszta i serie mają własne id. */
export const partyGameKey = (id: string) => (MINI_GAME_IDS.includes(id) ? "mini" : id);

/** Gra główna: stoi w lobby jako osobny kafel i ma ekran przed partią. Dłuższa gra solo też nią jest. */
export const isMainGame = (id: string) => id in GAMES && !MINI_GAME_IDS.includes(id);

/** Strona gry w liczniku wejść: `gry` to lista, reszta to id gry. */
export const isEntryPage = (page: unknown): page is string => page === "gry" || (typeof page === "string" && Object.hasOwn(GAMES, page));
/** Strona gry spod adresu `/gry` albo `/gry/<id>`; null dla każdego innego. */
export function entryPage(path: string): string | null {
  const page = path === "/gry" ? "gry" : path.match(/^\/gry\/([\w-]+)$/)?.[1];
  return isEntryPage(page) ? page : null;
}
