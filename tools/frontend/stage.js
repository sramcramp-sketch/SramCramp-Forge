import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
let renderer,env,failed=false,stop=null;
function dispose(scene){
 const geos=new Set(),mats=new Set();
 scene.traverse(o=>{if(o.geometry)geos.add(o.geometry);if(o.material)mats.add(o.material)});
 geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose())
}
function setup(){
 const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
 if(!gl)return false;
 renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.32;
 renderer.setPixelRatio(Math.min(1.7,devicePixelRatio||1));renderer.setClearColor(0,0);
 const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment();env=pmrem.fromScene(room,.03).texture;room.dispose();pmrem.dispose();
 return true
}
function stage(canvas,id,base,blocks,motion){
 if(failed)return false;
 try{
 if(!renderer&&!setup()){failed=true;return false}
 if(stop)stop();
 const scene=new T.Scene();scene.environment=env;scene.environmentIntensity=.57;
 const camera=new T.PerspectiveCamera(29,1,.1,95);camera.position.set(0,4.35,27.7);camera.lookAt(0,-.55,0);
 const pivot=new T.Group(),body=new T.Group(),plinth=new T.Group(),aura=new T.Group();
 scene.add(pivot,plinth,aura);pivot.add(body);
 let cache=new Map(),mc=new Map();
 function material(col,metal=.6,rough=.26,lit=.0){
  let key=col+':'+metal+':'+rough+':'+lit;
  if(!mc.has(key))mc.set(key,new T.MeshStandardMaterial({color:col,roughness:rough,metalness:metal,emissive:col,emissiveIntensity:lit}));
  return mc.get(key)
 }
 function box(root,x,y,z,w,h,d,m,r=.066){
  let k=[w,h,d,r].join(':');
  if(!cache.has(k))cache.set(k,new RoundedBoxGeometry(w,h,d,2,Math.min(w/2,h/2,d/2,r)));
  const ob=new T.Mesh(cache.get(k),m);ob.position.set(x,y,z);root.add(ob);return ob
 }
 const dark=material(0x121323,.87,.29),bright=material(base,.73,.24,.1),light=material(base,.31,.22,.85),trim=material(0xa6a4bb,.98,.18),shine=material(0xffeed9,.52,.2,.4);
 if(id===0){
  box(body,0,-.42,0,8.35,6.65,5.75,dark,.24);
  box(body,0,-.53,2.77,7.44,5.38,.42,material(0x060609,.5,.21),.23);
  box(body,0,-3.63,0,6.8,.4,5.2,bright,.12);
  for(const s of [-1,1]){
   box(body,s*1.78,-.46,3.02,1.01,2.15,.22,light,.12);
   box(body,s*1.78,-.46,3.14,.6,1.72,.05,material(0xff183f,.15,.25,1.5),.05);
   box(body,s*3.54,2.88,.5,1.94,.76,2.15,bright,.13);
   box(body,s*3.94,3.62,.45,1.32,.82,1.64,bright,.11);
   box(body,s*4.11,4.37,.38,.84,.83,1.09,light,.09);
   box(body,s*4.18,-.56,.14,.12,3.43,4.93,bright);
   for(let j=0;j<3;j++)box(body,s*4.26,.17-j*.54,1,.17,.23,1.36,light,.035)
  }
  box(body,0,.4,-2.87,5.64,.15,.13,bright);
  for(let j=0;j<3;j++)box(body,0,-.44-j*.54,-2.9,3.66,.25,.18,bright)
 }else{
 for(let [x,y,z,w,h,d,col,noise] of blocks){
  if(y<-5)continue;
  const m=col===base?material(new T.Color(base).multiplyScalar(.82+noise*2.7).getHex(),.68,.22,.11):col==='#ffead2'?shine:trim;
  box(body,x,y,z,w*.978,h*.978,d*(1+noise*.39),m,.086)
 }
 }
 function ring(root,r,y,t,m){
  let o=new T.Mesh(new T.TorusGeometry(r,t,8,90),m);o.rotation.x=Math.PI/2;o.position.y=y;root.add(o);return o
 }
 function disk(r,h,y,m){
 let o=new T.Mesh(new T.CylinderGeometry(r*.985,r,h,12),m);o.position.y=y;plinth.add(o)
 }
 disk(4.81,.51,-5.91,dark);disk(4.65,.16,-5.58,light);disk(4.55,.29,-5.38,dark);disk(3.88,.08,-5.21,trim);disk(3.78,.11,-5.16,dark);
 ring(plinth,3.43,-5.07,.043,light);ring(plinth,3.02,-5.07,.025,bright);
 for(let i=0;i<32;i++){
 let a=i*Math.PI/16,r=4.15;
 let p=box(plinth,r*Math.cos(a),-5.22,r*Math.sin(a),.31,.04,.075,i%4?trim:light,.011);p.rotation.y=-a
 }
 for(let i=0;i<32;i++){
 let u=Math.sin(i*57.56)*3.1,r=4.95+(i%5)*.51,z=.029+.019*(i%4);
 let ob=box(aura,Math.cos(u)*r,(i*7%21)*.39-4+Math.sin(i*12)*2,Math.sin(u)*r,z,z,z,i%2?light:bright,.01);ob.rotation.set(i,jitter(i),i*.25);
 }
 function jitter(i){return Math.sin(i*13.172)*.05}
 const key=new T.DirectionalLight(0xffe6ed,3.1);key.position.set(-6,8,9);scene.add(key);
 const rim=new T.DirectionalLight(base,6.0);rim.position.set(7,4,-5);scene.add(rim);
 const glow=new T.PointLight(base,130,16);glow.position.set(0,-3.5,4);scene.add(glow);
 const fill=new T.DirectionalLight(0x8dbfff,2.5);fill.position.set(-5,2,-6);scene.add(fill);
 let angle=-.49,tilt=.075,hold=null,prior=0,raf=0,alive=true,prevw=0,prevh=0,delay=0,elapsed=0;
 const surface=renderer.domElement;
 surface.className='model gl';surface.tabIndex=0;surface.setAttribute('aria-label','Повернуть 3D-награду мышью или стрелками');
 surface.id=canvas.id;canvas.replaceWith(surface);
 function draw(dt){
  let w=surface.clientWidth,h=surface.clientHeight;
  if(!w||!h)return;
  if(w!==prevw||h!==prevh){renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();prevw=w;prevh=h}
  elapsed+=dt;
  if(!hold&&delay<performance.now()&&motion)angle+=dt*.00028;
  pivot.rotation.set(tilt,angle,0,'YXZ');body.position.y=Math.sin(elapsed*.00195)*.19;
  plinth.rotation.y=-angle*.31;aura.rotation.y=angle*.72;
  aura.children.forEach((v,i)=>{v.position.y=((i*3.875+elapsed*.00046)%10.3)-4.5;v.rotation.y=elapsed*.00085+i});
  renderer.render(scene,camera)
 }
 function animate(now){
  if(!alive||!surface.isConnected||surface.closest('dialog:not([open])')){stopHere();return}
  if(!document.hidden&&surface.getBoundingClientRect().bottom>=0&&surface.getBoundingClientRect().top<=innerHeight&&now-prior>=32){draw(Math.min(60,now-prior));prior=now}
  raf=requestAnimationFrame(animate)
 }
 surface.onpointerdown=e=>{hold=[e.clientX,e.clientY,angle,tilt];surface.setPointerCapture(e.pointerId)};
 surface.onpointermove=e=>{if(!hold)return;angle=hold[2]+(e.clientX-hold[0])*.015;tilt=Math.min(.59,Math.max(-.62,hold[3]+(e.clientY-hold[1])*.009));draw(0)};
 surface.onlostpointercapture=()=>{hold=null;delay=performance.now()+2200};
 surface.onkeydown=e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();angle+=e.key==='ArrowRight'?.2:-.2;delay=performance.now()+2200;draw(0)};
 const ro=new ResizeObserver(()=>{if(alive)draw(0)});ro.observe(surface);
 function stopHere(){if(!alive)return;alive=false;cancelAnimationFrame(raf);ro.disconnect();dispose(scene);renderer.renderLists.dispose();surface.onpointerdown=surface.onpointermove=surface.onlostpointercapture=surface.onkeydown=null;stop=null}
 stop=stopHere;draw(0);if(motion)raf=requestAnimationFrame(animate);return true
 }catch(err){failed=true;if(stop)stop();return false}
}
window.Forge3D={stage,clear:()=>{if(stop)stop()}};

