# Match the Word: architecture and module contracts

Stack:
- **Browser:** Vite + React 19, React Router 8 (data mode), Howler.js for audio, plain CSS.
- **API:** Node.js + Express 5 with CORS; MongoDB through Mongoose.
- **Everywhere:** plain JavaScript (ES modules, `.js` / `.jsx`), Vitest, oxlint. No TypeScript, no state library.

Flow: React route loaders and event handlers call `src/api/*` → `fetch` with the session cookie (CORS with credentials) → Express routes → auth middleware → `server/repository.js` → Mongoose models → MongoDB. The server owns rounds: it creates them from the `words` collection and applies each game action with the shared reducer. Pictures come from the `images` collection. Speech clips are static `.wav` files served by Express and played by Howler.

```
src/                         React app
  main.jsx                   <RouterProvider router={router} />
  router.js                  route table (createBrowserRouter)
  routes/loaders.js          route loaders: fetch through api/ before a screen shows
  routes/routeComponents.jsx one component per route: loader data + navigation → a screen
  api/                       the ONLY browser code that calls the API
    config.js                API_BASE (VITE_API_URL), AUDIO_BASE, imageUrl(pictureId)
    http.js                  request() (sends the cookie), ApiError, createQueue()
    auth.js                  loadSession, signIn, signOut, unlock, lock
    auth.js                  (also) selectChild
    progress.js              listChildren, createChild, getChild, saveSettings, getGames,
                             startRound, getRound, sendRoundAction, whenSaved,
                             getCompletedRounds, getRounds, resetDemoData
    testing.js               usability test sessions: listTestSessions, startTestSession,
                             getActiveTestSession, getTestSession, sendTestSessionAction,
                             endTestSession, newTesterReset, logTestEvent
  audio/
    clips.js                 clipName, describeActivity, spokenPhrases (pure; shared with the server)
    player.js                getAudioSupport, createClipPlayer, playClip (Howler.js)
  content/                   pure data, shared with the server
    activities.js            MATCH_THE_WORD, PRACTICE_TRICKY_WORDS, ACTIVITIES, FEEDBACK
    settings.js              SETTING_VALUES, DEFAULT_SETTINGS
    testTasks.js             TEST_TASKS, OUTCOMES, SEVERITIES, nextTesterLabel (usability test mode)
  game/                      pure functions + reducer; no React, DOM, or network.
                             The server uses them to create rounds and apply actions.
    random.js                createRng(seed)
    questions.js             generateQuestions(items, { rng, count, targets })
    round.js                 createRound, startRound, roundReducer, selectors
    summary.js               summarizeRound, needsPractice, recentPracticeWords, wordHistory
    testSession.js           createTestSession, testSessionReducer, selectors, deriveSignals
  components/                presentational React pieces
  screens/                   one file per screen
server/                      Express API
  index.js                   connect DB → seed if empty → listen (PORT, default 3001)
  app.js                     createApp({ clientOrigins }): CORS, cookies, JSON, /audio, /api routes, errors
  db.js                      connectDatabase / disconnectDatabase (MONGODB_URI or embedded)
  models/                    Mongoose schemas: ChildProfile, Adult, Session, Word, Image, Round,
                             TestSession
  repository.js              the ONLY server code that reads/writes children, words, images,
                             rounds, test sessions
  locks.js                   withLock(key, task): one-at-a-time work per round / child
  auth/
    passwords.js             scrypt hashPassword / verifyPassword
    sessions.js              signIn, findSession, unlock, lock, signOut, sign-in lockout
    middleware.js            requireSession, requireElevated, requireChildAccess, requireJsonWrites
  routes/                    auth, children, rounds, words + images, demo, testSessions routers;
                             HttpError
  seed/
    seedData.js              SEED_CHILD, SEED_ADULTS, SEED_ROUNDS
    words.js                 SEED_WORDS, SEED_IMAGES
    images/*.svg             seed pictures
    seed.js                  seedIfEmpty, reseed
  scripts/                   seed.js (npm run db:seed), generateAudio.js (npm run audio:generate)
  audio/                     <clip name>.wav
```

Tests live beside the code as `*.test.js` (`*.test.jsx` when they contain JSX). They use no mocks, spies, stubbed modules, or fake timers. Hand-written stand-ins are passed in through parameters or props where needed (e.g. a fake `Howl` class, or ActivityScreen's `sendAction` / `playAudio` / `audioSupport` props).
- **Server tests** (`// @vitest-environment node`) start a real throwaway embedded MongoDB and, for routes, a real HTTP server on a random port. `server/testClient.js` is a browser-like client that keeps the session cookie.
- **Component and accessibility tests** render real screens in jsdom inside a real memory router (`src/test/renderWithRouter.jsx`) with React Testing Library and user-event. `vitest-axe` checks them, with color contrast left to the manual checklist (`docs/ACCESSIBILITY_CHECKLIST.md`). `src/test/setup.js` registers the matcher and Testing Library cleanup.
- **End-to-end tests** (`e2e/`, Playwright, `npm run test:e2e`) run in Chromium against the running app (API on `.data/e2e`), resetting demo data before each test. They cover the demo scenarios, the layout rules jsdom can't check (text and button sizes, visible focus, the task card never covering controls), and a full usability session. They are not part of `npm test`.

## Data model

### Round (this is both the game state and the stored record)

```js
{
  id: 'round-…',                 // string
  childId: 'child-alex',
  activityId: 'match-the-word',  // or 'practice-tricky-words'
  startedAt: '2026-10-22T…Z',     // ISO string (a Date in MongoDB; JSON turns it back into the string)
  completedAt: null | ISO string,
  status: 'in_progress' | 'completed',
  isSample: false,                // true only for seeded records
  currentIndex: 0,                // 0..4, index of the question on screen
  paused: false,                  // UI-only flag, does not affect results
  questions: [Question × 5],
}
```

### Question

```js
{
  target: 'cat',                  // correct word
  pictureId: 'cat',               // id in the images collection
  hint: 'Look at the first letter. …',
  options: ['hat', 'cat', 'bus'], // 3 unique words, includes target
  selections: ['hat', 'cat'],     // every selected answer, in order
  attempts: 2,                    // === selections.length
  correct: false | true,          // true once target was selected (locks the question)
  hintUsed: false,
  audioUsed: false,               // any audio requested while on this question
  explanation: null | string,     // trimmed, non-empty note, or null
  explanationDone: false,         // true after Save or Skip (hides the prompt)
}
```

## game/ API (pure: state in, state out)

All time values are passed in (`now` = ISO string). Nothing reads `Date.now()` or `Math.random()` except as default arguments.

- `createRng(seed: number) => () => number`: deterministic PRNG (mulberry32) returning values in [0, 1).
- `generateQuestions(items, { rng = Math.random, count = items.length, targets } = {}) => Array<{ target, pictureId, hint, options }>`
  - Each item is the target exactly once (order shuffled), up to `count`.
  - `targets` (optional array of words) limits which items can be the target. Distractors still come from all items, so even one target word gives a full 3-option question.
  - Options are the target plus 2 distinct distractors from the other items, with no duplicates.
  - The correct answer's position varies. Across a round of ≥3 questions, every one of the three positions is used at least once.
- `createRound({ id, childId, activityId, questions, now }) => Round`: builds a fresh round from generated questions, with all tracking fields zeroed.
- `startRound({ id, childId, activity, items, now, rng, targets }) => Round`: convenience wrapper combining generateQuestions(items, { rng, count: activity.questionCount, targets }) and createRound. `items` is the word list: `[{ word, pictureId, hint }]`.
- `roundReducer(round, action) => Round`. If an action is a no-op, it **returns the same object reference**:
  - `{ type: 'SELECT', word }`: ignored if the round is paused or completed, the current question is already correct, or the word is not in options. Otherwise it appends to selections and does attempts += 1. If word === target, it sets correct = true.
  - `{ type: 'USE_HINT' }`: current question hintUsed = true (ignored when paused/completed).
  - `{ type: 'USE_AUDIO' }`: current question audioUsed = true (ignored when paused/completed).
  - `{ type: 'SAVE_EXPLANATION', text }`: only if the current question is correct and not explanationDone. Trimmed text, if non-empty, goes into explanation. Always sets explanationDone = true. Empty text behaves like Skip.
  - `{ type: 'SKIP_EXPLANATION' }`: only if correct and not explanationDone. Sets explanationDone = true and leaves explanation null.
  - `{ type: 'PAUSE' }` / `{ type: 'CONTINUE' }`: toggles `paused`. PAUSE then CONTINUE yields a round deep-equal to the original.
  - `{ type: 'NEXT', now }`: only if the current question is correct and the round is not paused or completed. If not on the last question, currentIndex += 1. On the last question it sets status = 'completed' and completedAt = now (currentIndex stays at the last index). Already completed rounds are returned unchanged.
- Selectors:
  - `getCurrentQuestion(round)`
  - `getCompletedCount(round)`: number of questions with correct === true
  - `isRoundComplete(round)`: status === 'completed'
  - `getFeedback(question)`: `'correct'` if correct, `'incorrect'` if attempts > 0 and not correct, else `null`

### testSession.js (usability test mode)

A session is the facilitator's record of one tester working through the task set in `src/content/testTasks.js` (six tasks, 1–4 required; scenarios state a goal and never name a button).

```js
{
  id: 'test-…', testerLabel: 'Tester 1', adultId, childId,
  status: 'active' | 'ended', startedAt, endedAt: null | ISO,
  currentTaskIndex: 0,
  tasks: [{ taskId, startedAt: null | ISO, endedAt: null | ISO,
            outcome: null | 'completed_unaided' | 'completed_with_hesitation' | 'failed' }],
  events: [{ at, taskId, type: 'route' | 'signal', path?, screen?, signal?, roundId? }],
  notes: [{ at, taskId, screen, text, severity: 1 | 2 | 3 }],
}
```

- `createTestSession({ id, testerLabel, adultId, childId, taskIds, now })`: the tasks are every required task plus the chosen ones, in task order.
- `testSessionReducer(session, action)` returns the same reference for a no-op, and an ended session never changes:
  - `START_TASK { now }` starts the current task's timer once. `SET_OUTCOME { outcome, now }` needs a started task and stops the timer (the first `endedAt` stays if the outcome is changed). `NEXT_TASK` moves to the next included task.
  - `LOG_EVENT { event }` keeps only `type`, `path`, `screen`, `signal`, `roundId` and `at`, tagged with the current task, so typed text (a child's explanation) can never reach the log. `ADD_NOTE { text, severity, screen, now }` needs non-empty text (≤ 500) and severity 1–3. `END { now }` closes the session.
- Selectors: `getCurrentTask`, `isLastTask`, `taskPosition` (`{ number, total }`), `getElapsedMs(task, now)`, `getCurrentScreen`, `screenName(pathname)`, `describeRoute(pathname)`, `formatDuration`, `summarizeSession`, `sessionAsText`.
- `deriveSignals(session, { rounds, settings })` → `{ [taskId]: { seen, at } }`: each task's "signal the app can log" (a round created, the summary reached, wrong answer + hint + audio on a round, a round detail opened, a Tricky Words round, large text), from the events logged during that task plus the child's rounds and settings. It is only a timing aid: the facilitator's outcome decides whether a task counts as completed. Pause is not stored, so the facilitator confirms it.

### summary.js

- `needsPractice(question) => boolean`: attempts > 1
- `summarizeRound(round) => { roundId, isSample, startedAt, completedAt, totalWords, words: [{ word, attempts, selections, hintUsed, audioUsed, explanation, needsPractice }], practiceWords: string[], hintCount, audioCount }`
- `recentPracticeWords(rounds, { limit = 5 } = {}) => Array<{ word, roundsNeedingPractice }>`: across the given completed rounds (newest first, up to `limit` rounds), the words flagged for practice, sorted by count descending, then alphabetically.
- `wordHistory(rounds, { limit = 4 } = {}) => { rounds: [{ id, date }], words: [{ word, results, trickyCount }] }`: a word-by-round grid for grown-ups. `rounds` come in newest first; in-progress ones are skipped, the `limit` newest completed ones are kept, and they are returned oldest to newest with `date` = completedAt ?? startedAt. Each word in any of those rounds gets `results[i]` for `rounds[i]`: `'first'` (one try), `'more'` (`needsPractice`; a word asked twice in a round is `'more'` if either took more than one try), or `null` (not in that round). `trickyCount` is how many rounds it was `'more'` in. Words are sorted by `trickyCount` descending, then alphabetically. Empty input gives `{ rounds: [], words: [] }`.

## MongoDB schemas (server/models/)

Every model's JSON output drops `__v` and uses a string `id` instead of `_id` (Word uses `word`), so API responses match the shapes above.

- **ChildProfile** (`childProfiles`): `_id: String` ('child-alex' for the seed, 'child-<uuid>' when made in the app), `name` (required, 1–60 after trimming), `settings: { textSize, font, wordAudio, explanations }`, `createdAt`. Each setting is an enum from `SETTING_VALUES`, defaulting to `DEFAULT_SETTINGS`. Who can see a child is stored on each Adult (`childIds`), not on the child, so several grown-ups can share one child (many-to-many).
- **Adult** (`adults`): `username` (unique), `role` ('parent' | 'teacher'), `childIds: [String]` (the children this grown-up may see), `passwordHash`, `passwordSalt` (scrypt). The hash and salt are never included in JSON.
- **Session** (`sessions`): `_id` = SHA-256 of the cookie token (the token itself is never stored), `adultId`, `createdAt`, `expiresAt` (TTL index: MongoDB deletes expired sessions), `elevatedUntil: Date | null`, `activeChildId: String | null` (the child playing on this device).
- **LoginFailure** (`loginFailures`): `_id` = `user:<username>` (sign-in) or `session:<id>` (unlock), `first` (start of the 15-minute window), `count`, `expiresAt` (end of the window; TTL index: MongoDB deletes the record then). Five wrong passwords in the window lock that key out. Updated with one atomic upsert per failure and deleted on success; stored in MongoDB so lockouts survive restarts and are shared by every API process.
- **Word** (`words`): `_id` = the word itself (lowercase letters, spaces, `'` or `-`), `hint` (≤ 200), `pictureId` (refs Image). JSON: `{ word, hint, pictureId }`.
- **Image** (`images`): `_id` (lowercase letters, digits, `-`), `contentType` ('image/svg+xml' | 'image/png' | 'image/jpeg' | 'image/webp'), `data: Buffer` (1 byte–1 MB), `description` (for grown-ups only). JSON leaves out `data`.
- **Round** (`rounds`): `_id: String` ('round-<uuid>', made by the server), `childId` (indexed, refs ChildProfile), `activityId` (enum of `ACTIVITIES` ids), `startedAt: Date`, `completedAt: Date | null`, `status` ('in_progress' | 'completed'), `isSample`, `currentIndex` (≥ 0), `paused`, `questions: [Question]` (at least one). A partial unique index (`one_in_progress_per_game`) allows at most one `in_progress` round per child per game, so simultaneous starts, even from different API processes, can't create two.
- **TestSession** (`testSessions`): the session shape above. `_id: 'test-<uuid>'`, `testerLabel` (1–60), `adultId` (the grown-up's id as a string, indexed), `childId`, dates as `Date`. Task ids, outcomes, event types and signals, and severities are enums from `testTasks.js` / `testSession.js`; notes ≤ 500 chars; at most 2,000 events. A partial unique index on `adultId` where `status: 'active'` allows one active session per grown-up.
- **Question** (embedded in Round, no `_id`): the Question fields above. `options` must have exactly 3 entries, `attempts` ≥ 0, `explanation` ≤ 200 chars. A question copies its word's hint and pictureId when the round starts, so later word-list edits don't change old rounds.

Seed data is written on first start, when there are no child profiles:
- `SEED_IMAGES` / `SEED_WORDS` (`server/seed/words.js`, pictures in `server/seed/images/`): cat, sun, dog, hat, bus.
- `SEED_CHILD`: Alex, with default settings.
- `SEED_ADULTS`: `admin` / `admin`, a parent of Alex. The password is hashed on insert.
- `SEED_ROUNDS`: 2–3 completed rounds for Alex with `isSample: true`, ids prefixed `sample-`, and past dates. They have a mix of 1-attempt and multi-attempt words, at least one explanation note, and some hint/audio use.

## Server repository (server/repository.js)

All functions are async and return plain JSON-safe objects. They throw `HttpError` (400/409) for bad input, and Mongoose ValidationError when a result would break a schema.

- `getChild(childId) => { id, name, settings } | null`. Missing settings keys get defaults.
- `listChildren(childIds) => [{ id, name, completedRounds, lastPlayedAt, practiceWords }]`, sorted by name (case-insensitive). `practiceWords: string[]` is the top 3 of `recentPracticeWords` over the child's 5 newest completed rounds (newest by completedAt), in its order (count descending, then alphabetically); `[]` with no completed rounds. Unlike `getTrickyWords` it is not filtered by the word list, since it is history for grown-ups. Everything comes from one aggregation over completed rounds (`$group` with `$topN` for the 5 newest, so MongoDB 5.2+).
- `createChild(adultId, name) => { id, name, settings }`: trims the name and links the new child to that grown-up (`$addToSet` on `childIds`). It throws 400 when the name is blank and 409 when the grown-up already has a child with that name (ignoring case).
- `saveSettings(childId, partial) => settings | null`. Only known keys with allowed values are saved; anything else is ignored.
- `listWords() => [{ word, hint, pictureId }]`, alphabetical. `getImage(id) => { contentType, data } | null`.
- `getRound(id)`, `getRounds({ childId, status, activityId })`: the latter is newest first (by completedAt ?? startedAt).
- `getTrickyWords(childId) => string[]`: `recentPracticeWords` over the child's completed rounds, keeping only words still in the word list.
- `getGames(childId) => { trickyWords, inProgress: { [activityId]: roundId | null }, progress: { [activityId]: { current, total } | null } }`: `progress` is the word the child is on (`currentIndex + 1`) in each in-progress round, for the home's "Word N of 5".
- `createRound(childId, activityId, { rng, now }) => { round, created }`:
  - If the game already has an in-progress round, it returns that one (`created: false`), so a double tap can't start two.
  - Otherwise it builds the round from the `words` collection with `startRound`. Tricky Words uses `getTrickyWords` as targets. With none, it falls back to Match the Word (and returns its in-progress round if there is one).
  - Errors: 400 for an unknown activity, 409 if the word list has fewer than 3 words.
  - Runs under `withLock('start:<childId>')`.
- `applyRoundAction(roundId, action, { now }) => Round | null`:
  - Accepts only `SELECT { word }`, `USE_HINT`, `USE_AUDIO`, `SAVE_EXPLANATION { text }`, `SKIP_EXPLANATION`, `PAUSE`, `CONTINUE`, `NEXT`. Anything else, and any extra fields, are rejected or dropped. The server sets `NEXT`'s time itself.
  - Runs `roundReducer`, validates the result, and saves it, under `withLock('round:<id>')`.
  - A completed round never changes: the reducer ignores actions on it, and the save filters on `status != completed`.
- `resetDemoData(childIds?)`: removes the rounds of those children (all children when omitted) and restores their `SEED_ROUNDS`. Children, accounts, words, images, and settings are kept.
- Test sessions (each takes the signed-in grown-up's id and only reaches their sessions):
  - `startTestSession(adultId, { testerLabel, childId, taskIds }, { childIds, now })`: 400 for a blank label or unknown task, 409 when one is already active. Resets demo data for `childIds` and the child's settings to `DEFAULT_SETTINGS` (so one tester's large text doesn't carry over), then creates the session. Runs under `withLock('test-start:<adultId>')`.
  - `getActiveTestSession(adultId)`, `getTestSession(adultId, id)` (null when it's another grown-up's), `listTestSessions(adultId)` (newest first: `{ id, testerLabel, childId, status, startedAt, endedAt }`).
  - `applyTestSessionAction(adultId, id, action, { now })`: accepts only `START_TASK`, `SET_OUTCOME { outcome }`, `NEXT_TASK`, `ADD_NOTE { text, severity }` (400 otherwise). The server sets the time, and a note's task and screen come from the session. Runs the reducer and saves under `withLock('test:<id>')`; an ended session never changes.
  - `logTestSessionEvent(adultId, { type: 'route', path } | { type: 'signal', signal, roundId? }, { now })` → `{ logged }`: appends to the active session (no-op without one). Route events get their screen name and round id from the path.
  - `endTestSession(adultId, id, { now })`; `newTesterReset(adultId, id, { childIds, now })` → `{ session, nextLabel }`: ends the session, resets demo data and the child's settings, and suggests the next label (`Tester 1` → `Tester 2`).

## Sign-in (server/auth/)

- **Device sign-in.** A grown-up signs in once on a device (`POST /api/auth/sign-in`):
  - The server creates a Session and sets cookie `rg_session`: a 32-byte random token, `HttpOnly`, `SameSite=Lax`, `Path=/api`, `Secure` in production, lasting 30 days.
  - Signing in again on the same device replaces the old session.
  - The new session starts **unlocked**, because the password was just entered.
- **Who's playing.** The grown-up picks one of their children (`POST /api/auth/active-child`, unlocked only). This sets `activeChildId` and **locks** the session, since the device is being handed over. The child then plays under that session.
- **Unlocking (elevated).** Grown-up-only endpoints also need the session unlocked: listing or adding children, picking the player, round history, settings changes, and demo reset. The signed-in grown-up re-enters their password (`POST /api/auth/unlock`). It lasts 10 minutes, or until `POST /api/auth/lock`. The app locks when you go from the grown-up screens back to a child's screens, or close the Settings dialog, so the password is asked every time.
- **Child access** (`assertChildUsable`), for every child or round endpoint:
  - 404 when the grown-up isn't linked to the child (so other ids aren't confirmed).
  - 403 when it's one of their children but the session is locked and that child isn't `activeChildId`. So a child playing on a locked device can only reach their own games and rounds.
  - When unlocked, any of the grown-up's children.
- **Sharing.** Several grown-ups can hold the same child id in `childIds`, and they all see that child's results. There's no API yet for inviting another grown-up or setting access levels; that's the follow-up.
- **Lockout.** Five wrong passwords for one username (sign-in) or one session (unlock) within 15 minutes give 429 until the window passes. Counts are stored in MongoDB (`loginFailures`), so they survive a restart.
- **CSRF.** Every `/api` write must be `Content-Type: application/json` (415 otherwise). Browsers can't send that cross-site without a CORS preflight, and CORS only allows `CLIENT_ORIGIN`.

## HTTP API (server/app.js)

JSON in and out. Errors come back as `{ error }`: 400 for validation, cast, or malformed-JSON problems, 401 when signed out (or a wrong password), 403 when the session isn't unlocked, 404 for unknown or other people's resources, 409 for too few words, 415 for non-JSON writes, 429 when locked out, 500 otherwise.

Access: **public**, **session** (signed in), or **unlocked** (signed in + password entered recently). `/api/children/:childId/*` and `/api/rounds/:roundId/*` also go through the child access rule above: a locked session only reaches its active child.

| Method | Path | Access | Body | Response |
| --- | --- | --- | --- | --- |
| GET | `/api/health` | public | | `{ ok: true }` |
| POST | `/api/auth/sign-in` | public | `{ username, password }` | session view; sets the cookie |
| GET | `/api/auth/session` | session | | `{ adult: { username, role }, children: [{ id, name }], activeChildId, elevated }` |
| POST | `/api/auth/unlock` | session | `{ password }` | session view (`elevated: true`) |
| POST | `/api/auth/lock` | session | | session view (`elevated: false`) |
| POST | `/api/auth/sign-out` | session | | `{ ok: true }`; clears the cookie |
| POST | `/api/auth/active-child` | unlocked | `{ childId }` | session view (`activeChildId` set, `elevated: false`) |
| GET | `/api/children` | unlocked | | `[{ id, name, completedRounds, lastPlayedAt, practiceWords }]` (`practiceWords`: up to 3 words from the 5 newest completed rounds) |
| POST | `/api/children` | unlocked | `{ name }` | 201 `{ id, name, settings }` |
| GET | `/api/children/:childId` | session | | `{ id, name, settings }` |
| PATCH | `/api/children/:childId/settings` | unlocked | partial settings | full settings |
| GET | `/api/children/:childId/games` | session | | `{ trickyWords, inProgress, progress }` |
| POST | `/api/children/:childId/rounds` | session | `{ activityId }` | Round (201 new, 200 existing in-progress) |
| GET | `/api/children/:childId/rounds?status=&activityId=` | unlocked | | `Round[]` newest first |
| GET | `/api/rounds/:roundId` | session | | Round |
| POST | `/api/rounds/:roundId/actions` | session | one action | Round after the action |
| GET | `/api/words` | session | | `[{ word, hint, pictureId }]` |
| GET | `/api/images/:imageId` | public | | image bytes, with a sandboxing CSP and `nosniff`; `Cache-Control: no-cache` plus a content-hash `ETag`, so browsers revalidate (304 when unchanged) and a replaced picture shows at once |
| POST | `/api/demo/reset` | unlocked | | `{ ok: true }` |
| GET | `/api/test-sessions` | unlocked | | `[{ id, testerLabel, childId, status, startedAt, endedAt }]` newest first |
| POST | `/api/test-sessions` | unlocked | `{ testerLabel, childId, taskIds }` | 201 session (resets demo data); 409 when one is active |
| GET | `/api/test-sessions/active` | session | | `{ active: false }` or `{ active: true, childId, taskId, taskNumber, taskTotal, scenario }` |
| POST | `/api/test-sessions/active/events` | session | `{ type: 'route', path }` or `{ type: 'signal', signal, roundId? }` | `{ logged }` |
| GET | `/api/test-sessions/:id` | unlocked | | session |
| POST | `/api/test-sessions/:id/actions` | unlocked | one facilitator action | session |
| POST | `/api/test-sessions/:id/end` | unlocked | | session |
| POST | `/api/test-sessions/:id/new-tester` | unlocked | | `{ session, nextLabel }` |
| GET | `/audio/:name.wav` | public | | speech clip |

**Test session access.** The facilitator's routes need an unlocked session. The tester's window is locked once a child is picked, so the two routes it uses (`GET /active` for the task card, `POST /active/events` for logging) need only a session; they reach only the signed-in grown-up's active session, and the read leaves out notes, outcomes and the tester label. A second window in the same browser shares the session cookie (and is locked when the tester's window returns to the child's screens), so the facilitator console should run in a separate browser profile or on another device, signed in as the same grown-up.

**Known limits:**
- Locks and lockout counters live in one process. Running several API processes needs a shared store (e.g. a revision field on rounds, and Mongo-backed failure counts).
- Children can be created, but not renamed or removed yet. There's no sign-up, password change, sharing a child with another grown-up, or word and image upload.

## Browser API layer (src/api/)

- `request(path, { method, body })` sends `credentials: 'include'`. Writes always carry a JSON body. It rejects with `ApiError`, whose `status` is the HTTP status, or **0 when the server can't be reached**.
- `loadSession()` is cached and shared by loaders until signIn or signOut. It resolves `null` when signed out.
- `signIn` and `unlock` resolve `true`/`false` (wrong password). Other failures reject with ApiError, e.g. 429.
- `sendRoundAction` and `saveSettings` go through `createQueue()`, so they reach the server one at a time, in order. `whenSaved()` resolves when every pending action has settled. Loaders that read rounds await it first.
- `startRound(childId, activityId)` asks the server for a round (new or in-progress). The browser no longer builds rounds.

## Audio (src/audio/)

Howler.js plays files, not text, so every spoken phrase has a pre-generated clip:
- `clipName(text)` gives the file name: lowercase, with runs of anything else turned into `-`. For example, 'cat' becomes `cat.wav`.
- `spokenPhrases(activities, words)` lists every phrase the app can say: each game's `describeActivity` text (title + description), each instruction, and each word. `npm run audio:generate` writes a clip for every `ACTIVITIES` phrase and every word in `SEED_WORDS` (Windows System.Speech, rate −2, 22 kHz mono). A server test checks they all exist. Words added to the database later need their clip added by hand.
- `getAudioSupport(howler = Howler)` returns `'available'` unless Howler reports `noAudio`.
- `createClipPlayer({ HowlClass, howler, baseUrl }) => play(text)` makes one Howl per clip on first use and stops the current clip before playing another. It returns false, and does nothing, when audio is unavailable or the text has no clip name. Load and play errors are logged as console warnings. `playClip` is the app's shared instance.

## Routing (React Router data mode)

| Path | Loader | Screen |
| --- | --- | --- |
| `/sign-in` | session (signed in → `/players`) | Grown-up sign in (then → `/players`) |
| `/` (root layout) | session (signed out → `/sign-in`) | AppLayout: applies the playing child's text size/font and SettingsContext on child screens, the standard look on grown-up screens |
| `/players` | session (locked → password gate) | Who's playing? (pick, add a child, parent view, sign out) |
| `/parent` | `listChildren` (403 → password gate) | Children: a table of children (rounds finished, last played, words to practice), add a child, who plays here, then usability testing, demo reset and sign out. `#children`, `#testing`, `#demo` and `#device` scroll to those sections |
| `/parent/:childId` | the child + completed rounds (403 → gate; 404 → `/parent`) | One child's report, in tabs: Progress (word-by-round grid, words to practice, one round word by word), Reading settings, All rounds. `?round=<id>` picks the round shown word by word (default: the newest); changing it doesn't reload the rounds |
| `/facilitator` | test sessions, the chosen one (`?session=<id>`, else the active one) + the child's rounds and settings (403 → gate) | Facilitator console, or Session results once ended |
| (pathless `child` layout) | `activeChildId` (none → `/players`) + `getChild` + the active test session | wraps the child screens below (and shows the task card during a test session) |
| `/` (index) | `getGames` | Home: greeting, Help / Settings / Grown-ups, a card per game |
| `/games` | redirect to `/` (the old Choose a game address) | |
| `/play/:roundId` | the round (completed → `/summary/:roundId`; missing or another child's → `/`) | Activity |
| `/summary/:roundId` | the round (not completed → `/play/:roundId`; missing or another child's → `/`) | Summary |
| `*` | redirect to `/` | |

The route ErrorBoundary shows one of three messages, each with a button:
- "Can't reach the game" when the server is unreachable.
- "Please sign in again" on a 401 mid-session, with a Sign in button.
- "Something went wrong" for anything else, with Try again.

`HydrateFallback` shows "Loading…" on first load. Headings take focus after navigation, but not on the first page load.

## UI conventions

- Resume: Start (or Keep going) on a home card asks the server for a round, and the server returns that game's in-progress round if there is one. A refresh on `/play/:roundId` reloads the round from the database. The activity screen runs each action through the reducer locally (so taps feel instant) and sends it to the server, which applies the same reducer to the stored round. If sending fails, it shows a quiet "Progress isn't being saved right now" note.
- "Play Again" always starts a new round of the same game.
- The child's home (`HomeScreen`, `/`) merges the old Start and Choose a game screens. It greets the child ("Hi, Alex!", "What do you want to play?") with Help, Settings and Grown-ups on the right, then shows a card per game: a picture panel in the game's `tint` (from `activities.js`), a round Hear button that reads the title and description aloud (`aria-label` "Hear about …"; disabled when audio is unavailable; not affected by the word-audio setting), the title, a status line, and Start. With a round in progress the status line is "Word N of 5" with small dots and the button is Keep going. A single card keeps its normal width, centred. The round's Home and the Summary's Home both go to `/`.
- Tricky Words (`PRACTICE_TRICKY_WORDS`) is a custom Match the Word round whose targets are the words from `recentPracticeWords` over the child's completed rounds (up to `questionCount`). Its card only appears when there are such words or a Tricky Words round is in progress. It resumes separately from Match the Word. If no tricky words remain when one starts, a regular Match the Word round starts instead. The parent view labels these rounds "Tricky Words".
- Pictures are `<img src="/api/images/<pictureId>">`. Question pictures have `alt="Mystery picture"` (it doesn't reveal the answer); card and summary pictures are decorative (`alt=""`).
- A shared top bar (`TopBar`) on the child's screens has three parts: start (Back, or Home on the round, then Settings), an optional centre, and end (Help, then screen-specific buttons).
- Grown-up area: `/parent`, `/parent/:childId` and `/facilitator` sit in `GrownUpShell`, a 264 px side menu (a `nav` named "Grown-up area") with the app name, who is signed in, links to the four sections of `/parent` (the current one has `aria-current="page"`; the facilitator console counts as Usability testing, a child's report as Children) and "Back to {child}'s games" (or "Choose who's playing" when nobody plays here). Below 900 px it becomes a bar across the top. Grown-up text is 18 px, headings 36 px. Who's playing?, sign-in and the password gate stay centred screens without the menu.
- A child's report uses the ARIA tabs pattern (arrow keys, Home and End move and select). The grid (`wordHistory`) shows each word against the 4 newest rounds as First try / More tries pills, plus "Tricky in N of M" or "Always first try". A column header or a round under All rounds opens that round below the grid as word cards (result, choices, help and audio used, the child's explanation); its heading takes focus and `onOpenRound` logs the `round-detail-opened` signal. The round shown by default doesn't count as opened.
- The round (`ActivityScreen`): Home and Settings on the left, the progress track (`ProgressTrack`: done, current, later steps, plus "N of 5" in words) in the centre, Pause on the right. Below: Hear Instructions, the instruction and Help in one row (Help shows the hint, or after the right answer a tip about Next), the picture, then three word cards in a row, each with a Hear pill under it. A word already picked and wrong shows "Tried" (its accessible description; the name stays the word). Feedback and Next share the last row. The "Match the Word" heading is visually hidden.
- Parent/teacher access: a "Grown-ups" button (lock icon, same quiet style as Help and Settings) sits at the right of the child's home. It opens a dialog named "Parent or Teacher": a password modal (`UnlockDialog`) that only its X button closes (backdrop clicks and Escape do nothing). The signed-in grown-up's password unlocks the session on the server (`POST /api/auth/unlock`) and opens `/parent`. Going back to the child's screens locks it again, so the password is asked every time. Grown-up screens whose unlock has timed out (or after a refresh) show `GrownUpGateScreen`, which asks for the password and then reloads the screen.
- Who's playing? (`/players`) comes right after sign-in and is reachable from the grown-up area ("Switch player", or "Choose who's playing" in the side menu). Each child is a large button showing their initial and name. Picking one sets the device's player and opens the child's home. The Children table's "Let {name} play" (for a child with no rounds yet) does the same in one step.
- Reading settings belong to each child. `ReadingSettings` takes `settings` and `onChange` props: the Settings dialog edits the playing child (through SettingsContext), and the Reading settings tab of `/parent/:childId` edits that child.
- Reading settings (text size; font: Standard / OpenDyslexic; read words aloud: On / Off; ask how they chose: Off / On) are for the child's screens. With word audio off, the Hear button beside each answer word is hidden; Hear Instructions is always available. The "Tell us how you chose" prompt after a correct answer is off by default and only appears once a grown-up turns on "Ask how they chose". Settings are stored on the child's profile in MongoDB. They apply right away on screen and are then saved through the API. The settings are for the child, but children can't change them directly. Grown-ups change them in two places: the Reading settings tab of a child's report, or the top bar's Settings button, which opens a modal behind the signed-in grown-up's password (`unlock`) and applies changes live, mid-round. That modal closes the same way (X only), asks for the password every time, and locks the session again when it closes.
- The grown-up screens (sign-in, Who's playing?, the grown-up area and the facilitator console) always use standard text size and the standard font, and have no Settings button.
- Usability test mode (adult screens only, plus the task card):
  - **Start test session**: the grown-up area's Start Usability Test button (Usability testing section of `/parent`) asks for a tester label and which tasks to include (required tasks checked), then resets demo data and returns to Who's playing?. Starting while a session is active asks to end it first. Past sessions are listed by tester label.
  - **Task card** (`TaskCard`): while a session is active, the child's screens show a collapsible panel after `<main>` with "Task N of M" and the scenario only. It stays in the normal page flow, so it never covers the word buttons, Help, Pause or Next, and it doesn't change the child's text size, layout or focus order. When collapsed its text is `hidden`. It refreshes every few seconds so a Next Task shows at once.
  - **Facilitator console** (`/facilitator`, inside the grown-up shell): tester label, current task with elapsed time, the tester's current screen and the task's signal (as three tiles), Start Task, the Outcome buttons, Next Task, a note box with severity beside Notes so far, and End Session. Until Start Task the outcome buttons are disabled and muted, and the helper text "Start the task to record an outcome" is the Outcome group's description (`aria-describedby`). **Session results** then show one row per task, every note, Copy as Text, Download JSON and New Tester Reset (which returns to Start test session with the next label filled in).
  - Logging: `AppLayout` sends each route change (except `/facilitator`), and the parent view and settings send two signals (round detail opened, large text). Without an active session the server ignores them. Nothing else about the child's screens changes during a session.
