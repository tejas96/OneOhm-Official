# Rules for working on OneOhm

## Keep the Knowledge Centre fresh

Staff learn the app from the Knowledge Centre. Each change that a person can see must reach its
guides **in the same pull request**: a feature that is added, changed, renamed, moved or removed,
on the web or on the phone. The work is not done before this is done.

1. **Find the guides it touches.** Search `tooling/knowledge/guides/*.json` for the screen, the
   button names and the words of the feature.
2. **Update the guide files.**
   - Changed or renamed: correct the steps, tips and warnings. Use the exact words on the screen.
   - Added: write a guide for the new job, or add steps to the guide that covers it.
   - Removed: delete its steps, or the whole guide file.
   - New screen in the menu: add it to `KNOWLEDGE_SCREENS` in
     `packages/domain/src/knowledge/departments.ts`, so its Help button works.
3. **Do the steps once in the local app.** A guide must match the real screen, not the code.
4. **List old pictures and videos.** Say which pictures must be taken again, and which videos
   show the old screen. They stay out of this repository, because it is public. Use made-up
   people only.
5. **Say it in the pull request**, in a line that starts with `Knowledge Centre:`. Name the guides
   that changed, and what to do on live. If no guide needs a change, write
   `Knowledge Centre: no change`, and why.

The guides on live are in the database, so a merge does not change them, and `load-guides.mjs`
only adds guides with a new title. After the deploy, ask the owner for a yes. Then correct the
live guide in the app's editor, load a new one as a draft, or archive a removed one.

A change that nobody can see (tests, refactoring, tools) needs no guide.
