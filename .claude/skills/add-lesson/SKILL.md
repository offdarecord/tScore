---
name: add-lesson
description: Turn a mistake that was just caught (a duplicated component, inconsistent wording, a rule broken again) into a lasting rule in CLAUDE.md's Lessons, plus a lint rule or test that enforces it where possible, and an issue to fix the existing cases. Use when the maintainer runs /add-lesson, says "make this a rule", "don't let this happen again" or "add a lesson".
---

# /add-lesson

Claude Code sessions don't remember earlier sessions. A mistake only stays fixed if the repo
itself says so: a rule every session reads (`CLAUDE.md` → **Lessons**), and, better, a check
that fails when the rule is broken. This skill makes both.

## Steps

1. **Ask what went wrong** if it isn't clear: what was seen, where (screen or file), and what it
   should have been. One lesson per run.
2. **Find every case.** Search the repo (`git grep`, the renderer, `locales/en.json`, e2e tests)
   for the same mistake elsewhere. List them: they tell you whether this is a one-off or a
   pattern, and they're the work for step 6.
3. **Check it isn't already a lesson.** Read `CLAUDE.md` → Lessons and the "Reuse before you
   build" table. If a lesson already covers it, the rule failed: go to step 4 and strengthen the
   enforcement rather than adding a second line.
4. **Pick the strongest enforcement that fits**, in this order:
   1. **Structure:** one shared component or one message key, so the mistake can't be written
      (add it to the "Reuse before you build" table and `docs/design-system.md`).
   2. **Lint:** a rule in `eslint.config.js` (`no-restricted-syntax`, `no-restricted-imports`,
      the i18next rule), with a message that names the component to use instead.
   3. **Test:** a unit test, or an e2e assertion in `apps/desktop/e2e/` (e.g. every wizard has
      exactly one "Previous step" button).
   4. **Review only:** if no check can catch it (taste, wording tone), say so in the lesson; the
      weekly consistency review reads Lessons and looks for it.
5. **Write the lesson** at the end of `CLAUDE.md` → Lessons, as one short bullet:
   `- **Rule in a few words.** What to do instead. (#issue; what enforces it)`.
   If it's about how screens look or read, add it to `docs/design-system.md` as well.
6. **Fix or file the existing cases.**
   - If the fix is small (a handful of files), fix them in the same PR, so the new lint rule or
     test passes on `main`.
   - Otherwise file an issue labelled `consistency` that lists the cases and links the lesson.
     A new lint rule that would fail on unfixed cases gets an `// eslint-disable-next-line`
     with the issue number on each one, never a weaker rule.
7. **Check and open a PR.** On a branch from `origin/main` (`chore/lesson-<short-name>`):
   - run `npm run check`, plus `npm run test:e2e` if any screen changed;
   - open a PR titled `chore: lesson: <rule in lower case>` (or `fix:` if it changes a screen).

   The PR body says what went wrong, the rule, and what now enforces it.

## Rules

- Lessons are rules for the future, not a diary: no dates or blame. Point to the issue for the
  story.
- Keep the Lessons list short. When two lessons say the same thing, merge them.
- Never put rider names, real event data or anything from the private planning folder in a
  lesson, an issue or a test.
