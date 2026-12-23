# Smash Notes

Web app for learning to play the guitar: a horizontal highway of notes, a tutor and real-time microphone detection. The interface is prepared for several languages (for now, Spanish only), desktop first.

## Documents
- [DESIGN.md](DESIGN.md): style guide. **Read it before touching the interface.**
- [docs/curriculum.md](docs/curriculum.md): pending lessons and agreed adjustments.

## Commands
- `npm run dev`: development at http://localhost:3000
- `npm run typecheck`, `npm run lint`, `npm test`: quick checks (the audio tests synthesise strings and use the real essentia)
- `npm run build && npm run test:e2e`: runs in Chrome with a simulated microphone. A single one: `npm run test:e2e -- l1|l2|pulso|paginas`
- `npm run db:generate -- --name <change>`: migration after editing `src/server/schema.ts`. It is applied automatically on startup.

## Architecture

| Layer | Contents |
| --- | --- |
| `src/app` | Routes (Server Components): load data and delegate to `features` |
| `src/features` | Screens and their styles (CSS Modules), by feature |
| `src/components` | Shared pieces: top bar, profile modal, background |
| `src/server` | SQLite (Drizzle), queries, Server Actions and song reading |
| `src/i18n` | Available languages, browser-based selection and catalogue loading (next-intl) |
| `src/game` | Pure engines (highway, tuner) and their drawing (Three.js) |
| `src/audio` | Microphone → AudioWorklet → Worker → events |
| `src/domain` | Pure rules: music, lessons, progress, songs, user |

Content: `songs/<id>/song.json` (+ optional `song.mp3`). Texts: `messages/<locale>/ui.json` (interface) and `lessons.json` (lessons). Local data: `data/smashnotes.db` (not versioned).
