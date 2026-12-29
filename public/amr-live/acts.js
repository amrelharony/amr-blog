// What Amr does with his own body: each line is one beat.
//   milliseconds, body, head, and then whatever else: roll (degrees his head leans), hop, nod, sway,
//   wag (how a hand goes on moving once it is up), fast, wink and wear.
// Bodies and heads are the words below. A dot changes nothing. `to` is the side on which the page or the
// conversation is, and `away` the other one.

/** Where a body is: a movement of body-<name>.webp and how far he is into it, from 0 to 7. The second one is for a page on his other side. */
export const BODIES = {
  rest: ['weight', 0], shift: ['weight', 7], lean: ['weight', 4],
  hi: ['arm-up', 7], lift: ['arm-up', 3], wave: ['wave', 5],
  open: ['open-hands', 7], soft: ['open-hands', 4.5], low: ['open-hands', 3],
  chat: ['arm-to-chat', 7, 'open-hands', 6], offer: ['arm-to-chat', 4, 'open-hands', 4],
  finger: ['finger-up', 7], count: ['finger-up', 5],
  chin: ['chin', 7], ponder: ['chin', 5], fold: ['hands-folded', 7], join: ['hands-folded', 4],
  heart: ['heart', 7], belly: ['heart', 5], thumb: ['thumb', 7], fist: ['thumb', 4],
  shrug: ['shrug', 7], doubt: ['shrug', 5], palm: ['palm', 7, 'open-hands', 7], give: ['palm', 5, 'open-hands', 5],
  turn: ['turn', 7, 'hands-folded', 7], half: ['turn', 3, 'weight', 5]
};

/** Where a head is: along which way it turns from the front, how far, and which face it has there. */
export const HEADS = {
  front: ['', 0], smile: ['smile', 2], grin: ['smile', 4], glad: ['smile', 5.5], laugh: ['smile', 7],
  right: ['turnr', 7], left: ['turnl', 7], 'half-right': ['turnr', 3.5], 'half-left': ['turnl', 3.5],
  down: ['nod', 5], bow: ['nod', 7], dip: ['nod', 3], 'down-right': ['turnr', 5, 'talkdr', 0], 'down-left': ['turnl', 4, 'talkdl', 0],
  'up-right': ['think', 7], 'up-left': ['turnl', 4, 'upl', 0], up: ['', 0, 'eyes', 6],
  closed: ['', 0, 'eyes', 3], sleepy: ['nod', 5, 'talkd', 6], bowed: ['nod', 5, 'talkd', 6],
  'eye-right': ['', 0, 'eyes', 4], 'eye-left': ['', 0, 'eyes', 5], 'eye-down': ['', 0, 'eyes', 7],
  'calm-left': ['turnl', 4, 'lookl', 0], 'wow-left': ['turnl', 4, 'lookl', 1], 'doubt-left': ['turnl', 4, 'lookl', 2], 'stern-left': ['turnl', 4, 'lookl', 3], 'joy-left': ['turnl', 4, 'lookl', 4], 'worry-left': ['turnl', 4, 'lookl', 5], 'shut-left': ['turnl', 4, 'lookl', 6],
  'keen-right': ['turnr', 7, 'lookr', 0], 'wow-right': ['turnr', 7, 'lookr', 1], 'doubt-right': ['turnr', 7, 'lookr', 2], 'stern-right': ['turnr', 7, 'lookr', 3], 'joy-right': ['turnr', 7, 'lookr', 4], 'worry-right': ['turnr', 7, 'lookr', 5], 'shut-right': ['turnr', 7, 'lookr', 6],
  'gasp-left': ['turnl', 4, 'upl', 2], 'wonder-left': ['turnl', 4, 'upl', 3], 'delight-left': ['turnl', 4, 'upl', 7], 'startled-down': ['nod', 5, 'talkd', 7]
};
/** The same words for the side that the page is on, first when it is to the right of him and then when it is to the left. */
export const SIDES = {
  to: ['right', 'left'], half: ['half-right', 'half-left'], away: ['half-left', 'half-right'], 'down-to': ['down-right', 'down-left'], 'down-away': ['down-left', 'down-right'],
  'eye-to': ['eye-right', 'eye-left'], 'keen-to': ['keen-right', 'half-left'], think: ['up-right', 'up-left'], recall: ['up-left', 'up-right'],
  // These faces are drawn almost from the front on his left, and he shows those to the one he talks to.
  calm: ['calm-left', 'calm-left'], wow: ['wow-left', 'wow-left'], doubt: ['doubt-left', 'doubt-left'], stern: ['stern-left', 'stern-left'], joy: ['joy-left', 'joy-left'], worry: ['worry-left', 'worry-left'],
  'wow-to': ['wow-right', 'wow-left'], 'joy-to': ['joy-right', 'joy-left'], 'doubt-to': ['doubt-right', 'doubt-left'], 'worry-to': ['worry-right', 'worry-left'], 'stern-to': ['stern-right', 'stern-left']
};

export const acts = {
  rest: ['0 rest front'],
  gaze: ['0 . .'],
  blink: ['400 . . blink:1'],
  wink: ['420 . grin roll:-4 blink:1', '260 . smile roll:-2'],
  wave: ['900 wave grin roll:4 wag:wave', '900 . glad roll:2 wag:wave', '560 hi smile', '260 rest smile'],
  goodbye: ['1500 wave glad roll:5 wag:wave', '700 hi smile roll:2', '300 rest smile'],
  meet: ['1100 wave grin roll:4 wag:wave', '1200 soft smile roll:1', '300 rest smile'],
  // Turned to the page, or to someone who types.
  listen: ['2600 turn keen-to roll:3', '1900 . to roll:1 nod:1', '1700 . front roll:2', '2300 . to roll:3'],
  attentive: ['900 lean to roll:4', '800 . wow-to', '700 rest smile'],
  ponder: ['1600 chin think roll:3', '2300 . recall roll:-2', '1500 . down roll:2', '1900 . think roll:4'],
  think: ['1500 chin think roll:3', '1300 . recall roll:-2', '1200 . think roll:4', '500 rest smile'],
  idea: ['1100 finger grin hop:3'],
  tell: ['1000 chat to', '1300 . front roll:2', '1300 open smile', '1200 soft to', '1200 chat smile roll:-2'],
  told: ['900 fold smile nod:1', '500 . grin'],
  write: ['1500 join down-to', '900 . think', '700 rest smile'],
  talk: ['900 soft smile roll:-2', '900 open front roll:2', '900 soft grin', '500 rest smile'],
  approve: ['1300 thumb grin roll:-3', '700 . smile nod:1', '260 rest smile'],
  caution: ['1300 open worry-to', '1200 join worry roll:3', '500 rest smile'],
  read: ['1300 fold down-to', '1200 . down', '1200 . down-to roll:2', '600 rest smile'],
  highlight: ['900 count down-to', '1000 finger grin roll:-3', '400 rest smile'],
  pat: ['700 lean closed roll:5', '900 rest glad roll:-5', '700 heart smile roll:4', '400 rest smile'],
  'high-five': ['420 hi grin hop:5', '800 . laugh roll:-3', '600 thumb grin', '300 rest smile'],
  balance: ['520 soft wow sway:-1', '520 open worry sway:1', '520 soft doubt sway:-.6', '600 rest grin'],
  play: ['420 fist stern', '900 thumb joy roll:-5', '700 open laugh', '300 rest smile'],
  thanks: ['900 heart smile roll:4', '700 . bow', '700 . grin roll:2', '300 rest smile'],
  bashful: ['900 fold down-left roll:-5', '900 . grin roll:-4', '500 rest smile'],
  glance: ['900 lean eye-down', '700 rest eye-to', '400 . smile'],
  nod: ['620 rest . nod:2', '380 . .'],
  shy: ['1100 fold bowed roll:-4', '700 . grin roll:3', '300 rest smile'],
  'pickup-book': ['800 join down', '1300 open grin roll:-3', '500 rest smile'],
  shake: ['420 soft wow fast:1', '900 heart worry', '700 rest smile'],
  spin: ['700 soft doubt sway:-1 roll:-8', '700 . worry sway:1 roll:8', '700 rest closed roll:-3', '400 . grin'],
  'look-around': ['700 rest left', '700 . right', '500 . up', '400 . smile'],
  coffee: ['1500 belly smile', '1100 . closed roll:4', '500 rest grin'],
  lapels: ['900 heart down', '900 belly grin roll:3', '300 rest smile'],
  hair: ['700 lift up roll:4', '700 hi grin roll:-4', '400 rest smile'],
  bird: ['420 rest up-right', '420 finger up-left', '700 . grin roll:-4', '500 . half-left', '400 rest smile'],
  pen: ['800 join down-to', '900 finger grin roll:-3', '400 rest smile'],
  gift: ['900 open grin hop:2', '1100 . glad roll:3', '300 rest smile'],
  compare: ['900 open down-left roll:-3', '900 . down-right roll:3', '900 soft smile', '300 rest smile'],
  watch: ['1000 join down', '900 rest smile roll:-3'],
  catch: ['420 hi up', '800 open startled-down', '700 . joy', '300 rest smile'],
  calculate: ['1300 ponder down-to', '900 chin think', '900 thumb grin roll:-2', '300 rest smile'],
  memo: ['900 count to', '1200 finger smile roll:-1', '300 rest smile'],
  search: ['900 lean right', '900 . left roll:-3', '800 finger wow', '300 rest smile'],
  mini: ['800 join eye-down', '1000 . grin roll:3', '300 rest smile'],
  sign: ['900 join down-to', '1300 open grin roll:-3', '300 rest smile'],
  birthday: ['700 open laugh hop:7', '900 . glad roll:4', '800 heart smile roll:-3', '300 rest smile'],
  selfie: ['900 hi grin roll:-5', '700 . glad roll:-6', '700 thumb laugh roll:-2', '300 rest smile'],
  call: ['1200 hi eye-to roll:-5', '900 . grin roll:-6', '500 rest smile'],
  papers: ['900 join down-left roll:-3', '900 . doubt', '700 soft smile', '300 rest smile'],
  rain: ['1100 palm up', '1200 shrug worry', '700 rest grin'],
  sun: ['1300 hi closed roll:3', '900 thumb grin roll:-2', '300 rest smile'],
  cold: ['1500 fold worry-left', '900 . closed', '500 rest smile'],
  wind: ['1200 fold shut-left sway:1', '900 heart worry', '400 rest smile'],
  night: ['1100 chin sleepy', '900 . closed roll:5', '600 rest smile'],
  yawn: ['1300 chin closed roll:-4', '900 rest sleepy', '400 . smile'],
  celebrate: ['620 open laugh hop:8', '620 hi glad hop:7', '900 thumb laugh roll:4', '300 rest smile'],
  cheer: ['560 hi laugh hop:8', '560 . glad hop:6 roll:-4', '800 thumb grin roll:-4', '300 rest smile'],
  lantern: ['1200 heart smile roll:3', '900 fold closed', '300 rest smile'],
  book: ['1600 fold down-to', '700 rest smile'],
  eureka: ['500 chin think', '1100 finger wow hop:4', '900 . grin roll:2', '300 rest smile'],
  inform: ['1000 chat to', '1200 . smile roll:-1', '900 soft grin', '300 rest smile'],
  shrug: ['1200 shrug doubt', '700 doubt smile roll:3', '300 rest smile'],
  point: ['900 chat to', '1200 . grin', '700 offer to', '300 rest smile'],
  startle: ['520 open wow hop:7 fast:1', '800 soft worry', '900 heart closed', '400 rest grin'],
  smooth: ['900 belly down', '700 rest grin roll:-3'],
  gust: ['620 fold shut-left sway:1', '560 . worry-left sway:.6', '620 . shut-left sway:1'],
  follow: ['2300 fold down-to', '1700 . down', '1900 . down-to roll:2', '1100 . smile', '2100 lean down-to', '1500 rest down'],
  leaf: ['700 fold down-to', '700 . smile'],
  leafback: ['700 fold down-away', '600 . down'],
  lookup: ['900 fold down-to', '900 . down-away', '900 . doubt', '900 . down-to'],
  gasp: ['1100 heart wow hop:2', '700 . grin'],
  glasses: ['1100 finger doubt', '800 rest grin'],
  company: ['2400 fold down-to', '1900 . down', '1500 lean smile', '2200 fold down-to'],
  turn: ['900 fold down', '900 . smile'],
  chuckle: ['1200 belly laugh', '700 . grin'],
  trick: ['900 join eye-down', '900 open grin', '1200 palm grin roll:-3'],
  drawn: ['600 hi up', '1500 . grin roll:-5', '2200 . laugh roll:-3', '2000 . smile'],
  note: ['1500 join down-to', '900 . think', '1200 . down-to', '500 rest smile'],
  noted: ['700 join down', '1100 thumb grin nod:1', '300 rest smile'],
  quote: ['700 count up', '1300 finger smile roll:-3', '300 rest smile'],
  lens: ['900 lean to', '900 ponder down-to', '1000 finger wow-to', '300 rest smile'],
  explain: ['1000 finger smile roll:-2', '1100 chat to', '1000 soft grin', '300 rest smile'],
  aim: ['1500 chat to', '2300 . smile', '2100 offer to'],
  present: ['1100 chat to', '1200 palm smile', '900 . grin', '300 rest smile'],
  pointdown: ['1000 offer down-to', '900 . grin', '300 rest smile'],
  hush: ['1500 finger calm', '700 . smile roll:-4', '300 rest smile'],
  hurry: ['900 join down', '900 open worry', '500 rest smile'],
  easy: ['1500 shift smile', '1300 . half', '1200 lean smile', '300 rest smile'],
  applaud: ['900 join grin', '900 fold laugh', '700 thumb glad', '300 rest smile'],
  headphones: ['1900 shift closed roll:4 sway:.5', '2300 rest smile roll:-4 sway:-.5', '1900 fold closed roll:3 sway:.4', '2100 shift grin roll:-3'],
  unplug: ['500 hi smile', '400 rest grin'],
  doze: ['1100 fold sleepy', '3000 . bowed roll:5', '1300 . closed', '3200 . bowed roll:-4'],
  wake: ['520 open wow hop:2 fast:1', '900 heart closed', '900 rest grin'],
  standup: ['500 rest smile hop:1'],
  count: ['700 count smile', '700 finger grin roll:-2', '700 count smile roll:2', '900 open grin', '300 rest smile'],
  tap: ['1500 chin eye-right roll:5', '900 fold doubt', '300 rest smile'],
  snap: ['420 fist eye-down', '900 thumb grin hop:3', '300 rest smile'],
  'ask-you': ['1100 offer smile roll:5', '800 rest smile roll:3'],
  me: ['1300 heart grin roll:-3', '400 rest smile'],
  sorry: ['1500 heart worry roll:4', '900 . bow', '700 . smile', '300 rest smile'],
  'no-answer': ['1300 shrug worry', '1100 soft calm', '400 rest smile'],
  no: ['420 soft half-left', '360 . half-right', '360 . half-left', '600 rest calm'],
  facepalm: ['1300 chin bowed roll:-4', '700 shrug doubt', '300 rest smile'],
  comfort: ['1300 heart worry roll:4', '900 . smile', '300 rest smile'],
  'not-helpful': ['1000 heart worry', '1200 chin think', '300 rest smile'],
  joke: ['800 count grin roll:-5', '1300 belly laugh roll:4', '300 rest smile'],
  come: ['900 lift smile roll:-3', '700 hi grin', '300 rest smile'],
  'good-luck': ['1300 thumb grin roll:-4', '300 rest smile'],
  'fist-bump': ['420 fist grin', '900 thumb glad', '300 rest smile'],
  strong: ['1200 hi stern', '900 . glad', '300 rest smile'],
  shoes: ['1100 lean bow', '900 rest grin'],
  dizzy: ['700 soft closed sway:-1 roll:-8', '700 . worry sway:1 roll:8', '700 rest closed', '300 . smile'],
  jump: ['900 open laugh hop:13', '500 thumb grin', '300 rest smile'],
  lean: ['2400 shift smile roll:3', '1900 . to roll:2', '2100 . glad roll:4', '1500 lean smile'],
  folded: ['2300 fold smile roll:2', '1700 . to', '1900 . front roll:-2', '1500 . glad'],
  dance: ['460 hi laugh sway:1 hop:2', '460 open glad sway:-1', '460 thumb laugh sway:1 hop:2', '460 open grin sway:-1', '300 rest smile'],
  laugh: ['1500 belly laugh roll:-3', '700 . grin', '300 rest smile'],
  whistle: ['1300 shift up-right', '900 . smile', '300 rest smile'],
  sneeze: ['620 chin closed', '520 . bowed', '900 heart grin', '300 rest smile'],
  wow: ['1300 open wow', '900 thumb laugh', '300 rest smile'],
  hot: ['1200 hi closed roll:3', '700 rest worry', '300 . smile'],
  phew: ['1100 heart closed roll:3', '700 rest grin'],
  love: ['1500 heart glad roll:-4', '500 . smile', '300 rest smile'],
  medal: ['1500 heart grin', '300 rest smile'],
  flashlight: ['1100 offer to', '700 rest smile'],
  microphone: ['1500 finger grin', '900 open smile', '300 rest smile'],
  stop: ['1200 hi stern', '500 rest smile'],
  ears: ['1200 hi closed', '500 rest smile'],
  eyes: ['1100 chin closed', '700 open laugh', '300 rest smile'],
  sunglasses: ['1300 thumb grin roll:-3', '300 rest smile'],
  callme: ['1300 hi grin roll:-5', '500 rest smile'],
  // Before the page moves him along, and after it.
  setoff: ['280 turn right fast:1'], arrive: ['200 turn right', '420 rest smile'], 'setoff-left': ['260 rest left fast:1'], 'arrive-left': ['160 rest left', '300 . smile'],
  'turned-to': ['2600 turn to', '1500 . smile', '2400 . to']
};
/** Whatever he says: his hands go from one stroke to the next, and he looks at the page and at the one who listens. */
acts.say = {
  open: ['900 soft smile', '1400 open front roll:2', '1200 soft to', '1300 open smile roll:-2', '900 low front', '1300 soft to roll:2', '1200 open front'],
  point: ['1000 chat to', '1400 . front roll:2', '1200 offer to', '1300 chat smile', '1200 soft front roll:-2', '1300 chat to'],
  up: ['1100 finger front', '1300 . grin roll:-2', '1100 count to', '1200 finger front roll:3', '1300 soft smile'],
  two: ['1100 soft front', '1200 open smile roll:-2', '1200 open to', '1300 soft front'],
  three: ['1100 open front', '1200 soft smile roll:2', '1200 open front', '1300 soft to'],
  small: ['1200 join eye-down', '1300 . front roll:3', '1300 soft smile'],
  grow: ['900 low front', '1300 open grin', '1200 soft to', '1400 open front roll:-3'],
  care: ['1200 open worry-to', '1300 join front roll:3', '1300 heart front', '1200 fold to'],
  ask: ['1200 shrug front', '1500 chin think', '1400 . front roll:-3', '1300 soft to'],
  heart: ['1300 heart front roll:4', '1300 . smile', '1200 belly to', '1300 heart front roll:-2'],
  calm: ['1300 fold front', '1400 . closed roll:3', '1300 join to', '1300 fold smile'],
  firm: ['1000 fist front', '1100 thumb front', '1200 soft to', '1300 fist front roll:-2'],
  jacket: ['1200 belly front', '1300 heart smile', '1300 soft to'],
  clap: ['1000 open grin', '1100 soft front', '1200 open grin', '1200 soft to'],
  easy: ['1500 shift front', '1400 . to', '1500 fold smile', '1400 lean front'],
  down: ['1100 offer down-to', '1300 . front', '1200 chat to', '1300 soft front']
};
acts.with = ['900 palm to', '1500 . front', '1500 give to', '1500 palm grin roll:2', '1400 . front roll:-2'];
// The turns of a phone.
Object.assign(acts, {
  'gyro-turn-left': ['1040 soft left sway:-.6'], 'gyro-turn-right': ['1040 soft right sway:.6'],
  'gyro-sweep-left': ['1065 open worry-left sway:-1 roll:7'], 'gyro-sweep-right': ['1065 open worry-right sway:1 roll:-7'],
  'gyro-pitch-forward': ['1145 open startled-down'], 'gyro-pitch-back': ['1100 open gasp-left'],
  'gyro-twist': ['500 soft wow sway:-1 roll:-8', '805 . laugh sway:.6 roll:6']
});
/** The beat that a long press keeps, and the one a lasting movement starts again from. */
export const holds = { wave: 0, listen: 0, approve: 0, 'high-five': 1, attentive: 0, pat: 1, balance: 1, play: 1, bird: 2, gift: 1, watch: 1, selfie: 0, call: 1, papers: 1, catch: 1, coffee: 0, 'turned-to': 0 };
export const loops = { aim: 1, follow: 0, company: 0, lookup: 0, gust: 0, headphones: 0, doze: 1, listen: 0, ponder: 0, 'turned-to': 0 };
/** He can look at the visitor or the pointer while he does these. */
export const free = new Set(['rest', 'gaze', 'blink', 'wave', 'easy', 'approve', 'talk', 'inform', 'present', 'memo', 'sign', 'aim', 'listen', 'told', 'turned-to']);
export const alias = {
  attention: 'rest',
  "fb-hello": "wave",
  "fb-welcome-back": "thanks",
  "fb-come-in": "meet",
  "fb-ready": "attentive",
  "fb-glance": "glance",
  "fb-coffee": "coffee",
  "fb-easy": "tell",
  "fb-eyes-up": "glance",
  "fb-present-left": "present",
  "fb-point-up-left": "aim",
  "fb-point-down-left": "pointdown",
  "fb-point-left": "aim",
  "fb-present-right": "present",
  "fb-point-up-right": "aim",
  "fb-point-down-right": "pointdown",
  "fb-point-right": "aim",
  "fb-search": "lens",
  "fb-no-results": "ponder",
  "fb-compare": "balance",
  "fb-clue": "idea",
  "fb-detail": "highlight",
  "fb-two": "explain",
  "fb-map": "present",
  "fb-reflect": "think",
  "fb-read": "read",
  "fb-hush": "hush",
  "fb-halfway": "nod",
  "fb-reread": "glasses",
  "fb-save": "pickup-book",
  "fb-library": "pickup-book",
  "fb-resume": "read",
  "fb-finished": "approve",
  "fb-host": "tell",
  "fb-guest": "present",
  "fb-listen": "listen",
  "fb-tune": "listen",
  "fb-immersed": "listen",
  "fb-pause": "attentive",
  "fb-outro": "approve",
  "fb-question": "attentive",
  "fb-note": "note",
  "fb-highlight": "pen",
  "fb-quote": "quote",
  "fb-pdf": "read",
  "fb-writing": "write",
  "fb-sent": "approve",
  "fb-subscribed": "thanks",
  "fb-confirmed": "approve",
  "fb-payments": "explain",
  "fb-receipt": "read",
  "fb-bank": "present",
  "fb-savings": "present",
  "fb-chart": "explain",
  "fb-access": "idea",
  "fb-patience": "attentive",
  "fb-think": "think",
  "fb-thanks": "thanks",
  "fb-cheer": "approve",
  "fb-love": "thanks",
  "fb-duck": "play",
  "fb-laugh": "chuckle",
  "fb-approve": "approve",
  "fb-grow": "present",
  "fb-wait": "caution",
  "am-look-around": "glance",
  "am-shift": "easy",
  "am-catch": "catch",
  "am-high-five": "high-five",
  "am-talk": "talk",
  "am-walk": "easy",
  "am-lifted": "startle",
  "am-fall": "balance",
  "am-knock": "attentive",
  "am-caught": "startle",
  "am-lamp-on": "idea",
  "am-lamp-off": "easy",
  "am-read": "read",
  "am-music": "listen",
  "am-type": "write",
  "am-thumb": "approve",
  "am-fist": "approve",
  "am-thumbs": "approve",
  "am-gust": "balance",
  "am-ledge": "easy",
  "am-leave": "wave",
  "am-sleep": "doze",
  "am-tickle": "chuckle",
  "am-handshake": "wave",
  "am-hair": "pat",
  "am-bow": "thanks",
  "am-heels": "approve",
  "am-dizzy": "balance",
  "am-tear": "papers",
  "am-throw": "approve",
  "am-pay": "explain",
  "am-plant": "present",
  "am-sprout": "present",
  "am-sapling": "present",
  "am-peek": "attentive",
  "am-rock": "easy",
  "am-yawn": "easy",
  "am-tap": "glance",
  "am-tap-right": "glance",
  "am-leap": "easy",
  "am-cable": "caution",
  "am-coin": "play",
  "am-scroll": "papers",
  "am-robot": "present",
  "am-press": "attentive",
  "am-stomp": "approve",
  "am-land": "easy",
  "am-hopoff": "easy",
  "am-polish": "attentive",
  "am-lean": "easy",
  "am-door": "present",
  "am-striker": "approve",
  "am-letter": "approve",
  "am-stamp": "approve",
  "am-broom": "easy",
  "am-missing": "point",
  "am-tick": "approve",
  "am-crank": "watch",
  "am-stuck": "shrug",
  "am-mend": "caution",
  "am-haul": "watch",
  "am-blind": "present",
  "am-bars": "glance",
  "am-rope": "balance",
  "am-over": "glance",
  "am-carry": "present",
  "am-marker": "highlight",
  "am-ribbon": "thanks",
  "am-dj": "listen",
  "am-curtain": "easy",
  "am-curtain-off": "easy",
  "am-chatopen": "wave",
  "am-ask-high": "idea",
  "am-ask-middle": "idea",
  "am-ask-low": "idea",
  "am-chatdeal": "present",
  "am-chatlean": "attentive",
  "am-push": "present",
  "am-lift": "present",
  "am-pole": "glance",
  "am-torch": "point",
  "am-pluck": "point",
  "am-corner": "shrug",
  "am-pump": "approve",
  "am-slider": "easy",
  "am-sling": "approve",
  "am-parcel": "catch",
  "am-spin": "watch",
  "am-fold": "approve",
  pickup: 'wave', hello: 'wave', greet: 'wave', greeting: 'wave', idle: 'rest', neutral: 'rest', still: 'rest', listening: 'listen', thinking: 'think',
  talking: 'talk', speak: 'talk', speaking: 'talk', offline: 'no-answer', online: 'approve', success: 'approve', saved: 'noted', 'thumbs-up': 'approve',
  peek: 'attentive', writing: 'write', reading: 'read', jacket: 'lapels', 'fix-jacket': 'lapels', fingertips: 'easy', apology: 'sorry',
  find: 'search', look: 'look-around', 'look-far': 'sun', show: 'present', small: 'mini', luck: 'good-luck', fist: 'fist-bump',
  pockets: 'easy', clap: 'applaud', yes: 'cheer', fright: 'startle', shh: 'hush',
  books: 'sign', camera: 'selfie', magnifier: 'search', laptop: 'calculate', document: 'papers', envelope: 'gift', 'sticky-note': 'memo',
  'point-up': 'say-up', 'point-down': 'pointdown', two: 'say-two', three: 'say-three', phone: 'call', 'coffee-sip': 'coffee', 'turned-left': 'turned-to', 'turned-right': 'turned-to',
  // What he plays from drawn sheets, for as long as those are not here.
  tapping: 'calculate', unsure: 'think', result: 'approve', 'weigh-left': 'compare', 'weigh-right': 'compare', 'pull-left': 'present', 'pull-right': 'present',
  host: 'microphone', puzzled: 'think', wobble: 'pickup-book', typing: 'write', sent: 'approve', shift: 'easy',
  'head-left': 'look-around', 'head-right': 'look-around', 'head-up-left': 'look-around', 'head-down-left': 'glance',
  glide: 'gust', soar: 'gust', fly: 'gust', rocket: 'cheer', fall: 'startle', duck: 'gust', run: 'gust', 'run-back': 'gust', touchdown: 'standup', skid: 'balance', breathless: 'phew',
  tiptoe: 'point', kneel: 'pointdown', 'lean-in': 'attentive', push: 'present', haul: 'present', 'let-go': 'easy', 'let-go-haul': 'easy', stretch: 'yawn', floor: 'read',
  'skate-left': 'easy', 'skate-right': 'easy', 'roll-in-left': 'easy', 'roll-in-right': 'easy', slip: 'balance',
  'close-umbrella': 'smooth', 'wave-off': 'wave', 'cool-down': 'phew', 'step-off': 'smooth', dangle: 'startle', dropped: 'startle', landed: 'standup',
  'paper-plane': 'approve', climb: 'attentive', 'climb-down': 'smooth'
};

/** The beats of a movement, or null if he does not know it. */
export function find(name) {
  if (typeof name !== 'string' || name === 'say' || name === 'with') return null;
  if (name === 'say-point-right') return acts.say.point;
  if (name.startsWith('say-')) return acts.say[name.slice(4)] ?? null;
  if (name.startsWith('with-')) return acts.with;
  if (name.startsWith('gaze-')) return acts.gaze;
  const key = name.startsWith('200:') ? name.slice(4) : name;
  if (Object.hasOwn(alias, key)) return find(alias[key]);
  return Object.hasOwn(acts, key) ? acts[key] : null;
}
const beats = new Map();
export function beat(line) {
  if (beats.has(line)) return beats.get(line);
  const [time, body, head, ...rest] = line.split(' ');
  const more = Object.fromEntries(rest.map(word => { const [key, value = '1'] = word.split(':'); return [key, Number.isNaN(Number(value)) ? value : Number(value)]; }));
  const read = { time: Number(time), body, head, more };
  beats.set(line, read);
  return read;
}
/** Which movement and which head a word means, with the page to the right of him or to the left. */
export const bodyFor = (word, right) => { const [clip, at, other, there] = BODIES[word]; return right || !other ? [clip, at] : [other, there]; };
export const headFor = (word, right) => HEADS[Object.hasOwn(SIDES, word) ? SIDES[word][right ? 0 : 1] : word];

// How he says a word: his eight mouths are a smile, eh, ah, oh, oo, ee, f and m.
const SOUNDS = [
  ['mouth-m', 'm b p'], ['mouth-f', 'f v ph'], ['mouth-oo', 'oo ou ew u w qu'], ['mouth-oh', 'o oa ow au aw'],
  ['mouth-ee', 'ee ea ie i y s z x c ch sh j ة ي'], ['mouth-ah', 'a ai ay ar ah ا أ آ'], ['mouth-eh', 'e er l n d t th r k g h ng ال ر ل ن د ت']
];
const MOUTHS = ['smile', 'eh', 'ah', 'oh', 'oo', 'ee', 'f', 'm'];
/** The shapes his mouth takes for a word, one after the other. */
export function mouths(word) {
  const shapes = [], letters = word.toLowerCase();
  for (let i = 0; i < letters.length;) {
    let found = '', size = 1;
    for (const [mouth, signs] of SOUNDS) for (const sign of signs.split(' ')) if (letters.startsWith(sign, i) && (!found || sign.length > size)) { found = mouth; size = sign.length; }
    if (found && shapes.at(-1) !== found) shapes.push(found);
    i += size;
  }
  // A number or an unfamiliar spelling still takes a beat to say. Punctuation stays silent.
  if (!shapes.length && /[\p{L}\p{N}]/u.test(letters)) return ['mouth-eh', 'mouth-ah'];
  // Nobody moves his lips for every letter.
  return shapes.length > 5 ? shapes.filter((shape, i) => i % 2 === 0 || shape === 'mouth-m') : shapes;
}
/** Which of the drawn mouths that is. The heads that look down have six. */
export const mouthOf = (shape, down) => { const i = Math.max(0, MOUTHS.indexOf(shape.replace('mouth-', ''))); return down ? [0, 1, 2, 3, 3, 4, 5, 5][i] : i; };
/** What someone finds who goes on pressing his name. */
export const gallery = Object.freeze('snap dance laugh count strong joke whistle good-luck selfie jump sneeze gift microphone medal wow love meet facepalm phew goodbye'.split(' '));
