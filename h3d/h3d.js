// 3D enemies (three.js). The 2D game asks H3D for a picture of the enemy every frame:
// H3D.get(name) -> controller once loaded; ctrl.frame(st) renders the pose for the game state st into ctrl.canvas.
import * as THREE from 'three';
import {GLTFLoader} from './jsm/loaders/GLTFLoader.js';
const CW=540,CH=736;   // wide enough for a hook's reach   // render size of the enemy picture (same shape as the old video frames)
const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:false,powerPreference:'low-power'});
renderer.setPixelRatio(1);renderer.setSize(CW,CH,false);renderer.setClearColor(0x000000,0);
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=0.95;
const canvas=renderer.domElement;canvas.complete=true;
const scene=new THREE.Scene();
// moody light: dim cold fill, a key from the upper left, a pale rim from behind
scene.add(new THREE.HemisphereLight(0x8a96b0,0x1a1410,1.1));
const key=new THREE.DirectionalLight(0xfff1dc,2.2);key.position.set(-1.5,3,2.5);scene.add(key);
const rim=new THREE.DirectionalLight(0x9fb8ff,1.6);rim.position.set(1.5,2,-2.5);scene.add(rim);
const cam=new THREE.PerspectiveCamera(22,CW/CH,0.1,50);
const CTRL={};
const lerp=(a,b,t)=>a+(b-a)*t,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function reachTimes(root,mixer,acts,k,bone){  // the moment the striking hand is farthest from the hips = the impact
  for(const q in acts)acts[q].setEffectiveWeight(0);const act=acts[k],clip=act.getClip();act.setEffectiveWeight(1);const hips=root.getObjectByName('mixamorigHips'),h=root.getObjectByName(bone);let best=0,bt=0;const a=new THREE.Vector3(),b=new THREE.Vector3();
  for(let t=0;t<=clip.duration;t+=1/60){act.time=t;mixer.update(0);root.updateMatrixWorld(true);h.getWorldPosition(a);hips.getWorldPosition(b);const d=a.distanceTo(b);if(d>best){best=d;bt=t}}
  act.setEffectiveWeight(0);return bt}
const DEF={
  bat:{file:'h3d/bat.glb',proc:'bat'},
  reindeer:{file:'h3d/reindeer.glb',clips:{idle:'IDLE_REINDEER',run:'Male_Head_Down_Charge',up:'REINDEER_CHAGE',side:'Left_Hook_from_Guard',sideR:'Right_Jab_from_Guard',down:'Right_Upper_Hook_from_Guard',block:'Block4',dodge:'Stand_Dodge',duck:'DUCK_REINDEER',hit:'Face_Punch_Reaction',death:'DEATH_REINDEER',walk:'REINDEER_WALKING'},
    hand:{side:'mixamorigLeftHand',sideR:'mixamorigRightHand',up:'mixamorigRightHand',down:'mixamorigRightHand'},
    seg:{side:[0.05,0.33,1.0],sideR:[0.2,0.6,2.0],up:[0.5,1.69,2.47],down:[0.2,0.62,1.73],hit:[0.3,2.0]},hold:{block:0.55,dodge:0.55,duck:0.9,death:3.5}},
  away:{file:'h3d/away.glb',clips:{idle:'IDLE_AWAY',side:'Left_Hook_from_Guard',sideR:'Right_Jab_from_Guard',up:'Attack',down:'Right_Upper_Hook_from_Guard',block:'Block2',dodge:'NEW_RIGHT_DUCK_AWAY',dodgeR:'DODGE_LEFT_AWAY',duck:'NEW_DUCK_AWAY',hit:'PUNCHED_LEFT_AWAY',hitR:'PUNCHED_RIGHT_AWAY',death:'DEATH_AWAY',walk:'WALK_AWAY',intro:'Shouting_Angrily'},
    hand:{side:'mixamorigLeftHand',sideR:'mixamorigRightHand',up:'mixamorigRightHand',down:'mixamorigRightHand'},
    seg:{side:[0.05,0.33,1.0],sideR:[0.2,0.6,2.0],up:[0.4,1.24,2.8],down:[0.2,0.62,1.73],hit:[0.3,1.9],hitR:[0.3,1.9],intro:[0.4,3.6]},hold:{block:0.45,dodge:0.85,duck:0.75,death:3.5}},
  hanged:{file:'h3d/hanged.glb',clips:{idle:'Zobie_idle',side:'Left_Hook',sideR:'Right_Hook',up:'Punch_Forward_with_Both_Fists_',down:'Right_Upper_Hook_from_Guard',block:'Block6',dodge:'Stand_Dodge',duck:'Duck',hit:'Punched_LEFT',hitR:'Punched_RIGHT',death:'Knees_and_die',walk:'Unsteady_Walk'},
    hand:{side:'mixamorigLeftHand',sideR:'mixamorigRightHand',up:'mixamorigRightHand',down:'mixamorigRightHand'},
    seg:{side:[0.2,0.87,1.97],sideR:[0.35,1.09,1.97],up:[0.3,1.1,2.47],down:[0.2,0.7,1.73],hit:[0.3,1.9],hitR:[0.6,1.9]},hold:{block:0.56,dodge:0.47,duck:0.66,death:2.3}}};
function load(name){const d=DEF[name];if(!d)return null;if(CTRL[name])return CTRL[name].ready?CTRL[name]:null;const C=CTRL[name]={ready:false};
  new GLTFLoader().load(d.file,g=>{const root=g.scene;root.traverse(o=>{if(o.isMesh){o.frustumCulled=false;if(o.material){o.material.metalness=0;o.material.roughness=1}}});
    const holder=new THREE.Group();holder.add(root);scene.add(holder);holder.visible=false;
    // keep the fighter on the spot: drop the sideways/forward travel of the hips (not the height), except in the fall
    for(const c of g.animations){if(c.name===d.clips.death)continue;for(const tr of c.tracks)if(/Hips\.position$/.test(tr.name)){const v=tr.values,x0=v[0],z0=v[2];for(let i=0;i<v.length;i+=3){v[i]=x0;v[i+2]=z0}}}
    if(d.proc){procSetup(C,d,root,holder);return}
    const mixer=new THREE.AnimationMixer(root),byName={};for(const c of g.animations)byName[c.name]=c;
    const clips={},acts={};for(const k in d.clips){const c=byName[d.clips[k]];if(c){clips[k]=c;acts[k]=mixer.clipAction(c);acts[k].play();acts[k].setEffectiveWeight(0)}}
    // frame the body: feet at the bottom, a little room over the head
    const idle=acts.idle;idle.setEffectiveWeight(1);idle.time=0;mixer.update(0);root.updateMatrixWorld(true);
    let box=new THREE.Box3().setFromObject(root),ctr=box.getCenter(new THREE.Vector3());
    // centre the body on x=0 so that mirroring (scale.x=-1) keeps it in the same place
    root.position.x-=ctr.x;root.position.z-=ctr.z;root.updateMatrixWorld(true);box=new THREE.Box3().setFromObject(root);const sz=box.getSize(new THREE.Vector3());ctr=box.getCenter(new THREE.Vector3());
    const hgt=sz.y*1.12,dist=hgt/2/Math.tan(THREE.MathUtils.degToRad(cam.fov/2));
    C.cam={x:0,y:box.min.y+hgt*0.5-sz.y*0.03,z:dist,h:sz.y};C.box0=box.min.y;
    C.imp={};for(const k of['side','sideR','up','down'])if(clips[k])C.imp[k]=reachTimes(root,mixer,acts,k,d.hand[k]);
    for(const k in acts)acts[k].setEffectiveWeight(0);
    Object.assign(C,{dodgeFlip:!!d.dodgeFlip,seg:d.seg||{},hold:d.hold||{},root,holder,mixer,clips,acts,cur:null,prev:null,xf:0,ready:true,canvas,hitT:-9,lastHit:0,post:null,dodgeT:null});
    console.log('[h3d]',name,'loaded',Object.keys(clips).join(','),'impact',JSON.stringify(C.imp),'size',sz.toArray().map(x=>x.toFixed(2)).join('x'));
  },undefined,e=>{C.fail=true;console.warn('[h3d] load failed',e)});return null}
// st: {act,pt,WIND,IMP,type,dodge,dodgeAge,blk,hit,hitDir,stun,hp,deadAge,ap,approach,charge,now}
function pick(C,st){
  const K=C.clips,dur=k=>K[k]?K[k].duration:1;
  if(st.hp<=0){return{k:'death',t:Math.min(C.hold.death,st.deadAge),m:false}}
  if(st.intro!=null&&K.intro){C.post=null;const ig=C.seg.intro||[0,dur('intro')-0.01];return{k:'intro',t:ig[0]+(ig[1]-ig[0])*clamp(st.intro,0,1),m:false}}
  // charging in: a running loop while you walk up to him
  if(st.approach&&K.run)return{k:'run',t:(performance.now()/1000*0.9)%dur('run'),m:false};
  if(st.approach&&K.intro){const ig=C.seg.intro||[0,dur('intro')-0.01];return{k:'intro',t:ig[0]+(ig[1]-ig[0])*clamp(st.ap||0,0,1),m:false}}
  if(st.approach)return{k:'walk',t:(st.now*0.9)%dur('walk'),m:false};
  if(st.act==='punch'){let cl={L:'side',R:'side',N:'side',U:'up',D:'down'}[st.type]||'side',m=st.type==='R';if(m&&K.sideR){cl='sideR';m=false}const sg=C.seg[cl]||[0,C.imp[cl]||dur(cl)*0.5,dur(cl)],ti=sg[1];
    C.post={k:cl,m,ti,end:sg[2],t0:st.now-(st.pt-st.IMP)};
    // the wind-up is stretched or squeezed so the hand lands exactly at the game's impact moment
    const t=st.pt<st.IMP?sg[0]+(ti-sg[0])*clamp(st.pt/st.IMP,0,1):ti+(st.pt-st.IMP);return{k:cl,t:Math.min(sg[2],t),m}}
  if(st.hit>0.97&&C.lastHit<0.97)C.hitT=st.now;C.lastHit=st.hit;
  {const hk=st.hitDir==='R'&&K.hitR?'hitR':'hit',hs=C.seg[hk]||[0,C.hold.hit||1.25],m=hk==='hit'&&st.hitDir==='R';
   if(st.now-C.hitT<(hs[1]-hs[0])/1.3){C.post=null;return{k:hk,t:hs[0]+(st.now-C.hitT)*1.3,m}}}
  if(st.stun>0)return{k:'hit',t:0.35+Math.sin(st.now*3)*0.08,m:false};
  if(C.post){const q=C.post,t=q.ti+(st.now-q.t0);if(t<q.end&&!st.dodge&&st.blk<0.3)return{k:q.k,t,m:q.m};C.post=null}
  if(st.dodge){if(C.dodgeT==null)C.dodgeT=st.now;const age=st.now-C.dodgeT;
    if(st.dodge==='U'||st.dodge==='D')return{k:'duck',t:Math.min(C.hold.duck||1.1,age*1.6),m:false};
    {const dk=st.dodge==='R'&&K.dodgeR?'dodgeR':'dodge';return{k:dk,t:Math.min(C.hold.dodge,age*1.4),m:dk==='dodge'&&(st.dodge==='R')!==C.dodgeFlip}}}else C.dodgeT=null;
  if(st.blk>0.02)return{k:'block',t:st.blk*C.hold.block,m:false};
  return{k:'idle',t:(st.now*0.85)%dur('idle'),m:false}}
const _v=new THREE.Vector3();
function frame(C,st){if(C.proc)return procFrame(C,st);
  const P=st.__force?{k:st.__force.k,t:st.__force.t,m:false}:pick(C,st);if(st.__force){C.prev=null;C.cur=P}
  // crossfades run on the wall clock: the game clock stands still outside a fight
  const wn=performance.now()/1000;if(!C.cur||C.cur.k!==P.k||C.cur.m!==P.m){C.prev=C.cur;C.xf=wn}
  // a mirrored and an unmirrored pose can't be blended: cut on a mirror change
  if(C.prev&&C.prev.m!==P.m)C.prev=null;
  C.cur=P;const w=C.prev?clamp((wn-C.xf)/(P.k==='duck'||(C.prev&&C.prev.k==='duck')?0.25:0.14),0,1):1;if(w>=1)C.prev=null;
  for(const k in C.acts)C.acts[k].setEffectiveWeight(0);
  if(C.prev){const a=C.acts[C.prev.k];a.setEffectiveWeight(1-w);a.time=C.prev.t}
  const a=C.acts[P.k];a.setEffectiveWeight(w);a.time=P.t;
  C.mixer.update(0);C.holder.scale.x=P.m?-1:1;
  for(const k in CTRL)if(CTRL[k].holder)CTRL[k].holder.visible=CTRL[k]===C;
  // on death the camera drops so the body on the floor rises above the player's hands
  // the camera follows the hips down as the body falls, so the head never leaves the frame
  let dy=0;if(!C.hips)C.hips=C.root.getObjectByName('mixamorigHips');
  if(C.hips){C.hips.updateWorldMatrix(true,false);const hy=C.hips.getWorldPosition(_v).y;if(P.k!=='death'||C.hy0==null)C.hy0=C.hy0==null?hy:C.hy0;
   if(P.k==='death'){const dr=clamp((C.hy0-hy)/Math.max(0.01,C.hy0-C.box0),0,1);dy=-C.cam.h*0.24*dr}}
  cam.position.set(C.cam.x,C.cam.y+dy,C.cam.z);cam.lookAt(C.cam.x,C.cam.y+dy,0);
  renderer.render(scene,cam);return canvas}

// ---------- procedural characters (no clips): a bat whose wing bones are driven by code ----------
const _q=new THREE.Quaternion(),_q2=new THREE.Quaternion(),_ax=new THREE.Vector3(),_wp=new THREE.Vector3();
function procSetup(C,d,root,holder){
  root.updateMatrixWorld(true);let box=new THREE.Box3().setFromObject(root),ctr=box.getCenter(new THREE.Vector3());
  root.position.x-=ctr.x;root.position.z-=ctr.z;root.position.y-=ctr.y;root.updateMatrixWorld(true);box=new THREE.Box3().setFromObject(root);const sz=box.getSize(new THREE.Vector3());
  // fit the wingspan to the picture's width (the bat is wide, the picture is tall)
  const hf=2*Math.atan(Math.tan(THREE.MathUtils.degToRad(cam.fov/2))*cam.aspect),dist=(sz.x*1.25/2)/Math.tan(hf/2);
  C.cam={x:0,y:0,z:dist,h:sz.y};C.box0=box.min.y;C.span=sz.x;
  const B=n=>root.getObjectByName(n),bones={};root.traverse(o=>{if(o.isBone)bones[o.name]=o});
  // each wing: shoulder, upper arm, forearm, hand and the finger chains; side = which way the wing points
  const wing=(names)=>{const o=names.map(B).filter(Boolean);o[o.length-1].getWorldPosition(_wp);return{b:o,side:Math.sign(_wp.x)||1}};
  const fingers=hand=>{const out=[];hand.children.forEach(c=>{let x=c;while(x&&x.isBone){out.push(x);x=x.children.find(k=>k.isBone)}});return out};
  const wA=wing(['Bone_016','Bone_022','Bone_036']),wB=wing(['Bone_018','Bone_026','Bone_040']);
  wA.f=fingers(B('Bone_036'));wB.f=fingers(B('Bone_040'));
  C.wings=[wA,wB];C.headB=B('Bone_020');C.spine=B('Bone_001');C.hips=B('Bone_000');C.legs=[B('Bone_005'),B('Bone_010')].filter(Boolean);C.legPairs=[[B('Bone_006'),B('Bone_005')],[B('Bone_011'),B('Bone_010')]].filter(x=>x[0]&&x[1]);
  C.all=Object.values(bones);C.rest=new Map(C.all.map(b=>[b,b.quaternion.clone()]));
  // axis in each bone's own space that matches the world's front-back axis (the flap axis) and up axis
  C.axZ=new Map();C.axY=new Map();C.axX=new Map();
  for(const b of C.all){b.getWorldQuaternion(_q).invert();C.axZ.set(b,new THREE.Vector3(0,0,1).applyQuaternion(_q));C.axY.set(b,new THREE.Vector3(0,1,0).applyQuaternion(_q));C.axX.set(b,new THREE.Vector3(1,0,0).applyQuaternion(_q))}
  Object.assign(C,{proc:d.proc,root,holder,clips:{},acts:{},ready:true,canvas,hitT:-9,lastHit:0});
  console.log('[h3d] '+d.file+' (procedural) loaded, span',sz.x.toFixed(2))}
function rot(C,b,ax,a){if(!b||!a)return;_q.setFromAxisAngle((ax==='z'?C.axZ:ax==='y'?C.axY:C.axX).get(b),a);b.quaternion.multiply(_q)}
function procFrame(C,st){
  const now=performance.now()/1000,K=st;for(const b of C.all)b.quaternion.copy(C.rest.get(b));
  // phases: idle hover, wind-up (wings raised high), dive (wings swept back, talons forward), hit, dodge roll, block (wings wrap), death (wings fold)
  let flapA=0.55,flapF=7.5,raise=0,sweep=0,fold=0,pitch=0,roll=0,yaw=st.__yaw||0,bob=Math.sin(now*flapF*0.5)*0.03,talon=0;
  if(st.hp<=0){const d=Math.min(1,st.deadAge/0.6);flapA=0.15*(1-d);fold=0.9*d;roll=d*2.2;pitch=0.5*d}
  else{
    if(st.act==='punch'){const p=st.pt,W=st.WIND||0.6,I=st.IMP||1;
      // wind-up: rear back with the wings high; swing: dive at you with the wings swept back and the talons out; then recover
      if(p<W){const u=clamp(p/W,0,1);raise=0.8*Math.sin(u*Math.PI*0.5);flapA=0.3;flapF=10;pitch=-0.3*u}
      else if(p<I){const u=clamp((p-W)/(I-W),0,1),e=u*u;raise=0.8*(1-e);sweep=1.1*e;pitch=-0.3+0.9*e;talon=e;flapA=0.15}
      else{const u=clamp((p-I)/0.35,0,1),k=1-u;sweep=1.1*k;pitch=0.6*k;talon=k;flapA=0.15+0.4*u}}
    if(st.hit>0.97&&C.lastHit<0.97)C.hitT=now;C.lastHit=st.hit;
    const ha=now-C.hitT;if(ha<0.6){const k=Math.sin(Math.min(1,ha/0.6)*Math.PI);fold=0.5*k;roll+=(st.hitDir==='R'?-1:1)*0.6*k;pitch+=-0.35*k;flapA*=1-k*0.6}
    if(st.stun>0){roll+=Math.sin(now*6)*0.35;flapA=0.35;flapF=5}
    if(st.dodge==='L'||st.dodge==='R'){roll+=(st.dodge==='L'?1:-1)*0.75}
    if(st.dodge==='U'||st.dodge==='D'){pitch+=0.5;fold=Math.max(fold,0.35)}
    if(st.blk>0.02){const k=clamp(st.blk,0,1);fold=Math.max(fold,0.15*k);sweep=-0.9*k;flapA*=1-0.8*k}
  }
  const ph=Math.sin(now*flapF),ph2=Math.sin(now*flapF-0.9);
  for(const w of C.wings){const s=w.side,[up,fore,hand]=w.b;
    // flap about the front-back axis; the forearm and hand lag behind for a whip-like beat
    rot(C,up,'z',s*(ph*flapA+raise-fold*0.6));rot(C,fore,'z',s*(ph2*flapA*0.6+raise*0.4-fold*0.9));rot(C,hand,'z',s*(ph2*flapA*0.35-fold*0.7));
    // sweep the wings back (dive) or forward around the body (block)
    rot(C,up,'y',-s*sweep*0.9);rot(C,fore,'y',-s*sweep*0.4);
    for(const f of w.f)rot(C,f,'z',s*(-fold*0.35+ph2*flapA*0.12))}
  if(C.headB)rot(C,C.headB,'x',-pitch*0.4+Math.sin(now*1.7)*0.08);
  for(const [th,sh] of C.legPairs){rot(C,th,'x',-1.45+talon*0.5);rot(C,sh,'x',2.3-talon*2.1)}
  C.holder.rotation.set(pitch,yaw,roll);C.holder.position.y=bob*C.span*0.3;
  for(const k in CTRL)if(CTRL[k].holder)CTRL[k].holder.visible=CTRL[k]===C;
  cam.position.set(C.cam.x,C.cam.y,C.cam.z);cam.lookAt(C.cam.x,C.cam.y,0);renderer.render(scene,cam);return canvas}
window.H3D={get:load,frame,canvas,ready:true,failed:n=>!!(CTRL[n]&&CTRL[n].fail)};
