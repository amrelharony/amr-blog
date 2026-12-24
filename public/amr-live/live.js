// Amr as one figure that never stops moving. His body, arms, head and face are separate
// pictures (live.webp and face.webp) that hang on joints, so that an arm
// travels from one gesture to the next, the eyes lead the head, and he breathes between.
// amr-sprite.js decides what he does and when; this file decides how it looks.
// Measures are units of the 192 × 256 stage. Left and right are those of the screen.
import { takes, keeps, again, alike, cue, sheet as drawn, known as movement, has, through, gone, ready, prepare, fetchAhead } from './takes.js';
export { prepare, fetchAhead };
export * from './wind.js';
/** Where he holds on to an edge while he climbs, as a share of the height of his stage. And where these files are. */
export const LEDGE = 3 / 256, HERE = import.meta.url;
import { around, faces, feeling, heads, hold, openFaces, openHeads, shape, shut, spoken, worn as felt } from './heads.js';

const MIDDLE = 94, FLOOR = 248, NECK = [93, 88];
const STAND = { k: .89, x: 10.235, y: 1.08 }, SIT = { k: .95, x: 3.65, y: 3.51 };
const rad = Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * t * (t * (t * 6 - 15) + 10);
const step = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const any = list => list[Math.floor(Math.random() * list.length)];
const between = (a, b) => a + Math.random() * (b - a);

// What he does. Each beat: milliseconds, arms (left, or left+right), eyes, brows, mouth and then
// whatever else moves: roll, yaw and pitch of the head, hip, lean, crouch and lift of the shoulders,
// hop (a jump), the swing of a hand (move), and where he looks (see). A dot changes nothing.
// `hold` is the beat that a long press keeps, `loop` the one he starts again from.
const acts = {
  rest: ['0 rest bright soft smile'],
  gaze: ['0 . . . .'],
  blink: ['400 . . . . blink'],
  wink: ['420 . wink-left happy half-right roll:-4', '260 . smile happy smile roll:-2'],
  wave: ['820 wave bright happy grin roll:-4 move:wave hip:1.5', '760 wave2 smile happy grin roll:-2 move:wave hip:.8', '420 . bright soft smile roll:-1'],
  goodbye: ['1300 wave2 smile happy grin roll:-5 move:wave', '500 rest wink-left happy smile roll:-3'],
  listen: ['1500 ear right up smile roll:6 lean:-1.6 yaw:-.3', '900 . lid-1 up smile roll:7 pitch:.25', '700 . bright happy smile roll:4 pitch:-.1'],
  attentive: ['900 ear bright up smile roll:6 lean:-2', '700 . wide high oh roll:3', '700 rest bright happy smile roll:-1'],
  think: ['900 chin up-right doubt-right think roll:4 yaw:.4 pitch:-.4', '800 . up up think roll:2 pitch:-.6', '900 . up-left doubt-left rest roll:-4 yaw:-.4 pitch:-.3', '700 . focus down rest roll:0 pitch:.3 move:tap'],
  write: ['1500 write down down rest pitch:.8 roll:3 move:write', '900 . down soft think pitch:.7 roll:-2 move:write', '700 . up up smile pitch:-.1 roll:1'],
  talk: ['900 rest+shrug bright up ah roll:-2 move:beat', '900 small bright happy ee roll:2 move:beat', '900 shrug smile soft smile roll:-1 move:beat', '700 rest bright soft smile'],
  approve: ['1300 thumb bright happy grin roll:-4 pitch:.3 crouch:1 move:push', '500 . smile happy smile pitch:0'],
  caution: ['900 stop worry worry rest roll:-2 lean:1.5', '900 shrug worry worry sigh roll:4 lift:3', '600 rest moved soft smile'],
  read: ['1300 read down-left down rest pitch:.8 roll:1', '1200 . down soft rest pitch:.8 roll:-1', '1200 . down-right soft smile pitch:.75 roll:-2', '700 . bright up smile pitch:0'],
  highlight: ['900 write focus down rest pitch:.6 move:write', '900 idea bright high grin pitch:-.2 roll:-3'],
  pat: ['700 rest lid-1 soft smile pitch:.6 crouch:2 roll:4', '900 . smile happy grin pitch:.3 roll:-5', '700 love moved happy smile roll:3', '500 rest smile soft smile'],
  'high-five': ['240 wave wide high oh crouch:3', '900 high laugh happy laugh hop:5 roll:-4 lean:-2', '600 yes bright happy grin roll:2'],
  balance: ['420 shrug down worry grimace lean:-3 roll:5 hip:-3', '420 . wide high oh lean:3 roll:-5 hip:3', '420 . down worry bite lean:-1.5 roll:2 hip:-1', '700 rest smile happy sigh lift:-1'],
  play: ['260 fist focus determined proud lean:2', '700 strong playful happy cheeky roll:-5 hip:2 move:flex', '700 shrug laugh happy laugh roll:3 move:laugh'],
  thanks: ['900 love moved happy smile roll:4 pitch:.3', '700 . smile soft smile roll:2 pitch:.9 crouch:2', '500 rest bright soft smile'],
  bashful: ['900 far down-left worry half-left roll:-7 pitch:.6 hip:-2 yaw:-.4', '900 . smile happy bite roll:-5 pitch:.3 hip:-2', '600 rest bright soft smile'],
  glance: ['900 rest down up rest pitch:.9 roll:2 lean:-1', '700 shrug bright up smile roll:-3', '400 rest smile soft smile'],
  nod: ['260 . bright happy smile pitch:.9', '220 . . . . pitch:-.2', '260 . smile . . pitch:.7', '300 . bright soft smile pitch:0'],
  shy: ['1100 facepalm closed happy smile roll:-6 pitch:.4', '700 sorry bright happy grin roll:3'],
  'pickup-book': ['800 rest down up smile pitch:.8 crouch:3', '1500 books bright happy grin roll:-3 move:heave', '500 . smile soft smile'],
  shake: ['320 ears squeeze wince grimace crouch:3 roll:-6 lift:3 move:shiver', '900 . wow surprise shock roll:5 move:shiver', '700 rest tired worry sigh roll:-2 lift:-1'],
  spin: ['700 shrug roll wince oh roll:-8 hip:-3 lean:-2', '700 . roll worry sigh roll:8 hip:3 lean:2', '600 hot squeeze wince grimace roll:-3', '500 rest bright happy grin'],
  'look-around': ['600 rest left up rest yaw:-.9 roll:-2', '600 . right up rest yaw:.9 roll:2', '500 . up high smile pitch:-.7', '400 . bright happy smile'],
  coffee: ['900 coffee bright happy smile roll:-3', '1100 sip lid-3 soft rest pitch:-.3 roll:3', '1000 coffee smile happy smile roll:-2 lift:-1', '500 . bright soft proud'],
  lapels: ['900 jacket proud determined proud roll:3 lift:1 move:tug', '900 . bright happy grin roll:-3 pitch:-.2'],
  hair: ['700 hot up up rest pitch:-.3 roll:4 move:stroke', '700 . smile happy smile roll:-4 move:stroke', '500 point playful happy cheeky roll:-5'],
  bird: ['315 rest up-right surprise oh yaw:.4 pitch:-.4', '310 idea up-left up smile yaw:-.3 pitch:-.3', '420 . left happy grin yaw:-.5', '310 . up-left happy smile yaw:-.5 pitch:-.3', '510 four up-left soft smile yaw:-.4 pitch:-.5 move:wave'],
  pen: ['800 write down soft smile pitch:.7 move:write', '900 snap bright high grin roll:-3', '600 rest smile soft smile'],
  gift: ['900 envelope bright high grin roll:-3 hop:2', '1100 . smile happy grin roll:3'],
  compare: ['800 shrug left down think yaw:-.5 roll:-3 move:weigh', '800 . right doubt-left think yaw:.5 roll:3 move:weigh', '900 . bright up smile move:weigh'],
  watch: ['1000 watch down down rest pitch:.7 roll:2', '900 . bright up smile roll:-3 move:tap'],
  catch: ['320 yes up surprise ah pitch:-.7', '900 catch down high grin pitch:.6 crouch:3', '700 . bright happy laugh crouch:0 roll:-3'],
  calculate: ['1300 laptop down-right down rest pitch:.7 yaw:.3 move:type', '800 . down-right soft think pitch:.6 yaw:.3 move:type', '900 . bright high smile roll:-2'],
  memo: ['900 note left soft smile yaw:-.4 roll:-3', '1200 . bright up smile roll:-1'],
  search: ['800 magnifier left determined rest yaw:-.4 roll:-3 lean:-1.5', '800 . down-left down think yaw:-.5 pitch:.4 roll:-5 lean:-2 move:scan', '800 . wide high oh yaw:-.2 roll:2'],
  mini: ['700 small focus down think yaw:-.3 roll:-3 pitch:.2', '1000 pinch bright happy smile roll:3 move:beat'],
  sign: ['900 books down soft smile pitch:.6', '1300 . bright happy grin roll:-3 move:heave'],
  birthday: ['700 yes laugh happy laugh hop:6 move:cheer', '900 clap smile happy grin roll:4 move:clap', '700 love bright happy smile roll:-3'],
  selfie: ['900 camera bright up grin roll:-5 yaw:-.2', '700 . wink-left happy cheeky roll:-7', '600 thumb laugh happy laugh roll:-2'],
  call: ['1100 phone right up ah roll:-7 yaw:-.2', '900 . smile happy grin roll:-8 move:nod', '700 . bright soft oh roll:-6'],
  papers: ['900 document left down rest yaw:-.5 roll:-3', '900 . focus soft think yaw:-.4 pitch:.2', '700 . bright up smile'],
  rain: ['1100 catch up high oh roll:3 pitch:-.7', '1300 covered squeeze wince grimace crouch:3 lift:3 roll:-3', '800 rest laugh happy laugh roll:3'],
  sun: ['1500 far up wince grimace pitch:-.4 roll:3', '900 sunglasses smile happy proud roll:-3', '700 thumb bright happy grin roll:-2'],
  cold: ['1500 cold wince worry grimace lift:4 crouch:2 move:shiver', '900 . closed worry sigh lift:3 move:shiver', '500 rest bright soft smile'],
  wind: ['1200 far squeeze wince grimace lean:4 roll:4', '900 jacket worry worry sigh lean:3'],
  night: ['1100 yawn squeeze worry yawn pitch:-.6 lift:3', '900 . sleepy tired sigh pitch:.4 roll:5 lift:-2', '600 rest sleepy tired smile roll:3'],
  yawn: ['1300 yawn squeeze worry yawn pitch:-.6 lift:3', '900 rest sleepy tired sigh roll:4 lift:-2'],
  celebrate: ['520 yes laugh happy laugh hop:8 move:cheer', '520 . bright happy grin hop:7 move:cheer', '900 clap smile happy grin roll:4 move:clap'],
  cheer: ['480 yes laugh happy laugh hop:8 move:cheer', '480 . bright happy grin hop:6 roll:-4 move:cheer', '700 thumb smile happy grin roll:-4'],
  lantern: ['1200 love moved happy smile roll:3', '900 calm smile soft smile pitch:.5'],
  book: ['1600 read down soft smile pitch:.8', '700 . bright happy smile'],
  eureka: ['300 chin up up think pitch:-.4', '1000 idea wow surprise ah hop:4 roll:-3 lift:2', '900 . bright happy grin roll:2 move:beat'],
  idea: ['1000 idea wow surprise ah hop:4 roll:-3', '800 . bright happy grin roll:2 move:beat'],
  inform: ['900 present left up smile yaw:-.5 roll:-4', '1100 . bright happy grin roll:-1 move:beat'],
  shrug: ['1000 shrug up-right high half-right lift:5 roll:6 pitch:-.1', '700 . bright worry smile lift:2 roll:3', '400 rest smile soft smile'],
  point: ['800 point left up smile yaw:-.7 roll:-3 lean:-1.5', '1100 . bright happy grin yaw:-.1 roll:0 move:poke', '500 . left soft smile yaw:-.5'],
  startle: ['420 wow wow surprise shock hop:7 lift:5 lean:3 roll:4', '700 . wide high oh lean:2 lift:3 move:shiver', '700 love lid-3 worry sigh lift:-2 roll:-3', '400 rest smile happy grin'],
  smooth: ['900 jacket down soft rest pitch:.6 move:tug', '700 . bright happy proud roll:-3'],
  gust: ['420 far squeeze wince grimace lean:5 roll:5 lift:3', '380 . wince worry bite lean:3.5 roll:2', '420 . squeeze wince grimace lean:5.5 roll:6'],
  follow: ['900 read down-left soft rest pitch:.8 roll:2', '800 . down soft rest pitch:.8 roll:0', '800 . down-right soft smile pitch:.8 roll:-2', '950 . down-left soft rest pitch:.85 roll:1', '900 . down up rest pitch:.8', '900 . down-right soft rest pitch:.75 roll:-3', '1000 . up up smile pitch:-.1 roll:1', '900 . down-left soft rest pitch:.8 leaf:1'],
  leaf: ['620 read down soft smile pitch:.7 leaf:1', '700 . bright soft smile pitch:.1 roll:-2'],
  leafback: ['620 read down soft smile pitch:.7 leaf:-1', '600 . down-left soft smile pitch:.7'],
  lookup: ['700 read down-left down rest pitch:.8 leaf:1', '700 . down-right down think pitch:.8 leaf:1', '900 . down determined rest pitch:.85 roll:3', '700 . down-left down rest pitch:.8 leaf:-1'],
  gasp: ['1100 read wow surprise shock hop:2 lift:3', '700 . wide high oh pitch:.5'],
  glasses: ['1100 sunglasses bright up smile roll:2', '800 rest smile happy proud roll:-3'],
  company: ['1200 sit down-left soft rest pitch:.7 roll:2', '1100 . down soft rest pitch:.7', '1100 . down-right soft smile pitch:.7 roll:-2', '1300 . down-left soft rest pitch:.75 roll:1', '1100 . down-right up rest pitch:.7 roll:-1', '1200 . down-left soft rest pitch:.7 leaf:1', '1300 . bright soft smile pitch:0 roll:-3', '1200 . down soft smile pitch:.7'],
  turn: ['700 sit down soft smile pitch:.6 leaf:1', '900 . bright happy smile pitch:0 roll:-2', '800 . down-left soft rest pitch:.7'],
  chuckle: ['1200 sit laugh happy laugh roll:-4 move:laugh', '700 . smile happy grin pitch:.2'],
  trick: ['420 catch down soft smile pitch:.7 deck:pack', '520 . down up smile pitch:.6 roll:2 deck:fan', '520 . wide high oh pitch:.1 roll:-2 deck:wide', '520 . down happy smile pitch:.6 roll:3 deck:pack', '520 . bright high smile deck:fan', '900 hold left happy grin roll:-4 deck:offer', '900 . wink-left happy half-right roll:-5 deck:lift'],
  drawn: ['520 hold left up smile yaw:-.4 roll:-3 deck:one', '1500 . bright happy grin roll:-5 deck:face', '2200 . laugh happy laugh roll:-3 deck:face', '2000 . smile happy smile roll:-5 deck:face'],
  note: ['1300 write down down rest pitch:.8 roll:3 move:write', '1100 . down soft think pitch:.7 roll:-1 move:write', '900 . down-right soft rest pitch:.75 roll:2 move:write', '700 . up up smile pitch:-.2 roll:-2'],
  noted: ['700 write down soft smile pitch:.7 move:write', '1100 . bright happy grin pitch:-.1 roll:-3'],
  quote: ['700 write bright up smile roll:3', '1300 note bright happy smile roll:-4 yaw:-.2'],
  lens: ['900 magnifier left determined rest yaw:-.5 roll:-4 lean:-1.5', '900 . down-left down think yaw:-.5 pitch:.4 roll:-5 lean:-2 move:scan', '1000 . wide high oh yaw:-.2 roll:2'],
  explain: ['900 idea bright up ah roll:-3 move:beat', '900 present left soft smile yaw:-.4 roll:-3', '900 . bright happy smile roll:1 move:beat'],
  // His finger stays on what the pointer rests on, for as long as it does.
  aim: ['1500 point bright up smile roll:-3 lean:-1.5 hip:1', '2300 . smile happy smile roll:-1', '2100 . bright soft smile roll:-2 hip:-.5'],
  present: ['1100 present left up smile yaw:-.5 roll:-4', '1200 . bright happy grin yaw:0 move:beat'],
  pointdown: ['900 down down-left up smile yaw:-.4 pitch:.5 roll:-5 lean:-1.5', '800 . bright happy grin move:poke'],
  hush: ['1500 shh bright up rest roll:-3 lean:-1', '700 . wink-left soft smile roll:-5'],
  hurry: ['900 watch down up rest pitch:.7 roll:2 move:tap', '900 . wide high oh roll:-2', '600 . bright worry smile'],
  easy: ['1200 pockets smile soft smile roll:4 hip:2.4 lift:-1', '1100 . bright happy smile roll:-3 hip:-1.5'],
  applaud: ['1500 clap smile happy grin roll:3 move:clap', '700 . laugh happy laugh roll:-3 move:clap'],
  headphones: ['900 headphones bright happy grin pitch:.2', '700 ears closed happy smile roll:3 wear:1 move:groove', '1900 rest smile soft smile roll:2 wear:1 move:groove', '2300 pockets closed happy smile roll:5 wear:1 move:groove', '1700 . bright soft smile roll:-4 wear:1 move:groove', '1900 calm smile up smile roll:-3 wear:1 move:groove', '2100 rest closed soft smile roll:4 wear:1 move:groove', '1300 rest+wave2 bright happy grin roll:-2 wear:1 move:groove'],
  unplug: ['380 ears smile happy smile roll:3 wear:1', '420 headphones bright happy grin roll:-3 pitch:.2', '500 rest bright soft smile'],
  // He yawns, his eyes close, and then he breathes and now and then nods.
  doze: ['1500 yawn squeeze worry yawn pitch:-.6 lift:3 roll:-3', '1200 rest sleepy tired sigh roll:5 pitch:.4 lift:-2', '3000 cold closed soft rest roll:8 pitch:.8 lift:-3 crouch:1 move:sleep', '1300 . closed soft rest roll:13 pitch:1.2 lift:-3 hip:1.5 move:sleep', '420 . lid-2 up rest roll:2 pitch:.1 lift:0', '3200 . closed soft smile roll:-7 pitch:.8 lift:-3 crouch:1 move:sleep'],
  wake: ['420 wow wide high oh lift:4 hop:2', '900 facepalm squeeze worry grimace roll:3 move:stroke', '900 hot smile happy grin roll:-3'],
  standup: ['500 rest bright happy smile crouch:5'],
  // A long press or a repeated one shows the rest of what he can do.
  count: ['520 idea bright up smile', '520 two . happy smile roll:-2', '520 three . up smile roll:2', '520 four . happy grin roll:-2', '700 five smile happy grin roll:2'],
  tap: ['1500 chin up soft sigh move:tap roll:5', '900 watch roll soft sigh roll:-2'],
  snap: ['300 snap focus determined rest', '260 snapped bright high oh', '900 idea bright high grin hop:3 roll:-3'],
  'ask-you': ['1000 you bright doubt-right smile roll:6', '800 rest bright up smile roll:3'],
  me: ['1200 love proud happy proud roll:-3', '500 rest smile soft smile'],
  sorry: ['1200 sorry sad sad sad roll:4 pitch:.5', '700 . moved worry smile'],
  'no-answer': ['1100 shrug worry worry sigh lift:4 roll:5', '700 rest sad worry half-left'],
  no: ['320 stop . down rest yaw:-.6', '320 . . . . yaw:.6', '320 . . . . yaw:-.4', '500 . worry worry smile yaw:0'],
  facepalm: ['1300 facepalm closed wince sigh pitch:.6 roll:-4', '600 shrug roll worry half-right'],
  comfort: ['1300 love moved worry smile roll:5', '800 calm smile soft smile pitch:.4'],
  'not-helpful': ['900 nope worry worry sad roll:-3', '1100 chin focus worry rest roll:-4'],
  joke: ['800 small playful happy cheeky roll:-5', '1200 clap laugh happy laugh move:laugh roll:4'],
  meet: ['1000 five smile happy grin roll:-4', '700 calm bright happy smile'],
  come: ['900 beckon bright happy smile roll:-4 move:beckon', '600 . smile happy grin move:beckon'],
  'good-luck': ['1300 luck bright happy grin roll:-4 move:beat'],
  'fist-bump': ['240 fist focus determined proud lean:2', '900 . bright happy grin lean:-2 move:push'],
  strong: ['1300 strong proud determined proud roll:-4 move:flex', '800 yes squeeze determined grimace move:flex'],
  shoes: ['900 rest down up rest pitch:1 lean:-1.5', '900 down down-left happy smile pitch:.7'],
  dizzy: ['700 shrug roll wince oh roll:-8 hip:-3 lean:-2', '700 . roll worry sigh roll:8 hip:3 lean:2', '600 rest tired worry sigh'],
  jump: ['260 rest focus determined rest crouch:7', '700 yes laugh happy laugh hop:13', '500 . bright happy grin'],
  dance: ['420 yes smile happy grin hip:5 roll:-6 lean:-2 move:cheer', '420 . laugh happy laugh hip:-5 roll:6 lean:2 move:cheer', '420 strong smile happy grin hip:5 roll:-6 lean:-2', '420 clap laugh happy laugh hip:-5 roll:6 move:clap'],
  laugh: ['1500 calm laugh happy laugh move:laugh roll:-3 pitch:-.3', '700 . smile happy grin pitch:.2'],
  whistle: ['1300 pockets up-left up whistle roll:-5 hip:2', '800 . up-right soft whistle roll:4 hip:-2'],
  sneeze: ['520 yawn lid-3 worry yawn pitch:-.8 lift:4', '420 facepalm squeeze wince grimace pitch:1 hop:2 crouch:3', '900 sorry smile worry grin roll:3'],
  wow: ['1400 wow wow surprise shock lift:3 roll:-3', '600 clap bright happy laugh move:clap'],
  hot: ['1200 hot tired worry sigh pitch:-.2 roll:3 move:stroke', '700 . closed soft sigh'],
  phew: ['1100 hot closed worry sigh lift:-2 roll:4 move:stroke', '600 rest smile happy smile'],
  love: ['1500 love moved happy smile roll:-4 move:push', '500 love smile soft smile'],
  medal: ['1500 medal proud happy grin roll:-3 lift:1'],
  flashlight: ['1100 flashlight left determined rest yaw:-.6 move:scan', '700 . bright up smile'],
  microphone: ['1500 mic bright happy ah roll:-3 move:nod', '900 . smile happy grin'],
  stop: ['1200 stop focus determined rest', '500 . bright up smile'],
  ears: ['1200 ears squeeze wince grimace crouch:2', '500 rest bright soft smile'],
  eyes: ['1100 covered . happy grin', '700 yes laugh happy laugh'],
  sunglasses: ['1300 sunglasses proud happy proud roll:-3'],
  callme: ['1300 callme bright happy grin roll:-6 move:beat', '500 rest wink-left happy smile']
};
acts.say = {
  open: ['900 shrug/pocket bright happy ah roll:-2 move:beat', '1300 . smile soft smile roll:2 move:beat', '1300 rest+shrug up-left up smile roll:3 move:beat', '1100 shrug bright happy smile roll:-1 move:beat'],
  point: ['900 point left up smile yaw:-.5 roll:-3', '1300 . bright happy smile roll:0 move:poke', '1300 present left soft smile yaw:-.3 roll:-2 move:beat'],
  up: ['900 up wide surprise ah pitch:-.4 roll:-3', '1300 . bright high grin roll:2 move:beat', '1200 idea bright up smile roll:-1 move:beat'],
  two: ['900 two bright up smile roll:3', '1300 . left up smile roll:-3 move:beat', '1300 shrug/pocket smile happy smile move:beat'],
  three: ['900 three bright up smile roll:3', '1300 . left up smile roll:-3 move:beat', '1300 calm smile happy smile move:beat'],
  small: ['900 small focus down think roll:-4', '1300 . focus doubt-left think roll:-2 move:beat', '1300 . smile soft smile roll:2'],
  grow: ['900 yes wide high grin lift:2', '1200 shrug bright happy grin roll:-3 move:beat', '1300 fist smile happy grin roll:3 move:beat'],
  care: ['900 stop worry worry rest', '1300 calm focus frown rest roll:-3 move:beat', '1300 . worry worry sigh roll:3 move:beat'],
  ask: ['900 shrug up-right doubt-right think roll:5 lift:3', '1300 chin up-left doubt-left think roll:-5', '1300 shrug/pocket bright high smile roll:2 move:beat'],
  heart: ['900 love moved soft smile roll:4', '1300 . smile happy smile roll:-3', '1300 calm moved soft smile roll:1 move:beat'],
  calm: ['900 calm smile soft smile roll:2', '1300 . up-right up smile roll:-3', '1300 shrug bright soft smile move:beat'],
  firm: ['900 fist focus determined rest', '1300 . proud determined proud roll:-3 move:beat', '1300 calm bright up smile roll:2 move:beat'],
  jacket: ['900 jacket proud determined proud roll:3', '1300 . bright happy smile roll:-2 move:tug', '1300 shrug/pocket smile soft smile move:beat'],
  clap: ['900 clap laugh happy laugh roll:-4 move:clap', '1200 . bright happy grin roll:4 move:clap', '1300 love smile happy grin'],
  easy: ['900 pockets bright soft smile roll:3 hip:2', '1300 rest+pocket left up smile roll:-3', '1300 shrug/pocket smile soft smile hip:-1 move:beat'],
  down: ['900 down down-left up smile roll:-5 pitch:.3', '1300 . bright happy smile move:poke', '1300 point down-left soft smile roll:-3 move:beat']
};
acts.with = ['900 shrug/pocket left high ah yaw:-.4 roll:-4', '1500 . bright happy smile roll:0', '1500 . up-left up smile yaw:-.2 roll:-3', '1500 . smile happy grin roll:2'];
// The turns of a phone.
Object.assign(acts, {
  'gyro-turn-left': ['1040 shrug left high oh yaw:-1 lean:-3 hip:-3 roll:-4'], 'gyro-turn-right': ['1040 shrug right high oh yaw:1 lean:3 hip:3 roll:4'],
  'gyro-sweep-left': ['1065 shrug left worry grimace lean:-6 hip:-4 roll:7'], 'gyro-sweep-right': ['1065 shrug right worry grimace lean:6 hip:4 roll:-7'],
  'gyro-pitch-forward': ['1145 catch down high oh pitch:1 crouch:5'], 'gyro-pitch-back': ['1100 wow up surprise oh pitch:-1 lift:3 lean:1'],
  'gyro-twist': ['500 yes roll wince oh roll:-9 lean:-5 hip:-5', '805 . laugh happy laugh roll:6 lean:3 hip:3']
});
const holds = { wave: 0, listen: 0, approve: 0, 'high-five': 1, attentive: 0, pat: 1, balance: 1, play: 1, bird: 2, gift: 1, watch: 1, selfie: 0, call: 1, papers: 1, catch: 1, coffee: 0 };
const loops = { aim: 1, follow: 0, company: 0, lookup: 0, gust: 0, headphones: 2, doze: 2 };
// He can look at the visitor or the pointer while he does these.
const free = new Set(['rest', 'gaze', 'blink', 'wave', 'easy', 'approve', 'talk', 'inform', 'present', 'memo', 'sign', 'aim']);
// And here his head goes where the movement says.
/** With these eyes he looks at us, whatever his head does. */
const ownFace = new Set(['wink-left', 'wink-right', 'roll', 'wince', 'playful']);
/** What he holds to his face here is drawn for a head that looks at us. */
const props = new Set(['coffee', 'call', 'headphones', 'listening', 'sunglasses', 'sun', 'facepalm', 'bashful', 'shush', 'hush', 'selfie', 'microphone', 'search', 'magnifier', 'sneeze', 'yawn', 'whistle', 'spin', 'dizzy', 'ears', 'eyes', 'hair', 'think', 'doze', 'night']);
const turning = new Set(['look-around', 'present', 'inform', 'point', 'pointdown', 'explain']);
const alias = {
  pickup: 'wave', hello: 'wave', greet: 'wave', greeting: 'wave', idle: 'rest', neutral: 'rest', still: 'rest', listening: 'listen', thinking: 'think',
  talking: 'talk', speak: 'talk', speaking: 'talk', offline: 'no-answer', online: 'approve', success: 'approve', saved: 'noted', 'thumbs-up': 'approve',
  peek: 'attentive', writing: 'write', reading: 'read', shake: 'shake', jacket: 'lapels', 'fix-jacket': 'lapels', fingertips: 'easy', apology: 'sorry',
  find: 'search', look: 'look-around', 'look-far': 'sun', show: 'present', small: 'mini', 'high-five': 'high-five', luck: 'good-luck', fist: 'fist-bump',
  facepalm: 'facepalm', pockets: 'easy', clap: 'applaud', yes: 'cheer', startle: 'startle', fright: 'startle', shh: 'hush',
  books: 'sign', camera: 'selfie', magnifier: 'search', laptop: 'calculate', document: 'papers', envelope: 'gift', 'sticky-note': 'memo',
  'point-up': 'say-up', 'point-down': 'pointdown', two: 'say-two', three: 'say-three', phone: 'call', 'coffee-sip': 'coffee',
  // What he plays from drawn sheets, for as long as those are not here.
  tapping: 'calculate', unsure: 'think', result: 'approve', 'weigh-left': 'compare', 'weigh-right': 'compare', 'pull-left': 'present', 'pull-right': 'present',
  host: 'microphone', puzzled: 'think', wobble: 'pickup-book', typing: 'write', sent: 'approve', shift: 'easy', setoff: 'easy', arrive: 'easy', 'setoff-left': 'easy', 'arrive-left': 'easy',
  'head-left': 'look-around', 'head-right': 'look-around', 'head-up-left': 'look-around', 'head-down-left': 'glance', lean: 'easy',
  glide: 'gust', soar: 'gust', fly: 'gust', rocket: 'cheer', fall: 'startle', duck: 'gust', run: 'gust', 'run-back': 'gust', touchdown: 'standup', skid: 'balance', breathless: 'phew',
  tiptoe: 'point', kneel: 'pointdown', 'lean-in': 'attentive', 'turned-left': 'easy', 'turned-right': 'easy', push: 'present', haul: 'present', 'let-go': 'easy', 'let-go-haul': 'easy', folded: 'easy', stretch: 'yawn', floor: 'read',
  'skate-left': 'easy', 'skate-right': 'easy', 'roll-in-left': 'easy', 'roll-in-right': 'easy', slip: 'balance',
  'close-umbrella': 'smooth', 'wave-off': 'wave', 'cool-down': 'phew', 'step-off': 'smooth', dangle: 'startle', dropped: 'startle', landed: 'standup',
  'paper-plane': 'approve', climb: 'attentive', 'climb-down': 'smooth', ponder: 'think', idea: 'eureka', tell: 'inform', told: 'easy'
};
const objects = new Set(['note', 'write', 'read', 'coffee', 'sip', 'magnifier', 'document', 'envelope', 'medal', 'flashlight', 'camera', 'books', 'laptop', 'mic', 'sunglasses', 'headphones', 'phone', 'hold']);
const same = { sip: 'coffee' };
/** Cards: [x, y, degrees, size, how far it is turned to its face]. */
const decks = {
  pack: Array.from({ length: 9 }, (_, i) => [93 + i * .3, 112 - i * .4, 0, .62, 0]),
  fan: Array.from({ length: 9 }, (_, i) => { const a = (i - 4) * 12; return [93 + Math.sin(a * rad) * 26, 124 - Math.cos(a * rad) * 23, a, .6, 0]; }),
  wide: Array.from({ length: 9 }, (_, i) => { const a = (i - 4) * 19; return [93 + Math.sin(a * rad) * 34, 124 - Math.cos(a * rad) * 38, a, .6, 0]; }),
  offer: Array.from({ length: 9 }, (_, i) => { const a = i * 9 - 44; return [52 + Math.sin(a * rad) * 24, 88 - Math.cos(a * rad) * 24, a, .72, 0]; }),
  lift: Array.from({ length: 9 }, (_, i) => { const a = i * 9 - 44, r = i === 5 ? 36 : 24; return [52 + Math.sin(a * rad) * r, 88 - Math.cos(a * rad) * r, a, .72, 0]; }),
  one: Array.from({ length: 9 }, (_, i) => [60, 66, 10, i === 5 ? 1.02 : .02, 0]),
  face: Array.from({ length: 9 }, (_, i) => [60, 66, 7, i === 5 ? 1.06 : .02, 1])
};

function find(name) {
  if (typeof name !== 'string') return null;
  if (name.startsWith('say-')) return acts.say[name.slice(4)] ?? null;
  if (name.startsWith('with-')) return acts.with;
  if (name === 'say' || name === 'with') return null;
  if (name.startsWith('gaze-')) return acts.gaze;
  if (/^79:/.test(name)) {
    const pose = art?.poses[Number(name.slice(3)) - 1];
    return pose ? Object.hasOwn(acts, pose) ? acts[pose] : find(alias[pose]) : null;
  }
  const key = name.startsWith('200:') ? name.slice(4) : name;
  if (Object.hasOwn(alias, key) && alias[key] !== key) return find(alias[key]);
  return Object.hasOwn(acts, key) ? acts[key] : null;
}
const beats = new Map();
function beat(line) {
  if (beats.has(line)) return beats.get(line);
  const [time, pose, eyes = '.', brows = '.', mouth = '.', ...rest] = line.split(' ');
  const more = Object.fromEntries(rest.map(word => { const [key, value = '1'] = word.split(':'); return [key, Number.isNaN(Number(value)) ? value : Number(value)]; }));
  const read = { time: Number(time), pose, eyes, brows, mouth, more };
  beats.set(line, read);
  return read;
}
/** For the tests, which look every beat up in the pictures. */
export { acts, alias, beat, decks };
export const supports = name => name === 'walk' || find(name) !== null || ready(name);
export { ready };
/** Whether a movement is played from a drawn sheet, once that is loaded. */
export const played = has;
/** Where his open palm is in a beat, in units of his stage, and how long it takes to get there. */
export function palm(name, index) {
  if (!name.startsWith('with-') || !ready(name)) return null;
  const { sheet, cell, move } = cue(takes.with[index]);
  return { place: drawn(sheet).palms[cell], time: move };
}
/** What someone finds who goes on pressing his name. */
export const gallery = Object.freeze('snap dance laugh count strong joke whistle good-luck selfie jump sneeze gift microphone flashlight medal wow love meet ears eyes facepalm sunglasses phew goodbye'.split(' '));
/** How long each beat lasts, the beat that a long press keeps and the one a lasting reaction repeats from. */
export function timing(name) {
  if (name === 'walk') return { times: [900], hold: 0, loop: 0 };
  if (ready(name)) { const own = movement(name), lines = takes[own]; return { times: lines.map(line => cue(line).time), hold: keeps[own] ?? lines.length - 1, loop: again[own] ?? -1, take: true }; }
  const act = find(name);
  return act && { times: act.map(line => beat(line).time), hold: holds[name] ?? 0, loop: loops[name] ?? (/^(say|with)-/.test(name) ? 0 : -1) };
}

let art, opening, gl, program, broken = false;
async function picture(url) {
  const image = new Image();
  image.decoding = 'async';
  image.src = url;
  await image.decode();
  return image;
}
/** Loads the pictures once. Resolves to false where he can't be drawn like this. */
export function open() {
  return opening ??= (async () => {
    const here = file => new URL(file, import.meta.url).href;
    const json = async file => { const answer = await fetch(here(file)); if (!answer.ok) throw Error(file); return answer.json(); };
    const [live, old] = await Promise.all([json('live.json'), json('../amr-279/parts.json')]);
    if (!start()) return false;
    const [sheet, face] = await Promise.all([picture(here('live.webp')), picture(here('face.webp'))]);
    const parts = {};
    for (const [name, [x, y, w, h, left, top]] of Object.entries(live.parts)) parts[name] = { x, y, w, h, left, top };
    art = { parts, joints: live.joints, scale: live.scale, sheet, size: live.size, face, faceSize: old.files.face.size, faces: old.sprites, speech: old.speech,
      poses: old.poses.map(file => file.replace(/^poses\/amr-\d+-|\.webp$/g, '')) };
    upload();
    return true;
  })().catch(() => { opening = undefined; return false; });
}

const VERTEX = `#version 300 es
uniform vec4 stage; in vec2 at, from, kind; in vec4 frame; out vec2 uv; flat out float sheet; flat out vec4 box; out float seen;
void main() { uv = from; box = frame; sheet = kind.x; seen = kind.y; vec2 place = (at - stage.xy) / stage.zw; gl_Position = vec4(place.x * 2. - 1., 1. - place.y * 2., 0., 1.); }`;
const FRAGMENT = `#version 300 es
precision mediump float;
uniform sampler2D live, face, film, turned, felt, film2, film3, film4; in vec2 uv; flat in float sheet; flat in vec4 box; in float seen; out vec4 color;
void main() {
  if (uv.x < box.x || uv.y < box.y || uv.x > box.z || uv.y > box.w) discard; // the picture next to it
  if (sheet > 8.) { color = vec4(seen); return; }
  color = (sheet < .5 ? texture(live, uv) : sheet < 1.5 ? texture(face, uv) : sheet < 2.5 ? texture(film, uv) : sheet < 3.5 ? texture(turned, uv) : sheet < 4.5 ? texture(felt, uv) : sheet < 5.5 ? texture(film2, uv) : sheet < 6.5 ? texture(film3, uv) : texture(film4, uv)) * seen; }`;
const FLOATS = 10, vertices = new Float32Array(FLOATS * 21000);
/** What a canvas shows of the world around him: left, top, width and height. An umbrella needs more of it than he does. */
const STAGE = [0, 0, 192, 256];
let count = 0, textures = [], view;
function start() {
  if (gl) return !broken;
  const canvas = document.createElement('canvas');
  canvas.width = 384; canvas.height = 512;
  gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: true, powerPreference: 'low-power' });
  if (!gl) { broken = true; return false; }
  canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); broken = true; });
  canvas.addEventListener('webglcontextrestored', () => { if (build() && art) upload(); });
  return build();
}
function build() {
  program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  broken = !gl.getProgramParameter(program, gl.LINK_STATUS);
  if (broken) return false;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, vertices.byteLength, gl.DYNAMIC_DRAW);
  ['at', 'from', 'kind', 'frame'].forEach((name, i) => {
    const place = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(place);
    gl.vertexAttribPointer(place, i === 3 ? 4 : 2, gl.FLOAT, false, FLOATS * 4, i * 8);
  });
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  ['live', 'face', 'film', 'turned', 'felt', 'film2', 'film3', 'film4'].forEach((name, i) => gl.uniform1i(gl.getUniformLocation(program, name), i));
  view = gl.getUniformLocation(program, 'stage');
  textures = [];
  films.clear();
  for (const slot of slots) slot.image = null;
  return true;
}
function texture(unit, image) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  textures[unit] ??= gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, textures[unit]);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
}
// The last few pictures of whole figures stay with the graphics card, and four of them can be used at once.
const films = new Map(), slots = [2, 5, 6, 7].map(unit => ({ unit, image: null }));
/** Puts a picture on the unit that was not used for longest, unless it still has one. */
function film(image) {
  let i = slots.findIndex(slot => slot.image === image);
  if (i < 0) {
    i = 0;
    const slot = slots[0], made = films.get(image);
    if (made) { gl.activeTexture(gl.TEXTURE0 + slot.unit); gl.bindTexture(gl.TEXTURE_2D, made); films.delete(image); }
    else { textures[slot.unit] = undefined; texture(slot.unit, image); }
    slot.image = image;
    films.set(image, made ?? textures[slot.unit]);
    if (films.size > 7) { const [oldest, gone] = films.entries().next().value; gl.deleteTexture(gone); films.delete(oldest); for (const other of slots) if (other.image === oldest) other.image = null; }
  }
  const [slot] = slots.splice(i, 1);
  slots.push(slot);
  return slot.unit;
}
function upload() {
  texture(0, art.sheet);
  texture(1, art.face);
  if (heads()) texture(3, heads().picture);
  if (faces()) texture(4, faces().picture);
}
/** Loads his thirteen turned heads, for later. Without them his own one bends. */
export const turnHeads = () => openHeads(picture, () => { if (gl && !broken && art) texture(3, heads().picture); });
/** Loads what he says and feels while his head is turned, for later. */
export const turnFaces = () => openFaces(picture, () => { if (gl && !broken && art) { texture(3, heads().picture); texture(4, faces().picture); } });

// Corners that are laid over what is there, that cut a hole into it, or that go under it where such a hole is.
let runs = [], mode = 'over';
function lay(next) {
  if (count > (runs.at(-1)?.[1] ?? 0)) runs.push([mode, count]);
  mode = next;
}
function clean() { count = 0; runs = []; mode = 'over'; }
const LAYING = { over: () => [gl.ONE, gl.ONE_MINUS_SRC_ALPHA], cut: () => [gl.ZERO, gl.ONE_MINUS_SRC_ALPHA], under: () => [gl.ONE_MINUS_DST_ALPHA, gl.ONE], behind: () => [gl.ONE_MINUS_DST_ALPHA, gl.ONE] };
function flush() {
  lay('over');
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, vertices.subarray(0, count * FLOATS));
  let from = 0;
  for (const [how, to] of runs) {
    gl.blendFunc(...LAYING[how]());
    if (how === 'cut') { gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.ALWAYS, 1, 1); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE); }
    else if (how === 'under') { gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 1, 1); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP); }
    else gl.disable(gl.STENCIL_TEST);
    gl.drawArrays(gl.TRIANGLES, from, to - from);
    from = to;
  }
}

const point = new Float64Array(2), frame = new Float32Array(4);
const within = (width, height, x, y, w, h) => frame.set([x / width, y / height, (x + w) / width, (y + h) / height]);
function vertex(x, y, u, v, sheet, seen) {
  const i = count++ * FLOATS;
  vertices[i] = x; vertices[i + 1] = y; vertices[i + 2] = u; vertices[i + 3] = v; vertices[i + 4] = sheet; vertices[i + 5] = seen;
  vertices.set(frame, i + 6);
}
const net = new Float64Array(5 * 600);
/** A picture as a net of `cols` × `rows` that `move` bends: it puts a place of the stage into `point`. */
function spread(sheet, [width, height], [x, y, w, h], [left, top, wide, high], cols, rows, move, seen = 1) {
  let n = 0;
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    move(left + wide * i / cols, top + high * j / rows, i / cols, j / rows);
    net[n++] = point[0]; net[n++] = point[1]; net[n++] = (x + w * i / cols) / width; net[n++] = (y + h * j / rows) / height; net[n++] = seen;
  }
  within(width, height, x, y, w, h);
  weave(sheet, cols, rows);
}
function weave(sheet, cols, rows) {
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const a = (j * (cols + 1) + i) * 5, b = a + 5, c = a + (cols + 1) * 5, d = c + 5;
    for (const k of [a, b, c, c, b, d]) vertex(net[k], net[k + 1], net[k + 2], net[k + 3], sheet, net[k + 4]);
  }
}

// An arm is worked out as if it were the left one: shoulder, and the direction and length of the
// upper arm, the forearm and the hand.
function bones([sx, sy, ex, ey, wx, wy, hx, hy], flip) {
  const x = flip ? v => 2 * MIDDLE - v : v => v;
  const bone = (ax, ay, bx, by) => [Math.atan2(by - ay, x(bx) - x(ax)), Math.hypot(bx - ax, by - ay)];
  return [x(sx), sy, ...bone(sx, sy, ex, ey), ...bone(ex, ey, wx, wy), ...bone(wx, wy, hx, hy)];
}
const known = new Map();
/** The picture of an arm: his own for that side, or the other one in the mirror. */
function limb(side, name) {
  const key = side + ':' + name;
  if (known.has(key)) return known.get(key);
  const other = (side === 'l' ? 'r:' : 'l:') + name, from = art.parts[key] ? key : art.parts[other] ? other : null;
  if (!from) return limb(side, side === 'l' ? 'rest' : 'pocket');
  const joints = art.joints[from], right = from[0] === 'r';
  const found = { name, part: art.parts[from], alone: art.parts['h' + from], bones: bones(joints, right), hand: joints[8], right };
  known.set(key, found);
  return found;
}
/** The arm of a drawn figure, cut out of its picture, so that it can go on to where the next one has it. */
function drawnArm(sheet, cell, side) {
  const i = side === 'l' ? 0 : 1, joints = sheet.arms?.[cell]?.[i], right = side === 'r';
  if (!joints) return null;
  const limbs = sheet.limbs ??= new Map(), key = cell + side;
  if (limbs.has(key)) return limbs.get(key);
  const part = ([x, y, w, h, left, top]) => ({ x, y, w, h, left: sheet.stage[0] + left / 2, top: sheet.stage[1] + top / 2, image: sheet.image, size: sheet.size, scale: 2 });
  const hand = sheet.hands[cell]?.[i], [, , , , , , , , reach, behind] = joints;
  const found = { name: `${sheet.name}#${cell + 1}`, part: part(sheet.cells[cell]), alone: hand ? part(hand) : null, bones: bones(joints, right), hand: reach, right, drawn: true, tucked: !hand, thing: sheet.name === 'coffee' && !right ? 'coffee' : '', behind: !!behind };
  limbs.set(key, found);
  return found;
}
/** What an arm holds. */
const thing = arm => arm.thing ?? (objects.has(arm.name) ? same[arm.name] ?? arm.name : '');
const BEHIND = [66, 97, 60, 123, 76, 136, 90, 138];
const turned = (from, to) => ((to - from) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI;
const elbow = b => turned(b[2], b[4]), wrist = b => turned(b[4], b[6]);
/** How far an elbow turns. It opens on its way, and only passes the folded arm if that is much closer. */
function hinge(from, to) {
  const open = to - from, folded = open - Math.sign(open) * 2 * Math.PI;
  return Math.abs(folded) < FOLDED ? folded : open;
}
const FOLDED = 2.6;
/** Whether a hand can be seen without the picture of its arm. */
const shows = arm => !hidden(arm) && (!objects.has(arm.name) || !!arm.alone);
const hidden = arm => arm.name === 'pocket' || arm.name === 'pockets' || !!arm.tucked;
/** The way from one position of the arm to another. The hand follows the arm. */
function travel(a, b, t, out, first = 0, end = 1) {
  const go = v => { const from = ease(first); return (ease(mix(first, end, clamp(v, 0, 1))) - from) / (ease(end) - from); };
  // The hand comes last, unless the arm is on its way through.
  const whole = first === 0 && end === 1, s = go(whole ? t * 1.12 : t), f = whole ? go(t * 1.12 - .05) : s, h = whole ? go(t * 1.15 - .15) : s;
  out[0] = mix(a[0], b[0], s); out[1] = mix(a[1], b[1], s);
  const upper = turned(a[2], b[2]), fore = upper + hinge(elbow(a), elbow(b)), hand = fore + wrist(b) - wrist(a);
  // Seen from the front, a forearm that swings up comes toward the viewer and looks shorter.
  const near = 1 - .34 * Math.sin(Math.PI * f) * Math.min(1, Math.abs(fore) / Math.PI) ** 1.4;
  out[2] = a[2] + upper * s; out[3] = mix(a[3], b[3], s) * (1 - .1 * Math.sin(Math.PI * s) * Math.abs(upper) / Math.PI);
  out[4] = a[4] + fore * f; out[5] = mix(a[5], b[5], f) * near;
  out[6] = a[6] + hand * h; out[7] = mix(a[7], b[7], h);
  return out;
}
/**
 * When the picture of a gesture gives way to the arm of two halves, and when the next one takes over.
 * A picture of a sleeve only bends a little before it looks torn.
 */
function path(start, first, to) {
  // A hand in a pocket is not in its picture, and stays there if it can.
  if (hidden(first) && hidden(to)) return { leave: 1, change: .5 };
  const now = [], off = b => Math.abs(turned(elbow(now), elbow(b))) + Math.abs(Math.log(now[5] / b[5])) * .6;
  let leave = hidden(first) ? .1 : 1, arrive = 0;
  for (let t = .04; t < 1; t += .04) {
    travel(start, to.bones, t, now);
    if (leave === 1 && !(first.bones && off(first.bones) < BENT / 2)) leave = t - .04;
    if (off(to.bones) > BENT) arrive = t;
  }
  if (hidden(to)) { leave = Math.min(leave, .3); arrive = Math.max(arrive, .74); }
  // In front of his own sleeve a hand is in the picture of that sleeve, and an arm that points at us is too short to be stretched.
  if (folded(first)) leave = Math.min(leave, .02);
  if (folded(to)) arrive = Math.max(arrive, .86);
  return leave < 1 && arrive > leave ? { leave, change: Math.min(.92, arrive) } : { leave: 1, change: clamp(arrive, .4, .9) };
}
const BENT = .22, folded = arm => !!arm.drawn && (Math.abs(elbow(arm.bones)) > 1.9 || arm.bones[5] < 15);
const STATIONS = [-1, -.5, 0, .2, .4, .6, .75, .88, 1, 1.12, 1.25, 1.45, 1.65, 1.82, 2, 2.2, 2.5, 2.8, 3, 3.35, 3.7, 4];
const across = [-1, -.84, 0, .84, 1];
const places = [new Float64Array(STATIONS.length * 3), new Float64Array(STATIONS.length * 3)];
// Something square in his hand needs more room than the hand itself.
const room = hand => hand > 14 ? hand * 1.55 + 3 : Math.max(13, hand + 5);
/** Points along an arm. `own` is how it was drawn: its joints turn on from there, so a folded arm does not flip over. */
function skeleton(b, hand, out, own = b) {
  const [sx, sy, a1, l1, a2, l2, a3, l3] = b;
  const ex = sx + Math.cos(a1) * l1, ey = sy + Math.sin(a1) * l1, wx = ex + Math.cos(a2) * l2, wy = ey + Math.sin(a2) * l2;
  const hx = wx + Math.cos(a3) * l3, hy = wy + Math.sin(a3) * l3;
  const fold = elbow(own) + turned(elbow(own), elbow(b)), turn = wrist(own) + turned(wrist(own), wrist(b));
  STATIONS.forEach((u, i) => {
    let x, y, a;
    if (u <= 0) { x = sx + Math.cos(a1) * 9 * u; y = sy + Math.sin(a1) * 9 * u; a = a1; }
    else if (u <= 1) { x = mix(sx, ex, u); y = mix(sy, ey, u); a = a1 + fold * .5 * step(.55, 1, u); }
    else if (u <= 2) { x = mix(ex, wx, u - 1); y = mix(ey, wy, u - 1); a = a2 - fold * .5 * (1 - step(1, 1.45, u)) + turn * .5 * step(1.65, 2, u); }
    else if (u <= 3) { x = mix(wx, hx, u - 2); y = mix(wy, hy, u - 2); a = a3 - turn * .5 * (1 - step(2, 2.5, u)); }
    else { const far = room(hand) * (u - 3); x = hx + Math.cos(a3) * far; y = hy + Math.sin(a3) * far; a = a3; }
    out[i * 3] = x; out[i * 3 + 1] = y; out[i * 3 + 2] = a;
  });
  return out;
}
/** A strip of a picture, laid along other points than the ones it was drawn on. */
function ribbon(part, from, to, count, wide, seen, mirrored, place) {
  const { image, size: [width, height] = art.size, scale: k = art.scale } = part;
  let n = 0;
  for (let i = 0; i < count; i++) for (const v of across) {
    const o = i * 3, w = wide(i, v) * v;
    const ux = from[o] - Math.sin(from[o + 2]) * w, uy = from[o + 1] + Math.cos(from[o + 2]) * w;
    place(to[o] - Math.sin(to[o + 2]) * w, to[o + 1] + Math.cos(to[o + 2]) * w);
    net[n++] = point[0]; net[n++] = point[1];
    net[n++] = (part.x + ((mirrored ? 2 * MIDDLE - ux : ux) - part.left) * k) / width;
    net[n++] = (part.y + (uy - part.top) * k) / height;
    net[n++] = seen(i, v);
  }
  within(width, height, part.x - 1, part.y - 1, part.w + 2, part.h + 2);
  weave(image ? film(image) : 0, across.length - 1, count - 1);
}
/** Cuts an arm out of the picture it is in, a little further than it goes. */
function cutArm(arm, side, bend, seen) {
  if (seen <= .003) return;
  const place = (x, y) => bend(side < 0 ? x : 2 * MIDDLE - x, y), line = skeleton(arm.bones, 12, places[0]);
  let n = 0;
  for (let i = 0; i < STATIONS.length; i++) for (const v of across) {
    const o = i * 3, w = (WIDE(STATIONS[i]) + 2.2) * v, u = STATIONS[i];
    place(line[o] - Math.sin(line[o + 2]) * w, line[o + 1] + Math.cos(line[o + 2]) * w);
    net[n++] = point[0]; net[n++] = point[1]; net[n++] = net[n++] = 0;
    // His shoulder stays.
    net[n++] = Math.abs(v) === 1 || u > 2.2 ? 0 : seen * clamp((u - .1) * 3, 0, 1);
  }
  frame.fill(0);
  weave(WHITE, across.length - 1, STATIONS.length - 1);
  // A bent sleeve bulges at the elbow, and the cuff is wider than the wrist.
  const [sx, sy, a1, l1, a2, l2] = arm.bones, ex = sx + Math.cos(a1) * l1, ey = sy + Math.sin(a1) * l1, bent = Math.min(1, Math.abs(elbow(arm.bones)) + Math.max(0, 1 - l2 / 20));
  for (const [x, y, r] of [[ex, ey, mix(11, 16, bent)], [ex + Math.cos(a2) * l2, ey + Math.sin(a2) * l2, mix(11.5, 14.5, bent)]]) {
    n = 0;
    for (const v of [0, .84, 1]) for (let i = 0; i <= 12; i++) {
      place(x + Math.cos(i * Math.PI / 6) * r * v, y + Math.sin(i * Math.PI / 6) * r * v);
      net[n++] = point[0]; net[n++] = point[1]; net[n++] = net[n++] = 0; net[n++] = v === 1 ? 0 : seen;
    }
    weave(WHITE, 12, 2);
  }
  if (arm.alone) for (let i = 0; i < 8; i++) { const x = Math.cos(i * Math.PI / 4) * 2.4, y = Math.sin(i * Math.PI / 4) * 2.4; drawHand(arm, arm.bones, seen, (u, v) => place(u + x, v + y)); }
}
/** How much wider this figure is than the plain body that fills it in, at this place. */
function broader(hips, x, y) {
  if (!hips) return 0;
  const [first, by, left, right] = hips, at = clamp((y - first) / by, 0, left.length - 1), i = Math.min(left.length - 2, Math.floor(at)), out = clamp((x - 95) / 26, -1, 1), side = out < 0 ? left : right;
  return mix(side[i], side[i + 1], at - i) * Math.abs(out);
}
const WHITE = 9;
/** Half as wide as a sleeve in a drawn figure. */
const WIDE = u => mix(12, 10.6, clamp(u / 2, 0, 1));
/** Next to a sleeve that hangs down is the jacket, which is not to come along. */
const CLOSE = (u, v) => v < 0 ? mix(12, 9, clamp(u * 3, 0, 1)) : WIDE(u);
const hangs = b => Math.sin(b[2]) > .85 && Math.sin(b[4]) > .8;
/** A sleeve or a trouser leg that follows other bones. It fades into the jacket along its sides. */
function strip(part, own, goal, room, wide, seen, sides, mirrored, place, end = 9) {
  ribbon(part, skeleton(own, room, places[0]), skeleton(goal, room, places[1], own), STATIONS.length, (i, v) => wide(STATIONS[i], v),
    (i, v) => STATIONS[i] === -1 || STATIONS[i] > end || STATIONS[i] < sides && Math.abs(v) === 1 ? 0 : seen, mirrored, place);
}
/**
 * The upper and the lower half of a sleeve, each straight and with a round end at the elbow. They turn
 * around one point, so they fold as far as an arm can. Each line: [part of its length, half its width, more length].
 */
const ELBOW = 9.2, ROUND = [.4, .7, .9, .99].map(d => [d * ELBOW, ELBOW * Math.sqrt(1 - d * d)]);
const HALVES = [
  { name: 's-upper', zero: 9, long: 26, lines: [[0, 3.4, -7.8], [0, 6, -6], [0, 7.7, -3.4], [0, 8.4], [.3, 8.6], [.6, 9], [1, ELBOW], ...ROUND.map(([d, w]) => [1, w, d])] },
  { name: 's-fore', zero: 13, long: 24, lines: [...ROUND.map(([d, w]) => [0, w, -d]).reverse(), [0, ELBOW], [.3, 9], [.6, 8.5], [.9, 8], [.97, 7.8]] },
];
// The joints of an arm are not in the middle of its sleeve: so far to the side is it, at the shoulder, the elbow and the wrist.
const MIDST = [3.4, 3.8, .6];
/** `drawn` is how far the hand is one of a drawn figure. Its cuff is narrower, and the end of the sleeve lies along it. */
function sleeves(now, seen, place, drawn = 0) {
  const [sx, sy, a1, l1, a2, l2, a3] = now, turn = [Math.sin(a1), -Math.cos(a1), Math.sin(a2), -Math.cos(a2)];
  const ex = sx + Math.cos(a1) * l1, ey = sy + Math.sin(a1) * l1, wx = ex + Math.cos(a2) * l2, wy = ey + Math.sin(a2) * l2;
  const spots = [[sx + turn[0] * MIDST[0], sy + turn[1] * MIDST[0]], [ex + turn[0] * MIDST[1], ey + turn[1] * MIDST[1]], [wx + turn[2] * MIDST[2], wy + turn[3] * MIDST[2]]];
  const narrow = f => 1 - .2 * drawn * f * f, slant = clamp(turned(a2, a3), -.8, .8) * drawn;
  HALVES.forEach(({ name, zero, long, lines }, half) => {
    const [x, y] = spots[half], [u, v] = spots[half + 1], angle = Math.atan2(v - y, u - x), reach = Math.hypot(u - x, v - y), [from, to] = places, part = art.parts[name];
    lines.forEach(([f, , more = 0], i) => {
      from[i * 3] = 9.5; from[i * 3 + 1] = zero + f * long + more; from[i * 3 + 2] = Math.PI / 2;
      to[i * 3] = x + Math.cos(angle) * (f * reach + more); to[i * 3 + 1] = y + Math.sin(angle) * (f * reach + more); to[i * 3 + 2] = angle + (half ? slant * f ** 3 : 0);
    });
    ribbon(part, from, to, lines.length, i => lines[i][1] * (half ? narrow(lines[i][0]) : 1), (i, v) => i === 0 && !half || Math.abs(v) === 1 ? 0 : seen, false, place);
  });
}
/** Only the hand of an arm's picture, with the cuff and what it holds. */
const CUFF = STATIONS.indexOf(1.65);
function drawHand(arm, now, seen, place) {
  if (seen <= .003) return;
  const reach = room(arm.hand) + (arm.drawn ? 6 : 0), goal = Float64Array.from(now);
  goal[7] = arm.bones[7];
  if (arm.alone) {
    // Cut out without its sleeve, together with what it holds. Things do not bend.
    const ends = [arm.bones, goal].map((b, k) => {
      const [x, y] = [0, 2, 4, 6].reduce(([x, y], i) => i ? [x + Math.cos(b[i]) * b[i + 1], y + Math.sin(b[i]) * b[i + 1]] : [b[0], b[1]], [0, 0]), out = places[k];
      [-Math.max(reach, arm.bones[7] + 8), reach].forEach((d, i) => { out[i * 3] = x + Math.cos(b[6]) * d; out[i * 3 + 1] = y + Math.sin(b[6]) * d; out[i * 3 + 2] = b[6]; });
      return out;
    });
    ribbon(arm.alone, ...ends, 2, () => reach, () => seen, arm.right, place);
    return;
  }
  const from = skeleton(arm.bones, reach, places[0]).subarray(CUFF * 3), to = skeleton(goal, reach, places[1], arm.bones).subarray(CUFF * 3);
  ribbon(arm.part, from, to, STATIONS.length - CUFF, i => { const u = STATIONS[i + CUFF]; return u < 2 ? 9.5 : mix(10.5, reach, Math.min(1, (u - 2) * 2)); },
    (i, v) => i === 0 || STATIONS[i + CUFF] < 1.9 && Math.abs(v) === 1 ? 0 : seen, arm.right, place);
}
function drawArm(arm, now, side, bend, seen) {
  if (seen <= .003) return;
  const place = (x, y) => bend(side < 0 ? x : 2 * MIDDLE - x, y);
  if (arm.hands) {
    const { hands: [one, other], turn } = arm;
    sleeves(now, seen, place, mix(one.drawn ? 1 : 0, other.drawn ? 1 : 0, turn));
    drawHand(one, now, seen * clamp((1 - turn) * 2, 0, 1), place);
    drawHand(other, now, seen * clamp(turn * 2, 0, 1), place);
    return;
  }
  if (arm.drawn) {
    // What is behind the sleeve is in the picture too, so it is cut out closely, and the hand comes on its own.
    strip(arm.part, arm.bones, now, room(arm.hand), hangs(arm.bones) ? CLOSE : WIDE, seen, 9, arm.right, place, arm.tucked ? 2.3 : 1.85);
    if (arm.alone) drawHand(arm, now, seen, place);
    return;
  }
  const reach = room(arm.hand), cuff = Math.min(reach, 16), goal = arm.goal ??= new Float64Array(8);
  // Hands keep their size on the way. Only sleeves stretch.
  goal.set(now); goal[7] = arm.bones[7];
  strip(arm.part, arm.bones, goal, reach, u => u < 1 ? mix(13.5, 14.5, clamp(u, 0, 1)) : u < 2 ? mix(14.5, cuff, u - 1) : mix(cuff, reach, Math.min(1, (u - 2) * 1.6)), seen, 1.9, arm.right, place);
}

// Walking, seen from the side: how far the thigh is forward, how much the knee is bent and how far the
// toes are up, in degrees, at ten moments of two steps. The first is when the heel comes down.
const GAIT = { thigh: [24, 19, 8, -3, -13, -22, -16, 4, 20, 27], knee: [3, 14, 10, 5, 6, 14, 40, 60, 48, 16], toes: [18, 1, 0, 0, -3, -20, -50, -44, -12, 12] };
/** How far two steps take him. */
export const STRIDE = 134;
/** How far into them he is when he sets off, and when he stops: in both his front foot is about to come down. */
export const OFF = .88, HALT = .85;
function gait(curve, phase) {
  const at = (phase % 1 + 1) % 1 * 10, i = Math.floor(at), t = at - i, [a, b, c, d] = [-1, 0, 1, 2].map(j => curve[(i + j + 10) % 10]);
  return b + t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))) / 2;
}
const LEGS = [
  { leg: 'w-fleg', foot: 'w-ffoot', phase: .5, bones: bones([88, 156, 71.5, 194, 53.2, 222, 53, 222.4]), sole: -9.7, heel: [48.5, 239], toe: [73, 243.8] },
  { leg: 'w-nleg', foot: 'w-nfoot', phase: 0, bones: bones([93, 156, 108, 194, 123, 226.8, 123.2, 227.2]), sole: 21, heel: [124, 245.4], toe: [148, 230] }
];
const SWING = [
  { arm: 'w-farm', side: 1, hand: 7, bones: bones([118, 102.5, 120.5, 122, 129, 133, 140.5, 139]) },
  { arm: 'w-narm', side: -1, hand: 9, bones: bones([72.5, 97.5, 64, 120, 52.5, 145.5, 49, 167.5]) }
];

const spring = (value = 0) => ({ x: value, v: 0, to: value });
function pull(s, stiff, damp, dt) { s.v += ((s.to - s.x) * stiff - s.v * damp) * dt; s.x += s.v * dt; }
// How a hand goes on moving once it is up: [speed, forearm, hand, upper arm].
const MOVES = {
  wave: [13, .2, .34, .03], beat: [6.4, .09, .13, .03], poke: [8, .05, .1, .03], clap: [21, .13, .1, .03], cheer: [13, .16, .1, .1], shiver: [44, .02, .03, .012],
  laugh: [23, .035, .02, .02], write: [17, .012, .06, .004], type: [24, .012, .09, .004], tap: [15, .01, .16, 0], scan: [3.4, .1, .06, .05], stroke: [6, .1, .12, .03],
  weigh: [3.2, .14, .06, .1], flex: [7, .06, .05, .05], push: [6, .1, .05, .06], heave: [4.6, .03, .02, .03], tug: [7, .05, .04, .03], beckon: [11, .05, .4, 0], nod: [5, .02, .02, .01],
  groove: [5.6, .03, .03, .02], sleep: [1.5, 0, 0, 0]
};
const LIDS = [[22, 'lid-1'], [42, 'lid-2'], [62, 'lid-3'], [112, 'closed'], [140, 'lid-3'], [168, 'lid-2'], [196, 'lid-1']];
/** For each place of his face that is drawn: the knots it goes along with. */
const gripped = new Map();
const SHUT = new Set(['closed', 'laugh', 'squeeze', 'smile', 'wink-left', 'wink-right', 'lid-3', 'sleepy']);
const WAYS = ['up-left', 'up', 'up-right', 'left', '', 'right', 'down-left', 'down', 'down-right'];
const actors = new Set();
let ticking = 0, last = 0;
function tick(now) {
  ticking = 0;
  const dt = clamp((now - last) / 1000, .001, .05);
  last = now;
  for (const actor of actors) actor(now, dt);
  if (actors.size) ticking = requestAnimationFrame(tick);
}
function run(actor, on) {
  if (on) actors.add(actor); else actors.delete(actor);
  if (actors.size && !ticking) { last = performance.now(); ticking = requestAnimationFrame(tick); }
}

const alikeStage = (a, b) => a.every((v, i) => v === b[i]);
/** A stage with room for both of these. */
function widest(a, b) {
  const left = Math.min(a[0], b[0]), top = Math.min(a[1], b[1]), both = [left, top, Math.max(a[0] + a[2], b[0] + b[2]) - left, Math.max(a[1] + a[3], b[1] + b[3]) - top];
  return alikeStage(a, both) ? a : both;
}
/** One Amr on one canvas. `feel` tells how the phone is tilted: roll, pitch and yaw from -1 to 1. */
export function create(canvas, feel = () => null) {
  const context = canvas.getContext('2d');
  const body = { hip: spring(), lean: spring(), crouch: spring(), lift: spring(), hop: spring() };
  const head = { yaw: spring(), pitch: spring(), roll: spring() };
  const arms = { l: null, r: null };
  const face = { eyes: ['bright', '', 1], brows: ['soft', '', 1], mouth: ['smile', '', 1] };
  const base = { eyes: 'bright', brows: 'soft', mouth: 'smile' };
  const swing = spring();
  let name = 'rest', still = false, sitting = 0, clock = Math.random() * 60, hopping = 0, started = false;
  let move = '', moved = 0, lip = null, stress = 0, leaf = null, deck = null, prop = null;
  let worn = false, sway = 0, look = null, lookUntil = 0, wander = null, blinkAt = 1.5, blinking = -1, shiftAt = 2, fidgetAt = 9, glanceAt = 3, tilt = null, roomy = STAGE;
  let lookedAt = 0, hiddenNow = false, steps = 0, pace = 0, portrait = null, take = null, parting = null, flipped = false, musing = null, leftward = false, before = null, fade = 1, fadeTime = .14, shown = 'live';
  const ghost = document.createElement('canvas');
  let stage = STAGE, fine = canvas.height, goal = null;
  const aimed = spring(), turn = { x: spring(), y: spring() }, facing = { now: '', before: '', t: 1 };
  // What his turned head says or feels, and what it did before.
  const mood = { now: '', before: '', t: 1, time: .14, chin: 0 };
  let passing = null, attentive = 0;
  // On some sheets only his body is drawn. His own head goes along on it, so that it can speak, look and blink.
  const headed = () => shown === 'take' && !!take.sheet.heads;
  let bare = false, plain = false, left = null;

  /** As many pixels as the 256 units of his height get. */
  function size(pixels) {
    if (fine === pixels) return;
    fine = pixels;
    fit(stage, true);
  }
  /** Shows more of what is around him, or only him again. What is on the screen stays where it is. */
  function fit(next, again) {
    if (alikeStage(next, stage) && !again) return;
    const k = fine / 256, move = canvas => {
      if (!canvas.width) return null;
      const copy = document.createElement('canvas');
      copy.width = Math.round(next[2] * k); copy.height = Math.round(next[3] * k);
      copy.getContext('2d').drawImage(canvas, (stage[0] - next[0]) * k, (stage[1] - next[1]) * k, stage[2] * k, stage[3] * k);
      return copy;
    };
    const now = started && move(canvas), old = before && move(before);
    if (old) before = old;
    stage = next;
    canvas.width = Math.round(stage[2] * k); canvas.height = Math.round(stage[3] * k);
    canvas.style.left = stage[0] / 1.92 + '%'; canvas.style.top = stage[1] / 2.56 + '%';
    canvas.style.width = stage[2] / 1.92 + '%'; canvas.style.height = stage[3] / 2.56 + '%';
    if (now) context.drawImage(now, 0, 0);
  }

  function swap(slot, to, time = .1) {
    const now = face[slot];
    if (now[0] === to) return;
    face[slot] = [to, now[2] < .5 && now[1] ? now[1] : now[0], 0, time];
  }
  /** The hand that an arm shows now. */
  function held({ seen }, side) {
    const now = seen.hands ? seen.hands[seen.turn > .5 ? 1 : 0] : seen;
    return shows(now) ? now : limb(side, 'rest');
  }
  /** Sends an arm to another gesture, by way of his back if it comes with an object or leaves one. */
  function send(side, to) {
    swingTo(side, limb(side, to));
  }
  const settled = next => ({ now: next.bones.slice(), from: next.bones, to: next, seen: next, old: null, mixed: 1, t: 1, time: 1, via: 0, back: false });
  /** The same for any arm. `pace` is how long it takes, if that is given, and which part of a movement without a stop this is. */
  function swingTo(side, next, pace) {
    const arm = arms[side];
    if (!arm || still) { arms[side] = settled(next); return; }
    if (arm.to === next) return;
    // On his head they stay where they are, and only the hands go.
    const was = arm.seen.name ? arm.seen : arm.to, worn = next.name === 'headphones' ? was.name === 'ears' : was.name === 'headphones' && next.name === 'ears';
    const other = !worn && thing(next) !== thing(was);
    const start = arm.now.slice();
    const reach = b => [b[0] + Math.cos(b[2]) * b[3] + Math.cos(b[4]) * b[5] + Math.cos(b[6]) * b[7], b[1] + Math.sin(b[2]) * b[3] + Math.sin(b[4]) * b[5] + Math.sin(b[6]) * b[7]];
    const [x, y] = reach(start), [u, v] = reach(next.bones), way = Math.hypot(u - x, v - y);
    arms[side] = { now: start, from: start, first: was, to: next, seen: arm.seen, old: null, mixed: 1, t: 0, time: pace ? other ? Math.max(.52, pace.time) : pace.time : (worn ? 90 : other ? 620 : 250 + way * 3.4) / 1000 * between(.94, 1.08), glide: pace?.glide ?? [0, 1], via: other ? 1 : 0, ...path(start, arm.seen, next), sleeves: { name: '', hands: [held(arm, side), shows(next) ? next : limb(side, 'rest')], turn: 0 }, back: arm.back, wait: !pace && side === 'r' && Math.random() < .5 ? .05 : 0 };
  }
  function pose(spec) {
    let left = spec, right;
    if (spec.includes('+')) [left, right] = spec.split('+');
    else if (spec.includes('/')) [left, right] = spec.split('/');
    else right = art.parts['r:' + spec] ? spec : 'pocket';
    const sit = spec === 'sit';
    if (!!sitting !== sit && started) keep(.26);
    sitting = sit ? 1 : 0;
    if (sit) { prop = null; arms.l = arms.r = null; return; }
    if (arms.l && !still && left !== arms.l.to.name) { body.crouch.v += 9; body.hip.v += between(-6, 6); }
    send('l', left); send('r', right);
    const wanted = art.parts['p:' + left] && left === right ? left : null;
    if (wanted !== prop?.name) prop = wanted ? { name: wanted, t: still ? 1 : 0, old: prop } : prop?.name ? { name: null, t: 0, old: prop } : null;
  }
  /** Keeps what he looks like now, to fade it out over what comes next. */
  function keep(time) {
    if (still || !canvas.width || !started) return;
    ghost.width = canvas.width; ghost.height = canvas.height;
    const pen = ghost.getContext('2d');
    if (flipped) { pen.translate(ghost.width, 0); pen.scale(-1, 1); }
    pen.drawImage(canvas, 0, 0);
    before = ghost; fade = 0; fadeTime = time; parting = null;
  }
  function show(next, index = 0, options = {}) {
    musing = null;
    if (next === 'walk') { name = next; walk(STRIDE); flipped = false; return true; }
    if (options.take && ready(next)) { still = !!options.still; playTake(next, index); flipped = false; return true; }
    const act = find(next);
    if (!act) return false;
    const { more, ...now } = beat(act[Math.min(index, act.length - 1)]);
    still = !!options.still;
    if (shown === 'live' && flipped) keep(.2);
    if (shown !== 'live') {
      const own = headed(), swings = own && !!arms.l && !still, moving = own && (take.t < 1 || take.loose), way = shown === 'take' && !still && !flipped && act[0].split(' ')[1] !== 'sit' && (own || take.t >= 1) && take.sheet.ways.get(take.cell + '-r');
      left = way && own ? { x: neckX, y: neckY } : null;
      if (way) { parting = { sheet: moving ? photo(take.sheet, true, swings) : take.sheet, cell: moving ? 0 : take.cell, way: way[0], t: 0, time: own ? .36 : .3, bare: own, loose: swings, over: own && !swings && { sheet: take.sheet.fronts, cell: take.cell } }; before = null; }
      else keep(.16);
      shown = 'live'; portrait = null;
      if (!still) { if (!way || !swings) arms.l = arms.r = null; body.crouch.x = way ? 0 : 3; }
      if (way && !swings) { send('l', 'rest'); send('r', 'pocket'); }
    }
    flipped = false;
    const fresh = name !== next || !started;
    name = next;
    if (next === 'gaze' && started) { paint(); return true; }
    let spec = now.pose;
    if (still) for (let i = Math.min(index, act.length - 1); spec === '.' && i >= 0; i--) spec = beat(act[i]).pose;
    if (spec === '.' && (!arms.l && !sitting)) spec = 'rest';
    if (spec !== '.') pose(spec);
    for (const key of ['eyes', 'brows', 'mouth']) if (now[key] !== '.') base[key] = now[key];
    if (fresh || now.eyes !== '.') { wander = null; if (!free.has(next)) look = null; }
    for (const key of ['yaw', 'pitch', 'roll']) head[key].to = more[key] ?? 0;
    for (const key of ['hip', 'lean', 'crouch', 'lift']) body[key].to = more[key] ?? 0;
    if (more.hop && !still) { body.crouch.v += 40; hopping = more.hop; }
    move = still ? '' : more.move ?? ''; moved = 0;
    if (more.blink && !still) blinking = 0;
    worn = !!more.wear;
    leaf = more.leaf && !still ? { t: 0, way: more.leaf } : null;
    const cards = decks[more.deck];
    if (!cards) deck = null;
    else if (!deck) deck = cards.map(card => card.map(spring));
    else cards.forEach((card, i) => card.forEach((value, j) => { deck[i][j].to = value; if (still) deck[i][j].x = value; }));
    if (still) for (const s of [...Object.values(head), ...Object.values(body)]) { s.x = s.to; s.v = 0; }
    // People blink when they turn to something else.
    if (!still && fresh && started && Math.random() < .6 && blinking < 0 && !SHUT.has(base.eyes)) blinking = 0;
    if (next === 'rest') { shiftAt = Math.min(shiftAt, clock + 2.5); fidgetAt = Math.max(fidgetAt, clock + 6); }
    expression(still ? 0 : .11);
    started = true;
    paint();
    return true;
  }
  /** While he waits he now and then puts his weight on the other leg. */
  function muse(from = 0) {
    const lines = takes.shift;
    if (from >= lines.length || look) { show('rest'); fidgetAt = clock + between(9, 18); return; }
    playTake('shift', from);
    name = 'rest'; musing = { at: clock + cue(lines[from]).time / 1000 * between(.8, 1.3), next: from + 1 };
  }
  /** One figure of a sheet after the other. */
  function playTake(next, index) {
    const lines = takes[movement(next)], line = cue(lines[Math.min(index, lines.length - 1)]), { sheet: name_, cell, move: time, eyes, brows, mouth } = line, sheet = drawn(name_), was = shown === 'take' ? take : null, own = !!sheet.heads;
    roomy = sheet.stage; fit(widest(stage, roomy));
    // One figure flows into the next. If he is still on his way, or they do not know each other, what he looks like now does.
    const known = !!was && !still && !flipped && was.sheet === sheet, flows = known && (!own || was.t > .9 && (was.cell === cell || sheet.ways.has(was.cell + '-' + cell)));
    const goals = own && started && !still && !flipped ? [drawnArm(sheet, cell, 'l'), drawnArm(sheet, cell, 'r')] : null, swings = !!(goals?.[0] && arms.l) && !sitting;
    const soon = own ? clamp(time / 1000, .11, .6) : clamp(time * 1.15 / 1000, .07, .28), ways = flows ? null : leave(sheet, cell, soon, swings);
    if (!ways && !flows) keep(was && alike.has(`${was.sheet.name}#${was.cell + 1}>${name_}#${cell + 1}`) ? .3 : .17);
    else if (flows && was.cell !== cell && !sheet.ways.has(was.cell + '-' + cell)) keep(Math.min(.2, time / 1000));
    // A figure he only passes is no stop.
    const glide = own ? [was?.through ? .3 : 0, line.through && index < lines.length - 1 ? .7 : 1] : [0, 1], loose = swings && (flows || !!ways);
    if (parting) parting.glide = glide;
    // His head goes on from where it is, unless another one is drawn there.
    const goesOn = !still && started && (flows && own || !!parting?.bare);
    left = goesOn ? { x: neckX, y: neckY } : null;
    if (!was) { shown = 'take'; portrait = null; prop = deck = leaf = null; worn = false; sitting = 0; move = ''; for (const s of Object.values(body)) s.to = 0; }
    take = { sheet, from: ways ? 'r' : flows ? was.cell : cell, cell, ways, t: ways || flows ? 0 : 1, time: ways ? soon : Math.max(.001, time / 1000), glide, through: glide[1] < 1, loose };
    for (const side of ['l', 'r']) {
      const to = own && drawnArm(sheet, cell, side);
      if (loose) swingTo(side, to, take); else arms[side] = to ? settled(to) : null;
    }
    if (own) {
      wander = null; if (name !== next && !next.startsWith('say-') && !free.has(next)) look = null;
      if (eyes) Object.assign(base, { eyes, brows, mouth });
      carry(look);
      if (!goesOn) for (const s of [...Object.values(head), turn.x, turn.y]) { s.x = s.to; s.v = 0; }
      if (!still && name !== next && Math.random() < .5 && blinking < 0 && !SHUT.has(base.eyes)) blinking = 0;
      expression(still ? 0 : .11);
    }
    name = next; started = true;
    paint();
    return true;
  }
  /** Turns his head to where the drawing has it, and half of the way to what he looks at. */
  function carry(to) {
    const [, , roll, x, y] = take.sheet.heads[take.cell], a = to ? mix(x, to.x, .55) : x, b = to ? mix(y, to.y, .55) : y;
    head.yaw.to = a * .62; head.pitch.to = b * .62; head.roll.to = roll + a - x;
    turn.x.to = a; turn.y.to = b;
  }
  function walk(speed, at) {
    const first = shown !== 'walk';
    if (first) { keep(.14); shown = 'walk'; started = true; portrait = null; arms.l = arms.r = null; prop = deck = leaf = null; worn = false; sitting = 0; steps = STRIDE * .05; }
    pace = speed;
    if (at !== undefined) steps = at;
    if (first) paint();
  }
  /** What he looks like now, as a sheet of one figure that moves on the net of another sheet. */
  function photo({ net, stage: [l, t, w, h] }, headless, armless) {
    if (headless) { bare = true; plain = !!armless; paint(); }
    // As large as if there were two pixels to a unit, like in a sheet.
    const [left, top, wide, high] = stage, print = document.createElement('canvas');
    print.width = w * 2; print.height = h * 2;
    print.getContext('2d').drawImage(canvas, (left - l) * 2, (top - t) * 2, wide * 2, high * 2);
    if (headless) { bare = plain = false; paint(); }
    return { image: print, size: [w * 2, h * 2], cells: [[0, 0, w * 2, h * 2, 0, 0]], net, stage: [l, t, w, h] };
  }
  /** From what he does now into a figure of a sheet. What he looks like now goes along and fades. Gives the way there and back, or null if there is none. */
  function leave(sheet, cell, time, armless) {
    if (still || flipped || !started) return null;
    const own = !!sheet.heads, was = shown === 'take' ? take : null;
    const ways = was ? own || was.sheet.heads ? through(was.sheet, was.cell, sheet, cell) : null : shown === 'live' && !sitting ? sheet.ways.get('r-' + cell) : null;
    if (!ways) return null;
    const headless = own && (!was || headed()), stands = armless && was && was.t >= 1 && !was.loose && was.sheet.net.join() === sheet.net.join() && was.sheet.stage.join() === sheet.stage.join();
    parting = { sheet: stands ? was.sheet : photo(sheet, headless, armless), cell: stands ? was.cell : 0, way: ways[0], t: 0, time, bare: headless, loose: armless, over: headless && was && !armless && { sheet: was.sheet.fronts, cell: was.cell } };
    before = null;
    return ways;
  }
  /** A cell of a sheet that shows the whole of him. */
  function whole(image, cell, { fade: time = .1, still: quiet = false } = {}) {
    if (portrait?.image === image && portrait.cell.join() === cell.join()) return;
    still = quiet;
    if (started) keep(shown === 'live' ? .16 : time);
    portrait = { image, cell }; shown = 'film'; started = true; deck = null; leaf = null;
    paint();
  }
  function expression(time) {
    let eyes = base.eyes;
    const to = look ?? wander;
    if (to && !SHUT.has(eyes)) {
      const way = WAYS[4 + (Math.abs(to.x) > .28 ? Math.sign(to.x) : 0) + 3 * (Math.abs(to.y) > .34 ? Math.sign(to.y) : 0)];
      if (way) eyes = way;
      else if (WAYS.includes(eyes)) eyes = 'bright';
    }
    if (blinking >= 0) eyes = (LIDS.find(([until]) => blinking * 1000 < until) ?? [0, eyes])[1];
    swap('eyes', eyes, blinking >= 0 ? .001 : Math.min(time, .05));
    swap('brows', stress > .5 && base.brows === 'soft' ? 'up' : base.brows, time * 1.3);
    // His drawn heads all show their teeth, so his own one does too on the way to them and back.
    swap('mouth', lip ?? (base.mouth === 'smile' && heads() && !faces() && Math.hypot(turn.x.x, turn.y.x) > .12 ? 'grin' : base.mouth), lip ? .05 : time);
  }

  /** The time between his answers: he shifts his weight, looks about and finds something to do with his hands. */
  function linger() {
    if (clock > shiftAt) {
      body.hip.to = Math.abs(body.hip.to) < .4 ? any([-1, 1]) * between(1.4, 3) : Math.random() < .3 ? 0 : -Math.sign(body.hip.to) * between(1.2, 2.8);
      head.roll.to = -body.hip.to * between(.3, 1.1);
      body.lean.to = -body.hip.to * .22;
      shiftAt = clock + between(4, 9);
    }
    if (!look && clock > glanceAt) {
      wander = wander ? null : { x: any([-1, -.6, .6, 1, 0]), y: any([-.5, 0, 0, .5]) };
      if (!wander && Math.random() < .35) base.mouth = any(['smile', 'smile', 'rest', 'half-right', 'grin']);
      if (!wander && Math.random() < .5) base.brows = any(['soft', 'soft', 'up', 'happy']);
      glanceAt = clock + (wander ? between(.6, 1.7) : between(2.4, 6));
      if (Math.random() < .5) blinking = 0;
    }
    if (clock > fidgetAt) {
      if (!look && ready('shift') && Math.random() < .45) { muse(); return; }
      const away = arms.l?.to.name !== 'rest' || arms.r?.to.name !== 'pocket';
      const next = away ? ['rest', 'pocket', 7, 15] : any([['pockets', 'pockets', 3.5, 7], ['calm', 'calm', 2.5, 5], ['jacket', 'jacket', 1.2, 2], ['rest', 'rest', 3, 6], ['pockets', 'rest', 3, 6], ['chin', 'pocket', 2, 3.2], ['watch', 'watch', 1.3, 1.8]]);
      send('l', next[0]); send('r', next[1]);
      if (next[0] === 'jacket') { move = 'tug'; moved = 0; }
      if (next[0] === 'watch') { wander = { x: 0, y: 1 }; glanceAt = clock + 1.4; }
      if (next[0] === 'chin') { wander = { x: .7, y: -.7 }; glanceAt = clock + 1.6; }
      body.crouch.v += 7;
      fidgetAt = clock + between(next[2], next[3]);
    }
  }

  function live(now, dt) {
    // Nobody sees him: the page has hidden him, or he is on his way out.
    if (broken || now > lookedAt + 400 && (lookedAt = now, hiddenNow = canvas.checkVisibility ? !canvas.checkVisibility({ visibilityProperty: true }) : false) || hiddenNow) return;
    clock += dt;
    tilt = feel();
    const own = headed();
    if (own) {
      if (blinking >= 0 && (blinking += dt) > .2) { blinking = -1; blinkAt = clock + (Math.random() < .16 ? .12 : between(2, 6.2)); }
      if (blinking < 0 && clock > blinkAt) { if (SHUT.has(base.eyes)) blinkAt = clock + 1; else blinking = 0; }
      if (look && clock > lookUntil) look = null;
      expression(.11);
      stress = Math.max(0, stress - dt * 2.2);
      for (const slot of Object.values(face)) slot[2] = Math.min(1, slot[2] + dt / (slot[3] || .1));
    }
    if (shown === 'live') {
      if (blinking >= 0 && (blinking += dt) > .2) { blinking = -1; blinkAt = clock + (Math.random() < .16 ? .12 : between(2, 6.2)); }
      if (blinking < 0 && clock > blinkAt) { if (SHUT.has(base.eyes)) blinkAt = clock + 1; else blinking = 0; }
      if (look && clock > lookUntil) { look = null; glanceAt = clock + between(1, 3); }
      if (name === 'rest' || name === 'gaze' || name === 'blink') linger();
      if (shown !== 'live') return;
      expression(.11);
      stress = Math.max(0, stress - dt * 2.2);
      moved += dt;
      for (const side of ['l', 'r']) stepArm(arms[side], side, dt);
      for (const slot of Object.values(face)) slot[2] = Math.min(1, slot[2] + dt / (slot[3] || .1));
      if (prop) { prop.t = Math.min(1, prop.t + dt / .62); if (prop.t === 1) { prop.old = null; if (!prop.name) prop = null; } }
      if (leaf && (leaf.t += dt / .6) >= 1) leaf = null;
      if (deck) deck.forEach((card, i) => card.forEach(s => pull(s, 150 - i * 6, 19, dt)));
    }
    if (musing && (clock > musing.at || look)) muse(look ? Infinity : musing.next);
    if (shown === 'take') take.t = Math.min(1, take.t + dt / take.time);
    if (parting && (parting.t += dt / parting.time) >= 1) parting = null;
    if (own && take.loose) {
      const both = [arms.l, arms.r];
      both.forEach((arm, i) => stepArm(arm, i ? 'r' : 'l', dt));
      // Once everything is where it was drawn, the picture as it was drawn takes over.
      if (take.t === 1 && !parting && both.every(arm => arm.t >= 1 && arm.mixed >= 1)) take.loose = false;
    }
    if (shown === 'walk') steps += pace * dt;
    if (hopping && body.crouch.x > 2.2) { body.hop.v = hopping * 19; hopping = 0; body.crouch.to = 0; }
    // He is in the air for as long as gravity takes, and gives in the knees when he lands.
    if (body.hop.x > 0 || body.hop.v > 0) {
      body.hop.v -= 760 * dt; body.hop.x += body.hop.v * dt;
      if (body.hop.x <= 0) { body.crouch.v += Math.min(70, -body.hop.v * .7); body.hop.x = body.hop.v = 0; }
    }
    if (shown === 'film') { pull(swing, 60, 4.5, dt); sway = swing.x; } else { swing.x = swing.v = swing.to = sway = 0; }
    pull(body.hip, 26, 8.6, dt); pull(body.lean, 60, 12, dt); pull(body.crouch, 190, 17, dt); pull(body.lift, 80, 13, dt);
    if (own) carry(look);
    const seen = own ? null : look ?? wander, follow = look ? .62 : .34;
    const target = { yaw: head.yaw.to, pitch: head.pitch.to, roll: head.roll.to };
    if (seen) { head.yaw.to = clamp(head.yaw.to + seen.x * follow, -1.1, 1.1); head.pitch.to = clamp(head.pitch.to + seen.y * follow, -1, 1); head.roll.to += seen.x * follow * 1.6; }
    if (tilt) { head.yaw.to += tilt.yaw * .8; head.pitch.to += tilt.pitch * .7; head.roll.to -= tilt.roll * 7; }
    aimed.to = goal && arms.l?.to.name === 'point' ? turnTo(goal, arms.l.to.bones) : 0;
    pull(aimed, 130, 19, dt);
    const talks = lip !== null || name.startsWith('say-'), all = !!faces() && !ownFace.has(base.eyes), turns = heads() && (own || shown === 'live') && !sitting && !worn && !still && (all || !talks && !SHUT.has(base.eyes));
    const to = !turns ? null : free.has(name) || all && talks && look ? look ?? wander : all && !props.has(name) || turning.has(name) ? { x: head.yaw.to * 1.1, y: head.pitch.to * .9 } : null;
    if (!own) { turn.x.to = to ? to.x * (look ? 1 : .8) : 0; turn.y.to = to ? to.y * (look ? 1 : .8) : 0; }
    // While he speaks he only turns as far as his mouth can be seen well.
    if (talks) { turn.x.to = clamp(turn.x.to, -.72, .72); turn.y.to = clamp(turn.y.to, -.3, faces() ? .8 : .3); }
    feels(dt);
    pull(turn.x, 92, 17, dt); pull(turn.y, 92, 17, dt);
    facing.t = Math.min(1, facing.t + dt / .13);
    pull(head.yaw, 95, 14.5, dt); pull(head.pitch, 105, 14.5, dt); pull(head.roll, 70, 11.5, dt);
    Object.entries(target).forEach(([key, value]) => { head[key].to = value; });
    if (fade < 1) { fade = Math.min(1, fade + dt / fadeTime); if (fade === 1) before = null; }
    if (shown !== 'take') roomy = STAGE;
    if (fade === 1 && !parting && !(shown === 'live' && (arms.l?.t < 1 || arms.r?.t < 1))) fit(roomy);
    paint();
  }
  /** What shows on his face when his head is turned. */
  function feels(dt) {
    mood.t = Math.min(1, mood.t + dt / mood.time);
    attentive = look ? attentive + dt : 0;
    if (passing && clock > passing.until) passing = null;
    // Someone who keeps his eyes on one thing does not go on smiling at it in the same way.
    if (!passing && attentive > 2.4 && free.has(name)) { passing = { name: any(['plain', 'closed', 'proud', 'doubtful', 'closed']), until: clock + between(1.6, 3.2) }; }
    const next = lip !== null ? spoken(lip) : passing && free.has(name) ? passing.name : feeling(base.eyes, base.brows, base.mouth);
    if (next === mood.now) return;
    mood.before = mood.t > .5 ? mood.now : mood.before; mood.now = next; mood.t = 0; mood.time = lip !== null ? .055 : .15;
  }
  function stepArm(arm, side, dt) {
    if (!arm) return;
    if (arm.wait > 0) { arm.wait -= dt; return; }
    if (arm.mixed < 1) arm.mixed = Math.min(1, arm.mixed + dt / (arm.seen.hands ? .034 : .07));
    if (arm.t >= 1) return;
    arm.t = Math.min(1, arm.t + dt / arm.time);
    const change = to => { if (arm.seen !== to) { arm.old = arm.seen; arm.seen = to; arm.mixed = 0; } };
    if (!arm.via) {
      travel(arm.from, arm.to.bones, arm.t, arm.now, ...arm.glide);
      // His shoulders go with his body.
      if (arm.to.drawn) { const s = along(arm.t, arm.glide); arm.now[0] = mix(arm.from[0], arm.to.bones[0], s); arm.now[1] = mix(arm.from[1], arm.to.bones[1], s); }
      arm.sleeves.turn = clamp((arm.t - .4) / .2, 0, 1);
      if (arm.t > arm.change) change(arm.to); else if (arm.t > arm.leave) change(arm.sleeves);
      if (arm.t > .3) arm.back = false;
    } else {
      // Behind his back it is only an arm. What it holds comes out in front of him.
      if (arm.t < .46) travel(arm.from, bones(BEHIND, false), arm.t / .46, arm.now, 0, .72);
      else travel(bones(BEHIND, false), arm.to.bones, (arm.t - .46) / .54, arm.now, .28, 1);
      arm.sleeves.turn = clamp((arm.t - (thing(arm.to) ? .53 : .34)) / .06, 0, 1);
      change(arm.t > (shows(arm.to) ? .92 : .64) ? arm.to : arm.sleeves);
      arm.back = arm.t > .24 && arm.t < .64;
    }
  }

  /** How far the arm has to turn from where it points in its picture to a place on his stage. */
  function turnTo({ x, y }, b) {
    const reach = [Math.cos(b[2]) * b[3] + Math.cos(b[4]) * b[5] + Math.cos(b[6]) * b[7], Math.sin(b[2]) * b[3] + Math.sin(b[4]) * b[5] + Math.sin(b[6]) * b[7]];
    const turn = Math.atan2(y - b[1], x - b[0]) - Math.atan2(reach[1], reach[0]);
    return clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -.75, .95);
  }

  // Bends the whole of him: his feet stay where they are, and everything above follows the hips.
  let hipX, crouchY, leanA, breath, hopY, lifted, wide;
  function settleBody() {
    const slow = clock * 1.72;
    breath = still ? 0 : Math.sin(slow) * .5 + Math.sin(slow * 2 + .6) * .12;
    hipX = body.hip.x + (still ? 0 : Math.sin(clock * .61) * .35 + Math.sin(clock * .37 + 1) * .3);
    crouchY = body.crouch.x + (still ? 0 : Math.abs(body.hip.x) * .22);
    leanA = (body.lean.x + (tilt ? tilt.roll * 4 : 0) + (still ? 0 : Math.sin(clock * .43) * .18)) * rad;
    hopY = body.hop.x; lifted = body.lift.x + breath * .55;
    if (MOVES[move] && !still) {
      const [speed] = MOVES[move], beat = Math.sin(moved * speed);
      if (move === 'laugh') { lifted += beat * .9; crouchY += beat * .5; }
      if (move === 'shiver') hipX += beat * .35;
      if (move === 'cheer') crouchY += Math.abs(beat) * 1.2;
      if (move === 'heave') crouchY += beat * .5;
      if (move === 'wave' || move === 'weigh') hipX += beat * .3;
      if (move === 'groove') { hipX += beat * 1.5; crouchY += (1 + Math.sin(moved * 11.2)) * .45; leanA += beat * .012; }
      if (move === 'sleep') lifted += beat * 1.3;
    }
    wide = 1 + clamp(crouchY, -4, 9) * .0035 - Math.min(hopY, 6) * .003;
  }
  function bendBody(x, y) {
    if (sitting) {
      const up = clamp((206 - y) / 110, 0, 1);
      x += (hipX * .6 + Math.sin(leanA) * 60) * up * up + (x - 93) * breath * .008 * up; y -= lifted * up;
    } else {
      const legs = step(FLOOR - 9, 166, y), trunk = clamp((166 - y) / 70, 0, 1.3), chest = Math.exp(-(((y - 116) / 24) ** 2));
      x += hipX * legs - hipX * .55 * trunk * trunk + (x - MIDDLE) * (breath * .011 * chest + (wide - 1) * legs);
      y += crouchY * legs - lifted * step(150, 98, y) * (.55 + .45 * step(4, 24, Math.abs(x - MIDDLE)));
      const c = Math.cos(leanA), s = Math.sin(leanA), dx = x - MIDDLE, dy = y - FLOOR, up = step(FLOOR - 6, 190, y);
      x += (dx * (c - 1) - dy * s) * up; y += (dx * s + dy * (c - 1)) * up;
    }
    point[0] = x; point[1] = y - hopY;
  }
  let neckX, neckY, turnC, turnS, yaw, pitch, crown = STAND;
  function settleHead() {
    crown = sitting ? SIT : STAND;
    if (headed()) {
      const [x, y] = take.sheet.heads[take.cell];
      bendFilm(NECK[0] + x, NECK[1] + y);
      neckX = point[0] - NECK[0]; neckY = point[1] - NECK[1];
    } else {
      bendBody(...NECK);
      // The head stays level when the shoulders go up.
      neckX = point[0] - NECK[0]; neckY = point[1] - NECK[1] + lifted * .5;
    }
    const far = left ? shown === 'take' ? along(take.t, take.glide) : parting ? along(parting.t) : 1 : 1;
    if (far < 1) { neckX = mix(left.x, neckX, far); neckY = mix(left.y, neckY, far); } else left = null;
    const nod = lip !== null && !still ? stress * .32 : 0;
    yaw = clamp(head.yaw.x + (still ? 0 : Math.sin(clock * .53 + 2) * .05), -1.3, 1.3);
    pitch = clamp(head.pitch.x + nod + (still ? 0 : Math.sin(clock * .71) * .05), -1.2, 1.2);
    if (move === 'laugh') pitch += Math.sin(moved * 23) * .1;
    if (move === 'nod') pitch += Math.sin(moved * 5) * .3;
    if (move === 'groove') pitch += Math.max(-.2, Math.sin(moved * 11.2)) * .3;
    const roll = (head.roll.x + (still ? 0 : Math.sin(clock * .47) * .45) + body.lean.x * .35) * rad;
    turnC = Math.cos(roll); turnS = Math.sin(roll);
  }
  function bendHead(x, y) {
    x = crown.x + crown.k * x; y = crown.y + crown.k * y;
    // A turn of the head, seen from the front: what is near the viewer moves furthest.
    const nx = (x - 92.8) / 30, ny = (y - 50) / 42, deep = Math.sqrt(Math.max(0, 1 - nx * nx * .92 - ny * ny * .8));
    x += yaw * (5.4 * deep - 1.3) - yaw * nx * nx * Math.sign(nx * yaw) * 1.2;
    y += pitch * (4.6 * deep - .9) + yaw * nx * .9;
    const dx = x - NECK[0], dy = y - NECK[1];
    point[0] = NECK[0] + neckX + dx * turnC - dy * turnS;
    point[1] = NECK[1] + neckY + pitch * .8 + dx * turnS + dy * turnC;
  }
  function feature(part, seen, cols = 5, rows = 4, bend = bendHead) {
    const sprite = art.faces[part];
    if (sprite && seen > .003) spread(1, art.faceSize, sprite.at, sprite.stage, cols, rows, bend, seen);
  }
  /** His own face, put together from its eyes, brows and mouth. */
  function drawOwn(bend, seen) {
    feature('head-front', seen, 10, 12, bend);
    for (const slot of ['mouth', 'eyes', 'brows']) {
      const [now, old, t] = face[slot];
      if (old && t < 1) feature(slot + '-' + old, seen, 5, 4, bend);
      feature(slot + '-' + now, (old ? t : 1) * seen, 5, 4, bend);
    }
  }
  function drawFace() {
    const x = turn.x.x, y = turn.y.x, away = Math.hypot(x, y);
    if (!heads() || away < .012 && !facing.now && facing.t === 1) { drawOwn(bendHead, 1); return; }
    // The drawn heads are turned already, so what is left for the bending is little.
    const before = [yaw, pitch], less = 1 - .78 * clamp(away * 1.6, 0, 1);
    yaw *= less; pitch *= less;
    const among = around(x, y), share = name => among.find(([other]) => other === name)?.[1] ?? 0;
    const most = among.reduce((a, b) => b[1] > a[1] ? b : a);
    // The next picture has to be clearly nearer, or two of them would take turns.
    if (most[0] !== facing.now && facing.t > .7 && most[1] > share(facing.now) + .08) { facing.before = facing.now; facing.now = most[0]; facing.t = 0; }
    lies ??= new Float32Array(heads().front.length);
    shape(among, lies);
    const own = shifted();
    // The new one lies under the old one, which fades away. Both have the same outline, so nothing shines through.
    for (const [name, seen] of [[facing.now, 1], [facing.before, 1 - ease(facing.t)]]) {
      if (seen < .01) continue;
      // A head that looks up over us has no mouth to speak with but his own.
      if (name && !(faces() && name === 'up-front')) drawTurned(name, seen); else drawOwn(own, seen);
    }
    [yaw, pitch] = before;
  }
  let lies = null, lidded = null;
  /** Moves a place of his own face along with the knots around it. */
  function shifted() {
    const { front } = heads();
    return (x, y) => {
      const key = Math.round(x * 50) * 20000 + Math.round(y * 50);
      let held = gripped.get(key);
      if (!held) gripped.set(key, held = hold(x, y));
      const [a, b, c, p, q, r] = held;
      bendHead(x + (lies[a] - front[a]) * p + (lies[b] - front[b]) * q + (lies[c] - front[c]) * r, y + (lies[a + 1] - front[a + 1]) * p + (lies[b + 1] - front[b + 1]) * q + (lies[c + 1] - front[c + 1]) * r);
    };
  }
  function drawTurned(name, seen) {
    const { order, size: [width, height], heads: { [name]: { at, uv } } } = heads();
    lidded ??= new Float32Array(lies.length);
    lidded.set(lies);
    // His chin goes down with his mouth.
    const now = felt(name, mood.now), old = mood.t < 1 ? felt(name, mood.before) : null, mix = ease(mood.t), low = item => item ? faces().sets[item[0]].faces[item[1]][2] * faces().sets[item[0]].k : 0, chin = low(now) * mix + low(old) * (1 - mix), set = now ?? old;
    if (set && Math.abs(chin) > .02) faces().sets[set[0]].weight.forEach((much, i) => { lidded[i * 2 + 1] += much * chin; });
    if (blinking >= 0 && !/^(?:shut|laugh)$/.test(mood.now)) shut(lidded, Math.sin(clamp(blinking / .19, 0, 1) * Math.PI) ** .6);
    within(width, height, ...at);
    for (const i of order) {
      bendHead(lidded[i * 2], lidded[i * 2 + 1]);
      vertex(point[0], point[1], clamp(uv[i * 2] / width, frame[0], frame[2]), clamp(uv[i * 2 + 1] / height, frame[1], frame[3]), 3, seen);
    }
    if (old) drawFelt(old, seen * (now ? 1 : 1 - mix));
    if (now) drawFelt(now, seen * mix);
  }
  function drawFelt([side, name], seen) {
    if (seen < .01) return;
    const { size: [width, height], sets: { [side]: { uv, order, weight, box, faces: { [name]: [x, y, chin] } } } } = faces();
    within(width, height, x, y, box[2], box[3]);
    for (const i of order) {
      bendHead(lidded[i * 2], lidded[i * 2 + 1]);
      vertex(point[0], point[1], (x + uv[i * 2]) / width, (y + uv[i * 2 + 1] + weight[i] * chin) / height, 4, seen);
    }
  }
  function slice(part, cols, rows, bend, seen = 1, dx = 0, dy = 0) {
    const { x, y, w, h, left, top } = art.parts[part], k = art.scale;
    spread(0, art.size, [x, y, w, h], [left + dx, top + dy, w / k, h / k], cols, rows, bend, seen);
  }
  const swung = new Float64Array(8);
  function drawLimb(side, seen = 1) {
    const arm = arms[side];
    if (!arm) return;
    swung.set(arm.now);
    if (shown === 'take') { drawSwung(arm, side, bendFilm, seen); return; }
    // Arms hang from a body that moves, and are never quite still.
    const loose = arm.t < 1 ? .4 : 1, hanging = Math.max(0, Math.sin(arm.now[2])) * Math.max(0, Math.sin(arm.now[4])), out = side === 'l' ? 1 : -1;
    if (!still) {
      const sway = (Math.sin(clock * .83 + (side === 'l' ? 0 : 2)) * .014 - body.hip.v * .006 * out) * loose;
      const pocket = arm.to.name === 'pocket' || arm.to.name === 'pockets';
      swung[2] += sway * (pocket ? .5 : 1) + breath * .008;
      swung[4] += pocket ? -sway * .5 : sway * 1.5 + hanging * Math.sin(clock * .83 - .7) * .015;
      swung[6] += pocket ? 0 : sway * 1.8;
      if (MOVES[move] && !(pocket && move !== 'tug') && (arm.t > .75 || arm.t === 1) && !(side === 'r' && arm.to.name === 'pocket')) {
        const [speed, fore, hand, upper] = MOVES[move], grow = Math.min(1, moved * 3), s = Math.sin(moved * speed + (move === 'weigh' && side === 'r' ? Math.PI : 0)), late = Math.sin(moved * speed - .7);
        const active = side === 'l' || !['write', 'tap', 'type'].includes(move) || move === 'type';
        if (active) { swung[2] += upper * s * grow; swung[4] += fore * s * grow; swung[6] += hand * late * grow; }
      }
      if (lip !== null && stress > 0 && !hanging) { swung[4] -= stress * .1; swung[6] -= stress * .12; }
    }
    if (side === 'l' && arm.to.name === 'point') for (const i of [2, 4, 6]) swung[i] += aimed.x * ease(clamp(arm.t * 1.4 - .4, 0, 1)) * (i === 2 ? .8 : 1);
    drawSwung(arm, side, bendBody, seen);
  }
  function drawSwung(arm, side, bend, seen) {
    const way = side === 'l' ? -1 : 1;
    // One picture gives way to the other while both hang on the same bones.
    if (arm.old && arm.mixed < 1) {
      drawArm(arm.old, swung, way, bend, seen * clamp((1 - arm.mixed) * 2, 0, 1));
      drawArm(arm.seen, swung, way, bend, seen * clamp(arm.mixed * 2, 0, 1));
    } else drawArm(arm.seen, swung, way, bend, seen);
  }
  const behind = arm => (arm.t < .5 && arm.first ? arm.first : arm.to).behind;
  function drawProp(item, t) {
    if (!item?.name) return;
    // It comes up with the hands that bring it.
    const arm = arms.l, there = arm ? arm.to.bones : null;
    let dx = 0, dy = 0;
    if (there && arm.t < 1) {
      const y = b => b[1] + Math.sin(b[2]) * b[3] + Math.sin(b[4]) * b[5];
      dy = y(arm.now) - y(there);
    }
    slice('p:' + item.name, 4, 4, bendBody, item === prop ? clamp((t - .68) * 7, 0, 1) : clamp(1 - t * 4, 0, 1), dx, dy);
  }
  function drawPage() {
    const [[lx, ly], [sx, sy], [rx, ry]] = sitting ? [[60, 120], [93, 131], [131, 121]] : [[71, 108.5], [96, 114.5], [122, 108.5]];
    const p = ease(leaf.way > 0 ? leaf.t : 1 - leaf.t), a = Math.PI * p, w = (rx - lx) / 2 * .96;
    const tx = sx + Math.cos(a) * w, edge = p < .5 ? ry : ly, ty = mix(sy, edge, Math.abs(Math.cos(a))) - Math.sin(a) * w * .72, low = mix(sy, edge, Math.abs(Math.cos(a))) + 1.5;
    const { x, y, w: pw, h } = art.parts.page;
    spread(0, art.size, [x, y, pw, h], [0, 0, 1, 1], 6, 2, (u, v) => {
      const curl = Math.sin(u * Math.PI) * Math.sin(a) * 2.4;
      const px = mix(sx, tx, u) + curl * Math.sign(Math.cos(a) || 1), top = mix(sy + 2, ty, u ** .8), bottom = mix(sy + 2.5, low, u);
      bendBody(px, mix(top, bottom, v));
    }, Math.min(1, Math.sin(a) * 6));
  }
  function drawDeck() {
    for (const card of deck) {
      const [x, y, deg, k, turn] = card.map(s => s.x);
      if (k < .06) continue;
      const open = Math.cos(turn * Math.PI), part = open < 0 ? 'card' : 'back', a = deg * rad, c = Math.cos(a), s = Math.sin(a);
      const { x: px, y: py, w, h } = art.parts[part], half = w / art.scale / 2 * k * Math.max(.05, Math.abs(open)), tall = h / art.scale / 2 * k;
      spread(0, art.size, [px, py, w, h], [-1, -1, 2, 2], 1, 1, (u, v) => bendBody(x + u * half * c - v * tall * s, y + u * half * s + v * tall * c));
    }
  }

  function paint() {
    if (!canvas.width || broken || !started) return;
    const { width, height } = canvas, scale = Math.min(3, Math.max(2, height / stage[3])), w = Math.round(stage[2] * scale), h = Math.round(stage[3] * scale);
    if (gl.canvas.width < w || gl.canvas.height < h) { gl.canvas.width = Math.max(w, gl.canvas.width); gl.canvas.height = Math.max(h, gl.canvas.height); }
    clean();
    settleBody();
    const develop = strength => {
      gl.viewport(0, 0, w, h);
      gl.uniform4f(view, ...stage);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      flush();
      context.globalAlpha = strength;
      context.drawImage(gl.canvas, 0, gl.canvas.height - h, w, h, 0, 0, width, height);
      clean();
    };
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.globalCompositeOperation = 'source-over';
    context.clearRect(0, 0, width, height);
    context.imageSmoothingQuality = 'high';
    // On his way into a sheet or out of it, the picture before goes along with the next one while it fades.
    const s = parting ? along(parting.t, parting.glide) : 1, late = clamp((s - .3) / .4, 0, 1);
    // A strength a hair above one or below zero would be ignored, and both would shine at once.
    const there = clamp(ease(fade), 0, 1), strength = before ? there : clamp(late * 2, 0, 1);
    // While one body turns into another one his head stays as it is, on top of both. So do his arms, if they are on their way.
    const own = headed(), loose = own ? take.loose || plain && !!arms.l : shown === 'live' && !!parting?.loose, apart = loose || !!parting?.bare && (own || shown === 'live');
    if (shown === 'walk') drawWalk();
    else if (shown === 'take') {
      if (loose) {
        const { sheet, from, cell, t } = take, way = take.ways ?? (from === cell ? null : sheet.ways.get(from + '-' + cell)), s = along(t, take.glide), late = clamp((s - .3) / .4, 0, 1);
        if (way && t < 1 && from !== 'r') {
          drawBare(sheet, from, way[0], s); develop(strength * clamp((1 - late) * 2, 0, 1));
          drawBare(sheet, cell, way[1], 1 - s); hideArms(); develop(strength * clamp(late * 2, 0, 1));
        } else { drawBare(sheet, cell, way && t < 1 ? way[1] : null, 1 - s); hideArms(); }
      } else drawTake();
      if (own) { settleHead(); if (!bare && !apart) { drawFace(); drawFront(); } }
    } else if (shown === 'film') {
      const { naturalWidth: iw, naturalHeight: ih } = portrait.image;
      spread(film(portrait.image), [iw, ih], portrait.cell, [0, 0, 192, 256], 6, 10, bendFilm);
    } else {
      settleHead();
      if (!plain) for (const side of ['r', 'l']) if (arms[side]?.back) drawLimb(side);
      if (sitting) slice('sitting', 8, 10, bendBody);
      else slice('body', 8, 20, bendBody);
      if (worn) slice('band', 8, 6, bendHead);
      if (!bare && !apart) drawFace();
      if (worn) slice('cups', 8, 3, bendHead);
      if (leaf && (sitting || arms.l?.seen.name === 'read')) drawPage();
      if (prop?.old) drawProp(prop.old, prop.t);
      drawProp(prop, prop?.t);
      if (deck) drawDeck();
      if (!loose && !plain) for (const side of ['r', 'l']) if (arms[side] && !arms[side].back) drawLimb(side);
    }
    develop(strength);
    if (before) {
      context.globalCompositeOperation = 'lighter';
      context.globalAlpha = 1 - there;
      context.drawImage(before, 0, 0, width, height);
      context.globalCompositeOperation = 'source-over';
    } else if (late < 1) {
      if (parting.loose && parting.sheet.heads) drawBare(parting.sheet, parting.cell, parting.way, s);
      else drawFigure(parting.sheet, parting.cell, parting.way, s, 1);
      develop(clamp((1 - late) * 2, 0, 1));
    }
    if (apart && !bare) {
      const nearer = side => arms[side] && !arms[side].back;
      if (loose) for (const side of ['r', 'l']) if (nearer(side) && behind(arms[side])) drawLimb(side);
      drawFace();
      const { over, way } = parting ?? {};
      if (over?.sheet?.cells[over.cell] && late < 1) drawFigure(over.sheet, over.cell, way, s, clamp((1 - late) * 2, 0, 1));
      if (own && !loose) drawFront();
      if (loose) for (const side of ['r', 'l']) if (nearer(side) && !behind(arms[side])) drawLimb(side);
      develop(1);
    }
    context.globalAlpha = 1;
  }
  /** An arm behind his back is only seen where it sticks out. */
  function hideArms() {
    if (plain) return;
    lay('behind');
    for (const side of ['r', 'l']) if (arms[side]?.back) drawLimb(side);
    lay('over');
  }
  /** A drawn figure without its arms, which are on their way on their own. What was behind them is filled in. */
  function drawBare(sheet, cell, way, s) {
    const put = (x, y) => { if (way) { const [dx, dy] = gone(way, sheet, x, y); x += dx * s; y += dy * s; } bendFilm(x, y); };
    drawFigure(sheet, cell, way, s, 1);
    lay('cut');
    for (const side of ['l', 'r']) { const arm = drawnArm(sheet, cell, side); if (arm) cutArm(arm, side === 'l' ? -1 : 1, put, plain ? 1 : clamp(apartness(arm, arms[side], side, put) / 2, 0, 1)); }
    lay('under');
    const from = sheet.ways.get('r-' + cell)[0], hips = sheet.hips?.[cell];
    // A little to both sides as well, or a gap would show where his own outline is wider.
    for (const wider of [0, -.9, .9]) slice('body', 8, 20, (x, y) => { const [dx, dy] = gone(from, sheet, x, y); put(x + dx + wider + broader(hips, x, y + dy), y + dy); });
    lay('over');
  }
  /** How far an arm on its way is from where it was drawn. Close to it, it is in the picture again. */
  function apartness(arm, { now }, side, put) {
    const spots = b => [0, 2, 4, 6].reduce((all, i) => { const [x, y] = all.at(-1) ?? [b[0], b[1]]; return i ? [...all, [x + Math.cos(b[i]) * b[i + 1], y + Math.sin(b[i]) * b[i + 1]]] : [[x, y]]; }, []);
    const seen = (b, bend) => spots(b).map(([x, y]) => { bend(side === 'l' ? x : 2 * MIDDLE - x, y); return [point[0], point[1]]; }), drawn = seen(arm.bones, put), here = seen(now, bendFilm);
    return Math.max(...drawn.map(([x, y], i) => i ? Math.hypot(x - here[i][0], y - here[i][1]) : 0));
  }
  function drawWalk() {
    const phase = steps / STRIDE, round = phase * 2 * Math.PI;
    let low = 0;
    const legs = LEGS.map(leg => {
      const at = phase + leg.phase, thigh = gait(GAIT.thigh, at), knee = gait(GAIT.knee, at), toes = gait(GAIT.toes, at);
      const goal = leg.bones.slice(), turn = (leg.sole - toes) * rad, c = Math.cos(turn), s = Math.sin(turn);
      goal[2] = (90 - thigh) * rad; goal[4] = goal[6] = (90 - thigh + knee) * rad;
      const joint = b => [b[0] + Math.cos(b[2]) * b[3] + Math.cos(b[4]) * b[5], b[1] + Math.sin(b[2]) * b[3] + Math.sin(b[4]) * b[5]];
      const from = joint(leg.bones), to = joint(goal), move = (x, y) => { const dx = x - from[0], dy = y - from[1]; point[0] = to[0] + dx * c - dy * s; point[1] = to[1] + dx * s + dy * c; };
      for (const spot of [leg.heel, leg.toe]) { move(...spot); low += Math.exp(point[1] - 240); }
      return { ...leg, goal, move };
    });
    // The foot that is on the ground carries him, which is what makes him go up and down.
    const drop = FLOOR - 1.5 - 240 - Math.log(low);
    const pace = -Math.cos(round), lean = 2.4 * rad;
    const placed = (x, y) => { point[0] = x; point[1] = y + drop; };
    const torso = (x, y) => {
      const up = 156 - y, tail = clamp((y - 132) / 28, 0, 1);
      placed(x + up * lean + (x < 96 ? 1 : .4) * tail * Math.sin(round * 2 + .8) * 1.1, y + (x - 95) * .012 * pace * clamp(up / 60, 0, 1));
    };
    const arm = ({ arm: part, side, hand, bones: own }) => {
      const s = side < 0 ? pace : -pace, late = side < 0 ? -Math.cos(round - .55) : Math.cos(round - .55), goal = own.slice(), upper = -3 + 23 * s, bend = 17 + 13 * late;
      goal[2] = (90 - upper) * rad; goal[4] = (90 - upper - bend) * rad; goal[6] = (90 - upper - bend * 1.25 - 5 * late) * rad;
      strip(art.parts[part], own, goal, hand + 5, u => u < 1 ? 14 : u < 2 ? 13 : 14, 1, 1.9, false, torso);
    };
    arm(SWING[0]);
    for (const { leg, foot, bones: own, goal, move } of legs) {
      slice(foot, 3, 3, (x, y) => { move(x, y); point[1] += drop; });
      strip(art.parts[leg], own, goal, 3, u => u < 1 ? mix(21, 17, clamp(u, 0, 1)) : 16, 1, -1, false, placed);
    }
    slice(leftward ? 'wl-torso' : 'w-torso', 6, 10, torso);
    const nod = Math.sin(round * 2 - .9), roll = (-1.2 + .9 * nod) * rad;
    slice(leftward ? 'wl-head' : 'w-head', 6, 8, (x, y) => { torso(104, 84); const [nx, ny] = point, dx = x - 104, dy = y - 84; point[0] = nx + dx * Math.cos(roll) - dy * Math.sin(roll); point[1] = ny + .5 * nod + dx * Math.sin(roll) + dy * Math.cos(roll); });
    arm(SWING[1]);
    // To the left it is the same walk in a mirror, but for his head and his jacket, which have a left and a right.
    if (leftward) for (let i = 0; i < count; i++) vertices[i * FLOATS] = 192 - vertices[i * FLOATS];
  }
  /** A figure of a sheet, as a net whose corners have gone a part of their way. */
  function drawFigure(from, cell, way, s, seen) {
    if (seen <= .003) return;
    const [width, height] = from.size, [cols, rows] = from.net, [px, py, w, h, left, top] = from.cells[cell], [x0, y0, wide, high] = from.stage, square = wide / cols, tall = high / rows, unit = film(from.image);
    within(width, height, px, py, w, h);
    const corner = (i, j) => {
      const at = (j * (cols + 1) + i) * 2, x = i * square, y = j * tall;
      bendFilm(x0 + (way ? x + way[at] * s : x), y0 + (way ? y + way[at + 1] * s : y));
      vertex(point[0], point[1], (px + x * 2 - left) / width, (py + y * 2 - top) / height, unit, seen);
    };
    for (let j = Math.floor(top / 2 / tall); j * tall * 2 < top + h && j < rows; j++) for (let i = Math.floor(left / 2 / square); i * square * 2 < left + w && i < cols; i++) {
      corner(i, j); corner(i + 1, j); corner(i, j + 1); corner(i, j + 1); corner(i + 1, j); corner(i + 1, j + 1);
    }
  }
  const slope = t => ease(t) * .7 + t * .3;
  /** How far a body is on its way. On its way through, it takes only the quick part of the way. */
  const along = (t, [first, end] = [0, 1]) => (slope(mix(first, end, t)) - slope(first)) / (slope(end) - slope(first));
  function drawTake() {
    const { sheet, from, cell, t } = take, way = take.ways ?? (from === cell ? null : sheet.ways.get(from + '-' + cell));
    if (!way || t >= 1) return drawFigure(sheet, cell, null, 0, 1);
    const s = along(t, take.glide), late = clamp((s - .3) / .4, 0, 1);
    if (from !== 'r') drawFigure(sheet, from, way[0], s, clamp((1 - late) * 2, 0, 1));
    drawFigure(sheet, cell, way[1], 1 - s, from === 'r' ? 1 : clamp(late * 2, 0, 1));
  }
  /** A hand at his chin, or a cup: what is nearer to us than his face. */
  function drawFront() {
    const { sheet: { fronts, ways }, from, cell, t } = take;
    if (!fronts) return;
    const way = take.ways ?? (from === cell ? null : ways.get(from + '-' + cell)), s = along(t, take.glide), late = !way || t >= 1 ? 1 : clamp((s - .3) / .4, 0, 1);
    if (late < 1 && fronts.cells[from]) drawFigure(fronts, from, way[0], s, clamp((1 - late) * 2, 0, 1));
    if (fronts.cells[cell]) drawFigure(fronts, cell, late < 1 || t < 1 ? way?.[1] : null, 1 - s, clamp(late * 2, 0, 1));
  }
  function bendFilm(x, y) {
    const up = clamp((FLOOR - y) / 150, 0, 1);
    // Carried, he hangs from his collar.
    const hang = clamp((y - 80) / 165, 0, 1);
    x += sway * 46 * hang * hang; y -= Math.abs(sway) * 12 * hang * hang;
    point[0] = x + (x - MIDDLE) * breath * .006 * up + Math.sin(leanA) * 40 * up;
    point[1] = y - breath * .7 * up - hopY + crouchY * up;
  }

  return {
    show, paint, size,
    /** Walks at a speed in units a second, or puts him at a place of his stride, for a page that moves him. */
    walk,
    /** The page is about to show him the other way round. What is on the screen turns with it, and he goes over from there. */
    flip() { flipped = true; },
    /** Whether he walks to the left. */
    leftward(on) { leftward = on; },
    /** How far his legs swing out while he is carried, from -1 to 1. */
    sway(value) { swing.to = value; },
    picture: whole,
    /** A shape of his mouth, or null when he has said it. A new word gets a nod. */
    mouth(shape, word) {
      lip = shape ? shape.replace('mouth-', '') : null;
      if (word && Math.random() < .55) stress = between(.4, 1);
      if (still) { expression(.001); paint(); }
    },
    /** Where the pointer is from his eyes, from -1 to 1. His eyes go there at once and his head after them. */
    look(x, y, time = 1.6) {
      if (!free.has(name) && !name.startsWith('say-') && !headed() || !Number.isFinite(x + y)) return;
      const jump = !look || Math.hypot(look.x - x, look.y - y) > .9;
      look = { x: clamp(x, -1, 1), y: clamp(y, -1, 1) }; lookUntil = clock + time;
      if (jump && Math.random() < .3 && blinking < 0) blinking = 0;
      if (jump && Math.random() < .16) passing = { name: 'surprised', until: clock + .55 };
    },
    /** What his finger points at, in units of his stage, or null. His arm turns to it while he points. */
    aim(x, y) { goal = x === null || !Number.isFinite(x + y) ? null : { x, y }; },
    /** The visitor pressed something: his knees and his eyelids feel it at once, whatever he does. */
    dip() {
      if (still || shown !== 'live' && !headed()) return;
      body.crouch.v += 34; head.pitch.v += 1.6;
      if (blinking < 0 && !SHUT.has(base.eyes)) blinking = 0;
    },
    /** For the tools that make his sheets: paints his body without his head, and without his arms. */
    bare(on, armless = false) { bare = on; plain = armless; paint(); },
    run(on) { run(live, on); },
    /** For tests: moves his time on without waiting for it. */
    advance(ms) { for (let left = ms; left > 0; left -= 16) live(0, Math.min(16, left) / 1000); },
    destroy() { run(live, false); }
  };
}
/** The shapes his mouth takes for a word, one after the other. */
export function mouths(word, speech = art?.speech) {
  if (!speech) return [];
  const shapes = [], letters = word.toLowerCase();
  for (let i = 0; i < letters.length;) {
    let found = '', size = 1;
    for (const [mouth, signs] of Object.entries(speech)) for (const sign of signs.split(' ')) {
      if (letters.startsWith(sign, i) && (!found || sign.length > size)) { found = mouth; size = sign.length; }
    }
    if (found && shapes.at(-1) !== found) shapes.push(found);
    i += size;
  }
  return shapes;
}
