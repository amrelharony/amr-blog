/* Full-body Amr for the portfolio and Fintech Bilinguals.
 * amr-live/live.js draws him from his movement sheets and never stops moving. Where that can't
 * run he is shown in portraits (amr-279), and without those in the older drawn sheets.
 * A host owns one figure. Launcher clicks belong to the site's chat controller. */
(() => {
  'use strict';
  if (window.AmrSprite) return;
  const mounted = new WeakMap();
  // The launcher and chat have separate playback clocks, but use identical
  // art. Share decoded sheets, including a download already in progress.
  const libraries = new Map();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const quiet = () => reduced.matches || navigator.connection?.saveData;
  const motionKey = 'amr-tilt-v1';
  const saved = (store, key) => { try { return window[store].getItem(key); } catch { return null; } };
  const remember = (store, key, value) => {
    try { if (value) window[store].setItem(key,value); else window[store].removeItem(key); } catch {}
  };
  // Keep a working decision even in a private tab without persistent storage.
  let decision = saved('localStorage',motionKey);
  let offered = !!saved('sessionStorage','amr-tilt-offered');
  let permissionRequest = 0;
  const motionAvailable = () => !!(window.isSecureContext &&
    (matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints && !matchMedia('(hover: hover)').matches)) &&
    (window.DeviceOrientationEvent || window.DeviceMotionEvent) && !quiet());
  function motionStatus() {
    const available = motionAvailable();
    return { available, enabled: decision==='on', offer: available && !decision && !offered };
  }
  function markOffered() {
    offered = true;
    remember('sessionStorage','amr-tilt-offered','1');
  }
  function announceMotion() {
    window.dispatchEvent(new CustomEvent('amr:tilt', { detail: motionStatus() }));
  }
  function decide(value) {
    decision = value;
    remember('localStorage',motionKey,value);
    announceMotion();
  }
  window.addEventListener('storage',e=>{
    if (e.key!==motionKey && e.key!==null) return;
    ++permissionRequest;
    decision=saved('localStorage',motionKey);
    announceMotion();
  });
  // Network Information also emits 'change' for throughput and latency.
  // Loading a new gesture sheet must never cancel the active press.
  let savingData=!!navigator.connection?.saveData;
  reduced.addEventListener?.('change',announceMotion);
  navigator.connection?.addEventListener?.('change',()=>{
    const value=!!navigator.connection.saveData;
    if (value===savingData) return;
    savingData=value;
    announceMotion();
    window.dispatchEvent(new Event('amr:data-mode'));
  });

  // Sheet, frame order, hold times and preferred frame for reduced motion.
  const clips = {
    rest: ['amr-gaze', '4', [], 4],
    blink: ['amr-character','10',[105,280],0],
    wink: ['amr-character','10',[185,260],0],
    wave: ['amr-motion-wave','0123434567',[85,95,145,210,175,170,180,245,115,195],4],
    listen: ['amr-motion-curious','01234567',[100,115,175,295,745,200,180,175],4],
    think: ['amr-motion-think','01234567',[185,175,205,290,300,210,280,390],3],
    write: ['amr-motion-write','12345467',[210,205,295,245,220,230,270,360],3],
    talk: ['executive/dialogue','012101354',[140,165,135,180,130,155,210,525,730],5],
    approve: ['amr-motion-delight','0167',[220,240,1200,280],6],
    caution: ['executive/expression','123',[230,680,1000],3],
    read: ['life/reading','1231',[260,300,650,420],1],
    highlight: ['life/reading','4567',[180,240,385,530],6],
    pat: ['amr-motion-pat','01234567',[85,105,140,290,455,305,255,260],4],
    // Use the planted hand contact, skipping the airborne frame.
    'high-five': ['amr-motion-high-five','123567',[100,140,430,160,180,195],3],
    attentive: ['amr-motion-curious','1234547',[100,130,150,780,260,170,170],4],
    balance: ['amr-motion-idle','1234567',[140,215,320,165,150,240,170],3],
    play: ['amr-motion-poke','1234567',[125,155,245,355,170,215,175],4],
    thanks: ['amr-motion-cheer','1217',[170,740,260,200],2],
    bashful: ['amr-motion-bashful','1234567',[135,175,240,370,185,150,160],4],
    glance: ['amr-motion-eyes-down','12360',[95,245,310,260,155],3],
    nod: ['amr-motion-eyes-down','1210',[110,235,125,330],2],
    'pickup-book': ['life/coach','45676',[250,180,250,1120,290],7],
    shake: ['life/physical','012103',[125,170,300,200,140,430],1],
    spin: ['amr-motion-attention','45676501210',[95,100,130,175,105,95,105,130,175,115,190],6],
    'look-around': ['amr-motion-attention','01214564',[75,105,200,100,85,100,210,150],2],
    // Hold the same illustrated face through all seven articulated motions.
    'gyro-turn-left': ['life/physical','3',[1040],3],
    'gyro-turn-right': ['life/physical','3',[1040],3],
    'gyro-sweep-left': ['life/physical','3',[1065],3],
    'gyro-sweep-right': ['life/physical','3',[1065],3],
    'gyro-pitch-forward': ['life/physical','3',[1145],3],
    'gyro-pitch-back': ['life/physical','3',[1100],3],
    'gyro-twist': ['life/physical','3',[1305],3],
    coffee: ['amr-motion-coffee','01234567',[140,175,210,390,280,200,140,240],3],
    lapels: ['life/suit','0123',[230,345,290,740],2],
    hair: ['life/suit','4567',[245,205,480,510],6],
    bird: ['life/play','01223',[315,310,420,310,510],2],
    pen: ['life/play','4567',[285,210,435,655],6],
    gift: ['life/surprise','0123',[280,245,495,865],2],
    compare: ['life/surprise','45467',[305,350,240,270,590],6],
    watch: ['life/errands','0123',[190,250,545,520],2],
    catch: ['life/errands','4567',[220,365,440,530],6],
    calculate: ['life/desk','01223',[180,395,205,155,580],2],
    memo: ['life/desk','454675',[200,295,165,235,260,490],6],
    search: ['executive/curiosity10','0123',[235,290,575,525],2],
    mini: ['executive/curiosity10','4567',[240,365,380,840],6],
    sign: ['executive/keepsakes','01223',[235,230,260,245,710],2],
    birthday: ['executive/keepsakes','454',[520,595,420],5],
    selfie: ['executive/keepsakes','67',[650,800],6],
    call: ['executive/overtime','0123',[270,245,545,510],2],
    papers: ['executive/overtime','4567',[200,340,415,600],6]
  };
  for (const [i,name] of ['sun','rain','wind','cold','night','celebrate','lantern','book'].entries()) {
    clips[name] = ['amr-character',[8+i],[2100],8+i];
  }
  clips.pickup = clips.wave;
  // These winter drawings have level shoes and a separate rig for the
  // scarf, neck and sleeves. Hold the stance while the reader moves.
  clips.cold = ['scenes/weather-cold','3',[3300],3];
  clips.wind = ['scenes/weather-wind','0',[3300],0];
  clips.peek = clips.listen;
  clips.offline = clips.caution;
  clips.online = clips.approve;
  const namedPose = /^(?:79:(?:[1-9]|[1-6]\d|7\d)|200:[a-z][a-z0-9-]*)$/;

  // Drawn frame by frame, in the same likeness as the portraits. These sheets come first,
  // because one portrait can't show a step, a fall or someone waking up.
  const film = '../amr-motion/';
  // Answers to what happens on the page around him.
  Object.assign(clips, {
    eureka: ['amr-motion-think','2456',[190,230,330,1150],6],
    cheer: ['amr-motion-cheer','15356',[170,330,230,340,980],6],
    inform: ['life/coach','0133',[170,520,620,900],3],
    shrug: ['life/play','033',[170,820,900],3],
    point: ['life/coach','0223',[140,640,640,620],2],
    startle: ['amr-motion-startle','123467',[150,270,240,220,270,220],2],
    smooth: ['life/suit','567',[260,420,360],6],
    gust: ['life/physical','4565',[170,200,210,200],5],
    carried: [film+'carry','01232',[260,230,260,230,260],1],
    tumble: [film+'carry','4',[600],4],
    land: [film+'carry','567',[150,210,340],7],
    walk: [film+'walk','01234567',[105,105,105,105,105,105,105,105],3]
  });
  // What only his moving figure and the portraits can do.
  for (const name of 'doze wake headphones unplug follow leaf leafback lookup gasp glasses company turn chuckle trick drawn note noted quote lens explain present pointdown hush hurry easy applaud'.split(' ')) {
    clips[name]=['life/coach','012',[1000,1500,1600],1];
  }
  // Drawn sheets that only his moving figure can play. Without it something close to them.
  const alike = {tapping:'calculate',unsure:'think',result:'approve','weigh-left':'compare','weigh-right':'compare',
    'pull-left':'present','pull-right':'present',host:'talk',puzzled:'think',wobble:'pickup-book',typing:'write',sent:'approve',
    'lean-in':'attentive',tiptoe:'point',kneel:'pointdown',push:'present',haul:'present',lean:'lapels',folded:'lapels',stretch:'coffee',floor:'read',dizzy:'spin',slip:'balance',sneeze:'shake',
    'paper-plane':'approve',climb:'attentive','climb-down':'smooth',ponder:'think',idea:'eureka',tell:'inform',told:'attentive'};
  for (const name of Object.keys(alike)) clips[name]=clips[alike[name]];
  // Explaining, one gesture for each sentence. The mouth is moved by speak().
  for (const gesture of 'open point up two three small grow care ask heart calm firm jacket clap easy down'.split(' ')) {
    clips['say-'+gesture]=['life/coach','012',[1000,1500,1600],1];
  }
  // An object that floats over his hand: things/<name>.webp, twelve frames of it turning.
  for (const thing of 'card phone coins bank chart shield chip chain scales gears king globe id rocket bulb people hourglass compass puzzle book'.split(' ')) {
    clips['with-'+thing]=['life/coach','012',[1300,1500,1500],1];
  }
  // His mouth follows the words that are read.
  const speaks = name => /^(?:say|with)-/.test(name ?? '');
  const filmed = name => Object.hasOwn(clips,name) && clips[name][0].startsWith(film);
  // These go on until something ends them, from the beat given here.
  const looping = new Map([['doze',0],['gust',0],['carried',1],['walk',0],['headphones',0],
    ['follow',0],['company',0],['host',0],['lookup',0],['offline',0],...Object.keys(clips).filter(name=>name.startsWith('say-')).map(name=>[name,0])]);
  // What he does for as long as something lasts, the more important first, and what ends it.
  const moods = {offline:'online',headphones:'unplug',company:'standup',host:'',follow:''};
  // He sits while he does these, and gets up before anything else.
  const seated = new Set(['company','turn','chuckle']);
  // What cannot wait for that.
  const urgent = new Set(['am-lifted','am-caught','am-walk','am-leap','skate-right','skate-left','fb-hush','standup','walk','carried','tumble','land','dangle','dropped','landed','startle','hush']);
  // The drawn sheets he always needs. They come once the page has nothing else to do. The others come when he is asked for them,
  // and he waits this many milliseconds for one before he does something alike with what is here.
  const sheets = ['listen','wave','approve','tell'];
  // And those for someone he talks to, in the order in which he will probably need them.
  const drawnSpeech = ['say-point','say-two','say-three','say-clap'];
  const speech = ['say-open',...drawnSpeech,'with-card','say-up','say-heart','say-ask','say-firm','say-calm'];
  const PATIENCE = 260;
  const whenIdle = work => window.requestIdleCallback ? requestIdleCallback(work,{timeout:6000}) : setTimeout(work,2500);
  // Drawn toward the page from the right side of the screen.
  const visitorFallback = {"fb-hello":"wave","fb-welcome-back":"thanks","fb-come-in":"meet","fb-ready":"attentive","fb-glance":"glance","fb-coffee":"coffee","fb-easy":"tell","fb-eyes-up":"glance","fb-present-left":"present","fb-point-up-left":"aim","fb-point-down-left":"pointdown","fb-point-left":"aim","fb-present-right":"present","fb-point-up-right":"aim","fb-point-down-right":"pointdown","fb-point-right":"aim","fb-search":"lens","fb-no-results":"ponder","fb-compare":"balance","fb-clue":"idea","fb-detail":"highlight","fb-two":"explain","fb-map":"present","fb-reflect":"think","fb-read":"read","fb-hush":"hush","fb-halfway":"nod","fb-reread":"glasses","fb-save":"pickup-book","fb-library":"pickup-book","fb-resume":"read","fb-finished":"approve","fb-host":"tell","fb-guest":"present","fb-listen":"listen","fb-tune":"listen","fb-immersed":"listen","fb-pause":"attentive","fb-outro":"approve","fb-question":"attentive","fb-note":"note","fb-highlight":"pen","fb-quote":"quote","fb-pdf":"read","fb-writing":"write","fb-sent":"approve","fb-subscribed":"thanks","fb-confirmed":"approve","fb-payments":"explain","fb-receipt":"read","fb-bank":"present","fb-savings":"present","fb-chart":"explain","fb-access":"idea","fb-patience":"attentive","fb-think":"think","fb-thanks":"thanks","fb-cheer":"approve","fb-love":"thanks","fb-duck":"play","fb-laugh":"chuckle","fb-approve":"approve","fb-grow":"present","fb-wait":"caution","am-look-around":"glance","am-shift":"easy","am-catch":"catch","am-high-five":"high-five","am-talk":"talk","am-walk":"easy","am-lifted":"startle","am-fall":"balance","am-knock":"attentive","am-caught":"startle","am-lamp-on":"idea","am-lamp-off":"easy","am-read":"read","am-music":"listen","am-type":"write","am-thumb":"approve","am-fist":"approve","am-thumbs":"approve","am-gust":"balance","am-ledge":"easy","am-leave":"wave","am-sleep":"doze","am-tickle":"chuckle","am-handshake":"wave","am-hair":"pat","am-bow":"thanks","am-heels":"approve","am-dizzy":"balance","am-tear":"papers","am-throw":"approve","am-pay":"explain","am-plant":"present","am-sprout":"present","am-sapling":"present","am-peek":"attentive","am-rock":"easy","am-yawn":"easy","am-tap":"glance","am-tap-right":"glance","am-leap":"easy","am-cable":"caution","am-coin":"play","am-scroll":"papers","am-robot":"present","am-press":"attentive","am-stomp":"approve","am-land":"easy","am-hopoff":"easy","am-polish":"attentive","am-lean":"easy","am-door":"present","am-striker":"approve","am-letter":"approve","am-stamp":"approve","am-broom":"easy","am-missing":"point","am-tick":"approve","am-crank":"watch","am-stuck":"shrug","am-mend":"caution","am-haul":"watch","am-blind":"present","am-bars":"glance","am-rope":"balance","am-over":"glance","am-carry":"present","am-marker":"highlight","am-ribbon":"thanks","am-dj":"listen","am-curtain":"easy","am-curtain-off":"easy","am-chatopen":"wave","am-ask-high":"idea","am-ask-middle":"idea","am-ask-low":"idea","am-chatdeal":"present","am-chatlean":"attentive","am-push":"present","am-lift":"present","am-pole":"glance","am-torch":"point","am-pluck":"point","am-corner":"shrug","am-pump":"approve","am-slider":"easy","am-sling":"approve","am-parcel":"catch","am-spin":"watch","am-fold":"approve"};
  const sided = new Set(['am-gust','am-throw','am-ledge','am-talk','point','inform','lens','explain','present','note','noted','quote','pointdown','trick','drawn','peek','aim','tiptoe','kneel','push','haul','let-go','let-go-haul','paper-plane','listen','ponder','idea','tell','told',...Object.keys(clips).filter(speaks)]);
  // Choose whole, matching drawings for the common legacy names too. Leave
  // physical interactions, speech, sensor feedback and moving objects independent.
  const visitorArt = {
    wave:'fb-hello', meet:'fb-come-in', thanks:'fb-thanks', approve:['am-thumb','am-fist','am-thumbs'], nod:'fb-halfway',
    attentive:'fb-ready', ponder:'fb-reflect', think:'fb-think', idea:'fb-clue', puzzled:'fb-no-results',
    coffee:'fb-coffee', read:'fb-read', glasses:'fb-reread', 'pickup-book':'fb-library',
    write:'fb-writing', typing:'fb-writing', note:'fb-note', memo:'fb-note', noted:'fb-confirmed',
    highlight:'fb-highlight', quote:'fb-quote', search:'fb-search', lens:'fb-detail', sign:'fb-library',
    compare:'fb-compare', balance:'fb-compare', hush:'fb-hush', easy:'fb-easy', microphone:'fb-host',
    shrug:'fb-no-results', laugh:'fb-laugh', love:'fb-love', sent:'fb-sent', cheer:'fb-cheer',
    celebrate:'fb-cheer', applaud:'fb-finished', eureka:'fb-clue', watch:'fb-wait', count:'fb-two',
    lean:'fb-ready', folded:'fb-ready', 'look-around':'fb-glance', glance:'fb-glance', 'turned-to':'fb-glance',
    company:'am-read', headphones:'am-music', host:'fb-host', unplug:'fb-pause', offline:'am-cable',
    talk:'am-talk', dizzy:'am-dizzy', yawn:'am-yawn', 'paper-plane':'am-throw', goodbye:'am-leave',
  };
  /** The drawing for a common name. Where there are several he takes them in turn. */
  const turns = {};
  function artFor(name) {
    const art=visitorArt[name];
    if (!Array.isArray(art)) return art;
    turns[name]=((turns[name] ?? -1)+1)%art.length;
    return art[turns[name]];
  }
  const sideKey = 'amr-side-v1';
  // What he goes on with after these, if nothing else happens.
  const afterwards = {touchdown:'lapels',tell:'told',climb:'climb-down'};
  // The sheets for the wind of the page, in the order in which they are worth their download.
  const stores = [['am-fall'],['am-gust'],['glide','soar'],['fly','rocket'],['run','run-back','breathless']];
  // What he needs at once when a hand comes close to him, and when he stands about for a while.
  const touches = ['am-lifted','am-high-five','am-tickle','am-tap','am-hair','am-catch'], waits = ['am-shift','am-look-around'];
  // These hold him in the wind of the page. They end by themselves when it stops.
  const windy = new Set(['am-fall','am-gust']);
  const slow = () => navigator.connection?.saveData || /2g|3g/.test(navigator.connection?.effectiveType);
  // What a finger can point at, and what can be dragged about.
  const targets = 'a[href],button,summary,label,select,[role=button],[role=tab],input:not([type=range])';
  // What has an edge that he can climb up to.
  const ledges = 'article,aside,figure,section,form,img,canvas,video,iframe,blockquote,pre,li,[class*=card],[class*=panel],[class*=hero]';
  const handles = 'canvas,input[type=range],[draggable=true],[role=slider]';
  // What flies to him when it was copied or taken along.
  const papers = {
    paper: '<path d="M6 3h15l5 5v21H6Z" fill="#fff8e6"/><path d="M21 3v5h5" fill="#d9c79a"/><path d="M10 13h12M10 18h12M10 23h8" fill="none"/>',
    link: '<path d="M13 19l6-6M11 15l-3 3a4.6 4.6 0 0 0 6.5 6.5l3-3M15 11l3-3a4.6 4.6 0 0 1 6.5 6.5l-3 3" fill="none" stroke-width="7" stroke="#0e3f3c"/><path d="M13 19l6-6M11 15l-3 3a4.6 4.6 0 0 0 6.5 6.5l3-3M15 11l3-3a4.6 4.6 0 0 1 6.5 6.5l-3 3" fill="none" stroke="#7de3ce" stroke-width="3.4"/>',
    book: '<path d="M7 4h17v24H7Z" fill="#1d8f83"/><path d="M7 4h4v24H7Z" fill="#0e5a54"/><path d="M14 10h7M14 14h7" stroke="#fff1cf" fill="none"/>'
  };

  // Each row starts with a familiar response. Repeating a deliberate press
  // on the same part continues its story, without changing short taps.
  const sequences = {
    pat: ['pat','bashful','hair'],
    attentive: ['attentive','call','mini'],
    'high-five': ['am-high-five','play','bird','gift'],
    jacket: ['lapels','watch','selfie'],
    balance: ['balance','pen','catch','papers'],
    label: ['bird','gift','mini','sign']
  };

  // Only consider the submitted question after a successful answer. Nothing
  // is stored. A neutral response is preferable when the tone is ambiguous.
  function replyPose(question) {
    const q=question.trim();
    if (/^(?:thanks?|thank you|شكرا|شكرًا)(?:[.!، ,؟]*| so much[.! ]*)$/iu.test(q)) return 'thanks';
    if (/^(?:happy birthday(?: amr)?|it['’]s my birthday|today is my birthday|عيد ميلادي اليوم)[ .!🎂]*$/iu.test(q)) return 'birthday';
    if (/^(?:hi|hello|hey|good morning|good evening|مرحبا|أهلا)(?:[ ,،]+(?:يا )?(?:amr|عمرو))?[.! ]*$/iu.test(q)) return 'wave';
    if (/\b(?:sorry|upset|struggling|worried|lost|failed|hurt|sad|stuck|scared|trouble|stress(?:ed)?|unhappy)\b|حزين|قلقان|مشكلة/iu.test(q)) return 'listen';
    if (/\b(?:compare|versus|vs|difference between)\b|قارن|الفرق بين/iu.test(q)) return 'compare';
    if (/\b(?:podcasts?|spotify|listen|audio)\b|بودكاست/iu.test(q)) return 'listen';
    if (/\b(?:mentoring|mentor|coaching|prepare|checklist|steps)\b|خطوات|توجيه/iu.test(q)) return 'memo';
    if (/\b(?:book a|schedule|appointment|date and time)\b|موعد/iu.test(q)) return 'watch';
    if (/\b(?:books?|ebooks?|epub|author|comics?|chapters?)\b|كتاب|الكتب|مؤلف/iu.test(q)) return 'sign';
    if (/\b(?:mascot|avatar|ask amr)\b/iu.test(q)) return 'mini';
    if (/\b(?:calculat\w*|estimate|how much|pricing|budget)\b|احسب|التكلفة/iu.test(q)) return 'calculate';
    if (/\b(?:find|look up|research|search)\b|ابحث/iu.test(q)) return 'search';
    return null;
  }

  // Illustrations share the registered 192 × 256 stage with the pose art.
  // Each is a single beat, including when the visitor holds a pose for longer.
  // No animation loop or external SVG request is needed.
  function drawDetail(figure, name, slot, beat, duration) {
    const ns='http://www.w3.org/2000/svg';
    let layer;
    function add(parent,tag,props) {
      const node=document.createElementNS(ns,tag);
      for (const [key,value] of Object.entries(props)) node.setAttribute(key,value);
      parent.append(node);
      return node;
    }
    function group(x,y,angle=0) {
      if (!layer) {
        layer=add(figure,'svg',{'aria-hidden':'true',focusable:'false',viewBox:'0 0 192 256','data-amr-detail':name});
        layer.style.cssText='position:absolute;left:50%;bottom:0;transform:translateX(-50%);width:auto;height:100%;max-width:none;aspect-ratio:3/4;overflow:visible;pointer-events:none;stroke-linecap:round;stroke-linejoin:round';
      }
      const fixed=add(layer,'g',{transform:'translate('+x+' '+y+') rotate('+angle+')'});
      return add(fixed,'g',{});
    }
    function ink(g,d,fill,stroke='#183f42',width=2.4) {
      return add(g,'path',{d,fill,stroke,'stroke-width':width});
    }
    function playOnce(node,keys,ms=duration) {
      node.animate?.(keys,{duration:ms,easing:'ease-in-out',fill:'forwards'});
    }
    function lift(g,dx=0,dy=-7) {
      playOnce(g,[{opacity:0,transform:'scale(.55)'},{offset:.32,opacity:1,transform:'scale(1.08)'},
        {offset:.7,opacity:1,transform:'scale(1)'},{opacity:0,transform:'translate('+dx+'px,'+dy+'px) scale(.82)'}]);
    }
    function gleam(x,y,size=1) {
      const g=group(x,y);
      const rays=add(g,'g',{transform:'scale('+size+')'});
      ink(rays,'M0 -17 Q2 -3 14 0 Q2 3 0 17 Q-3 3 -14 0 Q-2 -3 0 -17Z','#ffc450');
      ink(rays,'M0 -9 L2 0 L0 7 L-2 0Z','#fff9dc','none');
      lift(g);
    }
    function strokes(x,y,angle,curves=false) {
      const g=group(x,y,angle);
      const d=curves?'M-2 -9 Q-9 0 -2 9 M-11 -17 Q-24 0 -11 17':'M-5 0 L-20 0 M-3 -10 L-13 -17 M-3 10 L-13 17';
      ink(g,d,'none','#1c4542',7);
      ink(g,d,'none',curves?'#82ead6':'#ffcb55',3.8);
      lift(g,-6,0);
    }
    function snore() {
      for (const [x,y,size,wait] of [[142,40,.62,0],[156,22,.85,420],[170,-2,1.1,840]]) {
        // A short beat has no room for the later letters. A negative duration throws.
        if (duration-wait<480) continue;
        const g=group(x,y);
        const z=add(g,'g',{transform:'scale('+size+')'});
        ink(z,'M-7 -8 H7 L-7 8 H7','none','#143e40',7.5);
        ink(z,'M-7 -8 H7 L-7 8 H7','none','#a8ecdc',3.8);
        g.style.opacity='0';
        g.animate?.([{opacity:0,transform:'translateY(7px)'},{offset:.3,opacity:1},{offset:.65,opacity:1},
          {opacity:0,transform:'translateY(-8px)'}],{duration:duration-wait-120,delay:wait,easing:'ease-in-out'});
      }
    }
    function heart(x,y) {
      const g=group(x,y,-14);
      ink(g,'M0 15 C-5 11 -24 -2 -13 -12 Q-6 -18 0 -10 Q7 -18 14 -11 C23 -1 6 11 0 15Z','#f4775e');
      ink(g,'M-11 -5 Q-10 -10 -6 -9','none','#ffead1',3);
      lift(g,2,-12);
    }
    function bird() {
      // The wings hinge at the shoulder. Turn the beak toward Amr as
      // the bird comes down on the index finger, folding its wings to wait.
      const g=group(0,0);
      const key=(x,y,r,facing=1,s=1)=>({transform:'translate('+x+'px,'+y+'px) rotate('+r+'deg) scale('+(s*facing)+','+s+')'});
      const route=[
        [key(172,59,8,-1,.35),key(159,36,8,-1),key(142,-9,35,-1,.8),key(104,-14,8,-1,.74)],
        [key(104,-14,8,-1,.74),key(44,-9,-18,-1,.9),key(35,24,-15),key(51,57,-4)],
        [key(51,57,-4),key(52,46,1),key(53,46,0)],
        [key(53,46,0),key(50,38,-12),key(39,20,-35,-1)],
        [key(39,20,-35,-1),key(21,6,17,-1),key(10,-9,21,-1,.15)]
      ][beat];
      if (!beat) route[0].opacity=0;
      if (beat===4) route[2].opacity=0;
      playOnce(g,route);
      if (beat>0 && beat<4) {
        const toes=ink(g,'M0 10 L1 16 L5 16 M7 9 L8 15 L12 15','none','#825323',2.3);
        if (beat===1) playOnce(toes,[{opacity:0,offset:.7},{opacity:1}]);
        if (beat===3) playOnce(toes,[{opacity:1},{opacity:0,offset:.26}]);
      }
      const back=ink(g,'M2 3 Q-13 -15 -7 -26 Q4 -18 6 -4Z','#e6a236');
      ink(g,'M-9 1 L-24 5 L-16 9 L-21 15 L-3 9Z','#238a86');
      ink(g,'M-7 4 Q-4 -13 6 -13 Q15 -13 15 -4 Q16 13 3 13 Q-8 13 -12 6Z','#58d2b7');
      ink(g,'M-6 8 Q4 9 11 -3 L14 -3 Q14 10 5 11 Q-1 12 -6 8Z','#ffdb76','none');
      ink(g,'M14 -6 L23 -2 L14 0Z','#ffc055','#193d40',1.8);
      add(g,'circle',{cx:9,cy:-7,r:2.4,fill:'#142b2c'});
      const wing=ink(g,'M1 3 Q-12 9 -17 -1 Q-25 -8 -22 -18 Q-8 -16 1 3Z','#078780');
      const feathers=ink(g,'M-17 -10 Q-13 -4 -8 -3','none','#a1f0d6',2);
      for (const part of [back,wing,feathers]) {
        const spread={transform:'rotate(6deg)'},fold={transform:'rotate(-46deg) scale(.88,.61)'};
        playOnce(part,beat===2?[spread,fold,spread,fold,fold]:[fold,spread,fold,spread,fold]);
      }
    }
    // The full sheet may be arriving over a slow connection. Use a small
    // drawn response beside the existing portrait until the first real frame.
    function sketch() {
      const g=group(157,43);
      if (name==='sign') {
        ink(g,'M-20 -14 Q-10 -17 0 -11 Q10 -17 20 -14 V14 Q9 11 0 17 Q-9 11 -20 14Z','#fff3cf');
        ink(g,'M0 -10 V15','none','#295f56');
        ink(g,'M6 -15 L14 -17 V3 L10 0 L6 4Z','#ed9952');
      } else if (name==='memo' || name==='write') {
        ink(g,'M-16 17 L-14 4 L8 -18 Q11 -21 18 -14 L-4 10Z','#ffbd54');
        ink(g,'M-14 4 L-4 10 L-16 17Z','#fff1d4');
        ink(g,'M4 -13 L13 -8','none','#1b665e',4);
      } else if (name==='compare' || name==='calculate') {
        ink(g,'M-18 14 V1 H-9 V14Z M-5 14 V-9 H4 V14Z','#64d3bc');
        ink(g,'M8 14 V-18 H17 V14Z','#ffc858');
      } else if (name==='search') {
        ink(g,'M-5 4 L-17 17','none','#164c4a',8);
        ink(g,'M-5 4 L-17 17','none','#ffc858',4);
        add(g,'circle',{cx:5,cy:-5,r:13,stroke:'#164c4a','stroke-width':3,fill:'#7cdbc9'});
        ink(g,'M-1 -6 Q0 -12 5 -12','none','#fff6d9',3);
      } else if (name==='listen') {
        ink(g,'M-12 -6 V6 M-3 -14 V14 M6 -10 V10 M15 -4 V4','none','#143e40',8);
        ink(g,'M-12 -6 V6 M-3 -14 V14 M6 -10 V10 M15 -4 V4','none','#7de3ce',4);
      } else if (name==='thanks') {
        ink(g,'M0 15 C-5 11 -24 -2 -13 -12 Q-6 -18 0 -10 Q7 -18 14 -11 C23 -1 6 11 0 15Z','#f4775e');
      } else {
        ink(g,'M-13 -14 H13 Q22 -14 22 -5 V4 Q22 12 14 12 H-5 L-16 20 L-14 12 Q-22 11 -22 3 V-5 Q-22 -14 -13 -14Z','#ffedc6');
        for (const cx of [-10,0,10]) add(g,'circle',{cx,cy:-1,r:3.1,fill:'#12564a'});
      }
      playOnce(g,[{opacity:.15,transform:'translateY(6px)'},{opacity:1,transform:'translateY(0px)'}],160);
    }
    // Original gyro sprites. Anchor to the same 192 x 256 stage as the
    // skeleton, but let the prop follow its own arc across pose boundaries.
    function rotationSprite() {
      const right=name.endsWith('-right');
      const to=(x,y,angle,opacity=1,scale=1)=>({
        transform:'translate('+x+'px,'+y+'px) rotate('+angle+'deg) scale('+scale+')',opacity
      });
      if (name.startsWith('gyro-turn')) {
        // A brass compass with an independently damped enamel needle.
        const g=group(right?169:21,24);
        ink(g,'M-5 -18 V-22 H5 V-18Z','#ffbf56');
        add(g,'circle',{r:18,fill:'#f8bd57',stroke:'#123837','stroke-width':2.4});
        add(g,'circle',{r:14,fill:'#124948',stroke:'#fff2cc','stroke-width':1.5});
        ink(g,'M0 -13 V-10 M0 10 V13 M-13 0 H-10 M10 0 H13','none','#ffefba',1.8);
        const needle=add(g,'g',{});
        ink(needle,'M0 -13 L5 0 L0 3 L-5 0Z','#ff9465','none');
        ink(needle,'M-5 0 L0 -2 L5 0 L0 13Z','#7df4cf','none');
        add(needle,'circle',{r:2.8,fill:'#fff8d6'});
        const direction=right?1:-1;
        playOnce(needle,[0,12,95,74,78,58].map(v=>({transform:'rotate('+v*direction+'deg)'})));
        playOnce(g,[to(0,8,0,0,.55),to(0,1,-7,1,.86),to(0,0,0,1,.86),to(0,1,0,1,.86),to(0,5,0,0,.6)]);
      } else if (name.startsWith('gyro-sweep')) {
        // Two tapered wind ribbons brush past the outstretched arm, then
        // the weight lands on the leading shoe with a single heel mark.
        const side=right?-1:1;
        const winds=group(right?39:153,82);
        const curl=add(winds,'g',{transform:'scale('+side+' 1)'});
        const d='M-12 1 H14 C32 1 25 -19 17 -11 M-3 10 H10 Q22 10 16 19';
        ink(curl,d,'none','#123a39',7);
        ink(curl,d,'none','#74e1c7',3.8);
        playOnce(winds,[to(8*side,3,-7,0,.6),to(4*side,0,0),to(-2*side,0,0),to(-7*side,-5,6,0)],duration*.74);
        const patch=group(right?125:67,246);
        ink(patch,'M-25 -5 Q-29 6 9 5 Q28 4 27 -3','none','#123a39',6);
        ink(patch,'M-25 -5 Q-29 6 9 5 Q28 4 27 -3','none','#ffcb6a',3.4);
        playOnce(patch,[to(0,0,0,0,.4),to(0,0,0,0,.4),to(0,0,0),to(0,-1,0,0,1.18)]);
      } else if (name.startsWith('gyro-pitch')) {
        // A folded note rises or dips along the illustrated line of sight.
        const up=name.endsWith('back');
        const g=group(0,0);
        ink(g,'M-18 -11 L21 -4 L-12 13 L-9 2Z','#fff6d6');
        ink(g,'M-9 2 L21 -4 L-2 6 L-12 13Z','#169987');
        ink(g,'M-9 2 L-1 11 L21 -4Z','#ffd179');
        playOnce(g,up?
          [to(138,85,-38,0,.6),to(157,59,-45),to(161,20,-59),to(144,0,-82),to(118,-12,-97,0,.7)]:
          [to(34,62,38,0,.62),to(22,102,64),to(33,151,57),to(36,186,100),to(20,217,136,0,.64)]);
      } else {
        // A spinning top appears to bounce off one palm, then spins out.
        const top=group(0,0);
        ink(top,'M-3 -17 H3 V-9 H-3Z M-3 9 H3 L0 18Z','#e99e44');
        ink(top,'M-17 -4 Q0 -19 17 -4 Q15 11 0 13 Q-15 11 -17 -4Z','#1da090');
        ink(top,'M-17 -4 Q0 1 17 -4 L15 3 Q0 8 -15 3Z','#ffc651');
        ink(top,'M-9 -6 L-5 -7','none','#fff0c6',3);
        const trail=ink(top,'M-20 4 Q-26 -4 -12 -7 M21 -4 Q28 3 15 7','none','#78e1d6',3);
        playOnce(trail,[{opacity:0},{opacity:1},{opacity:.25},{opacity:1},{opacity:0}]);
        playOnce(top,[to(13,99,5,0,.65),to(25,76,-18),to(25,57,18),to(23,49,-8),to(23,75,13),to(10,98,-8,0,.65)]);
      }
    }
    if (name.startsWith('gyro-')) rotationSprite();
    else if (slot==='waiting') sketch();
    else if (name==='bird') bird();
    else if (name==='doze' && slot>1) snore();
    else if (name==='eureka' && slot===6) {gleam(43,36,.9);gleam(28,62,.55);}
    else if (name==='cheer' && slot===5) {gleam(24,58,.8);gleam(168,44,.95);gleam(150,18,.55);}
    else if (name==='startle' && slot===2) {strokes(52,24,40);strokes(140,24,140);}
    else if (name==='high-five' && slot===3) strokes(18,32,28);
    else if ((name==='attentive'||name==='listen') && slot===4 && beat<5) strokes(35,76,5,true);
    else if (name==='balance' && slot===3) strokes(43,229,-22);
    else if ((name==='pat' && slot===4) || (name==='thanks' && slot===2)) heart(158,44);
    else if (name==='bashful' && slot===4) heart(154,39);
    else if (name==='play' && slot===4) strokes(166,92,162);
    else if (name==='wave' && slot===3 && beat===3) strokes(27,79,16,true);
    else if (name==='lapels' && slot===3) {gleam(49,115,.75);gleam(155,106,.92);}
    else if (name==='hair' && slot===6) gleam(39,30);
    else if (name==='pen' && slot===5) strokes(76,197,55);
    else if (name==='pen' && slot===7) gleam(39,63);
    else if (name==='gift' && slot===3) {gleam(25,63,.85);gleam(48,43,.6);}
    else if (name==='watch' && slot===2) gleam(151,95);
    else if (name==='catch' && slot===6) strokes(31,72,37);
    else if (name==='search' && slot===2) gleam(52,56,.72);
    else if (name==='mini' && slot===6) strokes(161,89,140,true);
    else if (name==='sign' && slot===3) gleam(129,99);
    else if (name==='selfie' && slot===6) gleam(30,27);
    else if (name==='call' && slot===2) strokes(46,70,14,true);
    else if (name==='calculate' && slot===3) gleam(161,77);
    else if (name==='approve' && slot===6) gleam(151,80);
    return layer;
  }

  // Keep the full three-axis pose independent of the occasional long gesture.
  // Integrate short turns between orientation updates. The screen's gravity
  // reference preserves a held pose without accumulating sensor drift.
  function createGyro() {
    const vector = { x: 0, y: 0, z: 0 };
    const angles = { x: 0, y: 0, z: 0 };
    const pose = { x: 0, y: 0, z: 0 };
    const bound = v => Math.min(1,Math.max(-1,v));
    function center() {
      angles.x = angles.y = angles.z = 0;
      vector.x = vector.y = vector.z = 0;
      pose.x = pose.y = pose.z = 0;
    }
    let previous = -Infinity, live = -Infinity, screenAngle = 0;
    let axis = '', arc = 0, peak = 0, started = 0, count = 0;
    let quietSince = 0, blockedUntil = 0, settling = false;
    function endArc() {
      axis = '';
      arc = peak = count = 0;
    }
    function reset() {
      center();
      previous = live = -Infinity;
      quietSince = blockedUntil = 0;
      settling = false;
      endArc();
    }
    function smooth(value, speed, mix) {
      const target = Math.sign(speed) * Math.min(1, Math.max(0, Math.abs(speed) - 3) / 82);
      return value + (target - value) * mix;
    }
    function follow(key, speed, dt, reference) {
      const hasAnchor=Number.isFinite(reference);
      const error=hasAnchor ? reference-angles[key] : -angles[key];
      const tau=hasAnchor ? 146 : 1650;
      const step=Math.sign(speed)*Math.max(0,Math.abs(speed)-2)*dt/1000;
      angles[key]=Math.min(42,Math.max(-42,angles[key]+step+error*(1-Math.exp(-dt/tau))));
      const displacement=Math.sign(angles[key])*Math.max(0,Math.abs(angles[key])-1.6);
      pose[key]=bound(displacement/29 + .23*vector[key]);
    }
    function sample(rate, now, angle = 0, anchor) {
      if (!rate || !Number.isFinite(now) ||
          ![rate.alpha, rate.beta, rate.gamma].some(Number.isFinite)) return null;
      const gap = now - previous;
      if (gap < 1) return null;
      if (screenAngle !== angle || gap > 170) {
        endArc();
        center();
        if (screenAngle !== angle && Number.isFinite(previous)) blockedUntil = now + 600;
        screenAngle = angle;
      }
      previous = now;
      const dt = gap > 170 ? 0 : Math.min(48, gap);
      const theta = angle * Math.PI / 180, c = Math.cos(theta), s = Math.sin(theta);
      const beta = Number.isFinite(rate.beta) ? rate.beta : 0;
      const gamma = Number.isFinite(rate.gamma) ? rate.gamma : 0;
      const x = gamma * c + beta * s;
      const y = beta * c - gamma * s;
      const z = Number.isFinite(rate.alpha) ? -rate.alpha : 0;
      const magnitude = Math.max(Math.abs(x), Math.abs(y), Math.abs(z));
      if (magnitude > 720) { endArc(); return null; }
      if (magnitude >= 5) live = now;
      const mix = 1 - Math.exp(-dt / 72);
      vector.x = smooth(vector.x, x, mix);
      vector.y = smooth(vector.y, y, mix);
      vector.z = smooth(vector.z, z, mix);
      follow('x',x,dt,anchor?.x);
      follow('y',y,dt,anchor?.y);
      follow('z',z,dt,anchor?.z);

      // Suppress the trip back to centre. A sustained spin gets one response.
      if (magnitude < 15) {
        if (!quietSince) quietSince = now;
        if (now - quietSince > 140) { settling = false; endArc(); }
        return null;
      }
      quietSince = 0;
      if (settling || now < blockedUntil || !dt) return null;
      const next = Math.abs(z) === magnitude ? 'z' : Math.abs(x) === magnitude ? 'x' : 'y';
      const speed = next === 'z' ? z : next === 'x' ? x : y;
      if (axis !== next || speed * arc < 0 || now - started > 720) {
        endArc();
        started = now;
        axis = next;
      }
      arc += speed * dt / 1000;
      peak = Math.max(peak, magnitude);
      count++;
      const quick = axis === 'z' && peak >= 195;
      if (count < 4 || now - started < 50 || peak < 85 || Math.abs(arc) < (quick ? 55 : 43)) return null;
      const right = arc > 0;
      const gesture = quick ? 'twist' : axis === 'z' ? (right ? 'turn-right' : 'turn-left') :
        axis === 'x' ? (right ? 'sweep-right' : 'sweep-left') :
        (right ? 'pitch-forward' : 'pitch-back');
      endArc();
      blockedUntil = now + 3800;
      settling = true;
      return gesture;
    }
    return { sample, vector, pose, reset, active: now => now - live < 530 ||
      (now - previous < 180 && Math.max(Math.abs(pose.x),Math.abs(pose.y),Math.abs(pose.z))>.035) };
  }

  function followDevice(figure, gesture, playful = false, canRespond = () => false) {
    const rad = Math.PI / 180
    let baseline, upright, gravitySign, lastLean, orientation
    let flat = false, lastGesture = -Infinity, lastPickup = -Infinity
    let heading, invertedSince, faceDownSince
    const peaks = new Map()
    const gyro = createGyro()
    const anticipation = { yaw: 0, pitch: 0, roll: 0, at: 0 }
    let anchor, calibrateUntil = 0
    let motionBlockedUntil = 0
    function cue(pose) {
      const now = performance.now()
      if (now - lastGesture < (pose === 'pickup' ? 2600 : 4500)) return
      if (pose === 'pickup') {
        if (now - lastPickup < 30000) pose = 'pickup-book'
        lastPickup = now
      }
      lastGesture = now
      gesture(pose)
    }
    function screenAngle() {
      // Some phone WebKit builds report a landscape-native screen even in
      // portrait. Use the phone's own rotation when the two axes disagree.
      const angle = screen.orientation?.angle
      const phone = window.orientation
      if (Number.isFinite(phone) && (angle == null ||
          (Math.abs(angle - phone) % 180 === 90 && Math.min(screen.width,screen.height)<600))) return phone * rad
      return (angle ?? 0) * rad
    }
    function playTurn(angles, up, z) {
      const now = performance.now()
      // A brief pass through landscape isn't a flip. Wait for the reader to
      // return to a position where they can see the gesture.
      if (up < -.75) invertedSince ??= now
      else if (invertedSince != null) {
        if (now - invertedSince >= 500) cue('peek')
        invertedSince = undefined
      }
      if (z < -.75) faceDownSince ??= now
      else if (faceDownSince != null) {
        if (now - faceDownSince >= 500) cue('peek')
        faceDownSince = undefined
      }
      // Match Book 1's screen-up steering gesture. Single compass jumps and
      // ordinary portrait/landscape turns must not trigger it.
      if (!angles || z < .83 || gyro.active(now)) { heading = null; return }
      const angle = angles.alpha / rad
      const step = heading && ((angle - heading.angle + 540) % 360) - 180
      if (!heading || now - heading.last > 140 || now - heading.start > 640 ||
          Math.abs(step) > 35 || step * Math.sign(heading.arc) < -3) {
        heading = { angle, start: now, last: now, arc: 0 }
        return
      }
      heading.angle = angle
      heading.last = now
      heading.arc += step
      if (now - heading.start >= 100 && Math.abs(heading.arc) >= 46) {
        heading = null
        cue('spin')
      }
    }
    function leanFromGravity(x, y, z, angles) {
      const angle = screenAngle()
      const side = x * Math.cos(angle) + y * Math.sin(angle)
      const up = y * Math.cos(angle) - x * Math.sin(angle)
      const pitch = Math.atan2(up,z) / rad
      const now = performance.now()
      if (baseline?.angle !== angle || now < calibrateUntil) {
        if (baseline && baseline.angle !== angle) {
          gyro.reset()
          motionBlockedUntil = calibrateUntil = now+720
          if (playful) cue('look-around')
        }
        baseline = { angle, side, pitch }
        heading = null
        upright = undefined
        flat = false
      }
      let offset = side - baseline.side
      // At a steep reading angle even a large turn can leave gravity unchanged.
      // As in Book 1, compare screen normals in the original device frame. Paired
      // alpha/gamma jumps cancel out when the phone passes through vertical.
      if (!angles || Math.abs(z) >= .72) upright = undefined
      else {
        upright ??= angles
        const turn = angles.alpha - upright.alpha
        const nx = Math.sin(angles.g), ny = -Math.sin(angles.b) * Math.cos(angles.g)
        const rx = nx * Math.cos(turn) - ny * Math.sin(turn)
        const ry = nx * Math.sin(turn) + ny * Math.cos(turn)
        const rz = z * Math.cos(upright.b) - ry * Math.sin(upright.b)
        const right = rx * Math.cos(upright.g) - rz * Math.sin(upright.g)
        const down = -ry * Math.cos(upright.b) - z * Math.sin(upright.b)
        const across = right * Math.cos(angle) + down * Math.sin(angle)
        if (Math.abs(across) > Math.abs(offset) && (Math.abs(offset) < .05 || across * offset > 0)) {
          offset += (across - offset) * Math.min(1, (.72 - Math.abs(z)) / .42)
        }
      }
      if (playful) {
        // On an upright phone the side reading is wheel roll, and while
        // screen-up it is lateral tilt. The gyro supplies the missing axis.
        const lateral = Math.asin(Math.max(-1, Math.min(1, offset))) / rad
        const uprightWeight = Math.min(1, Math.max(0,(Math.abs(up)-.35)/.50))
        const relativePitch = ((pitch - baseline.pitch + 540) % 360)-180
        anchor = {x:lateral*(1-.55*uprightWeight), y:relativePitch, z:lateral*uprightWeight}
      }
      // Feed the joints directly on orientation-only phones too. Never
      // rotate the launcher, the contact shadow or the shoes as a unit.
      const lean = Math.sign(offset) * Math.min(10, Math.max(0, Math.abs(offset) - .05) * 52)
      if (playful && canRespond() && now>=motionBlockedUntil && up>-.75 && z>-.75) {
        const unit = v=>Math.sign(v)*Math.min(1, Math.max(0,Math.abs(v)-2)/28)
        figure.amrTilt={roll:unit(anchor.x),pitch:unit(anchor.y),yaw:unit(anchor.z),at:now}
      } else figure.amrTilt=null
      const value = Math.round(lean)
      if (figure.dataset && value !== lastLean) {
        if (Math.abs(lean) >= 5) figure.dataset.lean = lean < 0 ? 'left' : 'right'
        else if (Math.abs(lean) < 3) delete figure.dataset.lean
      }
      lastLean = value
      if (playful) playTurn(angles, Math.min(y, up), z)
      if (up < -.75 || z < -.75) flat = false
      else if (z > .94) flat = true
      if (flat && up > .68) {
        flat = false
        calibrateUntil = motionBlockedUntil = now+580
        gyro.reset()
        figure.amrGyro=null
        cue('pickup')
      }
    }
    function tilt({alpha, beta, gamma}) {
      if (!Number.isFinite(beta) || !Number.isFinite(gamma)) return
      const b = beta * rad, g = gamma * rad
      const x = Math.sin(g) * Math.cos(b), y = Math.sin(b), z = Math.cos(g) * Math.cos(b)
      orientation = {time:performance.now(), x, y, z, angle:screenAngle()}
      leanFromGravity(x, y, z, Number.isFinite(alpha) ? {alpha:alpha * rad, b, g} : undefined)
    }
    function move(event) {
      // Setup has already checked both permissions. A browser can advertise
      // orientation but send just one sample. Use valid gravity if updates stall.
      const now = performance.now()
      const gravity = event.accelerationIncludingGravity
      if (gravity && (!orientation || now - orientation.time >= 600)) {
        const {x, y, z} = gravity
        const length = Math.hypot(x, y, z)
        if (length > 8 && length < 11.5 && [x, y, z].every(Number.isFinite)) {
          const angle = screenAngle()
          const up = y * Math.cos(angle) + x * Math.sin(angle)
          gravitySign ??= Math.sign(Math.abs(z) > 3 ? z : up) || 1
          const scale = gravitySign / length
          const gx = -x * scale, gy = y * scale, gz = z * scale
          // A steady held turn can also stop orientation events. Preserve it
          // until a genuine change, then let gravity carry the same calibration.
          if (!orientation || orientation.angle !== angle ||
              Math.hypot(gx - orientation.x, gy - orientation.y, gz - orientation.z) > .05) {
            orientation = undefined
            leanFromGravity(gx, gy, gz)
          }
        }
      }
      // Rotation speed is independent of the gravity-based lean. A quiet
      // glance anticipates a larger gesture. Never compete with a pickup,
      // shake, face-down phone, orientation change or active interaction.
      if (playful && event.rotationRate && (Number.isFinite(event.rotationRate.alpha) ||
          Number.isFinite(event.rotationRate.beta) || Number.isFinite(event.rotationRate.gamma))) {
        if (now < motionBlockedUntil || !canRespond() || invertedSince!=null || faceDownSince!=null) {
          figure.amrGyro = null
          gyro.reset()
        } else {
          const next = gyro.sample(event.rotationRate,now,screenAngle()/rad,anchor)
          const {x,y,z} = gyro.pose
          if (gyro.active(now)) {
            const begin = figure.amrGyro!==anticipation
            anticipation.yaw=z
            anticipation.pitch=y
            anticipation.roll=x
            anticipation.at=now
            figure.amrGyro=anticipation
            if (begin) gesture('balance-start')
          } else figure.amrGyro=null
          if (next && !(flat && next.startsWith('pitch')) && now-lastGesture>=2300 &&
              !Array.from(peaks.values()).some(p=>now-p.time<240)) {
            gesture('gyro-'+next)
          }
        }
      }
      // Two quick reversals on one axis distinguish a shake from a single bump.
      for (const axis of ['x', 'y', 'z']) {
        const value = event.acceleration?.[axis] ?? event.accelerationIncludingGravity?.[axis]
        if (!Number.isFinite(value) || Math.abs(value) < 12) continue
        const peak = peaks.get(axis)
        if (!peak || now - peak.time > 360) peaks.set(axis, { value, time: now, count: 1 })
        else if (value * peak.value < 0 && now - peak.time > 45) {
          peaks.set(axis, { value, time: now, count: peak.count + 1 })
          if (peak.count >= 2) {
            peaks.clear()
            cue('shake')
            return
          }
        }
      }
    }
    window.addEventListener('deviceorientation', tilt, { passive: true })
    window.addEventListener('devicemotion', move, { passive: true })
    return () => {
      window.removeEventListener('deviceorientation', tilt)
      window.removeEventListener('devicemotion', move)
      figure.amrGyro = null
      gyro.reset()
      figure.amrTilt = null
      if (figure.dataset) delete figure.dataset.lean
    }
  }

  // With `directed`, the page decides what he reacts to (components/useCompanion.ts) and
  // he can be carried and walk along the bottom of the window. Without it he guesses.
  // One that `helps` stands in a picture that can be turned, and pushes along.
  function mount(host, {assets,site,inline=false,directed=false,helps=false,side:given='right'}) {
    mounted.get(host)?.destroy();
    const folder = new URL(assets, document.baseURI);
    const figure = document.createElement('span');
    const sprite = document.createElement('span');
    const shadow = document.createElement('span');
    figure.setAttribute('aria-hidden','true');
    figure.className = 'amr-figure';
    sprite.className = 'amr-sprite';
    figure.style.cssText = 'display:block;position:absolute;inset:0;pointer-events:none;user-select:none';
    sprite.style.cssText = 'position:absolute;display:block;bottom:0;left:50%;height:100%;width:auto;aspect-ratio:3/4;transform:translateX(-50%);filter:drop-shadow(0 1px 1px #24191233)';
    shadow.style.cssText = 'position:absolute;inset:auto 14% 0;height:6%;background:radial-gradient(ellipse,#25150448,transparent 72%)';
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    figure.append(shadow,sprite);
    host.append(figure);
    const abort = new AbortController();
    const opts = {signal: abort.signal, passive:true};
    if (!libraries.has(folder.href)) libraries.set(folder.href,{cache:new Map(),users:0});
    const library=libraries.get(folder.href);
    library.users++;
    const {cache}=library;
    const cells = new Map();
    let rig, rigPending, frame, pose, beatTimer, sleepTimer, scrollTimer, selectionTimer, gazeTimer;
    let pendingReaction, gazeImage, detail, sketchTimer;
    let portrait, portraitSurface, fallbackTimer;
    const speechMotion = name => name==='say-point' && side==='left' ? 'say-point-right' : name;
    let joints, puppet, stage, facing=1, looked={at:-Infinity}; // live.js, his figure made with it, and the canvas of it.
    function clearDetail() {
      clearTimeout(sketchTimer);
      detail?.remove();
      detail=undefined;
    }
    // `lent` is the tool he is in, for as long as he is out of it to work at something (`from` in work).
    let sequence=0, visible=false, open=false, away=false, lent=null, disposed=false, hold, releaseUntil=0, nextGaze=0;
    let stopSensors, hoverTimer, hoverZone, trailingGaze, pendingPoint;
    let lastContact = '', lastRelease = -Infinity, nextHover = 0, contactIndex = 0;
    let nextAmbient=0, lastScroll=-Infinity, gazeSlot=4, offline=!navigator.onLine;
    let side = directed && saved('localStorage',sideKey)==='left' ? 'left' : given;
    let mood=null; // What he goes back to instead of resting.
    const lasting=new Set();
    let lip, lipTimer, narration;
    let moving=false, trip=0, stride, after=null, drag=null, home=side, homeTimer;
    let onward=null, gone=null, wind, windTimer, asked=-Infinity;
    if (directed) {
      host.dataset.side=side;
      // Sideways he can be carried. Up and down still scrolls the page.
      host.style.touchAction='pan-y pinch-zoom';
    }
    const live = () => !disposed && !open && (!away || !!lent) && visible && !document.hidden && host.isConnected;
    const reading = () => /\/(?:p\/|books(?:\.html)?\/?$)/.test(location.pathname);
    const calm = (allowedField=null) => live() && !quiet() && !hold && !inline && performance.now()-lastScroll>480 &&
      !Array.from(document.querySelectorAll('dialog[open], [aria-modal="true"]:not([hidden]):not([aria-hidden=true])'))
        .some(el=>el.getClientRects().length && getComputedStyle(el).visibility==='visible') &&
      (document.activeElement===allowedField || !document.activeElement?.matches('input,textarea,select,[contenteditable=true]'));
    const available = () => !pose || pose==='rest' || pose==='gaze' || pose==='blink' || pose==='aim' ||
      pose===mood && mood!=='headphones' && mood!=='offline';
    const balancing = () => !inline && !!stopSensors && !quiet();
    const tracking = () => figure.amrGyro && performance.now()-figure.amrGyro.at<450;
    // The greeting may still be downloading when the visitor looks around.
    // Let a fresh glance replace that greeting, never an intentional gesture.
    let greetingSequence = -1;
    const canLook = () => available() && pose!==mood || sequence===greetingSequence;
    const url = file => new URL(file+'.webp?v='+(['../amr-live/poster',film+'carry','life/errands'].includes(file)?'fb-portrait-15':'portrait-279'),folder).href;
    function load(file) {
      if (!cache.has(file)) {
        const image = new Image();
        const pending = new Promise(resolve => {
          image.onload = () => {
            image.onload=image.onerror=null;
            resolve(image);
          };
          image.onerror = () => {
            image.onload=image.onerror=null;
            cache.delete(file);
            resolve(null);
          };
        });
        image.src = url(file);
        cache.set(file,pending);
      }
      return cache.get(file);
    }
    function upgrade() {
      if (puppet || rig || rigPending || quiet() || !live()) return;
      rigPending = import(new URL('rig.js?v=gyro-5',folder).href).then(engine => {
        if (disposed) return;
        rig = engine;
        if (live() && frame) render(frame);
      }).catch(() => { rigPending = undefined; }); // the sheet is independently usable
    }
    // All figures on the page share the pictures and one drawing surface.
    async function loadFigure() {
      if (quiet() || !live()) return;
      if (puppet) { puppet.run(!quiet()); return; }
      library.living ||= import(new URL('../amr-live/live.js?v=fb-portrait-15',folder).href)
        .then(async engine => await engine.open() && engine).catch(() => null).then(engine => { library.settled=true; return engine; });
      const engine = await library.living;
      if (disposed || puppet || quiet()) return;
      if (!engine) await loadPortrait();
      else {
        joints=engine;
        stage=document.createElement('canvas');
        stage.setAttribute('aria-hidden','true');
        // live.js makes it larger while he needs room, as under an umbrella.
        stage.style.cssText='position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none';
        // The tilt of a phone moves him while it lasts.
        puppet=engine.create(stage,()=>{
          const now=performance.now(),turn=figure.amrGyro ?? figure.amrTilt;
          return turn && now-turn.at<900 ? turn : null;
        });
      }
      if (!live()) return;
      puppet?.run(!quiet());
      const next=pose; pose=undefined;
      play(next && next!=='gaze' ? next : 'rest');
    }
    const waiting = () => !puppet && !library.settled;
    const living = name => !!puppet && (name==='walk' || !filmed(name) && joints.supports(name));
    // He stands there from the first moment, in one small picture, until he can move.
    async function wait() {
      if (sprite.firstChild && (!quiet() || sprite.dataset.art==='poster')) return;
      const image=await load('../amr-live/poster');
      if (image && !disposed && (quiet() || (!puppet && !sprite.firstChild))) {
        if (quiet()) {
          sprite.replaceChildren();
          sprite.style.transform='translateX(-50%)';
          sprite.dataset.pose=figure.dataset.pose='rest';
        }
        drawStill(image,0,1,1);
        sprite.dataset.art='poster';
      }
    }
    /** Puts his canvas on the page, as sharp as the screen can show it. */
    function step() {
      const height=Math.min(768,Math.max(256,Math.round((sprite.clientHeight || 132)*Math.min(3,devicePixelRatio || 1))));
      puppet.size(height);
      if (stage.parentElement!==sprite) {
        stillCanvas=undefined;
        sprite.style.background='';
        sprite.replaceChildren(stage);
      }
      sprite.dataset.art='live';
    }
    // The launcher and the chat share one lazy module and decoded atlas cache.
    // The original gaze sheet can paint immediately, even if this import fails.
    async function loadPortrait() {
      if (portrait || navigator.connection?.saveData || !live()) return;
      library.art ||= import(new URL('../amr-279/renderer.js?v=live-8',folder).href).catch(() => null);
      const api = await library.art;
      if (!api?.supports || !api.paint || !api.timing || disposed || navigator.connection?.saveData) return;
      portrait = api;
      if (live() && frame && pose===frame.name) render(frame);
    }
    const supported = name => !filmed(name) && !navigator.connection?.saveData && portrait?.supports(name);
    // Preserve the familiar first few responses. Repeating the label gesture
    // or its keyboard equivalent can then reach the full portrait collection.
    function responses(zone) {
      const options = sequences[zone];
      if (zone==='label' && puppet) return options.concat(joints.gallery);
      return zone==='label' && supported('rest') && portrait.gallery
        ? options.concat(portrait.gallery) : options;
    }
    function preload(name) {
      if (name.startsWith('with-')) load(film+'things/'+name.slice(5));
      if (puppet && joints.played(name)) joints.prepare(speechMotion(name));
      if (waiting() || living(name)) return;
      if (supported(name)) portrait.prepare?.({name,inline});
      else if (Object.hasOwn(clips,name)) load(clips[name][0]);
    }
    function drawPortrait(state,cell,mirror) {
      if (!supported(state.name)) return false;
      if (!portraitSurface) {
        const canvas=document.createElement('canvas');
        canvas.width=192; canvas.height=256;
        canvas.className='amr-registration';
        canvas.setAttribute('aria-hidden','true');
        canvas.style.cssText='display:block;width:100%;height:100%;pointer-events:none';
        portraitSurface={canvas,g:canvas.getContext('2d',{willReadFrequently:true})};
      }
      const {canvas,g}=portraitSurface;
      if (!g) return false;
      const {name,slot,beat,timing,file}=state;
      const id=sequence;
      const redraw=()=>{
        if (live() && id===sequence && frame===state && pose===name) render(state);
      };
      if (!portrait.paint(canvas,{name,slot,beat,timing,file,quiet:quiet(),inline},redraw)) return false;
      rig?.AmrProportions.clear(sprite);
      if (stillCanvas) { stillCanvas.remove(); stillCanvas=undefined; }
      if (canvas.parentElement!==sprite) sprite.replaceChildren(canvas);
      sprite.style.background='';
      sprite.dataset.registration='true';
      sprite.dataset.art='279';
      if (rig) {
        // Only the native clips have measured joints. Standalone
        // poses use their own silhouette without applying a different pose's mesh.
        const skeleton = namedPose.test(name) ? null : rig.AmrSkeleton.bind(cell,quiet());
        rig.AmrSkeleton.draw(sprite,skeleton,portraitSurface,name,
          {timing,phase:name==='caution'?'invalid':undefined},beat,mirror);
      }
      return true;
    }
    // Reuse the decoded image while the motion engine is loading or disabled.
    // A CSS background can start another transfer on a cold or uncached page.
    let stillCanvas;
    function drawStill(image,slot,cols,rows) {
      const width=image.naturalWidth/cols, height=image.naturalHeight/rows;
      if (!width || !height) return false;
      stillCanvas ||= document.createElement('canvas');
      stillCanvas.width=192; stillCanvas.height=256;
      const context=stillCanvas.getContext('2d');
      if (!context) return false;
      context.drawImage(image,slot%cols*width,Math.floor(slot/cols)*height,width,height,0,0,192,256);
      if (stillCanvas.parentElement!==sprite) {
        stillCanvas.style.cssText='display:block;width:100%;height:100%;pointer-events:none';
        sprite.append(stillCanvas);
      }
      return true;
    }
    function render(state) {
      const {file,slot,name,image,beat,timing}=state;
      const cols = file==='amr-gaze' ? 3 : file.startsWith('scenes/') ? 2 : 4;
      const rows = file==='amr-gaze' ? 3 : file==='amr-character' ? 4 : 2;
      const position = (slot%cols*100/(cols-1))+'% '+(Math.floor(slot/cols)*100/(rows-1))+'%';
      const key = file+':'+slot;
      if (!cells.has(key)) cells.set(key,{file,index:slot,cols,position});
      const cell = cells.get(key);
      sprite.dataset.frame = key;
      sprite.dataset.pose = figure.dataset.pose = name;
      // Of his sheets those that look at the page are drawn for the right side. His own body turns to it by itself.
      const onSheet = file!=='live' || (state.take && !drawnSpeech.includes(name));
      // He walks and hops to the left in the drawings, and he speaks to the right.
      const mirror = out?.pose===name ? out.way<0 : name==='walk' ? heading<0 && !puppet : ['am-walk','am-leap'].includes(name) ? heading>0 : name==='am-talk' ? side!=='left' : side==='left' && (puppet ? sided.has(name) && onSheet : inline || sided.has(name));
      if (puppet && facing!==(mirror?-1:1)) puppet.flip();
      sprite.style.transform = 'translateX(-50%)'+(mirror?' scaleX(-1)':'');
      if (file!=='live') present(name,mirror,slot);
      if (facing!==(facing=mirror?-1:1) && performance.now()-looked.at<2500) lookAt(looked.x,looked.y);
      if (file==='live') {
        step();
        puppet.leftward(name==='walk' && heading<0);
        puppet.toward(side==='left');
        puppet.show(state.motion ?? name,slot,{still:quiet(),take:state.take});
        present(name,mirror,slot);
        if (hold?.active && hold.name===name) hold.painted=true;
        return true;
      }
      if (puppet && image) {
        step();
        const width=image.naturalWidth/4, rowsHere=Math.round(image.naturalHeight/(width*4/3));
        puppet.picture(image,[slot%4*width,Math.floor(slot/4)*image.naturalHeight/rowsHere,width,image.naturalHeight/rowsHere],
          {fade:Math.min(.5,timing[beat]/2200),still:quiet()});
        return true;
      }
      try {
        if (drawPortrait(state,cell,mirror)) {
          clearTimeout(fallbackTimer);
          fallbackTimer=undefined;
          if (hold?.active && hold.name===name) hold.painted=true;
          return true;
        }
      } catch {
        // A missing section or unsupported canvas must not break the launcher.
        portrait=null;
      }
      if (!image) return false;
      delete sprite.dataset.art;
      portraitSurface?.canvas.remove();
      let surface;
      if (rig) {
        const {AmrProportions,AmrSkeleton} = rig;
        try {
          surface = AmrProportions.draw(sprite,cell,image,beat,true);
          if (surface) surface.canvas.style.cssText='display:block;width:100%;height:100%;pointer-events:none';
          const skeleton = AmrSkeleton.bind(cell,quiet());
          AmrSkeleton.draw(sprite,skeleton,surface,name,{timing,phase:name==='caution'?'invalid':undefined},beat,mirror);
        } catch {
          AmrSkeleton.clear(sprite);
          AmrProportions.clear(sprite);
          surface = null;
        }
      }
      if (surface && stillCanvas) {stillCanvas.remove();stillCanvas=undefined;}
      sprite.style.background = surface || drawStill(image,slot,cols,rows) ? '' :
        'url("'+image.src+'") '+position+' / '+cols*100+'% '+rows*100+'% no-repeat';
      return true;
    }
    let held;
    // What he shows is a picture of its own beside him, so that it turns at its own speed.
    function present(name,mirror,beat) {
      const thing=name.startsWith('with-') ? name.slice(5) : '', palm=thing && puppet && !quiet() ? puppet.palm(beat) : null;
      // It goes along with his hand.
      const follow=float=>{
        const [x,y]=palm?.place ?? [24,100];
        float.style.transition='transform '+(palm?.time ?? 0)+'ms cubic-bezier(.35,.1,.65,.9)';
        float.style.transform='translate('+(x-24)*(mirror?-1:1)/.6912+'%,'+(y-100)/.6912+'%)';
      };
      if (held?.thing===thing && held.mirror===mirror) { if (thing) follow(held.float); return; }
      if (held) {
        const {stage}=held;
        held=undefined;
        if (!quiet()) stage.animate?.([{opacity:1},{opacity:0}],{duration:150,fill:'forwards'});
        setTimeout(()=>stage.remove(),quiet()?0:150);
      }
      if (!thing) return;
      const stage=document.createElement('span'),float=document.createElement('span'),picture=document.createElement('span');
      stage.style.cssText='position:absolute;left:50%;bottom:0;translate:-50% 0;height:100%;aspect-ratio:3/4;pointer-events:none';
      // Over the palm of the open hand, which is at (24, 100) of the 192 × 256 stage.
      float.style.cssText='position:absolute;width:36%;aspect-ratio:1;top:12.5%;left:'+(mirror?68.5:-4.5)+'%';
      picture.style.cssText='position:absolute;inset:0;background:0 0/400% 300% no-repeat;filter:drop-shadow(0 2px 2px #061e1e55)';
      float.append(picture);
      stage.append(float);
      follow(float);
      const mine=held={thing,mirror,stage,float};
      // It appears once his hand is there. He is only about to hold it out.
      let due=0;
      queueMicrotask(()=>{ due=performance.now()+(palm ? puppet.reach() : 0); });
      load(film+'things/'+thing).then(image=>{
        if (!image || held!==mine || disposed) return;
        picture.style.backgroundImage='url("'+image.src+'")';
        figure.append(stage);
        if (quiet() || !picture.animate) return;
        picture.animate(Array.from({length:13},(_,i)=>({backgroundPosition:i%4*100/3+'% '+(Math.floor(i/4)%3)*50+'%',easing:'steps(1)'})),{duration:1900,iterations:Infinity});
        float.animate([{translate:'0 0'},{translate:'0 -7%'},{translate:'0 0'}],{duration:2600,iterations:Infinity,easing:'ease-in-out'});
        stage.animate([{opacity:0,scale:'.4'},{opacity:1,scale:'1.06',offset:.7},{opacity:1,scale:'1'}],{duration:380,delay:Math.max(0,due-performance.now()),fill:'backwards',easing:'ease-out'});
        stage.style.transformOrigin=palm ? palm.place[0]/1.92+'% '+(palm.place[1]+14)/2.56+'%' : (mirror?87:13)+'% 40%';
      });
    }
    function idle() {
      clearTimeout(sleepTimer);
      if (puppet || quiet() || !live()) return;
      sleepTimer=setTimeout(() => {
        if (!live()) return;
        if (available() && (inline || calm())) react('blink');
        else idle();
      }, 5100+Math.random()*4400);
    }
    // Settle back on the neutral face before borrowing one painted eyelid
    // for a wink. A new press, look, scroll or dialog takes priority.
    async function finishBird(id) {
      await play('rest');
      if (sequence!==id+1 || !calm()) return;
      if (!puppet && (!rig || sprite.dataset.skeleton!=='active' ||
          sprite.querySelector('canvas')?.width!==192)) return;
      const settled=performance.now();
      beatTimer=setTimeout(()=>{
        if (sequence===id+1 && calm() && looked.at<=settled &&
            (puppet ? joints.ready('wink') : cache.has('amr-character'))) react('wink');
      },180);
    }
    /** What he does once he is on his feet, and whether the sheets he always needs were asked for. */
    let rising='', stocked=false, eloquent=false;
    // What he does now with drawings that follow one another, how far he is, and what waits for its end (moves.js).
    let scene=null, opening;
    /** What he does only because nothing happens. It gives way to whatever happens. */
    const idling=new Set(['am-shift','am-rock','am-yawn']), idles = () => !!scene && !scene.then && idling.has(scene.name);
    /** Whether he is in the middle of something that he does not leave for what nobody asked for. */
    const tied = () => !!scene && joints.busy(scene.name) && !windy.has(scene.name);
    /** He is about to go somewhere. Whatever he does he brings to its end first, which takes less than half a second. */
    function thenGo(go) {
      if (!scene || scene.id!==sequence || !frame || drag || quiet() || !live()) return false;
      moving=true;
      Object.assign(scene,{over:true,hurry:true,then:null,done:()=>{ moving=false; go(); }});
      scene.go();
      return true;
    }
    /** Begins a movement at another picture than the first, or with something that is known about it already. */
    function begins(name,more) { opening=more; play(name); }
    /**
     * Something else shall begin. He gets out of what he does through its own pictures, so that he never jumps from
     * one pose into another, and only what is urgent cuts it short. Tells whether the other can begin now.
     */
    function givesWay(name,slotOverride) {
      if (!scene || scene.id!==sequence || !frame || quiet() || hold || drag || urgent.has(name)) return true;
      if (scene.name===name || scene.pose===name || visitorArt[name]===scene.name) {
        if (!scene.sent) scene.over=scene.hurry=false;
        // Something else may have waited for its end already.
        pose=scene.pose;
        scene.again=true;
        scene.then=null;
        return false;
      }
      // Without a connection there is nothing else for him to do.
      if (['gaze','blink','wink'].includes(name) || scene.pose==='offline' && !scene.over && lasting.has('offline')) return false;
      if (scene.name==='am-fall' && name==='am-gust') { opening={n:4}; return true; }
      scene.over=true;
      // At rest he has time to end it. Anything else is waiting for him.
      if (name!=='rest' || !joints.busy(scene.name)) {
        scene.hurry=true;
        scene.then=name==='rest' ? null : {name,slotOverride,opening};
        if (scene.then) pose=name;
        opening=undefined;
        scene.go();
      }
      return false;
    }
    async function play(name,slotOverride) {
      if (!live() || !givesWay(name,slotOverride)) return;
      const opens=opening, left=scene;
      opening=undefined; scene=null;
      // Nobody else would tell that he is not on his way any more.
      if (left?.done && moving) stopWalking();
      game?.give(); game=undefined;
      if (lamp?.name!==name) lamp?.now();
      let first=0, resumed=false;
      if (name==='rest' && mood && !quiet()) {
        name=mood;
        first=looping.get(mood);
        resumed=true;
      }
      if (name==='wink') {
        const face=puppet?.state();
        const forward=face ? face.shown==='attention' && face.cell===0 :
          frame?.file==='amr-gaze' && frame.slot===4 || frame?.file==='life/physical' && frame.slot===3;
        if (quiet() || !forward) return;
      }
      // To the side where the page is.
      if (name==='turned') name='turned-to';
      if (onward?.after!==name) onward=null;
      if (!onward && puppet && (name==='tell' || name==='climb')) onward={after:name,names:[afterwards[name]]};
      if (name!=='climb') raise(wind?.doing()===name ? joints.HEIGHTS[name] ?? 0 : 0);
      // He looks up from where he sits.
      if (name==='gaze' && puppet && seated.has(frame?.name)) return;
      // These two are for someone who sits.
      if (puppet && !seated.has(frame?.name)) name={turn:'leaf',chuckle:'laugh'}[name] ?? name;
      if (puppet && name!==narration && seated.has(frame?.name) && !seated.has(name) && !urgent.has(name) && !quiet() && !hold && !moving && joints.ready('standup')) {
        rising=name;
        name='standup';
      } else if (name!=='standup') rising='';
      const balance = name==='rest' && balancing();
      const explicit=namedPose.test(name);
      let [file,order,timing,still] = balance ? ['life/physical','3',[],3] :
        name==='gaze' || explicit ? clips.rest : clips[name] ?? clips.rest; // Many are only known to his moving figure.
      const id = ++sequence;
      clearDetail();
      pose = name;
      if (waiting() || quiet()) { wait(); return; }
      // Preserve the logical mood (pose) so listening and reading can be stopped.
      const ongoing = name===mood && ['headphones','host','company','offline'].includes(name);
      if (puppet && !slow() && !hold && !moving && !onward && slotOverride===undefined &&
          Object.hasOwn(visitorArt,name)) name=artFor(name);
      const visitor=Object.hasOwn(visitorFallback,name);
      if (visitor && !puppet) return play(visitorFallback[name]);
      if (!puppet && Object.hasOwn(alike,name)) return play(alike[name]);
      if (name==='rest' && directed && puppet && !stocked && !quiet() && !/2g|3g/.test(navigator.connection?.effectiveType) && onStage()) {
        stocked=true;
        // On a phone he is often gone again soon, because an article has a small one of him beside the text.
        setTimeout(()=>{
          if (disposed) return;
          if (onStage()) whenIdle(async()=>{ if (disposed) return; await joints.turnHeads(); if (disposed) return;
            // In the chat he will soon have something to say.
            if (inline && !slow()) { eloquent=true; await joints.turnFaces(); if (!disposed) joints.fetchAhead([...speech.map(speechMotion),...sheets]); }
            else {
              joints.fetchAhead(sheets);
              if (slow()) return;
              joints.turnFaces();
              // What he does while nothing happens, and what cannot be asked for once the connection is gone.
              joints.fetchAhead(matchMedia('(hover: hover)').matches ? waits : waits.slice(0,1));
              if (innerWidth>=760) setTimeout(function cable() { whenIdle(async()=>{ if (!disposed && !slow() && !await joints.prepare('am-cable')) setTimeout(cable,30000); }); },28000);
            } });
          else stocked=false;
        },innerWidth<600?6000:0);
      }
      if (puppet && !quiet() && speaks(name) && !eloquent && !slow()) {
        eloquent=true;
        whenIdle(()=>{ if (!disposed) joints.fetchAhead(speech.map(speechMotion)); });
      }
      // An article's audio is already running. Use the matching native poses
      // immediately so no prerendered gesture masks the narrator's words.
      const clocked = name===narration;
      const motion = clocked ? name : speechMotion(name);
      if (puppet && !quiet() && clocked) {
        joints.prepare(motion,{take:false});
      } else if (puppet && !quiet() && joints.played(motion) && !joints.ready(motion)) {
        // His drawn sheet for this is still on its way. Without it he does something alike with what is here.
        await Promise.race([joints.prepare(motion),new Promise(done=>setTimeout(done,visitor || drawnSpeech.includes(name) ? 2400 : PATIENCE))]);
        if (id!==sequence || !live()) return;
        // Avoid switching his face while waiting for a slow or unavailable sheet.
        if (visitor && !joints.ready(name)) {
          if (ongoing) return play('gaze');
          return play('rest');
        }
      }
      // The address was written while he fetched his hands. Nobody would tell him to look again.
      if (name==='am-peek' && !document.activeElement?.matches?.(ADDRESS)) return play('rest');
      const act = living(name) ? joints.timing(motion,{take:!clocked}) : null;
      if (act) {
        file='live'; timing=act.times; order=timing.map((_,i)=>i); still=act.hold;
        if (resumed) first=Math.max(0,act.loop);
        if (visitor && ongoing && name.startsWith('fb-')) {
          // Keep the book, microphone or headphones in place between replies.
          timing=timing.slice(0,16);
          order=order.slice(0,16);
          timing[15]=2400;
          act.loop=10;
        }
        // Someone who stood up in between sits down again, and someone who sits does not.
        if (act.take && name==='company') first=seated.has(frame?.name) ? act.loop : 0;
        // Drawings that follow one another go on by the rules of moves.js, always from their beginning.
        if (act.take && slotOverride===undefined && /^(?:am|fb)-/.test(name)) {
          scene=joints.begin(name,{last:order.length,key:lastKey,...opens,id,pose,go:()=>{}});
          first=scene.n-1;
        }
      } else if (puppet && name==='carried') { order='02'; timing=[420,2000]; } // The rest is his weight.
      else if (puppet && name==='land') { order='56'; timing=[170,230]; }
      const again = act ? act.loop : looping.has(name) ? looping.get(name) : -1;
      clearTimeout(beatTimer);
      clearTimeout(sleepTimer);
      clearTimeout(fallbackTimer);
      fallbackTimer=undefined;
      if (explicit && !act) {
        if (puppet) return play('rest');
        if (!portrait) await loadPortrait();
        if (id!==sequence || !live()) return;
        if (!supported(name)) return play('rest');
        const steps=portrait.timing(name);
        timing=steps?.length ? steps : [1600];
        order=Array(timing.length).fill(4);
      }
      const usePortrait = !!act || supported(name);
      const contact = hold?.active && hold.name===name ? hold : null;
      if (contact) contact.freeze=act ? act.hold : clips[name]?.[3] ?? -1;
      if (!usePortrait && name.startsWith('gyro-') && !cache.has(file) && gazeImage) {
        const slot=name.endsWith('left')?3:name.endsWith('right')?5:
          name.endsWith('forward')?7:name.endsWith('back')?1:4;
        frame={file:'amr-gaze',slot,name:'gaze',image:gazeImage,beat:0,timing:[]};
        render(frame);
        // A late response must not surprise someone who's stopped moving.
        beatTimer=setTimeout(()=>{ if (id===sequence && live()) react('rest'); },1450);
      }
      // While a new chat gesture downloads, already loaded eyes acknowledge
      // typing or thinking. A newer action owns the next frame immediately.
      if (!usePortrait && inline && !quiet() && gazeImage && !available()) {
        if (!cache.has(file)) {
          const slot=name==='write'?7:name==='think'?0:4;
          frame={file:'amr-gaze',slot,name:'gaze',image:gazeImage,beat:0,timing:[]};
          render(frame);
        }
        // A preloaded sheet can still be pending. Clear the timer at the
        // first paint, cancellation, unmount or change of question.
        sketchTimer=setTimeout(()=>{
          if (sequence!==id || !live() || quiet()) return;
          frame={file:'amr-gaze',slot:2,name:'gaze',image:gazeImage,beat:0,timing:[]};
          render(frame);
          detail=drawDetail(figure,name,'waiting');
        },320);
      }
      // A slow first download should still acknowledge the finger immediately.
      // Use a glance from the resting atlas until the hand gesture is ready.
      if (contact && gazeImage && !usePortrait) {
        contact.glance = setTimeout(() => {
          if (hold!==contact || id!==sequence || !live()) return;
          frame={file:'amr-gaze',slot:contact.slot,name:'gaze',image:gazeImage,beat:0,timing:[]};
          render(frame);
        },45);
      }
      let image = act ? null : usePortrait ? (file==='amr-gaze' ? gazeImage : null) : await load(file);
      if (!image && !usePortrait && balance && id===sequence) {
        [file,order,timing,still] = clips.rest;
        image = await load(file);
      }
      // The older CDN path can be unavailable while the new module is cold.
      if (!image && !act && !portrait && !puppet && id===sequence) await loadPortrait();
      if (id===sequence && name.startsWith('gyro-')) clearTimeout(beatTimer);
      if (contact) clearTimeout(contact.glance);
      if (!live()) return;
      if (id!==sequence) {
        // A greeting or fast first message may overtake the initial loading
        // frame. Show the neutral pose while its replacement is in flight.
        if (!frame && image && file==='amr-gaze') {
          gazeImage=image;
          sprite.textContent='';
          frame={file,slot:pose==='write'?7:4,name:'rest',image,beat:0,timing:[]};
          render(frame);
          upgrade();
        }
        return;
      }
      if (!image && !act && !supported(name)) {
        if (name!=='rest') return play('rest');
        // An offline first load must still leave a keyboard/touch chat control.
        if (!frame) {
          sprite.textContent='Amr';
          sprite.style.font='bold 14px/1.5 system-ui';
          sprite.style.textAlign='center';
        }
        return;
      }
      if (file==='amr-gaze' && image) gazeImage=image;
      if (name==='bird' && !quiet()) {
        if (puppet && !slow()) joints.prepare('wink');
        else if (rig) load('amr-character');
      }
      if (contact && image) contact.painted=true;
      if (!frame) sprite.textContent='';
      // Give the new sheet a head start. If it stalls, paint the current beat
      // from the old sheet without restarting the pose or overtaking a new one.
      async function fallback() {
        if (sequence!==id || !live()) return;
        image=await load(file);
        if (sequence!==id || !live()) return;
        if (!image) {
          if (name!=='rest') return play('rest');
          if (!sprite.firstChild) sprite.textContent='Amr';
          return;
        }
        if (file==='amr-gaze') gazeImage=image;
        frame.image=image;
        render(frame);
        if (contact) contact.painted=true;
      }
      function paint(beat) {
        if (!live() || sequence!==id) return;
        const slot = slotOverride ?? (quiet() ? still : Number(order[beat]));
        frame={file,slot,name,motion,image,beat,timing,take:!!act?.take};
        if (!render(frame) && fallbackTimer===undefined) {
          fallbackTimer=setTimeout(fallback,300);
        }
        if (act?.take && name==='climb' && beat===1) raise(perch,true);
        if (act?.take && name==='paper-plane' && beat===6 && !quiet()) launch();
        const rotation=name.startsWith('gyro-');
        // The letters of his sleep rise while he breathes out.
        if (scene?.name==='am-sleep' && scene.n>18 && scene.n<25) {
          if (scene.n===19) { clearDetail(); detail=drawDetail(figure,'doze',2,0,1290); }
        } else if (!rotation || !beat) {
          clearDetail();
          if (!quiet() && !figure.hasAttribute('data-scrolling') && (!act || name==='bird' || name==='doze')) {
            detail=drawDetail(figure,name,slot,beat,rotation?timing.reduce((a,b)=>a+b,0):timing[beat]);
          }
        }
        upgrade();
        if (name==='rest' || name==='gaze') {idle();return;}
        if (scene) staged(scene);
        if (hold?.active && hold.name===name && slot===hold.freeze && beat+1<order.length) {
          hold.resume=()=>paint(beat+1);
          if (scene) scene.n=beat+1;
          return;
        }
        beatTimer=setTimeout(() => {
          if (id!==sequence || !live()) return;
          if (scene && !quiet()) { follow(); return; }
          // In his corner he shows something once, and then only for as long as he talks about it.
          const shown=directed && !clocked && lip===undefined && speaks(name), repeats=again>=0 && !shown;
          if (!quiet() && beat+1<order.length) paint(beat+1);
          else if (!quiet() && repeats && !act?.take && puppet && joints.ready(motion)) play(name);
          else if (!quiet() && repeats) paint(again);
          // What he holds stays up while he talks about it.
          else if (!quiet() && lip!==undefined && speaks(name)) paint(0);
          else if (name==='bird' && !onward && !quiet()) finishBird(id);
          else if (onward && !quiet()) {
            const [next,...more]=onward.names;
            onward=more.length ? {after:next,names:more} : null;
            play(next);
          }
          // Down again, he puts his jacket straight.
          else if (name==='land' && puppet && !quiet()) play('lapels');
          else if (name==='standup' && rising) play(rising);
          else play('rest');
        }, quiet()?1600:scene ? joints.lasting(scene,timing[beat]) : timing[beat]);
      }
      /** The next picture of a scene, or what comes after it. */
      function follow() {
        if (id!==sequence || !live() || !scene) return;
        clearTimeout(beatTimer);
        const next=joints.onward(scene);
        if (next===joints.WAIT) { beatTimer=setTimeout(follow,80); return; }
        if (next!==joints.OVER) { paint(next-1); return; }
        if (again>=0 && name.startsWith('fb-') && !scene.over) { scene.n=again+1; paint(again); return; }
        const {then,done}=scene;
        scene=null;
        if (then) { opening=then.opening; pose=undefined; play(then.name,then.slotOverride); }
        else if (done) done();
        else if (onward) {
          const [after,...more]=onward.names;
          onward=more.length ? {after,names:more} : null;
          play(after);
        } else play('rest');
      }
      if (scene) scene.go=follow;
      paint(quiet()?0:first);
    }
    function react(name,options) {
      if (Object.hasOwn(visitorFallback,name) && !quiet() && !slow() && !disposed && !drag && !moving && live() && waiting()) {
        // Arrival and early search can precede the 8 s idle download by several seconds.
        // play records the latest request; loadFigure replays just that one.
        play(name);
        wakeFigure();
        return;
      }
      if (Object.hasOwn(visitorFallback, name) && (!puppet || quiet() || slow() || !joints.supports(name))) name = visitorFallback[name];
      if (disposed || !(name==='turned' || Object.hasOwn(clips,name) || typeof name==='string' && namedPose.test(name) || living(name))) return;
      const previous=narration;
      narration=options?.narration && speaks(name) ? name : undefined;
      // Chat can update before the first intersection callback. Do not let
      // a scheduled greeting interrupt a reply or a listening gesture.
      if (inline && !visible && !open && !document.hidden) {
        pendingReaction=name;
        return;
      }
      if (drag) return;
      if (moving) { after=name; return; }
      if (live() && (name!==pose || name==='rest' || previous!==narration)) {
        if (inline) { clearTimeout(greetTimer); greeted=true; }
        clearTimeout(gazeTimer); clearTimeout(trailingGaze); trailingGaze=undefined;
        gazeSlot=4;
        play(name);
      }
    }

    // Not on a phone while its text is being read, where the page hides him.
    const onStage = () => live() && getComputedStyle(lent?.isConnected ? lent.parentElement : host).visibility!=='hidden';
    // A direct answer replaces what he is doing. Anything else waits for a quiet moment,
    // and is dropped if there is none. Tells whether he does it.
    function perform(name,direct,thrown) {
      if (Object.hasOwn(moods,name)) {
        settle(name);
        return true;
      }
      const ended=Object.keys(moods).find(key=>moods[key]===name);
      if (ended) {
        const doing=pose===ended;
        if (!lasting.delete(ended)) return false;
        mood=Object.keys(moods).find(key=>lasting.has(key)) ?? null;
        // He puts away what he has in his hands, or takes it off, in his own time.
        if (scene?.pose===ended) { scene.over=true; return true; }
        if (ended==='offline') {
          // To be back is always worth a movement, whatever he did in between.
          if (!onStage() || hold || drag || moving || !joints?.ready('am-cable')) return false;
          begins('am-cable',{n:16,over:true});
          return true;
        }
        // Nothing to take off or put away if something else came between.
        if (!doing || !onStage()) return false;
        react(Object.hasOwn(clips,name) && (name!=='standup' || seated.has(frame?.name))?name:'rest');
        return true;
      }
      if (name==='wake' && pose!=='doze') return false;
      // The page he reads is turned when a new part of the article begins.
      if (scene?.name==='am-read' && ['turn','chuckle'].includes(name)) { scene.page=name==='turn'; return true; }
      // The comment is on its way: one firm key, and he shuts his laptop.
      if (scene?.name==='am-type' && ['sent','fb-sent'].includes(name)) { scene.sent=true; return true; }
      // He is at work on the page. What the visitor asks for now he does as soon as he is home, and he comes at once if
      // nobody asked for what he is at.
      if ((out ? !out.inline : landing) && direct && onStage()) { after=name; if (out && (!out.direct || out.go)) hasten(); return true; }
      if (!onStage() || hold || drag || moving) return false;
      // What a title is about may take the place of his finger that points to it. Nobody asked for the rest.
      const instead=name.startsWith('am-') && /^fb-(?:point|present)/.test(pose ?? '');
      if (!direct && (!(available() || instead || idles() && !idling.has(name)) || !calm(document.activeElement))) return false;
      if (direct) asked=performance.now();
      if (thrown && toss(thrown)) return true;
      if (name==='climb' && !(puppet && joints.ready('climb') && !quiet() && (perch=ledge())>0)) {
        if (puppet && !slow()) joints.prepare('climb');
        name='look-around';
      }
      react(name);
      return true;
    }
    /** A place of his stage on the page, and how many pixels a unit has there. */
    function spot(u,v) {
      const r=sprite.getBoundingClientRect(),k=r.height/256;
      return [r.left+r.width/2+(u-96)*k*facing,r.top+v*k,k];
    }
    // What the site adds in the moment in which one of these pictures is seen.
    let game, lamp, nextTickle=0;
    function staged({name,n}) {
      scene.step?.(n);
      const {magic}=joints, at=(u,v,size,strong)=>{ const [x,y,k]=spot(u,v); magic.ring(x,y,size*k,strong); };
      switch (name+' '+n) {
        case 'am-high-five 10': at(55,80,62); break;
        case 'am-knock 13': case 'am-knock 15': at(59,106,26,.7); break;
        case 'am-knock 17': at(54,118,38); break;
        case 'am-tap 2': at(60,100,24,.6); break;
        case 'am-tap-right 7': at(132,100,24,.6); break;
        case 'am-pay 15': at(109,126,40,.8); break;
        case 'am-heels 12': { const [x,y,k]=spot(146,166); magic.confetti(x,y,230*k,spot(96,250)[1]); break; }
        case 'am-bow 18': { const [x,y,k]=spot(72,98); magic.heart(x,y,26*k); break; }
        case 'am-tear 18': { const [x,y,k]=spot(57,92); magic.sheet([x,y],dart.at ? [dart.x,dart.y] : [innerWidth/2,innerHeight/2],42*k); break; }
        case 'am-throw 19': launch([-14,78]); break;
        case 'am-catch 10': { const [x,y]=spot(95,106); game=magic.snatch(()=>dart); game.into(x,y); break; }
        case 'am-catch 21': { const [x,y]=spot(95,112); game?.out(x,y); game=undefined; break; }
        case 'am-lamp-on 7': case 'am-lamp-off 6': lamp?.now(); break;
        case 'am-ledge 6': raise(perch,true); break;
        case 'am-ledge 23': if (!sits()) scene.over=true; break;
        case 'am-ledge 28': raise(0,true); break;
        // After five rounds he needs a rest from it.
        case 'am-tickle 19': if (!scene.over) nextTickle=performance.now()+10000; break;
      }
      if (name==='am-ledge' && n<6 && height) raise(0,true);
    }
    /**
     * The page is about to become light or dark, and he has a lamp for that. Tells whether he uses it now:
     * then `change` is called in the picture in which he clicks, and in any case within a second.
     */
    function light(on,change) {
      const name=on ? 'am-lamp-on' : 'am-lamp-off';
      if (disposed || !puppet || quiet() || !onStage() || hold || drag || moving || seated.has(frame?.name) || !(scene ? !scene.then && scene.pose!=='offline' : available())) return false;
      if (!joints.ready(name)) { if (!slow()) joints.prepare(name); return false; }
      asked=performance.now();
      if (scene) scene.swift=true;
      begins(name,{n:2,swift:true});
      // Whatever becomes of him, the page gets its colours.
      const mine={name,now(){ clearTimeout(late); if (lamp===mine) lamp=undefined; change(); }}, late=setTimeout(mine.now,900);
      lamp=mine;
      return true;
    }

    /** How far he is above the ground, in hundredths of his height. */
    let height=0, floating, perch=0, nextClimb=0, peeked=false;
    function raise(next,firm=false) {
      if (next===height) return;
      const up=next>height;
      height=next;
      sprite.style.transition=firm?'translate .26s .1s cubic-bezier(.2,.7,.3,1)':up?'translate .55s cubic-bezier(.2,.75,.3,1)':'translate .2s cubic-bezier(.5,0,.9,.6)';
      sprite.style.translate=next?'0 -'+next+'%':'';
      host.style.setProperty('--amr-up',(next/100*sprite.offsetHeight).toFixed(0)+'px');
      shadow.style.transition='opacity .3s, scale .3s';
      shadow.style.opacity=next?.45:'';
      shadow.style.scale=next?'.7 1':'';
      floating?.cancel();
      floating=!next || firm ? null : sprite.animate?.([{translate:'0 0',rotate:'-1.5deg'},{translate:'0 -3%',rotate:'1.5deg'},{translate:'0 0',rotate:'-1.5deg'}],
        {duration:1700,iterations:Infinity,easing:'ease-in-out',composite:'add'});
    }
    /** How far he has to go up, in hundredths of his height, to hold on to the upper edge of what is behind him. 0 if there is nothing. */
    function ledge() {
      const r=sprite.getBoundingClientRect();
      return edge(r,r.top+r.height*joints.LEDGE,.06,.6,.14);
    }
    /** And how far to sit on such an edge beside him, or -1 if there is none at the height of a seat. */
    function seat() {
      const r=sprite.getBoundingClientRect();
      return edge(r,r.top+r.height*joints.SEAT/256,0,.3,.36,-1);
    }
    /** Whether there still is an edge under him while he sits. */
    function sits() {
      const r=sprite.getBoundingClientRect();
      return !Number.isNaN(edge(r,r.top+r.height*joints.SEAT/256,-.05,.05,.36,NaN));
    }
    /** The nearest upper edge that can be seen behind him, between these shares of his height above a line, and so wide. */
    function edge(r,reach,low,high,wide,best=0) {
      const middle=r.left+r.width/2;
      let least=Infinity;
      for (const it of document.querySelectorAll(ledges)) {
        const box=it.getBoundingClientRect(), up=reach-box.top;
        if (up<r.height*low || up>r.height*high || up>=least || box.top<8 || box.height<70 || box.left>middle-r.width*wide || box.right<middle+r.width*wide) continue;
        if (host.contains(it) || it.closest('dialog,[role=dialog]')) continue;
        // Only an edge that can be seen: of a picture, of a frame, or of a ground of its own.
        const look=getComputedStyle(it), above=it.parentElement && getComputedStyle(it.parentElement).backgroundColor;
        const seen=/^(?:IMG|CANVAS|VIDEO|IFRAME)$/.test(it.tagName) || parseFloat(look.borderTopWidth)>0 && !/, 0\)$|transparent/.test(look.borderTopColor) ||
          look.backgroundImage!=='none' || look.boxShadow!=='none' || !/, 0\)$|transparent/.test(look.backgroundColor) && look.backgroundColor!==above;
        if (!seen || look.visibility==='hidden' || +look.opacity<.5) continue;
        least=up; best=up/r.height*100;
      }
      return best;
    }
    /**
     * The page rests, and he may look over the edge of a card (components/errands/cards.ts listens and says so). This
     * takes turns with the two below and shares their pause, so they never come at the same time.
     */
    function tryPeek() {
      const now=performance.now();
      if (!puppet || now<nextClimb+(peeked ? 40000 : 0) || quiet() || reading() || !available() || hold || drag || moving || !onStage()) return false;
      if (host.dispatchEvent(new CustomEvent('amr:edge',{bubbles:true,cancelable:true}))) return false;
      nextClimb=now+70000; peeked=true;
      return true;
    }
    /** The page has come to a rest with an edge above his head. */
    function tryClimb() {
      const now=performance.now();
      if (!puppet || now<nextClimb || innerWidth<760 || quiet() || reading() || !available() || !calm(document.activeElement) || hold || drag || moving || !onStage() || pose===mood) return;
      if (!joints.ready('climb')) { if (!slow()) joints.prepare('climb'); return; }
      perch=ledge();
      if (!perch) return;
      nextClimb=now+70000; peeked=false;
      react('climb');
    }
    /** The page rests, and an edge beside him is as high as a seat. */
    function trySit() {
      const now=performance.now();
      if (!puppet || now<nextClimb || innerWidth<760 || quiet() || slow() || reading() || !available() || pose===mood || !calm(document.activeElement) || hold || drag || moving || !onStage()) return;
      const up=seat();
      if (up<0) return;
      if (!joints.ready('am-ledge')) { joints.prepare('am-ledge').then(ready=>{ if (ready && !disposed) climbTimer=setTimeout(trySit,400); }); return; }
      perch=up;
      nextClimb=now+70000; peeked=false;
      react('am-ledge');
    }
    /** The paper plane has left his hand and flies on over the page. */
    function launch([u,v]=[1.5,36.6]) {
      const r=sprite.getBoundingClientRect(), k=r.width/192, wide=38*k, way=facing<0?1:-1, at=[r.left+(facing<0?192-u:u)*k-wide/2,r.top+v*k-wide*.2];
      const plane=document.createElement('img');
      plane.src=new URL('plane.webp',joints.HERE).href; plane.alt=''; plane.setAttribute('aria-hidden','true');
      plane.style.cssText='position:fixed;left:0;top:0;z-index:1006;pointer-events:none;width:'+wide+'px;height:auto;filter:drop-shadow(0 6px 5px #0a1c1c33)';
      document.body.append(plane);
      const far=Math.min(innerWidth*.72,760), high=Math.min(at[1]-20,innerHeight*.5), turn=way>0?'-1 1':'1 1';
      const point=(x,y,rotate,scale)=>({translate:(at[0]+way*far*x)+'px '+(at[1]-high*y)+'px',rotate:-way*rotate+'deg',scale:turn.split(' ').map(v=>v*scale).join(' ')});
      plane.animate([{...point(0,0,4,1),easing:'cubic-bezier(.1,.6,.5,1)'},{...point(.42,.3,16,1.25),offset:.34,easing:'cubic-bezier(.4,0,.6,1)'},{...point(.7,.2,-9,1.1),offset:.6,easing:'cubic-bezier(.4,0,.7,1)'},
        {...point(.95,.62,22,.8),offset:.88},{...point(1.12,.9,28,.55),opacity:0}],{duration:2600,fill:'forwards'}).onfinish=()=>plane.remove();
      setTimeout(()=>plane.remove(),4000);
    }
    /** What was copied or taken along flies from the pointer into his hands. */
    function toss(kind) {
      if (!puppet || quiet() || !papers[kind] || !dart.at || seated.has(frame?.name) || !host.animate) return false;
      const r=sprite.getBoundingClientRect(), size=Math.max(20,r.height*.2), thing=document.createElement('span'), inner=document.createElement('span');
      const from=[dart.x-size/2,dart.y-size/2], to=[r.left+r.width*.485-size/2,r.top+r.height*.42-size/2];
      thing.setAttribute('aria-hidden','true');
      thing.style.cssText='position:fixed;left:0;top:0;z-index:1006;pointer-events:none;width:'+size+'px;height:'+size+'px';
      inner.style.cssText='display:block;width:100%;height:100%;filter:drop-shadow(0 2px 2px #0a1c1c66)';
      inner.innerHTML='<svg viewBox="0 0 32 32" width="100%" height="100%" stroke="#16383a" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">'+papers[kind]+'</svg>';
      thing.append(inner);
      document.body.append(thing);
      // Sideways it goes evenly. Up and down it is thrown.
      const high=Math.min(from[1],to[1])-70-Math.abs(from[0]-to[0])*.08, time=640;
      thing.animate([{translate:from[0]+'px 0'},{translate:to[0]+'px 0'}],{duration:time,fill:'forwards'});
      inner.animate([{translate:'0 '+from[1]+'px',scale:.6,rotate:'0deg',easing:'cubic-bezier(.2,.7,.5,1)'},
        {offset:.42,translate:'0 '+high+'px',scale:1.15,rotate:'200deg',easing:'cubic-bezier(.5,0,.8,.45)'},
        {translate:'0 '+to[1]+'px',scale:.9,rotate:'366deg'}],{duration:time,fill:'forwards'})
        .onfinish=()=>{
          inner.animate([{opacity:1},{offset:.75,opacity:1,scale:1},{opacity:0,scale:.4}],{duration:900,fill:'forwards',composite:'add'}).onfinish=()=>thing.remove();
        };
      lookAt(dart.x,dart.y,.5);
      setTimeout(()=>{ if (!disposed && !moving && !drag) react('catch'); },time-320);
      setTimeout(()=>thing.remove(),2400);
      return true;
    }

    /** Something he goes on doing between his answers. Without a name he stops all of it. */
    function settle(name) {
      const before=mood;
      if (name) lasting.add(name);
      else lasting.clear();
      mood=Object.keys(moods).find(key=>lasting.has(key)) ?? null;
      if (mood===before || !onStage() || hold || drag || moving) return;
      if (!pose || available() || pose===before || mood==='headphones') react(mood || 'rest');
    }
    /** Chat can wait for the actual gesture handoff, even when the sheet arrived late. */
    function speechReady(name) {
      if (pendingReaction===name && !disposed && !quiet() && !document.hidden) return false;
      // In the chat he still presses the question, and speaks after that.
      if (inline && moving && after===name && live()) return false;
      if (!live() || quiet() || (!puppet && !waiting()) || (name!==pose && name!==rising)) return true;
      return !!puppet && frame?.name===name && puppet.state().shown==='live';
    }
    /** Moves his mouth through a word that is being read. Without one he stops talking. */
    function speak(word) {
      clearTimeout(lipTimer);
      if (!word) {
        if (lip===undefined) return;
        lip=undefined;
        puppet?.mouth(null);
        return;
      }
      if (!live() || quiet() || !puppet || !speaks(frame?.name)) return;
      const shapes=joints.mouths(word);
      let i=0;
      (function next() {
        lip=shapes[i++] || 'mouth-rest';
        puppet.mouth(lip,i===1);
        if (i<=shapes.length) lipTimer=setTimeout(next,72);
      })();
    }

    // He leaves his corner for something on the page and works at it (amr-live/work.js). `moving` is true from the
    // moment he sets off until he is back. The figure is lent to the place where he works and comes back at the end.
    // `due` is what he sets off for next, as soon as he has ended what he does or has landed in his corner (`landing`).
    let out=null, due=null, landing=false, shop, shopping;
    /** Loads what a movement takes. Tells whether it is all here. */
    function equipped(name) {
      shopping ||= joints.workshop().then(found=>{ shop=found; if (!shop) shopping=undefined; },()=>{ shopping=undefined; });
      const names=shop ? shop.needs(name) : ['am-leap','am-'+name], here=!!shop && names.every(joints.ready);
      if (here) names.forEach(joints.freshen);
      else joints.fetchAhead(names.filter(joints.played));
      return here;
    }
    /** Where he sets off and comes back to: his corner, or the tool that lent him out, for as long as it is open. */
    const den=()=>lent?.isConnected ? lent : host;
    /** The middle of his feet in his corner, and how large he is there beside his size on the page. */
    function corner() {
      const r=den().getBoundingClientRect();
      return [r.left+r.width/2,r.top+r.height*247/256];
    }
    const small=()=>den().offsetHeight/shop.STAGE;
    /**
     * Sends him to an element for a movement (public/amr-live/jobs). `direct` answers something the visitor did, and
     * anything else waits for a quiet moment and covers no words, or few of them if it is `soft`. `state` is what the
     * scene knows from the beginning. Returns what can be told to him meanwhile, or null if he does not go: then
     * something else has to answer. `from` is the place of a tool that he is in (ToolGuide.tsx): he comes out of it and
     * goes back there, and it has the attribute data-out meanwhile.
     */
    function work(name,element,{from,...how}={}) {
      const lends=!!from && away && !lent;
      if (lends) lent=from;
      const errand=sendsHim(name,element,how);
      if (lends && !errand) lent=null;
      return errand;
    }
    function sendsHim(name,element,{direct=false,side:way,state={},soft=false}) {
      if (disposed || !puppet || quiet() || slow() || !element?.isConnected || !onStage() || hold || drag || moving && !out && !landing || seated.has(frame?.name) || lasting.has('offline')) return null;
      // He may point to what the pointer rests on already.
      const free=()=>available() && pose!==mood || idles() || /^fb-(?:point|present)/.test(pose ?? '');
      if (out || landing ? !direct || out?.inline : !direct && (tied() || !free() || !calm(document.activeElement) || performance.now()-asked<900)) return null;
      if (!equipped(name)) return null;
      const options=()=>({from:out ? out.stage.feet() : corner(),side:way,clear:!direct && !soft,state});
      if (!inline && !shop.plan(name,element,options())) return null;
      joints.retain([...out ? shop.needs(out.name) : [],...shop.needs(name)]);
      if (direct) asked=performance.now();
      clearHover(); clearTimeout(greetTimer); greeted=true;
      clearTimeout(gazeTimer); clearTimeout(trailingGaze); trailingGaze=undefined;
      let finish;
      const job={name,element,direct,options,state:{...state},scene:null,dropped:false,done:new Promise(done=>{ finish=done; }),finish:value=>finish(value)};
      job.handle={
        name, done:job.done,
        /** Something he should know. With `now` he does not wait for the end of the picture he is on. */
        tell(more,now=false) { Object.assign(job.state,more); if (job.scene && job.scene===scene) { Object.assign(scene,more); if (now) scene.go(); } },
        /** It should come to its end, through the pictures that lead there. */
        over(now=false) { this.tell({over:true},now); },
        /** There is no time for the end of it. */
        drop() { job.dropped=true; if (out?.job===job) hasten(); }
      };
      // Where he only rests nobody has to wait for him.
      if (out) { out.next?.finish(false); out.next=job; if (!out.direct || out.go) hasten(); }
      else if (landing) { due?.finish(false); due=job; }
      else { const go=inline ? setUp : leave; due=job; if (!thenGo(()=>go(job))) go(job); }
      return job.handle;
    }
    /** Another scene of his way begins. Nobody waits for the end of the last one any more. */
    function goesOn(name,more) {
      if (scene) scene.done=null;
      begins(name,more);
      if (scene?.name===name) return scene;
      // Its pictures were given up in the meantime, so he is back in his corner at once.
      stopWalking();
      host.dispatchEvent(new CustomEvent('amr:home'));
      if (live()) react('rest');
      return {};
    }
    /** Something else waits for him. In the air he can't be any quicker. */
    function hasten() {
      if (!out || out.home) return;
      if (out.go) { out.go(); return; }
      const rush={over:true,hurry:true,swift:true};
      Object.assign(out.job.state,rush);
      if (scene && scene===out.job.scene) { Object.assign(scene,rush); scene.go(); }
    }
    /**
     * One leap from one place of the window to another. It begins with picture `first`, and after picture `until` another movement takes over.
     * `more` are milliseconds in the air that belong to the movement which takes over there. With `aloft` he flies
     * already, for so many milliseconds more.
     */
    function soar(from,to,{first=1,until,more=0,grow,swift=false,aloft,landed=()=>{},done}) {
      const stage=out.stage, [a,b]=[from(),to()], begins=Math.max(5,first), count=Math.min(until ?? 8,8)+1-begins, ms=aloft ?? Math.max(shop.airTime(Math.hypot(b[0]-a[0],b[1]-a[1]))-more,count*40);
      heading=b[0]<a[0] ? -1 : 1;
      if (aloft===undefined) stage.put(a,grow[0],true);
      goesOn('am-leap',{n:first,swift,air:ms*4/count,until,done,step:n=>{
        if (n!==begins || aloft!==undefined) return;
        shadow.style.opacity=0;
        stage.fly(from,to,ms+more,{grow,then:()=>{ shadow.style.opacity=''; landed(); }});
      }});
    }
    /** He sets off to an element. `first` is the picture of his leap that he begins with, if he is in the air already. */
    function leave(job,first=1) {
      due=null;
      const before=out, start=before ? before.stage.feet() : corner(), plan=!job.dropped && live() && shop.plan(job.name,job.element,job.options());
      if (!plan) {
        job.finish(false);
        if (before) { before.next=null; goHome(first); } else { host.dispatchEvent(new CustomEvent('amr:home')); givesBack(); if (live()) { const then=after; after=null; react(then || 'rest'); } }
        return;
      }
      const id=++trip, {def,spot}=plan;
      moving=true;
      if (!before) host.dispatchEvent(new CustomEvent('amr:moved',{detail:'errand'}));
      const stage=shop.open(plan,{figure,shadow,lost:away=>{ if (id===trip && out?.stage===stage) vanish(away); }});
      before?.stage.close();
      lent?.toggleAttribute('data-out',true);
      out={name:job.name,pose:'am-'+job.name,way:plan.way,direct:job.direct,job,stage,next:null,home:false};
      const arrive=()=>{ if (id===trip) arriveAt(job); };
      if (def.hops===false) { stage.put(spot); arrive(); return; }
      // With `joins` the movement itself takes over in the air, and his soles are down in its picture `lands`.
      const own=joints.moves[out.pose].slice(0,(def.lands ?? 1)-1).reduce((sum,line)=>sum+ +line.split(' ')[1],0);
      soar(()=>start,stage.here,{first,until:def.joins,more:def.lands ? own : 0,grow:[before ? 1 : small(),1],swift:job.direct,done:arrive});
    }
    /** He is there, and the movement begins. */
    function arriveAt(job) {
      const id=trip, {stage}=out;
      job.scene=goesOn(out.pose,{...job.state,done:()=>{ if (id===trip) finished(job); },
        step:n=>{
          if (out?.stage!==stage) return;
          try { stage.show(n,scene,joints.lasting(scene,frame.timing[n-1])); }
          catch (error) {
            // The page is not as this movement needs it. He goes home, and is not left standing in the middle of it.
            console.error(error);
            queueMicrotask(()=>{ if (id!==trip || out?.stage!==stage) return; if (out.inline) { stopWalking(); react('rest'); } else vanish(false); });
            return;
          }
          // Some end with a jump, and in the air he is on his way home already.
          if (n!==stage.def.flies || out.next) return;
          const [from,to]=[stage.feet(),corner()], ms=Math.max(shop.airTime(Math.hypot(to[0]-from[0],to[1]-from[1])),frame.timing.slice(n-1).reduce((a,b)=>a+b,0)+90);
          out.lands=performance.now()+ms;
          shadow.style.opacity=0;
          stage.fly(()=>from,corner,ms,{grow:[1,small()],then:()=>{ if (id!==trip || out?.stage!==stage) return; if (!out.down) return false; out.down(); }});
        }});
    }
    /** It is over. He goes on with what follows on the same spot, with what was asked for meanwhile, or home. */
    function finished(job) {
      const {stage,next}=out, {def}=stage, first=def.leaves ?? 1, id=trip;
      job.finish(true);
      if (out.inline) { comeBack(); moving=false; const then=after; after=null; if (live()) react(then || 'rest'); return; }
      stage.release();
      // From behind something he goes home first. Setting off from there he would stand in front of it all at once.
      if (next && !next.dropped && !def.behind) { leave(next,first); return; }
      if (!def.then) { goHome(first); return; }
      const go=()=>{
        if (id!==trip || !out) return;
        // Off a button he jumps toward his corner.
        const at=stage.feet(), way=corner()[0]<at[0] ? 1 : -1, plan=shop.plan(def.then,job.element,{side:way});
        clearTimeout(out.resting);
        if (!plan) { goHome(first); return; }
        const more={...job,name:def.then,state:job.dropped ? {quick:true} : {},scene:null}, here=shop.open({...plan,spot:at},{figure,shadow,lost:away=>{ if (id===trip && out?.stage===here) vanish(away); }});
        stage.close();
        out={...out,go:null,name:def.then,pose:'am-'+def.then,way,job:more,stage:here};
        here.put(at);
        arriveAt(more);
      };
      if (!def.rests || job.dropped) { go(); return; }
      play('rest');
      out.resting=setTimeout(go,def.rests);
      out.go=go;
    }
    /** Back to his corner in one leap, from the edge of the window if he is out of it. */
    function goHome(first=1) {
      const id=trip, {stage}=out, [x,y]=stage.feet(), from=[Math.min(innerWidth+40,Math.max(-40,x)),Math.min(innerHeight+100,Math.max(-10,y))];
      clearTimeout(out.resting);
      const land=()=>{ if (id===trip && out?.stage===stage) { due=out.next; landing=true; comeBack(); } };
      Object.assign(out,{home:true,pose:'',go:null,down:land});
      stage.release();
      const done=()=>{
        if (id!==trip) return;
        land();
        const next=due;
        due=null; landing=moving=false;
        if (next && !next.dropped && live()) { leave(next); return; }
        next?.finish(false);
        host.dispatchEvent(new CustomEvent('amr:home'));
        givesBack();
        const then=after; after=null;
        if (live()) react(then || 'rest');
      };
      // What he does in his corner ends there, without a leap.
      if (stage.def.hops===false && Math.hypot(x-corner()[0],y-corner()[1])<12) { done(); return; }
      soar(()=>from,corner,{first,aloft:out.lands && Math.max(40,out.lands-performance.now()),grow:[1,small()],swift:!!out.next || !!after,landed:land,done});
    }
    /** What he worked at is gone, or he has left the window with it. */
    function vanish(away) {
      if (out.home || out.lands) return;
      out.job.finish(false);
      goHome(away ? 7 : 4);
    }
    /** The tool has him again. If it is closed by now, he stays in his corner. */
    function givesBack() {
      if (!lent) return;
      lent=null;
      if (away) reset();
    }
    /** The figure is in his corner again, whatever he did. */
    function comeBack() {
      const {stage,job,resting,inline:stays}=out;
      clearTimeout(resting);
      job.finish(false);
      joints.retain(out.next ? shop.needs(out.next.name) : []);
      out=null;
      if (!stays) host.append(figure);
      lent?.removeAttribute('data-out');
      stage.close();
      shadow.style.opacity='';
      if (!stays && !disposed && frame?.file==='live') step();
    }
    /** In the chat he stays where he is, and only what he works at is moved. */
    function setUp(job) {
      due=null;
      // He was called away, or it is gone, while he brought something else to its end.
      if (job.dropped || !job.element.isConnected) { job.finish(false); const then=after; after=null; if (live()) react(then || 'rest'); return; }
      ++trip;
      moving=true;
      const stage=shop.open({name:job.name,def:shop.jobs[job.name],element:job.element,way:1,spot:[0,0]},{figure,shadow,inline:true});
      out={name:job.name,pose:'am-'+job.name,way:1,direct:job.direct,job,stage,next:null,home:false,inline:true};
      arriveAt(job);
    }

    let heading=1, aside=0, nextHop=0;
    /** Up to where he hops, and up to where he strolls, in heights of the man. Further he hurries. */
    const HOP=.8, STROLL=5;
    const tall=() => sprite.getBoundingClientRect().height*joints.HIGH/256;
    /** From one place to another, in pixels from where he belongs. He is in the air in pictures 5 to 8. */
    function hop(from,to,done) {
      heading=to<from?-1:1;
      const put=x=>{ host.style.translate=x ? x.toFixed(1)+'px 0' : ''; };
      put(from);
      begins('am-leap',{done:()=>{ put(to); done(); },step:n=>{
        if (n!==5 || !host.animate) return;
        const high=-Math.max(0,Math.abs(to-from)-tall()*.35)*.22;
        put(to);
        host.animate([{translate:from+'px 0',easing:'cubic-bezier(.3,.5,.6,1)'},{translate:(from+to)/2+'px '+high+'px',easing:'cubic-bezier(.4,0,.7,.5)'},{translate:to+'px 0'}],{duration:245});
      }});
    }
    /** Makes room by a hop, or comes back from it. */
    function sidle(to) {
      if (!puppet || drag || moving || hold || !live() || to===aside) return false;
      if (quiet() || slow() || !joints.ready('am-leap')) {
        if (to) return false;
        // Home he gets in any case, and without his leap he glides there.
        const from=aside;
        stopWalking();
        host.dispatchEvent(new CustomEvent('amr:moved'));
        if (!quiet()) host.animate?.([{translate:from+'px 0'},{translate:'0 0'}],{duration:280,easing:'ease-out'});
        return true;
      }
      if (thenGo(()=>sidle(to))) return true;
      clearTimeout(greetTimer); greeted=true;
      const id=++trip, from=aside;
      moving=true; aside=to;
      host.dispatchEvent(new CustomEvent('amr:moved'));
      hop(from,to,()=>{
        if (id!==trip) return;
        moving=false;
        const then=after; after=null;
        react(then || 'rest');
      });
      return true;
    }
    /** Walks to a side of the window. `keep` remembers it as the visitor's choice. */
    function walkTo(next,keep) {
      if (disposed || inline || !directed || !moving && thenGo(()=>walkTo(next,keep))) return;
      const from=host.getBoundingClientRect().left;
      stopWalking();
      side=next;
      if (keep) { home=side; remember('localStorage',sideKey,side==='left'?'left':null); }
      host.dataset.side=side;
      const gap=from-host.getBoundingClientRect().left;
      const arrive=()=>{
        moving=false; stride=undefined;
        host.dispatchEvent(new CustomEvent('amr:moved'));
        const then=after; after=null;
        if (live()) react(then || 'rest');
      };
      if (quiet() || !live() || Math.abs(gap)<8 || !host.animate) { arrive(); return; }
      const id=++trip;
      heading=gap>0?-1:1;
      clearTimeout(greetTimer); greeted=true;
      clearTimeout(gazeTimer); clearTimeout(trailingGaze); trailingGaze=undefined;
      moving=true;
      host.dispatchEvent(new CustomEvent('amr:moved'));
      const far=Math.abs(gap)/tall();
      // A step or two is a hop. A way that he can walk he walks, picture by picture, and no shoe slides.
      if (puppet && far<HOP && joints.ready('am-leap')) { hop(gap,0,()=>{ if (id===trip) arrive(); }); return; }
      if (puppet && far>=HOP && far<=STROLL && joints.ready('am-walk')) {
        const {left,scale}=joints.strides(far), size=tall()*scale;
        let gone=0;
        host.style.translate=gap+'px 0';
        begins('am-walk',{left,done:()=>{ if (id===trip) { host.style.translate=''; arrive(); } },
          step:n=>{ gone+=joints.WAY[n-1]*size; host.style.translate=(gap<0?Math.min(0,gap+gone):Math.max(0,gap-gone)).toFixed(1)+'px 0'; }});
        return;
      }
      if (puppet) {
        // At his own pace, and each foot stays where he puts it. Over a long way he hurries.
        // Someone who sits gets up first. Then he turns to where he goes, and at the end to the front again.
        const lasts=name=>joints.timing(name).times.reduce((a,b)=>a+b,0);
        const [off,back]=heading<0 ? ['setoff-left','arrive-left'] : ['setoff','arrive'], turns=joints.ready(off);
        const up=seated.has(frame?.name) && joints.ready('standup') ? lasts('standup') : 0, delay=up+(turns ? lasts(off) : 0);
        const {STRIDE:reach,OFF:start,HALT:end}=joints;
        const size=sprite.getBoundingClientRect().height/256 || .5, steps=Math.abs(gap)/size/reach;
        const duration=Math.min(4400,Math.max(560,steps/1.7*1000)), kept=Math.min(1,2.4/(steps/duration*1000));
        // He stops on a whole step, and then draws the other foot up.
        const full=Math.max(.5,Math.round((steps*kept+start-end)*2)/2)+end-start;
        const way=host.animate([{translate:gap+'px 0'},{translate:'0 0'}],{duration,delay,fill:'backwards',easing:'cubic-bezier(.3,.1,.7,.95)'});
        stride=[way];
        // Asked for before the movement ahead of it begins, `run` comes before what follows that one by itself.
        const later=(ms,run)=>{ const mine=trip; setTimeout(()=>{ if (mine===trip && !disposed) run(); },ms); };
        const go=()=>{
          play('walk');
          (function follow() {
            if (id!==trip || disposed) return;
            puppet.walk(0,(start+(way.effect.getComputedTiming().progress ?? 1)*full)*reach);
            requestAnimationFrame(follow);
          })();
        };
        if (delay) later(delay,go);
        else go();
        if (turns && up) later(up,()=>play(off));
        if (delay) play(up ? 'standup' : off);
        way.onfinish=()=>{
          if (id!==trip) return;
          stopWalking();
          if (!turns) { arrive(); return; }
          moving=true;
          later(lasts(back),arrive);
          play(back);
        };
        return;
      }
      play('walk');
      const duration=Math.min(3800,Math.max(420,Math.abs(gap)/.3));
      stride=[
        host.animate([{translate:gap+'px 0'},{translate:'0 0'}],{duration,easing:'cubic-bezier(.3,.1,.5,1)'}),
        figure.animate([{translate:'0 0'},{translate:'0 -3px'},{translate:'0 0'}],{duration:190,iterations:Math.ceil(duration/190)})
      ];
      stride[0].onfinish=()=>{ if (id===trip) { stopWalking(); arrive(); } };
    }
    function stopWalking() {
      ++trip;
      stride?.forEach(animation=>animation.cancel());
      stride=undefined; moving=false;
      if (scene && (out || ['am-walk','am-leap'].includes(scene.name))) scene=null;
      if (out) { out.next?.finish(false); comeBack(); }
      due?.finish(false); due=null; landing=false;
      lent=null;
      if (!drag) host.style.translate='';
      aside=0;
      clearTimeout(gone?.timer);
      gone=null;
    }
    /** Another page is opened, and he leaves this one on his skateboard. */
    function depart() {
      if (!puppet || !directed || quiet() || !onStage() || hold || drag || moving || aside || tied() || seated.has(frame?.name)) return false;
      const name=side==='right'?'skate-right':'skate-left';
      if (!joints.ready(name)) { if (!slow()) joints.prepare(name); return false; }
      const r=host.getBoundingClientRect(), way=side==='right' ? innerWidth-r.left+r.width*.3 : -r.right-r.width*.3;
      clearHover(); clearTimeout(greetTimer); greeted=true;
      clearTimeout(gazeTimer); clearTimeout(trailingGaze); trailingGaze=undefined;
      ++trip; after=null; moving=true;
      host.dispatchEvent(new CustomEvent('amr:moved'));
      play(name);
      stride=[host.animate([{translate:'0 0'},{translate:way+'px 0'}],{duration:500,delay:210,easing:'cubic-bezier(.5,0,.9,.6)',fill:'both'})];
      // Should the page not open, he comes back all the same.
      gone={way,out:stride[0].finished.catch(()=>{}),timer:setTimeout(arrive,2800)};
      return true;
    }
    /** The new page is there, and he rolls in on the same side. */
    async function arrive() {
      const mine=gone, id=trip;
      if (!mine || mine.coming) return;
      mine.coming=true;
      clearTimeout(mine.timer);
      await mine.out;
      if (gone!==mine || id!==trip || disposed) return;
      play(side==='right'?'roll-in-left':'roll-in-right');
      const rolls=host.animate([{translate:mine.way+'px 0'},{translate:'0 0'}],{duration:1250,easing:'cubic-bezier(.2,.65,.4,1)',fill:'backwards'});
      stride[0].cancel();
      stride=[rolls];
      await rolls.finished.catch(()=>{});
      // He steps off it.
      setTimeout(()=>{
        if (gone!==mine || id!==trip || disposed) return;
        stopWalking();
        host.dispatchEvent(new CustomEvent('amr:moved'));
        const then=after; after=null;
        if (live()) react(then || 'rest');
      },420);
    }
    function lift(down) {
      const off=aside;
      stopWalking(); clearHover(); clearTimeout(homeTimer);
      const r=host.getBoundingClientRect();
      clearTimeout(greetTimer); greeted=true;
      clearTimeout(gazeTimer); clearTimeout(trailingGaze); trailingGaze=undefined;
      after=null;
      const listeners=new AbortController();
      const options={signal:listeners.signal,passive:true,capture:true};
      drag={listeners,x:0,y:0,at:down.clientX,swing:0};
      host.dataset.dragging='';
      host.dispatchEvent(new CustomEvent('amr:moved'));
      // He hangs from his collar, right under the hand.
      const own=!!puppet && joints.ready('am-lifted');
      if (puppet) {
        const [x,y]=spot(96,joints.COLLAR);
        drag.grip=own ? [down.clientX-x,down.clientY-y] : [off,0];
      }
      if (off) { host.style.translate=off+'px 0'; host.getBoundingClientRect(); }
      figure.style.transformOrigin=own ? '50% '+joints.COLLAR/2.56+'%' : '50% 12%';
      figure.style.transition='rotate .16s ease-out';
      host.style.transition=own ? 'translate .16s ease-out' : '';
      setTimeout(()=>{ host.style.transition=''; },260);
      legs=0;
      const held=!own && puppet && joints.ready('dangle');
      play(own?'am-lifted':held?'dangle':'carried');
      if (puppet && !own && !slow()) joints.prepare('am-lifted').then(ready=>{ if (ready && drag && ['carried','dangle'].includes(pose)) begins('am-lifted',{n:9}); });
      if (puppet && !slow()) joints.fetchAhead(['am-leap','am-walk']);
      if (!puppet) load(clips.walk[0]);
      else if (!slow()) joints.fetchAhead(stores[0]);
      const clampTo=(v,a,b)=>Math.min(b,Math.max(a,v));
      const hang=swing=>{
        figure.style.rotate=(pose==='am-lifted' ? clampTo(-swing*.3,-6,6) : -swing*(puppet?.45:1)).toFixed(1)+'deg';
        puppet?.sway(swing/24);
        swingLegs(swing);
      };
      window.addEventListener('pointermove',e=>{
        if (!drag || e.pointerId!==down.pointerId) return;
        const [gripX,gripY]=drag.grip ?? [0,0];
        drag.x=clampTo(e.clientX-down.clientX+gripX,4-r.left,innerWidth-r.width-4-r.left);
        drag.y=clampTo(e.clientY-down.clientY+gripY,8-r.top,Math.max(0,innerHeight-r.height-24-r.top));
        // He trails behind the hand that carries him.
        drag.swing=.7*drag.swing+.3*clampTo((drag.at-e.clientX)*1.6,-24,24);
        drag.at=e.clientX;
        host.style.translate=drag.x+'px '+drag.y+'px';
        hang(drag.swing);
        // A hand that stands still lets him swing out.
        clearTimeout(drag.still);
        drag.still=setTimeout(()=>{ if (drag) { drag.swing=0; hang(0); } },90);
      },options);
      for (const type of ['pointerup','pointercancel']) window.addEventListener(type,e=>{
        if (e.pointerId===down.pointerId) drop();
      },options);
      window.addEventListener('blur',e=>{ if (e.target===window) drop(); },options);
    }
    // His legs stay behind the hand that carries him.
    let legs=0;
    function swingLegs(swing) {
      const way=swing>6?1:swing<-6?-1:0;
      if (pose!=='dangle' || way===legs) return;
      legs=way;
      if (!way) { play('dangle'); return; }
      clearTimeout(beatTimer);
      puppet.show('dangle',way>0?3:1,{take:true});
    }
    function release() {
      clearTimeout(drag?.still);
      drag?.listeners.abort();
      drag=null;
      delete host.dataset.dragging;
      host.style.translate=host.style.transition='';
      figure.style.rotate='';
    }
    // He falls back to the floor, finds his feet and walks to the nearer side.
    function drop() {
      const {x,y}=drag;
      release();
      releaseUntil=performance.now()+580;
      const r=host.getBoundingClientRect();
      const next=r.left+x+r.width/2<innerWidth/2?'left':'right';
      const id=++trip;
      moving=true;
      const fall=host.animate([{translate:x+'px '+y+'px'},{translate:x+'px 0'}],
        {duration:Math.min(430,Math.max(80,Math.sqrt(Math.abs(y))*19)),easing:'cubic-bezier(.45,0,.9,.55)',fill:'forwards'});
      stride=[fall];
      if (scene?.name==='am-lifted') {
        // He swings upright, falls, and is on his feet again before he walks.
        const mine=scene;
        mine.over=true;
        mine.done=()=>{ if (id===trip) walkTo(next,true); };
        fall.onfinish=()=>{ if (id===trip && scene===mine) { mine.landed=true; mine.go(); } };
        return;
      }
      // From high up he goes down on his hands, and from low down only on his knees.
      const deep=!!puppet && joints.ready('dropped') && (y<-60 || !joints.ready('touchdown')), soft=deep || !!puppet && joints.ready('fall') && joints.ready('touchdown');
      if (y<-24) play(deep?'dropped':soft?'fall':'tumble');
      fall.onfinish=()=>{
        if (id!==trip) return;
        if (soft && !deep) onward={after:'touchdown',names:['lapels']};
        play(deep?'landed':soft?'touchdown':'land');
        setTimeout(()=>{ if (id===trip) walkTo(next,true); },y<-60?(puppet?1300:620):260);
      };
    }
    /** Whether he would stand in front of what is written in, or was reached with the keyboard, if he stood at `left`. */
    function covers(field,left) {
      if (!field || host.contains(field) || field.closest?.('dialog,.amr-bubble') ||
        !field.matches?.('input,textarea,select,[contenteditable=true],a:focus-visible,button:focus-visible')) return false;
      const him=host.getBoundingClientRect(),it=field.getBoundingClientRect();
      return it.width>0 && left<it.right && left+him.width>it.left && him.top<it.bottom && him.bottom>it.top;
    }
    // Someone who types or tabs to something behind him gets it back.
    function stepAside(event) {
      const field=event.target;
      if (host.contains(field)) return;
      clearTimeout(homeTimer);
      if (!live() || drag || moving) return;
      const him=host.getBoundingClientRect(),it=field.getBoundingClientRect(), over=left=>covers(field,left);
      if (!over(him.left)) return;
      clearTimeout(visitTimer);
      // Only as far as he has to, if a hop is enough. Otherwise he goes over to the other side.
      const near=side==='left' ? it.right-him.left+10 : it.left-him.right-10, place=him.left+near;
      if (!joints?.ready('am-leap') && puppet && !slow()) joints.fetchAhead(['am-leap','am-walk']);
      if (puppet && !aside && Math.abs(near)<tall()*1.1 && place>4 && place+him.width<innerWidth-4 && sidle(near)) return;
      if (!over(innerWidth-him.right)) walkTo(side==='left'?'right':'left',false);
    }
    const resting=()=>available() || idles() || !!mood && pose===mood;
    function stepBack() {
      clearTimeout(homeTimer);
      if (aside) homeTimer=setTimeout(()=>{ if (live() && !(resting() && sidle(0))) stepBack(); },1200);
      else if (side!==home) homeTimer=setTimeout(()=>{ if (!live() || side===home || drag || moving) return; if (hold) stepBack(); else walkTo(home,false); },2600);
    }
    const PRESSED='a,button,input,textarea,select,label,summary,video,audio,iframe,dialog,[role=dialog],[role=button]';
    /** Whether nothing that can be pressed is behind him if he stands at `left`. */
    function bare(left) {
      const {top,width,height}=host.getBoundingClientRect();
      for (let y=top+4;y<top+height+30;y+=14) for (let x=left;x<=left+width;x+=width/5) {
        if (document.elementsFromPoint(x,y).find(e=>!host.contains(e))?.closest(PRESSED)) return false;
      }
      return true;
    }
    /** A press on an empty place close to him: he hops over there, and back again after a while. */
    let visitTimer;
    function comeOver(event) {
      if (event.detail>1 && !aside && !moving) clearTimeout(visitTimer);
      const now=performance.now(), him=host.getBoundingClientRect(), way=event.clientX-him.left-him.width/2;
      if (!puppet || event.button!==0 || event.detail>1 || aside || now<nextHop || tied() || !(available() || idles()) || !calm() || host.contains(event.target) ||
        event.target.closest(PRESSED+',canvas,img,.amr-bubble,.lb-content')) return;
      // Words are pressed to be read or copied.
      if ([...event.target.childNodes].some(node=>node.nodeType===3 && node.data.trim())) return;
      if (Math.abs(way)<him.width*.8 || Math.abs(way)>him.width*2.4 || event.clientY<him.top || event.clientY>him.bottom+20) return;
      const place=him.left+way;
      if (place<4 || place+him.width>innerWidth-4) return;
      if (!joints.ready('am-leap')) { if (!slow()) joints.prepare('am-leap'); return; }
      if (!bare(place)) return;
      // A second press, or words that are chosen, were not meant for him.
      clearTimeout(visitTimer);
      visitTimer=setTimeout(()=>{
        if (aside || drag || moving || tied() || !(available() || idles()) || !calm() || !document.getSelection()?.isCollapsed || !sidle(way)) return;
        nextHop=performance.now()+9000;
        visitTimer=setTimeout(function back() {
          if (!aside || !live()) return;
          const {left}=host.getBoundingClientRect();
          if (covers(document.activeElement,left-aside) || !(resting() && sidle(0))) visitTimer=setTimeout(back,900);
        },3200);
      },300);
    }
    // The page is the wind he stands in (amr-live/wind.js).
    let stored=0;
    function store() {
      if (stored>=stores.length || slow()) return;
      const next=stores[stored++];
      whenIdle(()=>{ if (!disposed) joints.fetchAhead(next); });
    }
    function feelWind(now) {
      if (quiet()) return;
      wind ||= joints.createWind();
      if (!stored) store();
      const free=()=>onStage() && !hold && !drag && !moving && !tied() && !seated.has(pose) && !['headphones','offline'].includes(pose) && !speaks(pose) && now-asked>1400;
      const next=wind.feel(window.scrollY,now,{high:innerHeight,reading:reading(),can:name=>joints.ready(name) && free()});
      clearTimeout(windTimer);
      windTimer=setTimeout(calmDown,joints.CALM);
      if (wind.doing() && !next && pose!==wind.doing()) wind.leave();
      if (!next) return;
      clearTimeout(greetTimer); greeted=true;
      play(next);
      store();
    }
    function calmDown() {
      const was=wind.doing(), names=wind.stop(performance.now()).filter(name=>!joints.played(name) || joints.ready(name));
      // Out of these he lands by himself. If he was only about to fly, he stays on the ground.
      if (scene && windy.has(scene.name)) scene.over=true;
      if (was && scene?.then?.name===was) { scene.then=null; pose=scene.pose; onward=null; return; }
      if (windy.has(was)) {
        if (scene?.name!==was && pose===was) react('rest');
        return;
      }
      if (!was || pose!==was || !live()) return;
      if (!names.length) { react('rest'); return; }
      if (names.at(-1)==='touchdown' && Math.random()<.4) names.push(afterwards.touchdown);
      const [first,...more]=names;
      onward=more.length ? {after:first,names:more} : null;
      play(first);
    }
    // The wind of a page that rushes past, and then his hair.
    let climbTimer, gustTimer, gustY=0, gustAt=0, gusty=0, nextGust=0, lastFast=-Infinity;
    function feelScroll(now) {
      if (puppet) feelWind(now);
      clearTimeout(climbTimer);
      climbTimer=setTimeout(()=>{ if (tryPeek()) return; tryClimb(); climbTimer=setTimeout(()=>{ if (!tryPeek()) trySit(); },1500); },1100);
      // The edge goes away from under him, and a bow that has hardly begun is for nobody.
      if (scene?.name==='am-ledge' && !scene.over && Math.abs(window.scrollY-gustY)>1) { scene.over=true; scene.go(); }
      if (scene?.name==='am-bow') scene.over=true;
      const y=window.scrollY,gap=now-gustAt,speed=gap>0?Math.abs(y-gustY)/gap:0;
      if (puppet && !quiet() && gap<120 && speed>.25) puppet.look(0,y>gustY?.9:-.9,.45);
      // What he holds on to goes away from under his hands.
      if (pose==='climb' && Math.abs(y-gustY)>1) play('climb-down');
      gustY=y; gustAt=now;
      if (gap>120) { gusty=now; return; }
      if (speed<2.2) { if (now-lastFast>160) gusty=now; return; }
      lastFast=now;
      if (now-gusty<240 || now<nextGust || puppet || quiet() || !available() || hold || drag || moving || !onStage()) return;
      nextGust=now+14000;
      const sheet=living('gust') ? Promise.resolve(true) : supported('gust') ? portrait.prepare({name:'gust'}) : load(clips.gust[0]);
      sheet.then(ready=>{
        if (ready && performance.now()-lastFast<260 && available() && !hold && !drag && !moving) play('gust');
      });
    }
    // A pointer that comes at him at full speed.
    let dart={x:0,y:0,at:0,speed:0}, nextFright=0;
    function feelPointer(event) {
      if (event.pointerType!=='mouse') { dart={x:event.clientX,y:event.clientY,at:performance.now(),speed:0}; return; }
      const now=performance.now(),gap=now-dart.at;
      if (gap<8) return;
      const speed=gap>120?0:Math.hypot(event.clientX-dart.x,event.clientY-dart.y)/gap;
      dart={x:event.clientX,y:event.clientY,at:now,speed:.5*dart.speed+.5*speed};
    }
    // A hand that rubs his belly, strokes his hair or shakes about beside him, and two quick taps on his shoulder.
    let rubs, rubTimer, rubbed=-Infinity, nextCatch=0, tapped;
    /** Where a pointer is on his stage. */
    function onHim(event) {
      const r=sprite.getBoundingClientRect(),k=r.height/256;
      return [96+(event.clientX-r.left-r.width/2)/k*facing,(event.clientY-r.top)/k];
    }
    const touchable=() => (!hold || hold.rubbed) && !drag && !moving && !tied() && !quiet() && !slow() && onStage();
    /** He does this for as long as the hand goes on, and ends it when it stops. */
    function enjoy(name,rest) {
      if (scene?.name===name) scene.over=false;
      else if (!touchable()) return;
      else if (!joints.ready(name)) { joints.prepare(name); return; }
      else { clearHover(); clearTimeout(greetTimer); greeted=true; react(name); }
      clearTimeout(rubTimer);
      rubTimer=setTimeout(()=>{ if (scene?.name===name) scene.over=true; },rest);
    }
    function feelRub(event) {
      if (!puppet || event.pointerType==='mouse' && event.buttons || drag) return;
      const [x,y]=onHim(event), now=performance.now();
      if (scene?.name==='am-catch') {
        scene.near=Math.hypot(x-95,y-106)<70;
        if (game && (x<-160 || x>350 || y<-90 || y>330)) { game.give(); game=undefined; }
      }
      // One of his widths around him.
      if (x<-60 || x>252 || y<-40 || y>300) return;
      // The palm that he waves with wants to be met.
      if (scene?.name==='fb-hello' && !scene.over && event.pointerType==='mouse' && touchable()) {
        if (!joints.ready('am-high-five')) joints.prepare('am-high-five');
        else if (scene.n>7 && scene.n<17 && joints.within(joints.PALM,x,y)) { clearHover(); clearTimeout(greetTimer); greeted=true; react('am-high-five'); return; }
      }
      rubs ||= {hair:joints.createRub(1000),belly:joints.createRub(1200),beside:joints.createRub(2500,8)};
      const {TOUCH,within}=joints, on=within(TOUCH.hair,x,y) ? 'hair' : within(TOUCH.belly,x,y) ? 'belly' : 'beside';
      const times=rubs[on](event.clientX,event.clientY,now);
      if (times>1) rubbed=now;
      if (on==='belly' && (times>3 && now>nextTickle || times && scene?.name==='am-tickle')) enjoy('am-tickle',300);
      else if (on==='hair' && (times>2 || times && scene?.name==='am-hair')) enjoy('am-hair',400);
      else if (on==='beside' && times>7 && event.pointerType==='mouse' && now>nextCatch && touchable()) {
        if (!joints.ready('am-catch')) { joints.prepare('am-catch'); return; }
        nextCatch=now+60000;
        clearHover();
        react('am-catch');
      }
      if (scene?.name==='am-tickle') scene.quick=times>7;
    }
    /** The shoulder that was tapped, on the left or on the right of the picture. */
    function shoulderAt(event) {
      const [x,y]=onHim(event), {TOUCH,within}=joints;
      return within(TOUCH.left,x,y) ? 'am-tap' : within(TOUCH.right,x,y) ? 'am-tap-right' : '';
    }
    /** Two quick taps are for him. One opens the conversation, a moment later than anywhere else on him. */
    function feelTap(event) {
      if (!puppet || !event.isTrusted || !event.detail || !joints.ready('am-tap') || !touchable()) return;
      const name=shoulderAt(event);
      if (!name) return;
      event.preventDefault(); event.stopImmediatePropagation();
      const twice=tapped;
      clearTimeout(tapped?.timer); tapped=undefined;
      if (twice) { react(name); return; }
      tapped={timer:setTimeout(()=>{ tapped=undefined; host.click(); },280)};
    }
    /** The visitor has done something. Whoever slept, whistled or yawned because nothing happened notices it at once. */
    const surprised=new Set(['am-sleep','am-rock','am-yawn','am-knock']);
    function stir(event) {
      if (event.type==='pointermove' && !(event.movementX || event.movementY)) return;
      // On a slow connection he sleeps in an older way, which has no scene.
      if (pose==='doze') { perform('wake',true); return; }
      if (!scene) return;
      if (scene.name==='am-leave' && event.type==='pointermove') scene.over=true;
      if (scene.moved || !surprised.has(scene.name)) return;
      scene.moved=true;
      if (scene.name==='am-sleep') scene.over=true;
      if (scene.name==='am-sleep' || scene.name==='am-rock' && scene.n>7) scene.go();
    }
    // He types along for as long as the visitor writes a comment, and covers his eyes for an address.
    const COMMENT='.lb-comment-textarea,.lb-comment-reply-input', ADDRESS='input[type=email]';
    let lastKey=-Infinity;
    function feelTyping(event) {
      if (!event.target.matches?.(COMMENT)) return;
      lastKey=performance.now();
      if (scene?.name==='am-type') scene.key=lastKey;
    }
    function feelField(event) {
      const on=event.type==='focusin';
      if (on && puppet && !quiet() && !slow()) {
        if (event.target.matches?.(COMMENT)) joints.prepare('am-type');
        else if (event.target.matches?.(ADDRESS)) joints.prepare('am-peek');
      }
      if (!on && scene?.name==='am-peek') scene.over=true;
    }
    function fright(event) {
      const now=performance.now();
      if (event.pointerType!=='mouse' || dart.speed<3.2 || now<nextFright) return;
      if (perform('startle',false)) nextFright=now+25000;
    }

    // His finger goes to what the pointer rests on, and follows it there.
    let target=null, pointed=null, pointTimer, dropTimer, nextReach=0;
    const pointing=()=>pose==='aim' || pose==='tiptoe' || pose==='kneel';
    function aimAt(x,y) {
      const r=sprite.getBoundingClientRect(),u=(x-r.left)/r.width*192;
      puppet.aim(facing<0?192-u:u,(y-r.top)/r.height*256);
    }
    function letGo() {
      clearTimeout(pointTimer?.id); pointTimer=undefined;
      target=null;
      if (!pointing()) return;
      // On the way to the next one his arm stays up.
      clearTimeout(dropTimer);
      dropTimer=setTimeout(()=>{ if (!target && pose==='aim') react('rest'); },420);
    }
    function pointAt(x,y) {
      pointTimer=undefined;
      if (!target || target===pointed || !target.isConnected || quiet() || hold || drag || moving || !(available() || idles()) || seated.has(frame?.name) || performance.now()-lastScroll<300 || !onStage()) return;
      const now=performance.now(),r=host.getBoundingClientRect(),away=side==='left' ? x-r.right : r.left-x;
      if (away<8) return;
      pointed=target;
      clearTimeout(greetTimer); greeted=true;
      // The direction is physical, independent of language or the launcher's side.
      if (!slow()) {
        const dx=x-r.left-r.width*.5, dy=y-r.top-r.height*.42, span=Math.abs(dx);
        if (span < 28 || span < Math.abs(dy)*.32) { lookAt(x,y); return; }
        const vertical=dy < -span*.45 ? 'up-' : dy > span*.45 ? 'down-' : '';
        react('fb-point-'+vertical+(dx<0?'left':'right'));
        return;
      }
      // Slow connections use the light rig.
      const reach=y<Math.min(innerHeight*.17,r.top-150) ? 'tiptoe' : y>r.top+r.height*.82 && away<innerWidth*.6 ? 'kneel' : '';
      if (reach && now>=nextReach) {
        if (joints.ready(reach)) { nextReach=now+16000; react(reach); return; }
        if (!slow()) joints.prepare(reach);
      }
      react('aim');
      aimAt(x,y);
    }
    function feelTarget(event) {
      if (!puppet || event.pointerType!=='mouse') return;
      const over=event.target.closest?.(targets), next=over && !host.contains(over) && !over.closest('dialog,[role=dialog],.amr-bubble') ? over : null;
      if (next!==target) {
        letGo();
        target=next;
        if (next!==pointed) pointed=null;
        if (next) clearTimeout(dropTimer);
        // Behind a link is a page, and he may have to leave for it.
        if (next?.matches('a[href^="/"]') && !slow()) joints.prepare(side==='right'?'skate-right':'skate-left');
      }
      if (!next || event.buttons) return;
      if (pose==='aim') { aimAt(event.clientX,event.clientY); return; }
      // At once when the pointer slows down, and otherwise as soon as it has stopped.
      const slows=dart.speed<.5;
      if (pointTimer!==undefined && slows && pointTimer.slows) return;
      clearTimeout(pointTimer?.id);
      pointTimer={slows,id:setTimeout(()=>pointAt(dart.x,dart.y),slows?80:150)};
    }
    function feelFocus(event) {
      if (!puppet || !event.target.matches?.('a[href]:focus-visible,button:focus-visible') || host.contains(event.target) || event.target.closest('dialog,[role=dialog]')) return;
      const r=event.target.getBoundingClientRect();
      target=event.target; pointed=null;
      clearTimeout(dropTimer);
      const x=r.left+r.width/2,y=r.top+r.height/2;
      if (pose==='aim') aimAt(x,y); else pointAt(x,y);
      dropTimer=setTimeout(()=>{ if (pose==='aim') react('rest'); },2600);
    }
    // Something on the page is dragged about, and he helps.
    function help(down) {
      if (!puppet || !down.isPrimary || host.contains(down.target)) return;
      puppet.dip();
      if (quiet() || !down.target.closest?.(handles)) return;
      if (!slow()) joints.prepare('push');
      const listeners=new AbortController(), options={signal:AbortSignal.any ? AbortSignal.any([listeners.signal,abort.signal]) : listeners.signal,passive:true,capture:true};
      let turned=down.clientX, doing='';
      window.addEventListener('pointermove',e=>{
        if (e.pointerId!==down.pointerId) return;
        const way=e.clientX-turned;
        if (Math.abs(way)<44) return;
        turned=e.clientX;
        const next=(way<0)===(side==='right') ? 'push' : 'haul';
        if (next===doing && pose===doing || !(available() || helps && !urgent.has(pose) || pose===doing) || hold || drag || moving || seated.has(frame?.name) || !onStage()) return;
        doing=next;
        react(next);
      },options);
      for (const type of ['pointerup','pointercancel']) window.addEventListener(type,e=>{
        if (e.pointerId!==down.pointerId) return;
        listeners.abort();
        if (doing && pose===doing) react(doing==='push'?'let-go':'let-go-haul');
      },options);
    }
    // The ground moves under his feet when the window gets another size.
    let wideness=window.innerWidth, resizeTimer, nextSlip=0;
    function feelSize() {
      clearTimeout(resizeTimer);
      const now=performance.now();
      if (scene?.name==='am-ledge' && scene.n>12 && !scene.over && !sits()) { scene.over=true; scene.go(); }
      if (Math.abs(innerWidth-wideness)>130 && matchMedia('(hover: hover)').matches && now>nextSlip) {
        wideness=innerWidth; nextSlip=now+15000;
        perform('slip',false);
      }
      resizeTimer=setTimeout(()=>{ wideness=innerWidth; },900);
    }

    // A trailing sample catches a quick flick without a render on every pointer event.
    function look() {
      trailingGaze=undefined;
      if (puppet) {
        nextGaze=performance.now()+40;
        // He keeps his eyes on a pointer that rests, but not forever.
        if (live() && !quiet()) lookAt(pendingPoint.x,pendingPoint.y,3.4);
        return;
      }
      if (!canLook() || !calm()) return;
      nextGaze=performance.now()+60;
      const r=host.getBoundingClientRect();
      const x=pendingPoint.x-r.left-r.width/2, y=pendingPoint.y-r.top-r.height*.19;
      const axis=(v,was)=>Math.abs(v)>(was ? 14 : 24)?Math.sign(v):0;
      const slot=4+axis(x,gazeSlot%3!==1)+3*axis(y,gazeSlot<3||gazeSlot>5);
      if (slot!==gazeSlot || pose==='rest') { gazeSlot=slot;play('gaze',slot); }
      clearTimeout(gazeTimer);
      gazeTimer=setTimeout(()=>{if (pose==='gaze') react('rest');},1550);
    }
    /** His eyes go to a place of the window, and his head follows them. */
    function lookAt(x,y,time) {
      looked={x,y,at:performance.now()};
      const r=sprite.getBoundingClientRect();
      const across=facing*(x-r.left-r.width/2), down=y-r.top-r.height*.2;
      // Close to his face there is only his nose to look at.
      puppet?.look(across/Math.max(190,innerWidth*.3),down/Math.max(170,innerHeight*.36),time,{angle:Math.atan2(down,across),nose:Math.hypot(across,down-r.height*.03)<r.height*.13});
    }
    function gaze(event) {
      if (!puppet && (inline || !canLook()) || hold || quiet() || !live() ||
        (event.type==='pointermove' && (event.pointerType==='touch' || event.buttons))) return;
      pendingPoint={x:event.clientX,y:event.clientY};
      if (trailingGaze==null) trailingGaze=setTimeout(look,Math.max(0,nextGaze-performance.now()));
    }
    function targetAt(event) {
      const r=host.getBoundingClientRect();
      const x=(event.clientX-r.left)/r.width-.5, y=(event.clientY-r.top)/r.height;
      if (y<.34) return Math.abs(x)>.15 && y>.11 ? 'attentive' : 'pat';
      if (y>=1 || event.target.closest?.('.amr-label,.amr-caption')) return 'label';
      if (y>.72) return 'balance';
      if (y>.57) return 'jacket';
      return 'high-five';
    }
    let nextLean=0;
    function clearHover() { clearTimeout(hoverTimer); hoverZone=undefined; }
    function hover(event) {
      if (event.pointerType!=='mouse' || event.buttons || quiet() || hold) return;
      const zone=targetAt(event);
      if (zone===hoverZone) return;
      clearHover();
      hoverZone=zone;
      if (puppet && !slow()) joints.prepare('lean-in');
      hoverTimer=setTimeout(()=>{
        // On his face he looks at his own nose, and a hand that rubs him is no visit.
        if (zone==='pat' && puppet && joints.ready('am-look-around') || performance.now()-rubbed<900) return;
        if (host.matches(':hover') && available() && calm() && performance.now()>=nextHover) {
          nextHover=performance.now()+3500;
          // Now and then he bends down to whoever comes this close.
          const near=puppet && zone!=='balance' && performance.now()>=nextLean;
          if (near) nextLean=performance.now()+25000;
          cue(near?'lean-in':zone==='balance'?'glance':zone==='pat'?'bashful':'attentive',6500,true);
        }
      },390);
    }
    function endHold(cancel=false) {
      if (!hold) return;
      const contact=hold; hold=null;
      clearTimeout(contact.timer);
      clearTimeout(contact.preload);
      clearTimeout(contact.glance);
      contact.listeners.abort();
      if (contact.active || contact.rubbed || cancel) releaseUntil=performance.now()+580;
      if (!contact.active) {
        if (pose==='gaze') react('rest');
        return;
      }
      if (!cancel && contact.painted) {
        lastContact=contact.zone; contactIndex=contact.index; lastRelease=performance.now();
      }
      // Invalidate the pending play on release, while keeping the image cached.
      if (cancel || !contact.painted) react('rest');
      else contact.resume?.();
    }
    function onDown(event) {
      if (!event.isPrimary || event.button!==0) return;
      endHold(true);
      releaseUntil=0;
      if (!live() || quiet() || inline || moving) return;
      clearHover();
      // Whoever sits on an edge comes down.
      if (scene?.name==='am-ledge') { scene.over=true; scene.go(); }
      // He may be picked up next.
      if (directed) {
        if (puppet && !slow() && event.pointerType!=='touch') joints.prepare('am-lifted');
        if (!puppet || !joints.ready('dangle')) load(clips.carried[0]);
      }
      const zone=targetAt(event);
      const repeat=zone===lastContact && performance.now()-lastRelease<5200;
      const choices=responses(zone);
      const index=repeat?(contactIndex+1)%choices.length:0;
      const name=choices[index];
      figure.amrGyro=null;
      figure.amrTilt=null;
      delete figure.dataset.lean;
      const slot=zone==='pat'?1:zone==='balance'||zone==='label'?7:event.clientX<host.getBoundingClientRect().left+host.offsetWidth/2?3:5;
      clearTimeout(greetTimer);greeted=true;
      clearTimeout(gazeTimer);clearTimeout(trailingGaze);trailingGaze=undefined;
      if (puppet) {
        if (available()) play('gaze');
        lookAt(event.clientX,event.clientY);
      } else if (gazeImage || supported('gaze')) play('gaze',slot);
      const listeners=new AbortController();
      const options={signal:listeners.signal,passive:true,capture:true};
      hold={
        listeners,name,zone,slot,index,freeze:-1,
        preload:setTimeout(()=>preload(name),240),
        timer:setTimeout(()=>{
          if (!hold || !live()) return;
          // He has set off meanwhile.
          if (moving) { endHold(true); return; }
          hold.active=true;
          clearTimeout(gazeTimer);
          gazeSlot=4;
          play(name);
        },400)
      };
      let furthest=0, rubbing=false;
      window.addEventListener('pointermove',e=>{
        const x=e.clientX-event.clientX,y=e.clientY-event.clientY;
        if (e.pointerId!==event.pointerId || Math.hypot(x,y)<=12) return;
        // Most fingers only open the conversation. This one may pick him up.
        if (directed && puppet && !slow() && e.pointerType==='touch') joints.prepare('am-lifted');
        // A finger that goes back and forth rubs him. One that goes on in one direction carries him.
        if (directed && puppet && !slow() && e.pointerType==='touch' && !hold?.active) {
          furthest=Math.max(furthest,Math.abs(x));
          rubbing ||= Math.abs(x)<furthest-8;
          if (rubbing || Math.abs(x)<host.offsetWidth*.5) { clearTimeout(hold?.timer); if (hold) hold.rubbed=true; return; }
        }
        endHold(true);
        if (directed && (e.pointerType==='mouse' || Math.abs(x)>Math.abs(y))) lift(event);
      },options);
      for (const type of ['pointerup','pointercancel']) window.addEventListener(type,e=>{
        if (e.pointerId===event.pointerId) endHold(type==='pointercancel');
      },options);
      // Focus changes inside the window are normal during a press.
      window.addEventListener('blur',e=>{if(e.target===window)endHold(true);},options);
    }
    function cue(name,delay=12500,direct=false) {
      if (calm() && available() && (direct || performance.now()>=nextAmbient)) {
        nextAmbient=performance.now()+delay;react(name);
      }
    }
    function noteSelection() {
      clearTimeout(selectionTimer);
      if (!reading() || !live() || document.getSelection()?.isCollapsed) return;
      selectionTimer=setTimeout(()=>{
        if (!document.getSelection()?.isCollapsed) cue('highlight',15000);
      },700);
    }
    let searchTimer, nextSearch=0;
    function noteSearch(event) {
      clearTimeout(searchTimer);
      const field=event.target;
      if (!field.matches?.('input[type=search],input.lb-search-bar,input.blog-search') || event.isComposing) return;
      if (!field.value.trim()) {
        if (pose==='search') react('rest');
        return;
      }
      if (!live() || quiet() || performance.now()<nextSearch) return;
      searchTimer=setTimeout(()=>{
        if (field===document.activeElement && field.value.trim().length>1 && calm(field) && canLook()) {
          nextSearch=performance.now()+9000;
          react('search');
        }
      },620);
    }
    function welcome() {
      if (quiet() || !live() || !available() || pose==='gaze' || tracking()) return;
      if (inline) {
        if (!saved('sessionStorage','amr-chat-hello')) {
          remember('sessionStorage','amr-chat-hello','1');
          react(puppet && !slow() ? 'am-handshake' : 'wave');
        }
        return;
      }
      const now=new Date(),hour=now.getHours(),today=(now.getMonth()+1)+'-'+now.getDate();
      const mark='amr-greeting-v1';
      if (!saved('sessionStorage',mark)) {
        remember('sessionStorage',mark,'1');
        const holiday=window._holidayEngine?.detect?.()?.name || '';
        const islamic=/ramadan|eid/i.test(holiday);
        const festive=['1-1','12-31'].includes(today)||/new-year|christmas/i.test(holiday);
        cue(islamic?'lantern':festive?'celebrate':'wave',5500);
      } else if (reading()) cue('read');
      else if (location.pathname.includes('speaking')) cue('talk');
      else if (location.pathname.includes('mentoring')) cue('listen');
      else if (hour<6||hour>=21) cue('night');
      else if (hour<10) cue('coffee');
    }
    function weather() {
      // The portfolio already supplies public local conditions. No extra requests.
      const data=site==='portfolio' && window._weatherData;
      if (!data || !Number.isFinite(data.code) || !calm() || tracking()) return;
      const k='amr-sky-v1';
      if (saved('sessionStorage',k)) return;
      const scene = data.code>=51?'rain':data.temp<12?'cold':data.wind>=30?'wind':
        data.code<=1 && data.isDay && data.temp>=28?'sun':null;
      if (scene && available() && performance.now()>=nextAmbient) {
        remember('sessionStorage',k,'1');cue(scene);
      }
    }
    function syncMotion() {
      const wasOn = !!stopSensors;
      if (decision==='on' && live() && motionAvailable()) {
        stopSensors ||= followDevice(figure,name=>{
          if (inline || !calm()) return;
          if (name==='balance-start') {
            if (sequence===greetingSequence) react('rest');
          } else if (name.startsWith('gyro-')) {
            if (!canLook()) return;
            clearTimeout(greetTimer); greeted=true;
            react(name);
          } else if (available() || name==='pickup' || name==='pickup-book' || pose?.startsWith('gyro-')) react(name);
        },!inline,()=>!hold && performance.now()-lastScroll>500 &&
          !document.activeElement?.matches('input,textarea,select,[contenteditable=true]'));
        if (!wasOn && !inline) {
          if (!puppet && !gazeImage) load('amr-gaze').then(image=>{ if (image && !disposed) gazeImage=image; });
          if (pose && available()) react('rest');
        }
      } else {
        stopSensors?.();
        stopSensors=undefined;
        if (live() && (pose?.startsWith('gyro-') || wasOn && !inline && pose && available())) react('rest');
      }
    }
    async function enableMotion() {
      if (disposed || inline || !motionAvailable()) return false;
      const request=++permissionRequest;
      markOffered();
      const types=[window.DeviceOrientationEvent,window.DeviceMotionEvent].filter(Boolean);
      if (!types.length) return false;
      try {
        // Both permissions must be requested within the originating tap on iOS.
        const grants=await Promise.all(types.map(type=>type.requestPermission?.() ?? 'granted'));
        if (disposed || request!==permissionRequest) return false;
        const allow=grants.every(v=>v==='granted');
        decide(allow?'on':'off');
        if (allow && !quiet() && !puppet) load('life/physical');
        return allow;
      } catch {
        if (!disposed && request===permissionRequest) decide('off');
        return false;
      }
    }
    function disableMotion() {
      ++permissionRequest;
      markOffered();
      decide('off');
    }
    // Show the small poster first. Start the full rig on intent, in chat or
    // for an opted-in sensor session. Otherwise wait for a quiet moment.
    let figureDelay, figureIdle;
    function cancelFigureDelay() {
      clearTimeout(figureDelay);
      if (figureIdle !== undefined) window.cancelIdleCallback?.(figureIdle);
      figureIdle=undefined;
    }
    function wakeFigure() {
      cancelFigureDelay();
      if (!puppet && !quiet()) loadFigure();
    }
    for (const event of ['pointerenter','pointerdown','focus']) host.addEventListener(event,wakeFigure,opts);
    window.addEventListener('amr:tilt',()=>{if (decision==='on') wakeFigure();},opts);
    let greeted=false, greetTimer, weatherTimer;
    function reset() {
      ++sequence;
      held?.stage.remove();
      held=undefined;
      clearTimeout(fallbackTimer);
      clearTimeout(lipTimer);
      clearDetail();
      if (!inline) {
        if (quiet()) host.removeAttribute('aria-keyshortcuts');
        else host.setAttribute('aria-keyshortcuts','Shift+Enter');
      }
      clearHover();clearTimeout(trailingGaze);trailingGaze=undefined;
      clearTimeout(beatTimer);clearTimeout(gazeTimer);clearTimeout(selectionTimer);
      clearTimeout(searchTimer);clearTimeout(gustTimer);clearTimeout(windTimer);clearTimeout(climbTimer);
      clearTimeout(pointTimer?.id);clearTimeout(dropTimer);pointTimer=undefined;target=null;
      wind?.leave();onward=null;raise(0);
      scene=null;opening=undefined;game?.give();game=undefined;clearTimeout(rubTimer);clearTimeout(tapped?.timer);tapped=undefined;
      clearTimeout(scrollTimer);delete figure.dataset.scrolling;
      clearTimeout(sleepTimer);clearTimeout(greetTimer);clearTimeout(weatherTimer);
      endHold(true);
      clearTimeout(homeTimer);
      if (drag) release();
      if (moving || aside) stopWalking();
      after=null;
      pose=undefined;
      puppet?.run(false);
      rig?.AmrSkeleton.clear(sprite);
      syncMotion();
      cancelFigureDelay();
      if (!live()) return;
      if (inline || puppet || library.living || decision==='on') loadFigure();
      else if (!quiet()) figureDelay=setTimeout(()=>{
        if (window.requestIdleCallback) figureIdle=window.requestIdleCallback(wakeFigure,{timeout:2000});
        else wakeFigure();
      },8000);
      if (pendingReaction) {
        const next=pendingReaction;
        pendingReaction=undefined;
        react(next,{narration:next===narration});
      } else play(isCaught() ? 'am-caught' : 'rest');
      if (!greeted && !quiet() && !directed) {
        greetTimer=setTimeout(()=>{
          greeted=true;
          const before=sequence;
          welcome();
          if (!inline && sequence!==before) greetingSequence=sequence;
        },inline?160:950);
      }
      if (!inline && !quiet() && site==='portfolio') weatherTimer=setTimeout(weather,14000);
    }
    function setOpen(isOpen) {
      if (disposed || open===!!isOpen) return;
      open=!!isOpen;
      host.style.visibility=open?'hidden':'';
      host.style.pointerEvents=open?'none':'';
      if (open) host.setAttribute('aria-hidden','true');
      else host.removeAttribute('aria-hidden');
      reset();
    }
    /** He is somewhere else on the page, as in a tool. What belongs to his place stays. */
    function setAway(isAway) {
      if (disposed || away===!!isAway) return;
      away=!!isAway;
      host.toggleAttribute('data-away',away);
      // The tool is closed while he is out: he goes on, and then to his corner.
      if (lent && out && !away) { puppet?.run(live() && !quiet()); return; }
      reset();
    }
    /** Looks at something on the page, or straight ahead again. */
    function lookTo(element) {
      if (!live() || quiet() || !puppet) return;
      const r=element?.getBoundingClientRect();
      if (r?.width) lookAt(r.left+Math.min(r.width/2,110),r.top+r.height/2,2.6);
      else puppet.look(0,0,.1);
    }
    function destroy() {
      if (disposed) return;
      disposed=true;
      abort.abort(); observer?.disconnect();reset();puppet?.destroy();
      rig?.AmrProportions.clear(sprite);
      if (--library.users===0) libraries.delete(folder.href);
      figure.remove();cells.clear();mounted.delete(host);
      if (!inline) host.removeAttribute('aria-keyshortcuts');
      if (open) {
        host.style.visibility='';host.style.pointerEvents='';host.removeAttribute('aria-hidden');
      }
    }
    const observer=typeof IntersectionObserver!=='undefined'?new IntersectionObserver(entries=>{
      const inside=entries[entries.length-1].isIntersecting;
      // On his way to the next page he is out of the window, and not away.
      if (gone) return;
      if (inside!==visible) {visible=inside;reset();}
    }):null;
    if (!inline) {
      host.addEventListener('keydown',event=>{
        if (event.key!=='Enter' || !event.shiftKey || quiet() || !live()) return;
        event.preventDefault();
        if (event.repeat || hold) return;
        clearTimeout(greetTimer); greeted=true;
        const options=responses('label');
        const index=lastContact==='label' && performance.now()-lastRelease<5200
          ? (contactIndex+1)%options.length : 0;
        lastContact='label'; lastRelease=performance.now(); contactIndex=index;
        react(options[index]);
      },{signal:abort.signal});
      host.addEventListener('pointerdown',onDown,opts);
      host.addEventListener('click',e=>{
        if(e.detail && performance.now()<releaseUntil){e.preventDefault();e.stopImmediatePropagation();}
      },{capture:true,signal:abort.signal});
      host.addEventListener('contextmenu',e=>{if(hold)e.preventDefault();},{signal:abort.signal});
      host.addEventListener('pointerenter',hover,opts);
      host.addEventListener('pointermove',hover,opts);
      host.addEventListener('pointerleave',clearHover,opts);
      host.addEventListener('focus',()=>{if(host.matches(':focus-visible'))cue('listen');},opts);
      document.addEventListener('focusin',e=>{
        if (e.target!==host && e.target.matches?.('button:focus-visible,a[href]:focus-visible')) {
          const rect=e.target.getBoundingClientRect();
          gaze({clientX:rect.left+rect.width/2,clientY:rect.top+rect.height/2});
        }
      },opts);
      // Wait for a completed tap so a swipe never triggers a head turn.
      document.addEventListener('pointerup',e=>{
        if (e.isPrimary && !host.contains(e.target)) gaze(e);
      },opts);
      if (directed) {
        document.addEventListener('focusin',stepAside,opts);
        document.addEventListener('focusout',stepBack,opts);
        document.addEventListener('pointermove',feelPointer,opts);
        document.addEventListener('pointermove',feelRub,opts);
        document.addEventListener('pointermove',feelTarget,opts);
        for (const type of ['pointermove','pointerdown','keydown','wheel','touchmove']) window.addEventListener(type,stir,opts);
        host.addEventListener('pointerenter',approach,opts);
        host.addEventListener('click',feelTap,{capture:true,signal:abort.signal});
        document.addEventListener('input',feelTyping,opts);
        document.addEventListener('focusin',feelField,opts);
        document.addEventListener('focusout',feelField,opts);
        document.addEventListener('submit',feelField,opts);
        document.addEventListener('click',comeOver,opts);
        document.documentElement.addEventListener('pointerenter',()=>{ if (scene?.name==='am-leave') scene.over=true; },opts);
        document.documentElement.addEventListener('pointerleave',letGo,opts);
        document.addEventListener('focusin',feelFocus,opts);
        document.addEventListener('pointerdown',feelPointer,opts);
        document.addEventListener('pointerdown',help,opts);
        window.addEventListener('resize',feelSize,opts);
        host.addEventListener('pointerenter',fright,opts);
        window.addEventListener('scroll',()=>feelScroll(performance.now()),opts);
        window.addEventListener('scroll',()=>{ if (drag) return; clearTimeout(gustTimer); gustTimer=setTimeout(()=>{ if (pose==='gust') react('smooth'); },420); },opts);
      } else {
      document.addEventListener('selectionchange',noteSelection,opts);
      document.addEventListener('input',noteSearch,opts);
      document.addEventListener('click',e=>{
        const target=e.target.closest?.('button,a[href]');
        if (!target || host.contains(target)) return;
        const label=target.getAttribute('aria-label') || target.getAttribute('title') || target.textContent || '';
        if (/remove|unsave|unbookmark/i.test(label)) return;
        if (/bookmark|save article|save for later/i.test(label)) cue('sign',4500,true);
        else if (/copy link|save contact/i.test(label)) cue('nod',4500,true);
        else if (/review|testimonials|recommendations/i.test(label)) cue('bashful');
        else if (/view photo|open gallery|next photo/i.test(label)) cue('selfie');
        else if (/mentor|schedule|appointment/i.test(label)) cue('watch');
        else if (/search|find article/i.test(label)) cue('search');
        else if (/spotify|youtube|podcast/i.test(label)) cue('listen');
        else if (/books?|next article|read more/i.test(label)) cue('read');
      },opts);
      }
      window.addEventListener('scroll',()=>{
        if (!live()) return;
        lastScroll=performance.now();
        figure.amrGyro=null;
        figure.amrTilt=null;
        if (pose?.startsWith('gyro-')) react('rest');
        clearDetail();
        clearHover();
        if (hold) endHold(true);
        if (!figure.hasAttribute('data-scrolling')) figure.dataset.scrolling='';
        clearTimeout(scrollTimer);
        scrollTimer=setTimeout(()=>delete figure.dataset.scrolling,480);
      },opts);
      window.addEventListener('offline',()=>{
        offline=true;
        // The cable comes only from sheets that are here already.
        if (directed && puppet && joints.ready('am-cable')) perform('offline',true);
        else cue('caution',3500);
      },opts);
      window.addEventListener('online',()=>{if(offline){offline=false;if(!frame)reset();else if(!perform('online',true)) cue('online');}},opts);
    }
    // In the chat his hand can be held.
    if (inline) {
      host.addEventListener('pointerdown',()=>{ if (scene?.name==='am-handshake') scene.held=true; },opts);
      for (const type of ['pointerup','pointercancel','blur']) window.addEventListener(type,()=>{ if (scene) scene.held=false; },opts);
    }
    if (helps) document.addEventListener('pointerdown',help,opts);
    document.addEventListener('pointermove',gaze,opts);
    document.addEventListener('pointerdown',gaze,opts);
    // Someone who types is watched, and so is what comes by while the page moves.
    document.addEventListener('input',e=>{
      if (!puppet || !live() || quiet()) return;
      const r=e.target.getBoundingClientRect?.();
      if (r?.width) lookAt(r.left+Math.min(r.width,40+(e.target.value?.length ?? 0)*8),r.top+r.height/2,2.4);
    },opts);
    // He may dance while nobody is there. The page shows its first picture until the visitor is back.
    let hiddenAt=0;
    const danced='amr-caught-v1';
    document.addEventListener('visibilitychange',()=>{
      const dances=directed && !!puppet && !quiet() && !slow() && !open && !away && !mood && getComputedStyle(host).visibility!=='hidden' && !saved('sessionStorage',danced);
      if (document.hidden) hiddenAt=dances ? Date.now() : 0;
      reset();
      if (document.hidden && dances) joints.prepare('am-caught').then(ready=>{ if (ready && document.hidden && !disposed) puppet.show('am-caught',0,{take:true}); });
    },opts);
    /** The visitor was in another tab for a while, and finds him dancing. Once in a visit. */
    function isCaught() {
      const long=hiddenAt && Date.now()-hiddenAt>=15000;
      hiddenAt=0;
      if (!long || !puppet || mood || !joints.ready('am-caught')) return false;
      remember('sessionStorage',danced,'1');
      greeted=true;
      return true;
    }
    window.addEventListener('amr:tilt',syncMotion,opts);
    reduced.addEventListener?.('change',reset,opts);
    window.addEventListener('amr:data-mode',reset,opts);
    /** The sheets for what a hand can do to him, once a hand is close. */
    async function approach(event) {
      // A finger that comes opens the conversation, and needs none of them.
      if (!puppet || quiet() || slow() || event.pointerType==='touch') return;
      for (const name of touches) {
        if (!live()) return;
        await joints.prepare(name);
      }
    }
    /** What he will probably be asked for next. */
    function rehearse(names) {
      if (live() && !quiet() && puppet && !slow()) joints.fetchAhead(names.map(speechMotion).filter(joints.played));
    }
    function prepareReply(question) {
      if (!inline || !live() || quiet()) return;
      const name=replyPose(question);
      if (name) preload(name);
    }
    const controller={react,perform,settle,speak,speechReady,moveTo:next=>walkTo(next,true),side:()=>side,
      prepareReply,rehearse,work,equip:name=>!!((live() || away) && !quiet() && puppet && !slow() && equipped(name)),depart,arrive,light,setOpen,setAway,look:lookTo,enableMotion,disableMotion,motionStatus,markOffered,destroy};
    mounted.set(host,controller);
    if (!inline) announceMotion();
    if(observer) observer.observe(host);
    else {visible=true;reset();}
    return controller;
  }
  window.AmrSprite=Object.freeze({mount,replyPose,motionStatus});
})();
