# Plan: dark mode

This plan builds what `docs/changes/dark-mode/intent.md` asks for, the way `docs/spec.md` describes it (S11, N6, decisions 12 and 13, §4.6). References like S11 point to the spec, and SC1–SC3 to the intent's success criteria. No code has been written yet.

The work comes in two halves. First, every colour moves onto tokens with light mode unchanged, proved by the existing screenshot test. Only then is dark mode added, by giving the tokens a second set of values. No new dependencies are needed: Tailwind v4, Radix, Recharts and Sonner can all follow CSS variables or a theme prop.

## 1. Files that change

All files exist already, unless marked *(new)*. Paths under `src/` are in `frontend/`.

### Tokens and styles

| File | Change |
|---|---|
| `src/styles/tokens.css` | Becomes the only place colours are set. Adds the tokens §4.6 lists that are missing today (`--panel-shadow`, the text shades, `--line`, hover, outline, overlay and tint values, the stage colours). Light values in `:root`, dark values in `:root[data-theme='dark']`, plus `color-scheme: light` / `dark`. Tailwind's `@theme` names point at the variables, so `bg-panel`, `text-ink` and the rest switch with the mode. |
| `src/styles/global.css` | The ~20 colour values (`#f7fafa`, `#05c995`, `#ad2747`, `rgb(7 59 76 / …)` tints and outlines, the dialog overlay and shadow) are replaced by tokens. |

### Components and screens that set their own colours

| File | Change |
|---|---|
| `src/lib/stages.ts` | `STAGE_COLOR` gives `var(--st-…)` references in place of hex values. The `…1F` hex-alpha suffix used for tints is replaced by a `stageTint()` helper built on `color-mix()`. |
| `src/routes/dashboard/WonLostChart.tsx`, `RevenueChart.tsx` | Grid, axis text, reference line, cursor, tooltip and series colours come from tokens. |
| `src/routes/dashboard/ChartFrame.tsx`, `Dashboard.tsx`, `Funnel.tsx`, `OpenByStage.tsx` | Literal colours and `bg-white` / `text-white` become tokens. The `dark` prop, which means "on the band", stays and is renamed `onBand` so it isn't confused with dark mode. |
| `src/routes/pipeline/Board.tsx`, `Column.tsx`, `DealCard.tsx` | `bg-white` becomes `bg-panel`. The drop space uses `stageTint()`. |
| `src/components/DataTable.tsx`, `GlobalSearch.tsx` | Search box `bg-white` becomes `bg-panel`. |
| `src/components/forms/ActivityForm.tsx` | The inline outline style becomes the outline token. |
| `src/components/layout/Rail.tsx` | Adds the mode button above `?` (S11, §4.3). |
| `src/App.tsx` | Sonner's `<Toaster>` gets `theme` from the current mode, and toast colours come from tokens. |

### New code

| File | Purpose |
|---|---|
| `src/lib/theme.ts` *(new)* | `readTheme()`, `saveTheme()`, `applyTheme()` and a `useTheme()` hook. Uses the `accountable-theme` key and falls back to light when storage can't be read or holds anything else (decision 13). |
| `src/components/ThemeToggle.tsx` *(new)* | The moon/sun button with "Switch to dark mode" / "Switch to light mode" as its label and tooltip. |
| `frontend/index.html` | A small inline script in `<head>` that reads `accountable-theme` and sets `data-theme="dark"` on `<html>` before the app loads, so nothing flashes light. |
| `src/lib/shortcuts.ts` | `Shift+D` calls a new `toggleTheme` action and is added to `SHORTCUT_LIST`. It is checked before the `G` sequence (§Risks). |
| `src/components/layout/AppShell.tsx` | Passes `toggleTheme` to the shortcut handler. |

### Tests

| File | Change |
|---|---|
| `src/lib/theme.test.ts` *(new)* | Unit tests for the theme module (§4 Proof). |
| `src/components/ThemeToggle.test.tsx` *(new)* | Unit tests for the button. |
| `src/lib/shortcuts.test.tsx` | Adds `Shift+D` cases. |
| `src/lib/stages.test.ts` | Updated for `var(--st-…)` values and `stageTint()`. |
| `e2e/theme.spec.ts` *(new)* | The mode end-to-end test (SC2). |
| `e2e/visual.spec.ts` | Adds dark-mode screenshots of the dashboard and the board. |
| `e2e/__screenshots__/visual.spec.ts/` | New `dashboard-dark.png` and `pipeline-dark.png`. `dashboard.png` and `pipeline.png` stay byte-for-byte the same. |

### Docs

| File | Change |
|---|---|
| `docs/spec.md` | Fill in the dark Negotiation value chosen in Phase 2, and anything else the build settles. |
| `docs/changes/dark-mode/` | `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png`, `pipeline-dark.png` (SC3). |
| `docs/STATUS.md` | Notes dark mode as done. |

## 2. Order of work

Each phase ends with `npm run check:quick` passing, and Phases 1, 4 and 5 with the full `npm run check`.

### Phase 1: every colour on tokens, light mode unchanged

1. Add the missing light tokens to `tokens.css`, with exactly today's values.
2. Replace every literal colour in `global.css` and the components listed above with a token. `STAGE_COLOR` becomes variable references, with `stageTint()` for tints.
3. Rename ChartFrame's `dark` prop to `onBand`.
4. Check with a search that no hex, `rgb(` or `bg-white` / `text-white` is left outside `tokens.css`, apart from white text on the band and on Raspberry Deep, which go through tokens too.
5. Run the visual test **without** updating the screenshots. It must pass, which proves light mode hasn't changed.

### Phase 2: dark values

1. Add `:root[data-theme='dark']` to `tokens.css` with the §4.6 dark values.
2. Pick the dark Negotiation colour. Proposal: `#6FB3C8`, a light, soft Ocean that stands apart from Cerulean by lightness. Check it is at least 3:1 on black, look at it on the board and in the funnel next to New, and write the chosen value into the spec.
3. Set `color-scheme` for each mode, so scrollbars, date pickers and checkboxes follow it.
4. Try it by hand by setting `data-theme="dark"` in the browser's dev tools: every section, a dialog, a menu, a tooltip, a toast, both charts. Check contrast of anything new against N6.

### Phase 3: switching and remembering

1. Write `lib/theme.ts` and its tests first.
2. Add the inline script to `index.html`.
3. Add `ThemeToggle` to the rail, above `?`.
4. Pass the mode to Sonner's `<Toaster>`.
5. Add `Shift+D` to the shortcut handler and the shortcuts list, with tests.

### Phase 4: end-to-end proof

1. Write `e2e/theme.spec.ts`.
2. Add the two dark screenshots to `e2e/visual.spec.ts`, and create only those with `--update-snapshots=missing`, so the light ones aren't touched.
3. Run the full `npm run check`.

### Phase 5: screenshots and docs

1. Save the four screenshots of the dashboard and the board, in both modes, to `docs/changes/dark-mode/` (SC3).
2. Go through every section in both modes in a real browser, with the console open (spec §5, by hand).
3. Update `docs/spec.md` with anything the build settled, and `docs/STATUS.md`.
4. Final `npm run check`.

## 3. Risks

| Risk | What we do |
|---|---|
| **Light mode changes by accident** while colours move onto tokens. | Phase 1 adds no dark values at all, and must pass the existing visual test with the saved screenshots untouched. Dark screenshots are added later with `--update-snapshots=missing` only. |
| **A colour is missed** and stays light in dark mode, for example in a Radix popup, a Recharts tooltip or a hover state. | The search for literal colours in Phase 1, the hand check in Phase 2, and the dark screenshots. Radix popups render in a portal under `<body>`, which still sits under `<html data-theme>`, so tokens reach them. |
| **`Shift+D` clashes with `G` then `D`.** The handler lowercases keys, so `Shift+D` straight after `G` would go to the dashboard. | Check `Shift+D` (`e.shiftKey` and `e.key === 'D'`) before the `G` sequence, and reset the `G` wait. A unit test covers `G` then `Shift+D`. |
| **Dark Negotiation looks too close to Cerulean.** | Decided by eye in Phase 2 on the board and the funnel, which also show the stage name next to the colour, so colour is never the only cue. |
| **Black panels barely stand out** on the `#04232E` page (1.29:1), and shadows don't show on dark backgrounds. The brand rules out outlines. | Keep the brand's values and judge them on the dark screenshots. If dialogs or cards get lost, raise it with the user before changing the brand. |
| **A flash of light mode on load,** or a React warning because the DOM was changed before hydration. | The `index.html` script only sets an attribute on `<html>`, outside React's root, so React doesn't see it. The end-to-end test reloads in dark mode and checks the attribute before the app has rendered. |
| **The inline script and `theme.ts` disagree** on the storage key or values. | Both use `accountable-theme` with `light` / `dark`. A unit test reads the script's text from `index.html` and checks it uses the same key as `theme.ts`. |
| **`localStorage` throws** (private windows, storage turned off). | `theme.ts` and the inline script both catch the error and use light mode. Unit-tested. |
| **Screenshot tests become flaky** with two modes. | The dark tests use the same masks, fixed clock and fonts-ready wait as the light ones. |
| **`color-mix()` in older browsers.** | Supported by every current browser, and the app targets installed Chrome. |

## 4. Proof

The intent's success criteria are met when:

- **SC1:** `npm run check` passes.
- **SC2:** `e2e/theme.spec.ts` passes.
- **SC3:** the four screenshots are in `docs/changes/dark-mode/`.

### Unit tests (Vitest)

`src/lib/theme.test.ts`:

- With nothing saved, the mode is light.
- `saveTheme('dark')` then `readTheme()` gives dark, and the same for light.
- An unknown saved value gives light.
- When `localStorage` throws on read or write, the mode is light and nothing throws.
- `applyTheme('dark')` sets `data-theme="dark"` on `<html>`, and `applyTheme('light')` removes it.
- The inline script in `index.html` uses the same storage key as `theme.ts`.

`src/components/ThemeToggle.test.tsx`:

- In light mode the button is labelled "Switch to dark mode"; clicking it switches to dark, saves it, and the label becomes "Switch to light mode".
- Clicking again switches back to light.
- It is a real button, reachable and usable from the keyboard.

`src/lib/shortcuts.test.tsx` (added cases):

- `Shift+D` calls `toggleTheme`.
- Plain `D` does not.
- `G` then `Shift+D` switches the mode and does not go to the dashboard; `G` then `D` still goes to the dashboard.
- `Shift+D` is ignored while typing in a field, or while a dialog is open.
- The shortcuts list includes `Shift+D`.

`src/lib/stages.test.ts` (updated):

- Every stage has a colour variable and `stageTint()` gives a `color-mix()` value for it.

Coverage stays at 80% or more.

### End-to-end tests (Playwright, installed Chrome)

`e2e/theme.spec.ts` (new, SC2). Each test fails on any console error or warning, as all tests do:

- **Default:** a fresh browser opens the dashboard in light mode, with no `data-theme` on `<html>`.
- **The button:**
  1. Click "Switch to dark mode" in the rail.
  2. `<html>` has `data-theme="dark"`, the page background is `#04232E`, and a panel is black.
  3. Reload: still dark, and the attribute is already set when the document loads, before the app renders.
  4. Go to another section: still dark.
  5. Switch back to light, reload, and it stays light.
- **The shortcut:** `Shift+D` switches to dark mode and back. `?` lists it.
- **Everything follows:** in dark mode, open the add-deal dialog and check it is black with Sea Mist text, save it, and check the toast is dark too.

`e2e/visual.spec.ts` (extended):

- The existing light screenshots of the dashboard and the board still match, unchanged.
- New `dashboard-dark.png` and `pipeline-dark.png` screenshots, taken after switching to dark mode, with the same masks.

### By hand

Every section, dialog, menu, tooltip, toast and chart, in both modes, in a real browser with a clean console (spec §5).
