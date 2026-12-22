// Which theme plays when, for each day: [second, theme or null for silence, level, opening hit]. Silence is placed right before the great blows.
// Themes are made by compose.py, hits by hits.py; sound.js crossfades them, all in the same key.
export const SCORE = {
  1: [[0, "grief", 0.85], [6.9, "divine", 0.9], [18.3, "cosmic", 1, "braam"], [39, "divine", 0.8]],
  2: [[0, "dread", 0.7, "conch"], [2.8, "divine", 0.6], [9.8, "dread", 0.9], [11.8, "war", 1, "conch"], [14.3, null], [14.9, "fury", 1, "braam"], [18.6, "war", 0.8]],
  3: [[0, "war", 0.95], [6.3, "dread", 0.8], [10.7, null], [11, "cosmic", 1, "conch"], [17.8, "divine", 0.9]],
  4: [[0, "war", 0.95, "conch"], [4.3, null], [4.65, "fury", 1, "braam"], [10.2, "war", 0.7], [13.8, "fury", 0.8]],
  5: [[0, "dread", 0.8], [10.2, null], [10.6, "fury", 0.95, "volley"], [13, null], [13.6, "fury", 1], [18.2, "war", 0.9]],
  6: [[0, "night", 1], [10.9, "divine", 0.6]],
  7: [[0, "dread", 0.8, "conch"], [6.2, "war", 0.95], [10.4, null], [11, "fury", 1, "braam"], [16.8, "war", 0.8]],
  8: [[0, "war", 0.95], [7.3, "dread", 0.7], [11.6, "fury", 0.95, "conch"], [15, null], [15.7, "fury", 1, "braam"], [18.8, "war", 0.7]],
  9: [[0, "night", 1], [3.2, "grief", 0.9], [18, "divine", 0.8]],
  10: [[0, "fury", 0.85], [3.4, "grief", 0.9], [8.2, null], [10.8, "grief", 1]],
  11: [[0, "dread", 0.9, "conch"], [4.2, "war", 0.6], [8.8, "war", 1], [11.8, null], [12.3, "fury", 1, "braam"], [17, "war", 0.8]],
  12: [[0, "fury", 0.85], [4.1, "dread", 1], [8.2, null], [8.8, "divine", 1]],
  13: [[0, "war", 1], [4.6, "fury", 1], [9.2, "dread", 0.8], [13.6, "grief", 0.75], [19.3, null], [19.9, "fury", 1, "braam"], [22.6, "grief", 1]],
  14: [[0, "dread", 0.85], [7.4, "war", 1], [8.9, "grief", 0.75], [12.5, null], [13, "glory", 0.75, "conch"], [16.6, "war", 1], [18.8, null], [19.6, "glory", 0.95, "braam"]],
  15: [[0, "grief", 0.95], [8.4, "divine", 0.6], [15, "dread", 0.9], [17.2, "fury", 0.95], [19.5, null], [20.9, "cosmic", 1, "braam"]],
  16: [[0, "night", 1], [5.6, "divine", 0.7], [10.8, "dread", 0.9], [14, "war", 1, "conch"], [18.5, null], [19, "fury", 1, "braam"], [22.5, "war", 0.8]],
  17: [[0, "war", 1, "conch"], [5.8, null], [6.5, "fury", 1, "braam"], [8.5, "grief", 0.9], [16.2, "dread", 0.8], [21.9, null], [24, "grief", 1]],
  18: [[0, "dread", 0.85], [7.8, "fury", 1], [13.6, null], [17.4, "glory", 0.85]],
};
