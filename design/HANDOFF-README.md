# Design handoff pack

Unzip this into your app folder, so it looks like:

```
my-app/
  CLAUDE.md          ← Claude Code reads this automatically every session
  design/
    DESIGN.md        ← the written spec (tokens, flows, motion, product rules)
    screens/         ← 34 confirmed screens (.dc.html), latest copy
    images/          ← sky + cloud images used by the screens
    screenshots/     ← (empty) put PNG exports of the screens here
    canvas.json      ← the design canvas index (screen order and titles)
```

## Before you start
1. Export the **Confirmed design** page as PNGs from the canvas and drop them into `design/screenshots/`,
   named like the screens (e.g. `Home.png`, `Funds.png`). Claude Code uses them to check its work.
2. Replace `[Brand]` in `CLAUDE.md` once you've picked a name (the screens can keep the placeholder).

## First prompt in Claude Code
> Read CLAUDE.md and everything in design/. Make a plan for phase 1 only: files, components and
> packages you'll add. Don't write code yet.

Then, phase by phase:
> Build phase N from CLAUDE.md using the mock data. When done, run it in the simulator, screenshot
> each screen, compare with design/screenshots and fix differences. Then summarise what's left.

If you change wording in the canvas later, export that screen again and tell Claude Code which file changed.
