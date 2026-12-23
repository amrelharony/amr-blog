// 192 × 256 stage shared by the website launchers, chats and book companions.
// Namespaced keys address the original numbered portraits and modular reactions.
// Keep the host in charge of time, input and reduced motion.
const sequenceTimes = {"hello":[140,140,140,140,340,500],"goodbye":[160,160,160,220,300],"listen":[220,1280,50,90,1160],"think":[300,700,700,700,800],"tap":[150,150,150,450,600],"idea":[120,330,650],"snap":[170,680],"talk":[700,700,700,700,700],"count":[450,450,450,450,500],"show":[500,400,600],"ask-you":[500,700],"me":[400,800],"approve":[220,1080],"saved":[500,220,380],"thanks":[500,800,500],"sorry":[300,1000,800],"no-answer":[450,1050],"no":[170,170,170,590],"facepalm":[250,1250],"comfort":[400,250,250,800],"not-helpful":[1100],"joke":[700,400,1000],"small":[500,400,500],"meet":[600,800],"call":[700,1000],"come":[220,220,660],"good-luck":[700,600],"look":[250,250,250,250,250,250,250,250],"look-far":[250,450,200,300,250,550],"blink":[35,25,25,55,30,35],"wink":[330],"rest":[1600,1600,2000,4600,3200,3000],"pat":[260,440,400,600],"shy":[300,700,700],"high-five":[300,400,800],"fist-bump":[180,820],"jacket":[350,1150],"strong":[300,1200],"shoes":[250,350,500,300,600],"startle":[90,610,500],"dizzy":[200,900,300,500],"jump":[180,340,180,400],"walk":[150,150,150,150],"run":[150,750],"peek":[250,1150],"whistle":[600,400,400,800],"yawn":[400,500,1000,600],"doze":[900,900,3200],"sneeze":[200,220,380,400,700,500],"find":[500,600,600],"read":[500,500,500,500,1400],"write":[300,300,1400],"coffee":[500,600,800],"cold":[300,2000],"hot":[250,2050],"wow":[250,1250],"celebrate":[450,450,350,350,500],"love":[450,1250]};
const poses = ["point","look-far","two","three","small","snap","luck","fist","strong","phone","coffee","coffee-sip","yawn","facepalm","hot","pockets","jacket","write","read","fingertips","shrug","love","clap","cold","wow","yes","sorry","jump","laugh","dance-1","dance-2","bow","startle","sneeze","dizzy","slip","stretch","doze","peek","run","sit-read","walk-left-1","walk-left-2","walk-left-3","walk-right-1","walk-right-2","walk-right-3","umbrella","balloons","push","pull","run-left","phew","point-up","point-down","present","catch","head-left","head-up-left","head-down-left","head-right","shh","ears","eyes","lean","headphones","microphone","books","camera","magnifier","laptop","document","envelope","medal","watch","stop","sunglasses","flashlight","sticky-note"];
const aliases = {
  wave:'hello', greet:'hello', greeting:'hello', pickup:'hello', idle:'rest', neutral:'rest',
  attentive:'listen', listening:'listen', thinking:'think', talking:'talk', speak:'talk', speaking:'talk',
  caution:'sorry', offline:'no-answer', online:'approve', success:'approve', bashful:'shy',
  play:'joke', shake:'startle', spin:'dizzy', balance:'shoes', nod:'thanks', lapels:'jacket',
  'look-around':'look', glance:'look', night:'doze', search:'find', writing:'write',
  eureka:'idea', cheer:'celebrate',
  still:'rest', 'highfive':'high-five', 'thumbs-up':'approve', 'fist-bump':'fist-bump'
};
const portraits = {
  point:1,'look-far':2,two:3,three:4,mini:5,small:5,snap:6,luck:7,fist:8,strong:9,call:10,
  coffee:[11,11,12,12,12,11,11,11],yawn:13,facepalm:14,sun:15,sunny:15,pockets:16,
  'fix-jacket':17,write:18,pen:18,read:19,reading:19,book:19,fingertips:20,compare:21,
  love:22,clap:23,cold:24,wow:25,yes:26,apology:27,jump:28,laugh:29,dance:[30,31,30,31],
  bow:32,fright:33,sneeze:34,unsteady:35,slip:36,stretch:37,sleep:38,peek:39,run:40,
  'run-right':40,'sit-read':41,'walk-left':[42,43,44,43],'walk-right':[45,46,47,46],
  rain:48,birthday:49,push:50,pull:51,'run-left':52,phew:53,'point-up':54,'point-down':55,
  present:56,catch:57,'head-left':58,'head-up-left':59,'head-down-left':60,'head-right':61,
  shh:62,ears:63,eyes:64,lean:65,headphones:66,microphone:67,'pickup-book':68,books:68,
  selfie:69,magnifier:70,calculate:71,laptop:71,papers:72,sign:72,gift:73,envelope:73,
  inform:56, smooth:17, gust:35,
  medal:74,watch:75,stop:76,sunglasses:77,flashlight:78,memo:79,highlight:79
};
// Someone who explains. The bodies are cells of ../amr-motion/bodies.webp, four in a row, and
// the head is put on them here, so that his mouth can follow the words that are read.
const bodies = {open:0,point:1,up:2,two:3,three:4,small:5,grow:6,care:7,ask:8,heart:9,calm:10,firm:11,jacket:12,clap:13,easy:14,down:15};
// Each beat: eyes, brows, tilt of the head, and the mouth when nothing is read.
const looks = {
  open:['bright happy -2 smile','smile soft 1 smile','up-left up 2 smile'],
  point:['left up -3 smile','bright happy 0 smile','left soft -2 smile'],
  up:['wide surprise -2 ah','bright high 1 grin','bright up -1 smile'],
  two:['bright up 2 smile','left up -3 smile','smile happy 0 smile'],
  three:['bright up 2 smile','left up -3 smile','smile happy 0 smile'],
  small:['focus down -3 think','focus doubt-left -2 think','smile soft 1 smile'],
  grow:['wide high 0 grin','bright happy -2 grin','smile happy 2 grin'],
  care:['worry worry 0 rest','focus frown -2 rest','worry worry 2 sigh'],
  ask:['up-right doubt-right 4 think','up-left doubt-left -4 think','bright high 0 smile'],
  heart:['moved soft 3 smile','smile happy -2 smile','moved soft 1 smile'],
  calm:['smile soft 1 smile','up-right up -2 smile','bright soft 0 smile'],
  firm:['focus determined 0 rest','proud determined -2 proud','bright up 1 smile'],
  jacket:['proud determined 2 proud','bright happy -1 smile','smile soft 0 smile'],
  clap:['laugh happy -3 laugh','bright happy 3 grin','smile happy 0 grin'],
  easy:['bright soft 2 smile','left up -2 smile','smile soft 0 smile'],
  down:['down-left up -4 smile','bright happy 0 smile','down-left soft -3 smile']
};
const gaze = ['up-left','up','up-right','left','center','right','down-left','down','down-right'];
const own = (obj,k) => Object.prototype.hasOwnProperty.call(obj,k);
function resolve(name) {
  if (typeof name !== 'string') return null;
  if (name.startsWith('200:')) {
    const key = name.slice(4);
    return own(sequenceTimes,key) ? key : null;
  }
  if (name.startsWith('say-')) return own(bodies,name.slice(4)) ? name : null;
  // The open hand, for the object that amr-sprite.js puts over it.
  if (name.startsWith('with-')) return 'say-open';
  if (/^79:(?:[1-9]|[1-6]\d|7\d)$/.test(name)) return Number(name.slice(3));
  if (name==='gaze'||gaze.includes(name.slice(5))&&name.startsWith('gaze-')) return 'gaze';
  if (own(portraits,name)) return portraits[name];
  if (own(aliases,name)) return aliases[name];
  if (own(sequenceTimes,name)) return name;
  const i = poses.indexOf(name);
  return i<0 ? null : i+1;
}
export const supports = name => resolve(name)!==null;
// The launcher can browse every reaction on demand without preloading the artwork.
export const gallery = Object.freeze([
  ...poses.map((_, i) => '79:' + (i + 1)),
  ...Object.keys(sequenceTimes).map(key => '200:' + key)
]);
export function timing(name) {
  const key=resolve(name);
  if (key===null) return null;
  if (Array.isArray(key)) return key.map(()=> name==='dance'?320:180);
  if (typeof key==='number') return [1600];
  if (typeof key==='string' && key.startsWith('say-')) return [900,1500,1500];
  if (key==='gaze'||name==='rest') return [];
  return sequenceTimes[key].slice();
}
const cache=new Map(), ready=new Map(), retryAt=new Map();
let data;
function request(key) {
  if (ready.has(key)) return Promise.resolve(true);
  if (cache.has(key)) return cache.get(key);
  if (Date.now()<(retryAt.get(key)||0)) return Promise.resolve(false);
  const task=(async()=>{
    if(key==='manifest') {
      const res=await fetch(new URL('parts.json',import.meta.url));
      if(!res.ok) throw Error('Missing portrait index');
      const manifest=await res.json();
      if(manifest.version!=='279.1'||manifest.poses?.length!==79||Object.keys(manifest.sprites).length!==200) throw Error('Portrait revision');
      data=manifest;
      ready.set(key,true);
    } else {
      const img=new Image();
      img.decoding='async';
      const file=key==='bodies'?'../amr-motion/bodies.webp':typeof key==='number'?data.poses[key-1]:data.files[key].name;
      img.src=new URL(file,import.meta.url).href;
      await img.decode();
      ready.set(key,img);
      // Only a handful of 1024 × 1536 portraits should stay decoded on a phone.
      const loaded=[...ready.keys()].filter(n=>typeof n==='number');
      if (loaded.length>6) ready.delete(loaded[0]);
    }
    return true;
  })().catch(()=>{retryAt.set(key,Date.now()+30000);return false}).finally(()=>cache.delete(key));
  cache.set(key,task);
  return task;
}
const REST = {"head":"head-front","eyes":"","brows":"","nose":"","mouth":"","torso":"torso-front","legs":"legs-stand","left":["arm-down","hand-relaxed"],"right":["arm-down","hand-relaxed"],"react":"","tilt":0};
function step(state, words) {
  const next = { ...state, left: [...state.left], right: [...state.right] };
  for (const word of words.split(' ')) {
    const [side, rest] = word.split(':');
    if (word === 'body') next.react = '';
    else if (word === 'face') next.eyes = next.brows = next.nose = next.mouth = '';
    else if (side === 'tilt') next.tilt = Number(rest);
    else if (rest) {
      const [first, second = ''] = rest.split('+');
      if (first.startsWith('arm-')) next[side] = [first, second];
      else next[side][1] = first;
    } else next[word.split('-')[0]] = word;
  }
  return next;
}

function draw(context, state, [left, top, width], pixels) {
  const zoom = pixels / width, { sprites, middle, neck, shoulder } = data;
  const start = () => context.setTransform(zoom, 0, 0, zoom, -left * zoom, -top * zoom);
  const turn = (degrees, [x, y] = [0, 0]) => { context.translate(x, y); context.rotate(degrees * Math.PI / 180); context.translate(-x, -y); };
  const put = name => {
    const part = sprites[name], picture = part && ready.get(part.file);
    if (picture) context.drawImage(picture, ...part.at, ...part.stage);
  };
  start();
  if (state.react) {
    const { file: name, cell } = sprites[state.react], picture = ready.get(name);
    if (picture) {
      context.drawImage(picture, cell % 4 * 384, (cell >> 2) * 512, 384, 512, 0, 0, 192, 256);
      return;
    }
  }
  const moves = sprites[state.torso].moves;
  const limb = side => {
    const [arm, hand] = state[side], { nudge: [x, y, degrees] = [0, 0, 0], wrist } = sprites[arm];
    const across = side === 'right' ? -moves.right[0] : moves.left[0];
    const place = (dx = 0, dy = 0) => {
      start();
      if (side === 'right') { context.translate(2 * middle, 0); context.scale(-1, 1); }
      context.translate(across + x + dx, moves[side][1] + y + dy);
      turn(degrees, shoulder);
    };
    place();
    put(arm);
    if (!hand || !wrist) return;
    // The hand lies in front of the sleeve, and the end of the sleeve in front of the hand.
    const [hx, hy, more] = sprites[hand].nudge || [0, 0, 0];
    place(hx, hy);
    context.translate(wrist[0], wrist[1]);
    turn(wrist[2] + more);
    put(hand);
    context.save();
    place();
    context.translate(wrist[0], wrist[1]);
    turn(wrist[2]);
    context.beginPath();
    context.rect(-12, .5, 24, 11.5);
    context.clip();
    place();
    put(arm);
    context.restore();
  };
  const behind = ['left', 'right'].filter(side => state[side][0] === 'arm-back');
  behind.forEach(limb);
  start();
  put(state.legs);
  put(state.torso);
  const [headX, headY, headTurn] = sprites[state.head].nudge || [0, 0, 0];
  context.translate(moves.neck[0] + headX, moves.neck[1] + headY);
  turn(state.tilt + headTurn, neck);
  put(state.head);
  if (state.head === 'head-front') for (const part of ['nose', 'mouth', 'eyes', 'brows']) put(state[part]);
  ['left', 'right'].filter(side => !behind.includes(side)).forEach(limb);
}

function drawSpeaker(context, {cell, eyes, brows, mouth, tilt}, pixels) {
  const zoom = pixels / 192, face = ready.get('face');
  context.setTransform(zoom, 0, 0, zoom, 0, 0);
  context.drawImage(ready.get('bodies'), cell % 4 * 384, (cell >> 2) * 512, 384, 512, 0, 0, 192, 256);
  // The heads of the portraits are smaller than the one of the parts.
  context.translate(93, 92);
  context.rotate(tilt * Math.PI / 180);
  context.translate(-93, -82.5);
  context.scale(.89, .89);
  context.translate(11.5, -9.46);
  for (const name of ['head-front', mouth, eyes, brows]) {
    const part = data.sprites[name];
    context.drawImage(face, ...part.at, ...part.stage);
  }
}

function plan(input) {
  let {name,slot=4,beat=0,quiet=false,timing:times}=input;
  const key=resolve(name);
  if(key===null) return null;
  if(Array.isArray(key)) {
    const i=quiet?1:Math.max(0,beat|0)%key.length;
    return {pose:key[i],needs:[key[i]]};
  }
  if(typeof key==='number') return {pose:key,needs:[key]};
  if (typeof key==='string' && key.startsWith('say-')) {
    const pose=key.slice(4),beats=looks[pose];
    const [eyes,brows,tilt,mouth]=beats[quiet?1:Math.max(0,beat|0)%beats.length].split(' ');
    const lip=typeof input.mouth==='string' && input.mouth.startsWith('mouth-') && own(data.sprites,input.mouth);
    return {speaker:{cell:bodies[pose],eyes:input.blink?'eyes-closed':'eyes-'+eyes,brows:'brows-'+brows,
      mouth:lip?input.mouth:'mouth-'+mouth,tilt:Number(tilt)},needs:['face','bodies']};
  }
  let state=REST;
  if (key==='gaze') {
    const direction = name==='gaze'?gaze[slot]:name.slice(5);
    if(direction&&direction!=='center'&&!quiet) state={...REST,eyes:'eyes-'+direction};
  } else {
    const reaction=data.reactions[key];
    const count=reaction.steps.length;
    let n=Math.min(count-1,Math.max(0,beat|0));
    if(quiet) n=reaction.still;
    else if(times?.length && times.length!==count) {
      n=times.length===1?reaction.still:Math.round(Math.min(beat,times.length-1)*(count-1)/(times.length-1));
    }
    if (key==='blink'&&times?.length===2&&!quiet) n=beat?count-1:3;
    if (key==='rest'&&name!=='200:rest') n=0;
    for(let i=0;i<=n;i++) state=step(state,reaction.steps[i][1]);
    if (key==='talk'&&!quiet) {
      const lip=input.mouth;
      const explicit=typeof lip==='string' && lip.startsWith('mouth-') && own(data.sprites,lip);
      // The five-beat gallery sequence and nine-beat chat use complementary mouth shapes.
      const speaking=name==='200:talk'
        ? ['mouth-f','mouth-oh','mouth-d','mouth-r','mouth-sh']
        : ['mouth-m','mouth-ah','mouth-th','mouth-ee','mouth-s','mouth-k','mouth-l','mouth-oo','mouth-smile'];
      state={...state,mouth:explicit?lip:speaking[beat%speaking.length]};
    }
  }
  return {state,needs:state.react?[data.sprites[state.react].file]:['face','limbs']};
}
/** The shapes his mouth takes for a word, one after the other. */
export function mouths(word) {
  if(!data) return [];
  const shapes=[],letters=word.toLowerCase();
  for(let i=0;i<letters.length;) {
    let found='',size=1;
    for(const [mouth,signs] of Object.entries(data.speech)) for(const sign of signs.split(' ')) {
      if(letters.startsWith(sign,i) && (!found || sign.length>size)) {found=mouth;size=sign.length;}
    }
    if(found && shapes.at(-1)!==found) shapes.push(found);
    i+=size;
  }
  return shapes;
}
export async function catalog() {
  return await request('manifest') ? {poses:data.poses,reactions:data.reactions} : null;
}
export async function prepare(input) {
  if(typeof input==='string') input={name:input};
  if(!supports(input?.name)||!await request('manifest')) return false;
  const frame=plan(input);
  return (await Promise.all(frame.needs.map(request))).every(Boolean);
}
// A previous frame may still be decoding. Only the newest callback may repaint.
const pending=new WeakMap();
export function paint(canvas, input, redraw) {
  if(!canvas || !canvas.width || !canvas.height || !supports(input?.name)) return false;
  const frame=data&&plan(input);
  if(!frame || !frame.needs.every(n=>ready.has(n))) {
    const ticket={};
    pending.set(canvas,ticket);
    prepare(input).then(ok=>{
      if(pending.get(canvas)!==ticket) return;
      pending.delete(canvas);
      if(ok && typeof redraw==='function') redraw();
    });
    return false;
  }
  pending.delete(canvas);
  const ctx=canvas.getContext('2d');
  if(!ctx)return false;
  ctx.save();
  try {
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.globalAlpha=1;
    ctx.globalCompositeOperation='source-over';
    ctx.imageSmoothingEnabled=true;
    ctx.imageSmoothingQuality='high';
    if(frame.speaker) drawSpeaker(ctx,frame.speaker,canvas.width);
    else if(frame.pose) {
      // Fit the portrait to the modular figure's crown and sole, allowing for wide arms.
      const image=ready.get(frame.pose);
      const zoom=Math.min(canvas.width/192,canvas.height/256);
      const h=zoom*284, w=h*2/3;
      ctx.drawImage(image,(canvas.width-w)/2,(canvas.height-h)/2,w,h);
    } else {
      draw(ctx,frame.state,[0,0,192,256],canvas.width);
    }
  } finally { ctx.restore(); }
  return true;
}
