# 45-wlasna-postac

## Goal
Every player builds their own character from parts, and it stands for them in every party game with figures, the lobby,
the party hall and the TV.

## Done when
A player picks hair, face, facial hair, headwear, glasses and clothes once and sees the same character after a refresh:
in the lobby, the hall, every party game with figures and on the TV podium. Everyone else sees it too. It never reveals
a role or an anonymous answer. `pnpm typecheck && pnpm test` pass.

## Decisions
- Owner's choice (2026-12-31): the character has shapes only, the colour still comes from the room (shades of the player colour).
  Editable: hair, face (eyes, brows, mouth), facial hair and marks, headwear and glasses, clothes. Shown also in the lobby and on TV.
- **Look = a 9-character string**, one base-36 index per part, fixed order: hair, eyes, brows, mouth, beard, marks, hat,
  glasses, outfit. It is small enough for the hall poll (30 people every 3 s). Part lists are append-only: never reorder or remove.
- An unknown or missing character falls back to 0 for that part; a bad look never blocks joining. Index 0 of beard, marks,
  hat and glasses means "none".
- **No choice yet**: `defaultLook(nickKey)`, a plain deterministic hash (not `rng`, it is not a game rule), varies hair, eyes and
  outfit only. The server fills it, so the client always gets a complete look.
- **Storage like the nick**: `localStorage` on the device, sent when joining. No accounts, no lookup by nick, because anyone could
  then change someone else's character. The party keeps a copy in `party_members`, since the hall and TV need it without a room.
- The look lives in `LobbyPlayer`, never in a game state, so no `stateVersion` changes and no rules change.
- **Two components**: `Bust` (a person with their own look) and `Spy` (`Bust` plus the disguise of Pod przykrywką and Tajna misja).
  In `Spy` the player's own hat and glasses are always hidden: the agent is recognised by a hat and dark glasses.
- **Anonymous figures stay anonymous**: `Person`/`Crowd` in `Glosowanie.tsx` (Anonimowe wyznania reveal) and Bez filtra answers
  never get a look, `Tajniacy` figures mean a team, not a person. Small dots in the game header keep initials.

## Tasks
- [x] **45-01 Look format: failing tests, then rules**
  New `packages/games/src/look.test.ts` in its own commit first, then `look.ts`, exported from `packages/games/src/index.ts`.
  `LOOK_PARTS` (part id, Polish name, list of variant names used as aria-labels), `cleanLook(unknown): string | null`,
  `lookOr(look, nick): string`, `defaultLook(nickKey)`, `readLook(look): Record<Part, number>`, `withPart(look, part, index)`.
  Sizes: hair 10, eyes 5, brows 4, mouth 5, beard 5, marks 4, hat 7, glasses 5, outfit 5.
  Tests: round trip, wrong length and type, index out of range → 0 for that part only, the same default for „Ala” and „ala”,
  a default without hat, glasses, beard or marks, exact variant counts (guards append-only).
  Accept: `pnpm --filter @kwadrans/games exec vitest run src/look.test.ts` fails before `look.ts`, passes after.
- [x] **45-02 Room carries the look**
  `packages/games/src/lobby.ts`: `look: string` in `LobbyPlayer`, message `pickLook: { look }` in `ROOM_MESSAGES`.
  `apps/server/src/LobbyRoom.ts`: `onAuth` returns the look from the join options, `onJoin` stores `lookOr(...)`, `takeOver` takes the
  look of the new session, `pickLook` works like `pickColor` (outside a running match, own player only). Restore from a snapshot
  without `look` uses the default. Extend `LobbyRoom.test.ts` and `LobbyRoom.restore.test.ts`; fix test fixtures that build players.
  Leave alone: `match.left`, seats, scores.
  Accept: tests cover join, garbage look, change in the lobby, refusal during a match, return by code, old snapshot; `pnpm typecheck && pnpm test` pass.
- [x] **45-03 Party carries the look**
  `apps/server/src/impreza.ts`: column `look TEXT` in `party_members` (`ALTER TABLE` guarded by `PRAGMA table_info`, like `local_id`),
  saved in `create` and `join`, new `setLook(party, member, look)` through `write`, so the cache is dropped.
  `packages/games/src/impreza.ts`: optional `look` in `PARTY_ACTIONS.create` and `join`, new `look` action; `look` in `PartyPerson`,
  `PartyTvRow` and the summary standings, not in the hall `standings` or `tables` (they repeat the same people).
  `apps/server/src/imprezaApi.ts`: `POST /:code/look` (member key required); the Tajna misja answer gets `looks: Record<MemberId, string>`
  next to `game`, for people in that game only; the mission state stays unchanged.
  `partyAuth` in `LobbyRoom.ts` takes the look from the member row, and `pickLook` at a party table also calls `setLook`.
  Accept: `impreza.test.ts`, `imprezaApi.test.ts` and `LobbyRoom.impreza.test.ts` cover an old database without the column, a change in the
  hall visible on the TV view, a change at the table visible in the hall, and a request without a key refused.
- [x] **45-04 Drawing: `Bust`**
  New `apps/web/src/screens/Bust.tsx`, viewBox 120×120 and head geometry from `Spy` (`apps/web/src/games/PodPrzykrywkaPostac.tsx`), all
  shades by `color-mix` with `--color-bg`. The first four hairstyles are today's `HAIR`, outfit 0 is today's collar.
  Props: `look`, `color`, `talk`, `panic`, `bare` (no own hat and glasses), `gaze="up"`, `className`. `talk` and `panic` replace the mouth, `panic` also the eyes.
  Each hat has a cut line that clips the hair below it, so every hair fits every hat. Shapes must read at 36 px: no detail thinner than 3 units.
  Look at a contact sheet of all variants (temporary route or scratchpad page, not committed) at 36, 56 and 160 px on `bg`, in a light and a dark player colour.
  Accept: a render test draws every variant of every part; `style-guard.test.ts` and `tokens.test.ts` pass; no hat and hair pair overlaps badly on the sheet.
- [x] **45-05 Editor „Twoja postać”**
  New `apps/web/src/screens/LookSheet.tsx`, a `Sheet` from `ui.tsx`, so opening it in a room keeps the connection.
  Large `Bust` on top, a row of part tabs (Włosy, Twarz, Zarost, Nakrycia, Okulary, Ubranie; Twarz holds eyes, brows and mouth, Zarost holds marks),
  a grid of variants, each drawn as the player's own bust with that one part changed, „Losuj” and „Gotowe”.
  Radio groups with `onRadioKeys`, names from `LOOK_PARTS`, targets ≥ 48 px, no scrolling of the preview at 360×640.
  `apps/web/src/net.ts`: `LOOK_KEY` with the dev slot, `savedLook`, `saveLook`, the look sent in `createRoom`, `joinRoom`, `createParty`, `joinParty` and `sitAtTable`.
  Entry in the own profile: `Profile.tsx` shows `Bust` instead of the initial with „Zmień postać”; other people's profiles keep initials.
  Colour there: `--color-fg-muted`, because a player colour belongs to a room.
  Accept: a chosen look survives a refresh and reaches the next room; keyboard and `a11y.test.ts` pass; works at 360×640.
- [x] **45-06 Lobby**
  `apps/web/src/screens/Lobby.tsx`: `PlayerRow` and the row on the game setup screen draw `Bust` on a tile of the player colour mixed with `bg`
  (about 30%), the nick stays below. Keep the ring of the own avatar, crown, disconnected state, duel score and `stone-pop`.
  Under the own avatar, next to `ColorPicker`, a „Zmień postać” button opens the editor in the room colour and sends `pickLook`.
  Update the aria-label („zmień kolor i postać”).
  Accept: two frames in `/dev?n=2` see each other's change at once; six players and a long nick fit at 360×640; 15 people fit at a Mafia table.
- [x] **45-07 Games with figures**
  Replace `shape` with `look` from `players` and `side="majority"` used only for a plain face with `Bust`: `PiecSekund.tsx`, `Holder` in
  `PiecSekundWiezyczka.tsx`, `RankingZnajomych.tsx`, `Sealed` in `Glosowanie.tsx`. A person who left and is missing from `players` gets the default from the nick.
  Keep the colour rules (on a glowing phone all figures are a darker shade of it) and every existing animation.
  Leave alone: `Person` and `Crowd` in `Glosowanie.tsx`.
  Accept: tests of these games pass with a chosen look; a test proves the Anonimowe wyznania reveal has the same markup for different looks.
- [x] **45-08 Pod przykrywką and Tajna misja**
  `Spy` composes `Bust` with `bare` and keeps dark glasses, the agent hat, the Pusty „?” face and `pp-unmask` as they are. Hair hides under the agent hat.
  Props `look` instead of `shape` in `PodPrzykrywka.tsx`, `TajnaMisja.tsx` (from `looks`) and the mission tile in `Hall.tsx` (fixed look, it is an emblem).
  Accept: a test renders the same person as majority, agent and Pusty during a match and gets identical markup; the reveal looks right at 360×640 for a person with a hat, glasses and a beard.
- [x] **45-09 Czółko**
  `Person` in `apps/web/src/games/CzolkoPostac.tsx` becomes a scene around `Bust` (`bare`, `gaze="up"`, the headband on top), scaled to its 240×200 viewBox,
  so the card still ends on the headband. Moods stay: think, talk, happy. Feed the look in `Czolko.tsx`; in `CzolkoLocal.tsx` the winner's look comes from the hall `people`,
  saved with the match so it works offline.
  Accept: Czółko tests pass; the word stays readable and above the eyes at 360×640 for every hairstyle.
- [x] **45-10 Hall, summary and TV**
  `Hall.tsx`: `Avatar` draws `Bust`, in the table colour when the person sits at one, otherwise in `--color-fg-muted`; the own `PersonCard` gets „Zmień postać” (`POST look`).
  `Podium.tsx` (shared by the summary and TV): the three people stand on the bars. `ImprezaTv.tsx`: busts in the standings where a row is tall enough, `rem` sizes.
  Chairs keep nicks, a bust would not fit in 28 px. Load the look optionally, so an older cached answer does not break the screen.
  Accept: 30 people and 12 tables fit on the TV at 1280×720 and 1920×1080 with nicks not shortened more than today; the hall at 360×640 keeps two columns.
- [x] **45-11 Docs and final check**
  `KONCEPT.md` §1 (character on the device), §2.7, `RoomView`/messages and §4 (`/api/impreza/:code/look`); `DESIGN.md` §2 avatars, lobby, Czółko, Pod przykrywką, profile;
  `ZASADY.md` §6: a new party game draws people with `Bust`, secrets with anonymous figures. `PREFERENCJE.md`: move the wish „Wybór własnej postaci” to the entries.
  `CHANGELOG` in `Changelog.tsx`: add to the entry prepared for the next publication, or a new minor version.
  Run a full party in `/dev`: hall, lobby, every game with figures, refresh, return by code, server restart, TV. Then ask the owner 2-4 short questions about the look.
  Accept: `pnpm typecheck && pnpm test` and `pnpm --filter web build` pass.

## Notes
- Assumed: a duplicate character in one room is allowed, colour and nick tell people apart.
- Assumed: Mafia (houses), Bez filtra, Kalambury and other games without figures do not change; a figure there is a separate idea.
- Assumed: characters are free from the start, nothing to unlock or buy.
- When this was planned, the working tree held uncommitted work of other phases in the same files (`LobbyRoom.ts`, `impreza.ts`, `Hall.tsx`, games). Check `git status` and commit it before 45-01.
  `PodPrzykrywkaPostac.tsx` was being edited while this plan was written, so read it again before 45-04.
- Phase 40 is still open (next there: 40-11 Chińczyk); 44-05 waits for the owner. Status pointed at 40 before this plan.
- Risk: today the figures of Pod przykrywką differ only by hair. Beards, marks and clothes add variety but say nothing about the side, because the server deals sides later.
- Risk: 9 parts × small sizes. If a part does not read at 36 px, draw it only from 56 px up instead of making it louder.
- Done 2026-12-31. Changed against the plan: `look` is optional in `LobbyPlayer`, so old fixtures stay valid; someone who left keeps their figure only on phones that saw it
  (`left.ts`), because tests guard that the server gives the others just the nick and colour; the hall list draws everyone in grey.
- Not in git yet, because the lines sit in uncommitted work of other phases: `Hall.tsx`, `App.tsx`, `PodPrzykrywka.tsx`, `TajnaMisja.tsx` with their tests, `left.ts`,
  the `looks` line in `imprezaApi.ts` and `imprezaApi.look.test.ts`. They must land with that work.
- Open: the owner's opinion on the look; put the answers into `PREFERENCJE.md`.
