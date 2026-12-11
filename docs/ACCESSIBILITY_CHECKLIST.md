# Manual accessibility checklist

Run this by hand before each release or demo, and after any change to a child screen, a dialog or the Task card. It covers what the automated tests can't see. Who runs it and when is in [REVIEW_PLAN.md](../REVIEW_PLAN.md) §6.

| Part | Where | Run with |
| --- | --- | --- |
| Automated (jsdom): axe on every screen, one `h1`, focus on the heading, button names, a keyboard-only round, Task card focus order | `src/screens/a11y.test.jsx` | `npm test` |
| Layout (Chromium): child text size, 48 px buttons, visible focus outline, Task card overlap | `e2e/layout.spec.js` | `npm run test:e2e` |
| Everything else | this checklist | by hand |

**Setup:** `npm run dev`, open http://localhost:5173, sign in as `admin` / `admin` and pick **Alex**. Use Chrome or Edge at 100% zoom unless a step says otherwise. The child screens are **Home**, the **Activity** (a round of Match the Word) and the **Summary**. For the Task card steps, start a usability session from the grown-up area's Usability testing section first.

Tick each box, and write anything that fails in the notes column of the results table at the bottom.

## 1. Text size and zoom

- [ ] At the **Standard** text size, child text (instructions, feedback, hints, lead lines) is 22 px or more, and the answer words are clearly bigger (52 px). In DevTools, check the computed `font-size` of the instruction and one word button.
- [ ] Switch Alex to **Larger text** (Grown-ups → password → Alex → Reading settings tab → Text size). Every child screen grows, and nothing is clipped, cut off or overlapping.
- [ ] At browser zoom **200%** (Ctrl and +), on both text sizes, every child screen still fits: no text is clipped or overlaps, no buttons are hidden, and there's no sideways scrolling except in the facilitator's results table (which says "scrolls sideways") and, on narrow screens, the report's word-by-round grid inside its panel.
- [ ] At 200% the Task card still sits below the screen's content and never covers the word buttons, Help, Pause or Next.

## 2. Button size

- [ ] Every button on the child screens is at least **48 px** tall and wide enough to hit easily: word buttons, Hear, Hear Instructions, Help, Pause, Next, Continue, Start, Keep going, Grown-ups, Play Again, Home, Settings, and the Task card toggle.
- [ ] Buttons don't sit so close together that a tap on one could hit another (check the word list and the top bar on a tablet-sized window, 768 × 1024).

## 3. Colour contrast (WCAG AA)

Use the [WebAIM Contrast Checker](https://webaim.org/resources/contrastchecker/) with the colours from `:root` in `src/index.css`, or the contrast ratio shown in the DevTools colour picker. The axe extension or Accessibility Insights for Web can scan a whole page.

The V2 colour pairs, measured from the `:root` values (WCAG contrast ratio):

| Pair | Ratio | Needs |
| --- | --- | --- |
| Text `#13233a` on ground `#eef4fb` / white | 14.3 / 15.8 | 4.5 |
| Muted text `#4b5a6e` on white / ground / table header `#f3f6fb` | 7.0 / 6.4 / 6.5 | 4.5 |
| White on primary `#3346b8` (primary buttons, pressed toggles, done steps) | 7.8 | 4.5 |
| Primary-dark `#26369a` on white / on primary-soft `#e5e9fb` (secondary buttons, selected nav) | 10.1 / 8.4 | 4.5 |
| Text on primary-soft (hint and tip boxes) | 13.1 | 4.5 |
| Success text `#1f7a4c` on success-bg `#e3f4ea` / white | 4.7 / 5.3 | 4.5 |
| Retry text `#8f5300` on retry-bg `#fff1d6` / white | 5.5 / 6.2 | 4.5 |
| Danger `#a33a24` on white / ground; white on danger | 6.6 / 6.0 / 6.6 | 4.5 |
| Badge `#4b2c83` on `#ede7f6` | 8.7 | 4.5 |
| Border `#7486a0` on white / ground (inputs, quiet buttons, toggles, word cards, future steps) | 3.7 / 3.4 | 3 |
| Primary `#3346b8` on white / ground (secondary button borders, done steps) | 7.8 / 7.0 | 3 |
| Focus outline `#13233a` (with a white halo) | 15.8 | 3 |

The sunflower `#f2b705` "you are here" ring (1.6:1) and the `#d6dfeb` card and panel lines (1.3:1) are decoration only. The current step is also shown by its number, its larger size and the "N of 5" text. Cards and panels are not controls.

- [ ] Body text is at least **4.5:1** against its background, including muted text, notes, the hint box, "Let's try again", "Nice work!", the Sample data badge and error messages.
- [ ] Large text (24 px and up, or 19 px bold) is at least **3:1**.
- [ ] Button borders, the focus outline, checkboxes, radio buttons, toggle buttons and the progress dots are at least **3:1** against what's next to them.
- [ ] Nothing is shown by colour alone: a right answer also has a tick, a word that needs practice also has a flag and the words "Needs practice", and the pressed setting also has `aria-pressed`.
- [ ] Repeat a quick spot check with **OpenDyslexic** and **Larger text** on.

## 4. Visible focus

- [ ] Press Tab through every screen (child and grown-up). Every control shows a clear focus outline (a thick dark outline), including word buttons, the Task card toggle, links, inputs, checkboxes, radio buttons and the sideways-scrolling tables.
- [ ] When a new screen or question opens, its heading shows a dashed outline (focus moved there) and the next Tab goes to the next control after it. On the Activity the "Match the Word" heading is visually hidden, so on arrival no outline shows; the next Tab goes to Home. After Next, the new instruction shows the dashed outline.
- [ ] Focus is never lost to the top of the page after an action: after Next it moves to the new question, after Continue it returns to Pause, after Save or Skip on "Tell us how you chose" it moves to Next.

## 5. Screen reader reading order

Use **NVDA** (with Chrome or Firefox) or **Windows Narrator** (with Edge). Read each child screen from the top with the down arrow (browse/scan mode), then again with Tab.

- [ ] **Home:** "Hi, Alex!" heading → "What do you want to play?" → Help, Settings, Grown-ups → each game's title → its description (or "Word 3 of 5", or "3 words to practice") → "Hear about Match the Word" → Start (or Keep going). The game pictures and the small dots aren't read.
- [ ] **Activity:** Home, Settings → "1 of 5" → Pause → "Match the Word" heading (visually hidden) → Hear Instructions → the instruction ("Word 1 of 5. Pick the word that matches the picture.") → Help → "Mystery picture" → each word button and its "Hear *word*" button → the feedback, then Next. Help sits beside the instruction, so it comes after it. Check that each control is announced once, by name, that a word already picked is announced with "tried", and that the picture's name never gives away the answer.
- [ ] **Activity feedback:** "Let's try again", "Nice work!" and the hint are announced when they appear, without moving focus. A second wrong answer announces "Let's try again" again.
- [ ] **Summary:** "You finished 5 words!" heading → "You kept trying. Great reading!" → "Words you read" and each word → Play Again, Home. The star and the pictures aren't read.
- [ ] **Task card, expanded:** read after all of the screen's main content, as "Usability test task", then "Task 2 of 6, expanded", then the scenario.
- [ ] **Task card, collapsed:** only the toggle ("Task 2 of 6, collapsed") is read; the scenario is skipped.

## 6. Dialogs

- [ ] **Parent or Teacher** (UnlockDialog, from the home's Grown-ups button) and **Settings**: focus starts in the password field, Tab and Shift+Tab stay inside the dialog, and the page behind can't be reached or read.
- [ ] They close **only with the X** (Close) button: Escape does nothing and clicking the backdrop does nothing. After X, focus goes back to the button that opened the dialog.
- [ ] **Pause:** focus starts on Continue, Tab stays inside the dialog, and the question behind can't be reached. It closes with **Continue** or **Escape**, and focus returns to Pause. Backdrop clicks do nothing.
- [ ] The screen reader announces each dialog's title ("Parent or Teacher", "Grown-up settings", "Paused") when it opens.

## 7. Motion, flashing and timers

- [ ] Nothing flashes, blinks, slides or auto-plays on any child screen. The only motion is a short colour change on hover.
- [ ] With reduced motion on (Windows: Settings → Accessibility → Visual effects → Animation effects off, or DevTools → Rendering → Emulate `prefers-reduced-motion: reduce`), even the hover colour change is instant.
- [ ] **No timers on child screens:** nothing counts down, moves on by itself or disappears after a delay. Leave the Activity open for two minutes: the question, feedback and hint are all still there. No speed, score or time is ever shown to the child.

## 8. OpenDyslexic font

- [ ] Set Alex's font to **OpenDyslexic** (Reading settings → Font). Every child screen switches: words, instructions, feedback, hints and buttons.
- [ ] It still works with the network off after the page has loaded (the font is bundled in `src/assets/fonts/`; the standard font, Lexend, is bundled from `@fontsource/lexend`), and the letters don't fall back to the standard font.
- [ ] The grown-up dialogs and the Task card stay in the standard font.
- [ ] OpenDyslexic with Larger text at 200% zoom still has no clipping or overlap.

## 9. Keyboard-only round

With the mouse unplugged or out of reach:

- [ ] From the home, reach Match the Word's Start using only Tab, Shift+Tab, Enter and Space.
- [ ] Answer all five words, including one wrong answer, Help, a Hear button, and a Pause then Continue (once with Continue and once with Escape).
- [ ] With "Ask how they chose" on, type a reason and Save, and Skip on another word.
- [ ] Reach the Summary, then Play Again and Home. Nothing needs a mouse, and no key gets stuck in a control.

## 10. Grown-up area

The grown-up screens always use standard size and font. Check them at 1280 × 800 and at 768 wide (where the side menu becomes a bar across the top).

- [ ] **Side menu:** a screen reader finds the "Grown-up area" navigation. The current section is announced as the current page (Children on `/parent` and on a child's report, Usability testing on the facilitator console). "Back to Alex's games" (or "Choose who's playing") is the last item, and nothing scrolls sideways.
- [ ] **Children:** the table reads by row: the child's name (a button that opens the report), rounds finished, last played, the words to practice, then Open report (or "Let Sam play" for a child with no rounds yet). The word pills have text, so their meaning doesn't rely on colour.
- [ ] **A child's report, tabs:** Tab reaches the selected tab only. Left and Right arrows, Home and End move between Progress, Reading settings and All rounds and show each panel. The screen reader announces "tab, selected" and "N of 3".
- [ ] **Word grid:** reads by row: the word, then "First try", "More tries" or "Not in this round" for each round, then the Overall text. The column headers are buttons named "Round on Oct 20" and the shown round is announced as current. Each result has an icon and a word as well as its colour.
- [ ] **Opening a round** (a column header, or View details under All rounds): the Progress tab shows it, focus moves to its "…, word by word" heading, and the address gains `?round=`. Refresh and browser Back keep the chosen round.
- [ ] **Facilitator console:** before Start Task, the Outcome buttons are dimmed and the screen reader reads "Start the task to record an outcome" as the group's description. After Start Task the description is gone and the buttons work.

## Results

| Date | Who | Browser (version) | Screen reader (version) | Pass / fail and notes |
| --- | --- | --- | --- | --- |
| | | | | |
| | | | | |
