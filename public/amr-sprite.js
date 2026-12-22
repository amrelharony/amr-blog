/* Full-body Amr for the portfolio and Fintech Bilinguals.
 * Same measured WebP frames, skeletal renderer and phone gestures as the book.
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
    coffee: ['amr-motion-coffee','01234567',[140,175,210,390,280,200,140,240],3]
  };
  for (const [i,name] of ['sun','rain','wind','cold','night','celebrate','lantern','book'].entries()) {
    clips[name] = ['amr-character',[8+i],[2100],8+i];
  }
  clips.pickup = clips.wave;
  clips.peek = clips.listen;
  clips.offline = clips.caution;
  clips.online = clips.approve;

  function followDevice(figure, gesture, playful = false) {
    const rad = Math.PI / 180
    let baseline, upright, gravitySign, lastLean, orientation
    let flat = false, lastGesture = -Infinity, lastPickup = -Infinity
    let heading, invertedSince, faceDownSince
    const peaks = new Map()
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
      if (!angles || z < .83) { heading = null; return }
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
      if (baseline?.angle !== angle) {
        if (baseline && playful) cue('look-around')
        baseline = { angle, side }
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
      // A 3° lean moves the head only four pixels on a phone. Keep a quiet
      // center, then move the head about 9–15 pixels on a deliberate turn.
      const lean = Math.sign(offset) * Math.min(10, Math.max(0, Math.abs(offset) - .05) * 52)
      const value = lean.toFixed(1) + 'deg'
      if (value !== lastLean) figure.style.setProperty('--amr-lean', value)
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
      figure.style.removeProperty('--amr-lean')
      if (figure.dataset) delete figure.dataset.lean
    }
  }

  function mount(host, {assets,site,inline=false}) {
    mounted.get(host)?.destroy();
    const folder = new URL(assets, document.baseURI);
    const figure = document.createElement('span');
    const sprite = document.createElement('span');
    const shadow = document.createElement('span');
    figure.setAttribute('aria-hidden','true');
    figure.className = 'amr-figure';
    sprite.className = 'amr-sprite';
    figure.style.cssText = 'display:block;position:absolute;inset:0;pointer-events:none;user-select:none;transform-origin:50% 96%;transform:rotate(var(--amr-lean,0deg));transition:transform .24s ease-out';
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
    let pendingReaction, gazeImage;
    let sequence=0, visible=false, open=false, disposed=false, hold, releaseUntil=0, nextGaze=0;
    let stopSensors, hoverTimer, hoverZone, trailingGaze, pendingPoint;
    let lastContact = '', lastRelease = -Infinity, nextHover = 0;
    let nextAmbient=0, lastScroll=-Infinity, gazeSlot=4, offline=!navigator.onLine;
    const live = () => !disposed && !open && visible && !document.hidden && host.isConnected;
    const reading = () => /\/(?:p\/|books(?:\.html)?\/?$)/.test(location.pathname);
    const calm = () => live() && !quiet() && !hold && !inline && performance.now()-lastScroll>480 &&
      !Array.from(document.querySelectorAll('dialog[open], [aria-modal="true"]:not([hidden]):not([aria-hidden=true])'))
        .some(el=>el.getClientRects().length && getComputedStyle(el).visibility==='visible') &&
      !document.activeElement?.matches('input,textarea,select,[contenteditable=true]');
    const available = () => !pose || pose==='rest' || pose==='gaze' || pose==='blink';
    // The greeting may still be downloading when the visitor looks around.
    // Let a fresh glance replace that greeting, never an intentional gesture.
    let greetingSequence = -1;
    const canLook = () => available() || sequence===greetingSequence;
    const url = file => new URL(file+'.webp',folder).href;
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
      if (rig || rigPending || quiet() || !live()) return;
      rigPending = import(new URL('rig.js?v=expressive-1',folder).href).then(engine => {
        if (disposed) return;
        rig = engine;
        if (live() && frame) render(frame);
      }).catch(() => { rigPending = undefined; }); // the sheet is independently usable
    }
    function render(state) {
      const {file,slot,name,image,beat,timing}=state;
      const cols = file==='amr-gaze' ? 3 : 4;
      const rows = file==='amr-gaze' ? 3 : file==='amr-character' ? 4 : 2;
      const position = (slot%cols*100/(cols-1))+'% '+(Math.floor(slot/cols)*100/(rows-1))+'%';
      const key = file+':'+slot;
      if (!cells.has(key)) cells.set(key,{file,index:slot,cols,position});
      const cell = cells.get(key);
      sprite.dataset.frame = key;
      sprite.dataset.pose = figure.dataset.pose = name;
      let surface;
      if (rig) {
        const {AmrProportions,AmrSkeleton} = rig;
        try {
          surface = AmrProportions.draw(sprite,cell,image,beat,true);
          if (surface) surface.canvas.style.cssText='display:block;width:100%;height:100%;pointer-events:none';
          const skeleton = AmrSkeleton.bind(cell,quiet());
          AmrSkeleton.draw(sprite,skeleton,surface,name,{timing,phase:name==='caution'?'invalid':undefined},beat,false);
        } catch {
          AmrSkeleton.clear(sprite);
          AmrProportions.clear(sprite);
          surface = null;
        }
      }
      sprite.style.background = surface ? '' : 'url("'+image.src+'") '+position+' / '+cols*100+'% '+rows*100+'% no-repeat';
    }
    function idle() {
      clearTimeout(sleepTimer);
      if (quiet() || !live()) return;
      sleepTimer=setTimeout(() => {
        if (!live()) return;
        if (available() && (inline || calm())) react('blink');
        else idle();
      }, 5100+Math.random()*4400);
    }
    async function play(name,slotOverride) {
      if (!live()) return;
      const [file,order,timing,still] = name==='gaze' ? clips.rest : clips[name];
      const id = ++sequence;
      pose = name;
      clearTimeout(beatTimer);
      clearTimeout(sleepTimer);
      const contact = hold?.active && hold.name===name ? hold : null;
      // While a new chat gesture downloads, already loaded eyes acknowledge
      // typing or thinking. A newer action owns the next frame immediately.
      if (inline && !quiet() && gazeImage && !cache.has(file) && !available()) {
        const slot=name==='write'?7:name==='think'?0:4;
        frame={file:'amr-gaze',slot,name:'gaze',image:gazeImage,beat:0,timing:[]};
        render(frame);
      }
      // A slow first download should still acknowledge the finger immediately.
      // Use a glance from the resting atlas until the hand gesture is ready.
      if (contact && gazeImage) {
        contact.glance = setTimeout(() => {
          if (hold!==contact || id!==sequence || !live()) return;
          frame={file:'amr-gaze',slot:contact.slot,name:'gaze',image:gazeImage,beat:0,timing:[]};
          render(frame);
        },45);
      }
      const image = await load(file);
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
      if (!image) {
        if (name!=='rest') return play('rest');
        // An offline first load must still leave a keyboard/touch chat control.
        if (!frame) {
          sprite.textContent='Amr';
          sprite.style.font='bold 14px/1.5 system-ui';
          sprite.style.textAlign='center';
        }
        return;
      }
      if (file==='amr-gaze') gazeImage=image;
      if (contact) contact.painted=true;
      if (!frame) sprite.textContent='';
      function paint(beat) {
        if (!live() || sequence!==id) return;
        const slot = slotOverride ?? (quiet() ? still : Number(order[beat]));
        frame={file,slot,name,image,beat,timing};
        render(frame);
        upgrade();
        if (name==='rest' || name==='gaze') {idle();return;}
        if (hold?.active && hold.name===name && slot===hold.freeze) {
          hold.resume=()=>paint(beat+1);
          return;
        }
        beatTimer=setTimeout(() => {
          if (id!==sequence || !live()) return;
          if (!quiet() && beat+1<order.length) paint(beat+1);
          else play('rest');
        }, quiet()?1600:timing[beat]);
      }
      paint(0);
    }
    function react(name) {
      if (!Object.hasOwn(clips,name) || disposed) return;
      // Chat can update before the first intersection callback. Do not let
      // a scheduled greeting interrupt a reply or a listening gesture.
      if (inline && !visible && !open && !document.hidden) {
        pendingReaction=name;
        return;
      }
      if (live() && (name!==pose || name==='rest')) {
        if (inline) { clearTimeout(greetTimer); greeted=true; }
        clearTimeout(gazeTimer); clearTimeout(trailingGaze); trailingGaze=undefined;
        gazeSlot=4;
        play(name);
      }
    }

    // A trailing sample catches a quick flick without a render on every pointer event.
    function look() {
      trailingGaze=undefined;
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
    function gaze(event) {
      if (!canLook() || hold || quiet() || !live() ||
        (event.type==='pointermove' && (event.pointerType==='touch' || event.buttons))) return;
      pendingPoint={x:event.clientX,y:event.clientY};
      if (trailingGaze==null) trailingGaze=setTimeout(look,Math.max(0,nextGaze-performance.now()));
    }
    function targetAt(event) {
      const r=host.getBoundingClientRect();
      const x=(event.clientX-r.left)/r.width-.5, y=(event.clientY-r.top)/r.height;
      if (y<.34) return Math.abs(x)>.15 && y>.11 ? 'attentive' : 'pat';
      if (y>.72) return 'balance';
      return 'high-five';
    }
    function clearHover() { clearTimeout(hoverTimer); hoverZone=undefined; }
    function hover(event) {
      if (event.pointerType!=='mouse' || event.buttons || quiet() || hold) return;
      const zone=targetAt(event);
      if (zone===hoverZone) return;
      clearHover();
      hoverZone=zone;
      hoverTimer=setTimeout(()=>{
        if (host.matches(':hover') && available() && calm() && performance.now()>=nextHover) {
          nextHover=performance.now()+3500;
          cue(zone==='balance'?'glance':zone==='pat'?'bashful':'attentive',6500,true);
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
      if (contact.active || cancel) releaseUntil=performance.now()+580;
      if (!contact.active) {
        if (pose==='gaze') react('rest');
        return;
      }
      if (!cancel) {lastContact=contact.zone; lastRelease=performance.now();}
      // Invalidate the pending play on release, while keeping the image cached.
      if (cancel || !contact.painted) react('rest');
      else contact.resume?.();
    }
    function onDown(event) {
      if (!event.isPrimary || event.button!==0) return;
      endHold(true);
      releaseUntil=0;
      if (!live() || quiet() || inline) return;
      clearHover();
      const zone=targetAt(event);
      const repeat=zone===lastContact && performance.now()-lastRelease<5200;
      const name=repeat && zone==='high-five'?'play':repeat && zone==='pat'?'bashful':zone;
      const slot=zone==='pat'?1:zone==='balance'?7:event.clientX<host.getBoundingClientRect().left+host.offsetWidth/2?3:5;
      clearTimeout(greetTimer);greeted=true;
      clearTimeout(gazeTimer);clearTimeout(trailingGaze);trailingGaze=undefined;
      if (gazeImage) play('gaze',slot);
      const listeners=new AbortController();
      const options={signal:listeners.signal,passive:true,capture:true};
      hold={
        listeners,name,zone,slot,freeze:clips[name][3],
        preload:setTimeout(()=>load(clips[name][0]),140),
        timer:setTimeout(()=>{
          if (!hold || !live()) return;
          hold.active=true;
          clearTimeout(gazeTimer);
          gazeSlot=4;
          play(name);
        },400)
      };
      window.addEventListener('pointermove',e=>{
        if (e.pointerId===event.pointerId && Math.hypot(e.clientX-event.clientX,e.clientY-event.clientY)>12) endHold(true);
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
    function welcome() {
      if (quiet() || !live() || !available() || pose==='gaze') return;
      if (inline) {
        if (!saved('sessionStorage','amr-chat-hello')) {
          remember('sessionStorage','amr-chat-hello','1');
          react('wave');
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
      if (!data || !Number.isFinite(data.code) || !calm()) return;
      const k='amr-sky-v1';
      if (saved('sessionStorage',k)) return;
      const scene = data.code>=51?'rain':data.temp<12?'cold':data.wind>=30?'wind':
        data.code<=1 && data.isDay && data.temp>=28?'sun':null;
      if (scene && available() && performance.now()>=nextAmbient) {
        remember('sessionStorage',k,'1');cue(scene);
      }
    }
    function syncMotion() {
      if (decision==='on' && live() && motionAvailable()) {
        stopSensors ||= followDevice(figure,name=>{
          if (!inline && calm() && (available() || name==='pickup' || name==='pickup-book')) react(name);
        },!inline);
      } else {
        stopSensors?.();
        stopSensors=undefined;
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
    let greeted=false, greetTimer, weatherTimer;
    function reset() {
      ++sequence;
      clearHover();clearTimeout(trailingGaze);trailingGaze=undefined;
      clearTimeout(beatTimer);clearTimeout(gazeTimer);clearTimeout(selectionTimer);
      clearTimeout(scrollTimer);delete figure.dataset.scrolling;
      clearTimeout(sleepTimer);clearTimeout(greetTimer);clearTimeout(weatherTimer);
      endHold(true);
      pose=undefined;
      rig?.AmrSkeleton.clear(sprite);
      syncMotion();
      if (!live()) return;
      if (pendingReaction) {
        const next=pendingReaction;
        pendingReaction=undefined;
        react(next);
      } else play('rest');
      if (!greeted && !quiet()) {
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
    function destroy() {
      if (disposed) return;
      disposed=true;
      abort.abort(); observer?.disconnect();reset();
      rig?.AmrProportions.clear(sprite);
      if (--library.users===0) libraries.delete(folder.href);
      figure.remove();cells.clear();mounted.delete(host);
      if (open) {
        host.style.visibility='';host.style.pointerEvents='';host.removeAttribute('aria-hidden');
      }
    }
    const observer=typeof IntersectionObserver!=='undefined'?new IntersectionObserver(entries=>{
      const inside=entries[entries.length-1].isIntersecting;
      if (inside!==visible) {visible=inside;reset();}
    }):null;
    if (!inline) {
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
      document.addEventListener('pointermove',gaze,opts);
      // Wait for a completed tap so a swipe never triggers a head turn.
      document.addEventListener('pointerup',e=>{
        if (e.isPrimary && !host.contains(e.target)) gaze(e);
      },opts);
      document.addEventListener('selectionchange',noteSelection,opts);
      document.addEventListener('click',e=>{
        const target=e.target.closest?.('button,a[href]');
        if (!target || host.contains(target)) return;
        const label=target.getAttribute('aria-label') || target.textContent || '';
        if (/bookmark|save article|save for later|copy link|save contact/i.test(label)) cue('nod');
        else if (/review|testimonials|recommendations/i.test(label)) cue('bashful');
        else if (/view photo|open gallery|next photo/i.test(label)) cue('look-around');
        else if (/spotify|youtube|podcast/i.test(label)) cue('listen');
        else if (/books?|next article|read more/i.test(label)) cue('read');
      },opts);
      window.addEventListener('scroll',()=>{
        if (!live()) return;
        lastScroll=performance.now();
        clearHover();
        if (hold) endHold(true);
        if (!figure.hasAttribute('data-scrolling')) figure.dataset.scrolling='';
        clearTimeout(scrollTimer);
        scrollTimer=setTimeout(()=>delete figure.dataset.scrolling,480);
      },opts);
      window.addEventListener('offline',()=>{offline=true;cue('offline',3500);},opts);
      window.addEventListener('online',()=>{if(offline){offline=false;if(!frame)reset();else cue('online');}},opts);
    }
    document.addEventListener('visibilitychange',reset,opts);
    window.addEventListener('amr:tilt',syncMotion,opts);
    reduced.addEventListener?.('change',reset,opts);
    window.addEventListener('amr:data-mode',reset,opts);
    const controller={react,setOpen,enableMotion,disableMotion,motionStatus,markOffered,destroy};
    mounted.set(host,controller);
    if (!inline) announceMotion();
    if(observer) observer.observe(host);
    else {visible=true;reset();}
    return controller;
  }
  window.AmrSprite=Object.freeze({mount});
})();
