# Pending curriculum

Lessons 1 and 2 are implemented in `src/domain/lessons`, with their texts in `messages/es/lessons.json`. Here is what has been agreed for the rest. Unless noted, detection uses pitch and attack.

Note names follow the English letters: Mi = E, Fa = F, Sol = G, La = A, Si = B, Do = C, Re = D.

## Phase 1
**3. Left hand and first notes.** A dot on the fret with the finger number; the detected note appears in green or red. E, F, G (1st string) and B, C, D (2nd string).
- Exercises: spider 1-2-3-4 on each string at 60 bpm; find the named note.
- Detection: ±30 cents; a note lasting less than 300 ms counts as a fret tap.
- Validation: 24 random notes, ≥ 90 %, average response < 3 s.

**4. Rhythm and first melodies.** A simple score over the fretboard with a cursor; G and A on the 3rd string are added.
- Exercises: rhythm with claps or an open string (attacks only); "Ode to Joy" and "Twinkle, Twinkle, Little Star" at 50 and 70 bpm.
- Validation: 8-bar melody at 70 bpm, ≥ 85 % correct within ±120 ms.

## Phase 2
**5. Bass strings and thumb.** Reading mode: the note appears only on the staff; the fretboard is revealed on a correct answer or as a hint after 3 s.
- Exercises: quick reading on all 6 strings; C major scale (5th to 2nd string) at 60 bpm.
- Validation: 30 notes, ≥ 90 %, average < 2 s; scale ≥ 90 %.

**6. Arpeggios.** p-i-m-a, p-a-m-i and p-i-m-a-m-i open-string, in eighth notes, from 50 to 80 bpm (+5 per clean round).
- Validation: 3 patterns at 80 bpm, ≥ 90 % within ±80 ms, volume ≤ 6 dB.

**7. Chords and two voices.** Em, Am, C, G, D and E. A chord diagram over the fretboard and a countdown to the next change.
- Exercises: chords with the thumb (chromagram); Am-E-Am changes with p-i-m-a; slurs (two notes, one attack).
- Validation: 6 chords in a row and 8 changes at 70 bpm without losing more than one beat.

## Phase 3
**8. Scales and second position.** The fretboard shifts up to fret 5 and marks the position changes.
- Exercise: scale with i-m and m-a, from 60 to 80 bpm in eighth notes (+4 per clean round).
- Detection: a gap greater than 1.5 times the expected interval counts as a cut.
- Validation: two octaves of C major at 80 bpm, ≥ 95 % and no cuts.

**9. Studies and expression.** Volume meter with calibrated p and f zones; vibrato indicator.
- Exercises: the same phrase in p and f, a 4-bar crescendo; a study by Carulli (op. 241), Aguado or Sor.
- Detection: RMS (f ≥ 6 dB above p), pitch oscillation, spectral centroid (indicative).
- Validation: complete study ≥ 85 % with both dynamics clearly differentiated.

**10. First complete piece.** "Lágrima", Tárrega's Study in E minor or the first part of the anonymous Romance. Sections of 4 bars with a loop at 50–100 %.
- Each section ≥ 90 % before joining them. Performed without a score; in expert mode, without the fretboard. The performance is recorded.
- Validation: played from memory at the target tempo, ≥ 85 % and without stopping.
- Unlocks importing your own songs.

## Agreed adjustments to the original document
- **Lesson 5:** no extra points per string; pitch alone is not enough to know which string was played.
- **Lesson 6:** strings overlap, so monophonic detection is not enough. Already solved in `note-estimator.ts`.
- **Lesson 7:** in addition to ≥ 80 % similarity, the requested chord must beat the other candidates (E minor and E major differ by one note).
- **Even volume:** measured between the 10th and 90th percentiles, so a single stray note does not fail the exercise.
