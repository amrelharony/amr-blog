// Amr 2D renderer from The Bilingual Executive. Only the shipped pose maps are included here.
/* Measurements are in 192 × 256 stage units, even on the high resolution
   atlases. Keep the same reference for the gallery, page, tools and dialogs.
   Measurements don't require a device camera or live pose estimation. */
const coarse=matchMedia('(pointer:coarse)');
export const AmrProportions = (() => {
    'use strict';
    const master = Object.freeze({temple:62,crown:8,waist:157,ankle:229,sole:249});
    // Belt and shoulder registration for the two-row atlases.
    const groups={
        'life/suit':    [58,150,8,250,90,6,26,166],
        'life/play':    [57,146,10,246,88,5,21,178],
        'life/surprise':[58,153,10,248,92,4,36,149],
        'life/errands': [56,146,8,250,92,5,4,156],
        'life/desk':    [61,158,9,251,91,5,39,156],
        'executive/curiosity10':[62,158,10,249,93,3,25,166],
        'executive/keepsakes':[55,153,10,248,89,3,9,165],
        'executive/overtime':[58,150,10,248,91,2,1,183],
        'life/coach':   [58,152,9,250,92,5,0,160],
        'life/physical':[56,147,8,247,92,3,2,178],
        'life/reading': [62,167,10,251,88,7,32,164]
    };
    function layout(file) {
        const row=groups[file];
        if (!row) return;
        const [temple,belt,top,base,center,dx,left,right]=row;
        const k=master.temple/temple;
        const mid=Math.max(2+38*k,Math.min(center+dx,190-38*k));
        const x0=center-38,x1=center+38,d0=mid-38*k,d1=mid+38*k;
        // Wider props may need their own gutters, outside the head/torso.
        const l=Math.min(k,(d0-2)/Math.max(1,x0-left));
        const r=Math.min(k,(190-d1)/Math.max(1,right-x1));
        const x=[[0,d0-l*x0],[x0,d0],[x1,d1],[192,d1+r*(192-x1)]];
        const neck=top+Math.round(temple*1.31),ankle=base-19;
        const cap=Math.max(master.crown,top-3);
        const chin=cap+(neck-top)*Math.min(1.21,k);
        const y=[[0,Math.max(0,cap-top)],[top,cap],[neck,chin],[belt,master.waist],
            [ankle,master.ankle],[base,master.sole],[256,master.sole+256-base]];
        return {x,y};
    }
    const layers=new WeakMap();
    function clear(sprite) {
        const pair=layers.get(sprite);
        if(!pair)return;
        pair.canvas.remove();layers.delete(sprite);
        delete sprite.dataset.registration;
    }
    function canvas(sprite,name) {
        const node=document.createElement('canvas');
        node.className=name;
        node.width=384;node.height=512;node.setAttribute('aria-hidden','true');
        sprite.prepend(node);
        return node;
    }
    const original={x:[[0,0],[192,192]],y:[[0,0],[256,256]]};
    function draw(sprite,cell,image,beat=0,skinned=false) {
        const plan=cell.file && (layout(cell.file,cell.index) || (skinned && original));
        if (!plan || !image?.naturalWidth) return clear(sprite);
        let pair=layers.get(sprite);
        if (!pair) {
            const base=canvas(sprite,'amr-registration');
            pair={canvas:base,g:base.getContext('2d',{willReadFrequently:true})};layers.set(sprite,pair);
        }
        const {g}=pair;
        if (!g) return clear(sprite);
        const scale=image.naturalWidth/cell.cols/192;
        const [u,v]=cell.position.split(' ').map(parseFloat);
        const sx=Math.round(u*(image.naturalWidth-192*scale)/100);
        const sy=Math.round(v*(image.naturalHeight-256*scale)/100);
        const resolution=skinned && (scale<=1 || sprite.clientHeight<=155 || coarse.matches) ? 1 : 2;
        if (pair.canvas.width!==192*resolution) {
            pair.canvas.width=192*resolution;pair.canvas.height=256*resolution;
        }
        g.clearRect(0,0,pair.canvas.width,pair.canvas.height);
        // Use shared integer boundaries on the destination canvas. Adjacent
        // pieces meet at every device pixel ratio and at fractional CSS sizes.
        const axes=[plan.x,plan.y].map(axis=>axis.map(([src,dst])=>[src*scale,Math.round(dst*resolution)]));
        const [xs,ys]=axes;
        for (let i=1;i<xs.length;i++) for(let j=1;j<ys.length;j++) {
            const [x,l]=xs[i-1],[x1,r]=xs[i],[y,t]=ys[j-1],[y1,b]=ys[j];
            g.drawImage(image,sx+x,sy+y,x1-x,y1-y,l,t,r-l,b-t);
        }
        sprite.dataset.registration='true';
        return pair;
    }
    return Object.freeze({draw,clear});
})();

/* Frame-specific skeletons, in the same 192 × 256 coordinates as the
   registered artwork. The authored cells supply the large pose changes.
   Between those keys the spine, limbs, head and held object articulate
   relative to the measured joints of the current drawing. */
export const AmrSkeleton = (() => {
    'use strict';
    const W=192,H=256,step=8,nx=W/step+1,ny=H/step+1;
    const identity=[1,0,0,0];
    const midpoint=(a,b,u=.5)=>[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u];
    const clamp=(x,l=-1,h=1)=>Math.max(l,Math.min(h,x));
    const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
    // Slightly shorter inhale, a longer release and a varying pause. Shoulders,
    // elbows and coat tails sample this same rhythm with their own delay.
    function breathing(t) {
        const phase=1.55*t+.18*Math.sin(.68*t);
        return Math.sin(phase+.23*Math.sin(phase));
    }
    // Brow rises are in stage pixels. The neck moves a little later and
    // independently. Neither the scale nor the position of the face changes.
    const expressions={
        neutral:  [0,0,0,0,0],
        curious:  [.84,.22,.044,-.21,.04],
        focused:  [-.25,-.25,0,.28,.12],
        uncertain:[.12,.59,-.036,.12,.06],
        pleased:  [.42,.42,.013,-.18,.22],
        amused:   [.67,.39,.019,-.16,.33],
        shy:      [.17,.33,-.025,.67,.18],
        listening:[.72,.33,-.019,-.1,.06],
        surprise: [.89,.89,-.015,-.83,0],
        effort:   [-.41,-.23,.013,.64,.13],
        discovery:[.36,.9,.027,-.63,.17],
        studying: [-.19,.15,-.014,.75,.16],
        relief:   [.2,.18,.015,.41,.36],
        inviting: [.29,.71,.029,-.22,.11],
        alert:    [.39,.39,0,-.12,.04],
        braced:   [.15,.15,0,.12,.16]
    };
    const emotions={
        listen:'curious',attentive:'curious',approve:'pleased',thanks:'pleased',
        write:'focused',think:'focused',read:'focused',highlight:'focused',
        wave:'pleased',pickup:'pleased','pickup-book':'pleased',play:'amused',
        'high-five':'amused',bashful:'shy',pat:'pleased',peek:'curious',
        online:'relief',offline:'uncertain',nod:'pleased',shake:'surprise',
        cold:'effort',rain:'uncertain',lantern:'pleased',celebrate:'amused'
    };
    // Give each illustrated action a change of intention. Follow the
    // drawing's slot, even when the controller holds or skips a frame.
    const acting={
        'amr-motion-startle':['neutral','surprise','alert','braced','amused','relief','pleased','neutral'],
        'amr-motion-eyes-up':['neutral','alert','curious','discovery','inviting','curious','pleased','curious'],
        'amr-motion-think':['focused','studying','curious','studying','curious','discovery','inviting','pleased'],
        'amr-motion-coffee':['pleased','curious','studying','focused','relief','relief','pleased','pleased'],
        'life/suit':['studying','pleased','focused','pleased','surprise','curious','shy','relief'],
        'life/play':['curious','focused','amused','inviting','surprise','surprise','focused','relief'],
        'life/surprise':['inviting','focused','discovery','amused','studying','focused','studying','inviting'],
        'life/errands':['studying','focused','surprise','relief','surprise','effort','studying','relief'],
        'life/desk':['pleased','studying','focused','inviting','focused','curious','effort','focused'],
        'executive/curiosity10':['inviting','curious','studying','uncertain','pleased','discovery','amused','inviting'],
        'executive/keepsakes':['inviting','focused','studying','pleased','amused','focused','pleased','amused'],
        'executive/overtime':['focused','studying','listening','amused','studying','effort','surprise','surprise']
    };
    // Eye targets in head space for the watch, pen, flying paper, laptop,
    // camera and phone. The look anticipates the head and fades on release.
    function sightline(file,slot) {
        switch(file) {
            case 'life/suit': return slot>=4 && slot<=5 ? [.38,-.8] : null;
            case 'life/errands': return slot===2 ? [.48,.74] : slot===5 ? [-.8,-.68] : slot===6 ? [-.66,.1] : null;
            case 'life/play': return slot===2 ? [-.68,.02] : slot===4 || slot===5 ? [-.45,.76] : null;
            case 'life/surprise': return slot===2 ? [0,.66] : null;
            case 'executive/curiosity10': return slot===5 || slot===6 ? [.74,.69] : null;
            case 'executive/keepsakes': return slot>=6 ? [-.8,-.3] : null;
            case 'executive/overtime': return slot===2 ? [.4,-.6] : slot===7 ? [.76,-.58] : null;
            case 'amr-motion-think': return slot>=2 && slot<=4 ? [.52,-.6] : null;
        }
    }
    // One continuous weight transfer per clip, with the return delayed
    // until the arm has finished. A held touch settles without looping.
    const stance={wave:.72,pickup:.72,'high-five':-.95,play:.86,attentive:-.48,listen:-.48,
        bashful:.65,hair:.54,bird:-.68,catch:-.84,mini:.52,selfie:-.62,call:.47};
    function arc(value,from,to) {
        const u=clamp((value-from)/(to-from),0,1);
        return u*u*(3-2*u);
    }
    // Axes are in screen space. The controller has already normalized
    // orientation and obtained permission. A mirrored sheet needs the
    // horizontal component in its own space exactly once.
    const turns={
        'gyro-turn-left':[-1,0,0], 'gyro-turn-right':[1,0,0],
        'gyro-sweep-left':[0,-1,0], 'gyro-sweep-right':[0,1,0],
        'gyro-pitch-forward':[0,0,1], 'gyro-pitch-back':[0,0,-1],
        'gyro-twist':[1,0,0]
    };
    const progress=(s,u)=>clamp((s.offset+s.duration*u)/s.total,0,1);
    // The volunteered sensor vector is a continuous pose, independent of
    // one-shot gesture clips. A critically damped spring would arrive at
    // exactly zero. A little lighter damping gives the hands one soft
    // follow-through without a repeated bounce. Integrate at bounded steps
    // so a slow frame or a phone changing refresh rate cannot amplify it.
    function balanceSignal(s,sample,elapsed,now) {
        const state=s.balance ||= {x:0,y:0,z:0,vx:0,vy:0,vz:0,nodAt:-Infinity,nodReady:true};
        const age=sample ? now-sample.at : Infinity;
        const fade=Number.isFinite(age) && age>=-25 ? 1-arc(age,120,350) : 0;
        const curve=v=>{
            const a=Math.abs(v);
            return Number.isFinite(a) ? clamp(v)*arc(a,.015,.085)*1.84/(1+.84*Math.min(a,1))*fade : 0;
        };
        const lateral=curve(sample?.roll),y=curve(sample?.pitch),z=curve(sample?.yaw);
        const x=clamp(lateral+.44*z);
        const seconds=elapsed/1000,steps=Math.ceil(seconds/.012);
        for (let i=0;i<steps;i++) {
            const h=seconds/steps;
            state.vx+=h*(324*(x-state.x)-29*state.vx);
            state.vy+=h*(324*(y-state.y)-29*state.vy);
            state.vz+=h*(225*(z-state.z)-24*state.vz);
            state.x+=h*state.vx;state.y+=h*state.vy;state.z+=h*state.vz;
        }
        const demand=Math.abs(state.y);
        if (demand<.43) state.nodReady=true;
        if (demand>.75 && state.nodReady && now-state.nodAt>900) {
            state.nodAt=now;state.nodReady=false;
        }
        const nod=Math.sin(Math.PI*clamp((now-state.nodAt)/455,0,1))**2;
        const brace=clamp(Math.max(Math.abs(state.x),demand,.84*Math.abs(state.z)),0,1);
        const moving=brace>.003 || Math.abs(x)+Math.abs(y)+Math.abs(z)>.003 || nod>.01;
        return {continuous:true,x:clamp(state.x),y:clamp(state.y),turn:clamp(state.z),roll:lateral,
            lagX:clamp(state.vx*.095),lagY:clamp(state.vy*.095),brace,nod,moving,
            look:[clamp(1.12*x+.12*z),clamp(1.15*y)]};
    }
    function gyroscope(s,u,now,elapsed,scrolling,pointer) {
        const sheet=turns[s.pose],rate=s.tracking.amrGyro,tilt=s.tracking.amrTilt;
        // A held orientation can outlast the stream of rotation rates.
        const sample=rate && now-rate.at<160 ? rate :
            tilt ? {roll:tilt.roll,pitch:tilt.pitch,yaw:tilt.yaw,at:now} : rate;
        if (s.rig.balance || s.rig.outfit) {
            const blocked=scrolling || document.activeElement?.matches('input,textarea,select,[contenteditable=true]') ||
                s.tracking.closest?.('[data-yielding],[data-dragging]');
            let target=sample;
            if (!blocked && sheet) {
                // A large gesture accents the live pose without swapping his
                // face or mirroring the jacket. Preserve the other axes.
                const t=progress(s,u);
                const strength=arc(t,0,.23)*(1-arc(t,.48,.93));
                const [z,x,y]=sheet;
                const twist=s.pose==='gyro-twist';
                const active=sample && now-sample.at<140 ? sample : null;
                const mix=(key,value)=>(active?.[key]||0)*(1-strength*Math.abs(value))+value*strength;
                const steering=twist ? (s.twist||1)*(1-1.42*arc(t,.33,.63)) : z;
                target={at:now,yaw:mix('yaw',steering),roll:mix('roll',x),pitch:mix('pitch',twist ? .52 : y)};
            }
            return balanceSignal(s,blocked ? null : target,elapsed,now);
        }
        s.balance=null;
        if (scrolling || !sheet && (!sample || pointer) ||
            s.tracking.closest?.('[data-yielding],[data-dragging]') ||
            document.activeElement?.matches('input,textarea,select,[contenteditable=true]')) return;
        const sign=s.tracking.amrGyroMirror ? -1 : 1;
        if (!sheet && s.pose!=='rest' && s.pose!=='gaze') {
            // A nearby hand, a prop, or a line of dialogue owns the gaze.
            // Otherwise let a standing character acknowledge a slow turn
            // without moving the wrists away from the current task.
            const r=s.rig;
            if (r.air || r.gait || r.faceGrip || r.dialogue || r.ear || r.atHead ||
                r.look || r.writing || r.seated || r.fixed || r.intent==='studying' ||
                r.intent==='focused' || emotions[s.pose]==='focused' ||
                now-sample.at>200 || now<sample.at-25) return;
            const x=clamp(.7*sample.roll+.6*sample.yaw),y=clamp(sample.pitch);
            if (!(Math.abs(x)+Math.abs(y)>.03)) return;
            return {glance:true,look:[sign*.73*x,.65*y],x:0,y:0,turn:0,roll:0,brace:0};
        }
        let yaw,roll,pitch,follow,lead;
        if (sheet) {
            [yaw,roll,pitch]=sheet;
            // Across the entire clip, the eyes find the target first.
            // A fast twist unwinds once. His feet settle after his palms.
            const t=progress(s,u);
            lead=arc(t,0,.17)*(1-arc(t,.49,.88));
            follow=arc(t,.06,.35)*(1-arc(t,.62,1));
            if (s.pose==='gyro-twist') {
                yaw=s.twist || 1;
                lead-=.36*arc(t,.53,.71)*(1-arc(t,.73,.98));
            }
        } else {
            // A low-speed cue only. Discard invalid or stale samples and
            // let the shoulders ease home when the device stops turning.
            const age=now-sample.at;
            if (!Number.isFinite(age) || age < -25 || age>=550) return;
            const rate=v=>Number.isFinite(v) ? clamp(v) : 0;
            yaw=rate(sample.yaw);roll=rate(sample.roll);pitch=rate(sample.pitch);
            const speed=Math.max(Math.abs(yaw),Math.abs(roll),Math.abs(pitch));
            const gain=(1-arc(age,80,295))*arc(speed,.015,.08);
            if (gain*speed<.003 && !s.gyro) return;
            // Redistribute sensitivity toward gentle turns without
            // changing the direction of a diagonal movement.
            lead=1.56*gain/(1+1.36*speed);
            follow=lead*.72;
        }
        const across=sign*clamp(.87*yaw+.71*roll);
        const mix=sheet ? 1 : 1-Math.exp(-elapsed/108);
        const trail=(key,target)=>target*mix+(s.gyro?.[key] || 0)*(1-mix);
        const x=trail('x',across*follow),y=trail('y',pitch*follow);
        if (!sheet && Math.max(Math.abs(x),Math.abs(y),Math.abs(across*lead),Math.abs(pitch*lead))<.003) return;
        return {x,y,look:[across*lead,.83*pitch*lead],turn:sign*yaw*follow,
            roll:sign*roll*follow,brace:sheet ? follow : Math.max(Math.abs(x),Math.abs(y)),
            pitched:!!sheet && !!pitch};
    }
    function gesture(s,u) {
        const {rig,pose}=s;
        const gyro=s.gyro?.glance ? null : s.gyro;
        const t=progress(s,u);
        const weight=stance[pose] || 0;
        const lean=gyro ? clamp(.9*gyro.x+.45*gyro.y) : weight*arc(t,0,.33)*(1-arc(t,.58,1));
        const reveal=rig.look || rig.thumbs || rig.point || rig.pinching;
        // A single intake of breath for a surprise. Resist the unexpected
        // movement, then ease the shoulders and eyebrows back down.
        const accent=(reveal || rig.intent==='surprise') && s.duration>=175 ?
            arc(u,0,.3)*(1-arc(u,.44,1)) : 0;
        return {lean,accent,gyro};
    }
    function expression(s,elapsed,phase) {
        const e=s.expression ||= {left:0,right:0,angle:0,dip:0,squint:0};
        const still=s.still || !s.tracking || s.rig?.dialogue || s.rig?.faceGrip ||
            s.tracking.closest?.('[data-scrolling],[data-yielding],[data-dragging]');
        let name=still?'neutral':s.rig?.ear?'listening':s.rig?.intent || emotions[s.pose];
        if (!still && s.pose==='glance' && s.rig?.slot===3) name='curious';
        if (!still && (phase==='invalid' || phase==='worse')) name='uncertain';
        if (name==='pleased' && ['same','preview','changed','calculating'].includes(phase)) name='focused';
        const [left,right,angle,dip,squint]=Object.hasOwn(expressions,name)?expressions[name]:expressions.neutral;
        const face=1-Math.exp(-elapsed/82),neck=1-Math.exp(-elapsed/165);
        const emphasis=still ? 0 : s.gesture?.accent || 0;
        const gyro=still ? null : s.gyro;
        const arch=gyro ? .44*gyro.brace-.29*gyro.y : 0;
        const tilt=gyro ? .38*gyro.x : 0;
        e.left+=(left+.14*emphasis+arch-tilt-e.left)*face;
        e.right+=(right+.24*emphasis+arch+tilt-e.right)*face;
        e.squint+=(squint+(gyro?.brace || 0)*.19-e.squint)*face;
        e.angle+=(angle+(gyro?.roll || 0)*.024-e.angle)*neck;
        e.dip+=(dip-.52*emphasis+(gyro?.y || 0)*(gyro?.pitched ? .18 : .59)-e.dip)*neck;
        return e;
    }
    const move=(m,[x,y])=>[m[0]*x-m[1]*y+m[2],m[1]*x+m[0]*y+m[3]];
    // Compose a local rotation at a bind-space joint with its parent's affine transform.
    function bone(parent,[x,y],angle,dx=0,dy=0) {
        const c=Math.cos(angle),s=Math.sin(angle);
        const a=parent[0]*c-parent[1]*s,b=parent[0]*s+parent[1]*c;
        return [a,b,(parent[0]-a)*x-(parent[1]-b)*y+parent[2]+dx,
            (parent[1]-b)*x+(parent[0]-a)*y+parent[3]+dy];
    }
    // Two-link inverse kinematics. Keep the illustrated bend direction even
    // when the limb is near full extension or partly hidden behind an object.
    function reach(root,mid,end,parent,goal,uncertain) {
        const a=move(parent,root),b=move(goal,end),d=distance(a,b);
        const l=distance(root,mid),r=distance(mid,end);
        const baseline=midpoint(move(parent,mid),move(goal,mid),l/Math.max(1,l+r));
        let joint=baseline;
        if (!uncertain && d>2 && l>2 && r>2) {
            const u=(l*l+d*d-r*r)/(2*d),v=Math.sqrt(Math.max(0,l*l-u*u));
            const dx=(b[0]-a[0])/d,dy=(b[1]-a[1])/d;
            const bend=(end[0]-root[0])*(mid[1]-root[1])-(end[1]-root[1])*(mid[0]-root[0]);
            const h=Math.sign(bend)*v;
            const target=[a[0]+dx*u-dy*h,a[1]+dy*u+dx*h];
            joint=midpoint(baseline,target,Math.min(1,Math.abs(bend)/(d*6),1.8/Math.max(.01,distance(baseline,target))));
        }
        function link(p,q,u,v) {
            const angle=Math.atan2(v[1]-u[1],v[0]-u[0])-Math.atan2(q[1]-p[1],q[0]-p[0]);
            const [x,y]=midpoint(p,q),[tx,ty]=midpoint(u,v);
            return bone(identity,[x,y],clamp(Math.atan2(Math.sin(angle),Math.cos(angle)),-.13,.13),tx-x,ty-y);
        }
        return [link(root,mid,a,joint),link(mid,end,joint,b),goal];
    }

    const cached=new WeakMap();
    // Slots where the lids are closed, the gaze is fixed on a book, or
    // glasses cover the eyes. Preserve the painted eyelid and pupil detail.
    const fixedEyes={
        'amr-character':[1,8,10,12,13,15], 'executive/dialogue':[7],
        'executive/expression':[0,6], 'amr-motion-bashful':[2,3],
        'amr-motion-cheer':[2,4], 'amr-motion-coffee':[4,5],
        'amr-motion-delight':[2], 'amr-motion-eyes-down':[1,2],
        'amr-motion-high-five':[4,6], 'amr-motion-idle':[4,5],
        'amr-motion-pat':[1,2,3], 'amr-motion-poke':[4,6],
        'amr-motion-think':[0], 'amr-motion-wave':[5], 'amr-motion-startle':[5],
        'amr-motion-write':[1,2,3,4,5,7], 'life/coach':[4,5],
        'life/physical':[6], 'life/reading':[1,2,3,5,6],
        'life/suit':[0], 'life/play':[6,7], 'life/desk':[1,2,4,5,6,7],
        'life/errands':[0,1,7], 'life/surprise':[1,4,5,6],
        'executive/curiosity10':[2], 'executive/keepsakes':[1,2,5],
        'executive/overtime':[0,1,4,5]
    };
    // One entry per slot, bit 0 for the screen-right hand, bit 1 for
    // screen-left. Wrists inside pockets follow the pelvis. In those frames
    // a fingertip estimate is actually on the cloth underneath the cuff.
    const pockets={
        'scenes/weather-wind':'3001',
        'amr-gaze':'333333333', 'amr-character':'3311000011000000',
        'amr-motion-attention':'33333333', 'amr-motion-bashful':'33311113',
        'amr-motion-cheer':'00000013', 'amr-motion-coffee':'11111111',
        'amr-motion-curious':'33311113', 'amr-motion-delight':'30000003',
        'amr-motion-eyes-down':'33333333', 'amr-motion-high-five':'31111113',
        'amr-motion-pat':'33333103', 'amr-motion-poke':'32000003',
        'amr-motion-think':'11111111', 'amr-motion-wave':'11111111',
        'amr-motion-startle':'33000003'
    };
    const palms={
        'amr-motion-startle':'00331000','life/physical':'03300000',
        'amr-motion-poke':'00031030','amr-motion-cheer':'03030000',
        'amr-motion-curious':'00000220','executive/dialogue':'00000200',
        'life/suit':'00003202','life/play':'00031300','life/errands':'00000200',
        'executive/curiosity10':'00000002','executive/keepsakes':'00000010',
        'executive/overtime':'00110002'
    };
    function contacts(file,slot) {
        // The ear-to-palm contact is measured in the listening keys.
        // Pivot the wrist around that contact as the head turns.
        const ear=file==='amr-motion-curious' ? (slot===3?[67,84]:slot===4?[76,79]:null)
            : file==='executive/dialogue' && slot===6 ? [72,68] : null;
        const atHead=file==='amr-motion-pat' && slot===5 ||
            file==='amr-motion-bashful' && slot>=3 && slot<=5 ||
            file==='amr-motion-think' && [2,3,4,7].includes(slot) ||
            file==='life/suit' && slot===6 || file==='life/coach' && slot===4 ||
            file==='life/desk' && slot===1 || file==='executive/curiosity10' && slot===3 ||
            file==='executive/overtime' && (slot===2 || slot===3);
        const clasp=file==='amr-motion-cheer' && (slot===2 || slot===4) ||
            file==='executive/expression' || file==='executive/dialogue' && slot<4;
        const wave=file==='amr-motion-wave' && slot>=2 && slot<=5;
        const highFive=file==='amr-motion-high-five' && slot===3;
        // For a one-handed prop, only the other side can gesture. The
        // laptop, signed book, phone and papers must never follow a wave.
        const open=wave || highFive ? 2 : Number(palms[file]?.[slot] || 0);
        const thumbs=file==='amr-motion-delight' && slot===6 ? 3 :
            file==='life/coach' && slot===7 || file==='amr-motion-cheer' && slot===6 ? 2 : 0;
        const point=file==='amr-motion-think' && slot===6 || file==='executive/dialogue' && slot===4;
        const pinching=file==='life/play' && (slot===1 || slot===2);
        const lapels=file==='life/suit' && slot>0 && slot<4 || file==='amr-motion-pat' && slot===6;
        const writing=file==='life/desk' && (slot===4 || slot>=6) || file==='amr-motion-write' && [2,3,5,7].includes(slot) ||
            file==='executive/keepsakes' && slot===2 || file==='life/reading' && (slot===5 || slot===6);
        return {ear,atHead,clasp,wave,highFive,open,thumbs,point,pinching,lapels,writing,pockets:Number(pockets[file]?.[slot] || 0),
            fixedEyes:!!fixedEyes[file]?.includes(slot)};
    }
    // Read the silhouette of the registered drawing. On a crossover step
    // the nearer shin leads. A joint behind a prop is still needed to skin
    // the limb but must not become an interactive hand or shoe on the prop.
    function placeLimbs(file,slot,p,detail) {
        if (file==='amr-character' && slot===9) {
            // The umbrella shaft was mistaken for the middle of his face.
            p[0]=[105,81];p[9]=[118,201];p[10]=[83,201];
        }
    }
    function bind(cell,still=false) {
        if (still || window.navigator?.connection?.saveData || !cell?.file) return;
        if (cached.has(cell)) return cached.get(cell);
        const file=cell.bindFile || cell.file,slot=cell.bindIndex ?? cell.index;
        const code=tracks[file]?.slice?.(36*slot,36*slot+36);
        if (code?.length!==36) return;
        const bytes=atob(code);
        const p=Array.from({length:13},(_,i)=>[bytes.charCodeAt(i*2),bytes.charCodeAt(i*2+1)]);
        const detail=landmarks(file,slot);
        const contact=contacts(file,slot);
        const occluded=placeLimbs(file,slot,p,detail);
        // Occlusions and long straight props can attract fingertip landmarks.
        // Never flex a graphic, a tool label or the other arm as a finger.
        for(const digit of detail.digits) {
            const radius=file==='amr-motion-high-five' || file==='life/suit' ? 56 : 45;
            if (contact.pockets&(1<<digit.k) || contact.clasp ||
                contact.atHead && digit.k===1 || occluded===5+digit.k ||
                file==='executive/curiosity10' && (slot===2 || slot>=4 && digit.k===0) ||
                file==='executive/overtime' && (slot===5 || slot===6) ||
                file==='life/play' && slot===6 ||
                distance(digit.tip,p[5+digit.k])>radius) digit.confidence=0;
        }
        const shoulders=midpoint(p[1],p[2]),hips=midpoint(p[7],p[8]);
        const neck=midpoint(shoulders,p[0],.37),grip=midpoint(p[5],p[6]);
        const gait=file==='run' || file==='amr-motion-walk' || file==='executive/transfer10' && slot<4;
        const air=/^amr-motion-(carry|swing|fall|fly)$/.test(file);
        const free=file==='run' || air || /^amr-(motion-(walk|wave|attention|eyes-up|eyes-down|idle|high-five|pat|poke|cheer|land|delight|startle|curious|bashful)|gaze)$/.test(file) ||
            (file==='amr-character' && slot<8) || (file==='executive/dialogue' && slot>=4) || file==='executive/expression' ||
            file==='executive/outfits10' || file==='life/physical' || (file==='life/day' && slot<4) ||
            file==='life/suit' || file==='life/play' && slot<4 || file==='amr-motion-think' ||
            file==='executive/overtime' && slot!==1 && slot<4;
        // The ladder, trolley, vault, lever and toolbox stand on the ground.
        // Their registered contact frames provide the large changes of grip.
        const fixed=(file==='executive/summit10' || file==='executive/burden10') && slot>=4 ||
            (file==='executive/vault' || file==='executive/controls') && slot<4 ||
            file==='executive/efficiency' || (file==='executive/atelier10' && slot===3) ||
            file==='life/play' && slot===6;
        const propHand=contact.writing || file==='executive/curiosity10' && slot>=3 || file==='life/coach' && slot>=4 ||
            file==='life/desk' && slot===1 || file==='life/errands' && slot===5 ||
            file==='executive/overtime' && slot===7 ? 0 :
            file==='executive/keepsakes' && slot>=6 || file==='executive/overtime' && slot===1 ? 1 : -1;
        const rig={file,slot,p,shoulders,hips,neck,grip:propHand<0?grip:p[5+propHand],propHand,gait,air,free,low:bytes.charCodeAt(26),
            balance:file==='life/physical' && slot===3,
            outfit:file.startsWith('scenes/weather-') || file==='amr-character' && slot>=8,
            detail,occluded,...contact,look:sightline(file,slot),intent:acting[file]?.[slot],
            fixed,seated:file==='executive/perch' && slot<4,
            faceGrip:!free && (Math.min(distance(p[0],p[5]),distance(p[0],p[6]))<48 ||
                file==='executive/curiosity10' && slot===2 || file==='executive/overtime' && slot===6 ||
                file==='amr-motion-coffee' && (slot===3 || slot===4)),
            dialogue:file==='executive/dialogue' && slot<4};
        cached.set(cell,rig);
        return rig;
    }
    // A grip moves as a single rigid object, even for two-handed tools.
    // The measured wrists follow it via IK, with the arms absorbing the motion.
    function contact(rig,beat,phase,u,breath) {
        const action=beat?.action,side=beat?.side==='left'?-1:beat?.side==='right'?1:0;
        const pulse=Math.sin(Math.PI*u),follow=Math.sin(2*Math.PI*u);
        // One bounded stroke per contact. Both wrists follow the same
        // transform and return to the illustrated grip at either boundary.
        if (beat?.move) {
            const weight=.6+.4*beat.level;
            switch (beat.move) {
                case 'reach': return [side*1.35*pulse,-1.4*pulse,.012*side*pulse];
                case 'settle': return [0,.55*pulse,0];
                case 'press': case 'mark': case 'stamp':
                    return [side*1.45*pulse,1.85*pulse-.6*follow,-.017*side*follow];
                case 'write': return [2*follow,.6*follow-.8*pulse,-.026*follow];
                case 'release': return [-1.8*pulse,-1.4*pulse,.03*pulse];
                case 'scan': case 'trace': return [2.4*follow,-.9*pulse,.016*follow];
                case 'adjust': case 'dial': case 'turn':
                    return [1.9*side*pulse,-.45*pulse,.037*(side || 1)*pulse];
                case 'compare': case 'balance':
                    return [side*1.9*pulse,-.9*pulse,side*.043*weight*pulse];
                case 'sort': case 'move': case 'measure': case 'plot':
                    return [(side || 1)*2.4*pulse,-1.1*pulse,.021*follow];
                case 'inspect': case 'listen': return [.65*side*pulse,-1.55*pulse,.013*follow];
                case 'present': case 'lift': case 'open':
                    return [.5*side*pulse,-2.4*weight*pulse,.012*follow];
                case 'place': case 'build': case 'connect': case 'guard':
                    return [1.35*side*pulse,-1.5*follow,.015*side*pulse];
            }
        }
        const check=phase==='invalid' || phase==='worse' || phase==='changed';
        const present=phase==='improved' || phase==='positive';
        const pen=rig.file==='amr-motion-write' || beat?.icon==='pencil' || rig.file==='life/desk' && rig.slot>3;
        // Keep the laptop base and the tall paper stack level. The upper
        // arms absorb their weight while the free hand greets the reader.
        if (rig.file==='executive/curiosity10' && rig.slot>=4) return [0,-.42*breath,0];
        if (rig.file==='executive/overtime' && (rig.slot===5 || rig.slot===6))
            return [0,(rig.slot===6 ? 1.65 : .95)*pulse*pulse,0];
        if (rig.writing) return [0,-.38*breath,0];
        if (rig.file==='executive/keepsakes') {
            if (rig.slot===5) return [0,-1.28*pulse,0];
            if (rig.slot>=6) return [-.55*pulse,-.84*pulse,-.009*follow];
        }
        if (rig.file==='life/surprise' && (rig.slot===3 || rig.slot===7))
            return [0,-1.76*pulse,0];
        const stamp=action==='stamp' || rig.file==='life/audit' && rig.slot>5;
        if (stamp || action==='tap' || action==='pulse' || rig.file==='life/desk' && !pen) {
            const press=stamp?2.6:1.5;
            return [0,press*pulse-.65*follow,-.013*side*follow];
        }
        if (rig.file==='life/measures' && rig.slot<4) {
            const tilt=rig.slot<2?-1:1;
            return [.6*tilt*pulse,-pulse,.045*tilt*pulse];
        }
        if (rig.file==='executive/burden10') {
            const weight=[.4,1,2,.35][rig.slot] || 0;
            return [0,weight*pulse+.4*breath,-weight*.009*pulse];
        }
        if (pen) return [1.8*follow,-pulse+.5*breath,-.03*follow];
        if (action==='transfer' || action==='move' || action==='grow' || beat?.icon==='tape')
            return [(side || 1)*2.2*pulse,-1.1*pulse,.021*follow];
        if (beat?.icon==='scale' || beat?.icon==='coin') return [0,-.7*pulse,(side || 1)*.045*pulse];
        if (check || action==='inspect') return [side*pulse,.9*pulse,.025*follow];
        if (present || action==='appear' || /holiday|report|surprise/.test(rig.file))
            return [.7*side*pulse,-2.1*pulse,.018*follow];
        return [.6*side*pulse,-.9*pulse-.36*breath,.012*follow];
    }
    // Full-body balance stance. Reference joints are measured in the open
    // sleeve drawing. The spine follows the hips, while the head counters
    // the shoulder roll to keep the eyes on the reader.
    function balancing(rig,t,gyro,x,y) {
        const {p,hips,shoulders}=rig;
        const {x:across,y:pitch,turn,lagX,lagY,brace,nod}=gyro;
        const down=Math.max(0,pitch),up=Math.max(0,-pitch);
        const load=clamp(.95*across+.26*turn+.44*pitch-.1*lagX);
        const breath=breathing(t);
        const bend=.48*brace+1.07*down+.35*Math.abs(turn);
        // The pelvis stays between the planted feet. Let the jacket follow
        // the neck a beat later, with the elbows taking up a quick turn.
        const follow=clamp(across-.25*lagX);
        const pelvis=bone(identity,hips,.006*load,.85*load,bend+.24*breath-4.4);
        const chest=bone(identity,shoulders,.042*follow+.022*turn,
            3.5*follow+.8*turn,bend+.86*down-2.1*up-.93*breath);
        const spine=bone(identity,hips,.022*follow,1.95*follow,bend-.55*breath-3.1);
        // Level the original eye line at rest. Let the gaze lead and keep
        // the jaw centred on the collar through a diagonal counter-turn.
        const head=bone(identity,[88,84],.103-.095*across+.11*turn+.035*x,
            1+5.15*across+1.4*turn+1.55*x,bend+2.12*pitch+.96*nod+.78*y-.81*breath);
        const parts=[pelvis,spine,chest,head,chest];
        for(let k=0;k<2;k++) {
            const side=k?-1:1;
            const shoulder=p[1+k],elbow=p[3+k],wrist=p[5+k];
            // The downhill arm catches his weight. The far arm raises
            // first and the thumb and cuff settle after the elbow.
            const lead=side*across;
            const catchWeight=clamp(brace-.24*lead+.12*side*lagX,0,1);
            const reachOut=.83*catchWeight+.16*up+.09*down;
            const upper=bone(chest,shoulder,-side*.139*reachOut);
            const fore=bone(upper,elbow,-side*(.184*reachOut+.08*down-.036*lagY));
            const hand=bone(fore,wrist,side*(.18*reachOut-.12*pitch)+.17*turn+.087*lagX,
                k ? .92*(1-brace) : 0,0);
            parts.push(chest,upper,fore,hand);
            const hip=p[7+k],knee=p[9+k],ankle=p[11+k];
            const unload=Math.max(0,-side*load);
            const boot=identity;
            const rise=ankle;
            const goal=move(pelvis,hip);
            // With a planted foot the knee tracks between hip and ankle.
            // Pitch moves both knees together rather than bowing them out.
            const bendX=.52*(goal[0]-hip[0])+.48*(rise[0]-ankle[0])+.48*down;
            const joint=[knee[0]+bendX,knee[1]+.48*(bend-4.4)-.55*unload];
            function leg(a,b,c,d) {
                const angle=Math.atan2(d[1]-c[1],d[0]-c[0])-Math.atan2(b[1]-a[1],b[0]-a[0]);
                return bone(identity,midpoint(a,b),angle,(c[0]+d[0]-a[0]-b[0])*.5,(c[1]+d[1]-a[1]-b[1])*.5);
            }
            parts.push(leg(hip,knee,goal,joint),leg(knee,ankle,joint,rise),boot,spine);
        }
        return parts;
    }
    // Weather outfits keep the pelvis, trousers and soles in their drawing.
    // The face turns about the collar. A smaller, delayed shoulder movement
    // carries the hands, and the free scarf end follows behind both.
    function bundled(rig,t,gaze,eyeX,eyeY) {
        const {x,y,turn,lagX,lagY,brace}=gaze;
        const {p,hips,shoulders,neck,grip}=rig;
        const cosy=rig.file==='scenes/weather-cold',wind=rig.file==='scenes/weather-wind';
        const breath=breathing(t);
        const cross=clamp(.76*x+.29*turn);
        const spine=bone(identity,hips,.011*cross,.27*cross,-.25*breath);
        const chest=bone(spine,shoulders,.028*cross-.012*lagX,.6*cross,
            -.57*breath+.67*y-.42*brace);
        const clearance=rig.file==='amr-character' && rig.slot===9 ? .54 : 1;
        const head=bone(chest,neck,clearance*(.093*eyeX+.022*turn-.017*cross),
            1.26*eyeX*clearance,(2.18*eyeY+.5*gaze.nod)*clearance);
        const scarf=bone(chest,grip,.02*cross-.048*lagX,-.5*lagX,.4*y-.4*lagY);
        const parts=[identity,spine,chest,head,cosy||wind?scarf:rig.faceGrip?head:chest];
        for(let k=0;k<2;k++) {
            const side=k?-1:1;
            const lift=cosy ? .78*brace+.42*side*cross+.22*lagY : .18*side*cross;
            const shoulder=bone(chest,p[k+1],side*.016*lift,0,-lift);
            const hand=cosy ? bone(scarf,p[k+5],side*.024*lift,-side*.53*lift,-lift)
                : wind ? identity : rig.faceGrip && k===1 ? head : chest;
            parts.push(shoulder,...reach(p[k+1],p[k+3],p[k+5],shoulder,hand,rig.low&(1<<k)),
                identity,identity,identity,spine);
        }
        return parts;
    }
    // Bone order matches the skin weights below. All transforms use the
    // original bind pose, so there is no cumulative drift on looping clips.
    function sample(rig,t,u=1,x=0,y=0,beat,phase,emphasis=0,shoulderX=x,acknowledgment=0,face,entry,gesture={lean:0,accent:0}) {
        if (rig.outfit && gesture.gyro?.continuous) return bundled(rig,t,gesture.gyro,x,y);
        if (rig.balance && gesture.gyro?.continuous) return balancing(rig,t,gesture.gyro,x,y);
        const {p,hips,shoulders,neck,grip,gait,air,free,low}=rig;
        const breath=breathing(t),sway=Math.sin(.89*t+.27*Math.sin(.45*t)),pulse=Math.sin(Math.PI*u);
        const shift=gait || air || rig.seated || rig.fixed ? 0 : Math.sin(.68*t)*.64;
        const period=rig.file==='executive/transfer10'?2:4;
        const stride=gait ? Math.sin((rig.slot+u)*Math.PI/period) : air ? Math.sin(5*t) : 0;
        // The idle clip transfers weight onto the screen-right leg once,
        // then returns. Carry the same phase through the successive cells.
        const transfer=rig.file==='amr-motion-idle' ?
            Math.sin(Math.PI*clamp((rig.slot+u-1.5)/4.75,0,1))**2 : 0;
        const {lean,accent,gyro}=gesture;
        const pressure=gyro?.brace || 0;
        const dip=gyro?.y || 0;
        const surprise=rig.intent==='surprise' ? accent : 0;
        const roll=gait ? stride*.018 : sway*.009+.012*transfer+.009*lean;
        const pelvis=rig.seated ? identity : bone(identity,hips,roll+.006*shift,
            .62*sway+shift+1.3*transfer+1.2*lean,.24*breath+.48*transfer+.28*Math.abs(lean)+.36*pressure+.23*dip);
        const spine=bone(pelvis,midpoint(hips,shoulders,.25),-.65*roll+.008*breath+.008*shoulderX,0,-1.18*breath);
        const chest=bone(spine,shoulders,.006*sway-.012*stride-.005*shift-.008*lean-.012*(gyro?.turn || 0),
            entry?.x || 0,-.3*breathing(t-.09)-.9*emphasis-.84*surprise+.27*dip+(entry?.y || 0));
        const [dx,dy,angle]=contact(rig,beat,phase,u,breath);
        const prop=rig.fixed || rig.seated ? identity : free ? chest :
            bone(chest,grip,angle,dx+(entry?.gripX || 0),dy-.85*emphasis+(entry?.gripY || 0));
        const gratitude=rig.file==='amr-motion-cheer' && rig.clasp ? pulse*pulse : 0;
        const nod=phase==='improved'?-.8*pulse:phase==='invalid'?pulse:.38*Math.sin(t*2.25)+1.65*gratitude;
        const head=rig.dialogue ? identity : rig.faceGrip ? prop :
            bone(chest,neck,.089*x+.022*y-.009*sway+.011*nod+.021*acknowledgment+(face?.angle || 0),
                1.5*x+(entry?.headX || 0),2.6*y+nod+2.2*acknowledgment+(face?.dip || 0)+(entry?.headY || 0));
        const parts=[pelvis,spine,chest,head,prop];
        for (let k=0;k<2;k++) {
            const side=k?-1:1;
            const shoulder=p[1+k],elbow=p[3+k],wrist=p[5+k];
            const reachSide=gyro ? side*gyro.x : 0;
            const clavicle=bone(chest,shoulders,side*(breathing(t-.12)*.018-.012*surprise-.018*pressure)+.016*stride,
                0,.52*reachSide);
            parts.push(clavicle);
            if (rig.pockets & (1<<k)) {
                parts.push(...reach(shoulder,elbow,wrist,clavicle,pelvis,low&(1<<k)));
            } else if (k===1 && (rig.ear || rig.atHead)) {
                // Keep the thumb at the ear and the palm at the hairline.
                // The elbow absorbs the difference when the head tilts.
                const goal=rig.ear ? bone(head,rig.ear,.043*pulse) : head;
                parts.push(...reach(shoulder,elbow,wrist,clavicle,goal,low&(1<<k)));
            } else if (rig.clasp) {
                const goal=bone(chest,grip,0,0,-1.45*gratitude-.35*breath);
                parts.push(...reach(shoulder,elbow,wrist,clavicle,goal,low&(1<<k)));
            } else if (rig.lapels) {
                // Pinch the seam, draw the jacket taut, then let it settle.
                const tug=pulse*pulse,down=rig.slot===2;
                const goal=bone(down?spine:chest,wrist,side*.015*tug,side*.74*tug,(down?1.28:-.94)*tug);
                parts.push(...reach(shoulder,elbow,wrist,clavicle,goal,low&(1<<k)));
            } else if (rig.writing && k===1) {
                // Write across the stationary page, leading with the index.
                // A shorter cross stroke follows the downstroke.
                const nib=rig.detail.digits[6].tip;
                const across=Math.sin(2*Math.PI*u),down=Math.sin(4*Math.PI*u);
                const goal=bone(prop,nib,.029*across,1.65*across,-.58*down*pulse);
                parts.push(...reach(shoulder,elbow,wrist,clavicle,goal,low&(1<<k)));
            } else if (rig.thumbs & (1<<k) || k===1 && (rig.point || rig.pinching)) {
                // One lift, followed by the other hand a little later.
                // Leave the approving thumb and fingertip clear of the face.
                const lift=arc(u,k?0:.07,.36)*(1-arc(u,.55,1));
                const amount=rig.pinching ? .52 : rig.point ? 1.65 : 2.25;
                const goal=bone(chest,wrist,-side*.048*lift,side*.42*lift,-amount*lift);
                parts.push(...reach(shoulder,elbow,wrist,clavicle,goal,low&(1<<k)));
            } else if (rig.open & (1<<k)) {
                // Follow the drawn wave, with the wrist lagging the forearm.
                // A held high five settles once.
                const sweep=rig.wave ? (rig.slot%2 ? -1 : 1) : rig.highFive ? 0 : side*.55;
                const lag=Math.sin(Math.PI*clamp((u-.13)/.87,0,1));
                const upper=bone(clavicle,shoulder,.009*side*breath);
                const rebound=rig.highFive ? arc(u,0,.26)*(1-arc(u,.28,.83)) : 0;
                // The outside palm rises first to catch the roll. Draw
                // broad poses toward the body so the tips stay in frame.
                const brace=pressure*(1+.32*reachSide);
                const fore=bone(upper,elbow,.032*pulse*sweep-side*.022*brace,
                    -side*.83*pressure,rig.highFive ? .82*rebound : -.98*brace);
                parts.push(upper,fore,bone(fore,wrist,.068*lag*sweep-.047*rebound+side*.061*brace));
            } else if (gyro && free) {
                // The upward glance has both fists against the trouser
                // seams. Let the wrists turn without pulling on the cloth.
                const spread=pressure-.38*reachSide;
                const goal=gyro.pitched ? bone(pelvis,wrist,-side*.047*spread,side*.34*spread,-.72*spread)
                    : bone(chest,wrist,-side*.049*spread,side*1.72*spread,-1.26*spread);
                parts.push(...reach(shoulder,elbow,wrist,clavicle,goal,low&(1<<k)));
            } else if (!free && (rig.propHand<0 || rig.propHand===k)) {
                parts.push(...reach(shoulder,elbow,wrist,clavicle,prop,low&(1<<k)));
            } else {
                const swing=(low&(1<<k)) ? .25 : 1;
                const upper=bone(clavicle,shoulder,swing*side*(.038*stride+.017*breathing(t-.2)));
                const fore=bone(upper,elbow,swing*(.024*Math.sin(t*1.9+side)-.023*side*stride));
                const hand=bone(fore,wrist,swing*.026*Math.sin(t*2.4+side));
                parts.push(upper,fore,hand);
            }
            const hip=p[7+k],knee=p[9+k],ankle=p[11+k];
            // Let the striking heel settle before lifting the opposite toe.
            const lift=air ? side*stride*1.9 : gait ? Math.max(0,side*stride)*pulse*2.3 : 0;
            // Only a drawn step or airborne movement lifts a boot. Static
            // reactions absorb the change of weight at the hip and knee.
            const boot=lift ? bone(identity,ankle,-.045*lift,.45*lift,-lift) : identity;
            parts.push(...reach(hip,knee,ankle,pelvis,boot,low&(4<<k)));
            const seam=midpoint(shoulder,hip,.55);
            parts.push(bone(spine,seam,side*.022*breathing(t-.26)+.039*stride-.018*(gyro?.x || 0)));
        }
        return parts;
    }

    // Per-cell fine controls are in the same registered 192×256 space as
    // the joint tracks. Each digit has its own distal pivot, including thumbs.
    function landmarks(file,slot) {
        const bytes=atob(details[file].slice(slot*56,slot*56+56));
        const byte=i=>bytes.charCodeAt(i);
        const pair=i=>[byte(i),byte(i+1)];
        const eyes=[],digits=[];
        for(let k=0;k<2;k++) {
            eyes.push({iris:pair(k*4),brow:pair(k*4+2),confidence:byte(38+k)/255});
            for(let i=0;i<5;i++) {
                const n=8+15*k+3*i,tip=pair(n),delta=byte(n+2);
                const root=[tip[0]+((delta>>4)-8)/.65,tip[1]+((delta&15)-8)/.65];
                digits.push({k,i,root,tip,confidence:byte(40+k)/255});
            }
        }
        return {eyes,digits};
    }
    // The broad skin grid cannot resolve an individual pupil or fingertip.
    // Add short-range, feathered inverse offsets in the transformed head or
    // hand's local space. Restrict every offset to the drawing's interior.
    function stamp(s,point,dx,dy,rx,ry,angle=0) {
        const {width,fine}=s,scale=width/W;
        const x=point[0]*scale,y=point[1]*scale;
        const cx=Math.cos(angle),cy=Math.sin(angle),r=Math.max(rx,ry)*scale;
        const left=Math.max(2,Math.floor(x-r)),right=Math.min(width-2,Math.ceil(x+r));
        const top=Math.max(2,Math.floor(y-r)),bottom=Math.min(H*scale-2,Math.ceil(y+r));
        for(let row=top;row<bottom;row++) for(let col=left;col<right;col++) {
            const a=col+.5-x,b=row+.5-y;
            const u=(a*cx+b*cy)/(rx*scale),v=(b*cx-a*cy)/(ry*scale);
            const d=u*u+v*v;
            if (d>=1) continue;
            const f=(1-d)*(1-d)*(1+2*d)*scale;
            const i=(row*width+col)*2;
            fine[i]-=dx*f;fine[i+1]-=dy*f;
        }
    }
    function fineMotion(s,parts,u) {
        const {rig,x,y,time:t,clip,index}=s;
        const head=parts[3],beat=clip?.motions?.[index] || clip?.beats?.[index],phase=clip?.phase;
        const {eyes,digits}=rig.detail;
        const [left,right]=eyes.map(q=>move(head,q.iris));
        const tilt=Math.atan2(right[1]-left[1],right[0]-left[0]);
        // Both eyes settle on the same spot. Tiny refocusing movements
        // subside during eye contact and resume with the next glance.
        const live=s.gyro?.continuous ? s.gyro : null;
        const gaze=s.contact || live?.moving ? 0 : Math.sin(1.45*t)*.12+Math.sin(.77*t)*.08;
        const lift=['invalid','worse'].includes(phase) ? -.36 : phase==='improved' ? .75 : 0;
        s.fine.fill(0);
        for(const [i,eye] of eyes.entries()) {
            const strength=clamp((eye.confidence-.59)*4,0,1);
            const side=i?1:-1;
            const targetX=(s.eyeX ?? x)*(live ? .86 : .95)+gaze;
            const targetY=(s.eyeY ?? y)*(live ? .47 : .56)+(s.contact ? 0 : .08*Math.cos(t*1.6));
            const closed=s.closed && (!s.wink || i===0);
            if (!closed && !rig.fixedEyes && distance(left,right)>9) {
                const center=i?right:left;
                stamp(s,center,targetX*strength,targetY*strength,live ? 6.6 : 5.5,live ? 4 : 3.5,tilt);
                if (live) {
                    // The upper lid eases down on a nod. The cheek on
                    // the loaded side lifts, without changing the smile.
                    const lift=live.brace*.34+.26*side*live.x+.26*live.nod;
                    stamp(s,move(head,[eye.iris[0]+side*3,eye.iris[1]+8]),side*.23*lift,-lift,8,5,tilt);
                    stamp(s,move(head,[eye.iris[0],eye.iris[1]-2]),0,.5*live.nod+.1*live.brace,6.5,2.7,tilt);
                }
                // A smile also lifts the lower lid. Follow the roll of the
                // eyes so the crease doesn't drift on a three-quarter view.
                const smile=(s.expression?.squint || 0)*strength;
                if (smile>.01 && !rig.dialogue) {
                    const a=Math.sin(tilt),b=Math.cos(tilt);
                    stamp(s,[center[0]-3*a,center[1]+3*b],a*smile,-b*smile,5,2,tilt);
                }
            }
            // The speaking portrait already has its own brow and blink
            // layers. Keep them registered rather than duplicating them.
            if (!closed && !rig.dialogue && !rig.fixedEyes) {
                const mood=i ? s.expression?.right : s.expression?.left;
                const attention=.22*Math.sin(t*2.15+side*.7)+lift+(s.brow || 0)*(i ? .74 : 1)+(mood || 0);
                const brow=live ? clamp(attention+.54*side*live.x-.32*live.y-.23*live.nod,-.88,.95)
                    : clamp(attention+.54*side*x-.3*y);
                // Slide along the brow's own normal. A small inward pull
                // during concentration must also rotate with the face.
                const pinch=rig.intent==='effort' || rig.intent==='studying';
                const across=side*(pinch ? -.26 : .14*attention);
                const a=Math.sin(tilt),b=Math.cos(tilt);
                stamp(s,move(head,eye.brow),strength*(across*b+brow*a),strength*(across*a-brow*b),9,live ? 4.3 : 3.35,tilt);
            }
        }
        const impulse=Math.sin(Math.PI*u),tap=beat?.move ? ['press','mark','stamp'].includes(beat.move) :
            /^(tap|pulse|stamp)$/.test(beat?.action);
        const release=beat?.move==='release' || beat?.move==='present';
        const pinch=beat?.move==='write' || beat?.move==='adjust' || beat?.move==='turn';
        const gyro=s.gyro,stage=gyro ? progress(s,u) : 0;
        for(const {i,k,root,tip,confidence} of digits) {
            if (confidence<=.16) continue;
            const hand=parts[8+8*k];
            if (live) {
                // Thumb and index separate first. The three curled fingers
                // use a shared knuckle arc to keep the painted gaps clean.
                const side=k?-1:1;
                const open=clamp(live.brace+.25*side*live.x-.15*live.y-.04*i*live.lagY,0,1);
                const at=move(hand,tip);
                if (i===0) stamp(s,at,-1.4*open*side,.51*open,5.2,5.6);
                else if (i===1) stamp(s,at,.83*open*side,1.25*open,6,5);
                else if (i===3) stamp(s,at,.66*open*side,-.36*open,5,4);
                continue;
            }
            // Extend the index on a press, oppose the thumb to a pen or
            // dial, and uncurl the little finger first when letting go.
            const press=tap && i===1 ? impulse*impulse*.58 : 0;
            const lead=release ? 4-i : i;
            const curl=Math.sin(Math.PI*clamp((u-lead*.038)/.84,0,1));
            const grip=release ? -.84*curl : pinch || rig.writing && k===1 || rig.lapels ? (i<2 ? 1.12 : .28)*curl :
                tap && i===1 ? -.72*curl : .66*curl;
            // Hands in contact with props flex against them. Keep the
            // illustrated grip closed and let a free hand curl farther.
            const spreading=rig.open & (1<<k),cup=rig.ear && k===1;
            const thumb=rig.thumbs & (1<<k),pointing=rig.point && k===1;
            const amount=rig.free || spreading || thumb ? .103 : rig.fixed ? .023 : .045;
            const ripple=Math.sin(Math.PI*clamp((u-i*.043)/.82,0,1));
            // With both hands extended, delay the little fingers and lead
            // on the side of the turn. The lag spans the whole action.
            const delay=gyro ? .023*i+.035*(1-(k?-1:1)*gyro.x) : 0;
            const fan=gyro ? arc(stage,.06+delay,.3+delay)*(1-arc(stage,.58+delay,.97)) : 0;
            // Thumb opens first, then the other digits fan out from the
            // middle finger. Fingers cupping the ear curl inwards together.
            const flex=thumb ? (i===0 ? -1.16 : .39)*ripple :
                pointing ? (i===1 ? -.73 : .43)*ripple :
                rig.pinching && k===1 ? (i===0 ? -.42 : i===1 ? .43 : .16)*ripple :
                spreading ? (i-2)*(gyro ? .55*fan+.14*ripple : .67*ripple) :
                gyro ? (i===0 ? -.6 : .46)*fan :
                cup ? (i===0?-.28:.42)*ripple :
                (.36*Math.sin(2.6*t-i*.48+k*.75)+grip)*(i===0?-.75:1);
            const rot=bone(hand,root,(k?-1:1)*amount*flex);
            const here=move(hand,tip),to=move(rot,tip);
            const weight=clamp((confidence-.16)*1.7,0,1);
            const limit=tip[0]<9 || tip[0]>W-9 ? .28 : spreading ? .92 : cup ? .35 : rig.free || thumb ? .72 : .37;
            stamp(s,here,weight*clamp(to[0]-here[0],-limit,limit),
                weight*clamp(to[1]-here[1]+press,-limit,limit),3.75,3.75);
        }
    }

    // Capture capsules in stage units, with a separate jacket hem on each
    // side. Share weights between adjacent joints and keep the face rigid.
    function capsules(rig) {
        const {p,hips,shoulders,neck}=rig;
        const entries=[];
        function add(a,b,r,strength=1) {
            const dx=b[0]-a[0],dy=b[1]-a[1];
            entries.push([a[0],a[1],dx,dy,1/Math.max(.01,dx*dx+dy*dy),1/(r*r),strength]);
        }
        const waist=midpoint(hips,shoulders,.24);
        add(p[7],p[8],20);
        add(waist,midpoint(neck,waist),25);
        add(neck,shoulders,24);
        add(p[0],p[0],26);
        const anchor=rig.propHand<0 ? null : rig.grip;
        add(anchor || p[5],anchor || p[6],rig.free?1:23,rig.free?0:1.35);
        for (let k=0;k<2;k++) {
            const shoulder=p[1+k],elbow=p[3+k],wrist=p[5+k];
            const hip=p[7+k],knee=p[9+k],ankle=p[11+k];
            add(shoulders,shoulder,14);
            add(shoulder,elbow,14);
            add(elbow,wrist,13,1.6);
            // An open palm points away from the forearm in several poses.
            // Bind through the measured middle finger for those drawings.
            const middle=rig.detail.digits[k*5+2];
            const raised=(rig.open & (1<<k) || rig.ear && k===1) && middle.confidence>.75;
            add(wrist,raised ? middle.tip : midpoint(wrist,elbow,-.26),raised?18:14,raised?5:rig.free?2:4);
            add(hip,knee,15);
            add(knee,ankle,15);
            add(ankle,[ankle[0]+(k?-6:6),ankle[1]+12],16,3);
            const seam=midpoint(shoulder,hip,.75);
            add(seam,[hip[0]+(k?-12:12),hip[1]],13,1.5);
        }
        return entries;
    }
    const meshes=new Map();
    function mesh(rig) {
        if (meshes.has(rig)) return meshes.get(rig);
        const entries=capsules(rig),weights=new Float32Array(entries.length);
        const ids=[],values=[],offset=new Uint16Array(nx*ny+1);
        const [cx,cy]=rig.p[0];
        for (let row=0;row<ny;row++) for (let col=0;col<nx;col++) {
            const x=col*step,y=row*step,i=row*nx+col;
            const face=Math.hypot((x-cx)/36,(y-cy)/42);
            const solid=rig.dialogue ? y<89 : face<.94;
            offset[i]=ids.length;
            if (solid) {ids.push(3);values.push(1);continue;}
            if (y>=240 && Math.min(rig.p[11][1],rig.p[12][1])>=225 && !rig.air && !rig.gait) {
                // Keep each sole rigid at the ground, away from coat sway.
                ids.push(Math.abs(x-rig.p[11][0])<Math.abs(x-rig.p[12][0]) ? 11 : 19);
                values.push(1);
                continue;
            }
            let total=0;
            for(let j=0;j<entries.length;j++) {
                const [a,b,dx,dy,inv,r,w]=entries[j];
                const u=clamp(((x-a)*dx+(y-b)*dy)*inv,0,1);
                const sx=x-a-u*dx,sy=y-b-u*dy;
                const d=1+(sx*sx+sy*sy)*r;
                let weight=w/(d*d*d);
                if (j===3) weight+=4*clamp((1.38-face)*2.3,0,1);
                // Outside the body, keep an extended chart, umbrella or
                // backpack coupled to the wrist instead of the nearest shin.
                if (j===4 && !rig.free)
                    weight+=rig.fixed ? .1 : .025*clamp((rig.grip[1]+45-y)/20,0,1);
                weights[j]=weight;
                total+=weight;
            }
            let retained=0;
            for(let j=0;j<entries.length;j++) if (weights[j]>.015*total) {
                ids.push(j);values.push(weights[j]);retained+=weights[j];
            }
            for(let k=offset[i];k<ids.length;k++) values[k]/=retained;
        }
        offset[nx*ny]=ids.length;
        const result={offset,ids:new Uint8Array(ids),weights:new Float32Array(values),
            outfit:rig.outfit,wind:rig.file==='scenes/weather-wind',cold:rig.file==='scenes/weather-cold',
            umbrella:rig.file==='amr-character' && rig.slot===9,
            planted:!rig.air && !rig.gait && !rig.seated};
        // Cap cached geometry for gallery sessions on memory-limited phones.
        if (meshes.size>=18) meshes.delete(meshes.keys().next().value);
        meshes.set(rig,result);
        return result;
    }
    // Inverse skinning on a shared grid ensures that adjacent bones always
    // meet. Edge vertices stay fixed to prevent cutting off a shoe or prop.
    function deform(mesh,parts,uv,gyro) {
        const {offset,ids,weights}=mesh;
        for (let row=0;row<ny;row++) for (let col=0;col<nx;col++) {
            const i=row*nx+col,x=col*step,y=row*step;
            let sx=0,sy=0;
            for(let j=offset[i];j<offset[i+1];j++) {
                const m=parts[ids[j]],w=weights[j],a=x-m[2],b=y-m[3];
                sx+=w*(m[0]*a+m[1]*b-x);
                sy+=w*(m[0]*b-m[1]*a-y);
            }
            if (mesh.outfit) {
                const upper=1-arc(y,136,166);
                sx*=upper;sy*=upper;
                if (mesh.umbrella) {
                    const clear=arc(y,34,58)*arc(x,62,79)*(1-arc(x,129,147));
                    sx*=clear;sy*=clear;
                }
                if (mesh.wind && gyro) {
                    const edge=(1-arc(x,28,107))*arc(y,67,95)*(1-arc(y,123,152));
                    sy+=edge*(2.1*gyro.x-3.4*gyro.lagX-.85*gyro.lagY);
                    sx-=edge*1.24*gyro.lagX;
                }
                if (mesh.cold && gyro) {
                    const fringe=(1-arc(Math.abs(x-97),8,23))*arc(y,107,137)*(1-arc(y,146,162));
                    sx+=fringe*(1.35*gyro.x-2.2*gyro.lagX);
                }
            } else if (mesh.planted && y>184) {
                // Blended grid weights can pull nearby trousers even when
                // the boot bone itself is fixed. Fade to zero above the cuff.
                const flex=1-arc(y,184,216);
                sx*=flex;sy*=flex;
            }
            const limit=Math.min(mesh.outfit?7:4.25,x*.43,(W-x)*.43,y*.43,(H-y)*.43);
            const scale=Math.min(1,limit/Math.max(.001,Math.abs(sx),Math.abs(sy)));
            uv[2*i]=sx*scale;uv[2*i+1]=sy*scale;
        }
        return uv;
    }
    // A wide reach would leave the original skin grid. For this one
    // registered stance, project a finer mesh forward instead. The seams
    // run through the transparent gaps beside the hands and between legs.
    // This preserves the silhouette even when the wrist travels 20px.
    let stanceMesh;
    function sleeveMesh() {
        const vertices=[];
        for(let y=4;y<=252;y+=4) for(let col=24;col<=168;col+=2) {
            const right=col>=96,leg=right?9:17,arm=right?6:14;
            // Measure the contour between his thumb, jacket and trouser
            // pocket explicitly. The final row runs below all fingertips.
            const seam=y>=176 ? (right ? 138 : 52) : right ? 125+6*arc(y,140,156) :
                y<144 ? 62 : [61.5,62,66,68,70,66,67,64.5][(y-144)/4] ?? 63;
            // Duplicate each underarm edge. The two vertices share their
            // position until the painted sleeve separates from the coat.
            const outside=right ? col>=134 : col<=58;
            const edge=right ? (outside?134:132) : (outside?58:60);
            const x=col+(seam-edge)*(1-arc(Math.abs(col-edge),0,26));
            const split=right ? arc(y,129,144) : arc(y,120,133);
            const shoulder=arc(y,100,125)*arc((right?1:-1)*(x-seam),-7,7);
            const sleeve=y<=172 ? shoulder*(1-split)+(outside?split:0) : 0;
            const weights=[];
            function mix(a,b,f,w) {
                if(w*(1-f)>.0001) weights.push(a,w*(1-f));
                if(w*f>.0001) weights.push(b,w*f);
            }
            if (y<=100) mix(3,2,arc(y,83,100),1);
            else if (y<136) mix(2,1,arc(y,110,136),1-sleeve);
            else if (y<156) mix(1,0,arc(y,136,156),1-sleeve);
            else if (y<196) {
                const split=arc(y,165,196),side=arc(x,96-10*(1-split)-1,96+10*(1-split)+1);
                const thigh=arc(y,156,184);
                mix(0,9,thigh,side*(1-sleeve));
                mix(0,17,thigh,(1-side)*(1-sleeve));
            }
            else if (y<216) mix(leg,leg+1,arc(y,196,212),1);
            else mix(leg+1,leg+2,arc(y,216,224),1);
            if (sleeve && y<188) {
                if (y<136) mix(arm,arm+1,arc(y,117,135),sleeve);
                else mix(arm+1,arm+2,arc(y,137,149),sleeve);
            }
            vertices.push({x,y,weights,dx:0,dy:0});
        }
        return vertices;
    }
    function balanceMap(s,parts) {
        const mesh=stanceMesh ||= sleeveMesh();
        const {width}=s,scale=width/W;
        const map=s.map ||= new Float32Array(width*H*scale*2);
        map.fill(0);
        for (const v of mesh) {
            let dx=0,dy=0;
            for(let i=0;i<v.weights.length;i+=2) {
                const m=parts[v.weights[i]],w=v.weights[i+1];
                dx+=w*(m[0]*v.x-m[1]*v.y+m[2]);
                dy+=w*(m[1]*v.x+m[0]*v.y+m[3]);
            }
            v.dx=dx*scale;v.dy=dy*scale;
        }
        function triangle(a,b,c) {
            const bx=b.dx-a.dx,by=b.dy-a.dy,cx=c.dx-a.dx,cy=c.dy-a.dy;
            const area=bx*cy-by*cx;
            if (area<.01) return;
            const left=Math.max(1,Math.floor(Math.min(a.dx,b.dx,c.dx)));
            const right=Math.min(width-1,Math.ceil(Math.max(a.dx,b.dx,c.dx)));
            const top=Math.max(1,Math.floor(Math.min(a.dy,b.dy,c.dy)));
            const bottom=Math.min(H*scale-1,Math.ceil(Math.max(a.dy,b.dy,c.dy)));
            for (let y=top;y<bottom;y++) {
                let i=2*(y*width+left);
                let u=(left+.5-a.dx)*cy-(y+.5-a.dy)*cx;
                let v=(y+.5-a.dy)*bx-(left+.5-a.dx)*by;
                for(let x=left;x<right;x++,i+=2,u+=cy,v-=by) {
                    if (u<-.00001 || v<-.00001 || u+v>area+.00001) continue;
                    map[i]=(a.x+((b.x-a.x)*u+(c.x-a.x)*v)/area)*scale-.5;
                    map[i+1]=(a.y+((b.y-a.y)*u+(c.y-a.y)*v)/area)*scale-.5;
                }
            }
        }
        const columns=73;
        for(let i=0;i<mesh.length-columns;i++) {
            const column=i%columns;
            if (column===columns-1 || column===17 || column===54) continue;
            if (mesh[i].y===172 && (column<17 || column>54)) continue;
            triangle(mesh[i],mesh[i+1],mesh[i+columns]);
            triangle(mesh[i+columns+1],mesh[i+columns],mesh[i+1]);
        }
    }
    // Bilinear filtering in premultiplied alpha avoids dark fringes on hair
    // and hands. Only visit occupied tiles and the pixels they can reach.
    function tiles(src,width,height,wide=false) {
        const block=width*step/W;
        const used=new Uint8Array(nx*ny);
        for(let y=0;y<height;y++) {
            const line=Math.floor(y/block)*nx;
            for(let x=0;x<width;x++) if (src[y*width+x]>>>24) {
                const i=line+Math.floor(x/block);
                if (!(used[i]&1)) {
                    for(let v=-1;v<=1;v++) for(let u=-1;u<=1;u++) used[i+v*nx+u]|=2;
                }
                used[i]|=1;
                x+=block-1-x%block;
            }
        }
        const list=[];
        for(let i=0;i<used.length;i++) if ((wide || used[i]) && i%nx<nx-1 && i<nx*(ny-1)) list.push(i);
        return list;
    }
    function raster(s) {
        const {src,dst,uv,width,list,fine,map}=s;
        const scale=width/W,block=step*scale;
        for(let tile=0;tile<list.length;tile++) {
            const cell=list[tile],i=cell*2,j=i+nx*2;
            const x=cell%nx*block,y=Math.floor(cell/nx)*block;
            for(let row=0;row<block;row++) {
                const f=(row+.5)/block,g=1-f;
                const l=(g*uv[i]+f*uv[j])*scale,t=(g*uv[i+1]+f*uv[j+1])*scale;
                const dx=((g*uv[i+2]+f*uv[j+2])*scale-l)/block;
                const dy=((g*uv[i+3]+f*uv[j+3])*scale-t)/block;
                let a=x+l+.5*dx,b=y+row+t+.5*dy;
                let out=(y+row)*width+x;
                for(let col=0;col<block;col++,out++,a+=1+dx,b+=dy) {
                    // Sample the outside edge exactly. Original cells sometimes
                    // touch it, so no read ever reaches into an adjacent row.
                    if (x+col===0 || x+col===width-1 || y+row===0 || y+row===H*scale-1) {
                        dst[out]=src[out];continue;
                    }
                    const fx=fine[out*2],fy=fine[out*2+1];
                    if(map && !map[out*2]) {dst[out]=0;continue;}
                    const px=map ? map[out*2]+fx : fx ? clamp(a+clamp(fx,-scale,scale),0,width-1.01) : a;
                    const py=map ? map[out*2+1]+fy : fy ? clamp(b+clamp(fy,-scale,scale),0,H*scale-1.01) : b;
                    const ix=px|0,iy=py|0,k=iy*width+ix;
                    const c=src[k],d=src[k+1],e=src[k+width],h=src[k+width+1];
                    if (!(c|d|e|h)) {dst[out]=0;continue;}
                    const u=Math.round((px-ix)*16),v=Math.round((py-iy)*16);
                    const p=(16-u)*(16-v),q=u*(16-v),r=(16-u)*v,z=u*v;
                    if (((c&d&e&h)>>>24)===255) {
                        const rb=((c&0xff00ff)*p+(d&0xff00ff)*q+(e&0xff00ff)*r+(h&0xff00ff)*z+0x800080)>>>8;
                        const green=(c&0xff00)*p+(d&0xff00)*q+(e&0xff00)*r+(h&0xff00)*z+0x8000;
                        dst[out]=0xff000000|(rb&0xff00ff)|((green>>>8)&0xff00);
                    } else {
                        const a0=(c>>>24)*p,a1=(d>>>24)*q,a2=(e>>>24)*r,a3=(h>>>24)*z;
                        const alpha=a0+a1+a2+a3;
                        if (alpha<128) {dst[out]=0;continue;}
                        const red=((c&255)*a0+(d&255)*a1+(e&255)*a2+(h&255)*a3)/alpha;
                        const green=((c>>>8&255)*a0+(d>>>8&255)*a1+(e>>>8&255)*a2+(h>>>8&255)*a3)/alpha;
                        const blue=((c>>>16&255)*a0+(d>>>16&255)*a1+(e>>>16&255)*a2+(h>>>16&255)*a3)/alpha;
                        dst[out]=(((alpha+128)>>>8)<<24)|(Math.round(blue)<<16)|(Math.round(green)<<8)|Math.round(red);
                    }
                }
            }
        }
    }

    const actors=new Map();
    // Store only the last visible posture, never its canvas or a full actor.
    // This also carries the breathing phase over a tool-input → result cut.
    const previous=new WeakMap();
    function posture(s) {
        const {rig,mirror,last,time,expression,propFocus}=s;
        return {rig,mirror,last,time,expression,propFocus};
    }
    function transition(from,to) {
        if (!from || from===to || [from,to].some(r=>r.fixed || r.faceGrip ||
            r.air || r.gait || r.seated || r.dialogue)) return;
        // Follow the last stance for a fraction of a beat. Never translate
        // the image or interpolate between two different faces. The spine
        // and elbows absorb the correction while the shoes stay planted.
        const follow=(a,b,k,max)=>clamp((a[k]-b[k])*.32,-max,max);
        const x=follow(from.shoulders,to.shoulders,0,.94);
        const y=follow(from.shoulders,to.shoulders,1,.8);
        const carry=!from.free && !to.free;
        return {x,y,headX:follow(from.p[0],to.p[0],0,1.85)-x,
            headY:follow(from.p[0],to.p[0],1,1.35)-y,
            gripX:carry ? follow(from.grip,to.grip,0,1.5) : 0,
            gripY:carry ? follow(from.grip,to.grip,1,1.5) : 0};
    }
    function settle(entry,ms,duration) {
        const length=Math.min(duration*.82,180);
        if (!entry || ms>=length) return;
        const u=clamp(ms/length,0,1),w=1-u*u*(3-2*u);
        return {x:entry.x*w,y:entry.y*w,headX:entry.headX*w,headY:entry.headY*w,
            gripX:entry.gripX*w,gripY:entry.gripY*w};
    }
    let clock=0,observer,target;
    function point(event) {
        if (event.type==='pointermove' && event.pointerType==='touch') return;
        const focus=event.type==='focusin' && event.target.getBoundingClientRect?.();
        if (!focus && (!Number.isFinite(event.clientX) || !Number.isFinite(event.clientY))) return;
        const now=performance.now();
        if (!target || now>=target.until) for (const s of actors.values()) s.interval=0;
        target=focus ? {x:focus.left+focus.width/2,y:focus.top+focus.height/2,until:now+2200}
                     : {x:event.clientX,y:event.clientY,until:now+1650};
    }
    const events=['pointermove','pointerup','focusin'];
    function clear(sprite,replacing=false) {
        if (!replacing) delete sprite.dataset.skeleton;
        const actor=actors.get(sprite);
        if (replacing && actor?.visible) previous.set(sprite,posture(actor));
        else previous.delete(sprite);
        if (!actors.delete(sprite)) return;
        observer.unobserve(sprite);
        if (!actors.size) {
            for (const name of events) document.removeEventListener(name,point,true);
            document.removeEventListener('visibilitychange',visibility);
            if (clock) cancelAnimationFrame(clock);
            clock=0;target=null;
        }
    }
    // The blink sheet's stance differs from the neutral gaze. Transfer only
    // the two painted lids into the neutral cell. The surrounding opaque
    // skin has a feathered rim. Neither the brow nor the silhouette moves.
    function blinkLids(open,closed,eyes,lids,wink) {
        const output=open.slice();
        // For a wink, transfer only the screen-left lid. The opposite eye
        // stays on the original drawing and continues following the reader.
        for(let k=0;k<(wink?1:2);k++) {
            const [x,y]=eyes[k].iris,[a,b]=lids[k].iris;
            for(let v=-4;v<=5;v++) for(let u=-9;u<=9;u++) {
                const opacity=clamp(2.8*(1-(u/10)**2-((v-.5)/5)**2),0,1);
                if (!opacity) continue;
                const from=closed[(b+v)*W+a+u],index=(y+v)*W+x+u,to=open[index];
                let color=to&0xff000000;
                for(let bit=0;bit<24;bit+=8) {
                    color|=Math.round((to>>>bit&255)*(1-opacity)+(from>>>bit&255)*opacity)<<bit;
                }
                output[index]=color;
            }
        }
        return output;
    }
    function capture(s) {
        const {canvas,g}=s.surface;
        const {width,height}=canvas;
        try {
            const raw=g.getImageData(0,0,width,height);
            if (!s.output || width!==s.width) {
                s.width=width;s.output=g.createImageData(width,height);
                s.dst=new Uint32Array(s.output.data.buffer);
                s.fine=new Float32Array(width*height*2);
            } else s.dst.fill(0);
            s.src=new Uint32Array(raw.data.buffer);
            if (s.neutralPixels) {
                s.src=s.closed ? blinkLids(s.neutralPixels,s.src,s.rig.detail.eyes,s.closed,s.wink) : s.neutralPixels;
            }
            s.map=null;
            s.list=tiles(s.src,width,height,s.rig.balance);
            s.mesh=mesh(s.rig);
            return true;
        } catch {
            // Browser extensions and cross-origin policies can disable pixel
            // access. Keep the already registered, full illustrated frame.
            return false;
        }
    }
    // Gaze leads the neck. Ease from the last visible direction across
    // changes of grip, then face the reader again to present the result.
    function followProp(s,motion,elapsed) {
        const {rig}=s;
        if (!motion?.move || rig.faceGrip || s.contact ||
            s.tracking?.closest?.('[data-scrolling],[data-yielding],[data-dragging]')) {
            s.propFocus=null;
            return;
        }
        const focus=s.propFocus ||= {x:s.x,y:s.y,eyeX:s.eyeX,eyeY:s.eyeY,shoulder:s.shoulderX || 0};
        const up=motion.move==='present' || motion.move==='settle';
        const side=motion.side==='left' ? -1 : motion.side==='right' ? 1 : 0;
        const grip=clamp((rig.grip[0]-rig.p[0][0])/44);
        const x=up ? 0 : clamp(.62*side+.38*grip);
        const y=up ? 0 : clamp((rig.grip[1]-rig.p[0][1])/90,.35,.85);
        const eyes=1-Math.exp(-elapsed/56),head=1-Math.exp(-elapsed/128);
        focus.eyeX+=(x-focus.eyeX)*eyes;
        focus.eyeY+=(y-focus.eyeY)*eyes;
        focus.x+=(.67*x-focus.x)*head;
        focus.y+=(.76*y-focus.y)*head;
        focus.shoulder+=(.52*focus.x-focus.shoulder)*(1-Math.exp(-elapsed/205));
        s.eyeX=focus.eyeX;s.eyeY=focus.eyeY;
        s.x=focus.x;s.y=focus.y;s.shoulderX=focus.shoulder;
    }
    function render(sprite,s,now) {
        if (!s.src && !capture(s)) {clear(sprite,true);sprite.dataset.skeleton='still';return;}
        const {rig,clip,index}=s;
        const scrolling=s.tracking.hasAttribute('data-scrolling');
        const pointer=target && target.until>now && !scrolling;
        const elapsed=clamp(now-s.last,0,125);
        const u=clamp((now-s.start)/s.duration,0,1);
        s.gyro=gyroscope(s,u,now,elapsed,scrolling,pointer);
        s.time+=elapsed/1000;s.last=now;
        const sign=s.mirror ? -1 : 1;
        const rect=pointer && sprite.getBoundingClientRect();
        // Read only the already-authorized lean state. The controller owns
        // permissions and sensors. Don't compete with reading or typing.
        const lean=!rig.balance && !pointer && !scrolling && (s.pose==='rest' || s.pose==='gaze') && s.tracking.dataset.lean;
        const side=lean==='left' ? -1 : lean==='right' ? 1 : 0;
        const look=!scrolling && (rig.look || (s.gyro?.continuous && !s.gyro.moving ? null : s.gyro?.look));
        const x=look ? clamp(look[0]+sign*side*.72) : rect ? sign*clamp((target.x-rect.left-rect.width*.5)/Math.max(95,rect.width*1.7)) : sign*side*.72;
        const y=look ? look[1] : rect ? clamp((target.y-rect.top-rect.height*.21)/Math.max(110,rect.height)) : 0;
        // Eyes arrive first. The head follows and the jacket settles last.
        // Preserve that momentum through a quick change of atlas or grip.
        const eye=1-Math.exp(-elapsed/38),neck=1-Math.exp(-elapsed/106);
        s.eyeX+=(x-s.eyeX)*eye;s.eyeY+=(y-s.eyeY)*eye;
        const turn=rig.ear ? .26 : rig.atHead ? .4 : s.gyro && !side ? .64 : side || look ? .44 : 1;
        // The two pitch strips already contain the change of chin height.
        s.x+=(x*turn-s.x)*neck;s.y+=(y*(s.gyro?.pitched ? .29 : turn)-s.y)*neck;
        s.shoulderX+=(s.x-s.shoulderX)*(1-Math.exp(-elapsed/180));
        // A brief nod on direct engagement leaves props anchored in the hands.
        const contact=!rig.dialogue && !rig.faceGrip &&
            (s.pose==='listen' || s.pose==='attentive' || s.pose==='approve' || s.pose==='thanks');
        if (contact && !s.contact) s.contactAt=now;
        s.contact=contact;
        const age=contact ? now-s.contactAt : Infinity;
        const pulse=(start,length)=>Math.sin(Math.PI*clamp((age-start)/length,0,1))**2;
        s.brow=age<400 ? .96*pulse(0,400) : 0;
        const acknowledge=age<700 && s.pose!=='thanks' ? pulse(110,590) : 0;
        // Keep the facial overlay in its authored position. While speaking,
        // carry stressed syllables through the shoulders and clasped hands.
        const cue=s.pose==='speaking' && sprite.dataset.prosody;
        const stress=cue==='emphasis' ? 1 : cue==='question' ? .72 : cue==='pause' ? -.28 : 0;
        s.emphasis+=(stress-s.emphasis)*.55;
        const motion=clip?.motions?.[index] || clip?.beats?.[index];
        followProp(s,motion,elapsed);
        s.gesture=gesture(s,u);
        const mood=expression(s,elapsed,clip?.phase);
        const entry=settle(s.entry,now-s.start,s.duration);
        const parts=sample(rig,s.time,u,s.x,s.y,motion,clip?.phase,s.emphasis,s.shoulderX,acknowledge,mood,entry,s.gesture);
        if (rig.balance && s.gyro?.continuous) balanceMap(s,parts);
        else deform(s.mesh,parts,s.uv,s.gyro);
        fineMotion(s,parts,u);
        raster(s);
        s.surface.g.putImageData(s.output,0,0);
        if (rig.balance && s.gyro?.continuous) {
            // In the drawing his hand covers part of the jacket. Finish the
            // exposed seam behind it as he lifts his wrist away from the hip.
            const g=s.surface.g,scale=s.width/W;
            const [a,b,dx,dy]=parts[0];
            g.save();
            g.globalCompositeOperation='destination-over';
            g.scale(scale,scale);
            g.transform(a,b,-b,a,dx,dy);
            const cloth=g.createLinearGradient(59,152,74,155);
            cloth.addColorStop(0,'#503919');
            cloth.addColorStop(1,'#806528');
            g.fillStyle=cloth;
            g.strokeStyle='#362818';
            g.lineWidth=1;
            const hem=new Path2D('M67 144 Q60 150 62 162 Q67 166 78 162 L79 145 Z');
            g.fill(hem);
            g.stroke(hem);
            g.restore();
        }
        if (s.lids) {
            const [a,b,x,y]=parts[3];
            s.lids.style.transform='translate('+(x/W*100)+'%,'+(y/H*100)+'%) rotate('+Math.atan2(b,a)+'rad)';
        }
        const moving=age<700 || pointer || (s.gyro?.moving ?? s.gyro) || Math.abs(x-s.eyeX)>.02 || u<1 || rig.gait || rig.air;
        const g=s.gyro;
        const responding=g?.continuous && (Math.abs(g.lagX)+Math.abs(g.lagY)>.008 ||
            Math.abs(s.balance.vz)>.08 || g.nod>.01 || Math.abs(x-s.eyeX)>.015);
        s.interval=g?.continuous && moving ? (responding ? 31 : 81) : coarse.matches ? (moving ? 48 : 142) :
            contact || pointer ? 36 : moving ? 46 : 81;
    }
    function tick(now) {
        clock=0;
        if (document.hidden) return;
        let visible=false;
        for(const [sprite,s] of actors) {
            if (!sprite.isConnected) {clear(sprite);continue;}
            if (!s.visible) continue;
            visible=true;
            // Wake an idle actor on the first deliberate movement, using
            // the existing paint clock rather than a second sensor loop.
            const motion=s.interval>100 && (s.pose==='rest' || s.pose==='gaze') && s.tracking.amrGyro;
            const wake=motion && now-motion.at<100 && !s.tracking.hasAttribute('data-scrolling') &&
                Math.max(Math.abs(motion.yaw),Math.abs(motion.roll),Math.abs(motion.pitch))>.03;
            if (now-s.last>=(wake ? 31 : s.interval)) render(sprite,s,now);
        }
        if (visible) start();
    }
    function start() {
        if (!clock && actors.size && !document.hidden) clock=requestAnimationFrame(tick);
    }
    function visibility() {
        if (document.hidden) {
            if (clock) cancelAnimationFrame(clock);
            clock=0;
        } else start();
    }
    function draw(sprite,rig,surface,pose,clip,index,mirror) {
        if (!rig || !surface?.g) {clear(sprite);return;}
        sprite.dataset.skeleton='active';
        let s=actors.get(sprite);
        if (!s) {
            if (!actors.size) {
                for (const name of events) document.addEventListener(name,point,{passive:true,capture:true});
                document.addEventListener('visibilitychange',visibility);
            }
            observer ||= new IntersectionObserver(entries=>{
                for (const entry of entries) {
                    const state=actors.get(entry.target);
                    if (!state) continue;
                    if (!entry.target.isConnected) {clear(entry.target);continue;}
                    state.visible=entry.isIntersecting;
                }
                start();
            });
            s={x:0,y:0,eyeX:0,eyeY:0,shoulderX:0,emphasis:0,last:performance.now(),time:0,visible:false,interval:0,
                uv:new Float32Array(nx*ny*2),tracking:sprite.parentElement};
            actors.set(sprite,s);observer.observe(sprite);
        }
        const startAt=performance.now(),prior=s.rig ? posture(s) : previous.get(sprite);
        // Lock a twist's direction on entry so a reversing sensor sample
        // during recovery cannot reverse the actor halfway through a beat.
        if (pose==='gyro-twist' && (index===0 || pose!==s.pose)) {
            const input=s.tracking.amrGyro;
            s.twist=input && startAt-input.at<500 && input.yaw<0 ? -1 : 1;
        }
        if ((pose==='blink' || pose==='wink') && rig.file==='amr-character' && rig.slot<2 &&
            (s.rig?.balance || s.rig?.file==='amr-gaze' && s.rig.slot===4) && s.src && s.width===W && surface.canvas.width===W) {
            s.neutralPixels ||= s.src;
            s.closed=rig.slot===1 ? rig.detail.eyes : null;
            s.wink=pose==='wink' && !!s.closed;
            rig=s.rig;
        } else {
            s.neutralPixels=null;s.closed=null;s.wink=false;
        }
        previous.delete(sprite);
        const recent=prior && startAt-prior.last<250 && !document.hidden;
        s.entry=recent && !!mirror===!!prior.mirror ? transition(prior.rig,rig) : null;
        if (recent && !s.rig) {
            s.time=prior.time;
            s.expression=prior.expression;
            if (s.entry) s.propFocus=prior.propFocus;
        }
        const timing=clip?.timing || [];
        let total=0,offset=0;
        for(let i=0;i<timing.length;i++) {
            if (i<index) offset+=timing[i];
            total+=timing[i];
        }
        Object.assign(s,{surface,rig,clip,index,mirror,start:startAt,src:null,pose,offset,total:total || 700,
            lids:sprite.querySelector('.amr-lid-anchor'),duration:timing[index] || 700});
        if (s.visible && !document.hidden) render(sprite,s,s.start);
        start();
    }

    // Packed bind poses, keyed by original atlas and index (including repaired
    // cells). Each 36-character record contains 13 byte pairs for eye centre,
    // shoulders, elbows, wrists, hips, knees and ankles, then one confidence
    // mask. Left/right pairs use the character's perspective. Measurements
    // are taken after proportion correction, before any mirroring.
    const tracks={
        "scenes/weather-cold": "XjN6aERqjIU0hoCBQoBypFClccFPxHHkUOQAXTV6aERoioY2hnpzSHRxoE+gcsBOwHLkTuIAXjR8aUVqhYg8hnB8WnxzoVCgcsBPwHLkUeMAXjN+aUJpjoczh3yASIB0pFClcsJQxHLkUeQA",
        "scenes/weather-wind": "fDWabGNqpolUh5qgYJuOo2+lkLpsvY/ia+IAcjWcZGRpsYBZjKiGU4WTo3Ckk8NtxJHibOIAgTqaal5prYRKgJV+O3SOpGmkkMVmxJDkZ+MAejSbaF1qqohOhp+gY4GOpGujkMFoxJDjaeMA",
        "amr-character": "YTJ8bEZrhYo8iHygRp9xplKmcMJRxXHlUeQAYTJ8bEZrhIo7iHugSKBwqFKnb8RRxnHlUeUAYjJ9a0hphok9iHyfNndxpVKlcMVRxnLlUuUAZTmAcExqiY81fX+lNGh0q1SpdMhUyHTmVeYAYi91ZE5kfH87fYyOMJ5pnVSfUsBpwDngfOcAYjB1ZE5keX86fYqKL5tpnFaeUsFpwTrge+gAYCx4W0xZhHE3bJVgLF1ukFKPfqtFpmLGOcUAYTR2bEZofoc2gI+TMZFln0ifgbRNt27ePOAAYziEY1ZdjIA8VoSVREB6m16aer1cwHviW+MAS1OChkqCiZ04m4GqSY92sFSxd7JUr3fkVOMAXD6CZUprjYY+iXt4UXl2olekdcNWw3blV+UAYWB+h0aJeqFPoWmWcJdysVSzcslRyHLoUucDYTyEbkxukIg/ioSfUn14pVikeMNYxXjkWOQAWkJ+aUZyjok5j4F4Sn51pFSldsNVxXblVeUAXD5/ZENzmng/jpNgXJN0p1SpcrxRwHHkUeQAXUd7dkB3ipYwlYSQO5Bxq1CtcsRQynDlUeUA",
        "amr-gaze": "ajF6a0BrhoY2iHueQJxuok+jb7xNtnLkTeIAXiZ+akJpiIY3hX2cQptyo1GicsBOu3TlT+MAVCx8aEVnhoM6hH6aQ5lwoFKgcMFPvXPlUOMAXDF5ZUJmhYI5g3yZQplvoFGeb8FOvnLlUOQAXzN+bkFuh4s2inygQp9xpVClcrhOsXTkTuIAYzB7ZEZjhIA6gXyYQ5dvoFGeb8FOwHLlT+MAWD54ZUJohIM5hHyaQpluoVGhb8NPw3LkUOQAYUR8bEJrh4g4iHyeQp1wpVGlccFOv3PlT+QAZUB8aEVnhYQ4hHybQptvolGhb8JOwHLlTuQA",
        "amr-motion-attention": "YDV+bEVriIY4hn+dRJ1ypFKjcsJQwHTmTuQAUjZ4akBsh4Q2iIGaRZ1yo1OjdMBRw3XlTuQATzNyZDxpg342hoCXRpxxn1Ohc8NRxHPlTuUARDl0aD50iIA6kIOYTqJ3oVemdrpSxHbkUeYAXzV+bERriIY3h36dQ5xypFGjcrxPuXTmTOQAXzV+akVpiIU4hX6bQ5tyo1KhcsFQwXXmTuQAXDR8ZkJlhoI0gHuZPpZtnk6dcMFMvXXmTuQAbjV6bkRhfosufW+dN5VkoUWcbL1GunflUeMA",
        "amr-motion-bashful": "YDh8cEVwh4s5in+gRKByp1KncsRQxHTmUOYAXDd8bkZuiIg6iYCeRZ1yplOlc8RQxXTmUOYAYER+cUVxiow4jIChRaFyqFKocsNQxHTmUOYAW0V8bkVmiokmW4GgOERyplOldMZRxnToUeYAYTh9Yk9bhn4wVH+WQj1ynVSbcsJTwnLoUugAYDV/bUpkjIYsXoSdPkl0pFSidMNRw3ToUOYAXTR+bENoioYogYKdMIB0pFKkdMNRxHTmUOUAYDZ9bURsioc2iIGdQ51ypVGlc8NQxHXmUOYA",
        "amr-motion-cheer": "Xjd8b0Jvh4o3ioyjNKJwpFCkcsNNw3LlS+MAYDt8cUZxh5E5jo2FNINyplGmdMZPxXTmUOQAYDd/bEdsjIU8hHOAVYB0olOhdcJQwHXkUOMAYTd+ZUhliII8g5NzM3RznVSddsBRwHXlUeMAYTZ/ZkZnkH48gHh1W3dyn1GfjLtWvnPjRuMAYDJ7Y0hhmXQqdZpiLWBwl1GWfrZLt3DYQtsAYDZ/akhjj4MwfoaYOXB1n1OddsBQv3blUOIAXzZ+bEVsi4Y4hYKcQptyolOhdL5Qu3TlT+MA",
        "amr-motion-coffee": "XzqBdEF0j44xi4KjO5Z1qVGrdbdRwHfkUOQAXjiAcEJujYwrhoGhPH90plCmdMJPxnblTuUAXjx+cEFui4oqi4GgMXxyplCmc8JPxnblTuMAXzx+bEJmjIkqgYKfOG5ypVCkc8BOxXXkTuMAXzt9cEJmi4wqgICiNmtxqE+mcsNOyXXlTOUAYTWAbUVqjIkthoGePX1zpVGkdMJPxHblTuMAXzGBbEJqjIcthYGdPoB0pVCkdMFOxXXkTOIAYTiCcUJwkIswiIOhO5R1qVKqdb9RxXflUOMA",
        "amr-motion-curious": "Xjt+ckRyio42jn+jQ6JyqFKocrxQunTmUOQAVzR+bEVriok4iX6fRZ5ypVOkc8JRv3TmUOMAXER+akNoioMwgn2cPJtvpE+jc8NLvnLmUOQAV0N+akZoi4QrgICcM2lxo1Gid8NOw3TmUeYAWD9/Y0xhin8ueIGYOmFynlSdeMJOwHDoUeQAXUSEcUtykow2joejMH54qlepfMVSxXbnVOYAWDZ+aUVqiYQ9ioKbM4tyo1KjdMNOwnPmTeMAWjJ7aENoh4Q4hX6cQ5xwoVKgcsBQwHPmUOMA",
        "amr-motion-delight": "XjZ+bURsioY4hoGcQ5tyo1KidMBQwHXmUOQAXTR8aURojH4xfoWJQYlwn1KgcsBOwHLmTeQAXTR+ZkZlkIMufY12PHhyoFOgdMJPwnPmTuUAXzV8ZEpkjXg0dZVgLWNynlOfdcFQw3TnTuYAYTd2Z09mh4AyfZZuRoZ4nVyhkL1dwYblO+AAXjZ7akhnin44fJuNLY9zoVSjdMBQw3TnT+YAYDOBY0pjmX80f5NyOXJ3nlSeeMNSw3bmUeYAXDd6bkJsh4Y2hn6bQpxwpFKkcsBOv3LmTuQA",
        "amr-motion-eyes-down": "YDZ8b0dvh4k8iX6dRpxyplKkcsJRwnPmUOUAYDl8bkhshoY8hn6cRZtwpFOjccRRxHLmUOYAYkx8cEhwh4o7in6fRJxxp1OmcsRRw3PmUOYAYD58bkhsh4Y8h36cRpxwpVOkccVRxXPnUOYAYTx8b0hvh4g8iH6dRZxxplOlcsNRxHTmUeYAYjx7bkhuhog8iX6cR51wpVOkccJRw3LmUOQAYzt9bkpsh4g8iH6cR5xypVSkcsRRxHPoUecAXz57bElshoY9h32bRptwpFSkcMRRxXLoUeYA",
        "amr-motion-high-five": "YDOAakVpioU6hIGaRZp0oFSedLtRunTkT+IAXTWCakhljoQyeISZPIR1oFSgdrxSvXjjUuQAW0WBdkt1lI4xhoeiLHp2qlWqh8I8w3flSuUAYDqEb0tkkok7XoedKzt3o1WgeMFTxHjkUuQAVi59W1RUhHhHUH+JQEFvjVSKfapcqWrGTsYAXj2Eckxsk4sog4egMHV1pVSjgMBMvHTmT+QAXUODdkl0ko45hIeiMJJ4qlSseLVTu3jkUuQAXjd9a0JqioU0hIGbP5lyoFKgdLZPsnbjUOMA",
        "amr-motion-idle": "XjZ5a0Vqg4g7h4ahO6Jvo1GjbsNLwmrlQuIAXj58c0Vyh443i5GjMKJxqVKpcMRMw2rlQuUAYTd+aklpioM8g5OaNJh0olaicsJPwmzlROMAYTl9a0pqh4Y+h46gPKB0o1aidMNQxGzlQOIAYTp8a0prh4c+h46hPKF0pFakcsRQxWzmQuQAYDl8bkdshos+ioujPqRypVSkcsJOw2zmReYAXzZ6akZphIc8hoehPKBwo1KicMNNw27nSOMAXjd7bERrhIk6iIiiOaJwpFGkcMNOw27mS+UA",
        "amr-motion-pat": "XTV8b0Nvh4o3i36gRaFxp1Gncb9QxHTmTuQAXkN7bUVuh4k7in6fRqBxp1KocsRRxnXmUeYAXU56dUJ1ho84kHykQ6Rvq1GscMNPx3PnTuUAXzZxbDxsgIY0iXqdQJ5spk6nbsJMxHDmTOMAYDSEbkxqjIo8hoGfSKB0plSkdLxSvXXlUeMAXzmAbktljYsuV4GhOjZyp1Klc8RQyHTmUeYAXjN+Z0JmlIQshIB1QXVyo1CjcMRNxXLmTOUAXjR+bkNuiIo5ioCgRqByplKmcrxQvnTlTuQA",
        "amr-motion-poke": "YDR/a0VriYY5hoCbRZtyoVOgdMBQvnTlTuQAYTWAaEZoln04hI6ORZt0olShdsBRvnblT+QAWDZ8YENolHY1gI19LJN2nFeedsBNvnHmQOUAUTpzYkBkgYYshoJ9NHlrn02gb8RKxHHoQuYAVztzZkBmfoIogIh1RIRonkige8BSw3XnQOcAWjZ2Y0Jjfnwte5CFKYxunE+ee79UwnbmRecAVj12a0NqfoY3iJJ+LIBuok+jeMNKxXnnROYAWzZ7bEBsh4Yzhn6cPptuok6icL1MuXHlTOMA",
        "amr-motion-think": "YEOAbkVviok7jYGgN6hyp1KncsFQxHLmTuYAXjuAakdpioc3iYCeR3lzplOlcsVRxXLmT+YAXTyBbUhrjYo8iIKgUXR1plSldMNUxXTlUuYAXDiBaUhoiYVEgoCcXWp0olSgc8BSwnPmUeUAXjqDbUxpjIhIhIKgYG12pVajc8RPw2/lROMAWzyBcUpujIw4jIKiQHt0qlSpc8hOxnHlSuUAWzaAaktoiog6g4KeN250pVOjdMRRxHPnTuUAWjl/bEZpiohAhoGeVHJypFKkcsRQxHLnT+YA",
        "amr-motion-wave": "XzV+bEZth4g+ioCcP6Rzo1SjcsBRxHTmUeYAXjV9bEZph4gtfH+bM4hyolKhcr9QwnLmUOUAXzR+akhmiIcwfoGaNG10olKgdMBRwXTmUeQAYDqAcE5uiIs7foGfM250plOlc8JSxHTmUuYAYDeAbUxpiYk2fIKdM2p1pFSidMNUxHXmU+UAYjaAa01oioY4eYObM2l1o1ShdcFTwnXmU+QAYDV/aklqiIY2gYKaMHZ0olShdMNSwnTmUuUAYDZ+bEZsiIc6iIKbNqFzo1Kjc79RwHTmUeUA",
        "amr-motion-write": "YTeBbkZskIs6hISaW3h0pVOkdcBRw3bmUeYAXTqAbERrj4sxh4KRQoB0pVGlc8ROxXTmTuYAXjqAbkRrjo00hYKSS4B0pVGldMJPxHXmTuYAXjp+bkJri442hoCTUIRzpVGldMJQxXXmUOYAYzyEcUhqkI81iISURIB1pVOldcRRw3bmUecAYkGCdEVwkJE3i4SXTol1qVSqdsRSxXjnUucAXjWAbUVojYwzhIKRQn1zpFGjc8NOw3TmTuUAX0B/ckJujZEziYGVS4ZzqFGqdcRQx3bmUOcA",
        "executive/dialogue": "XTV5akZqg4U9h3SRUpBupVGmb8VPyHLoTugAXTV4akZqg4U9iHSRU5BupVGmbsVPx3LoTugAXTV4akZqg4U8iHSRUpBupVGmbsVPyHLoTugAXTV5akZqg4U8h3SRUpBupVGmb8VPyHLnTugAXjZ6aEhkgog2f4SjOmxwolKgcMVQxXLoT+cAXjZ7akhqgopDgoSjPYBwo1KicMVQxnLoTugAXzZ7aUdkgootd4SjOFpvolKgcMVQxXLoT+cAXzt7akZsg4k/ioSjQaRwpFOkcMVQx3LoTugA",
        "executive/expression": "XTZ4akZqg4Y9iHORUpBuplGmb8VPyHLoTugAXTN4akZqg4Y9h3SRUpBupVGmb8VPx3LnTukAXT14akVqg4U8iHORUpBuplGmb8VPyHLoTugAXTd4akZqg4Y8h3ORUpBupVGmb8VPyHLnTugAXTV4akZqg4Y8iHORUpBupVCmb8VOyHLoTugAXTR5akdpg4Y9h3SRUpBuplGmb8VPxnLoTugAYDx5akdphIY8h3ORUpBupVGmb8ZPyHLpT+kAXTJ6akdpg4c9h3ORUpBupVGlb8ZPxnLoT+gA",
        "life/coach": "YTWCa0xriolDipCiQqR4o1mieMJUwnPmS+UAYTWBak5li4g5fZKjOGp5o1qieMVUw3PmTOUAYDaCalFki4g/dJGiMGt5olqgeMRUwnPmTOUAZDaFa1Joj4k/fJSiK3J8o12iesZXxHbmUOYAZjmGaVJnkIRKg5CMYHB7olygeMNUwXPnTOUAYzaHa0xqkIZEiZCPQqV6o1qieMJUw3PmTOYAYjSEaktrkINEiZGQQ6V5pFmkecBUwnPmTOYAYTWDaUpojYk6hZCQSHZ6o1qiecNVwnTmTOYA",
        "life/physical": "UjR9YUdri31BiZOaPqJ7nlugeMJSwXTmSOUARzZyWj9mh2YyeKBtIYd4l1ibeL1Mu3DmPeQATDdyVT5liWIyeaFgJIh0lVWbiLRXvHjdQuAAUjJ0Yz5ogX0zgIqQNpVvnVCfdMBLwHTlReUAVTJ+XUZkmHUzfo12SH56nVqffsJSwnrnSOYAVDp7YDlhlH0lf4eBNYRvo02jhMFDxHbnNOgAVjp7XTpfjnwofIaDOoNsokyjgsBCw3boNOgAWDJ7Zj5ki4MvgIGKQIpvoU6icsFIwnLnQ+YA",
        "life/reading": "aDSFaVBolIBCgoyKUot8o12jeMVWw3PoTOgAZzeIak5pkoI9gpOHQoZ7olugeMRUwnPoTOgAZTqIaFBhlYY4eIyUSG96olufeMNUwXToTOgAZD6GaUdolYQ2gIuLPoV2oleidsJTwnToTOgAZzSFZ1FjkIhAf4iOPG16o1ugeMRVw3PoTecAZzyGZk5jkIY5foiRSHd6oVugeMNVw3ToTOgAZjyGZlBhkIc1doqUR3V6olugeMNWwnPoTegAYDJ/Z01jiYQ2eYeRM2h6oVqgeMNVwnTnTecA",
        "life/suit": "bEKCa0hqjIg8ipGjPKZ4pVeld8dRxnboSOgAZjmGaktpnIk2hYh+S317p1imeMhSxXXnSecAZzWGakxmnIMwgoqVSJN7plmmeMRTxHboSegAZDCGak1rnIo8ioiFU4R7qVmoeMdSxHbnSuYAZDKHYkxhkIRBgpqgO598o1uhesVTxHbnSuYAZS+LaFFglIota5ukLUx8pVqjecdTw3boSuYAZjeKaE1flIsqUJulNi17pFqjecZSxHboSuYAZzOKaE1llIowf5qlNGJ8plqkeclSxHbnSuYA",
        "life/play": "YTSAaExmiIZAhY2iP6F1olegdcRRw3LoSOYAYTSAZ1BjiYU6eI6iNWh3o1qhdcVRw3LoSOYAbTeAaE9iiYY4co+iM1x2o1mgdcZSw3LoSOcAZDWDYE9fjYBEgJpwOG55oFqfdsRSw3LoSOYAYzZ4ZkJjgoUwiI2gOHhuolCib8RLw3LmSOUAZD16YkZahX8ya5GZOHVunlCdgb5HwXjmReUAWH99eT2XioBEuYyeTNputU68lrQrvXzkPOUAYjCEZlBjjYY/hJOjPnF6o1qhd8ZSw3LoSeUA",
        "life/surprise": "XTZ7aUZohYM7hICRRpFxpFKjccVMxHDoR+YAXjh+aEdnioQzgoCRQnpyo1OhccVMwnDoR+UAXjaBaUhkjIcwgICSN29ypFKgccVMw3DoR+UAXjV+aUhmhoU7iIqUNnxypFOjcsVMxHDoR+UAXzZ/YUtkgoNFg4qGOIJyoFSecsRNwnDoSOUAYTmCXkxmjIZHhY+EOYh0olSgcsVMw3DoSOYAXzl/ZkRmkIU0gomIPYhyolOicsVMxHDoR+YAXjN/XUZjkG80dJN6Mn10oFSecsRNwnDoSOUA",
        "life/errands": "YTuCakxoiodCho+iVIB4olqhdcRUxHLoUOgAYTuEak1ojIk+gZCiX3d4olqgdcNUw3LpUOcAZTqCZEtonnU6gYR2NpZ5oVmhdcNUw3LnT+cAYTeAa0priIlAiY6iPaF1o1ejc8NSxHLoT+cAYTqEZkpolIQ/iI2JTop6o1qjdsVUxHLoUOgAcDSGalFhlIs4aJKQJ2B5olqgdsRUwHLpUOgAbDqKalFomYo8f4yVMHF5plqkdsdUw3LoUOcAYTiCZU1mj4BKhXODaZJ5o1qidcZUxHLoUOgA",
        "life/desk": "XzWAaEdojoU8hoSLTIp1pFSldcRQxHTmS+YAXjuBZklnjYZEhoiJWXJ2oVaidcNRw3TmTOYAXjqBaEhojog8hoqJVX11olWidcNRxHTmS+cAXTV9ZEVliIU2hJB0TIJ2oVWidsRQxHTmTOYAXzqBZkZmkIQ8h4mLTn52o1SldcRQxHTmS+cAXzeCZkdlkYU5iouMSnt3o1ajdcRRw3TmS+YAYkGCZkhikoU3gIyMUHt2o1akdcRRxHTmS+cAYj6DaEhmkIU8homNU4F2pFWldcNRxHTmS+cA",
        "executive/curiosity10": "YDR/ZUpmjIA8gYqGRIV1o1aidMVQxHLoSugAYDSCZkpljoM8hY6IOXp1olWhdMVQxHPnSucAZUOGYkxekn4yeJKFPm11olSgdMVQxHPoSugAWjWBZEhkjIA/go+IVW51oFWgdMRQxHPoSugAYDV7Z0ppfIJAg4eQP6B0olaidMRRxXPoSegAXDh8ZkhogYJAhIqLPqByolWidMNRxHPoSugAXDl8ZEhof4BAg4eLP6BzolahdMRQxHPnSecAWTN5YEZjgn0seoeKL2ZzoFSgdMRQxHPnSuYA",
        "executive/keepsakes": "XDJ8Z0JojoEzhISJRYtyo1GjcMNLxG7mReYAXjiAaERkjYgsfYGSP3dxo1GgccNLw2/mReYAXj58aT9oiIkwhICTRYJwpFCkcMRKxW7oRecAXDJ+ZUZliHg8eoKCR4NyoVKgcMNLwm7nReYAXDJ9Z0Joj4A0hYWIQotyo1GicMNLwm7mReYAXTt+ZUBnj38yhISKQYxxoFChcMFLwW7mReYAYDByYj9cg3kpXopkGU9vnU+db8JKw27oReYAXzFvYj1efnwmYIJqGE9tnU6eb8FKw27pReYA",
        "executive/overtime": "YDyAaUlmiog1g42jOpx1o1aicsROxG7mROYAYDuAaUZniYc2iY6jQ4d2pFakcsVOxG/lReYAXziBaU5jh4Y4gJKTRGN2pFeidMZOw2/mRuUAYTaBaVFkioo6f5eCRmN4pFiidcZQw2/mR+UAYDyCZ0hmi4k6hYyISIh3pFikdMZQxG7mRecAWzmEX0dilHo8fpiOSpF4oFegdr1QwG/mReUAXTCAWEVcjXg3fpCROJR2mlaZdbxRu3DlRuUAUzh5ZEJmh4QzgJB6N45yoFOidcJNxG/mReUA",
        "amr-motion-eyes-up": "YDp7dUZ2gZQ+koKrPaxvrVGscMhRy3HmUecAXjV6dUZ1gZM+kYKqPatvrFGqcMdRyXDmUeYAXi96dEZ1gpI+kIKpPapwqlGpcMhRyHLnUeYAXi16ckZzgpE/kIKpPqlwqlGpcMdRyXLmUeYAXzR5cUhwgJBAj4CpP6puqlGpb8hRynDoUucAWy54bElsgIxAjH+mP6hvp1OmbsZSym/oUucAXjR4b0hugI8/jn+nPqluqFGnbsdRym/oUecAXC14aktqfotCi36lQadupVSkbcVTyG/oU+cA",
        "amr-motion-startle": "YDV+bUZsiIc8h36cRpxyolOhcr9RwHTkUOIAXzZ8bkVuh4c6iH6cRZ1wpFKkcb9QwHPlTuQAUUFxc0F1e440jIiFLIhtqU+rccVOynPmTuUATD5tbEBueoUwi4R6LHxsolCkgL5SxGjiQuQAYzV6aUlkfoUwf5CDPIFun1OggL1WwmzjReQAYD58ckhuhIw2h5KeMKBspE6lfsFWxGrjQecAXzZ8cEVuh4g2hpSdLZ1wpFGlcsJQxHLmTuYAXzd8bkRth4g5h36cRJxxpFKjcr9RwXTmUOQA"
    };
    // 42 bytes per original frame. Eye and brow centres, ten distal
    // digit pivots relative to tips, then eye and hand confidence values.
    // The offline measurements require no model, camera or network at runtime.
    const details={
        "scenes/weather-cold": "VDRSLW0zbixxdtpve5VwfYZxgIdxg4dQdDlReXRRe3ZQfodPgIjd39jeVDVSL2w0bi5uY9prZ5VraYZrbHZqb3dTZDlXZ2VXaXZXa5ZXbpfh4NDaVTRTL200by5tbI1rZIxqZIxqZY1qaotkbExpZUtqZFxrZWxsamzi6KrJVTNTLW0zbyxvcttueoRvfHZufndugYdXcipYd3VYeIdZfIdZfojc39rV",
        "scenes/weather-wind": "cjVwL4s0jC6RpKWPrJWNrMiRrMmTr8dso1Rpp4ZppXhnpohip5nc55iLczRvLYgshySTf+iUhMSVh9aYi8acjbdfeV1KbcxCb9s+csw7esrp7NX0czhyMoo8jTeGbet9b+d7cdd6dNh7d9lFZzlGajNGbjNEcEVBdEbj6erlbzVtL4cziC2Op8SPr6SMrdiPrtiRsNZub0tyc4ZzdpZ0eJd2fIfg7ZLa",
        "amr-character": "VzJVLG8ycStuqbRvsqRvsbdzsqdztMZUq0NRs3RQs2ZMsndItJbi5pubVzNVLHAzcSttqrRtsaZrsMhvsrdwtMZRqmNPsXRPsGZLsHdHspbc3ZibWDNWLXAycSxyqJRxr5Vxr6d0sKd0sbc/ZH4zXowxXX0tX30pZozj5Z3dWzlZM3Q4dTJwq8VzsqVzsah2s6d2tLdJVi09Qo8zQa8sRK4nS63o6ZnqXTBbK3UudiiSmmOSncaPn9aOodePorg2sJMzsHkxr2otrXoqrHnh6uDqXDFZK3QudSiQlWOSl7SPmdaPm9aRnLc1rJMxrYkvq3ksqnkoqHnn8OToWy1XJnIpcyCMS86ePV+nP0+vSDyyUio3R00eOs0UPuwQRusQUNnk6ufqWjRYLnMydCyYnjSnmzSqnDSpnUSnnUU+nmMroaMno6Ijo5MfpKTi5+30YTdeMXc0dy5/mJWCnpaBn5aCoaeDoKdVMmtYMTZXMzVVNkZQOFfX7KLAXFJaTHZPdkh1rrZ5spZ7sZl8sqh/sqdWgzlYhlVZiGZZindYjHjf6J3GWUBWOm85bzNwa+lua8ZvcJZvc4ZvdoZeaylea2Vfb4Zfcpdfdpfk4NvWWmFYXHFgclpFkNg+lMQ+lrY+mLc/mseCkTaElYWDlpeCmZeBnJfm9NCwXD9ZOXI5czJzpNZ2rJV2rKd5rch6sMZhbyllcVZmdXZmd3hlfHfh4J7VVUNRPWw9azZ6adx4a8Z4b5Z3c4Z2dodTbjpWcGVWcoZXdYdZeIfi2uPVVEBROms8bDZ/V7iBW4GGXoGJYIKNX5R2iwiDlBmCkyp/lTp9lTrq6MfJV0ZWQG9IcUJ5g/p2hedyiPhxi/h0j9lHgylOhCdRiBhRiihPjjnc2OPj",
        "amr-gaze": "TyhQIWMuZyhwpKVxrJVyq5hzq6h0rrZPpURKrHRKrHZHq3dDrobx45ukUyZRIGwmbh9yo6R0q5R0q6d1q6d2rrZJonVHqYVJqXZGqHdCqZbq35WmXytcJ3EmcCBxoKZ0qJZ0qZd1qKh2q7ZJoIRJpYVJpXdGpIdDpYfU4J2oPi09KE4uTylvn6Z0p4Z0p5h0pal1qLdKoIRJpIVIpXZGpIdDpYfs5pqsVDNSLm0zbixzpKVxraVzrqd0r7Z2sLZNpVRKq3VKq2ZGq4dDrobq6Zqjci5xKIEsgSZxn5V0p5Z0qJd1pqh1qbZJn4VHpIVJpHdGpHdDpIfe56ClPj08OFA/UDpvoaVzqIZ0qJh0p6l1qqdJooRJpYZHpYdGpXhDp4fn556qVUNTPmxCbT5ypZRxq6ZzrZd0rad0sLZNpGROqmZNq1dKq2hFrYfm4pGdbj9tO388gTdxoaV0qZZzqqdzqbh0rLZIooRGqIVHqHZEp3dBqIfZ4Z+t",
        "amr-motion-attention": "VjVUL240cC50pKR0q6V1q6d3q6d3rbZJooVJpYZJpXdGpYdDppfl56CzRzdEMV8zYC13oqR5qJZ5qJd6p5h6qadRolVPqHVOpmdLqHdGqZfv4Z+YNjczMEszSyx1oKR4qKZ4qKh4pbl4qLdToVVRpYdRpmhNp3hJqZfq55+cLUIoO0A6PjF5oLR/poZ+ppd+pJiCp5dWpVZWqWZVqWhSqnhQq4fx65mYVTVUL241by90o6Rzq6Z0q6d2q6d2rbZPolVLqIVMp2dJqIZDqJbk5puaWjVYL3Ezci1xoqVxqaZzqad0qbh1q7ZLn3VKpYVKpHdHpIdDpJff4piiXDNYLHEscSRsn7VtpZdspahvprhwqcZJnXZJpYVJpXdGpXhBp5ff6ZadcTVyLIY7ijNbouZZqMdaqLlbqslirpdBnHVBpXRBpGc/pXc7pXfj7IaN",
        "amr-motion-bashful": "VjhUM283cDFwqLRxr6Rzr6Z1sKZ2scVPqGRNrXVMrGZJrYdEr5bp5JmjVzdUMW40by11pKV1q6V2q6d4q6d4rbZKo3VKqIVKpndIp3dEqJfj5J6uVkVUQG5CbjtsqdRtr8ZtsMdysrd0s8ZNqGRLrWZLrWdJrndEr5bf4p2iVEZRQWpBaztzp7V0rbV2rqd4r6d5sKY/Op1AQadARKVCQ5RAQZfn35KYXjhbM3ExcSt6mpZ5n6d6oah6oah5ordKMotGKY1FKHxEKGxDKmrn7Ke+XTVaL3QvdCl2oqZ2qqR4qZd5qad5rLVLPotKQpdJQoZJQnZGP3fk8ZK4WDRWLnAxcCp2o6R3qZV4qKd6p6h7qbdHezhGfkNEgjNBhDQ9hUbg5J3iVjVUL241cC9wpcRuq7Zwq7d0rKd1rbdPpWRNqoRNqWZJqYdDq6bn5pub",
        "amr-motion-cheer": "VTdRLW40byuCs6KFucaFuNiHt8iLt8c+tHI6uVU6uUY4uEc0t1fj2/TuVztVNXA5cTKGcZ+Ybzuab1ybcV2bdmw+cX4ra8wpa70ob60mdazk3ujsWDdVMXA1cS5mdK1ma5tlaqxla5xmb5pkdWxla2tla3xlbHxlcHze37GvWDdWMHI0cy2NXZ+mWTypWzyrXzyrZUs2XI8eVu0aWN0ZXd0ZY8zl5vHwWjZYMHM0dC1paL9rYZtrX5tsX5xtY4tmalxrYTptX0xtYGtuY2zf5avDWzJYKnQvdCeIVuiOWIKQW3OSXnWVYYY/Uig9VXM7WYM5W4U2Xobj69zgWTZXMHIycyx6n8SApHV9pJd/pJiBpZc/UX9LZXRLaHdKa3dKbnjh5ZjcVzZVMG80cS5vpMRxq6Vzq6d1q7d3rbZPpGRMqYRMqHZIqIdDqJfi5Jyl",
        "amr-motion-coffee": "VDxSNWw7bjRyp8V0rqV1rrd4r7d5r8ZMlDdNmEZNmjdMnkdJoVjv7J/dUzlRM2w3bTF5pbV5rKV5q7Z6rKZ8rKZPdChRdlRQeVVOfGZMfnfo5aThTTpLMWQ9aDV4pZZ0rMZ1rKd2rrd4rqY/byhAc1RAdWY+eHc9e3fu4pfiUTtQM2k+bDZ6oqZ2qcV2qbd5qad5q6ZMXRlNXzNNZFRMaGVJanbq4p7kUztRNGo9bDZ6pZZ3rLV5rKd6rqZ6r6VLVxpMWURMXlNKYnRIZXbl35TlXzdcL3YzditvpMVurMVvrMd0rbd1r8ZQbwpRckVQdmVPeHdNfHfW5ZDZWDNWLXAucSh6oqV7qZV6qbZ8qKd9qaZQdBhSd0RRelZQfWZNf2jh5qXcWDlWM3A3cTF1psV0rbR2rMd5rbd6rbZNkjZNlkZOmDhMnEhKnljo5J/e",
        "amr-motion-curious": "VTxTNm07bjVyqLV0r7V0r7d2sbZ3sbZNqWRKrnVKrmZHrndEsIbs6piyVTNSLG0ubSZxpLZxraRyrJd0rbd0r8ZKpYRKq3RKqXdHqXhDq5ff4pSkWURWP3A+cDZupbRvrZZvr6dzrqh0r6dLpFRHq4VHq3dErHdBrYfi6qKnV0NTPW08bTRxpLRyrKVxrcd0rLh0r8ZFVF47R545RY41RX8vSo3j5ovjXT1aN3E0cC5zn6VwqLRxqLdyp8l0qsZMT1xBQ40/P306P301Q43k6YzgWUVWP3A+cDd0qdZ4sbV5sMd9s6V/ssYqY48gYo4sZT0zaD03blzg5ZXZUTZOMGkzaSx7oKV7qqV7qqZ6p6h6qsY0e50fe9kbfdoagtoah8rq5aPqUjJQLWowayp0oqR0qqV0q6d2qqd2rLdLo3RJqIVJqHZGqHZDqYbm5p20",
        "amr-motion-delight": "VjZTMG41cC9yo7RzqrV0qqd3qqd4q6dJoIVKpHVKpHdHpHdDpZfj4pinVzRVLm8ycCt1jsV5kYZ6kpd9lIiAlohTijZQjoZPj4dLkZhIlIfg4dzbWTNXLXIxcyqAb8iCcaSEc6WGdqaJd6hQbihNcWRMc3ZKdndJeIfa3tzhWTRWLXEyciqFTt6ZQV6hQV6oR02sUTs7Tk0nQb0fQs0ZR8wVUcvc5OjmXjZcL3YxdiqRXauTYrWSZLaSaKeTaqhciTVZjJZWjZhSj6hPkZnd6dnUWjZYMHE0ci6XnJOvnDSwnESxnESwmWU1nmMhpLMcpKMZo7MWobTk5+ftXDNZLHMvdCeRWY+HaXaHa2eHb2iHcng6V69LaHZLa3dKbohJcYjg59vgVTZTMW02bzBxo7RzqqV0qqd2qqh2rLZKonRJp5VJpXdGp4ZCp5fl5Zqr",
        "amr-motion-eyes-down": "VTVTL240cC50oqV2qKZ2qKd3p6h3qbdKooVKp4RKpXdHpYdEppfk5JypVTpTM245cDJxoaV0p5Z0p5h0p7h1qbdLoYVLpYVLpXdJpYdFpZfh3ZaiVktURm9LcEVzo6V0qaZ0qqd0qbh0rMZJooZKpXdKpWhJpXhFp5fk4pStVj9TNW4+cDR4n5Z4o6d5pJh5o6h4pbdLooVLp4ZLp3dJp4dFqIfg4aCsUT1ON2k7ajZ6n5Z6pKd6pJh6o6h5pbdKoYVKpYVKpXdHpYdFpZfq4qWsSz9IOWE9YDd0oKZ1pqZ2pqh2pbh2qMdNoXZMp3VLpndKpndFqJbs2ZqfYjthNXk4ejB5n5Z6pJZ6pJh6pKh4psdLoIZLpYZLpHdJpIdFpIfS35qrZT9lOHlAfDl0n6Z2pJd3pJh3pKh2pbdNoHVMpYVMpXdJpYdGpofX156j",
        "amr-motion-high-five": "VzRVLnAzcSxxoMR0pqZ1p6h4pah4qLdSn1VPpHVOpGdKpXdFpZff4pqdWzRYL3Ivcih4ocV7ppZ6pbh8pad+pqdNkFNKlJNHlYRElIY/lIbe56PlWkRXP3E+cDdvqvVvssRwsdd2sseAspc/aj0uWZ4oWJ4gXK4aZbzd5p7oXTpaNXU1dS90o+V1q7R1q8d5q8h6rMc7HT4sC54jCZ8aDK8SFc7f7YfjXi1bKHEocSJ6jZZ0lNZ1lsV4k5h8lXdUMi1DH585Hq8vJM4pL8zl75rpXD1ZOHM3czFxqNZ0r7V1r7d5sbd9sbdLcglAZEc8ZjY4aDcvbFfi45ndWkRXPnE9cTd0qdV2r5R3rqd8sKd/r6c8nlQnoqMjo5Mfo5MbpKTZ4prmVTZTMW42bzBsodVtqaVvqqd0qqh2q6dPolRKqIRKp3dGqIdCqZfl5Z+h",
        "amr-motion-idle": "VjZUMG41cC9+sKKAtsZ/tteBtseDtLdHsWJDt2ZBt1c+tVg6tWfk4PTxVj5UOG88cDWLsaKOttaNt9aPt9aRtcc7sWI2uEQ2uSU0uSYxt0fj4uvsWjZXLnIycymOp6KPr9WOsOePsOeTr9c7qXI3sUM2sTQ0sTUwr1Xe4eTrWzlZM3I2cy+JrpKLtNWLtdaNtdaPs7ZHsHJEtVZDtjdAtUc8tFfi4OvvWzpZNHM3dDCIsKKKttaJtteLtteNtcdHsWJEtlZCt0c+tkc6tVfg3efwWTpWM3E3cjCDsqKFt8aEuNeGuNeIt8dKtGFFuGZEuVdBt1g9t2ff2e3rWTZXMHEzci1/sKKBtsaBt9eCt9eFtcdHsXJDt2VBt1Y+tVg6tGfh3u/wVjZUMG41cC6AsaKBuMWBuNeDuNeGt8dFtHFBuWVAuVY9t1c6t2fl3fDu",
        "amr-motion-pat": "VDVSL2w0bS55paV6raV6rKd6rKd6rrZJp4RIq4VIqndGq3dDq4fo57G6V0NWPW9EcT10p6R0raV0rqZ2r6Z2sLVQqFRPrGZNq2dKq3dFrZfg5ZWiVU5TSG1Ob0l0qpR1r6Z1sKd2sad2srZLq2RLr2ZLr2dIrnhEr4fm5ZysVzRYLW09cTh1ooV2qaV2qad3p6h3q6VJpXVHqoVJqWZFqodBrJbb4KmhXTVYL3IrcCN2pcZ3r6R3rad5r6Z5r6VNp3RLrZRLq3dIq4dErJfi5pmlWzpZNHA2cTB2p7Z2r7V2r6d4saZ2scVEGz1SFQpVFhpVGRpTHjrx9JjUVjRULm4ycCxuZflqaLVqapVrboZrcIdUZRhYaGRYa3VXbYZYb4fh4NbhVTVTL200by5yqKRzsKR0r6d2saZ2srVRqERNrXVNrGZJrIdDrpbo6p6c",
        "amr-motion-poke": "VjRULm8zcC1vo8RxqaV0qpd3qah4q6dNoGVLpIZLo2dHpIdDpJfi5ZulWjVXMHMzdCx6kdZ+l4Z/mJiBmZiFnJhNo3RLppVLpXZJpYdEppbh49qjVDZRMWwxbCp0e/d1fsR2gtR6hsWAibU1o2IlqJIhqoEdqZIap5Pg3N3kTzpMNWY1Zi9zbr6GYkyMY12SZ0yXbUxFak0yXc4rXr4mYr0iaszt5/PtVjxSNm01bS59ZM2RWE2XWU2cXk2fZ0taeSplhCdliDhjizlfj0je3PLcWDZWMG8xbyqakUSfkoKgkqKik6OjkZQ1nGIro3IppFMlpFMho2Ti5ufrWD1UOG00bC6Pb52jazmmbEqqbzusdDowb44XauoRb+kQdOkQfNjc2OjuUTVPL2o0ay5zoqR0qaZ2qqd4qZh4q6ZPojVLqXRMqFdGqYdCq5bo5p2k",
        "amr-motion-think": "WkRYPXFBcjpwpsRyrZVyrqd1rrd2sLVAuXE+vlU9v0Y6vUc2u1fk6JbtWDxVNHA4cC90pKVyq7Vyq7d1q7h2rsZZalxWZFZVb2JScnJQcnTl4JHfWTxWN281by13o7Z3rKV3rLd4rbd4r8ZeYDtjXjdkY1ZiaHZia3bm5J7LWThWM24ybixvotZxqqV0q6d1qrl0rcZbVpx0WFhwXpdwY6dvZ6fj5ZbLWjtXNXAzcC15o6Z4rLR5rLd6rKh6rbdeW4tzXVZvYqZwZqdvaqfk6KPNVz1TNG43bS1yqcV1r6V1r7d4sKd5saZTbGxPbVNOcVJMdGRIdXbi4ZrcVjZSLm0wbSd6oqV5qqV5qad7qah7q6ZAWo09XmM9YFM7YlQ4Y2Xk4KbaVjtTNmw1bS91o6Z0q6V0q6d2rLh2rsZhYTtkXTdmYkZlZ2Zkambn4pvG",
        "amr-motion-wave": "VzVVL3AzcS1xpLN0rIR0q5d2q7d3rLZKtGJGuXZEuWdBuGc+uGfi5I7qVjVUL28zcCxuo8Rvq5Rvqqdzqqd0q7dEj0RCk2VAlFc9lWg4l2jf45PkWTVXLnIycit2oaR1qKR2p6d5pqh5qLZFWk02S64zSp8uTI8pUo3h55HjXjpbNHU1dS92o6V0q7R0qrZ4q6Z4rLY5VH8fTuwaU+wXWewYYtrc54vsWzhYMHMzcyt1orV0qrR0qbd4qrd5q8ZDVU4yR64rR64lS74gU83k6JToXDZZMHMzdCt5oKV7ppV7pZd9pZh+p5c/T28mSN0eTNwaUewaXNrd5p3xWDVWMHAzci16n6V5o5Z5pKd7pJh7pbc8Zm0uY2YsZ0Ypajclb1jg45zhVzZVMHA0cS53oqR7p4Z6ppd7pqd9qKZCsmI7umQ6u1U3uVYzt2bj4Z7v",
        "amr-motion-write": "WTdXMXE2ci9wntRxopZzo5d3pJh5pqdxdSZ1d2JyeYNwe4Rue4bg3N7VWTpXM3A3cTB0ielvi9htjNltj9pukslWdhhXd0RVe1RSfWZQfmfd3NjfWztYNHE5czF9ibpvi9prjOtqj9trksphdylkekNifVRegGVbgnfa3NfRWjtZNHE6czN9iapujdpqjutokNtplMpjfTlrfjRtfzRqgTZngkfZ29PQYD1dNnc3dzCFipp0jdpwjutvkNtwlMpbcyladkRYeVRVfGZSfWfS4dzWX0FeOnZAeDmBi6xykOpukettk+tul8pjgShpgzRnh0ViiWZfi3fQ2trOWzVYL3Iwcil9hcxwi+ptjOtrjutukcpXcClWdENUd2NReWVPe3fg59niWkBZOXJAdDh/i6tvkOprkOxqkuxrlsphfSlmfzRkg0VhhWZeh2fX4NXN",
        "executive/dialogue": "VDVSL2s0bC5iitlck9daluhbmdhenchkjChqlDdqlzhpmjhnnEju7rrEVDVSL2szbC5ii9lclNdaluhbmehfnchkjChqlDdqlzhqmjhnnEjv7ra/VDVRLmozbC1iitlck9dblelbmelenMhkjChqlDZqljhpmjhmnEjv7bi/VDVSL2szbC5iitlblNdaluhbmdhfncdkjShqlTdrlzhpmzhnnUjw7rrCVTVSMGszbS58taF8udZ8udd9udeAuMdLXHxCT3pGYUJEZFNBZWXr6fTdVTVSMGs0bS58taF9ucZ9udd9udeAuLcqbf0rgKcygYk3gok7g4rq6vTOVzVVMG4zby18taJ9usZ9utd9udeAuLdKSG5DOY5BNn49N344O33u7fTdVj1TOG05bTN8tZF9usZ9utZ9ucd/uLdMt3FKvVVJvUZGvEdDu2fq6PHx",
        "executive/expression": "UzZRL2o1ay5iidlckudblelbmdhenMhkjChpkzdqljhpmjhlnEjq6bjCUzNQK2oxbChhitlbk+ZalehbmOhenMhkjChqlTZqlzhpmzhmnUju67TAUz1SOGo9bDhiidlckedalelamelcnNhkjChpkjdqlThpmTdlnEfw67rBVDhRM2o1ay5iitlck9ZalelbmdhenMhkjChplTZplzhomkhlnFju7bfATTNLLWM2ZTBiitlclOdaluhbmdhenMhkjChqlDZqlzdpmjhlnEjz6LjAXzNdLXQxdSpgitlblNZZluhamehenMdkjDhqlTZqlzdpm0hlnUjh87HCWT9WOW85bjJjicpck+dalvhamehencdkiyhqkidqljhpmThlnEfk57TCWjJWK3AsbyRhitlbldZZluhamehenMdkjDhqlTZqlzhpmjhlnEjk7q+8",
        "life/coach": "WjZVLnIxciiItKKLuNaLuNeNuNePtrdPtGJLuWVJuVZFuGdBt2fj6ensWTZWMHEyciyJtJKMuMaNuNeOuNeStrhEW4tBXnJBYmE/Y3Q8Y3Xj5+3WXDZYLnMwcyeJs6KMuMaMt9iOt9iRtrciYOgSWegnZSUoaCcmajjh7OfYXjZbMHUxdSuNspKPt8aPt9eRuNeTtrcXX+sIZ+gHaOkJauoObMrg7uvqYzpgNHo1ey+MgMuJg9mDhuqBiduBjNptXip2Xjd0Y3dxZ5dva5fX5+DQXThaMXQydCuOhMqKhemFieqCi9uCj8pRs1JNtmZLtkdGtWhDtWje5+DoWTVWL3ExcyuPhsqLh9qFiuqCjNuCkcpRtFJMt2dKtlhGtWlDtWjl5+LlWDVVL3EyciyOhcqJh+qFieqDjNuCkMtQXI9ZbnRZcIdZc4hYd3jo5ePR",
        "life/physical": "SjZHMWEuYSiLqpKOsLWOsMaQsMaTrqdHtHFEuGRBuVU/uFY7tmbu5erhQTY8L1cuViWheHWyaDm7Zym+aim8ckcjjIcKg+gFhekEidkFkbfv4eLkRjhBMVwxXCmdaJerT0yzTzy3UUy6V0oolYMPkOYNktUNlcUPl8X54+TeSjRILmIxYyqFnpOHo8aGpOeHo9iJo8dDoUJCpkVAqEY9qEc5qFfp4ebrUTJMKWcsZyJ7b+h+cZSAdIaCd3eCeodccSlddWVcd4dce4dbfojr6uneTztLNmY2ZzB2ddl3eqR6foZ6gYd7hIdHeSlHfnZFgZdEhahEiZjw4NjhUDtONmc3aDF2e8h3gJV5g5d5hoh7iphOejlPgGZOg4dNh4hMiojp4NPeUTNOLWkwailwg9hxiJdyioh0joh1kohUgyhUiXZTi4hRj4hQkojm3N7c",
        "life/reading": "XzRdLngyeSx9h+h6iud4jOh6kNh9lMhjhihoiSZpiyhojzhlkUne5eHZXzhcMXc0eC2Mf8iHhOeEh/iEieiGjNhOfVhSgCdVghhWhBlThznd497dYTxdNng2eC+DjOl9jtl5j+p3kup5ldphaDhkaUNhbGJcbnNXb3Xc69vZXz9cNnY9eDV9huh5h+l1iep1i+p2j9pMfTdPgDdRgihRhClPhznd4tjbYDRdL3gxeSuJgp11iNpviexvi+xwj9pFWWxEXURFYkREZlVDaWbg5+LiYD1dN3g3eDCJhJ10jOpwjPxvj+txktpjbihjcUNfdGRbdnZYeHfV5drSYD5cOXY3djCMhpx4j+lzj/tykep0lMphcgdidERfd1VbeXZYe3fW5djVWjNYLXIwcyqJhZx2i+pxi/xxjexzkMo+UW43V1Q5XVQ4YWQ0ZHbi59rc",
        "life/suit": "YUNfPXdBeTuIs6KMucaNudaOudaRuLdKtmFFvGVDvUVAvFY8umfY4/HvYDhdMng2eTB5cOl4dIR4dnZ4eXZ4fHddbylec4VfdZZfeKdffJfc5t3XYjVfLnkxeip2k+d3mYZ5m4d7nYh9oYhgkiZgmIZemphcnZlZn5nc6uvVXjFbKnYveCh9br54fHZ4fmd3gnd4hXhdcH1le4dlfJhlgahlhaje5+PYYTJeKngueSaUsJOltUOrtUOusUSwqUZIr1MzuMMtt8QptcQmsMXl9vr/ZS5gJ3ooeiCUtpKWu9aWvOaYvNeZusc9MU05JCw6Iy06JS05KT3n8OjPYzhgMnoxeiuUtpKWu9aWu+eYu9eZucdHDx5VBwpXBwxYDBpVEUvl8OneYDNdLXgweSqUtpKWu9aWu+eYu9eausdFSQ1LSBdNSgdNTRdKUDje6PLr",
        "life/play": "XDVYL3IucieEsaKHtsaHt9eJtseLtbdLtHFHuGVFuFZAt1c9tmbh6+npWzVYL3EucSeHsaKLtsaLtteMtseOtbdFVT07SUk5TDg0U0YuWWff6enWXTNdLXQ6eDSHsqKLtsaLt9eMt9ePtbdFRE9BPSk7S2I4UHI1UnTe4enUXjZaL3QvdCivWiy7YTq7Yzu4ZEyyZ1smWN0WYuoWY9saY9wgZcvl8OTbWDRXK244cjCFr6KYsWSesFOhrlSgrFVJZzxHaSdHbjdHckhGdljo5+rkYDxfM3Y+eTaPq4Glp0Soq0Onq1OnqkRWfQdKcUg8fJQ3hIMyiIPf59vYTYNKf2N7Y3Z/saGOtXKUtYKbtHKfsnNb8XBW92RV+DNR+ENL9GTx6OTeYDFcKnYrdSOJtKKNucWNudaPudeSuMdJWj1JWxdLYTdLZVdKaWjY6u/h",
        "life/surprise": "VzZUMG8zcC15kbdwm+hunOltnOlvnshRkFdYmydbnChbnClZnUjn6dTVVzpUM241by57jalvl+lrmOprmdpunMhbciladEJXdkJTeENOeVXn5dDfWTdVL28ybyl5jshsmPhpmPpqmepunMlHYUpPXiZMXyZIYjZAZGfp6c3LWDVWL3AycSyOj6qGlcqAlsx8ls17mMsxbposblkzcjk4djk5eUnk5da6WDlUM24zbyuLetmJfOiGfeqGgNqGg8o4dUk7dhg+eSk+fDo9f0rq5NzWXTpaNHM0dC2LddqHdeiDd+qDe9qEfso3fUg6fik9fyo+gjs+hkvi5+XZWDpVNG82cC97fvh5guh2hPp2h+p5i9pMgChQgihShBpRhytPi0rl4N7iVzRVLm4xbyuMebaGgeiDgvmDhOqFiNk6fFRAgSdBghlAhSk+iDnl5Nzg",
        "life/errands": "XjtbNXU3djCIr6ONs7eMssiOsriOsahodhhveRZufSdsgEhpg0jb5NDLXTtaNXQ3dTCIr6ONsreMssiNsriOsbh1cRZ5dXN3d4R1eYZyfJbc5NjZYTpeMXg3eS1phMNphmJthWNwhGR0gmZApGI6p3Y4pWg1pmgyp2fZ49DdWThWMnA0cS2GsKOLsreLssiMsriOsahHsXJGs1dFtEhBskk/skjn5dnlXjtbMnQ2dS2Bgel8g/h5hfp4iep7jdphgQllghhnhhlmiTpjjUrn6+DWXS5dJXM0dyyJhemEheqAiOx+itx/j8ssS24WQ80PTNsNWMgQY7bu6eTlWTdXMG86cjR/iep3jrp1kKx0k6t1l6ssWZ0vWxgzXygzYzgyZ2nk5OjlXTlaM3MzcyxidtxZfZlZf4lbgopehYmBkEiAlKh/lql9mal8m5rj7LrV",
        "life/desk": "VzZVL28zcCx6gsh2i9Z0juZ0kOh3lNdegyhghjViiyVijyZfkTfo5+LZWzxYNnE2cS+BfOx9ftp2getzhOt0idtbWY1vXCduYGdtZIdtaYfs7eDNWztZNXI3cy+BfPx/fup5gut2hut1idtveyVzfFNrf4VlgZZigpfj5NrUVjZTMG0ybiyCXf6cXpqZZdmXa9mXcMlcdTxygRl0gRtzgitthEru6dnHWTxXNXE3cTB6hPl3iOh0i/hzj/l2k9lkdSdndjNlekNifVVgf1fl4eDcXDhZMXIycit/heh6ivd3jPh2kPl5lNlhbhlgcDNddVNZd3VXenbl7d3hXkJbPXQ8dDZ9hfl6ifh3jPh2kfh5lNlteyNvfVBqgWFlgXNggXXZ5uDbXj9cOXU9dzZ6iPh2i/hzjvlxkfp1ldlqeBZtezNqf1RmgnZkhWfc4+TX",
        "executive/curiosity10": "WDRWLnAycSt+fdh9gdZ8g+d9h9iAishSfjdVgTZWgydVhThSiTnn6dTWWTRXL3AxcSuHgMiDhOeCh+iCiumEjtk/a4o/clQ/dVU+eFY8fFfl5+HcYERePXk+eTeIfdiGf9eCgeiChOmDiNpTXjlSY1JQZ3RNanVLbHbS3trfVzVTMG0ubSaIf8mDg+eCheiCidmDjMpWUo1uVSpuWFprXYppZZjr7NzJWTVWL3AycSubjkqPkKyJj6yGkJyCkpxLsXJJt1RHuEVEt0ZAtmbo6drtWjhXMXAzcCqUh4qQj6uLjqyIj5yFkZtKsXJHtlVGt0ZDtkdAtlbl6t3uWjlXM3A0cS2akGiUj5yRjp2Pjo2Oj3xLsXJJtlVHt0ZEtkdAtlfm6qnvUjRPLmkwaSmckViUj6yRjqyOjp2MkIxBVE44Ro40RX0vR30oTIzq5bXe",
        "executive/keepsakes": "UzNQLmsxbSp0hNhxiOZwi/dwj/d0kthahBhehyZfiidfjiddkCjf3+biVjtSNG01bi+Bhp1ti+tnjexlj+xok8tZchdYdENWeENTe1RQfFfk39zkWD5XN3A/cjmBiaxtjutnj/xlkfxnldtbeRhheyRffiVdgTZYgkfj5tjSUzRRLmsxbSp6irN1k+dxlOhwk+hzk8hQilNVkzZZkxhbkihakTnl5dvHUzNRLmswbSp9iNZ3keh0kvlzkul2lMlMiDdVkSdXkhlXkylVlEnj5NbPVz1VNXA5cDF8i9d1lPhzlflxlelzlthMijdRlSdVlSlVlSlTljnj383DVi1WJ20ycC13UN6HQW+OPm+UQW+aSV4kMA0pLwgvNwguPQkrSBjl6OjfVi5VKGw0by+AWkuHR06CYaCCY8KGZLQlMg4pMAgvOAguPwkrSRjr6cng",
        "executive/overtime": "XT5aN3M5dDKGtKKIubWIucaLucaNt7ZNpENJq3dHrGdErGhArGfd6O3mVj1TN205bTKHtKGJucWJudaLucaNt7dNd0xTeSlafApcfxtahCvr5+3gXDZYLnIxciemhxqrlUenl1ehl3mdmXhISG9KRCpORRlRSihSTjnn7uDcXjVbL3MvcyiZaI+sbEyscFupdGuid3tMSJ5NRCpSRRlWSxdWTzjn8uHZWz1YN3E4cjGGe8qFfOiBf+p/gtqAhrpcgQhfgyhhhylgijpdjkrl4tvXWDpVNW0zbS2PksaJneiFnfmGnuqIn9hgjxhknDhinFpenmpbn2nm6NrUWDNUKm4ubiSBl9V9oud+o+iAo9mDpMhJmTVMpCdNpRhKpThFplje3ubbUzhOL2cxZieOaZqNafeJbviIcemIdcpMiDxLmjNDnlM9omMzo4Pt6tjq",
        "amr-motion-eyes-up": "VTpTNG46bzR6u5J8waV9wMd+wMeAv7dGunNEwWVEwkVBv0c/vmfv5/DuVzVVLnAzcSx6upN8wKV9v8d+v7eAv6ZGunNEwGVEwUZCv0c/vWji3uvsVy9VKXAucSh6u5J9wKV9v8d/v7eBvqdGu4JEwWVEwUZCv0c/vWjh5+ztWS1WJXIscyN6uZN9v6V9v8Z/v7aAvrZGuoJEv2VEwUVCvldAvWfj6OzwXzNcLnUvdSp5uZN7v6V7vsd8v8d+vrZHuoJFv2VFwEZDvldBvGjc6OvuYy5gKXYpdSN3uJN6vqV7vcZ8vbZ9vLZIuHNGvmZGv0ZEvVdDu2ja5evqYTJeLXYtdid3uJN6vrV6vsZ7vsd9vbZGuYJEv2VEwEVDvUdAvGfZ5uvsZixjJngndyF3t5N5vKZ6vLd7vLd8u7ZJuHJHvWZHvkZFvEdEu1fe4Ono",
        "amr-motion-startle": "VjVUL240cC52oZV1qKZ2qJd3p6h3qbZKoYVKpYVKpXdGpIdDpZfj45moVTVSLG00byt3n5Z3pqZ4pph4pah4qKZRo1VNqoRPqWZKqXdEqqbj4pySUEFOO2c8ZzV6edyVcDybcjyfdzygfjo3d20cb9wWdOsUeesUg9nl3ujmSj5HN2E5YTJ0bOyLXl6SXl6XYl6ca0w9bE0nXs4hXr4bYs4Wa8zq4PDxXzVdL3YxdyuSeHujcjmndjmqejmpfzlYfBtMcHpKcFpFcls/d3rg7OPqXz5cN3Y4djCTqnOXr8SYsNSZsNWdr6Y6sXIztlMxtkUttkUotFbX5uTsVjZTMG40cC6RqoOWsMSWsdWYsdabr7Y1rnIwslQusjYrsjYnsFbl4uXsVTZTMG41by93oaV3pqZ4pqd5pZh4qLZSo1RNqYRNqGZJqIdEqZfj4qKU"
    };
    return Object.freeze({bind,draw,clear,sample,breathing,expression});
})();
