# Style guide

**Idea:** a night concert drawn like an adult comic. Aggressive, cool and modern, but never intimidating: the scenery shouts, the instructions speak clearly.

## Color
Tokens are in `src/app/globals.css`.

| Use | Token |
| --- | --- |
| Background and ink | `--ink`, `--night`, `--panel` |
| Text | `--paper`, secondary `--muted` |
| Brand and active option | `--crimson`, always with `--ink` text on top |
| Support | `--violet` |
| Feedback on play | `--ok`, `--warn`, `--bad` |

Crimson marks **one** important thing per screen. Green, amber and pink are reserved for rating what is played, and always come with text: never color alone.

## Typography
- **Protest Revolution** (`--display`): logo and screen titles. Nothing else.
- **Barlow Condensed** (`--ui`): menus, buttons, subtitles and figures. Italics add punch.
- **Barlow** (`--body`): everything that is read.

## Shapes
- The **slanted bar** (`.btn`, `.bar`) is for things you press: it goes with the italics, with rounded corners and color in `--fill`. Panels are sober, with straight borders.
- The **pick** marks progress: `<Pick>` at large size and the `--pick` mask in bullets. Always with curves, never with `polygon()`.
- Thick ink outlines and flat colors. No decorative gradients, glass or soft shadows.

## Composition
- The menu and backdrops get the spotlight; outside the menu the background is dimmed and the content takes over.
- Learning screen: tutor and performance on top, fretboard below. It must be readable from a metre and a half away, with the guitar in your hands: large figures and warnings.
- The highway and the tuner trace are seen in perspective: solid blocks with flat colors and ink outlines, no gradients or soft shadows. The headstock is a solid model shaded in a few hard steps. What has to be played now is always the closest and largest.
- String 1 (the highest) goes on top. Colors per finger: p amber, i crimson, m violet, a turquoise.

## Motion
Short and purposeful: respond to a correct note or mark the beat. Respect `prefers-reduced-motion`.

## Voice
Texts live in `messages/<locale>`; every language must keep this tone. Speak to the player directly, with short sentences, like a friend who plays well. Celebrate without exaggerating («¡Clavada!», roughly "Nailed it!") and correct by saying what to do («Sonó Sol, toca la 1.ª», roughly "That was G, play string 1").

## Resources
Backdrops are in `public/art` and are assigned per section in `src/components/Backdrop.tsx`:

| Section | File | Scene |
| --- | --- | --- |
| Menu | `backdrop.webp` | The band in concert |
| Learning: choose an instrument | `backdrop-instruments.webp` | Instrument shop |
| Classical guitar course | `backdrop-guitar.webp` | Guitarist playing acoustic |
| Free practice | `backdrop-records.webp` | Record shop |
| Tools | `backdrop-garage.webp` | The band tuning in the garage |
| Settings | `backdrop-soundcheck.webp` | Technicians at soundcheck |

A new backdrop must be WebP, with no logo and no text the user has to read (ambient signs are fine). The menu backdrop also needs its left side dark or clear.
