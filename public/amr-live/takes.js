// What Amr plays from sheets that show the whole of him, head and all: whatever he does sitting, climbing or
// flying, or with something in his hands. A sheet holds eight pictures or more (takes/<sheet>.webp), and
// takes/sheets.json says where each one is and where it stands.
import { moves, loopsFrom, keepsAt } from './moves.js?v=fb-portrait-14';

// Each beat: sheet#picture, milliseconds until the next beat, and how many of them it takes to melt into it.
// One that begins with its milliseconds is a beat of his own body, as in acts.js. Only words that are the same for
// both sides can stand there, because the whole movement is turned round for a page on his other side.
const frames = (sheet, cells, time = 50) => cells.map(n => sheet + '#' + n + ' ' + time + ' 0');
const outOfPocket = frames('pocket', [1, 2, 4, 5, 7]);
const intoPocket = frames('pocket', [8, 6, 4, 3, 1]);
const lift = frames('fb-two', [3, 5, 7, 8]);
const lower = frames('fb-two', [18, 19, 21, 22]);
const raiseHands = frames('applause', [1, 2, 3, 4, 5, 6, 7, 8]);
// Show the gesture once, then let the speaking face follow the rest of the sentence.
const conversation = ['460 low front', '1250 open smile', '1100 soft front'];
export const takes = {
  'say-two': [...lift, 'voice#1 540 0', ...lower, ...outOfPocket, ...conversation],
  'say-three': [...lift, 'voice#2 200 0', 'voice#3 190 0', 'voice#4 200 0', ...lower, ...outOfPocket, ...conversation],
  'say-point': [...frames('fb-point-left', [3, 6, 8, 9, 10, 12]), 'fb-point-left#14 360 0', ...frames('fb-point-left', [16, 18, 19, 20, 21, 22, 23]), ...outOfPocket, ...conversation],
  // On the left, use his opposite pointing gesture so the suit and face stay on the same side.
  // The arm reaches full extension later on this side. Follow the entire release back down to his hip.
  'say-point-right': [...outOfPocket, ...frames('fb-point-right', [3, 6, 8, 9, 10, 11, 12, 14, 16]), 'fb-point-right#17 260 0', ...frames('fb-point-right', [18, 19, 20, 21, 22, 23]), 'pocket#7 75 0', ...conversation],
  'say-clap': [...outOfPocket, ...raiseHands, ...frames('voice', [5, 6, 7, 8, 6, 7, 8, 5], 95), ...[...raiseHands].reverse(), ...conversation],
  // Four independent rows: blink, left, right, down. The viewer selects the row.
  attention: Array.from({ length: 24 }, (_, i) => `fb-attention#${i + 1} 55 0`),
  "fb-hello": ["fb-hello#1 90 0","fb-hello#2 63 0","fb-hello#3 55 0","fb-hello#4 55 0","fb-hello#5 55 0","fb-hello#6 55 0","fb-hello#7 55 0","fb-hello#8 55 0","fb-hello#9 55 0","fb-hello#10 55 0","fb-hello#11 55 0","fb-hello#12 55 0","fb-hello#13 55 0","fb-hello#14 55 0","fb-hello#15 55 0","fb-hello#16 55 0","fb-hello#17 55 0","fb-hello#18 55 0","fb-hello#19 55 0","fb-hello#20 55 0","fb-hello#21 55 0","fb-hello#22 55 0","fb-hello#23 70 0","fb-hello#24 120 0"],
  "fb-welcome-back": ["fb-welcome-back#1 90 0","fb-welcome-back#2 72 0","fb-welcome-back#3 64 0","fb-welcome-back#4 64 0","fb-welcome-back#5 64 0","fb-welcome-back#6 64 0","fb-welcome-back#7 64 0","fb-welcome-back#8 64 0","fb-welcome-back#9 64 0","fb-welcome-back#10 64 0","fb-welcome-back#11 64 0","fb-welcome-back#12 64 0","fb-welcome-back#13 64 0","fb-welcome-back#14 64 0","fb-welcome-back#15 64 0","fb-welcome-back#16 64 0","fb-welcome-back#17 64 0","fb-welcome-back#18 64 0","fb-welcome-back#19 64 0","fb-welcome-back#20 64 0","fb-welcome-back#21 64 0","fb-welcome-back#22 64 0","fb-welcome-back#23 79 0","fb-welcome-back#24 120 0"],
  "fb-come-in": ["fb-come-in#1 90 0","fb-come-in#2 72 0","fb-come-in#3 64 0","fb-come-in#4 64 0","fb-come-in#5 64 0","fb-come-in#6 64 0","fb-come-in#7 64 0","fb-come-in#8 64 0","fb-come-in#9 64 0","fb-come-in#10 64 0","fb-come-in#11 64 0","fb-come-in#12 64 0","fb-come-in#13 64 0","fb-come-in#14 64 0","fb-come-in#15 64 0","fb-come-in#16 64 0","fb-come-in#17 64 0","fb-come-in#18 64 0","fb-come-in#19 64 0","fb-come-in#20 64 0","fb-come-in#21 64 0","fb-come-in#22 64 0","fb-come-in#23 79 0","fb-come-in#24 120 0"],
  "fb-ready": ["fb-ready#1 90 0","fb-ready#2 85 0","fb-ready#3 77 0","fb-ready#4 77 0","fb-ready#5 77 0","fb-ready#6 77 0","fb-ready#7 77 0","fb-ready#8 77 0","fb-ready#9 77 0","fb-ready#10 77 0","fb-ready#11 77 0","fb-ready#12 77 0","fb-ready#13 77 0","fb-ready#14 77 0","fb-ready#15 77 0","fb-ready#16 77 0","fb-ready#17 77 0","fb-ready#18 77 0","fb-ready#19 77 0","fb-ready#20 77 0","fb-ready#21 77 0","fb-ready#22 77 0","fb-ready#23 92 0","fb-ready#24 120 0"],
  "fb-glance": ["fb-glance#1 90 0","fb-glance#2 85 0","fb-glance#3 77 0","fb-glance#4 77 0","fb-glance#5 77 0","fb-glance#6 77 0","fb-glance#7 77 0","fb-glance#8 77 0","fb-glance#9 77 0","fb-glance#10 77 0","fb-glance#11 77 0","fb-glance#12 77 0","fb-glance#13 77 0","fb-glance#14 77 0","fb-glance#15 77 0","fb-glance#16 77 0","fb-glance#17 77 0","fb-glance#18 77 0","fb-glance#19 77 0","fb-glance#20 77 0","fb-glance#21 77 0","fb-glance#22 77 0","fb-glance#23 92 0","fb-glance#24 120 0"],
  "fb-coffee": ["fb-coffee#1 90 0","fb-coffee#2 85 0","fb-coffee#3 77 0","fb-coffee#4 77 0","fb-coffee#5 77 0","fb-coffee#6 77 0","fb-coffee#7 77 0","fb-coffee#8 77 0","fb-coffee#9 77 0","fb-coffee#10 77 0","fb-coffee#11 77 0","fb-coffee#12 77 0","fb-coffee#13 77 0","fb-coffee#14 77 0","fb-coffee#15 77 0","fb-coffee#16 77 0","fb-coffee#17 77 0","fb-coffee#18 77 0","fb-coffee#19 77 0","fb-coffee#20 77 0","fb-coffee#21 77 0","fb-coffee#22 77 0","fb-coffee#23 92 0","fb-coffee#24 120 0"],
  "fb-easy": ["fb-easy#1 90 0","fb-easy#2 85 0","fb-easy#3 77 0","fb-easy#4 77 0","fb-easy#5 77 0","fb-easy#6 77 0","fb-easy#7 77 0","fb-easy#8 77 0","fb-easy#9 77 0","fb-easy#10 77 0","fb-easy#11 77 0","fb-easy#12 77 0","fb-easy#13 77 0","fb-easy#14 77 0","fb-easy#15 77 0","fb-easy#16 77 0","fb-easy#17 77 0","fb-easy#18 77 0","fb-easy#19 77 0","fb-easy#20 77 0","fb-easy#21 77 0","fb-easy#22 77 0","fb-easy#23 92 0","fb-easy#24 120 0"],
  "fb-eyes-up": ["fb-eyes-up#1 90 0","fb-eyes-up#2 85 0","fb-eyes-up#3 77 0","fb-eyes-up#4 77 0","fb-eyes-up#5 77 0","fb-eyes-up#6 77 0","fb-eyes-up#7 77 0","fb-eyes-up#8 77 0","fb-eyes-up#9 77 0","fb-eyes-up#10 77 0","fb-eyes-up#11 77 0","fb-eyes-up#12 77 0","fb-eyes-up#13 77 0","fb-eyes-up#14 77 0","fb-eyes-up#15 77 0","fb-eyes-up#16 77 0","fb-eyes-up#17 77 0","fb-eyes-up#18 77 0","fb-eyes-up#19 77 0","fb-eyes-up#20 77 0","fb-eyes-up#21 77 0","fb-eyes-up#22 77 0","fb-eyes-up#23 92 0","fb-eyes-up#24 120 0"],
  "fb-present-left": ["fb-present-left#1 90 0","fb-present-left#2 72 0","fb-present-left#3 64 0","fb-present-left#4 64 0","fb-present-left#5 64 0","fb-present-left#6 64 0","fb-present-left#7 64 0","fb-present-left#8 64 0","fb-present-left#9 64 0","fb-present-left#10 64 0","fb-present-left#11 64 0","fb-present-left#12 64 0","fb-present-left#13 64 0","fb-present-left#14 64 0","fb-present-left#15 64 0","fb-present-left#16 64 0","fb-present-left#17 160 0","fb-present-left#18 64 0","fb-present-left#19 64 0","fb-present-left#20 64 0","fb-present-left#21 64 0","fb-present-left#22 64 0","fb-present-left#23 79 0","fb-present-left#24 120 0"],
  "fb-point-up-left": ["fb-point-up-left#1 90 0","fb-point-up-left#2 72 0","fb-point-up-left#3 64 0","fb-point-up-left#4 64 0","fb-point-up-left#5 64 0","fb-point-up-left#6 64 0","fb-point-up-left#7 64 0","fb-point-up-left#8 64 0","fb-point-up-left#9 64 0","fb-point-up-left#10 64 0","fb-point-up-left#11 64 0","fb-point-up-left#12 64 0","fb-point-up-left#13 64 0","fb-point-up-left#14 64 0","fb-point-up-left#15 64 0","fb-point-up-left#16 64 0","fb-point-up-left#17 160 0","fb-point-up-left#18 64 0","fb-point-up-left#19 64 0","fb-point-up-left#20 64 0","fb-point-up-left#21 64 0","fb-point-up-left#22 64 0","fb-point-up-left#23 79 0","fb-point-up-left#24 120 0"],
  "fb-point-down-left": ["fb-point-down-left#1 90 0","fb-point-down-left#2 72 0","fb-point-down-left#3 64 0","fb-point-down-left#4 64 0","fb-point-down-left#5 64 0","fb-point-down-left#6 64 0","fb-point-down-left#7 64 0","fb-point-down-left#8 64 0","fb-point-down-left#9 64 0","fb-point-down-left#10 64 0","fb-point-down-left#11 64 0","fb-point-down-left#12 64 0","fb-point-down-left#13 64 0","fb-point-down-left#14 64 0","fb-point-down-left#15 64 0","fb-point-down-left#16 64 0","fb-point-down-left#17 160 0","fb-point-down-left#18 64 0","fb-point-down-left#19 64 0","fb-point-down-left#20 64 0","fb-point-down-left#21 64 0","fb-point-down-left#22 64 0","fb-point-down-left#23 79 0","fb-point-down-left#24 120 0"],
  "fb-point-left": ["fb-point-left#1 90 0","fb-point-left#2 63 0","fb-point-left#3 55 0","fb-point-left#4 55 0","fb-point-left#5 55 0","fb-point-left#6 55 0","fb-point-left#7 55 0","fb-point-left#8 55 0","fb-point-left#9 55 0","fb-point-left#10 55 0","fb-point-left#11 55 0","fb-point-left#12 55 0","fb-point-left#13 55 0","fb-point-left#14 55 0","fb-point-left#15 55 0","fb-point-left#16 55 0","fb-point-left#17 160 0","fb-point-left#18 55 0","fb-point-left#19 55 0","fb-point-left#20 55 0","fb-point-left#21 55 0","fb-point-left#22 55 0","fb-point-left#23 70 0","fb-point-left#24 120 0"],
  "fb-present-right": ["fb-present-right#1 90 0","fb-present-right#2 72 0","fb-present-right#3 64 0","fb-present-right#4 64 0","fb-present-right#5 64 0","fb-present-right#6 64 0","fb-present-right#7 64 0","fb-present-right#8 64 0","fb-present-right#9 64 0","fb-present-right#10 64 0","fb-present-right#11 64 0","fb-present-right#12 64 0","fb-present-right#13 64 0","fb-present-right#14 64 0","fb-present-right#15 64 0","fb-present-right#16 64 0","fb-present-right#17 160 0","fb-present-right#18 64 0","fb-present-right#19 64 0","fb-present-right#20 64 0","fb-present-right#21 64 0","fb-present-right#22 64 0","fb-present-right#23 79 0","fb-present-right#24 120 0"],
  "fb-point-up-right": ["fb-point-up-right#1 90 0","fb-point-up-right#2 72 0","fb-point-up-right#3 64 0","fb-point-up-right#4 64 0","fb-point-up-right#5 64 0","fb-point-up-right#6 64 0","fb-point-up-right#7 64 0","fb-point-up-right#8 64 0","fb-point-up-right#9 64 0","fb-point-up-right#10 64 0","fb-point-up-right#11 64 0","fb-point-up-right#12 78 0","fb-point-up-right#13 78 0","fb-point-up-right#14 64 0","fb-point-up-right#15 64 0","fb-point-up-right#16 64 0","fb-point-up-right#17 160 0","fb-point-up-right#18 64 0","fb-point-up-right#19 64 0","fb-point-up-right#20 64 0","fb-point-up-right#21 64 0","fb-point-up-right#22 64 0","fb-point-up-right#23 79 0","fb-point-up-right#24 120 0"],
  "fb-point-down-right": ["fb-point-down-right#1 90 0","fb-point-down-right#2 72 0","fb-point-down-right#3 64 0","fb-point-down-right#4 64 0","fb-point-down-right#5 64 0","fb-point-down-right#6 64 0","fb-point-down-right#7 64 0","fb-point-down-right#8 64 0","fb-point-down-right#9 64 0","fb-point-down-right#10 64 0","fb-point-down-right#11 64 0","fb-point-down-right#12 64 0","fb-point-down-right#13 64 0","fb-point-down-right#14 160 0","fb-point-down-right#15 64 0","fb-point-down-right#16 64 0","fb-point-down-right#17 64 0","fb-point-down-right#18 64 0","fb-point-down-right#19 64 0","fb-point-down-right#20 64 0","fb-point-down-right#21 64 0","fb-point-down-right#22 64 0","fb-point-down-right#23 79 0","fb-point-down-right#24 120 0"],
  "fb-point-right": ["fb-point-right#1 90 0","fb-point-right#2 63 0","fb-point-right#3 55 0","fb-point-right#4 55 0","fb-point-right#5 55 0","fb-point-right#6 55 0","fb-point-right#7 55 0","fb-point-right#8 55 0","fb-point-right#9 55 0","fb-point-right#10 55 0","fb-point-right#11 55 0","fb-point-right#12 78 0","fb-point-right#13 78 0","fb-point-right#14 55 0","fb-point-right#15 55 0","fb-point-right#16 55 0","fb-point-right#17 160 0","fb-point-right#18 55 0","fb-point-right#19 55 0","fb-point-right#20 55 0","fb-point-right#21 55 0","fb-point-right#22 55 0","fb-point-right#23 70 0","fb-point-right#24 120 0"],
  "fb-search": ["fb-search#1 90 0","fb-search#2 85 0","fb-search#3 77 0","fb-search#4 77 0","fb-search#5 77 0","fb-search#6 77 0","fb-search#7 77 0","fb-search#8 77 0","fb-search#9 77 0","fb-search#10 77 0","fb-search#11 77 0","fb-search#12 77 0","fb-search#13 77 0","fb-search#14 77 0","fb-search#15 77 0","fb-search#16 77 0","fb-search#17 77 0","fb-search#18 77 0","fb-search#19 77 0","fb-search#20 77 0","fb-search#21 77 0","fb-search#22 77 0","fb-search#23 92 0","fb-search#24 120 0"],
  "fb-no-results": ["fb-no-results#1 90 0","fb-no-results#2 85 0","fb-no-results#3 77 0","fb-no-results#4 77 0","fb-no-results#5 77 0","fb-no-results#6 77 0","fb-no-results#7 77 0","fb-no-results#8 77 0","fb-no-results#9 77 0","fb-no-results#10 77 0","fb-no-results#11 77 0","fb-no-results#12 77 0","fb-no-results#13 77 0","fb-no-results#14 77 0","fb-no-results#15 77 0","fb-no-results#16 77 0","fb-no-results#17 77 0","fb-no-results#18 77 0","fb-no-results#19 77 0","fb-no-results#20 77 0","fb-no-results#21 77 0","fb-no-results#22 77 0","fb-no-results#23 92 0","fb-no-results#24 120 0"],
  "fb-compare": ["fb-compare#1 90 0","fb-compare#2 85 0","fb-compare#3 77 0","fb-compare#4 77 0","fb-compare#5 77 0","fb-compare#6 77 0","fb-compare#7 77 0","fb-compare#8 77 0","fb-compare#9 77 0","fb-compare#10 77 0","fb-compare#11 77 0","fb-compare#12 77 0","fb-compare#13 77 0","fb-compare#14 77 0","fb-compare#15 77 0","fb-compare#16 77 0","fb-compare#17 77 0","fb-compare#18 77 0","fb-compare#19 77 0","fb-compare#20 77 0","fb-compare#21 77 0","fb-compare#22 77 0","fb-compare#23 92 0","fb-compare#24 120 0"],
  "fb-clue": ["fb-clue#1 90 0","fb-clue#2 63 0","fb-clue#3 55 0","fb-clue#4 55 0","fb-clue#5 55 0","fb-clue#6 55 0","fb-clue#7 55 0","fb-clue#8 55 0","fb-clue#9 55 0","fb-clue#10 55 0","fb-clue#11 55 0","fb-clue#12 55 0","fb-clue#13 55 0","fb-clue#14 55 0","fb-clue#15 55 0","fb-clue#16 55 0","fb-clue#17 160 0","fb-clue#18 55 0","fb-clue#19 55 0","fb-clue#20 55 0","fb-clue#21 55 0","fb-clue#22 55 0","fb-clue#23 70 0","fb-clue#24 120 0"],
  "fb-detail": ["fb-detail#1 90 0","fb-detail#2 72 0","fb-detail#3 64 0","fb-detail#4 64 0","fb-detail#5 64 0","fb-detail#6 64 0","fb-detail#7 64 0","fb-detail#8 64 0","fb-detail#9 64 0","fb-detail#10 64 0","fb-detail#11 64 0","fb-detail#12 64 0","fb-detail#13 64 0","fb-detail#14 64 0","fb-detail#15 64 0","fb-detail#16 64 0","fb-detail#17 64 0","fb-detail#18 64 0","fb-detail#19 64 0","fb-detail#20 64 0","fb-detail#21 64 0","fb-detail#22 64 0","fb-detail#23 79 0","fb-detail#24 120 0"],
  "fb-two": ["fb-two#1 90 0","fb-two#2 63 0","fb-two#3 55 0","fb-two#4 55 0","fb-two#5 55 0","fb-two#6 55 0","fb-two#7 55 0","fb-two#8 55 0","fb-two#9 55 0","fb-two#10 55 0","fb-two#11 55 0","fb-two#12 55 0","fb-two#13 160 0","fb-two#14 55 0","fb-two#15 55 0","fb-two#16 55 0","fb-two#17 55 0","fb-two#18 55 0","fb-two#19 55 0","fb-two#20 55 0","fb-two#21 55 0","fb-two#22 55 0","fb-two#23 70 0","fb-two#24 120 0"],
  "fb-map": ["fb-map#1 90 0","fb-map#2 85 0","fb-map#3 77 0","fb-map#4 77 0","fb-map#5 77 0","fb-map#6 77 0","fb-map#7 77 0","fb-map#8 77 0","fb-map#9 77 0","fb-map#10 77 0","fb-map#11 77 0","fb-map#12 77 0","fb-map#13 77 0","fb-map#14 77 0","fb-map#15 77 0","fb-map#16 77 0","fb-map#17 77 0","fb-map#18 77 0","fb-map#19 77 0","fb-map#20 77 0","fb-map#21 77 0","fb-map#22 77 0","fb-map#23 92 0","fb-map#24 120 0"],
  "fb-reflect": ["fb-reflect#1 90 0","fb-reflect#2 85 0","fb-reflect#3 77 0","fb-reflect#4 77 0","fb-reflect#5 77 0","fb-reflect#6 77 0","fb-reflect#7 77 0","fb-reflect#8 77 0","fb-reflect#9 77 0","fb-reflect#10 77 0","fb-reflect#11 77 0","fb-reflect#12 77 0","fb-reflect#13 77 0","fb-reflect#14 77 0","fb-reflect#15 77 0","fb-reflect#16 77 0","fb-reflect#17 77 0","fb-reflect#18 77 0","fb-reflect#19 77 0","fb-reflect#20 77 0","fb-reflect#21 77 0","fb-reflect#22 77 0","fb-reflect#23 92 0","fb-reflect#24 120 0"],
  "fb-read": ["fb-read#1 90 0","fb-read#2 85 0","fb-read#3 77 0","fb-read#4 77 0","fb-read#5 77 0","fb-read#6 77 0","fb-read#7 77 0","fb-read#8 77 0","fb-read#9 77 0","fb-read#10 77 0","fb-read#11 77 0","fb-read#12 77 0","fb-read#13 77 0","fb-read#14 77 0","fb-read#15 77 0","fb-read#16 77 0","fb-read#17 77 0","fb-read#18 77 0","fb-read#19 77 0","fb-read#20 77 0","fb-read#21 77 0","fb-read#22 77 0","fb-read#23 92 0","fb-read#24 120 0"],
  "fb-hush": ["fb-hush#1 90 0","fb-hush#2 85 0","fb-hush#3 77 0","fb-hush#4 77 0","fb-hush#5 77 0","fb-hush#6 77 0","fb-hush#7 77 0","fb-hush#8 77 0","fb-hush#9 77 0","fb-hush#10 77 0","fb-hush#11 77 0","fb-hush#12 77 0","fb-hush#13 77 0","fb-hush#14 77 0","fb-hush#15 195 0","fb-hush#16 77 0","fb-hush#17 77 0","fb-hush#18 77 0","fb-hush#19 77 0","fb-hush#20 77 0","fb-hush#21 77 0","fb-hush#22 77 0","fb-hush#23 92 0","fb-hush#24 120 0"],
  "fb-halfway": ["fb-halfway#1 90 0","fb-halfway#2 85 0","fb-halfway#3 77 0","fb-halfway#4 77 0","fb-halfway#5 77 0","fb-halfway#6 77 0","fb-halfway#7 77 0","fb-halfway#8 77 0","fb-halfway#9 77 0","fb-halfway#10 77 0","fb-halfway#11 77 0","fb-halfway#12 77 0","fb-halfway#13 77 0","fb-halfway#14 77 0","fb-halfway#15 77 0","fb-halfway#16 77 0","fb-halfway#17 77 0","fb-halfway#18 77 0","fb-halfway#19 77 0","fb-halfway#20 77 0","fb-halfway#21 77 0","fb-halfway#22 77 0","fb-halfway#23 92 0","fb-halfway#24 120 0"],
  "fb-reread": ["fb-reread#1 90 0","fb-reread#2 85 0","fb-reread#3 77 0","fb-reread#4 77 0","fb-reread#5 77 0","fb-reread#6 77 0","fb-reread#7 77 0","fb-reread#8 77 0","fb-reread#9 77 0","fb-reread#10 77 0","fb-reread#11 77 0","fb-reread#12 77 0","fb-reread#13 77 0","fb-reread#14 77 0","fb-reread#15 77 0","fb-reread#16 77 0","fb-reread#17 77 0","fb-reread#18 77 0","fb-reread#19 77 0","fb-reread#20 77 0","fb-reread#21 77 0","fb-reread#22 77 0","fb-reread#23 92 0","fb-reread#24 120 0"],
  "fb-save": ["fb-save#1 90 0","fb-save#2 85 0","fb-save#3 77 0","fb-save#4 77 0","fb-save#5 77 0","fb-save#6 77 0","fb-save#7 77 0","fb-save#8 77 0","fb-save#9 77 0","fb-save#10 77 0","fb-save#11 77 0","fb-save#12 77 0","fb-save#13 77 0","fb-save#14 77 0","fb-save#15 77 0","fb-save#16 77 0","fb-save#17 77 0","fb-save#18 77 0","fb-save#19 77 0","fb-save#20 77 0","fb-save#21 77 0","fb-save#22 77 0","fb-save#23 92 0","fb-save#24 120 0"],
  "fb-library": ["fb-library#1 90 0","fb-library#2 85 0","fb-library#3 77 0","fb-library#4 77 0","fb-library#5 77 0","fb-library#6 77 0","fb-library#7 77 0","fb-library#8 77 0","fb-library#9 77 0","fb-library#10 77 0","fb-library#11 77 0","fb-library#12 77 0","fb-library#13 77 0","fb-library#14 77 0","fb-library#15 77 0","fb-library#16 77 0","fb-library#17 77 0","fb-library#18 77 0","fb-library#19 77 0","fb-library#20 77 0","fb-library#21 77 0","fb-library#22 77 0","fb-library#23 92 0","fb-library#24 120 0"],
  "fb-resume": ["fb-resume#1 90 0","fb-resume#2 85 0","fb-resume#3 77 0","fb-resume#4 77 0","fb-resume#5 77 0","fb-resume#6 77 0","fb-resume#7 77 0","fb-resume#8 77 0","fb-resume#9 77 0","fb-resume#10 77 0","fb-resume#11 77 0","fb-resume#12 77 0","fb-resume#13 77 0","fb-resume#14 77 0","fb-resume#15 77 0","fb-resume#16 77 0","fb-resume#17 77 0","fb-resume#18 77 0","fb-resume#19 77 0","fb-resume#20 77 0","fb-resume#21 77 0","fb-resume#22 77 0","fb-resume#23 92 0","fb-resume#24 120 0"],
  "fb-finished": ["fb-finished#1 54 0","fb-finished#2 54 0","fb-finished#3 54 0","fb-finished#4 54 0","fb-finished#5 54 0","fb-finished#6 54 0","fb-finished#7 54 0","fb-finished#8 54 0","fb-finished#9 54 0","fb-finished#10 54 0","fb-finished#11 54 0","fb-finished#12 54 0","fb-finished#13 54 0","fb-finished#14 54 0","fb-finished#15 54 0","fb-finished#16 54 0","fb-finished#17 54 0","fb-finished#18 54 0","fb-finished#19 54 0","fb-finished#20 54 0","fb-finished#21 54 0","fb-finished#22 54 0","fb-finished#23 54 0","fb-finished#24 54 0"],
  "fb-host": ["fb-host#1 90 0","fb-host#2 72 0","fb-host#3 64 0","fb-host#4 64 0","fb-host#5 64 0","fb-host#6 64 0","fb-host#7 64 0","fb-host#8 64 0","fb-host#9 64 0","fb-host#10 64 0","fb-host#11 64 0","fb-host#12 64 0","fb-host#13 64 0","fb-host#14 64 0","fb-host#15 64 0","fb-host#16 64 0","fb-host#17 64 0","fb-host#18 64 0","fb-host#19 64 0","fb-host#20 64 0","fb-host#21 64 0","fb-host#22 64 0","fb-host#23 79 0","fb-host#24 120 0"],
  "fb-guest": ["fb-guest#1 90 0","fb-guest#2 72 0","fb-guest#3 64 0","fb-guest#4 64 0","fb-guest#5 64 0","fb-guest#6 64 0","fb-guest#7 64 0","fb-guest#8 64 0","fb-guest#9 64 0","fb-guest#10 64 0","fb-guest#11 64 0","fb-guest#12 64 0","fb-guest#13 64 0","fb-guest#14 64 0","fb-guest#15 64 0","fb-guest#16 64 0","fb-guest#17 160 0","fb-guest#18 64 0","fb-guest#19 64 0","fb-guest#20 64 0","fb-guest#21 64 0","fb-guest#22 64 0","fb-guest#23 79 0","fb-guest#24 120 0"],
  "fb-listen": ["fb-listen#1 90 0","fb-listen#2 85 0","fb-listen#3 77 0","fb-listen#4 77 0","fb-listen#5 77 0","fb-listen#6 77 0","fb-listen#7 77 0","fb-listen#8 77 0","fb-listen#9 77 0","fb-listen#10 77 0","fb-listen#11 77 0","fb-listen#12 77 0","fb-listen#13 77 0","fb-listen#14 77 0","fb-listen#15 77 0","fb-listen#16 77 0","fb-listen#17 77 0","fb-listen#18 77 0","fb-listen#19 77 0","fb-listen#20 77 0","fb-listen#21 77 0","fb-listen#22 77 0","fb-listen#23 92 0","fb-listen#24 120 0"],
  "fb-tune": ["fb-tune#1 90 0","fb-tune#2 85 0","fb-tune#3 77 0","fb-tune#4 77 0","fb-tune#5 77 0","fb-tune#6 77 0","fb-tune#7 77 0","fb-tune#8 77 0","fb-tune#9 77 0","fb-tune#10 77 0","fb-tune#11 77 0","fb-tune#12 77 0","fb-tune#13 77 0","fb-tune#14 77 0","fb-tune#15 77 0","fb-tune#16 77 0","fb-tune#17 77 0","fb-tune#18 77 0","fb-tune#19 77 0","fb-tune#20 77 0","fb-tune#21 77 0","fb-tune#22 77 0","fb-tune#23 92 0","fb-tune#24 120 0"],
  "fb-immersed": ["fb-immersed#1 90 0","fb-immersed#2 85 0","fb-immersed#3 77 0","fb-immersed#4 77 0","fb-immersed#5 77 0","fb-immersed#6 77 0","fb-immersed#7 77 0","fb-immersed#8 77 0","fb-immersed#9 77 0","fb-immersed#10 77 0","fb-immersed#11 77 0","fb-immersed#12 77 0","fb-immersed#13 98 0","fb-immersed#14 77 0","fb-immersed#15 77 0","fb-immersed#16 77 0","fb-immersed#17 77 0","fb-immersed#18 77 0","fb-immersed#19 77 0","fb-immersed#20 77 0","fb-immersed#21 77 0","fb-immersed#22 77 0","fb-immersed#23 92 0","fb-immersed#24 120 0"],
  "fb-pause": ["fb-pause#1 90 0","fb-pause#2 85 0","fb-pause#3 77 0","fb-pause#4 77 0","fb-pause#5 77 0","fb-pause#6 77 0","fb-pause#7 77 0","fb-pause#8 77 0","fb-pause#9 77 0","fb-pause#10 77 0","fb-pause#11 77 0","fb-pause#12 77 0","fb-pause#13 77 0","fb-pause#14 77 0","fb-pause#15 77 0","fb-pause#16 77 0","fb-pause#17 77 0","fb-pause#18 77 0","fb-pause#19 77 0","fb-pause#20 77 0","fb-pause#21 77 0","fb-pause#22 77 0","fb-pause#23 92 0","fb-pause#24 120 0"],
  "fb-outro": ["fb-outro#1 90 0","fb-outro#2 72 0","fb-outro#3 64 0","fb-outro#4 64 0","fb-outro#5 64 0","fb-outro#6 64 0","fb-outro#7 64 0","fb-outro#8 64 0","fb-outro#9 64 0","fb-outro#10 64 0","fb-outro#11 64 0","fb-outro#12 64 0","fb-outro#13 64 0","fb-outro#14 64 0","fb-outro#15 64 0","fb-outro#16 64 0","fb-outro#17 64 0","fb-outro#18 64 0","fb-outro#19 64 0","fb-outro#20 64 0","fb-outro#21 64 0","fb-outro#22 64 0","fb-outro#23 79 0","fb-outro#24 120 0"],
  "fb-question": ["fb-question#1 90 0","fb-question#2 85 0","fb-question#3 77 0","fb-question#4 77 0","fb-question#5 77 0","fb-question#6 77 0","fb-question#7 77 0","fb-question#8 77 0","fb-question#9 77 0","fb-question#10 77 0","fb-question#11 77 0","fb-question#12 77 0","fb-question#13 77 0","fb-question#14 77 0","fb-question#15 77 0","fb-question#16 77 0","fb-question#17 77 0","fb-question#18 77 0","fb-question#19 77 0","fb-question#20 77 0","fb-question#21 77 0","fb-question#22 77 0","fb-question#23 92 0","fb-question#24 120 0"],
  "fb-note": ["fb-note#1 90 0","fb-note#2 85 0","fb-note#3 77 0","fb-note#4 77 0","fb-note#5 77 0","fb-note#6 77 0","fb-note#7 77 0","fb-note#8 77 0","fb-note#9 77 0","fb-note#10 77 0","fb-note#11 77 0","fb-note#12 77 0","fb-note#13 77 0","fb-note#14 77 0","fb-note#15 77 0","fb-note#16 77 0","fb-note#17 77 0","fb-note#18 77 0","fb-note#19 77 0","fb-note#20 77 0","fb-note#21 77 0","fb-note#22 77 0","fb-note#23 92 0","fb-note#24 120 0"],
  "fb-highlight": ["fb-highlight#1 90 0","fb-highlight#2 72 0","fb-highlight#3 64 0","fb-highlight#4 64 0","fb-highlight#5 64 0","fb-highlight#6 64 0","fb-highlight#7 64 0","fb-highlight#8 64 0","fb-highlight#9 64 0","fb-highlight#10 64 0","fb-highlight#11 64 0","fb-highlight#12 64 0","fb-highlight#13 64 0","fb-highlight#14 64 0","fb-highlight#15 64 0","fb-highlight#16 64 0","fb-highlight#17 160 0","fb-highlight#18 64 0","fb-highlight#19 64 0","fb-highlight#20 64 0","fb-highlight#21 64 0","fb-highlight#22 64 0","fb-highlight#23 79 0","fb-highlight#24 120 0"],
  "fb-quote": ["fb-quote#1 90 0","fb-quote#2 85 0","fb-quote#3 77 0","fb-quote#4 77 0","fb-quote#5 77 0","fb-quote#6 77 0","fb-quote#7 77 0","fb-quote#8 77 0","fb-quote#9 77 0","fb-quote#10 77 0","fb-quote#11 77 0","fb-quote#12 77 0","fb-quote#13 77 0","fb-quote#14 77 0","fb-quote#15 77 0","fb-quote#16 77 0","fb-quote#17 77 0","fb-quote#18 77 0","fb-quote#19 77 0","fb-quote#20 77 0","fb-quote#21 77 0","fb-quote#22 77 0","fb-quote#23 92 0","fb-quote#24 120 0"],
  "fb-pdf": ["fb-pdf#1 90 0","fb-pdf#2 85 0","fb-pdf#3 77 0","fb-pdf#4 77 0","fb-pdf#5 77 0","fb-pdf#6 77 0","fb-pdf#7 77 0","fb-pdf#8 77 0","fb-pdf#9 77 0","fb-pdf#10 77 0","fb-pdf#11 77 0","fb-pdf#12 77 0","fb-pdf#13 77 0","fb-pdf#14 77 0","fb-pdf#15 77 0","fb-pdf#16 77 0","fb-pdf#17 77 0","fb-pdf#18 77 0","fb-pdf#19 77 0","fb-pdf#20 77 0","fb-pdf#21 77 0","fb-pdf#22 77 0","fb-pdf#23 92 0","fb-pdf#24 120 0"],
  "fb-writing": ["fb-writing#1 90 0","fb-writing#2 85 0","fb-writing#3 77 0","fb-writing#4 77 0","fb-writing#5 77 0","fb-writing#6 77 0","fb-writing#7 77 0","fb-writing#8 77 0","fb-writing#9 77 0","fb-writing#10 77 0","fb-writing#11 77 0","fb-writing#12 77 0","fb-writing#13 77 0","fb-writing#14 77 0","fb-writing#15 77 0","fb-writing#16 77 0","fb-writing#17 77 0","fb-writing#18 77 0","fb-writing#19 77 0","fb-writing#20 77 0","fb-writing#21 77 0","fb-writing#22 77 0","fb-writing#23 92 0","fb-writing#24 120 0"],
  "fb-sent": ["fb-sent#1 90 0","fb-sent#2 63 0","fb-sent#3 55 0","fb-sent#4 55 0","fb-sent#5 55 0","fb-sent#6 55 0","fb-sent#7 55 0","fb-sent#8 55 0","fb-sent#9 55 0","fb-sent#10 55 0","fb-sent#11 55 0","fb-sent#12 55 0","fb-sent#13 55 0","fb-sent#14 55 0","fb-sent#15 55 0","fb-sent#16 55 0","fb-sent#17 55 0","fb-sent#18 55 0","fb-sent#19 55 0","fb-sent#20 55 0","fb-sent#21 55 0","fb-sent#22 55 0","fb-sent#23 70 0","fb-sent#24 120 0"],
  "fb-subscribed": ["fb-subscribed#1 90 0","fb-subscribed#2 72 0","fb-subscribed#3 64 0","fb-subscribed#4 64 0","fb-subscribed#5 64 0","fb-subscribed#6 64 0","fb-subscribed#7 64 0","fb-subscribed#8 64 0","fb-subscribed#9 64 0","fb-subscribed#10 64 0","fb-subscribed#11 64 0","fb-subscribed#12 64 0","fb-subscribed#13 64 0","fb-subscribed#14 64 0","fb-subscribed#15 64 0","fb-subscribed#16 64 0","fb-subscribed#17 160 0","fb-subscribed#18 64 0","fb-subscribed#19 64 0","fb-subscribed#20 64 0","fb-subscribed#21 64 0","fb-subscribed#22 64 0","fb-subscribed#23 79 0","fb-subscribed#24 120 0"],
  "fb-confirmed": ["fb-confirmed#1 90 0","fb-confirmed#2 72 0","fb-confirmed#3 64 0","fb-confirmed#4 64 0","fb-confirmed#5 64 0","fb-confirmed#6 64 0","fb-confirmed#7 64 0","fb-confirmed#8 64 0","fb-confirmed#9 64 0","fb-confirmed#10 64 0","fb-confirmed#11 64 0","fb-confirmed#12 64 0","fb-confirmed#13 64 0","fb-confirmed#14 64 0","fb-confirmed#15 64 0","fb-confirmed#16 64 0","fb-confirmed#17 160 0","fb-confirmed#18 64 0","fb-confirmed#19 64 0","fb-confirmed#20 64 0","fb-confirmed#21 64 0","fb-confirmed#22 64 0","fb-confirmed#23 79 0","fb-confirmed#24 120 0"],
  "fb-payments": ["fb-payments#1 90 0","fb-payments#2 85 0","fb-payments#3 77 0","fb-payments#4 77 0","fb-payments#5 77 0","fb-payments#6 77 0","fb-payments#7 77 0","fb-payments#8 77 0","fb-payments#9 77 0","fb-payments#10 77 0","fb-payments#11 77 0","fb-payments#12 77 0","fb-payments#13 77 0","fb-payments#14 77 0","fb-payments#15 77 0","fb-payments#16 77 0","fb-payments#17 77 0","fb-payments#18 77 0","fb-payments#19 77 0","fb-payments#20 77 0","fb-payments#21 77 0","fb-payments#22 77 0","fb-payments#23 92 0","fb-payments#24 120 0"],
  "fb-receipt": ["fb-receipt#1 90 0","fb-receipt#2 85 0","fb-receipt#3 77 0","fb-receipt#4 77 0","fb-receipt#5 77 0","fb-receipt#6 77 0","fb-receipt#7 77 0","fb-receipt#8 77 0","fb-receipt#9 77 0","fb-receipt#10 77 0","fb-receipt#11 77 0","fb-receipt#12 77 0","fb-receipt#13 77 0","fb-receipt#14 77 0","fb-receipt#15 77 0","fb-receipt#16 77 0","fb-receipt#17 77 0","fb-receipt#18 77 0","fb-receipt#19 77 0","fb-receipt#20 77 0","fb-receipt#21 77 0","fb-receipt#22 77 0","fb-receipt#23 92 0","fb-receipt#24 120 0"],
  "fb-bank": ["fb-bank#1 90 0","fb-bank#2 72 0","fb-bank#3 64 0","fb-bank#4 64 0","fb-bank#5 64 0","fb-bank#6 64 0","fb-bank#7 64 0","fb-bank#8 64 0","fb-bank#9 64 0","fb-bank#10 64 0","fb-bank#11 64 0","fb-bank#12 64 0","fb-bank#13 64 0","fb-bank#14 64 0","fb-bank#15 64 0","fb-bank#16 64 0","fb-bank#17 160 0","fb-bank#18 64 0","fb-bank#19 64 0","fb-bank#20 64 0","fb-bank#21 64 0","fb-bank#22 64 0","fb-bank#23 79 0","fb-bank#24 120 0"],
  "fb-savings": ["fb-savings#1 90 0","fb-savings#2 72 0","fb-savings#3 64 0","fb-savings#4 64 0","fb-savings#5 64 0","fb-savings#6 64 0","fb-savings#7 64 0","fb-savings#8 64 0","fb-savings#9 64 0","fb-savings#10 64 0","fb-savings#11 64 0","fb-savings#12 64 0","fb-savings#13 64 0","fb-savings#14 64 0","fb-savings#15 64 0","fb-savings#16 64 0","fb-savings#17 64 0","fb-savings#18 64 0","fb-savings#19 64 0","fb-savings#20 64 0","fb-savings#21 64 0","fb-savings#22 64 0","fb-savings#23 79 0","fb-savings#24 120 0"],
  "fb-chart": ["fb-chart#1 90 0","fb-chart#2 72 0","fb-chart#3 64 0","fb-chart#4 64 0","fb-chart#5 64 0","fb-chart#6 64 0","fb-chart#7 64 0","fb-chart#8 64 0","fb-chart#9 64 0","fb-chart#10 64 0","fb-chart#11 64 0","fb-chart#12 64 0","fb-chart#13 64 0","fb-chart#14 64 0","fb-chart#15 64 0","fb-chart#16 64 0","fb-chart#17 160 0","fb-chart#18 64 0","fb-chart#19 64 0","fb-chart#20 64 0","fb-chart#21 64 0","fb-chart#22 64 0","fb-chart#23 79 0","fb-chart#24 120 0"],
  "fb-access": ["fb-access#1 90 0","fb-access#2 72 0","fb-access#3 64 0","fb-access#4 64 0","fb-access#5 64 0","fb-access#6 64 0","fb-access#7 64 0","fb-access#8 64 0","fb-access#9 64 0","fb-access#10 64 0","fb-access#11 64 0","fb-access#12 64 0","fb-access#13 64 0","fb-access#14 64 0","fb-access#15 64 0","fb-access#16 64 0","fb-access#17 160 0","fb-access#18 64 0","fb-access#19 64 0","fb-access#20 64 0","fb-access#21 64 0","fb-access#22 64 0","fb-access#23 79 0","fb-access#24 120 0"],
  "fb-patience": ["fb-patience#1 90 0","fb-patience#2 85 0","fb-patience#3 77 0","fb-patience#4 77 0","fb-patience#5 77 0","fb-patience#6 77 0","fb-patience#7 77 0","fb-patience#8 77 0","fb-patience#9 77 0","fb-patience#10 77 0","fb-patience#11 77 0","fb-patience#12 77 0","fb-patience#13 77 0","fb-patience#14 77 0","fb-patience#15 77 0","fb-patience#16 77 0","fb-patience#17 77 0","fb-patience#18 77 0","fb-patience#19 77 0","fb-patience#20 77 0","fb-patience#21 77 0","fb-patience#22 77 0","fb-patience#23 92 0","fb-patience#24 120 0"],
  "fb-think": ["fb-think#1 90 0","fb-think#2 85 0","fb-think#3 77 0","fb-think#4 77 0","fb-think#5 77 0","fb-think#6 77 0","fb-think#7 77 0","fb-think#8 77 0","fb-think#9 77 0","fb-think#10 77 0","fb-think#11 77 0","fb-think#12 77 0","fb-think#13 77 0","fb-think#14 77 0","fb-think#15 77 0","fb-think#16 77 0","fb-think#17 77 0","fb-think#18 77 0","fb-think#19 77 0","fb-think#20 77 0","fb-think#21 77 0","fb-think#22 77 0","fb-think#23 92 0","fb-think#24 120 0"],
  "fb-thanks": ["fb-thanks#1 90 0","fb-thanks#2 85 0","fb-thanks#3 77 0","fb-thanks#4 77 0","fb-thanks#5 77 0","fb-thanks#6 77 0","fb-thanks#7 77 0","fb-thanks#8 77 0","fb-thanks#9 77 0","fb-thanks#10 77 0","fb-thanks#11 77 0","fb-thanks#12 77 0","fb-thanks#13 77 0","fb-thanks#14 77 0","fb-thanks#15 77 0","fb-thanks#16 77 0","fb-thanks#17 77 0","fb-thanks#18 77 0","fb-thanks#19 77 0","fb-thanks#20 77 0","fb-thanks#21 77 0","fb-thanks#22 77 0","fb-thanks#23 92 0","fb-thanks#24 120 0"],
  "fb-cheer": ["fb-cheer#1 90 0","fb-cheer#2 63 0","fb-cheer#3 55 0","fb-cheer#4 55 0","fb-cheer#5 55 0","fb-cheer#6 55 0","fb-cheer#7 55 0","fb-cheer#8 55 0","fb-cheer#9 55 0","fb-cheer#10 55 0","fb-cheer#11 55 0","fb-cheer#12 55 0","fb-cheer#13 55 0","fb-cheer#14 55 0","fb-cheer#15 55 0","fb-cheer#16 55 0","fb-cheer#17 55 0","fb-cheer#18 55 0","fb-cheer#19 55 0","fb-cheer#20 55 0","fb-cheer#21 55 0","fb-cheer#22 55 0","fb-cheer#23 70 0","fb-cheer#24 120 0"],
  "fb-love": ["fb-love#1 90 0","fb-love#2 72 0","fb-love#3 64 0","fb-love#4 64 0","fb-love#5 64 0","fb-love#6 64 0","fb-love#7 64 0","fb-love#8 64 0","fb-love#9 64 0","fb-love#10 64 0","fb-love#11 64 0","fb-love#12 64 0","fb-love#13 64 0","fb-love#14 64 0","fb-love#15 64 0","fb-love#16 64 0","fb-love#17 64 0","fb-love#18 64 0","fb-love#19 64 0","fb-love#20 64 0","fb-love#21 64 0","fb-love#22 64 0","fb-love#23 79 0","fb-love#24 120 0"],
  "fb-duck": ["fb-duck#1 90 0","fb-duck#2 72 0","fb-duck#3 64 0","fb-duck#4 64 0","fb-duck#5 64 0","fb-duck#6 64 0","fb-duck#7 64 0","fb-duck#8 64 0","fb-duck#9 64 0","fb-duck#10 64 0","fb-duck#11 64 0","fb-duck#12 64 0","fb-duck#13 64 0","fb-duck#14 64 0","fb-duck#15 64 0","fb-duck#16 64 0","fb-duck#17 160 0","fb-duck#18 64 0","fb-duck#19 64 0","fb-duck#20 64 0","fb-duck#21 64 0","fb-duck#22 64 0","fb-duck#23 79 0","fb-duck#24 120 0"],
  "fb-laugh": ["fb-laugh#1 90 0","fb-laugh#2 63 0","fb-laugh#3 55 0","fb-laugh#4 55 0","fb-laugh#5 55 0","fb-laugh#6 55 0","fb-laugh#7 55 0","fb-laugh#8 55 0","fb-laugh#9 55 0","fb-laugh#10 55 0","fb-laugh#11 55 0","fb-laugh#12 55 0","fb-laugh#13 55 0","fb-laugh#14 55 0","fb-laugh#15 55 0","fb-laugh#16 78 0","fb-laugh#17 78 0","fb-laugh#18 78 0","fb-laugh#19 55 0","fb-laugh#20 55 0","fb-laugh#21 55 0","fb-laugh#22 55 0","fb-laugh#23 70 0","fb-laugh#24 120 0"],
  "fb-approve": ["fb-approve#1 90 0","fb-approve#2 63 0","fb-approve#3 55 0","fb-approve#4 55 0","fb-approve#5 55 0","fb-approve#6 55 0","fb-approve#7 55 0","fb-approve#8 55 0","fb-approve#9 55 0","fb-approve#10 55 0","fb-approve#11 55 0","fb-approve#12 55 0","fb-approve#13 55 0","fb-approve#14 55 0","fb-approve#15 55 0","fb-approve#16 55 0","fb-approve#17 160 0","fb-approve#18 55 0","fb-approve#19 55 0","fb-approve#20 55 0","fb-approve#21 55 0","fb-approve#22 55 0","fb-approve#23 70 0","fb-approve#24 120 0"],
  "fb-grow": ["fb-grow#1 90 0","fb-grow#2 85 0","fb-grow#3 77 0","fb-grow#4 77 0","fb-grow#5 77 0","fb-grow#6 77 0","fb-grow#7 77 0","fb-grow#8 77 0","fb-grow#9 77 0","fb-grow#10 77 0","fb-grow#11 77 0","fb-grow#12 77 0","fb-grow#13 77 0","fb-grow#14 77 0","fb-grow#15 77 0","fb-grow#16 77 0","fb-grow#17 77 0","fb-grow#18 77 0","fb-grow#19 77 0","fb-grow#20 77 0","fb-grow#21 77 0","fb-grow#22 77 0","fb-grow#23 92 0","fb-grow#24 120 0"],
  "fb-wait": ["fb-wait#1 90 0","fb-wait#2 85 0","fb-wait#3 77 0","fb-wait#4 77 0","fb-wait#5 77 0","fb-wait#6 77 0","fb-wait#7 77 0","fb-wait#8 77 0","fb-wait#9 77 0","fb-wait#10 77 0","fb-wait#11 77 0","fb-wait#12 77 0","fb-wait#13 77 0","fb-wait#14 77 0","fb-wait#15 77 0","fb-wait#16 77 0","fb-wait#17 77 0","fb-wait#18 77 0","fb-wait#19 77 0","fb-wait#20 77 0","fb-wait#21 77 0","fb-wait#22 77 0","fb-wait#23 92 0","fb-wait#24 120 0"],
  company: ['sitdown#1 200', 'sitdown#2 230', 'sitdown#3 230', 'sitdown#4 260', 'sitdown#5 520 340', 'sitdown#6 460 320', 'sitdown#7 420 300', 'sitdown#8 500',
    'sit#1 3000', 'sit#2 2600 700', 'sit#3 380 340', 'sit#4 400 360', 'sit#5 460 380', 'sit#1 3400 420', 'sit#8 1700 420', 'sit#1 2900 420', 'sit#7 1500 460', 'sit#2 3200 520', 'sit#6 1000 260', 'sit#7 1300 380', 'sit#1 2600 460'],
  turn: ['sit#2 160', 'sit#3 340 300', 'sit#4 380 340', 'sit#5 440 380', 'sit#1 900 420'],
  chuckle: ['sit#7 1300 380', 'sit#8 1300 420'],
  standup: ['sitdown#5 110', 'sitdown#4 150 150', 'sitdown#3 150 150', 'sitdown#2 160 160', 'sitdown#1 200 180'],
  follow: ['study#1 2300', 'study#2 2100 700', 'study#1 1900 600', 'study#8 2200 600', 'study#1 1800 500', 'study#2 2300 700'],
  leaf: ['study#3 300 260', 'study#4 340 300', 'study#5 420 360', 'study#1 700 380'],
  leafback: ['study#5 300 260', 'study#4 340 300', 'study#3 360 320', 'study#1 600 340'],
  lookup: ['study#3 300 260', 'study#4 340 300', 'study#5 420 340', 'study#6 1300 340'],
  gasp: ['study#7 1300 200', 'study#8 700 340'],
  glasses: ['study#6 1300 260', 'study#8 700 340'],
  write: ['note#1 620', 'note#2 560 340', 'note#3 460 260', 'note#2 420 240', 'note#4 620 280'],
  note: ['note#2 520', 'note#3 440 260', 'note#2 380 220', 'note#4 520 260', 'note#5 900 380', 'note#6 700 380', 'note#3 500 260'],
  noted: ['note#6 420', 'note#7 1500 380', 'note#8 800 380'],
  highlight: ['note#2 420', 'note#3 480 260', 'note#4 480 260', 'note#5 700 380', 'note#6 420 320', 'note#7 1200 360'],
  quote: ['note#6 500', 'note#7 1700 380'],
  lens: ['lens#1 900', 'lens#2 1100 380', 'lens#3 620 320', 'lens#4 1000 280'],
  explain: ['lens#5 1000', 'lens#6 900 380', 'lens#7 1200 360', 'lens#8 700 360'],
  search: ['search#1 760', 'search#2 420 340', 'search#3 760 340', 'search#4 900 320', 'search#5 1000 380'],
  'look-around': ['search#1 700', 'search#2 420 340', 'search#3 800 340'],
  puzzled: ['search#6 1900'],
  eureka: ['search#6 380', 'search#7 760 240', 'search#8 1300 300'],
  trick: ['cards#1 420', 'cards#2 360 260', 'cards#3 400 240', 'cards#2 300 220', 'cards#3 400 240', 'cards#4 460 320', 'cards#5 760 320', 'cards#6 900 340'],
  drawn: ['cards#6 300', 'cards#7 520 280', 'cards#8 5000 340'],
  hush: ['calm#1 200', 'calm#2 1000 280', 'calm#3 1000 260'],
  phew: ['calm#5 1100', 'calm#4 460 340', 'calm#8 700'],
  hurry: ['calm#5 160', 'calm#6 1100 340', 'calm#7 900 360'],
  watch: ['calm#5 160', 'calm#6 1200 340', 'calm#7 700 360'],
  calculate: ['tablet#1 460', 'tablet#2 520 300', 'tablet#3 640 340', 'tablet#2 420 300', 'tablet#4 900 320', 'tablet#5 760 340', 'tablet#6 1000 320'],
  tapping: ['tablet#1 420', 'tablet#2 420 280', 'tablet#3 560 320', 'tablet#2 420 280', 'tablet#4 900 320'],
  unsure: ['tablet#4 800', 'tablet#7 1500 420'],
  result: ['tablet#5 620', 'tablet#6 1000 320', 'tablet#8 1300 400'],
  compare: ['weigh#1 340', 'weigh#2 800 340', 'weigh#3 800 380', 'weigh#4 260 260', 'weigh#5 1000 360', 'weigh#6 520 320', 'weigh#7 700 300', 'weigh#8 1000 360'],
  'weigh-left': ['weigh#2 420 300', 'weigh#3 1500 360'],
  'weigh-right': ['weigh#4 240 240', 'weigh#5 1500 340'],
  'pull-left': ['pull#1 300', 'pull#2 420 300', 'pull#3 420 320', 'pull#4 420 340'],
  'pull-right': ['pull#5 300', 'pull#6 460 320', 'pull#7 480 320', 'pull#8 800 340'],
  microphone: ['podcast#2 500', 'podcast#3 900 320', 'podcast#4 900 320', 'podcast#5 1200 380', 'podcast#6 1000 300', 'podcast#7 1000 360', 'podcast#8 900 400'],
  host: ['podcast#1 900', 'podcast#2 600 380', 'podcast#3 1300 340', 'podcast#4 1200 340', 'podcast#5 1700 380', 'podcast#6 1200 320', 'podcast#7 1300 380'],
  'pickup-book': ['books#1 620', 'books#2 700 280', 'books#3 480 340', 'books#4 520 280', 'books#8 1000 360'],
  sign: ['books#7 700', 'books#8 1100 320'],
  wobble: ['books#4 200', 'books#5 620 260', 'books#6 700 260', 'books#7 900 340'],
  typing: ['laptop#1 260', 'laptop#2 190 130', 'laptop#3 180 130', 'laptop#2 170 120', 'laptop#3 190 130', 'laptop#2 180 120', 'laptop#1 200 140', 'laptop#2 170 120', 'laptop#3 170 120', 'laptop#4 1000 280', 'laptop#5 260 220', 'laptop#3 180 140'],
  sent: ['laptop#5 200', 'laptop#6 380 240', 'laptop#7 620 280', 'laptop#8 1400 360'],
  celebrate: ['joy#1 260', 'joy#2 170 170', 'joy#3 190 170', 'joy#4 120 120', 'joy#5 250 150', 'joy#6 130 130', 'joy#7 260 150', 'joy#8 900 300'],
  cheer: ['joy#2 170', 'joy#3 180 160', 'joy#4 120 120', 'joy#5 240 150', 'joy#6 130 130', 'joy#7 240 150', 'joy#8 700 300'],
  jump: ['joy#2 170', 'joy#3 200 160', 'joy#4 120 120', 'joy#5 270 150', 'joy#6 130 130', 'joy#7 280 150', 'joy#8 600 300'],
  laugh: ['laugh#1 180', 'laugh#2 420 260', 'laugh#3 340 220', 'laugh#4 420 260', 'laugh#5 480 300', 'laugh#4 360 280', 'laugh#5 420 280', 'laugh#6 420 300', 'laugh#7 760 300', 'laugh#8 800 340'],
  joke: ['laugh#2 700', 'laugh#3 380 220', 'laugh#4 620 260', 'laugh#3 340 240', 'laugh#7 760 340', 'laugh#8 700 340'],
  peek: ['peek#1 260', 'peek#2 230 230', 'peek#3 280 260', 'peek#4 800 300', 'peek#5 900 260', 'peek#6 800 320', 'peek#7 700 340', 'peek#8 300 280'],
  pointdown: ['peek#3 160', 'peek#5 500 280', 'peek#6 1000 300', 'peek#7 900 340'],
  // The page moves him as if it were wind.
  glide: ['umbrella#1 100', 'umbrella#2 120 110', 'umbrella#3 90 90', 'umbrella#4 300 110', 'umbrella#5 950 700', 'umbrella#6 1050 900'],
  soar: ['balloons#1 120', 'balloons#2 170 110', 'balloons#3 130 120', 'balloons#4 420 150', 'balloons#5 1100 420', 'balloons#6 1300 850'],
  rocket: ['jetpack#1 110', 'jetpack#2 130 120', 'jetpack#3 120 110', 'jetpack#4 560 150', 'jetpack#5 800 420', 'jetpack#6 850 750'],
  fly: ['flybook#1 120', 'flybook#2 180 110', 'flybook#3 260 170', 'flybook#4 620 260', 'flybook#5 850 650', 'flybook#6 900 800'],
  // And how each of these ends.
  'close-umbrella': ['umbrella#7 220 170', 'umbrella#8 640 240'],
  'wave-off': ['balloons#7 260 200', 'balloons#8 950 190'],
  'cool-down': ['jetpack#7 240 180', 'jetpack#8 950 260'],
  'step-off': ['flybook#7 420 260', 'flybook#8 380 280'],
  // Held by the collar, let go, and back on his feet.
  dangle: ['carried#1 380', 'carried#2 560 420', 'carried#1 170 170', 'carried#3 560 420', 'carried#1 170 170'],
  dropped: ['carried#4 160', 'carried#5 420 150', 'carried#4 420 400'],
  landed: ['carried#6 90', 'carried#7 280 90', 'carried#6 130 130', 'carried#8 760 260'],
  fall: ['moments#1 1240 80'],
  duck: ['moments#2 1500 80'],
  touchdown: ['moments#3 300 60', '260 open grin', '420 rest smile'],
  skid: ['moments#4 460 70', '300 soft wow', '320 rest smile'],
  breathless: ['moments#5 1900 110', '300 soft smile', '300 rest smile'],
  run: ['runleft#1 65 65', 'runleft#2 55 55', 'runleft#3 60 60', 'runleft#4 80 75', 'runleft#5 65 65', 'runleft#6 55 55', 'runleft#7 60 60', 'runleft#8 80 75'],
  'run-back': ['runright#1 65 65', 'runright#2 55 55', 'runright#3 60 60', 'runright#4 80 75', 'runright#5 65 65', 'runright#6 55 55', 'runright#7 60 60', 'runright#8 80 75'],
  // To what is at the top or at the bottom of the window, and to someone who comes close.
  tiptoe: ['190 lift up', 'moments#7 1300 100', '240 lift grin', '260 rest smile'],
  kneel: ['160 lean down', 'moments#8 1500 100', '260 lean down'],
  'lean-in': ['160 lean smile', 'moments#6 1800 110', '260 lean smile'],
  // Something is dragged across the page: he helps.
  push: ['drag#1 90', 'drag#2 240 160', 'drag#3 460 330', 'drag#2 380 340'],
  haul: ['drag#5 90', 'drag#6 240 160', 'drag#7 500 360', 'drag#6 400 360'],
  'let-go': ['drag#4 620 200'],
  'let-go-haul': ['drag#8 760 240'],
  // Something is sent off. Before the last but one picture the plane leaves his hand (amr-sprite.js lets it fly on).
  'paper-plane': ['plane#1 420', 'plane#2 380 220', 'plane#3 420 240', 'plane#4 480 240', 'plane#5 280 200', 'plane#6 110 80', 'plane#7 1100 140', 'plane#8 900 240'],
  // Up to the edge of something on the page, a look over it, and down again.
  climb: ['climb#1 700', 'climb#2 300 200', 'climb#3 420 150', 'climb#4 400 300', 'climb#5 1900 320', 'climb#6 1500 280', 'climb#5 2100 300', 'climb#6 1300 280'],
  'climb-down': ['climb#7 560 300', 'climb#8 760 170'],
  // The page is left on his skateboard, and the next one is reached on it.
  'skate-left': ['skateleft#1 90', 'skateleft#2 110 100', 'skateleft#3 170 110', 'skateleft#4 120 110', 'skateleft#5 280 140', 'skateleft#6 460 280', 'skateleft#5 420 380'],
  'skate-right': ['skateright#1 90', 'skateright#2 110 100', 'skateright#3 170 110', 'skateright#4 120 110', 'skateright#5 280 140', 'skateright#6 460 280', 'skateright#5 420 380'],
  'roll-in-left': ['skateleft#6 380', 'skateleft#5 480 380', 'skateleft#7 420 260', 'skateleft#8 420 220'],
  'roll-in-right': ['skateright#6 380', 'skateright#5 480 380', 'skateright#7 420 260', 'skateright#8 420 220'],
  // Time goes by.
  floor: ['sitdown#1 180', 'sitdown#2 210', 'sitdown#3 210', 'sitdown#4 240', 'sitdown#5 420 300', 'sitdown#6 400 300', 'sitdown#7 420 300', 'sit#1 2500', 'sit#2 1900 600', 'sit#3 380 340', 'sit#4 400 360', 'sit#5 460 380', 'sit#1 2600 420', 'sit#7 1500 460',
    'sitdown#6 300 260', 'sitdown#5 300 260', 'sitdown#4 180 170', 'sitdown#3 170 160', 'sitdown#2 170 160', 'sitdown#1 200 180'],
  slip: ['moments#9 620 60', '300 soft wow', '420 rest grin'],
  coffee: ['coffee#1 420 200', 'coffee#2 380 320', 'coffee#3 420 340', 'coffee#4 900 340', 'coffee#5 1200 380', 'coffee#6 480 380', 'coffee#7 900 340', 'coffee#1 700 520'],
  doze: ['asleep#1 420 200', 'asleep#2 1100 520', 'asleep#3 2400 900', 'asleep#4 1500 900', 'asleep#5 1300 700', 'asleep#4 900 560'],
  wake: ['asleep#6 700 150', 'asleep#7 900 380', 'asleep#8 900 420'],
};
// The free hand has to leave the pocket before these gestures and return to it afterwards.
for (const key of ['fb-point-right', 'fb-point-up-right', 'fb-point-down-right', 'fb-present-right', 'fb-ready', 'fb-reflect']) {
  takes[key] = [...outOfPocket, ...takes[key], ...intoPocket];
}
// His thousand pictures. How these go on is in moves.js.
Object.assign(takes, moves);

/** The beat a long press keeps, and the one a lasting movement starts again from. */
export const keeps = {
  'say-two': lift.length, 'say-three': lift.length + 1, 'say-point': 6, 'say-point-right': outOfPocket.length + 9, 'say-clap': outOfPocket.length + raiseHands.length + 2,
  glide: 4, soar: 4, rocket: 3, fly: 3, 'close-umbrella': 1, 'wave-off': 1, 'cool-down': 1, 'step-off': 0, dangle: 1, dropped: 1, landed: 1,
  'paper-plane': 3, climb: 4, 'climb-down': 0, fall: 0, duck: 0, touchdown: 0, skid: 0, breathless: 0, run: 3, 'run-back': 3, tiptoe: 1, kneel: 1,
  'lean-in': 1, push: 2, haul: 2, 'skate-left': 4, 'skate-right': 4, 'roll-in-left': 1, 'roll-in-right': 1,
  floor: 7, slip: 0, laugh: 3, celebrate: 4, cheer: 3, jump: 3, peek: 3, 'pickup-book': 4, watch: 1, hush: 1, microphone: 1,
  coffee: 6, doze: 2, wake: 1, ...keepsAt
};
export const again = {
  ...Object.fromEntries(['say-two', 'say-three', 'say-point', 'say-point-right', 'say-clap'].map(key => [key, takes[key].length - conversation.length])),
  company: 8, follow: 0, host: 0, glide: 4, soar: 4, rocket: 4, fly: 3, dangle: 1, dropped: 1, fall: 0, duck: 0, run: 0, 'run-back': 0, push: 2,
  haul: 2, 'skate-left': 5, 'skate-right': 5, doze: 2, ...loopsFrom
};

const read = new Map();
export function cue(line) {
  if (!read.has(line)) {
    const [figure, time, move] = line.split(' '), [sheet, cell] = figure.split('#');
    read.set(line, { sheet, cell: cell - 1, time: +time, move: Math.min(+time, move ? +move : 260) });
  }
  return read.get(line);
}

export const known = name => name;
export const has = name => Object.hasOwn(takes, name);
const sheets = new Map(), asked = new Map();
let places;
// Limit new decoded images on long visits. Keep the latest visible takes warm, and what his head needs all the time.
const KEPT = [{ of: 'fb-', most: 4, names: new Set() }, { of: 'am-', most: globalThis.innerWidth < 760 ? 12 : 24, names: new Set() }];
const ALWAYS = /^(?:fb-attention|am-(?:look-around|cable|leap)-\d)$/;
/** The sheets of what he is out for. They stay, whatever else is loaded on his way. */
let retained = [];
export const retain = names => { retained = names.filter(has).flatMap(needs); };
/** What will be asked for soon is not the first to go. */
export const freshen = name => { if (has(name)) needs(name).forEach(touchVisitor); };
function touchVisitor(name) {
  const kept = KEPT.find(({ of }) => name.startsWith(of));
  if (!kept || ALWAYS.test(name) || !sheets.has(name)) return;
  // The sheets of one movement stay together: while he repeats the pictures of one, he still needs the next for its end.
  const movement = name.startsWith('am-') ? name.replace(/\d+$/, '') : name;
  const together = [...kept.names].filter(other => other !== name && movement !== name && other.startsWith(movement));
  for (const one of [...together, name]) { kept.names.delete(one); kept.names.add(one); }
  if (kept.names.size > kept.most) {
    const first = [...kept.names].find(other => !retained.includes(other));
    if (first) { kept.names.delete(first); sheets.delete(first); asked.delete(first); }
  }
}
export const sheet = name => { touchVisitor(name); return sheets.get(name); };
/** Whether a beat shows a drawn picture of the whole of him, and not his own body. */
export const whole = line => line.includes('#');
const needs = name => [...new Set(takes[name].filter(whole).map(line => cue(line).sheet))];
/** Whether all of a movement's pictures are here. */
export const ready = name => has(name) && needs(name).every(name => sheets.has(name));
// A sheet that did not come is not asked for again with every move of the mouse.
const failed = new Map(), RETRY = 20_000;
globalThis.addEventListener?.('online', () => failed.clear());
function fetchSheet(name) {
  if (!asked.has(name) && performance.now() - (failed.get(name) ?? -Infinity) < RETRY) return Promise.resolve(false);
  if (!asked.has(name)) asked.set(name, (async () => {
    const at = file => new URL(`takes/${file}`, import.meta.url).href, image = new Image();
    const revised = ['fb-hello', 'fb-approve', 'fb-halfway', 'fb-pause', 'fb-tune', 'fb-compare', 'fb-two', 'fb-attention',
      'balloons', 'moments', 'plane', 'pocket', 'voice', 'applause', 'fb-access', 'fb-bank', 'fb-chart', 'fb-grow', 'fb-laugh', 'fb-point-right', 'fb-point-up-right', 'fb-reflect'];
    image.decoding = 'async'; image.src = at(name + '.webp' + (revised.includes(name) ? '?v=fb-portrait-14' : ''));
    // Where every picture of every sheet is, and where it stands: [x, y, width, height, left, top], two pixels to a unit,
    // and what its width and its height are multiplied by, for sheets that came in another size.
    places ??= fetch(at('sheets.json?v=fb-portrait-14')).then(answer => answer.ok ? answer.json() : Promise.reject(Error('sheets'))).catch(problem => { places = undefined; throw problem; });
    const [data] = await Promise.all([places, image.decode()]);
    if (!data[name]?.cells) throw Error('Missing sheet ' + name);
    sheets.set(name, { name, image, stage: [0, 0, 192, 256], ...data[name] });
    touchVisitor(name);
    return true;
  })().catch(() => { asked.delete(name); failed.set(name, performance.now()); return false; }));
  return asked.get(name);
}
/** Loads what a movement needs. Resolves to whether it can be played. */
export async function prepare(name) {
  return has(name) && (await Promise.all(needs(name).map(fetchSheet))).every(Boolean);
}
