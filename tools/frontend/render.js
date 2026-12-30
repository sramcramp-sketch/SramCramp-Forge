import {makeSet,drawSet,faceRig} from "./world.js";
import { buildModel, buildSprite, meshFor } from "./minecraft.js";
// Orthographic overlay renderer. Geometry is created once per catalog entry.
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
const objects = new Map(),
  ready = new Map(),
  packs = new Map();
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const manager = new T.LoadingManager();
manager.setURLModifier((u) => {
  if (!/^(data:|blob:)/.test(u)) throw Error("Нужен автономный GLB");
  return u;
});
const ownLoader = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder);
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 120);
camera.position.z = 7;
scene.add(new T.HemisphereLight(0xfffaff, 0xe5eaff, 1.9));
for (const [xyz, color, k] of [
  [[4, 7, 5], 0xfff4e5, 1.65],
  [[-4, 1, -3], 0xff91a9, 2],
]) {
  const light = new T.DirectionalLight(color, k);
  light.position.set(...xyz);
  scene.add(light);
}
let renderer;
function setup() {
  if (renderer) return;
  try {
    renderer = new T.WebGLRenderer({
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: "low-power",
    });
    renderer.setClearColor(0, 0);
  } catch {
    throw Error("3D недоступно. Проверь WebGL 2 и драйвер видеокарты.");
  }
}
async function picture(uri) {
  const img = new Image();
  img.src = uri;
  await img.decode();
  const texture = new T.Texture(img);
  texture.colorSpace = T.SRGBColorSpace;
  texture.minFilter = texture.magFilter = T.NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}
function skinModel(map, rig = "", custom = null) {
  const thin = rig === "skeleton", limb = thin ? 2 : 4, shoulder = thin ? 5 : 6;
  const group = new T.Group(),
    mat = new T.MeshLambertMaterial({
      map,
      alphaTest: 0.1,
      side: T.DoubleSide,
    });
  function part(w, h, d, x, y, z, u, v, a, b) {
    const bone = new T.Group();
    bone.position.set(x, y, z);
    group.add(bone);
    for (const [sx, sy, ex] of [
      [u, v, 0],
      [a, b, w === 8 && h === 8 ? 1 : 0.5],
    ]) {
      if (thin && ex) continue;
      const geo = new T.BoxGeometry(w + ex, h + ex, d + ex);
      const coords = [
        [d + w, d, d, h],
        [0, d, d, h],
        [d, 0, w, d],
        [d + w, 0, w, d],
        [d, d, w, h],
        [2 * d + w, d, w, h],
      ];
      coords.forEach(([l, t, r, s], j) => {
        for (let k = 0; k < 4; k++) {
          geo.attributes.uv.setXY(
            4 * j + k,
            (sx + l + (k % 2 ? r : 0)) / 64,
            1 - (sy + t + (k >= 2 !== (j === 3) ? s : 0)) / (thin && map.image.height===32 ? 32 : 64),
          );
        }
      });
      const mesh = new T.Mesh(geo, mat);
      mesh.position.y = -h / 2;
      bone.add(mesh);
    }
    return bone;
  }
  const head = part(8, 8, 8, 0, 16, 0, 0, 0, 32, 0);
  head.position.y = 8;
  for (const mesh of head.children) mesh.position.y += 8;
  const body = part(8, 12, 4, 0, 8, 0, 16, 16, 16, 32);
  // Legacy humanoid sheets can leave both left limbs transparent even at 64x64.
  let mirrorArm=thin, mirrorLeg=thin;
  if(rig==="zombie"){
    const sheet=document.createElement("canvas");
    sheet.width=sheet.height=64;
    const ctx=sheet.getContext("2d");
    ctx.drawImage(map.image,0,0,64,64);
    const empty=x=>!ctx.getImageData(x,48,16,16).data.some((v,i)=>i%4===3&&v>25);
    mirrorLeg=empty(16);mirrorArm=empty(32);
  }
  const armR = part(limb, 12, limb, -shoulder, 8, 0, 40, 16, 40, 32),
    armL = part(limb, 12, limb, shoulder, 8, 0, mirrorArm?40:32, mirrorArm?16:48, 48, 48);
  const legR = part(limb, 12, limb, -2, -4, 0, 0, 16, 0, 32),
    legL = part(limb, 12, limb, 2, -4, 0, mirrorLeg?0:16, mirrorLeg?16:48, 0, 48);
  if(mirrorArm)armL.children[0].scale.x=-1;
  if(mirrorLeg)legL.children[0].scale.x=-1;
  const grip = new T.Group();
  grip.position.set(0, -10, 0.7);
  let folded;
  if(custom){
    const materials=new Map([["#body",mat]]);
    const {parts, elements, scale, reach}=custom;
    const bones=[head,body,legR,legL,armR,armL];
    bones.forEach((bone,i)=>{
      const [indexes,x,y,z]=parts[i];
      for(const old of bone.children)old.geometry.dispose();
      bone.clear();
      const mesh=meshFor({elements:indexes.map(j=>elements[j])},materials);
      mesh.position.set(-x*scale,-y*scale,-z*scale);
      mesh.scale.setScalar(scale);
      bone.add(mesh);
    });
    if(custom.folded){
      folded=meshFor({elements:custom.folded},materials);
      folded.position.y=-parts[1][2]*scale;
      folded.scale.setScalar(scale);
      body.add(folded);
    }
    grip.position.y=-reach*scale;
  }
  armR.add(grip);
  // Keep the performance in a local coordinate system, independent of the camera.
  const stage = new T.Group();
  stage.add(group);
  const mouth = new T.Mesh(new T.BoxGeometry(1,1,.09),new T.MeshBasicMaterial({color:0x321427}));
  const lip = new T.Mesh(new T.BoxGeometry(.74,.26,.1),new T.MeshBasicMaterial({color:0xf56986}));
  lip.position.set(0,-.25,.04);
  mouth.add(lip);
  if(custom)mouth.position.z=custom.mouth;
  head.add(mouth);const expression=faceRig(head);
  function speak(t,a){
    const {energy:e,beat,posture,mood,force,look}=a;
    const pulse=.5+.5*Math.sin(5.1*t+.4*Math.sin(3*t));
    const emphasis=force*(.18+.82*beat), lift=emphasis*(.52+.48*pulse);
    const sway=Math.sin(t*2.7)*.055;
    group.position.y=.016*Math.cos(t*3)+.025*beat;
    head.rotation.set(.08*beat+.045*Math.cos(3*t),look+sway,.035*Math.sin(t*3.1));
    armR.rotation.set(-.35-lift*1.12,-.2,-.18-lift*.39);
    armL.rotation.set(-.26-(emphasis-lift)*1.28,.13,.19+.23*emphasis);
    legR.rotation.x=.09;
    legL.rotation.x=-.1;
    if(mood===1){ // protest
      head.rotation.x+=.23*emphasis;head.rotation.y+=.21*Math.sin(t*11)*emphasis;
      armR.rotation.set(-1.6-.81*lift,0,-.35);
      armL.rotation.set(-.7-1.23*(emphasis-lift),0,.46+.46*lift);
      group.position.y+=.044*lift;
    }else if(mood===2){ // disbelief
      // Startle, recoil, then turn toward the departing character.
      const dt=a.reactionTime??t, side=a.reactionSide??1;
      const flinch=dt<0?0:Math.min(1,dt*7)*Math.exp(-1.9*Math.max(0,dt-.18));
      const follow=Math.max(0,Math.min(1,(dt-.13)*1.8));
      head.rotation.set(.37-.62*flinch-.34*follow,side*(.14+.52*follow)+sway,-side*(.08+.11*flinch));
      group.rotation.x=-.14*flinch;
      group.rotation.z=side*.09*flinch;
      armR.rotation.set(-.42-1.72*flinch-.52*follow,-.19,-.12-.25*flinch);
      armL.rotation.set(-.31-.7*flinch-.31*follow,.15,.08+.14*flinch);
      legR.rotation.x=-.12-.34*flinch;
      legL.rotation.x=.12+.21*flinch;
      group.position.y+=.045*flinch;
    }else if(mood===3){ // point
      armL.rotation.set(-.3-.26*lift,0,1.56+.11*lift);
      head.rotation.y+=.48+.12*Math.sin(3*t);
    }else if(mood===4){ // aside
      head.rotation.z=-.22;head.rotation.x=.14;
      armR.rotation.set(-1.92,-.39,-.07);
      armL.rotation.set(-.24-.3*lift,0,.08);
    }else if(mood===5){ // laugh
      head.rotation.x=-.26+.26*Math.sin(t*14)*emphasis;
      armR.rotation.set(-.95,-.75,.11);
      armL.rotation.set(-.88,.75,-.11);
      group.position.y+=.04*emphasis*Math.abs(Math.sin(t*7));
    }else if(mood===6){ // facepalm
      head.rotation.x=.28+.13*lift;
      armR.rotation.set(-1.99,-.48,.08);
      armL.rotation.set(-.08,0,.17);
    }else if(mood===7){ // celebrate
      armR.rotation.set(-.23,0,-2.36-.34*lift);
      armL.rotation.set(-.25,0,2.4+.24*lift);
      head.rotation.x=-.17;
      group.position.y+=.07*lift;
    }
    const seated=posture===1||posture===2;
    if(seated){
      legR.rotation.x=-1.49+.08*Math.sin(t*2);
      legL.rotation.x=-1.48;
      legR.rotation.y=-.19;legL.rotation.y=.19;
      group.position.y-=.245;
      group.rotation.x=posture===2?-.46:.05;
      head.rotation.x-=group.rotation.x*.74;
    }
    if(posture===3||posture===4){
      const sign=posture===3?1:-1;
      group.rotation.z=sign*(1.55+.025*Math.sin(t*2));
      head.rotation.z-=sign*.33;
      const support=sign>0?armR:armL;
      support.rotation.set(-2.6,-sign*.38,-sign*.17);
      legR.rotation.x=-.42;legL.rotation.x=-.03;
    }
    if(posture===5){
      group.position.y+=.074*Math.sin(2.6*t);
      legR.rotation.x=-.78; legL.rotation.x=.38;
      group.rotation.z=.18*Math.sin(t*1.4);
    }
    if(posture===6){
      group.scale.setScalar(.085);
      group.position.y=-.49+.018*beat;
      legR.visible=legL.visible=false;
    }
    if(posture===7) {
      // Supine. Orbiting the stage through +90° exposes the front from above.
      group.rotation.x=-Math.PI*.5;
      legR.rotation.x=-.07; legL.rotation.x=.02;
      armL.rotation.z+=.25;armR.rotation.z-=.25;
    }
    if(posture===8){
      armR.rotation.x=-1.52+.09*beat; armL.rotation.x=-1.48;
      legR.rotation.x=-1.18;legL.rotation.x=-1.29;
      group.rotation.x=.54;
      head.rotation.x-=.4;
      group.position.y=-.21;
    }
    if(posture===9){
      group.rotation.x=-Math.PI*.5;
      group.rotation.z=.52;
      legR.rotation.x=-.67;
      head.rotation.z=-.29;
    }
    for (const [arm,i] of [[armR,0],[armL,2]]) {
      const manual=a.manual;
      arm.rotation.x=arm.rotation.x*(1-manual)-a.arms[i]*manual;
      arm.rotation.z=arm.rotation.z*(1-manual)+a.arms[i+1]*manual;
      arm.rotation.y*=1-manual;
    }
    mouth.visible=a.face;
    mouth.position.set(0,a.mouthY,4.57);
    mouth.scale.set(1.48+.68*e,.16+1.23*e,1);
    lip.visible=e>.12;
  }
  return {
    node: stage,
    grip,
    reach18(state) {
      if(state.strike18){
       const {att,hit,wind,react,block,dodge,knock,taunt,upper,counter}=state;
       group.scale.setScalar(.047);
       head.rotation.set(.08+(att?.21*hit:-.28*react),-state.sign*.14,.06*wind);
       armR.rotation.set(att?(-1.06-wind*1.43-hit*(upper?1.12:.45)):(block?-1.1-react*.94:-.82+.64*react),0,att?-.18-.27*wind:-.16);
       armL.rotation.set(att?-.41+.54*hit-(taunt||counter?1.7*wind:0):-.55-(block?1.43: .37)*react,0,.18);
       legR.rotation.x=att?-.3-.48*hit:-.27-.32*react;
       legL.rotation.x=att?.29+.41*hit:.27+.33*react;
       group.rotation.x=att?.18*hit:-.18*react;
       return;
      }
      const {bend, travel, stride, carry, lift, stumble}=state;
      const tilt=1.8*bend+.18*travel+.82*stumble;
      const top=-4+12*Math.cos(tilt), forward=12*Math.sin(tilt);
      body.rotation.x=tilt;
      body.position.set(0,top,forward);
      head.position.set(0,top,forward);
      head.rotation.set(.08+.63*bend+.23*stumble,.11*Math.sin(stride),-.08*lift);
      const swing=.84*Math.sin(stride)*travel;
      legR.rotation.x=swing-.49*bend-.91*stumble;
      legL.rotation.x=-swing+.49*bend+.6*stumble;
      const fall=12*(1-Math.cos(.49*bend)) + 3*stumble;
      group.scale.setScalar(.038);
      stage.position.y=.038*(1.55*Math.abs(swing)-fall);
      armR.position.set(-shoulder,top,forward);
      armL.position.set(shoulder,top,forward);
      armR.rotation.set((1-bend)*(carry?-.45-.14*lift-.1*swing:-.92-swing*.51),0,-.12*(1-bend));
      armL.rotation.set((1-bend)*(-.75+swing*.83)+.9*bend-1.1*stumble,0,.17+.28*bend);
    },
    animate(t, pose,actor,crossed=false,faceState=null) {
      body.position.set(0,8,0);
      group.rotation.set(0,0,0);
      armR.position.set(-shoulder,8,0);armL.position.set(shoulder,8,0);
      legR.rotation.y=legL.rotation.y=0;
      mouth.visible=false;
      const walk = pose === 1 || pose === 7,
        hold = pose === 2,
        face = pose === 3,
        wave = pose === 4,
        jump = pose === 5;
      let swing = walk ? Math.sin(10 * t) * 0.78 : 0,
        breath = 0.035 * Math.cos(3 * t);
      for (const p of group.children) p.visible = p === head || !face;
      group.scale.setScalar(face ? 0.169 : 0.053);
      group.position.y = face
        ? -2.03
        : walk
          ? 0.046 * Math.abs(swing)
          : jump
            ? 0.26 * Math.abs(Math.sin(t * 5)) - 0.13
            : 0.018 * Math.cos(3 * t);
      head.rotation.set(
        0.03 * Math.sin(3 * t),
        0.12 * Math.sin(2 * t),
        wave ? 0.09 : 0,
      );
      armR.rotation.set(
        hold ? -1.35 : -swing + breath,
        0,
        hold
          ? -0.32
          : wave
            ? -2.5 + 0.32 * Math.sin(10 * t)
            : jump
              ? -2.3
              : -0.06,
      );
      armL.rotation.set(
        hold ? -1.35 : swing + breath,
        0,
        hold ? 0.32 : jump ? 2.3 : 0.06,
      );
      legR.rotation.x = swing;
      legL.rotation.x = -swing;
      body.rotation.x = 0;
      head.position.set(0, 8, 0);
      if (pose === 6) {
        const beat = Math.sin(t * 7);
        head.rotation.x = 0.07 + beat * 0.31;
        armL.rotation.z = 0.14;
        armR.rotation.z = -0.14;
      }
      if ([7,13,14,15].includes(pose)) {
        const run = 1.13 * Math.sin(16 * t);
        group.position.y = 0.075 * Math.abs(run);
        armR.rotation.x = -run;
        armL.rotation.x = run;
        legR.rotation.x = run;
        legL.rotation.x = -run;
        head.rotation.x = 0.14;
      }
      if (pose === 8) {
        armL.rotation.z = 1.61 + 0.09 * Math.sin(t * 4);
        armL.rotation.x = -0.1;
        head.rotation.y = 0.53;
        head.rotation.z = -0.09;
      }
      if (pose === 9) {
        const beat = Math.sin(6 * t);
        armR.rotation.z = -2.38 + beat * 0.19;
        armL.rotation.z = -armR.rotation.z;
        group.position.y = 0.17 * Math.abs(beat) - 0.045;
        head.rotation.x = -0.19;
        legL.rotation.x = beat * 0.21;
        legR.rotation.x = -beat * 0.21;
      }
      if (pose === 10 || pose === 12) {
        const v = Math.min(1, t / 1.26),
          lift =
            pose === 10 ? Math.sin(Math.PI * Math.min(1, v / 0.63)) ** 2 : 0,
          strike =
            pose === 10
              ? Math.sin(Math.PI * Math.min(1, Math.max(0, v - 0.22) / 0.48)) **
                2
              : 0;
        armR.rotation.set(
          -1.28 - 0.84 * lift + 0.94 * strike,
          -0.12,
          -0.33 - 0.58 * lift + 0.52 * strike,
        );
        armL.rotation.set(0.16 + 0.48 * strike, 0, 0.2 + 0.43 * lift);
        head.rotation.y = -0.17 + 0.59 * strike;
        head.rotation.x = 0.25 * strike - 0.12 * lift;
        legL.rotation.x = 0.32;
        legR.rotation.x = -0.25;
      }
      if (pose === 13) {
        // Keep the trailing hand close to the moving curtain.
        armR.rotation.set(1.02 + 0.1 * Math.sin(16*t), 0, -0.22);
        head.rotation.y = -0.42 * Math.cos(4*t);
        armL.rotation.x *= 1.18;
      }
      if (pose === 14) {
        const u = Math.max(0, Math.sin(5.2*t));
        group.position.y += 0.31 * u;
        legR.rotation.x -= 0.6*u;
        legL.rotation.x += 0.35*u;
        armL.rotation.z += u;
        armR.rotation.z -= u;
        head.rotation.x -= 0.35*u;
      }
      if (pose === 15) {
        armR.rotation.x = -2.72 + 0.16 * Math.cos(16*t);
        armR.rotation.z = -0.29;
        head.rotation.x = -0.18;
      }
      if (pose === 16) {
        const hit = 0.5 - 0.5*Math.cos(t*9);
        armR.rotation.set(-2.81 + 2.08*hit, 0.12, -0.25);
        armL.rotation.set(-0.88 + 0.62*hit, 0, 0.27);
        legR.rotation.x = -0.38;
        legL.rotation.x = 0.35;
        head.rotation.x = 0.07 + 0.4*hit;
        group.position.y = -0.08*hit;
      }
      if (pose === 17) {
        const recoil = Math.pow(Math.max(0,Math.sin(t*5)),6);
        armR.rotation.set(-1.32 + 0.14*recoil, -0.4, 0.28);
        armL.rotation.set(-1.22, 0.3, -0.16);
        head.rotation.x = 0.19 - recoil*0.32;
        legR.rotation.x = 0.34;
        legL.rotation.x = -0.48;
        group.position.y = -0.08 - recoil*0.035;
      }
      if (pose === 18) {
        const beat = Math.sin(t*8);
        head.rotation.z = 0.2 * beat;
        armL.rotation.z = 1.7 + 0.9*beat;
        armR.rotation.z = -1.7 + 0.9*beat;
        legR.rotation.x = beat*0.51;
        legL.rotation.x = -beat*0.51;
        group.position.y = 0.1*Math.abs(beat);
      }
      if (pose === 19) {
        const reach = 0.5 - 0.5*Math.cos(t*4);
        armR.rotation.set(-1.45 - reach * 0.3, -0.18, 0.19);
        armL.rotation.set(-1.53 + 0.18*reach, -1.29*reach, 0.23);
        head.rotation.y = 0.43;
        legR.rotation.x = -0.32;
        legL.rotation.x = 0.35;
      }
      if (pose === 11) {
        const q = Math.min(1, t * 3),
          s = q * q * (3 - 2 * q);
        armR.rotation.set(-1.92 * s, -0.55 * s, -0.12);
        head.rotation.set(0.49 * s, -0.14, -0.16 * s);
      }
      if(rig==="zombie"&&!actor&&pose===0){armR.rotation.x=-1.52+breath;armL.rotation.x=-1.52-breath}
      stage.position.set(0,0,0);
      if(actor){
        const bones=[group,legR,legL,head,armR,armL];
        const from=actor.mix<1 ? { ...actor,...actor.from } : null;
        let before;
        if(from){
          speak(t,from);
          before=bones.map(b=>[b.position.clone(),b.quaternion.clone(),b.scale.clone(),b.visible]);
          group.rotation.set(0,0,0);
          group.scale.setScalar(.053);
          legR.rotation.y=legL.rotation.y=0;
          legR.visible=legL.visible=true;
        }
        speak(t,actor);
        if(before)bones.forEach((b,i)=>{
          const [p,q,s,v]=before[i];
          b.position.lerp(p,1-actor.mix); b.quaternion.slerp(q,1-actor.mix); b.scale.lerp(s,1-actor.mix);
          if(actor.mix<.5)b.visible=v;
        });
        // Move each shoulder pivot inward as the arm swings out. Otherwise
        // the square shoulder detaches from the torso in the overhead shot.
        for(const [arm,sign] of [[armR,-1],[armL,1]]){
          const axis=new T.Vector3(0,-1,0).applyQuaternion(arm.quaternion);
          const outward=Math.max(0,axis.x*sign);
          arm.position.set(sign*(shoulder-.15-(thin?1:2.05)*outward),7.8-1.6*Math.abs(axis.z)-outward,0);
        }
      }else{
        stage.position.copy(group.position);group.position.set(0,0,0);
      }
      if(custom){
        const {scale,parts,center}=custom;
        const bones=[head,body,legR,legL,armR,armL];
        bones.forEach((bone,i)=>{
          const [,x,y,z]=parts[i];
          bone.position.set(x*scale,(y-center)*scale,z*scale);
          if(i>=4){
            const axis=new T.Vector3(0,-1,0).applyQuaternion(bone.quaternion);
            const first=custom.elements[parts[i][0][0]];
            const offset=(first.to[0]-first.from[0])*.48*scale;
            bone.position.x-=axis.x*offset;
            bone.position.z-=axis.z*offset;
            bone.position.y-=(1+axis.y)*offset;
          }
        });
        if(folded){
          folded.visible=crossed;
          if(crossed)armR.visible=armL.visible=false;
        }
        if(face)group.position.y=-.169*((parts[0][2]-center)*scale+4);
        if(actor?.face)mouth.position.z=custom.mouth;
      }
      expression(t,!rig?(actor||faceState):null);if(actor?.expression&&!rig)mouth.visible=false;
      grip.rotation.set(1.38, 0, 0);
    },
  };
}
async function flat(uri, block) {
  const map = await picture(uri);
  if (block)
    return new T.Mesh(
      new T.BoxGeometry(),
      new T.MeshLambertMaterial({ map, alphaTest: 0.4 }),
    );
  let c = document.createElement("canvas"),
    n = Math.min(48, Math.max(map.image.naturalWidth, map.image.naturalHeight) || 32),
    g = c.getContext("2d");
  c.width = c.height = n;
  const fit = n / Math.max(map.image.width, map.image.height);
  g.drawImage(map.image, 0, 0, map.image.width*fit, map.image.height*fit);
  let data = g.getImageData(0, 0, n, n).data;
  let mesh = new T.InstancedMesh(
    new T.BoxGeometry(1.002, 1.002, n / 10),
    new T.MeshLambertMaterial(),
    n * n,
  );
  let count = 0;
  for (let j = 0; j < n * n; j++) {
    const i = 4 * j;
    if (data[i + 3] < 90) continue;
    mesh.setMatrixAt(
      count,
      new T.Matrix4().makeTranslation(j % n, Math.floor(j / n) * -1, 0),
    );
    mesh.setColorAt(
      count++,
      new T.Color().setRGB(
        data[i] / 255,
        data[i + 1] / 255,
        data[i + 2] / 255,
        T.SRGBColorSpace,
      ),
    );
  }
  if (!count) throw Error("Изображение пустое");
  mesh.count = count;
  mesh.computeBoundingBox();
  return mesh;
}
async function build(id, row, skin) {
  setup();
  if (id === "skin") return skinModel(await picture(skin));
  if(row?.[2]?.rig) return skinModel(await picture(row[2].skin),row[2].rig,row[2].custom);
  if(id==="forge_anvil" && !row){
    const node=new T.Group();
    function slab(w,h,d,x,y,color){
      const o=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color,roughness:.65,metalness:.24}));
      o.position.set(x,y,0);
      node.add(o);
    }
    slab(1.02,.16,.7,.08,-.47,0x444455);
    slab(.78,.13,.56,.08,-.333,0x65657a);
    slab(.48,.44,.42,.08,-.095,0x363646);
    slab(.83,.14,.53,.055,.15,0x595c77);
    slab(1.33,.25,.6,.095,.34,0x575870);
    slab(1.36,.075,.62,.095,.49,0xaaa9c3);
    slab(.21,.17,.4,-.66,.35,0x83829c);
    slab(.11,.11,.25,-.815,.4,0xb7b5cb);
    slab(.22,.115,.44,.08,-.08,0xffac49);
    return {node,animate(){}};
  }
  let [name, category, index, at, size] = row,
    node,
    clips = [];
  let tick;
  if (index && typeof index === "object") {
    const built = index.elements
      ? await buildModel(index, picture)
      : await buildSprite(index, picture);
    node = built.node;
    tick = built.tick;
    tick(0);
  } else if (
    typeof index === "number" ||
    String(index).startsWith("data:model/")
  ) {
    let model;
    if (typeof index === "number") {
      if (!packs.has(index))
        packs.set(
          index,
          fetch("models" + index + ".bin").then((r) => r.arrayBuffer()),
        );
      const data = await packs.get(index);
      model = await loader.parseAsync(data.slice(at, at + size), "");
    } else {
      const data = Uint8Array.from(atob(index.split(",")[1]), (s) =>
        s.charCodeAt(0),
      );
      model = await ownLoader.parseAsync(data.buffer, "");
    }
    node = model.scene;
    clips = model.animations;
  } else node = await flat(index, category === "Блоки");
  const mixer = new T.AnimationMixer(node),
    group = new T.Group(),
    wrap = new T.Group();
  const defaults = clips.findIndex((c) => /Idle|Flying|Walk|Run/i.test(c.name));
  const names = clips.map((c) => c.name.split("|").pop().replaceAll("_", " "));
  let last = -1;
  function animate(t, index) {
    tick?.(t);
    if (!clips.length) return;
    const i =
      index > 0 && index <= clips.length ? index - 1 : Math.max(0, defaults);
    if (last !== i) {
      mixer.stopAllAction();
      mixer.clipAction(clips[i]).reset().play();
      last = i;
    }
    mixer.setTime(t % Math.max(clips[i].duration, 0.001));
  }
  animate(0, 0);
  wrap.add(node);
  group.add(wrap);
  node.updateWorldMatrix(true, true);
  node.traverse((m) => {
    if (m.isSkinnedMesh) {
      m.skeleton.update();
      m.computeBoundingBox();
      m.frustumCulled = false;
    }
  });
  const bounds = new T.Box3().setFromObject(node),
    scale = bounds.getSize(new T.Vector3());
  wrap.position.copy(bounds.getCenter(new T.Vector3())).negate();
  group.scale.setScalar(
    (category === "Блоки" ? 1.19 : clips.length ? 1.38 : 1.55) /
      Math.max(0.001, scale.x, scale.y, scale.z),
  );
  return { node: group, animate, names };
}
function ensure(id, row, skin) {
  if (!id) return Promise.resolve();
  if (!ready.has(id))
    ready.set(
      id,
      build(id, row, skin)
        .then((item) => {
          objects.set(id, item);
          return item.names || [];
        })
        .catch((e) => {
          ready.delete(id);
          throw e;
        }),
    );
  return ready.get(id);
}
function render(id, time, yaw, pitch, roll, pose, size = 512, held = null, actor = null, crossed=false, faceState=null, contact=null) {
  const item = objects.get(id);
  if (!item) return;
  if (renderer.domElement.width !== size || renderer.domElement.height !== size) renderer.setSize(size, size, false);
  item.animate(time, pose, actor, crossed && !held,faceState);
  if(contact && item.reach18)item.reach18(contact);
  item.node.rotation.set(pitch, yaw, roll, id.startsWith("personal_") ? "XYZ" : "YXZ");
  if(contact && item.grip)contact.palm=item.grip.getWorldPosition(new T.Vector3());
  const prop = item.grip && pose !== 3 && held && objects.get(held.id);
  let holder;
  if (prop && prop !== item) {
    holder = new T.Group();
    prop.animate(time, 0);
    prop.node.rotation.set(0, 0, 0);
    holder.add(prop.node);
    holder.scale.setScalar(held.size * 0.12);
    holder.rotation.set(
      0,
      (held.side * Math.PI) / 180,
      (held.angle * Math.PI) / 180,
    );
    holder.position.set(held.x * 0.15, held.y * 0.15, 2);
    item.grip.add(holder);
    if(contact){
      // Keep the tool against the palm and rotate around the handle, even in profile.
      const inverse=item.grip.getWorldQuaternion(new T.Quaternion()).invert();
      const direction=Math.sin(yaw);
      const angle=contact.strike18?(direction<0?1.55:0)+direction*(.72-1.42*(contact.att?contact.hit:contact.react)): -direction*.56+contact.bend*.35;
      const blade=new T.Quaternion().setFromEuler(new T.Euler(0,direction*.26,angle));
      holder.quaternion.copy(inverse).multiply(blade);
      const d=contact.strike18?1:(1-contact.bend);
      holder.position.copy(new T.Vector3(direction*(contact.strike18?3.5:2)*d,3.3*d,3.1).applyQuaternion(inverse));
      holder.scale.multiplyScalar(1-.42*(contact.bend||0));
    }
  }
  scene.add(item.node);
  try {
    renderer.render(scene, camera);
  } finally {
    if (holder) {
      holder.remove(prop.node);
      item.grip.remove(holder);
    }
    scene.remove(item.node);
  }
  return renderer.domElement;
}
function reset(id) {
  const node = objects.get(id)?.node;
  node?.traverse((child) => {
    child.geometry?.dispose();
    child.material?.map?.dispose();
    child.material?.dispose?.();
    if (child.isInstancedMesh) child.dispose();
  });
  objects.delete(id);
  ready.delete(id);
}
window.ForgeObjects = { async prepareWorld(w,defs){setup();return makeSet(w,defs,picture,w.cast.map(a=>objects.get(a.key)))},world:(...args)=>drawSet(renderer,...args), ensure, render, reset, has: (key) => objects.has(key) };
