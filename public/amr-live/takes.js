// What Amr plays from drawn sheets instead of moving his joints: whatever needs his whole body, or
// something in his hands. A sheet holds eight figures or more (takes/<sheet>.webp) and knows for each pair of
// them how every part of him gets from one to the other (takes/<sheet>.json), so that they flow.

// Each beat: sheet#figure, milliseconds until the next beat, and how many of them he needs to get there.
export const takes = {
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
  shift: ['shift#1 160', 'shift#2 1500 620', 'shift#3 900 520', 'shift#4 2200 560', 'shift#5 1900 560', 'shift#6 2300 600', 'shift#7 2100 620', 'shift#8 700 560'],
  setoff: ['setoff#1 80', 'setoff#2 100 100', 'setoff#3 100 100', 'setoff#4 110 110', 'setoff#5 110 110'],
  'setoff-left': ['setoff#6 110', 'setoff#7 120 120', 'setoff#8 120 120'],
  'arrive-left': ['setoff#7 120', 'setoff#6 180 160'],
  arrive: ['setoff#4 120', 'setoff#3 160 150', 'setoff#2 170 170', 'setoff#1 170 170'],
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
  fall: ['wind#1 60', 'wind#2 60 60', 'wind#3 50 50', 'wind#4 60 60', 'wind#5 120 100', 'wind#6 300 200', 'wind#7 620 600', 'wind#8 620 600'],
  duck: ['wind#9 60', 'wind#10 60 60', 'wind#11 50 50', 'wind#12 50 50', 'wind#13 50 50', 'wind#14 70 60', 'wind#15 120 90', 'wind#16 500 120', 'wind#17 500 420', 'wind#16 500 420'],
  touchdown: ['landing#1 60', 'landing#2 60 60', 'landing#3 60 60', 'landing#4 60 60', 'landing#5 80 70', 'landing#6 200 160', 'landing#7 110 110', 'landing#8 280 130'],
  skid: ['landing#9 50', 'landing#10 60 60', 'landing#11 80 80', 'landing#12 120 110', 'landing#13 340 200', 'landing#14 120 110', 'landing#15 260 130'],
  breathless: ['near#9 60', 'near#10 60 60', 'near#11 60 60', 'near#12 50 50', 'near#13 60 50', 'near#14 140 100', 'near#15 420 260', 'near#16 380 360', 'near#15 380 360', 'near#16 380 360', 'near#15 380 360'],
  run: ['runleft#1 50', 'runleft#2 50 50', 'runleft#3 60 60', 'runleft#4 60 60', 'runleft#5 65 65', 'runleft#6 55 55', 'runleft#7 60 60', 'runleft#8 80 75', 'runleft#9 65 65', 'runleft#10 55 55', 'runleft#11 60 60', 'runleft#12 80 75'],
  'run-back': ['runright#1 50', 'runright#2 50 50', 'runright#3 60 60', 'runright#4 60 60', 'runright#5 65 65', 'runright#6 55 55', 'runright#7 60 60', 'runright#8 80 75', 'runright#9 65 65', 'runright#10 55 55', 'runright#11 60 60', 'runright#12 80 75'],
  // To what is at the top or at the bottom of the window, and to someone who comes close.
  tiptoe: ['reach#1 60', 'reach#2 60 60', 'reach#3 60 60', 'reach#4 50 50', 'reach#5 50 50', 'reach#6 60 60', 'reach#7 100 80', 'reach#8 620 160', 'reach#9 700 420', 'reach#8 500 400', 'reach#7 120 110', 'reach#6 80 80', 'reach#5 60 60', 'reach#4 60 60', 'reach#3 60 60', 'reach#2 70 70', 'reach#1 70 70'],
  kneel: ['reach#10 60', 'reach#11 70 70', 'reach#12 80 80', 'reach#13 150 140', 'reach#14 700 160', 'reach#15 520 320', 'reach#14 600 400', 'reach#13 170 160', 'reach#12 110 110', 'reach#11 90 90', 'reach#10 80 80'],
  'lean-in': ['near#1 60', 'near#2 60 60', 'near#3 60 60', 'near#4 50 50', 'near#5 60 50', 'near#6 140 100', 'near#7 760 220', 'near#8 360 280', 'near#7 620 340'],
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
  // Turned to the page, or to someone who types.
  listen: ['talk#1 2600', 'talk#2 1700 420', 'talk#1 2300 420'],
  ponder: ['talk#2 900 320', 'talk#3 2400 380', 'talk#2 1500 420'],
  idea: ['talk#4 1200 240'],
  tell: ['talk#4 900', 'talk#5 1300 300', 'talk#6 1300 300', 'talk#7 1200 320', 'talk#5 1100 320', 'talk#6 1200 300'],
  told: ['talk#8 1300 300'],
  // The page is left on his skateboard, and the next one is reached on it.
  'skate-left': ['skateleft#1 90', 'skateleft#2 110 100', 'skateleft#3 170 110', 'skateleft#4 120 110', 'skateleft#5 280 140', 'skateleft#6 460 280', 'skateleft#5 420 380'],
  'skate-right': ['skateright#1 90', 'skateright#2 110 100', 'skateright#3 170 110', 'skateright#4 120 110', 'skateright#5 280 140', 'skateright#6 460 280', 'skateright#5 420 380'],
  'roll-in-left': ['skateleft#6 380', 'skateleft#5 480 380', 'skateleft#7 420 260', 'skateleft#8 420 220'],
  'roll-in-right': ['skateright#6 380', 'skateright#5 480 380', 'skateright#7 420 260', 'skateright#8 420 220'],
  // Time goes by.
  lean: ['pastime#1 60', 'pastime#2 70 70', 'pastime#3 70 70', 'pastime#4 70 70', 'pastime#5 80 70', 'pastime#6 160 90', 'pastime#7 2100 260', 'pastime#8 420 320', 'pastime#7 2000 360', 'pastime#9 2300 700', 'pastime#10 2300 800'],
  folded: ['pastime#11 70', 'pastime#12 80 80', 'pastime#13 80 80', 'pastime#14 60 60', 'pastime#15 70 60', 'pastime#16 170 110', 'pastime#17 1500 260', 'pastime#18 420 320', 'pastime#17 1300 360', 'pastime#19 2200 620', 'pastime#20 2400 700'],
  stretch: ['relax#1 80', 'relax#2 90 90', 'relax#3 90 90', 'relax#4 90 90', 'relax#5 120 110', 'relax#6 900 260', 'relax#7 420 400', 'relax#8 130 130', 'relax#9 110 110', 'relax#10 160 110'],
  sneeze: ['relax#11 480', 'relax#12 420 380', 'relax#13 120 110', 'relax#14 620 160', 'relax#13 140 130', 'relax#15 420 160'],
  floor: ['floor#1 70', 'floor#2 80 80', 'floor#3 80 80', 'floor#4 60 60', 'floor#5 80 70', 'floor#6 180 130', 'floor#7 2200 260', 'floor#8 1900 520', 'floor#9 2100 520', 'floor#10 900 360', 'floor#7 2300 420', 'floor#8 2100 520', 'floor#7 300 280', 'floor#6 180 170', 'floor#5 90 90', 'floor#4 90 90', 'floor#3 80 80', 'floor#2 90 90', 'floor#1 90 90'],
  dizzy: ['tumbles#1 60', 'tumbles#2 60 60', 'tumbles#3 60 60', 'tumbles#4 50 50', 'tumbles#5 60 60', 'tumbles#6 140 90', 'tumbles#7 380 260', 'tumbles#8 380 360', 'tumbles#9 420 400', 'tumbles#8 380 360', 'tumbles#7 260 240', 'tumbles#6 150 140', 'tumbles#5 80 80', 'tumbles#4 70 70', 'tumbles#3 70 70', 'tumbles#2 70 70', 'tumbles#1 70 70'],
  slip: ['tumbles#10 50', 'tumbles#11 50 50', 'tumbles#12 60 60', 'tumbles#13 60 60', 'tumbles#14 80 70', 'tumbles#15 180 140', 'tumbles#16 420 260', 'tumbles#17 90 90', 'tumbles#18 160 90'],
  // From here on only his body is drawn, and his own head goes along on it. Each beat has a look for it: eyes, brows and mouth.
  // While he speaks, his hands go from one stroke to the next, and rest in between where they are.
  'say-open': ['say-open#2 130 130 bright up smile', 'say-open#3 190 180 bright up smile', 'say-open#4 230 220 bright happy smile', 'say-open#5 1100 300 bright happy smile', 'say-open#4 760 440 bright soft smile', 'say-open#6 900 420 smile soft smile', 'say-open#3 720 400 up-left up smile', 'say-open#4 380 320 bright happy smile', 'say-open#5 950 320 bright up smile', 'say-open#6 800 460 bright soft smile', 'say-open#3 820 440 smile happy smile'],
  'say-point': ['say-point#2 130 130 bright up smile', 'say-point#3 190 180 left up smile', 'say-point#4 250 230 left up smile', 'say-point#5 1200 300 bright happy smile', 'say-point#4 700 400 bright soft smile', 'say-point#6 1100 420 smile happy smile', 'say-point#5 900 440 bright up smile', 'say-point#3 760 460 bright soft smile'],
  'say-up': ['say-up#2 120 120 bright up smile', 'say-up#3 170 160 bright up smile', 'say-up#4 190 180 wide up smile', 'say-up#5 1100 220 wide high oh', 'say-up#4 520 340 bright happy smile', 'say-up#6 900 260 bright happy grin', 'say-up#5 700 300 bright up smile', 'say-up#7 1000 480 smile soft smile', 'say-up#3 420 380 bright up smile'],
  'say-two': ['say-count#2 150 140 bright up smile', 'say-count#3 260 200 bright up smile', 'say-count#4 1300 240 bright up smile', 'say-count#5 900 300 bright happy smile', 'say-count#4 1200 360 smile soft smile'],
  'say-three': ['say-count#2 150 140 bright up smile', 'say-count#3 220 200 bright up smile', 'say-count#5 220 200 bright up smile', 'say-count#6 1500 240 bright happy smile', 'say-count#5 260 240 bright up smile', 'say-count#6 1500 260 smile soft smile'],
  count: ['say-count#2 180 140 bright up smile', 'say-count#3 620 200 bright up smile', 'say-count#4 260 180 bright happy smile', 'say-count#5 560 220 bright happy smile', 'say-count#6 1100 240 bright happy grin', 'say-count#7 420 380 smile happy smile'],
  'say-small': ['say-grow#2 170 150 focus soft rest', 'say-grow#3 1300 300 focus up think', 'say-grow#2 480 380 bright soft smile', 'say-grow#3 1200 380 smile up smile', 'say-grow#4 820 400 bright soft smile'],
  'say-grow': ['say-grow#2 150 140 bright up smile', 'say-grow#4 280 260 bright up smile', 'say-grow#5 460 340 wide up smile', 'say-grow#6 1100 380 wide high grin', 'say-grow#5 620 420 bright happy smile', 'say-grow#4 560 380 bright up smile', 'say-grow#6 900 520 bright happy grin', 'say-grow#7 1000 460 smile happy smile', 'say-grow#5 420 400 bright up smile'],
  'say-care': ['say-care#2 130 130 worry worry rest', 'say-care#3 210 190 worry worry rest', 'say-care#4 1100 220 bright worry rest', 'say-care#3 520 340 focus frown rest', 'say-care#4 800 300 worry worry sigh', 'say-care#5 1000 440 bright worry smile', 'say-care#3 420 400 worry worry rest'],
  caution: ['say-care#2 130 130 worry worry rest', 'say-care#3 200 190 worry worry rest', 'say-care#4 1300 220 worry worry rest', 'say-care#5 900 440 bright worry smile', 'say-care#7 420 380 smile soft smile'],
  'say-calm': ['say-care#5 520 380 smile soft smile', 'say-care#6 1000 460 closed soft smile', 'say-care#5 760 520 bright soft smile', 'say-care#6 900 480 smile soft smile', 'say-care#7 1100 460 bright happy smile', 'say-care#6 760 500 bright soft smile'],
  'say-ask': ['say-ask#2 140 140 bright up smile', 'say-ask#3 230 210 bright up smile', 'say-ask#4 1000 280 bright up smile', 'say-ask#3 420 360 up-left doubt-left think', 'say-ask#5 1200 460 up-left doubt-left think', 'say-ask#6 1100 440 down-left doubt-left think', 'say-ask#5 760 420 up-left up think', 'say-ask#4 900 480 bright up smile', 'say-ask#3 480 380 bright up smile'],
  shrug: ['say-ask#3 200 190 bright up rest', 'say-ask#4 1100 240 up-right high half-right', 'say-ask#3 320 280 bright worry smile', 'say-ask#7 380 340 smile soft smile'],
  'say-heart': ['say-heart#2 150 150 bright soft smile', 'say-heart#3 280 250 moved soft smile', 'say-heart#4 1000 280 moved happy smile', 'say-heart#5 1000 460 closed happy smile', 'say-heart#4 620 440 bright soft smile', 'say-heart#7 1000 440 smile happy smile', 'say-heart#3 420 380 moved soft smile'],
  thanks: ['say-heart#2 140 140 bright happy smile', 'say-heart#3 220 210 moved happy smile', 'say-heart#5 360 300 smile happy smile', 'say-heart#6 900 400 closed happy smile', 'say-heart#5 340 320 smile happy smile', 'say-heart#7 700 360 smile happy grin'],
  'say-firm': ['say-firm#2 170 160 focus determined rest', 'say-firm#3 300 230 focus determined rest', 'say-firm#4 460 120 proud determined proud', 'say-firm#5 760 260 bright up smile', 'say-firm#6 1100 380 bright happy smile', 'say-firm#5 420 360 bright up smile', 'say-firm#3 280 240 focus determined rest'],
  'say-easy': ['say-easy#2 200 190 bright soft smile', 'say-easy#3 900 360 smile soft smile', 'say-easy#4 1100 380 bright happy smile', 'say-easy#3 900 440 up-left up smile', 'say-easy#4 900 420 smile soft smile'],
  easy: ['say-easy#2 220 200 bright soft smile', 'say-easy#3 1700 420 smile soft smile', 'say-easy#4 900 420 bright happy smile', 'say-easy#3 500 420 smile soft smile'],
  'say-jacket': ['say-easy#3 260 240 proud determined proud', 'say-easy#5 420 320 proud determined proud', 'say-easy#6 560 280 proud happy proud', 'say-easy#5 520 280 bright happy smile', 'say-easy#4 1100 420 bright happy smile', 'say-easy#3 760 420 smile soft smile'],
  lapels: ['say-easy#3 220 210 down soft rest', 'say-easy#5 360 300 proud determined proud', 'say-easy#6 420 240 proud determined proud', 'say-easy#5 300 240 proud happy proud', 'say-easy#6 520 240 bright happy grin', 'say-easy#7 320 300 smile happy smile'],
  // Something floats over his open palm.
  with: ['say-hold#2 130 130 left up smile', 'say-hold#3 210 200 left up smile', 'say-hold#4 1300 300 bright happy smile', 'say-hold#6 1200 440 bright happy smile', 'say-hold#5 900 420 smile soft smile', 'say-hold#4 1100 440 up-left up smile', 'say-hold#7 1000 460 bright soft smile', 'say-hold#3 420 340 bright up smile'],
  present: ['say-point#2 140 130 left up smile', 'say-point#3 190 180 left up smile', 'say-point#4 260 240 left up smile', 'say-point#5 1100 300 bright happy smile', 'say-point#6 900 420 bright happy grin', 'say-point#7 340 320 smile happy smile'],
  inform: ['say-open#2 130 130 bright up smile', 'say-open#3 190 180 bright up smile', 'say-open#4 260 220 bright happy smile', 'say-open#5 900 300 bright happy smile', 'say-open#4 700 420 bright soft smile', 'say-open#7 340 320 smile happy smile'],
  talk: ['say-open#2 130 130 bright up smile', 'say-open#3 420 200 bright up smile', 'say-open#4 700 300 bright happy smile', 'say-open#6 700 380 smile soft smile', 'say-open#3 420 340 bright soft smile', 'say-open#7 300 280 bright soft smile'],
  me: ['say-heart#3 260 240 proud happy smile', 'say-heart#4 1000 300 proud happy proud', 'say-heart#7 600 420 bright happy smile'],
  wave: ['hello#2 110 110 bright high smile', 'hello#3 150 140 bright high smile', 'hello#4 520 210 bright happy grin', 'hello#5 230 210 bright happy grin', 'hello#6 220 180 smile happy grin', 'hello#5 220 180 smile happy grin', 'hello#6 220 180 bright happy grin', 'hello#5 220 180 bright happy grin', 'hello#6 260 180 bright happy smile', 'hello#7 700 320 smile happy smile', 'hello#8 320 300 bright soft smile'],
  meet: ['hello#1 120 110 bright high smile', 'hello#3 220 200 bright high smile', 'hello#5 240 210 smile happy grin', 'hello#6 230 190 smile happy grin', 'hello#5 260 190 bright happy grin', 'hello#7 1000 320 bright happy smile', 'hello#8 320 300 bright soft smile'],
  goodbye: ['goodbye#2 160 150 bright happy smile', 'goodbye#3 280 220 bright happy grin', 'goodbye#4 240 200 smile happy grin', 'goodbye#3 230 190 smile happy grin', 'goodbye#4 240 200 smile happy grin', 'goodbye#3 230 190 bright happy grin', 'goodbye#5 640 320 smile happy smile', 'goodbye#4 260 260 bright happy smile', 'goodbye#1 340 320 smile soft smile'],
  approve: ['yes#1 90 80 bright up smile', 'yes#2 130 120 bright up smile', 'yes#3 190 160 smile happy smile', 'yes#4 240 200 bright happy grin', 'yes#5 900 230 bright happy grin', 'yes#6 480 260 smile happy grin', 'yes#5 420 260 bright happy smile', 'yes#7 280 260 smile happy smile', 'yes#8 280 260 bright soft smile'],
  sorry: ['sorry#4 220 210 moved worry rest', 'sorry#5 800 260 moved worry sad', 'sorry#6 1300 420 sad sad rest', 'sorry#7 900 420 moved worry smile', 'sorry#8 320 300 bright soft smile'],
  'no-answer': ['sorry#1 90 80 bright up rest', 'sorry#2 240 220 up-left worry rest', 'sorry#3 1200 280 up-left worry think', 'sorry#4 300 280 worry worry rest', 'sorry#5 1100 280 worry worry half-left', 'sorry#8 360 340 bright soft smile'],
  coffee: ['coffee#1 420 200 bright happy smile', 'coffee#2 380 320 down happy smile', 'coffee#3 420 340 down soft smile', 'coffee#4 900 340 closed soft smile', 'coffee#5 1200 380 lid-3 soft rest', 'coffee#6 480 380 closed happy smile', 'coffee#7 900 340 smile happy smile', 'coffee#1 700 520 bright soft proud'],
  doze: ['asleep#1 420 200 sleepy tired rest', 'asleep#2 1100 520 sleepy tired rest', 'asleep#3 2400 900 closed soft rest', 'asleep#4 1500 900 closed soft rest', 'asleep#5 1300 700 closed soft rest', 'asleep#4 900 560 closed soft rest'],
  wake: ['asleep#6 700 150 wide high oh', 'asleep#7 900 380 moved worry sigh', 'asleep#8 900 420 smile happy proud'],
  // Turned to the page, he looks back at us now and then.
  'turned-left': ['turn#4 80 80 bright soft smile', 'turn#3 150 140 bright soft smile', 'turn#2 200 180 bright soft smile', 'turn#1 2600 260 bright soft smile', 'turn#2 1500 520 smile happy smile', 'turn#1 2400 520 bright up smile'],
  'turned-right': ['turn#5 80 80 bright soft smile', 'turn#6 150 140 bright soft smile', 'turn#7 200 180 bright soft smile', 'turn#8 2600 260 bright soft smile', 'turn#7 1500 520 smile happy smile', 'turn#8 2400 520 bright up smile'],
  dance: ['dance#1 60', 'dance#2 60 60', 'dance#3 60 60', 'dance#4 60 60', 'dance#5 60 60', 'dance#6 120 80', 'dance#7 260 160', 'dance#8 100 90', 'dance#9 100 100', 'dance#10 110 100', 'dance#11 240 190', 'dance#12 230 210', 'dance#13 100 90', 'dance#14 100 100', 'dance#15 100 100', 'dance#16 200 180', 'dance#17 230 200',
    'dance#8 100 90', 'dance#9 100 100', 'dance#10 110 100', 'dance#11 240 190', 'dance#12 230 210', 'dance#13 100 90', 'dance#14 100 100', 'dance#15 100 100', 'dance#16 200 180', 'dance#17 260 200']
};
/** The beat a long press keeps, and the one a lasting movement starts again from. */
export const keeps = { glide: 4, soar: 4, rocket: 3, fly: 3, 'close-umbrella': 1, 'wave-off': 1, 'cool-down': 1, 'step-off': 0, dangle: 1, dropped: 1, landed: 1, 'paper-plane': 3, climb: 4, 'climb-down': 0, listen: 0, ponder: 1, idea: 0, tell: 1, told: 0, fall: 5, duck: 7, touchdown: 5, skid: 4, breathless: 6, run: 7, 'run-back': 7, tiptoe: 7, kneel: 4, 'lean-in': 6, 'turned-left': 3, 'turned-right': 3, push: 2, haul: 2, 'skate-left': 4, 'skate-right': 4, 'roll-in-left': 1, 'roll-in-right': 1, lean: 6, folded: 6, stretch: 5, sneeze: 3, floor: 6, dizzy: 6, slip: 6, dance: 6, laugh: 3, celebrate: 4, cheer: 3, jump: 3, peek: 3, 'pickup-book': 4, watch: 1, hush: 1, microphone: 1,
  'say-open': 3, 'say-point': 3, 'say-up': 3, 'say-two': 2, 'say-three': 3, count: 4, 'say-small': 1, 'say-grow': 3, 'say-care': 2, caution: 2, 'say-calm': 1, 'say-ask': 2, shrug: 1, 'say-heart': 2, thanks: 3, 'say-firm': 3, 'say-easy': 2, easy: 1, 'say-jacket': 2, lapels: 2, with: 2,
  present: 3, inform: 3, talk: 2, me: 1, wave: 3, meet: 3, goodbye: 1, approve: 4, sorry: 2, 'no-answer': 2, coffee: 6, doze: 2, wake: 1 };
export const again = { company: 8, follow: 0, host: 0, glide: 4, soar: 4, rocket: 4, fly: 3, dangle: 1, dropped: 1, ponder: 0, fall: 6, duck: 7, run: 4, 'run-back': 4, push: 2, haul: 2, 'skate-left': 5, 'skate-right': 5,
  'say-open': 7, 'say-point': 2, 'say-up': 2, 'say-two': 3, 'say-three': 4, 'say-small': 1, 'say-grow': 3, 'say-care': 2, 'say-calm': 0, 'say-ask': 2, 'say-heart': 2, 'say-firm': 2, 'say-easy': 1, 'say-jacket': 1, with: 2, doze: 2, 'turned-left': 4, 'turned-right': 4 };
/** Pictures that flow into each other although they are of different sheets. */
export const alike = new Set(['sitdown#8>sit#1', 'sit#1>sitdown#5']);

const read = new Map();
export function cue(line) {
  if (!read.has(line)) {
    const [figure, time, move, eyes, brows, mouth] = line.split(' '), [sheet, cell] = figure.split('#');
    read.set(line, { sheet, cell: cell - 1, time: +time, move: Math.min(+time, move ? +move : 260), through: move !== undefined && +time <= +move * 1.12, eyes, brows, mouth });
  }
  return read.get(line);
}

/** Whatever he holds up, he does it in the same way. */
export const known = name => name.startsWith('with-') ? 'with' : name;
export const has = name => name !== 'with' && Object.hasOwn(takes, known(name));
const sheets = new Map(), asked = new Map();
export const sheet = name => sheets.get(name);
const needs = name => [...new Set(takes[known(name)].map(line => cue(line).sheet))];
/** Whether all of a movement's pictures are here. */
export const ready = name => has(name) && needs(name).every(name => sheets.has(name));
function fetchSheet(name) {
  if (!asked.has(name)) asked.set(name, (async () => {
    const at = end => new URL(`takes/${name}.${end}`, import.meta.url).href, image = new Image();
    image.decoding = 'async'; image.src = at('webp');
    const [data] = await Promise.all([fetch(at('json')).then(answer => answer.ok ? answer.json() : Promise.reject(Error(name))), image.decode()]);
    const ways = new Map();
    for (const [pair, [reach, text]] of Object.entries(data.ways)) {
      const bytes = Int8Array.from(atob(text), c => c.charCodeAt(0)), half = bytes.length / 2, net = Float32Array.from(bytes, v => v * reach / 254);
      const [a, b] = pair.split('-');
      ways.set(a + '-' + b, [net.subarray(0, half), net.subarray(half)]);
      ways.set(b + '-' + a, [net.subarray(half), net.subarray(0, half)]);
    }
    const { size, cells, net, stage = [0, 0, 192, 256], heads, front, palms, arms, hands, hips } = data;
    sheets.set(name, { name, image, size, cells, net, stage, ways, heads, palms, arms, hands, hips, fronts: front && { image, size, cells: front, net, stage } });
    return true;
  })().catch(() => { asked.delete(name); return false; }));
  return asked.get(name);
}
/** Loads what a movement needs. Resolves to whether it can be played. */
export async function prepare(name) {
  return has(name) && (await Promise.all(needs(name).map(fetchSheet))).every(Boolean);
}
/** Loads what movements need one after the other, for later. */
export async function fetchAhead(names) {
  for (const name of names) for (const sheet of needs(name)) await fetchSheet(sheet);
}
/** How far a place of a sheet goes on one of its ways. */
export function gone(way, { net: [cols, rows], stage: [left, top, wide, high] }, x, y) {
  const u = Math.min(cols - .001, Math.max(0, (x - left) / wide * cols)), v = Math.min(rows - .001, Math.max(0, (y - top) / high * rows)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
  const at = (j * (cols + 1) + i) * 2, below = at + (cols + 1) * 2, value = k => (way[at + k] * (1 - a) + way[at + 2 + k] * a) * (1 - b) + (way[below + k] * (1 - a) + way[below + 2 + k] * a) * b;
  return [value(0), value(1)];
}
const composed = new Map();
/** From a figure of one sheet to a figure of another one and back, by way of how he stands on his joints. Both are for the net of the second one. */
export function through(from, i, to, j) {
  const key = `${from.name}#${i}>${to.name}#${j}`;
  if (composed.has(key)) return composed.get(key);
  const off = from.ways.get(i + '-r'), on = to.ways.get('r-' + j);
  let ways = null;
  if (off && on) {
    const [cols, rows] = to.net, [left, top, wide, high] = to.stage, there = new Float32Array((cols + 1) * (rows + 1) * 2), back = new Float32Array(there.length);
    for (let k = 0; k < there.length; k += 2) {
      const x = left + k / 2 % (cols + 1) * wide / cols, y = top + Math.floor(k / 2 / (cols + 1)) * high / rows;
      const [ax, ay] = gone(off[0], from, x, y), [bx, by] = gone(on[0], to, x + ax, y + ay), [cx, cy] = [on[1][k], on[1][k + 1]], [dx, dy] = gone(off[1], from, x + cx, y + cy);
      there[k] = ax + bx; there[k + 1] = ay + by; back[k] = cx + dx; back[k + 1] = cy + dy;
    }
    ways = [there, back];
  }
  composed.set(key, ways);
  return ways;
}
