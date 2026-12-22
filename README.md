# Kurukshetra 3D

The eighteen days of the Mahabharata war as one continuous film in the browser. One camera flies from day to day across a single battlefield, the heroes speak Sanskrit, and the captions are in English.

## What is in it

- **18 scenes for 18 days**, from the Gita and the Vishwaroopam to the last mace duel.
- **Acted voices:** every character has his own voice, with pauses, breaths, grief and rage directed line by line.
- **An original score:** eight themes with nagada, dhol, choir, brass, bansuri and sarangi. All share one key, so they melt into each other, and the music falls silent before the great blows.
- **Battle sounds:** bowstrings, arrows in flight, steel, and a different blast for lightning, water, fire and astra.
- **Phones and tablets:** the picture, captions and crowd size adapt to the screen.

## Run it

```
cd viewer
npm install
npm run dev
```

Then open http://localhost:5180. Add `/#7` to the address to start at day 7. Space pauses, and the left and right arrow keys change the day.

## Where things are

| Folder | What it holds |
|---|---|
| `viewer/days/` | the film: camera, stage, crowds, weather, sound |
| `viewer/days/scenes/` | one file per day |
| `viewer/days/voices/` | the recorded lines and the scripts that act them (`record.py`, `acting.py`) |
| `viewer/days/score/` | the music, the battle sounds and the scripts that compose them |
| `models/` | finished models and the Blender and Python scripts that make them |
| `assets/` | concept art |

`viewer/days/SHOTLIST.md` is the camera plan for each day, and `viewer/days/README.md` explains how to write a scene.

## Put it online

Import the repository in Vercel and deploy. `vercel.json` already holds the build settings, and no environment variables are needed.

## Licence

Released under the [MIT License](LICENSE).

---

This project was made for testing Claude Opus 5.6.
