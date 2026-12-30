import * as THREE from 'three';
import { GLTFLoader } from './lib/loaders/GLTFLoader.js';
import { clone as skeletonClone } from './lib/utils/SkeletonUtils.js';
import * as BGU from './lib/utils/BufferGeometryUtils.js';

/* Porag Dhaka — Open World. Dhaka, Bangladesh: Hatirjheel lake, Metro Rail, rickshaws/CNG/buses, Three.js.
   Models reused from Porag City (CC0 Quaternius/Kenney-style GLBs, see README).
   No weapons/violence: walk, drive, wave, missions. */
const $=id=>document.getElementById(id);
let seed=987654321; const rnd=()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x7fffffff};
const pick=a=>a[Math.floor(rnd()*a.length)];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
function angLerp(a,b,t){let d=(b-a)%(Math.PI*2);if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;return a+d*t}

/* ---------------- renderer / scene / light ---------------- */
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.25));
renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFShadowMap; renderer.shadowMap.autoUpdate=false;
renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.12;
$('game').appendChild(renderer.domElement);
const scene=new THREE.Scene();
scene.fog=new THREE.Fog(0xcfe6f4,130,640);
const camera=new THREE.PerspectiveCamera(58,innerWidth/innerHeight,.1,1400);
camera.position.set(30,8,52);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});

const hemi=new THREE.HemisphereLight(0xbfe3ff,0xe8d9b0,.95); scene.add(hemi);
const sun=new THREE.DirectionalLight(0xfff1d6,2.6);
sun.position.set(-140,190,90); sun.castShadow=true;
sun.shadow.mapSize.set(768,768);
sun.shadow.camera.left=-62;sun.shadow.camera.right=62;sun.shadow.camera.top=62;sun.shadow.camera.bottom=-62;
sun.shadow.camera.near=20;sun.shadow.camera.far=520;sun.shadow.bias=-0.0006;
scene.add(sun); scene.add(sun.target);

/* sky dome + sun glow + clouds */
const sky=new THREE.Mesh(new THREE.SphereGeometry(900,24,14),new THREE.ShaderMaterial({
 side:THREE.BackSide,depthWrite:false,fog:false,
 vertexShader:'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 vP;void main(){float h=normalize(vP).y;
  vec3 c=mix(vec3(.86,.93,.97),vec3(.30,.62,.92),smoothstep(0.,.55,h));
  c=mix(vec3(.98,.94,.85),c,smoothstep(-.06,.10,h));
  gl_FragColor=vec4(c,1.);}`}));
scene.add(sky);
/* environment reflections: gradient sky + sun + ground, PMREM (cheap, no HDR file) */
{const envScene=new THREE.Scene();
 const dome=new THREE.Mesh(new THREE.SphereGeometry(50,16,12),new THREE.ShaderMaterial({
  side:THREE.BackSide,
  vertexShader:'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 vP;void main(){float hh=normalize(vP).y;
   vec3 c=mix(vec3(.55,.58,.55),vec3(.35,.65,.95),smoothstep(-.2,.6,hh));
   c=mix(vec3(.25,.42,.30),c,smoothstep(-.7,-.1,hh));gl_FragColor=vec4(c*1.25,1.);}`}));
 envScene.add(dome);
 const sunBall=new THREE.Mesh(new THREE.SphereGeometry(6,12,9),new THREE.MeshBasicMaterial({color:0xfff2cf}));
 sunBall.position.set(-32,30,18);envScene.add(sunBall);
 const pmrem=new THREE.PMREMGenerator(renderer);
 scene.environment=pmrem.fromScene(envScene,.04).texture;
 scene.environmentIntensity=.55;pmrem.dispose()}
function blobTex(inner,outer){const c=document.createElement('canvas');c.width=c.height=128;
 const g=c.getContext('2d');const gr=g.createRadialGradient(64,64,4,64,64,62);
 gr.addColorStop(0,inner);gr.addColorStop(1,outer);g.fillStyle=gr;g.fillRect(0,0,128,128);
 const t=new THREE.CanvasTexture(c);return t}
const sunSpr=new THREE.Sprite(new THREE.SpriteMaterial({map:blobTex('rgba(255,246,210,1)','rgba(255,220,140,0)'),
 transparent:true,depthWrite:false,fog:false}));
sunSpr.scale.set(165,165,1);sunSpr.position.set(-560,430,300);scene.add(sunSpr);
const cloudTex=(()=>{const c=document.createElement('canvas');c.width=256;c.height=128;const g=c.getContext('2d');
 for(let i=0;i<26;i++){const x=30+rnd()*196,y=45+rnd()*40,r=16+rnd()*30;
  const gr=g.createRadialGradient(x,y,2,x,y,r);gr.addColorStop(0,'rgba(255,255,255,.85)');gr.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,7);g.fill()}
 g.globalCompositeOperation='destination-in';
 const fade=g.createRadialGradient(128,64,10,128,64,126);
 fade.addColorStop(0,'rgba(0,0,0,1)');fade.addColorStop(1,'rgba(0,0,0,0)');
 g.fillStyle=fade;g.fillRect(0,0,256,128);
 return new THREE.CanvasTexture(c)})();
const clouds=[];
for(let i=0;i<18;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:cloudTex,transparent:true,opacity:.55+rnd()*.35,depthWrite:false,fog:false}));
 s.position.set(-420+rnd()*900,120+rnd()*110,-520+rnd()*1040);
 const w=120+rnd()*190;s.scale.set(w,w*.42,1);scene.add(s);clouds.push(s)}

/* ---------------- materials / ground textures ---------------- */
const matCache={};
const mat=(c,r=.85,m=0)=>{const k=c+'/'+r+'/'+m;
 if(!matCache[k])matCache[k]=new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m});
 return matCache[k]};
function canvasTex(w,h,fn,rx=1,ry=1){const c=document.createElement('canvas');c.width=w;c.height=h;
 fn(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);
 t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);t.anisotropy=4;
 t.colorSpace=THREE.SRGBColorSpace;return t}
const asphaltTex=canvasTex(256,256,(g,w,h)=>{g.fillStyle='#454d55';g.fillRect(0,0,w,h);
 for(let i=0;i<2600;i++){g.fillStyle=`rgba(${140+rnd()*70},${145+rnd()*70},${150+rnd()*70},${.10+rnd()*.16})`;
  g.fillRect(rnd()*w,rnd()*h,2,2)}
 for(let i=0;i<4;i++){g.fillStyle=`rgba(28,32,37,${.16+rnd()*.16})`;
  g.fillRect(rnd()*w,rnd()*h,40+rnd()*90,26+rnd()*60)}
 g.strokeStyle='rgba(18,20,24,.34)';g.lineWidth=1.4;
 for(let i=0;i<4;i++){let x=rnd()*w,y=rnd()*h;g.beginPath();g.moveTo(x,y);
  for(let j=0;j<6;j++){x+=(rnd()-.5)*70;y+=(rnd()-.5)*70;g.lineTo(x,y)}g.stroke()}
 for(let i=0;i<400;i++){g.fillStyle=`rgba(150,130,95,${.08+rnd()*.14})`;
  g.fillRect(rnd()*w,rnd()*h,3,2)}},6,90);
const concreteTex=canvasTex(256,256,(g,w,h)=>{g.fillStyle='#bcc1c4';g.fillRect(0,0,w,h);
 for(let i=0;i<1500;i++){g.fillStyle=`rgba(110,115,120,${.06+rnd()*.12})`;g.fillRect(rnd()*w,rnd()*h,2,2)}
 g.strokeStyle='rgba(90,96,102,.55)';g.lineWidth=3;
 g.beginPath();g.moveTo(0,1);g.lineTo(w,1);g.moveTo(1,0);g.lineTo(1,h);g.stroke()},3,120);
const sandTex=canvasTex(256,256,(g,w,h)=>{g.fillStyle='#eed9a4';g.fillRect(0,0,w,h);
 for(let i=0;i<3200;i++){g.fillStyle=`rgba(${185+rnd()*60},${155+rnd()*50},${90+rnd()*40},${.12+rnd()*.2})`;
  g.fillRect(rnd()*w,rnd()*h,2,2)}},10,90);
const plankTex=canvasTex(256,256,(g,w,h)=>{g.fillStyle='#a97c50';g.fillRect(0,0,w,h);
 for(let y=0;y<h;y+=32){g.fillStyle=`rgba(70,45,25,${.25+rnd()*.2})`;g.fillRect(0,y,w,3);
  for(let i=0;i<26;i++){g.fillStyle=`rgba(120,82,48,${.15+rnd()*.25})`;
   g.fillRect(rnd()*w,y+4+rnd()*24,20+rnd()*60,2)}}},2,110);
const grassTex=canvasTex(256,256,(g,w,h)=>{g.fillStyle='#57a84e';g.fillRect(0,0,w,h);
 for(let i=0;i<3600;i++){g.fillStyle=`rgba(${40+rnd()*50},${120+rnd()*70},${40+rnd()*40},.35)`;
  g.fillRect(rnd()*w,rnd()*h,2,3)}},40,90);

function groundPlane(w,d,x,z,material,y=0){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),material);
 m.rotation.x=-Math.PI/2;m.position.set(x,y,z);m.receiveShadow=true;scene.add(m);return m}
const colliders=[]; // {x0,x1,z0,z1}
/* merge static meshes in a group by material -> far fewer draw calls */
function mergeGroup(g){g.updateMatrixWorld(true);
 const inv=new THREE.Matrix4().copy(g.matrixWorld).invert();
 const byMat=new Map(),meshes=[];
 g.traverse(o=>{if(o.isMesh&&!o.userData.keep)meshes.push(o)});
 for(const m of meshes){if(Array.isArray(m.material))continue;
  const geo=m.geometry.clone();
  geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv,m.matrixWorld));
  const key=m.material.uuid;
  if(!byMat.has(key))byMat.set(key,{mat:m.material,geos:[],cast:false,recv:false});
  const e=byMat.get(key);e.geos.push(geo);
  e.cast=e.cast||m.castShadow;e.recv=e.recv||m.receiveShadow}
 for(const m of meshes)if(!Array.isArray(m.material))m.removeFromParent();
 for(const e of byMat.values()){if(e.geos.length<2&&false)continue;
  let merged=null;try{merged=BGU.mergeGeometries(e.geos,false)}catch(err){}
  if(merged){const mm=new THREE.Mesh(merged,e.mat);
   mm.castShadow=e.cast;mm.receiveShadow=e.recv;g.add(mm)}
  else for(const geo of e.geos){const mm=new THREE.Mesh(geo,e.mat);
   mm.castShadow=e.cast;mm.receiveShadow=e.recv;g.add(mm)}}
 return g}
const circleColliders=[]; // {x,z,r}

/* ---------------- world layout ----------------
   Sea west (-X), beach, boardwalk, palm boulevard (x -13..13, along Z),
   glass towers east, avenue x=92, cross streets z=-150/0/150. */
const WORLD={x0:-125,x1:230,z0:-272,z1:505};
groundPlane(262,584,81,8,new THREE.MeshStandardMaterial({map:grassTex,roughness:1}),-0.05);
/* sea */
const seaUniforms={uT:{value:0},uReflect:{value:1}};
const sea=new THREE.Mesh(new THREE.PlaneGeometry(460,900,48,48),new THREE.ShaderMaterial({
 transparent:true,uniforms:seaUniforms,fog:false,
 vertexShader:`uniform float uT;varying vec2 vUv;varying float vW;
  void main(){vUv=uv;vec3 p=position;
   float w=sin(p.x*.09+uT*1.3)*.16+sin(p.y*.06-uT*.9)*.13;p.z+=w;vW=w;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
 fragmentShader:`uniform float uT;uniform float uReflect;varying vec2 vUv;varying float vW;
  void main(){vec3 deep=vec3(.04,.34,.56);vec3 lite=vec3(.20,.64,.80);
   vec3 c=mix(lite,deep,smoothstep(.55,.05,vUv.x));
   float fres=pow(smoothstep(.35,1.,vUv.x),1.6)*.55*uReflect;
   vec3 skyRef=mix(vec3(.62,.82,.96),vec3(.85,.93,1.),vW*2.2+.5);
   c=mix(c,skyRef,clamp(fres,0.,.72));
   float streak=smoothstep(.72,1.,vUv.x)*pow(max(0.,sin(vUv.y*640.+sin(vUv.y*47.)*3.)),8.)*.30*uReflect;
   c=mix(c,vec3(.78,.88,.94),streak);
   float ripple=sin(vUv.x*300.+uT*2.4+sin(vUv.y*220.)*2.)*.5+.5;
   float sparkle=pow(max(0.,sin(vUv.x*420.+uT*2.2)*sin(vUv.y*900.-uT*1.6)),6.)*.4;
   c+=sparkle*(.5+.5*uReflect)+ripple*.045*uReflect;
   float foam=smoothstep(.90,.995,vUv.x+sin(vUv.y*160.+uT*1.8)*.006);
   c=mix(c,vec3(.97,.99,1.),foam*.85);
   gl_FragColor=vec4(c,.95);}`}));
sea.rotation.x=-Math.PI/2;sea.position.set(-52-230,-0.22,0);scene.add(sea);
/* beach + boardwalk + sidewalks + roads */
groundPlane(24,560,-40,0,new THREE.MeshStandardMaterial({map:grassTex,roughness:1}),0.0);       // Hatirjheel lake bank x -79..-29
groundPlane(9,560,-25.5,0,new THREE.MeshStandardMaterial({map:plankTex,roughness:.9}),0.06);   // boardwalk
groundPlane(8,560,-17,0,new THREE.MeshStandardMaterial({map:concreteTex,roughness:.95}),0.05); // west sidewalk
groundPlane(26,560,0,0,new THREE.MeshStandardMaterial({map:asphaltTex,roughness:.94}),0.03);   // boulevard
groundPlane(3.4,560,14.7,0,new THREE.MeshStandardMaterial({map:asphaltTex,roughness:.94}),0.035);// parking strip
groundPlane(7,560,19.8,0,new THREE.MeshStandardMaterial({map:concreteTex,roughness:.95}),0.05);// east sidewalk
groundPlane(13,560,29.5,0,mat(0xc4c9cc,.95),0.045);
groundPlane(4.4,560,0,0,new THREE.MeshStandardMaterial({map:grassTex,roughness:1}),0.09);       // median
groundPlane(16,560,92,0,new THREE.MeshStandardMaterial({map:asphaltTex,roughness:.94}),0.03);  // avenue
groundPlane(4,560,82,0,new THREE.MeshStandardMaterial({map:concreteTex,roughness:.95}),0.05);
groundPlane(4,560,102,0,new THREE.MeshStandardMaterial({map:concreteTex,roughness:.95}),0.05);
for(const cz of[-150,0,150]){
 groundPlane(200,16,112,cz,new THREE.MeshStandardMaterial({map:asphaltTex,roughness:.94}),0.032);
 groundPlane(200,3.4,112,cz-9.7,new THREE.MeshStandardMaterial({map:concreteTex,roughness:.95}),0.05);
 groundPlane(200,3.4,112,cz+9.7,new THREE.MeshStandardMaterial({map:concreteTex,roughness:.95}),0.05);
}
/* lane markings + crosswalks (instanced white/yellow strips) */
const stripMats=[];
function strip(x,z,w,d,rot=0,y=0.07){stripMats.push({x,z,w,d,rot,y})}
for(let z=-268;z<268;z+=7){for(const lx of[-5.6,-9.2,5.6,9.2]){if(rnd()<.14)continue;strip(lx,z,.22,3.2)}
 strip(-2.35,z,.2,3.2);strip(2.35,z,.2,3.2)}
for(let z=-268;z<268;z+=7)strip(92,z,.22,3.2);
for(const cz of[-150,0,150])for(let x=20;x<205;x+=7)strip(x,cz,3.2,.22);
for(const cz of[-150,0,150]){ // zebra crossings over boulevard + avenue
 for(let i=0;i<7;i++){strip(-11+i*3.7,cz-11.5,2.2,4.6);strip(-11+i*3.7,cz+11.5,2.2,4.6);
  strip(86.5+i*1.9,cz-11.5,1.2,4.6);strip(86.5+i*1.9,cz+11.5,1.2,4.6)}
 for(let i=0;i<5;i++){strip(16.5,cz-6+i*3,4.4,1.7);strip(80.5,cz-6+i*3,4.4,1.7);strip(103.5,cz-6+i*3,4.4,1.7)}
}
{const g=new THREE.PlaneGeometry(1,1);g.rotateX(-Math.PI/2);
 const inst=new THREE.InstancedMesh(g,new THREE.MeshStandardMaterial({color:0xe9ede6,roughness:.85,transparent:true,opacity:.84}),stripMats.length);
 const m4=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),v=new THREE.Vector3(),s=new THREE.Vector3();
 stripMats.forEach((st,i)=>{e.set(0,st.rot,0);q.setFromEuler(e);v.set(st.x,st.y,st.z);s.set(st.w,1,st.d);
  m4.compose(v,q,s);inst.setMatrixAt(i,m4)});
 inst.receiveShadow=true;scene.add(inst)}
/* median kerb + beach umbrellas + towels */
{const kerb=mat(0xd8dcd8,.9);
 for(const kx of[-2.25,2.25]){const k=new THREE.Mesh(new THREE.BoxGeometry(.32,.2,560),kerb);
  k.position.set(kx,.1,0);k.receiveShadow=true;scene.add(k)}}
/* lake promenade benches are added with models */
/* former lifeguard hut removed */
{/* Hatirjheel viewing deck */ const deck=new THREE.Mesh(new THREE.CylinderGeometry(7,7,.5,24),mat(0xc4c9cc,.95));deck.position.set(-44,.25,-96);deck.receiveShadow=true;scene.add(deck)}

/* ---------------- palms (shaped geometry, instanced) ---------------- */
function palmGeometry(){
 const parts=[];
 const trunkMat=new THREE.MeshStandardMaterial({color:0x9a7a54,roughness:.95});
 let x=0,y=0;const lean=.55+rnd()*.5;
 for(let i=0;i<6;i++){const seg=new THREE.CylinderGeometry(.15-i*.012,.19-i*.012,1.25,7);
  seg.translate(0,.6,0);const m=new THREE.Matrix4()
   .makeRotationZ(-lean*i*.028).setPosition(x,y,0);seg.applyMatrix4(m);
  parts.push(seg);x+=Math.sin(lean*i*.028)*1.18;y+=1.18}
 const topX=x,topY=y+.2;
 const frondMat=new THREE.MeshStandardMaterial({color:0x227a44,roughness:.9,side:THREE.DoubleSide});
 const fronds=[];
 for(let i=0;i<9;i++){const a=i/9*Math.PI*2+rnd()*.4;
  const f=new THREE.PlaneGeometry(1.25,3.9,1,5);
  const pos=f.attributes.position;
  for(let vi=0;vi<pos.count;vi++){const vy=pos.getY(vi),t=(vy+1.95)/3.9;
   pos.setX(vi,pos.getX(vi)*(1-t*.82));pos.setZ(vi,-t*t*2.0)}
  f.computeVertexNormals();f.translate(0,1.95,0);
  const m=new THREE.Matrix4().makeRotationY(a)
   .multiply(new THREE.Matrix4().makeRotationX(1.22+rnd()*.3));
  m.setPosition(topX,topY,0);f.applyMatrix4(m);fronds.push(f)}
 for(let i=0;i<3;i++){const nut=new THREE.SphereGeometry(.17,8,6);
  nut.translate(topX+(rnd()-.5)*.5,topY-.18,(rnd()-.5)*.5);fronds.push(nut)}
 return {trunk:BGU.mergeGeometries(parts),frond:BGU.mergeGeometries(fronds),trunkMat,frondMat};
}
const palmSpots=[];
for(let z=-262;z<=262;z+=17){palmSpots.push([-16.8,z+rnd()*4]);palmSpots.push([19.6,z+13+rnd()*4]);
 /* median carries Metro Rail viaduct */}
for(let z=-258;z<=258;z+=23)palmSpots.push([-27.6,z+rnd()*6]);
for(let i=0;i<40;i++)palmSpots.push([-70+rnd()*30,-255+rnd()*510]);
for(let z=-250;z<=250;z+=26){palmSpots.push([80.6,z]);palmSpots.push([103.4,z+13])}
for(let i=0;i<34;i++){const a2=rnd()*6.28,r2=16+rnd()*36;   // Saint Martin coconut palms
 palmSpots.push([Math.cos(a2)*r2,438+Math.sin(a2)*r2])}
for(let i=0;i<12;i++)palmSpots.push([-70+rnd()*180,282+rnd()*5]); // river bank palms
{const variants=[palmGeometry(),palmGeometry(),palmGeometry()];
 const per=Math.ceil(palmSpots.length/3);
 const m4=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),v=new THREE.Vector3(),s=new THREE.Vector3();
 variants.forEach((pv,vi)=>{
  const spots=palmSpots.slice(vi*per,(vi+1)*per);
  const ti=new THREE.InstancedMesh(pv.trunk,pv.trunkMat,spots.length);
  const fi=new THREE.InstancedMesh(pv.frond,pv.frondMat,spots.length);
  spots.forEach(([x,z],i)=>{const sc=.85+rnd()*.5;e.set(0,rnd()*Math.PI*2,0);q.setFromEuler(e);
   v.set(x,0,z);s.set(sc,sc*(0.9+rnd()*.35),sc);m4.compose(v,q,s);
   ti.setMatrixAt(i,m4);fi.setMatrixAt(i,m4);
   if(Math.abs(x)<24||x===-27.6)circleColliders.push({x,z,r:.45})});
  ti.castShadow=true;fi.castShadow=false;scene.add(ti,fi)})}

/* ---------------- lamps, signs, bus shelter, overpass ---------------- */
const lampSpots=[];
function streetLamp(x,z,rotY){lampSpots.push({x,z,rotY});
 circleColliders.push({x,z,r:.35})}
function buildLamps(){const n=lampSpots.length;
 const poleG=new THREE.CylinderGeometry(.09,.13,6.4,8);poleG.translate(0,3.2,0);
 const armG=new THREE.CylinderGeometry(.06,.06,2.4,6);
 armG.rotateZ(Math.PI/2.25);armG.translate(1.05,6.55,0);
 const headG=new THREE.BoxGeometry(.95,.14,.34);headG.translate(2.05,6.95,0);
 const steel=mat(0x5a666e,.55,.5);
 const poles=new THREE.InstancedMesh(poleG,steel,n);
 const arms=new THREE.InstancedMesh(armG,steel,n);
 const heads=new THREE.InstancedMesh(headG,
  new THREE.MeshStandardMaterial({color:0xfff3d0,emissive:0xffe9a8,emissiveIntensity:.12}),n);
 const m4=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),v=new THREE.Vector3(),one=new THREE.Vector3(1,1,1);
 lampSpots.forEach((L,i)=>{e.set(0,L.rotY,0);q.setFromEuler(e);v.set(L.x,0,L.z);
  m4.compose(v,q,one);poles.setMatrixAt(i,m4);arms.setMatrixAt(i,m4);heads.setMatrixAt(i,m4)});
 poles.castShadow=true;scene.add(poles,arms,heads)}
for(let z=-252;z<=252;z+=36){streetLamp(-15.9,z,0);streetLamp(20.9,z+18,Math.PI)}
for(let z=-240;z<=240;z+=48){streetLamp(83.4,z,0);streetLamp(100.6,z+24,Math.PI)}
buildLamps();
function signTex(text,bg,fg='#ffffff'){const c=document.createElement('canvas');c.width=512;c.height=128;
 const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,512,128);
 g.fillStyle=fg;g.font='bold 52px Arial';g.textAlign='center';g.textBaseline='middle';
 g.fillText(text,256,68);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
function roadSign(text,x,z,rotY,bg='#0e6e8c'){const g=new THREE.Group();
 const board=new THREE.Mesh(new THREE.BoxGeometry(6.4,1.6,.18),
  [mat(0x445058,.6,.4),mat(0x445058,.6,.4),mat(0x445058,.6,.4),mat(0x445058,.6,.4),
   new THREE.MeshStandardMaterial({map:signTex(text,bg),roughness:.6}),
   new THREE.MeshStandardMaterial({map:signTex(text,bg),roughness:.6})]);
 board.position.y=5.4;board.castShadow=true;g.add(board);
 for(const sx of[-2.6,2.6]){const p=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,5.4,7),mat(0x5a666e,.55,.5));
  p.position.set(sx,2.7,0);g.add(p)}
 g.position.set(x,0,z);g.rotation.y=rotY;scene.add(g)}
roadSign('ঢাকা DHAKA',18.6,58,Math.PI,'#0e7fa8');
roadSign('হাতিরঝিল HATIRJHEEL',-15.4,-196,0,'#0e7fa8');
roadSign('গুলশান GULSHAN →',18.6,-138,Math.PI,'#14924c');
roadSign('ধানমন্ডি DHANMONDI',100.8,196,Math.PI,'#0e7fa8');
/* bus shelter east sidewalk z=10 */
{const g=new THREE.Group();const frame=mat(0x3e5a66,.45,.6);
 const roof=new THREE.Mesh(new THREE.BoxGeometry(2.2,.14,7),mat(0x0e7fa8,.5,.3));
 roof.position.y=2.75;roof.castShadow=true;g.add(roof);
 const glass=new THREE.Mesh(new THREE.BoxGeometry(.06,2.1,6.6),
  new THREE.MeshStandardMaterial({color:0xbfe6f4,transparent:true,opacity:.4,roughness:.12,metalness:.2}));
 glass.position.set(.95,1.45,0);g.add(glass);
 for(const sz of[-3.2,3.2]){const side=new THREE.Mesh(new THREE.BoxGeometry(2,2.1,.06),glass.material);
  side.position.set(0,1.45,sz);g.add(side);
  const post=new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,2.75,7),frame);
  post.position.set(-.95,1.37,sz);g.add(post)}
 const seat=new THREE.Mesh(new THREE.BoxGeometry(.55,.1,6.2),mat(0xa97c50,.85));
 seat.position.set(.55,.62,0);seat.castShadow=true;g.add(seat);
 const ad=new THREE.Mesh(new THREE.PlaneGeometry(1.5,2.1),
  new THREE.MeshStandardMaterial({map:signTex('ঢাকা','#f08c0a'),roughness:.6,side:THREE.DoubleSide}));
 ad.position.set(0,1.5,3.45);g.add(ad);
 g.position.set(20.6,0,10);scene.add(g);mergeGroup(g);
 colliders.push({x0:19.4,x1:21.8,z0:6.4,z1:13.6})}
/* highway overpass across boulevard at z=-212 (visual, cars on deck) */
const deckCars=[];
{const deckY=7.2,conc=mat(0xb9bfc4,.9),dark=mat(0x3c4249,.94);
 const deck=new THREE.Mesh(new THREE.BoxGeometry(330,.9,15),conc);
 deck.position.set(35,deckY,-212);deck.castShadow=true;deck.receiveShadow=true;scene.add(deck);
 const road=new THREE.Mesh(new THREE.BoxGeometry(330,.14,13.4),dark);
 road.position.set(35,deckY+.52,-212);road.receiveShadow=true;scene.add(road);
 for(const dz of[-7.1,7.1]){const rail=new THREE.Mesh(new THREE.BoxGeometry(330,1,.4),conc);
  rail.position.set(35,deckY+1.05,-212+dz);rail.castShadow=true;scene.add(rail)}
 for(let x=-110;x<=190;x+=30){if(Math.abs(x)<17)continue;
  const p=new THREE.Mesh(new THREE.CylinderGeometry(1.15,1.35,deckY,10),conc);
  p.position.set(x,deckY/2,-212);p.castShadow=true;scene.add(p);
  circleColliders.push({x,z:-212,r:1.6})}
 roadSign('ঢাকা এক্সপ্রেসওয়ে',24,-196,Math.PI,'#146b3a')}

/* ---------------- traffic lights ---------------- */
const lightCycle={t:0,ns:'green'}; // ns = boulevard/avenue direction
const lightHeads=[]; // {ns:bool, mats:{r,y,g}}
function trafficLight(x,z,rotY,ns){const g=new THREE.Group();
 const pole=new THREE.Mesh(new THREE.CylinderGeometry(.09,.12,5.6,8),mat(0x39434a,.55,.5));
 pole.position.y=2.8;pole.castShadow=true;g.add(pole);
 const arm=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,3.4,6),mat(0x39434a,.55,.5));
 arm.rotation.z=Math.PI/2;arm.position.set(1.7,5.55,0);g.add(arm);
 const boxM=new THREE.Mesh(new THREE.BoxGeometry(.42,1.15,.34),mat(0x22282c,.7));
 boxM.position.set(3.3,4.95,0);g.add(boxM);
 const mats={};
 [['r',0xff3b30,5.32],['y',0xffc400,4.95],['g',0x2ee66b,4.58]].forEach(([k,col,y])=>{
  const m=new THREE.MeshStandardMaterial({color:0x1c2124,emissive:col,emissiveIntensity:0});
  const bulb=new THREE.Mesh(new THREE.CircleGeometry(.135,14),m);
  bulb.position.set(3.3,y,.18);g.add(bulb);
  mats[k]=m});
 g.position.set(x,0,z);g.rotation.y=rotY;scene.add(g);mergeGroup(g);
 circleColliders.push({x,z,r:.35});
 lightHeads.push({ns,mats})}
for(const cz of[-150,0,150]){
 trafficLight(17.9,cz+10.5,Math.PI,true);   // for northbound (east side)
 trafficLight(-17.9,cz-10.5,0,true);        // southbound
 trafficLight(17.9,cz-10.5,-Math.PI/2,false);
 trafficLight(103.6,cz+10.5,Math.PI,true);
 trafficLight(80.4,cz-10.5,0,true);
}
function updateLights(dt){lightCycle.t+=dt;const t=lightCycle.t%19;
 lightCycle.ns=t<8?'green':t<9.2?'amber':'red';
 const ew=t<9.2?'red':t<17.2?'green':t<18.4?'amber':'red';
 for(const lh of lightHeads){const st=lh.ns?lightCycle.ns:ew;
  lh.mats.r.emissiveIntensity=st==='red'?2.2:0;
  lh.mats.y.emissiveIntensity=st==='amber'?2.2:0;
  lh.mats.g.emissiveIntensity=st==='green'?2.2:0}}

/* ---------------- GLB models ---------------- */
const loader=new GLTFLoader();const modelCache={};
function loadModel(name){if(!modelCache[name])modelCache[name]=new Promise((res,rej)=>
 loader.load('assets/models/'+name+'.glb',res,undefined,rej));return modelCache[name]}
const bboxCache={};
function srcBBox(obj,key){if(key&&bboxCache[key])return bboxCache[key];
 const b=new THREE.Box3().setFromObject(obj);
 const r={sz:b.getSize(new THREE.Vector3()),c:b.getCenter(new THREE.Vector3()),minY:b.min.y};
 if(key)bboxCache[key]=r;return r}
function fitBox(obj,w,h,d,key){const {sz,c,minY}=srcBBox(obj,key);const b={min:{y:minY}};
 obj.scale.set(w/Math.max(sz.x,.01),h/Math.max(sz.y,.01),d/Math.max(sz.z,.01));
 obj.position.set(-c.x*obj.scale.x,-b.min.y*obj.scale.y,-c.z*obj.scale.z);
 const wrap=new THREE.Group();wrap.add(obj);return wrap}
function fitLen(obj,len,axis='z',key){const {sz,minY}=srcBBox(obj,key);
 const cur=axis==='y'?sz.y:Math.max(sz.x,sz.z);obj.scale.setScalar(len/cur);
 obj.position.y=-minY*obj.scale.y;
 const wrap=new THREE.Group();wrap.add(obj);return wrap}

const GLASS_TINTS=[0x9fd0e8,0x7fb8dc,0xbfe0ee,0x8fc8c0,0xd8e8f2,0xa8c4e4];
const MID_TINTS=[0xffffff,0xffe8c8,0xf6d8c4,0xd8ecd8,0xcfe0f2,0xf2e4b8];
async function placeBuilding(name,x,z,w,h,d,tint,glass){
 if(z<-182&&x<215)return null;
 if(z>196&&x<30)return null;
 if(Math.abs(x-31)<17&&Math.abs(z-64)<17)return null;
 if(Math.abs(x-150)<42&&Math.abs(z+60)<42)return null;   // army cantonment
 if(Math.abs(x-122)<24&&Math.abs(z-64)<24)return null;   // police station
 if(Math.abs(x-34)<16&&Math.abs(z+34)<16)return null;    // bank
 try{const g=await loadModel(name);const inner=g.scene.clone(true);
  inner.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;
   if(o.material&&o.material.color){o.material=o.material.clone();
    o.material.color.lerp(new THREE.Color(tint),glass?.55:.22);
    if(glass){o.material.roughness=.18;o.material.metalness=.32;o.material.envMapIntensity=1.25}}}});
  const wrap=fitBox(inner,w,h,d,name);wrap.position.set(x,0,z);buildingWraps.push({wrap,x,z});
  wrap.rotation.y=(rnd()-.5)*.04;scene.add(wrap);
  colliders.push({x0:x-w/2+.4,x1:x+w/2-.4,z0:z-d/2+.4,z1:z+d/2-.4});
  return wrap}catch(e){console.warn('building failed',name,e);return null}}
const SKY=['building-skyscraper-a','building-skyscraper-b','building-skyscraper-c','building-skyscraper-d','building-skyscraper-e'];
const MID=['building-i','building-k','building-m'];
const SHOPS=['shop1','shop2','shop3'];
let buildingsPlaced=0;const buildingWraps=[];
async function buildCity(){
 const jobs=[];
 /* front row: glass towers facing boulevard (x=44) + shop podiums */
 for(let z=-244;z<=244;z+=36){if([-150,0,150].some(cz=>Math.abs(z-cz)<26))continue;
  const h=38+rnd()*52;
  jobs.push(placeBuilding(pick(SKY),46,z+(rnd()-.5)*6,26+rnd()*8,h,26+rnd()*8,pick(GLASS_TINTS),true));
  if(rnd()<.75)jobs.push(placeBuilding(pick(SHOPS),27.5,z+(rnd()-.5)*10,11,7.5+rnd()*2,13,pick(MID_TINTS),false));
 }
 /* second row x=70 mid/tall */
 for(let z=-238;z<=238;z+=34){if([-150,0,150].some(cz=>Math.abs(z-cz)<24))continue;
  const tall=rnd()<.55;
  jobs.push(placeBuilding(tall?pick(SKY):pick(MID),70,z+(rnd()-.5)*6,24+rnd()*8,tall?34+rnd()*44:18+rnd()*14,24+rnd()*8,
   tall?pick(GLASS_TINTS):pick(MID_TINTS),tall));
 }
 /* east of avenue rows */
 for(const bx of[122,154,186])for(let z=-240;z<=240;z+=36){
  if([-150,0,150].some(cz=>Math.abs(z-cz)<25))continue;
  const tall=rnd()<.4;
  jobs.push(placeBuilding(tall?pick(SKY):pick(MID),bx,z+(rnd()-.5)*7,25+rnd()*9,tall?36+rnd()*46:16+rnd()*16,25+rnd()*9,
   tall?pick(GLASS_TINTS):pick(MID_TINTS),tall));
 }
 /* far backdrop towers (haze silhouettes) */
 for(let i=0;i<14;i++)jobs.push(placeBuilding(pick(SKY),225+rnd()*60,-300+rnd()*600,34,60+rnd()*70,34,0xaacfe4,true));
 const done=await Promise.all(jobs);buildingsPlaced=done.filter(Boolean).length;
 console.log('buildings placed',buildingsPlaced);
 /* benches + pines on boardwalk / plaza */
 try{const bench=await loadModel('bench');
  for(let z=-240;z<=240;z+=40){const b=fitBox(bench.scene.clone(true),2.3,1,.85);
   b.position.set(-23.4,0.06,z);b.rotation.y=-Math.PI/2;scene.add(b)}
 }catch(e){}
 try{const pine=await loadModel('tree-pine');
  for(let i=0;i<26;i++){const x=pick([80.6,103.4]),z=-255+rnd()*510;
   const t=fitBox(pine.scene.clone(true),2.7,5.6,2.7);
   t.traverse(o=>{if(o.isMesh)o.castShadow=true});
   t.position.set(x,0,z);t.rotation.y=rnd()*3;scene.add(t)}
 }catch(e){}
 try{const rt=await loadModel('gen-tree');
  for(let z=-246;z<=190;z+=30){const t=fitBox(rt.scene.clone(true),6.5,8.5,6.5,'gen-tree');
   t.traverse(o=>{if(o.isMesh)o.castShadow=true});
   t.position.set(-33.5,0,z+rnd()*8);t.rotation.y=rnd()*3;scene.add(t)}
  for(let z=-220;z<=240;z+=44){if(Math.abs(z-64)<20)continue;
   const t=fitBox(rt.scene.clone(true),5.6,7.4,5.6,'gen-tree');
   t.traverse(o=>{if(o.isMesh)o.castShadow=true});
   t.position.set(25.2,0,z);t.rotation.y=rnd()*3;scene.add(t)}
 }catch(e){}
}


/* ---------------- Dhaka features: metro, bridge, signs, stalls ---------------- */
const TEA_STALLS=[];
function banglaSign(text,sub,bg,fg='#ffffff'){const c=document.createElement('canvas');c.width=512;c.height=160;
 const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,512,160);
 g.strokeStyle='rgba(255,255,255,.65)';g.lineWidth=6;g.strokeRect(8,8,496,144);
 g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';
 g.font='bold 64px "Noto Sans Bengali","Noto Serif Bengali",Arial';g.fillText(text,256,sub?62:82);
 if(sub){g.font='bold 34px Arial';g.fillText(sub,256,122)}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t}
function signBoard(text,sub,bg,w,h){return new THREE.Mesh(new THREE.PlaneGeometry(w,h),
 new THREE.MeshStandardMaterial({map:banglaSign(text,sub,bg),roughness:.55,side:THREE.DoubleSide}))}
/* shop signboards facing boulevard */
const SHOP_SIGNS=[['চা স্টল','TEA STALL','#0e7a3d'],['হোটেল','HOTEL','#b03a2e'],['ঢাকা বাজার','DHAKA BAZAR','#0e6e8c'],
 ['ফার্মেসি','PHARMACY','#127a5e'],['বিরিয়ানি হাউস','BIRIYANI HOUSE','#c65d12'],['মোবাইল সেন্টার','MOBILE','#5b3a9e'],
 ['মিষ্টির দোকান','SWEETS','#c2185b'],['বইঘর','BOOKS','#2456a8'],['কাপড়ের দোকান','CLOTH','#8a5a12'],
 ['ইলেকট্রনিক্স','ELECTRONICS','#37474f'],['রেস্টুরেন্ট','RESTAURANT','#a83232'],['সেলুন','SALON','#00695c']];
SHOP_SIGNS.forEach(([bn,en,bg],i)=>{const z=-198+i*36;
 const s=signBoard(bn,en,bg,9,2.8);s.position.set(21.8,4.6,z);s.rotation.y=-Math.PI/2;scene.add(s)});
/* billboards */
[['ঢাকা মেট্রো রেল','DHAKA METRO RAIL','#0e7a3d',-44],['PORAG DHAKA','খেলুন · PLAY','#0e6e8c',76],
 ['হাতিরঝিল','HATIRJHEEL LAKE','#127a9e',196]].forEach(([bn,en,bg,z])=>{
 const b=signBoard(bn,en,bg,17,5.3);b.position.set(33,17,z);b.rotation.y=-Math.PI/2;scene.add(b);
 for(const dz of[-6,6]){const p=new THREE.Mesh(new THREE.CylinderGeometry(.18,.18,15,7),mat(0x5a666e,.55,.5));
  p.position.set(33.4,7.5,z+dz);scene.add(p)}});
/* tea stalls + footpath vendor carts */
function teaStall(x,z,rotY){const g=new THREE.Group();
 const table=new THREE.Mesh(new THREE.BoxGeometry(2.6,.12,1.1),mat(0x8a6a44,.9));
 table.position.y=1.02;table.castShadow=true;g.add(table);
 for(const sx of[-1.15,1.15])for(const sz of[-.42,.42]){
  const leg=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,1,6),mat(0x6a4e2e,.9));
  leg.position.set(sx,.5,sz);g.add(leg)}
 const canopy=new THREE.Mesh(new THREE.BoxGeometry(3.1,.08,1.9),mat(pick([0xe84a4a,0x2e9e5e,0xf2b134,0x2e7fd8]),.85));
 canopy.position.y=2.35;canopy.rotation.z=.07;canopy.castShadow=true;g.add(canopy);
 for(const sx of[-1.4,1.4]){const p=new THREE.Mesh(new THREE.CylinderGeometry(.04,.04,2.35,6),mat(0x777777,.6,.4));
  p.position.set(sx,1.17,-.8);g.add(p)}
 const kettle=new THREE.Mesh(new THREE.SphereGeometry(.24,12,9),mat(0xc8ccd2,.3,.8));
 kettle.position.set(-.7,1.32,0);kettle.scale.y=.85;g.add(kettle);
 const stove=new THREE.Mesh(new THREE.CylinderGeometry(.3,.34,.3,10),mat(0x3a3f44,.8));
 stove.position.set(-.7,1.2,0);g.add(stove);
 for(let i=0;i<5;i++){const cup=new THREE.Mesh(new THREE.CylinderGeometry(.055,.04,.11,8),mat(0xffffff,.5));
  cup.position.set(.1+i*.24,1.14,.25);g.add(cup)}
 const bench=new THREE.Mesh(new THREE.BoxGeometry(2.4,.09,.42),mat(0xa97c50,.9));
 bench.position.set(0,.55,1.05);bench.castShadow=true;g.add(bench);
 const sign=signBoard('চা','TEA','#0e7a3d',1.7,.55);sign.position.set(0,1.95,.96);g.add(sign);
 g.position.set(x,0,z);g.rotation.y=rotY;scene.add(g);mergeGroup(g);
 TEA_STALLS.push({x,z,rotY});
 circleColliders.push({x,z,r:1.5})}
teaStall(22.6,44,-Math.PI/2);teaStall(22.6,-54,-Math.PI/2);teaStall(22.6,128,-Math.PI/2);
teaStall(-19.6,-58,Math.PI/2);teaStall(-19.6,86,Math.PI/2);teaStall(22.6,214,-Math.PI/2);
teaStall(-19.6,-176,Math.PI/2);
function vendorCart(x,z,rotY){const g=new THREE.Group();
 const boxM=new THREE.Mesh(new THREE.BoxGeometry(2.2,.85,1.25),mat(0x7a5a38,.9));
 boxM.position.y=.95;boxM.castShadow=true;g.add(boxM);
 for(const sx of[-.85,.85]){const w=new THREE.Mesh(new THREE.TorusGeometry(.34,.07,8,18),mat(0x2c2c2c,.9));
  w.position.set(sx,.34,.66);g.add(w)}
 const umb=new THREE.Mesh(new THREE.ConeGeometry(1.85,.55,10),mat(pick([0xe84a4a,0xf2b134,0x18b7a6]),.85));
 umb.position.y=2.65;umb.castShadow=true;g.add(umb);
 const pole=new THREE.Mesh(new THREE.CylinderGeometry(.04,.04,1.8,6),mat(0x666666,.6,.4));
 pole.position.y=1.8;g.add(pole);
 const fruitCols=[0xf28c1d,0xe83a2e,0x7ac74f,0xf2d13d];
 for(let i=0;i<16;i++){const f=new THREE.Mesh(new THREE.SphereGeometry(.13,9,7),mat(pick(fruitCols),.7));
  f.position.set(-.9+(i%6)*.36,1.48+Math.floor(i/6)*.16,-.3+(i%3)*.3);g.add(f)}
 g.position.set(x,0,z);g.rotation.y=rotY;scene.add(g);mergeGroup(g);
 circleColliders.push({x,z,r:1.4})}
vendorCart(22.4,96,-Math.PI/2);vendorCart(-19.4,24,Math.PI/2);vendorCart(22.4,-96,-Math.PI/2);
vendorCart(-19.4,168,Math.PI/2);vendorCart(22.4,238,-Math.PI/2);
/* traffic police box at z=0 intersection */
{const g=new THREE.Group();
 const booth=new THREE.Mesh(new THREE.CylinderGeometry(1.25,1.35,2.7,8),mat(0xf2f4f6,.8));
 booth.position.y=1.35;booth.castShadow=true;g.add(booth);
 const band=new THREE.Mesh(new THREE.CylinderGeometry(1.32,1.32,.7,8),mat(0x14467a,.7));
 band.position.y=2.15;g.add(band);
 const roof=new THREE.Mesh(new THREE.ConeGeometry(1.8,.8,8),mat(0x14467a,.8));
 roof.position.y=3.1;roof.castShadow=true;g.add(roof);
 const sign=signBoard('ট্রাফিক পুলিশ','TRAFFIC POLICE','#14467a',2.6,.8);
 sign.position.set(0,1.55,-1.38);sign.rotation.y=Math.PI;g.add(sign);
 g.position.set(17.4,0,-13.8);scene.add(g);mergeGroup(g);
 circleColliders.push({x:17.4,z:-13.8,r:1.6})}
/* lake railing along boardwalk */
{const railMat=mat(0x2e6e5e,.5,.5);
 for(let z=-258;z<258;z+=6){if(z>-132&&z<-96)continue;
  const post=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,1.05,6),railMat);
  post.position.set(-29.6,.55,z);scene.add(post)}
 for(const y of[1.05,.62])for(let z=-258;z<258;z+=12){if(z>-134&&z<-94)continue;
  const bar=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,12,6),railMat);
  bar.rotation.x=Math.PI/2;bar.position.set(-29.6,y,z+6);scene.add(bar)}}
/* Hatirjheel curved bridge over lake (walkable) */
const bridgeSegs=[];
{const N=16,p0=new THREE.Vector2(-25,-102),p1=new THREE.Vector2(-52,-112),p2=new THREE.Vector2(-76,-132);
 const deckMat=mat(0xd8dcd8,.9),railMat=mat(0x0e7a9e,.45,.5);
 let prev=null;
 for(let i=0;i<=N;i++){const t=i/N;
  const a=p0.clone().lerp(p1,t),b=p1.clone().lerp(p2,t),p=a.lerp(b,t);
  const y=.35+Math.sin(t*Math.PI)*2.3;
  bridgeSegs.push({x:p.x,z:p.y,y});
  if(prev){const dx=p.x-prev.x,dz=p.y-prev.z,len=Math.hypot(dx,dz),ang=Math.atan2(dx,dz);
   const seg=new THREE.Mesh(new THREE.BoxGeometry(4.6,.32,len+.35),deckMat);
   seg.position.set((p.x+prev.x)/2,(y+prev.y)/2,(p.y+prev.z)/2);
   seg.rotation.y=ang;seg.castShadow=true;seg.receiveShadow=true;scene.add(seg);
   for(const side of[-2.15,2.15]){const rx=Math.cos(ang)*side,rz=-Math.sin(ang)*side;
    const rail=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,len,6),railMat);
    rail.rotation.x=Math.PI/2;rail.rotation.y=ang;
    rail.position.set((p.x+prev.x)/2+rx,(y+prev.y)/2+1.02,(p.y+prev.z)/2+rz);scene.add(rail);
    const post=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,1.05,6),railMat);
    post.position.set(p.x+rx,y+.5,p.y+rz);scene.add(post)}}
  prev={x:p.x,z:p.y,y}}
 const sign=signBoard('হাতিরঝিল','HATIRJHEEL','#0e7a9e',7,2.2);
 sign.position.set(-22,3.4,-98);sign.rotation.y=Math.PI/2.6;scene.add(sign);
 for(const sx of[-2.6,2.6]){const p=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,3.4,7),mat(0x5a666e,.55,.5));
  p.position.set(-22+Math.cos(.9)*sx,1.7,-98-Math.sin(.9)*sx);scene.add(p)}}
function groundHeightAt(x,z){let gy=0;
 for(const s of bridgeSegs){const d=Math.hypot(x-s.x,z-s.z);
  if(d<2.6)gy=Math.max(gy,s.y*(1-d/3.4))}
 if(Math.abs(x)<12&&z>286&&z<336)gy=Math.max(gy,2.2*Math.sin(Math.PI*(z-286)/50)); // Buriganga bridge
 const id=Math.hypot(x,z-438);
 if(id<58)gy=Math.max(gy,.35*(1-id/58)+.12);                                      // Saint Martin island
 return gy}
function inWaterAt(x,z){
 if(Math.abs(x)<12&&z>286&&z<336)return false;                                     // on river bridge
 if(x<-52&&z<292)return true;                                                      // Hatirjheel lake
 if(z>293&&z<332)return true;                                                      // Buriganga river
 if(z>=332&&Math.hypot(x,z-438)>52)return true;                                    // sea around island
 return false}
/* ---------------- Metro Rail: viaduct + stations + trains ---------------- */
const metroTrains=[];
{const conc=mat(0xb9bfc4,.9),girder=mat(0x9aa4aa,.85);
 const deck=new THREE.Mesh(new THREE.BoxGeometry(5.6,.8,560),conc);
 deck.position.set(0,8.7,0);deck.castShadow=true;scene.add(deck);
 for(const gx of[-2.85,2.85]){const g=new THREE.Mesh(new THREE.BoxGeometry(.35,1.15,560),girder);
  g.position.set(gx,9.35,0);scene.add(g)}
 for(const tx of[-1.4,1.4])for(const rx of[-.72,.72]){
  const rail=new THREE.Mesh(new THREE.BoxGeometry(.14,.16,560),mat(0x6a747a,.35,.8));
  rail.position.set(tx+rx,9.18,0);scene.add(rail)}
 for(let z=-266;z<=266;z+=26){if(Math.abs(z+70)<24||Math.abs(z-225)<24)continue;
  const p=new THREE.Mesh(new THREE.CylinderGeometry(1.05,1.3,8.4,10),conc);
  p.position.set(0,4.2,z);p.castShadow=true;scene.add(p);
  const cap=new THREE.Mesh(new THREE.BoxGeometry(5.2,.8,1.6),conc);
  cap.position.set(0,8.05,z);scene.add(cap);
  circleColliders.push({x:0,z,r:1.5})}
 function station(zc,nameBn,nameEn){
  for(const side of[-1,1]){
   const plat=new THREE.Mesh(new THREE.BoxGeometry(3.6,.5,46),conc);
   plat.position.set(side*4.7,8.55,zc);plat.castShadow=true;scene.add(plat);
   const roof=new THREE.Mesh(new THREE.BoxGeometry(4.4,.22,46),mat(0x0e7a5e,.6,.25));
   roof.position.set(side*4.7,12.6,zc);roof.castShadow=true;scene.add(roof);
   for(let dz=-20;dz<=20;dz+=10){const col=new THREE.Mesh(new THREE.CylinderGeometry(.14,.14,3.9,7),girder);
    col.position.set(side*6.2,10.6,zc+dz);scene.add(col)}
   const sign=signBoard(nameBn,nameEn,'#0e7a3d',11,3.4);
   sign.position.set(side*6.55,11.2,zc);sign.rotation.y=side>0?Math.PI/2:-Math.PI/2;scene.add(sign);
   /* stairs down to footpath */
   /* enclosed station entrance / stair tower on the footpath */
   const entry=new THREE.Mesh(new THREE.BoxGeometry(5,8.6,3.6),mat(0xd8dee2,.8));
   entry.position.set(side*19.6,4.3,zc+25.5);entry.castShadow=true;entry.receiveShadow=true;scene.add(entry);
   const entryGlass=new THREE.Mesh(new THREE.BoxGeometry(5.1,2.6,3.7),
    new THREE.MeshStandardMaterial({color:0x7fc4de,roughness:.15,metalness:.3,envMapIntensity:1.2}));
   entryGlass.position.set(side*19.6,6.9,zc+25.5);scene.add(entryGlass);
   const entryRoof=new THREE.Mesh(new THREE.BoxGeometry(5.8,.35,4.3),mat(0x0e7a5e,.6,.25));
   entryRoof.position.set(side*19.6,8.85,zc+25.5);scene.add(entryRoof);
   const walkway=new THREE.Mesh(new THREE.BoxGeometry(12.5,.4,3),conc);
   walkway.position.set(side*11.2,8.45,zc+25.5);scene.add(walkway);
   const entrySign=signBoard('স্টেশন প্রবেশ','STATION ENTRY','#0e7a3d',5.6,1.9);
   entrySign.position.set(side*16.9,5.4,zc+25.5);entrySign.rotation.y=side>0?-Math.PI/2:Math.PI/2;scene.add(entrySign);
   colliders.push({x0:Math.min(side*17.1,side*22.1),x1:Math.max(side*17.1,side*22.1),z0:zc+23.7,z1:zc+27.3});
   const sp=new THREE.Mesh(new THREE.CylinderGeometry(.8,1,8.4,9),conc);
   sp.position.set(side*4.7,4.2,zc-16);scene.add(sp);
   circleColliders.push({x:side*4.7,z:zc-16,r:1.2});
  }
  const bridge=new THREE.Mesh(new THREE.BoxGeometry(13,.5,4),conc);
  bridge.position.set(0,12.9,zc);scene.add(bridge);
 }
 station(-70,'মেট্রো স্টেশন','METRO STATION');
 station(225,'মিরপুর ১০','MIRPUR 10 STATION');
 /* trains */
 const sideTex=canvasTex(512,128,(g,w,h)=>{g.fillStyle='#e8ecee';g.fillRect(0,0,w,h);
  g.fillStyle='#0e9e5e';g.fillRect(0,86,w,20);g.fillStyle='#c8102e';g.fillRect(0,106,w,8);
  g.fillStyle='#18303e';for(let x=18;x<w-50;x+=62)g.fillRect(x,26,46,44);
  g.fillStyle='#0e7a3d';g.font='bold 26px Arial';g.fillText('DHAKA METRO',18,24)},1,1);
 function makeTrain(trackX,dir,z0){const train=new THREE.Group();
  for(let i=0;i<4;i++){const coach=new THREE.Group();
   const body=new THREE.Mesh(new THREE.BoxGeometry(2.85,3.1,13.4),
    [new THREE.MeshStandardMaterial({map:sideTex,roughness:.35,metalness:.25}),
     new THREE.MeshStandardMaterial({map:sideTex,roughness:.35,metalness:.25}),
     mat(0xd4d9dc,.6),mat(0x555f66,.8),mat(0xe8ecee,.4,.2),mat(0xe8ecee,.4,.2)]);
   body.position.y=1.85;body.castShadow=true;coach.add(body);
   const nose=new THREE.Mesh(new THREE.BoxGeometry(2.7,2.2,.9),mat(0x0e9e5e,.4,.2));
   nose.position.set(0,1.55,dir>0?7.05:-7.05);coach.add(nose);
   const shield=new THREE.Mesh(new THREE.PlaneGeometry(2.2,1.1),
    new THREE.MeshStandardMaterial({color:0x18303e,roughness:.12,metalness:.4}));
   shield.position.set(0,2.35,dir>0?7.52:-7.52);if(dir<0)shield.rotation.y=Math.PI;coach.add(shield);
   coach.position.z=i*14.1*(dir>0?-1:1);train.add(coach)}
  train.position.set(trackX,9.25,z0);scene.add(train);
  metroTrains.push({group:train,dir,speed:21});
  return train}
 makeTrain(-1.4,-1,60);makeTrain(1.4,1,-150);
}
function updateMetro(dt){for(const t of metroTrains){
 t.group.position.z+=t.dir*t.speed*dt;
 if(t.group.position.z>330)t.group.position.z=-330;
 if(t.group.position.z<-330)t.group.position.z=330}}

/* ---------------- Mirpur zone (south): roundabout, stadium, zoo ---------------- */
{/* Mirpur 10 gol chottor roundabout island at (0,225) — metro station overhead */
 const island=new THREE.Mesh(new THREE.CylinderGeometry(9.5,9.5,.5,36),mat(0xc4c9cc,.95));
 island.position.set(0,.25,225);island.receiveShadow=true;scene.add(island);
 const grass=new THREE.Mesh(new THREE.CylinderGeometry(8.2,8.2,.56,36),
  new THREE.MeshStandardMaterial({map:grassTex,roughness:1}));
 grass.position.set(0,.28,225);grass.receiveShadow=true;scene.add(grass);
 const monument=new THREE.Mesh(new THREE.CylinderGeometry(.5,1.1,7.5,10),mat(0xe8e2d4,.8));
 monument.position.set(0,4.2,225);monument.castShadow=true;scene.add(monument);
 const disc=new THREE.Mesh(new THREE.CylinderGeometry(2.1,2.1,.35,24),mat(0x0e7a3d,.6));
 disc.position.set(0,8.1,225);scene.add(disc);
 const sign=signBoard('মিরপুর ১০','MIRPUR 10','#0e7a3d',8,2.5);
 sign.position.set(11.5,3.2,214);sign.rotation.y=-Math.PI/2.4;scene.add(sign);
 circleColliders.push({x:0,z:225,r:9.8});
 /* Sher-e-Bangla National Cricket Stadium exterior, west side */
 const stad=new THREE.Group();
 const bowl=new THREE.Mesh(new THREE.CylinderGeometry(30,33,15,36,1,true),
  new THREE.MeshStandardMaterial({color:0xd9dee2,roughness:.85,side:THREE.DoubleSide}));
 bowl.scale.set(1,1,.78);bowl.position.y=7.5;bowl.castShadow=true;stad.add(bowl);
 const rim=new THREE.Mesh(new THREE.TorusGeometry(30,1.1,8,40),mat(0x0e7a3d,.65));
 rim.rotation.x=Math.PI/2;rim.scale.set(1,.78,1);rim.position.y=15.2;stad.add(rim);
 const inner=new THREE.Mesh(new THREE.CircleGeometry(29,36),mat(0x4da653,1));
 inner.rotation.x=-Math.PI/2;inner.scale.set(1,.78,1);inner.position.y=9;stad.add(inner);
 for(let i=0;i<28;i++){const a=i/28*Math.PI*2;
  const col=new THREE.Mesh(new THREE.BoxGeometry(1.1,15,1.1),mat(0xb9c2c8,.85));
  col.position.set(Math.cos(a)*31.5,7.5,Math.sin(a)*24.6);col.castShadow=true;stad.add(col)}
 for(const [fx,fz] of[[-26,-20],[26,-20],[-26,20],[26,20]]){
  const pylon=new THREE.Mesh(new THREE.CylinderGeometry(.35,.55,26,8),mat(0x8a949a,.6,.5));
  pylon.position.set(fx,13,fz);pylon.castShadow=true;stad.add(pylon);
  const bank=new THREE.Mesh(new THREE.BoxGeometry(5.4,2.6,.5),
   new THREE.MeshStandardMaterial({color:0xf4f8ff,emissive:0xdfeaff,emissiveIntensity:.55}));
  bank.position.set(fx,26.6,fz);bank.lookAt(0,26.6,0);stad.add(bank)}
 const ssign=signBoard('শেরেবাংলা স্টেডিয়াম','SHER-E-BANGLA STADIUM','#0e7a3d',19,5.6);
 ssign.position.set(33.5,10,0);ssign.rotation.y=Math.PI/2;stad.add(ssign);
 stad.position.set(-58,0,228);scene.add(stad);mergeGroup(stad);
 colliders.push({x0:-92,x1:-25,z0:202,z1:254});
 /* Mirpur Zoo entrance gate, east side */
 const zoo=new THREE.Group();
 for(const sx of[-5.5,5.5]){const p=new THREE.Mesh(new THREE.BoxGeometry(1.6,7.5,1.6),mat(0x8a5a34,.9));
  p.position.set(sx,3.75,0);p.castShadow=true;zoo.add(p);
  const ball=new THREE.Mesh(new THREE.SphereGeometry(.85,12,9),mat(0xf2b134,.7));
  ball.position.set(sx,8,0);zoo.add(ball)}
 const arch=new THREE.Mesh(new THREE.BoxGeometry(13.5,2.4,1.2),mat(0x2e7a44,.8));
 arch.position.y=7.6;arch.castShadow=true;zoo.add(arch);
 const zsign=signBoard('মিরপুর চিড়িয়াখানা','DHAKA ZOO · MIRPUR','#2e7a44',12.5,3.6);
 zsign.position.set(0,7.6,-.75);zsign.rotation.y=Math.PI;zoo.add(zsign);
 const zsign2=zsign.clone();zsign2.position.z=.75;zsign2.rotation.y=0;zoo.add(zsign2);
 /* animal silhouettes on pillars (simple shapes) */
 const ele=new THREE.Group();
 const ebody=new THREE.Mesh(new THREE.SphereGeometry(1.15,12,9),mat(0x9aa4ae,.9));
 ebody.scale.set(1.25,.95,.8);ebody.position.y=1.5;ele.add(ebody);
 const ehead=new THREE.Mesh(new THREE.SphereGeometry(.68,12,9),mat(0x9aa4ae,.9));
 ehead.position.set(1.45,1.75,0);ele.add(ehead);
 const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.13,.2,1.3,7),mat(0x9aa4ae,.9));
 trunk.position.set(2,1.05,0);trunk.rotation.z=.35;ele.add(trunk);
 for(const [lx,lz] of[[-.8,-.45],[.8,-.45],[-.8,.45],[.8,.45]]){
  const leg=new THREE.Mesh(new THREE.CylinderGeometry(.24,.28,1.1,7),mat(0x8a949e,.9));
  leg.position.set(lx,.55,lz);ele.add(leg)}
 ele.position.set(9.5,0,1.5);zoo.add(ele);
 zoo.position.set(42,0,252);zoo.rotation.y=Math.PI;scene.add(zoo);mergeGroup(zoo);
 colliders.push({x0:35,x1:49,z0:249,z1:255});
 /* Pallabi / Mirpur 11 signs + bazaar row */
 const pal=signBoard('পল্লবী','PALLABI · MIRPUR 11','#5b3a9e',9,2.8);
 pal.position.set(21.8,4.6,196);pal.rotation.y=-Math.PI/2;scene.add(pal);
 const baz=signBoard('মিরপুর বাজার','MIRPUR BAZAR','#b03a2e',10,3);
 baz.position.set(21.8,4.8,232);baz.rotation.y=-Math.PI/2;scene.add(baz);
}
/* ---------------- Shahjalal Airport zone (north) ---------------- */
let takeoffPlane=null;
{const conc=mat(0xc9ced2,.92);
 /* terminal */
 const term=new THREE.Group();
 const main=new THREE.Mesh(new THREE.BoxGeometry(74,13,20),mat(0xe4e8ea,.75));
 main.position.y=6.5;main.castShadow=true;main.receiveShadow=true;term.add(main);
 const glassBand=new THREE.Mesh(new THREE.BoxGeometry(74.3,6.5,20.3),
  new THREE.MeshStandardMaterial({color:0x7fb8dc,roughness:.16,metalness:.35,envMapIntensity:1.1}));
 glassBand.position.y=6.8;term.add(glassBand);
 const roof=new THREE.Mesh(new THREE.BoxGeometry(79,1.1,24),mat(0x0e7a5e,.6,.2));
 roof.position.y=13.6;roof.castShadow=true;term.add(roof);
 for(let i=0;i<9;i++){const fin=new THREE.Mesh(new THREE.BoxGeometry(1.2,4.5,22),mat(0xd4d9dc,.8));
  fin.position.set(-32+i*8,15.6,0);term.add(fin)}
 const tsign=signBoard('হযরত শাহজালাল বিমানবন্দর','HAZRAT SHAHJALAL INTL AIRPORT','#0e5e7a',44,9);
 tsign.position.set(0,10.5,10.35);term.add(tsign);
 const canopy=new THREE.Mesh(new THREE.BoxGeometry(60,.5,7),mat(0x9aa4aa,.7,.3));
 canopy.position.set(0,4.6,13.5);canopy.castShadow=true;term.add(canopy);
 for(let i=0;i<8;i++){const col=new THREE.Mesh(new THREE.CylinderGeometry(.22,.22,4.6,8),conc);
  col.position.set(-26+i*7.4,2.3,16.6);term.add(col)}
 term.position.set(58,0,-246);scene.add(term);mergeGroup(term);
 colliders.push({x0:20,x1:96,z0:-257,z1:-235});
 /* control tower */
 const tower=new THREE.Group();
 const shaft=new THREE.Mesh(new THREE.CylinderGeometry(1.7,2.6,30,12),conc);
 shaft.position.y=15;shaft.castShadow=true;tower.add(shaft);
 const cab=new THREE.Mesh(new THREE.CylinderGeometry(4.2,3.2,3.6,12),
  new THREE.MeshStandardMaterial({color:0x2a4a5e,roughness:.14,metalness:.4,envMapIntensity:1.2}));
 cab.position.y=31.8;tower.add(cab);
 const troof=new THREE.Mesh(new THREE.CylinderGeometry(4.7,4.7,.7,12),mat(0x0e7a5e,.65));
 troof.position.y=34;tower.add(troof);
 const mast=new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,6,6),mat(0x666666,.6,.5));
 mast.position.y=37.2;tower.add(mast);
 tower.position.set(112,0,-232);scene.add(tower);mergeGroup(tower);
 circleColliders.push({x:112,z:-232,r:3.2});
 /* runway east, north-south */
 const rw=new THREE.Mesh(new THREE.PlaneGeometry(30,215),mat(0x363d44,.95));
 rw.rotation.x=-Math.PI/2;rw.position.set(158,.04,-168);rw.receiveShadow=true;scene.add(rw);
 for(let z=-268;z<-66;z+=14){const dash=new THREE.Mesh(new THREE.PlaneGeometry(.9,7),mat(0xf4f6f2,.85));
  dash.rotation.x=-Math.PI/2;dash.position.set(158,.08,z);scene.add(dash)}
 for(const ex of[144.2,171.8]){const edge=new THREE.Mesh(new THREE.PlaneGeometry(.55,215),mat(0xf2d13d,.85));
  edge.rotation.x=-Math.PI/2;edge.position.set(ex,.08,-168);scene.add(edge)}
 for(let i=0;i<6;i++){const th=new THREE.Mesh(new THREE.PlaneGeometry(2.2,11),mat(0xffffff,.85));
  th.rotation.x=-Math.PI/2;th.position.set(147.5+i*4.2,.08,-262);scene.add(th)}
 const rsign=signBoard('বিমানবন্দর','AIRPORT →','#0e5e7a',10,3);
 rsign.position.set(18.6,4.4,-196);rsign.rotation.y=-Math.PI/2;scene.add(rsign);
 /* apron + jet bridges */
 const apron=new THREE.Mesh(new THREE.PlaneGeometry(52,64),conc);
 apron.rotation.x=-Math.PI/2;apron.position.set(120,.035,-246);apron.receiveShadow=true;scene.add(apron);
 for(const jx of[88,104]){const jb=new THREE.Mesh(new THREE.BoxGeometry(14,3,3.4),mat(0xdde2e5,.8));
  jb.position.set(jx,4.6,-246);jb.castShadow=true;scene.add(jb)}
}
async function buildPlanes(){
 try{const g=await loadModel('plane');
  function planeMesh(scale){const inner=g.scene.clone(true);
   inner.traverse(o=>{if(o.isMesh){o.castShadow=true;
    if(o.material&&o.material.color){o.material=o.material.clone();
     o.material.color.lerp(new THREE.Color(0xf2f5f6),.35);o.material.envMapIntensity=.8}}});
   const wrap=fitLen(inner,34*scale);
   /* Biman-style green/red tail fin (colours only, no logo) */
   const fin=new THREE.Mesh(new THREE.BoxGeometry(.5,6.4*scale,5.2*scale),mat(0x0e7a3d,.5,.15));
   fin.position.set(0,7.6*scale,-14.6*scale);fin.rotation.x=-.32;wrap.add(fin);
   const disc=new THREE.Mesh(new THREE.CircleGeometry(1.7*scale,20),mat(0xc8102e,.55));
   disc.position.set(.28,8.1*scale,-15.2*scale);disc.rotation.y=Math.PI/2;wrap.add(disc);
   const disc2=disc.clone();disc2.position.x=-.28;disc2.rotation.y=-Math.PI/2;wrap.add(disc2);
   const stripe=new THREE.Mesh(new THREE.BoxGeometry(3.4*scale,1*scale,26*scale),mat(0x0e7a3d,.5,.15));
   stripe.position.set(0,2.6*scale,0);wrap.add(stripe);
   return wrap}
  const parked=planeMesh(1);parked.position.set(126,0,-246);parked.rotation.y=Math.PI/2;scene.add(parked);
  colliders.push({x0:108,x1:144,z0:-252,z1:-240});
  const parked2=planeMesh(.82);parked2.position.set(122,0,-208);parked2.rotation.y=Math.PI/2.3;scene.add(parked2);
  takeoffPlane=planeMesh(.92);takeoffPlane.position.set(158,0,-58);scene.add(takeoffPlane);
  console.log('planes placed');
 }catch(e){console.warn('plane failed',e)}}
let planeT=0;
function updatePlane(dt){if(!takeoffPlane)return;planeT=(planeT+dt)%34;const t=planeT;
 /* takeoff run north, climb, bank away, reset (loop) */
 if(t<11){const k=t/11;takeoffPlane.position.set(158,0,-58-k*k*185);
  takeoffPlane.rotation.set(0,Math.PI,0)}
 else if(t<19){const k=(t-11)/8;
  takeoffPlane.position.set(158-k*46,k*k*52,-243-k*130);
  takeoffPlane.rotation.set(-.34*(1-k*.6),Math.PI+k*.5,k*.42)}
 else if(t<27){const k=(t-19)/8;
  takeoffPlane.position.set(112-k*190,52+k*26,-373+k*60);
  takeoffPlane.rotation.set(-.08,Math.PI+.5+k*1.1,.3*(1-k))}
 else{takeoffPlane.position.set(158,0,-58);takeoffPlane.rotation.set(0,Math.PI,0)}}
/* ---------------- garage / workshop (repair) ---------------- */
const GARAGE={x:31,z:64};
{const g=new THREE.Group();
 const shed=new THREE.Mesh(new THREE.BoxGeometry(13,5.6,10),mat(0xe8e2d4,.88));
 shed.position.y=2.8;shed.castShadow=true;shed.receiveShadow=true;g.add(shed);
 const roof=new THREE.Mesh(new THREE.BoxGeometry(14,.5,11),mat(0xb03a2e,.75));
 roof.position.y=5.85;roof.castShadow=true;g.add(roof);
 const door=new THREE.Mesh(new THREE.PlaneGeometry(6.4,4.2),mat(0x2c343a,.9));
 door.position.set(-6.53,2.1,0);door.rotation.y=-Math.PI/2;g.add(door);
 const sign=signBoard('ওয়ার্কশপ','GARAGE · REPAIR [R]','#b03a2e',10,3);
 sign.position.set(-6.6,4.9,0);sign.rotation.y=-Math.PI/2;g.add(sign);
 for(let i=0;i<4;i++){const tyre=new THREE.Mesh(new THREE.TorusGeometry(.42,.17,9,18),mat(0x22262a,.95));
  tyre.position.set(-7.4,.45,-3.4+i*.95);tyre.rotation.y=Math.PI/2;g.add(tyre)}
 g.position.set(GARAGE.x,0,GARAGE.z);scene.add(g);mergeGroup(g);
 colliders.push({x0:GARAGE.x-6.5,x1:GARAGE.x+6.5,z0:GARAGE.z-5,z1:GARAGE.z+5});
 const ring=new THREE.Mesh(new THREE.TorusGeometry(4.6,.14,8,36),
  new THREE.MeshStandardMaterial({color:0x2ee66b,emissive:0x0e7a3d,emissiveIntensity:.6}));
 ring.rotation.x=Math.PI/2;ring.position.set(GARAGE.x-11,.16,GARAGE.z);scene.add(ring);
 GARAGE.ringX=GARAGE.x-11;GARAGE.ringZ=GARAGE.z;
}
/* ---------------- broken roads: potholes + wet reflective patches ---------------- */
const potholes=[];
{const potMat=new THREE.MeshStandardMaterial({color:0x23272c,roughness:1});
 const rimMat=new THREE.MeshStandardMaterial({color:0x5a5148,roughness:1});
 const spots=[];
 for(let i=0;i<34;i++)spots.push([pick([-11,-7.4,-3.8,3.8,7.4,11,88.2,95.8]),-255+rnd()*510]);
 for(let i=0;i<12;i++)spots.push([24+rnd()*160,pick([-150,0,150])+(rnd()-.5)*9]);
 const rimG=new THREE.CircleGeometry(1.35,14);rimG.rotateX(-Math.PI/2);
 const holeG=new THREE.CircleGeometry(1,14);holeG.rotateX(-Math.PI/2);
 const rims=new THREE.InstancedMesh(rimG,rimMat,spots.length);
 const holes=new THREE.InstancedMesh(holeG,potMat,spots.length);
 const m4=new THREE.Matrix4(),q=new THREE.Quaternion(),v=new THREE.Vector3(),sc=new THREE.Vector3();
 spots.forEach(([x,z],i)=>{const r=.38+rnd()*.5;
  v.set(x,.062,z);sc.set(r,1,r*.72);m4.compose(v,q,sc);rims.setMatrixAt(i,m4);
  v.set(x,.07,z);m4.compose(v,q,sc);holes.setMatrixAt(i,m4);
  potholes.push({x,z,r})});
 scene.add(rims,holes);
 /* wet-look reflective patches (envmap specular) */
 const wetMat=new THREE.MeshStandardMaterial({color:0x2c343c,roughness:.08,metalness:.25,
  envMapIntensity:1.5,transparent:true,opacity:.5});
 window.__wetMat=wetMat;
 const wetG=new THREE.PlaneGeometry(1,1);wetG.rotateX(-Math.PI/2);
 const wets=new THREE.InstancedMesh(wetG,wetMat,26);
 {const m4=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),
   v=new THREE.Vector3(),sc=new THREE.Vector3();
  for(let i=0;i<26;i++){e.set(0,rnd()*.5,0);q.setFromEuler(e);
   v.set(pick([-8,-4,4,8,90,94])+(rnd()-.5)*3,.058,-250+rnd()*500);
   sc.set(3+rnd()*6,1,5+rnd()*11);m4.compose(v,q,sc);wets.setMatrixAt(i,m4)}}
 wets.receiveShadow=true;scene.add(wets);
}

/* ---------------- cars ---------------- */
const CAR_COLOURS=[0xffffff,0xd83a2e,0x2e6fd8,0xf2b81d,0x2ea85e,0xf26a1d,0x18b8c8,0xe85a9a,0x3a4a5a,0xc8ccd2,0x7a2e2e,0x22303c];
/* ---------------- tall new skyline: Gulshan/Banani/Motijheel towers ---------------- */
{
 const winTex=(base,glass,lit)=>canvasTex(256,512,(g,w,h)=>{
  g.fillStyle=base;g.fillRect(0,0,w,h);
  for(let y=14;y<h-16;y+=26)for(let x=12;x<w-14;x+=30){
   g.fillStyle=Math.random()<lit?'#ffd98a':glass;
   g.globalAlpha=.75+Math.random()*.25;g.fillRect(x,y,20,16)}
  g.globalAlpha=1},1,1);
 const towerMats=[
  new THREE.MeshStandardMaterial({map:winTex('#9fc6d8','#2a5a74',.16),roughness:.16,metalness:.42,envMapIntensity:1.35}),
  new THREE.MeshStandardMaterial({map:winTex('#c8d4da','#33566a',.2),roughness:.2,metalness:.38,envMapIntensity:1.25}),
  new THREE.MeshStandardMaterial({map:winTex('#7fb2c4','#1e4258',.13),roughness:.14,metalness:.45,envMapIntensity:1.45}),
  new THREE.MeshStandardMaterial({map:winTex('#d8cbb2','#4a5a62',.24),roughness:.34,metalness:.25,envMapIntensity:.95})];
 const skyline=new THREE.Group();let helipadDone=false;
 function tower(x,z,w,d,h,mi){
  const body=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),towerMats[mi%towerMats.length]);
  body.position.set(x,h/2,z);body.castShadow=true;body.receiveShadow=true;skyline.add(body);
  const crown=new THREE.Mesh(new THREE.BoxGeometry(w*.72,2.2,d*.72),mat(0xe8ecee,.7));
  crown.position.set(x,h+1.1,z);skyline.add(crown);
  const tank=new THREE.Mesh(new THREE.CylinderGeometry(1.5,1.5,2.4,10),mat(0x3a3f44,.8));
  tank.position.set(x+w*.24,h+3.4,z-d*.2);skyline.add(tank);
  for(let i=0;i<3;i++){const ac=new THREE.Mesh(new THREE.BoxGeometry(1.8,1,1.2),mat(0xb9c2c8,.7,.4));
   ac.position.set(x-w*.26+i*2.2,h+2.7,z+d*.22);skyline.add(ac)}
  if(!helipadDone&&h>92){helipadDone=true;
   const pad=new THREE.Mesh(new THREE.CircleGeometry(6.4,26),mat(0x2c343a,.9));
   pad.rotation.x=-Math.PI/2;pad.position.set(x,h+2.26,z);skyline.add(pad);
   const ring=new THREE.Mesh(new THREE.TorusGeometry(5.2,.16,6,30),mat(0xffd23e,.7));
   ring.rotation.x=Math.PI/2;ring.position.set(x,h+2.32,z);skyline.add(ring);
   const hSign=signBoard('হেলিপ্যাড','HELIPAD','#22303c',7,2.2);
   hSign.position.set(x,h-4,z-d/2-.3);hSign.rotation.y=Math.PI;skyline.add(hSign)}
  const podium=new THREE.Mesh(new THREE.BoxGeometry(w+3,5.5,d+3),mat(0xe9e2d2,.9));
  podium.position.set(x,2.75,z);podium.castShadow=true;skyline.add(podium);
  colliders.push({x0:x-w/2-1,x1:x+w/2+1,z0:z-d/2-1,z1:z+d/2+1})}
 /* east skyline wall (visible from spawn/lake/heli) */
 for(let i=0;i<11;i++){const z=-238+i*47+(rnd()-.5)*10;
  tower(196+(i%2)*17,z,24+rnd()*7,24+rnd()*7,58+rnd()*52,i)}
 /* Motijheel cluster south-east */
 for(let i=0;i<7;i++)tower(150+(i%3)*27,128+Math.floor(i/3)*44+(rnd()-.5)*8,
  23+rnd()*6,23+rnd()*6,52+rnd()*46,i+1);
 /* Banani cluster north-east of avenue */
 for(let i=0;i<6;i++)tower(146+(i%3)*28,-168+Math.floor(i/3)*46+(rnd()-.5)*8,
  23+rnd()*6,23+rnd()*6,56+rnd()*50,i+2);
 scene.add(skyline);mergeGroup(skyline);
}

/* ---------------- Buriganga river, port, ship, Saint Martin island ---------------- */
const riverBoats=[];let riverShip=null;
{
 const river=new THREE.Mesh(new THREE.PlaneGeometry(360,46,32,8),sea.material);
 river.rotation.x=-Math.PI/2;river.position.set(30,-0.22,311);scene.add(river);
 const seaSouth=new THREE.Mesh(new THREE.PlaneGeometry(420,190,32,16),sea.material);
 seaSouth.rotation.x=-Math.PI/2;seaSouth.position.set(10,-0.24,428);scene.add(seaSouth);
 /* south bank strip + north ghat */
 groundPlane(360,10,30,288,new THREE.MeshStandardMaterial({map:grassTex,roughness:1}),0.01);
 groundPlane(360,7,30,335.5,new THREE.MeshStandardMaterial({map:sandTex,roughness:1}),0.01);
 /* bridge over river on boulevard line */
 const deckM=mat(0x9aa4aa,.85);
 for(let i=0;i<10;i++){const z=288.5+i*5,y=2.2*Math.sin(Math.PI*(z-286)/50);
  const seg=new THREE.Mesh(new THREE.BoxGeometry(24,.7,5.4),deckM);
  seg.position.set(0,y-.35,z);seg.castShadow=true;seg.receiveShadow=true;scene.add(seg);
  const road=new THREE.Mesh(new THREE.PlaneGeometry(22,5.4),
   new THREE.MeshStandardMaterial({map:asphaltTex,roughness:.94}));
  road.rotation.x=-Math.PI/2;road.position.set(0,y+.02,z);scene.add(road);
  for(const sx of[-11.6,11.6]){const rail=new THREE.Mesh(new THREE.BoxGeometry(.35,1,5.4),mat(0x0e7a5e,.6,.3));
   rail.position.set(sx,y+.5,z);scene.add(rail)}}
 for(const pz of[298,311,324])for(const px of[-8,8]){
  const pier=new THREE.Mesh(new THREE.CylinderGeometry(1.4,1.7,4.5,10),deckM);
  pier.position.set(px,.4,pz);scene.add(pier)}
 const bSign=signBoard('বুড়িগঙ্গা সেতু','BURIGANGA BRIDGE','#0e5e8e',10,3);
 bSign.position.set(15,5.4,290);bSign.rotation.y=-.5;scene.add(bSign);
 /* Sadarghat-style port: ghat steps, terminal shed, sign */
 const ghat=new THREE.Group();
 for(let i=0;i<5;i++){const st=new THREE.Mesh(new THREE.BoxGeometry(34,.4,1.6),mat(0xb9bfc4,.9));
  st.position.set(0,.5-i*.32,6+i*1.5);ghat.add(st)}
 const shed=new THREE.Mesh(new THREE.BoxGeometry(30,5.5,9),mat(0xe8e2d2,.9));
 shed.position.set(0,2.75,0);shed.castShadow=true;ghat.add(shed);
 const shedRoof=new THREE.Mesh(new THREE.BoxGeometry(32,.4,11),mat(0x0e7a9e,.6,.25));
 shedRoof.position.set(0,5.8,0);ghat.add(shedRoof);
 const pSign=signBoard('সদরঘাট লঞ্চ টার্মিনাল','SADARGHAT RIVER PORT','#0e5e8e',15,4.2);
 pSign.position.set(0,4.4,-4.8);pSign.rotation.y=Math.PI;ghat.add(pSign);
 ghat.position.set(34,0,286);scene.add(ghat);mergeGroup(ghat);
 colliders.push({x0:19,x1:49,z0:281,z1:291});
 /* jahaj: big river launch moving along the river */
 function launchMesh(scale,colour){const g=new THREE.Group();
  const hull=new THREE.Mesh(new THREE.BoxGeometry(7,2.2,30),mat(colour,.55,.25));
  hull.position.y=1.1;hull.castShadow=true;g.add(hull);
  const bow=new THREE.Mesh(new THREE.CylinderGeometry(3.5,1.2,2.2,3),mat(colour,.55,.25));
  bow.rotation.y=Math.PI;bow.position.set(0,1.1,17.5);g.add(bow);
  for(let d=0;d<3;d++){const deck=new THREE.Mesh(new THREE.BoxGeometry(6.2-d*.7,2.1,24-d*3),
    mat(0xf2f0e6,.8));deck.position.set(0,3.2+d*2.1,-1);deck.castShadow=true;g.add(deck);
   const winBand=new THREE.Mesh(new THREE.BoxGeometry(6.3-d*.7,.8,23-d*3),
    new THREE.MeshStandardMaterial({color:0x2a4a5e,roughness:.2,metalness:.3,envMapIntensity:1.1}));
   winBand.position.set(0,3.6+d*2.1,-1);g.add(winBand)}
  const funnel=new THREE.Mesh(new THREE.CylinderGeometry(.8,.95,3.4,10),mat(0xc8102e,.6));
  funnel.position.set(0,10.6,-7);g.add(funnel);
  const mast=new THREE.Mesh(new THREE.CylinderGeometry(.09,.12,6,6),mat(0x5a666e,.5,.5));
  mast.position.set(0,9,10);g.add(mast);
  const nm=signBoard('বুড়িগঙ্গা','MV PORAG','#0e5e8e',8,2.4);
  nm.position.set(3.56,2.6,2);nm.rotation.y=Math.PI/2;g.add(nm);
  const nm2=nm.clone();nm2.position.x=-3.56;nm2.rotation.y=-Math.PI/2;g.add(nm2);
  g.scale.setScalar(scale);return g}
 riverShip=launchMesh(1,0x0e6e8e);
 riverShip.position.set(-60,0,320);riverShip.rotation.y=Math.PI/2;scene.add(riverShip);
 for(let i=0;i<3;i++){const b=launchMesh(.42,pick([0xe83a6e,0x2e9e5e,0xf28c1d]));
  b.position.set(-40+i*55,0,303+(i%2)*7);b.rotation.y=i%2?-Math.PI/2:Math.PI/2;
  scene.add(b);riverBoats.push({mesh:b,dir:i%2?-1:1,speed:2.2+i*.7,z:b.position.z})}
 /* Saint Martin island */
 const isl=new THREE.Group();
 const sand=new THREE.Mesh(new THREE.CircleGeometry(58,40),
  new THREE.MeshStandardMaterial({map:sandTex,roughness:1}));
 sand.rotation.x=-Math.PI/2;sand.position.y=.14;sand.receiveShadow=true;isl.add(sand);
 const grass=new THREE.Mesh(new THREE.CircleGeometry(42,36),
  new THREE.MeshStandardMaterial({map:grassTex,roughness:1}));
 grass.rotation.x=-Math.PI/2;grass.position.y=.3;grass.receiveShadow=true;isl.add(grass);
 for(let i=0;i<26;i++){const a=rnd()*6.28,r=14+rnd()*34;
  const rock=new THREE.Mesh(new THREE.DodecahedronGeometry(.7+rnd()*1.5,0),
   mat(pick([0x8a7a68,0x9a8a76,0x7a6a58]),1));
  rock.position.set(Math.cos(a)*r,.3,Math.sin(a)*r);rock.rotation.set(rnd()*3,rnd()*3,rnd()*3);
  rock.castShadow=true;isl.add(rock)}
 for(let i=0;i<9;i++){const a=i/9*6.28+.3,hx=Math.cos(a)*26,hz=Math.sin(a)*26;
  const hut=new THREE.Mesh(new THREE.BoxGeometry(5,3,4.4),mat(pick([0xf2e4c2,0xd8ecf2,0xf2d2c2]),.9));
  hut.position.set(hx,1.8,hz);hut.rotation.y=-a;hut.castShadow=true;isl.add(hut);
  const roof=new THREE.Mesh(new THREE.ConeGeometry(4.1,1.9,4),mat(0xa9743e,.95));
  roof.position.set(hx,4.25,hz);roof.rotation.y=-a+Math.PI/4;isl.add(roof)}
 const shopSigns=[['নারকেল','COCONUT'],['চা স্টল','TEA'],['সি ফুড','SEA FOOD'],['হোটেল','HOTEL']];
 shopSigns.forEach(([bn,en],i)=>{const a=.6+i*1.35;
  const sg=signBoard(bn,en,pick(['#0e7a5e','#c84a1d','#0e5e8e','#a81d5e']),5.4,1.9);
  sg.position.set(Math.cos(a)*31,3.1,Math.sin(a)*31);sg.rotation.y=-a+Math.PI/2;isl.add(sg)});
 const islSign=signBoard('সেন্ট মার্টিন','SAINT MARTIN ISLAND','#0e7a9e',13,4);
 islSign.position.set(0,4.6,-46);islSign.rotation.y=Math.PI;isl.add(islSign);
 for(const sx of[-5,5]){const p=new THREE.Mesh(new THREE.CylinderGeometry(.14,.18,4.6,7),mat(0x5a666e,.55,.5));
  p.position.set(sx,2.3,-46);isl.add(p)}
 isl.position.set(0,0,438);scene.add(isl);mergeGroup(isl);
}

/* ---------------- Army cantonment + Police station + Bank ---------------- */
const POLICE_STATION={x:122,z:64},ARMY_BASE={x:150,z:-60},BANK={x:34,z:-34};
{
 /* army compound */
 const army=new THREE.Group();
 const wallM=mat(0xcac2a8,.95);
 for(const [w,d,x,z] of[[64,1,0,-30],[64,1,0,30],[1,60,-32,0],[1,60,32,0]]){
  if(z===0&&x<0)continue;
  const wall=new THREE.Mesh(new THREE.BoxGeometry(w,3.2,d),wallM);
  wall.position.set(x,1.6,z);wall.castShadow=true;army.add(wall)}
 for(const gz of[-16,16]){const wall=new THREE.Mesh(new THREE.BoxGeometry(1,3.2,28),wallM);
  wall.position.set(-32,1.6,gz>0?16:-16);army.add(wall)}
 for(const gz of[-3.4,3.4]){const post=new THREE.Mesh(new THREE.BoxGeometry(1.6,5.6,1.6),mat(0x4a5e3a,.9));
  post.position.set(-32,2.8,gz);post.castShadow=true;army.add(post)}
 const arch=new THREE.Mesh(new THREE.BoxGeometry(1.4,1.5,9),mat(0x4a5e3a,.85));
 arch.position.set(-32,5.9,0);army.add(arch);
 const aSign=signBoard('ঢাকা সেনানিবাস','DHAKA CANTONMENT','#33502a',10.5,3.2);
 aSign.position.set(-32.9,5.9,0);aSign.rotation.y=-Math.PI/2;army.add(aSign);
 for(let i=0;i<4;i++){const bar=new THREE.Mesh(new THREE.BoxGeometry(20,6,9),mat(0xd8d2ba,.95));
  bar.position.set(-8+(i%2)*26,3,-16+Math.floor(i/2)*30);bar.castShadow=true;army.add(bar);
  const rf=new THREE.Mesh(new THREE.BoxGeometry(21,.5,10),mat(0x5e6e4a,.9));
  rf.position.set(bar.position.x,6.25,bar.position.z);army.add(rf)}
 const flagPole=new THREE.Mesh(new THREE.CylinderGeometry(.09,.13,15,8),mat(0xb9c2c8,.4,.7));
 flagPole.position.set(-22,7.5,0);army.add(flagPole);
 const flagTex=canvasTex(256,160,(g,w,h)=>{g.fillStyle='#006a4e';g.fillRect(0,0,w,h);
  g.fillStyle='#f42a41';g.beginPath();g.arc(w*.45,h/2,h*.32,0,7);g.fill()},1,1);
 const flag=new THREE.Mesh(new THREE.PlaneGeometry(4.6,2.8),
  new THREE.MeshStandardMaterial({map:flagTex,side:THREE.DoubleSide,roughness:.9}));
 flag.position.set(-19.6,13.4,0);army.add(flag);
 army.position.set(ARMY_BASE.x,0,ARMY_BASE.z);scene.add(army);mergeGroup(army);
 colliders.push({x0:ARMY_BASE.x-32,x1:ARMY_BASE.x+32,z0:ARMY_BASE.z-30,z1:ARMY_BASE.z-29});
 colliders.push({x0:ARMY_BASE.x-32,x1:ARMY_BASE.x+32,z0:ARMY_BASE.z+29,z1:ARMY_BASE.z+30});
 colliders.push({x0:ARMY_BASE.x+31,x1:ARMY_BASE.x+32,z0:ARMY_BASE.z-30,z1:ARMY_BASE.z+30});
 colliders.push({x0:ARMY_BASE.x-33,x1:ARMY_BASE.x-31,z0:ARMY_BASE.z-30,z1:ARMY_BASE.z-3});
 colliders.push({x0:ARMY_BASE.x-33,x1:ARMY_BASE.x-31,z0:ARMY_BASE.z+3,z1:ARMY_BASE.z+30});
 /* police station */
 const pol=new THREE.Group();
 const pBody=new THREE.Mesh(new THREE.BoxGeometry(22,9,16),mat(0xe9edf0,.9));
 pBody.position.y=4.5;pBody.castShadow=true;pBody.receiveShadow=true;pol.add(pBody);
 const pStripe=new THREE.Mesh(new THREE.BoxGeometry(22.2,1.6,16.2),mat(0x14406e,.7));
 pStripe.position.y=6.4;pol.add(pStripe);
 const pRoof=new THREE.Mesh(new THREE.BoxGeometry(23,.5,17),mat(0x14406e,.8));
 pRoof.position.y=9.25;pol.add(pRoof);
 const pGlass=new THREE.Mesh(new THREE.BoxGeometry(22.15,2.2,16.15),
  new THREE.MeshStandardMaterial({color:0x7fc4de,roughness:.15,metalness:.3,envMapIntensity:1.2}));
 pGlass.position.y=3.4;pol.add(pGlass);
 const pSign=signBoard('থানা','POLICE STATION','#14406e',13,4);
 pSign.position.set(-11.2,7.6,0);pSign.rotation.y=-Math.PI/2;pol.add(pSign);
 pol.position.set(POLICE_STATION.x,0,POLICE_STATION.z);scene.add(pol);mergeGroup(pol);
 colliders.push({x0:POLICE_STATION.x-11,x1:POLICE_STATION.x+11,
  z0:POLICE_STATION.z-8,z1:POLICE_STATION.z+8});
 /* bank — enterable: open glass front with door gap, counters, ATM */
 const bank=new THREE.Group();
 const floor=new THREE.Mesh(new THREE.BoxGeometry(20,.25,15),mat(0xd8dee2,.6));
 floor.position.y=.12;floor.receiveShadow=true;bank.add(floor);
 const back=new THREE.Mesh(new THREE.BoxGeometry(20,7.5,.6),mat(0xe4ead8,.9));
 back.position.set(0,3.75,7.2);back.castShadow=true;bank.add(back);
 for(const sx of[-9.7,9.7]){const sideW=new THREE.Mesh(new THREE.BoxGeometry(.6,7.5,15),mat(0xe4ead8,.9));
  sideW.position.set(sx,3.75,0);bank.add(sideW)}
 const roofB=new THREE.Mesh(new THREE.BoxGeometry(21,.6,16),mat(0x0e6e4e,.7));
 roofB.position.y=7.8;roofB.castShadow=true;bank.add(roofB);
 const glassM=new THREE.MeshStandardMaterial({color:0x9fd8e8,roughness:.12,metalness:.3,
  envMapIntensity:1.3,transparent:true,opacity:.55});
 for(const gx of[-6.4,6.4]){const gl=new THREE.Mesh(new THREE.BoxGeometry(7,5.4,.25),glassM);
  gl.position.set(gx,2.7,-7.2);bank.add(gl)}
 const header=new THREE.Mesh(new THREE.BoxGeometry(20,2.1,.5),mat(0x0e6e4e,.7));
 header.position.set(0,6.45,-7.2);bank.add(header);
 const bSign=signBoard('পোরাগ ব্যাংক','PORAG BANK','#0e6e4e',12,3.4);
 bSign.position.set(0,6.45,-7.55);bSign.rotation.y=Math.PI;bank.add(bSign);
 for(let i=0;i<3;i++){const counter=new THREE.Mesh(new THREE.BoxGeometry(4.4,1.25,1.1),mat(0x8a6a42,.8));
  counter.position.set(-5.6+i*5.6,.85,4.6);counter.castShadow=true;bank.add(counter);
  const cTop=new THREE.Mesh(new THREE.BoxGeometry(4.6,.14,1.3),mat(0xf2f0e6,.5));
  cTop.position.set(-5.6+i*5.6,1.54,4.6);bank.add(cTop)}
 const atm=new THREE.Mesh(new THREE.BoxGeometry(1.1,1.9,.7),mat(0x2a4a5e,.5,.4));
 atm.position.set(-8.6,1.2,-5.6);bank.add(atm);
 const atmScr=new THREE.Mesh(new THREE.PlaneGeometry(.75,.6),
  new THREE.MeshStandardMaterial({color:0x66d8f2,emissive:0x1a7a9e,emissiveIntensity:.8}));
 atmScr.position.set(-8.6,1.45,-5.22);atmScr.rotation.y=Math.PI;bank.add(atmScr);
 const atmSign=signBoard('এটিএম','ATM','#14406e',2.2,1.1);
 atmSign.position.set(-8.6,2.6,-5.5);atmSign.rotation.y=Math.PI;bank.add(atmSign);
 bank.position.set(BANK.x,0,BANK.z);bank.rotation.y=Math.PI/2;scene.add(bank);mergeGroup(bank);
 /* colliders in world space (bank rotated -90deg: local +z -> world -x) */
 colliders.push({x0:BANK.x+6.6,x1:BANK.x+7.8,z0:BANK.z-10,z1:BANK.z+10});
 colliders.push({x0:BANK.x-7.8,x1:BANK.x+7.8,z0:BANK.z+9.4,z1:BANK.z+10.4});
 colliders.push({x0:BANK.x-7.8,x1:BANK.x+7.8,z0:BANK.z-10.4,z1:BANK.z-9.4});
 colliders.push({x0:BANK.x-7.8,x1:BANK.x-6.9,z0:BANK.z-10,z1:BANK.z-3});
 colliders.push({x0:BANK.x-7.8,x1:BANK.x-6.9,z0:BANK.z+3,z1:BANK.z+10});
}
function updateRiver(dt){
 if(riverShip){riverShip.position.x+=dt*3.4;
  riverShip.position.y=Math.sin(performance.now()*.0007)*.14;
  if(riverShip.position.x>190)riverShip.position.x=-110}
 for(const b of riverBoats){b.mesh.position.x+=b.dir*b.speed*dt;
  b.mesh.position.y=Math.sin(performance.now()*.001+b.z)*.1;
  if(b.mesh.position.x>185)b.mesh.position.x=-105;
  if(b.mesh.position.x<-105)b.mesh.position.x=185}
}

const cars=[]; // drivable parked
const traffic=[]; // moving AI
async function carMesh(kind,tint){const g=await loadModel(kind);const inner=g.scene.clone(true);
 inner.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;
  if(o.material&&o.material.color){o.material=o.material.clone();
   o.material.color.lerp(new THREE.Color(tint),.45);
   o.material.roughness=Math.min(o.material.roughness??.6,.38);
   o.material.metalness=Math.max(o.material.metalness??0,.28);
   o.material.envMapIntensity=1.05}}});
 return fitLen(inner,kind==='pickup'?5.1:4.6,'z',kind)}
function ensureDoors(car){if(car.doors||car.noDoor)return;car.doors={};
 const col=new THREE.Color(car.tint).lerp(new THREE.Color(0x8a9296),.3);
 for(const side of[-1,1]){const hinge=new THREE.Group();hinge.position.set(side*.94,.16,.9);
  const panel=new THREE.Mesh(new THREE.BoxGeometry(.07,1.0,1.5),mat(col.getHex(),.42,.35));
  panel.position.set(0,.5,-.75);panel.castShadow=true;
  const win=new THREE.Mesh(new THREE.BoxGeometry(.08,.48,1.3),
   new THREE.MeshStandardMaterial({color:0x9fd3e8,roughness:.15,metalness:.3}));
  win.position.set(0,1.16,-.75);
  hinge.add(panel,win);car.mesh.add(hinge);car.doors[side]=hinge}}
async function makeCar(kind,x,z,heading,opts={}){
 const tint=opts.tint??pick(CAR_COLOURS);
 const mesh=await carMesh(kind,tint);
 mesh.position.set(x,0.03,z);mesh.rotation.y=heading;scene.add(mesh);
 const car={kind,mesh,tint,x,z,heading,speed:0,maxSpeed:kind==='sports'?42:33,
  accel:kind==='sports'?20:14,name:opts.name||'City Car',doors:null,doorT:0,y:0,
  traffic:!!opts.traffic,lane:opts.lane||null,dir:opts.dir||1,cruise:opts.cruise||11,damage:0,pedalPhase:0,
  police:!!opts.police};
 if(opts.driver){const drv=personFigure(pick([0x2e7fd8,0xe84a4a,0x2e9e5e,0xf2c81d,0xf2f2f2]),0x2c343a);
  drv.position.set(-.38,.32,.15);drv.scale.setScalar(.94);mesh.add(drv);car.driverFig=drv}
 if(opts.police){const bar=new THREE.Mesh(new THREE.BoxGeometry(1.5,.22,.5),mat(0x22303c,.5,.4));
  bar.position.set(0,1.62,-.1);mesh.add(bar);
  car.lightBar=[];
  for(const [lx,lc] of[[-.4,0xe83a2e],[.4,0x2e6fd8]]){
   const lamp=new THREE.Mesh(new THREE.BoxGeometry(.62,.2,.44),
    new THREE.MeshStandardMaterial({color:lc,emissive:lc,emissiveIntensity:.4,roughness:.3}));
   lamp.position.set(lx,1.8,-.1);mesh.add(lamp);car.lightBar.push(lamp.material)}}
 if(car.traffic)traffic.push(car);else cars.push(car);
 return car}

/* ---------------- Dhaka vehicles: rickshaw / CNG / bus / motorcycle ----------------
   Shaped procedural models (no GLB exists for these in our asset set). Front = +Z. */
function wheelMesh(r,w=.16){const g=new THREE.Group();
 const tyre=new THREE.Mesh(new THREE.TorusGeometry(r,r*.32,9,20),mat(0x22262a,.95));
 tyre.castShadow=true;g.add(tyre);
 const hub=new THREE.Mesh(new THREE.CylinderGeometry(r*.34,r*.34,w,10),mat(0xb9c2c8,.4,.7));
 hub.rotation.z=Math.PI/2;g.add(hub);
 for(let i=0;i<3;i++){const spoke=new THREE.Mesh(new THREE.BoxGeometry(w*.7,r*1.8,.045),mat(0x9aa4aa,.45,.6));
  spoke.rotation.x=i*Math.PI/3;g.add(spoke)}
 g.rotation.y=Math.PI/2;return g}
function personFigure(shirt,pants,skin=0x8a5a3a){const g=new THREE.Group();
 const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.21,.42,4,10),mat(shirt,.9));
 torso.position.y=1.08;torso.castShadow=true;g.add(torso);
 const head=new THREE.Mesh(new THREE.SphereGeometry(.17,12,10),mat(skin,.75));
 head.position.y=1.62;g.add(head);
 const hair=new THREE.Mesh(new THREE.SphereGeometry(.175,12,8,0,Math.PI*2,0,1.5),mat(0x181410,.95));
 hair.position.y=1.65;g.add(hair);
 g.userData.pants=pants;return g}
function limb(r,len,color){const m=new THREE.Mesh(new THREE.CapsuleGeometry(r,len,3,8),mat(color,.9));
 m.position.y=-len/2;const pivot=new THREE.Group();pivot.add(m);return pivot}
const RICKSHAW_ART=['#e83a6e','#f28c1d','#12a5a0','#7a3ae8','#e8c81d','#2e9e5e'];
function rickshawMesh(){const g=new THREE.Group();const art=pick(RICKSHAW_ART);
 const frame=mat(0x2e6e8e,.5,.5);
 /* wheels: front 1, rear 2 */
 const wf=wheelMesh(.42,.07);wf.position.set(0,.42,1.12);g.add(wf);
 for(const sx of[-.66,.66]){const w=wheelMesh(.46,.07);w.position.set(sx,.46,-.78);g.add(w);
  const guard=new THREE.Mesh(new THREE.TorusGeometry(.54,.06,7,14,Math.PI),mat(new THREE.Color(art).getHex(),.7));
  guard.position.set(sx,.46,-.78);guard.rotation.y=Math.PI/2;g.add(guard)}
 /* frame tubes */
 const tube=(x1,y1,z1,x2,y2,z2)=>{const d=new THREE.Vector3(x2-x1,y2-y1,z2-z1);
  const m=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,d.length(),6),frame);
  m.position.set((x1+x2)/2,(y1+y2)/2,(z1+z2)/2);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());g.add(m)};
 tube(0,.42,1.12,0,1.02,.78);tube(0,1.02,.78,0,.55,.28);tube(0,.55,.28,0,.42,1.12);
 tube(0,.55,.28,-.66,.46,-.78);tube(0,.55,.28,.66,.46,-.78);
 tube(-.66,.46,-.78,.66,.46,-.78);
 const bar=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,.78,6),frame);
 bar.rotation.z=Math.PI/2;bar.position.set(0,1.06,.76);g.add(bar);
 const saddle=new THREE.Mesh(new THREE.BoxGeometry(.34,.09,.4),mat(0x5a3a22,.9));
 saddle.position.set(0,.98,.3);g.add(saddle);
 /* passenger bench + painted back + canopy */
 const bench=new THREE.Mesh(new THREE.BoxGeometry(1.35,.16,.62),mat(new THREE.Color(art).getHex(),.8));
 bench.position.set(0,.92,-.78);bench.castShadow=true;g.add(bench);
 const backTex=(()=>{const c=document.createElement('canvas');c.width=256;c.height=192;
  const ctx=c.getContext('2d');ctx.fillStyle=art;ctx.fillRect(0,0,256,192);
  ctx.fillStyle='#ffd23e';ctx.beginPath();ctx.arc(128,86,52,0,7);ctx.fill();
  ctx.fillStyle='#e83a2e';ctx.beginPath();ctx.arc(128,86,36,0,7);ctx.fill();
  ctx.fillStyle='#ffffff';ctx.font='bold 44px "Noto Sans Bengali",Arial';ctx.textAlign='center';
  ctx.fillText('ঢাকা',128,102);
  ctx.fillStyle='#12a5a0';for(let i=0;i<8;i++){ctx.beginPath();
   ctx.arc(24+i*30,168,11,0,7);ctx.fill()}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t})();
 const back=new THREE.Mesh(new THREE.BoxGeometry(1.4,1.05,.09),
  [mat(0x8a5a34,.9),mat(0x8a5a34,.9),mat(0x8a5a34,.9),mat(0x8a5a34,.9),
   mat(0x8a5a34,.9),new THREE.MeshStandardMaterial({map:backTex,roughness:.8})]);
 back.position.set(0,1.5,-1.14);back.castShadow=true;g.add(back);
 const canopy=new THREE.Mesh(new THREE.CylinderGeometry(.95,.95,1.45,12,1,true,0,Math.PI),
  new THREE.MeshStandardMaterial({color:new THREE.Color(art),roughness:.85,side:THREE.DoubleSide}));
 canopy.rotation.z=Math.PI/2;canopy.rotation.y=Math.PI/2;
 canopy.position.set(0,1.62,-.78);canopy.castShadow=true;g.add(canopy);
 /* puller pedalling */
 const puller=personFigure(pick([0xf2e6c8,0x7ac74f,0x4a90d8,0xe87a4a]),0x3a4a6b);
 puller.position.set(0,.28,.3);puller.rotation.x=.22;g.add(puller);
 const legs=[];
 for(const sx of[-.16,.16]){const leg=limb(.075,.52,0x3a4a6b);
  leg.position.set(sx,.95,.32);leg.traverse(o=>o.userData.keep=true);g.add(leg);legs.push(leg);
  const arm=limb(.055,.5,0x8a5a3a);arm.position.set(sx*1.5,1.62,.38);
  arm.rotation.x=-1.05;g.add(arm)}
 g.userData.legs=legs;mergeGroup(g);return g}
function cngMesh(){const g=new THREE.Group();const green=mat(0x12a04e,.42,.25);
 green.envMapIntensity=.9;
 const cabin=new THREE.Mesh(new THREE.BoxGeometry(1.5,1.25,2.15),green);
 cabin.position.set(0,1.02,-.32);cabin.castShadow=true;g.add(cabin);
 const roof=new THREE.Mesh(new THREE.CylinderGeometry(.78,.78,2.1,12,1,false,0,Math.PI),mat(0x0e7a3d,.55,.2));
 roof.rotation.x=Math.PI/2;roof.rotation.y=Math.PI/2;roof.position.set(0,1.62,-.32);roof.scale.set(1,1,.55);g.add(roof);
 const shield=new THREE.Mesh(new THREE.PlaneGeometry(1.28,.95),
  new THREE.MeshStandardMaterial({color:0x9fd3e8,roughness:.1,metalness:.35,envMapIntensity:1.3,side:THREE.DoubleSide}));
 shield.position.set(0,1.28,.82);shield.rotation.x=-.32;g.add(shield);
 const cowl=new THREE.Mesh(new THREE.CylinderGeometry(.62,.72,.95,12,1,false,0,Math.PI),mat(0xf2c81d,.5,.2));
 cowl.rotation.z=Math.PI/2;cowl.rotation.y=Math.PI;cowl.position.set(0,.78,1.02);cowl.castShadow=true;g.add(cowl);
 const stripe=new THREE.Mesh(new THREE.BoxGeometry(1.53,.3,2.18),mat(0x181c20,.7));
 stripe.position.set(0,.52,-.32);g.add(stripe);
 for(const sx of[-.76,.76]){const win=new THREE.Mesh(new THREE.PlaneGeometry(1.5,.72),
   new THREE.MeshStandardMaterial({color:0x18303e,roughness:.15,metalness:.3,envMapIntensity:1.1}));
  win.position.set(sx,1.28,-.32);win.rotation.y=sx>0?Math.PI/2:-Math.PI/2;g.add(win)}
 const sign=signBoard('সিএনজি','CNG','#0e7a3d',.95,.34);sign.position.set(0,1.92,.55);g.add(sign);
 const wf=wheelMesh(.34,.14);wf.position.set(0,.34,1.18);g.add(wf);
 for(const sx of[-.72,.72]){const w=wheelMesh(.36,.15);w.position.set(sx,.36,-.95);g.add(w)}
 const driver=personFigure(0x4a90d8,0x333333);driver.position.set(0,.18,.28);driver.scale.setScalar(.92);g.add(driver);
 mergeGroup(g);return g}
function busMesh(){const g=new THREE.Group();const col=pick([0x12a04e,0xe84a2e,0x2e7fd8,0xf28c1d]);
 const sideTex=canvasTex(1024,256,(ctx,w,h)=>{ctx.fillStyle='#'+new THREE.Color(col).getHexString();
  ctx.fillRect(0,0,w,h);ctx.fillStyle='#f4f6f2';ctx.fillRect(0,150,w,106);
  ctx.fillStyle='#18303e';for(let x=26;x<w-90;x+=96)ctx.fillRect(x,34,78,86);
  ctx.fillStyle='#ffd23e';ctx.fillRect(0,132,w,14);
  ctx.fillStyle='#123';ctx.font='bold 40px "Noto Sans Bengali",Arial';
  ctx.fillText('গুলশান — মতিঝিল',36,208)},1,1);
 const side=new THREE.MeshStandardMaterial({map:sideTex,roughness:.38,metalness:.2,envMapIntensity:.9});
 const body=new THREE.Mesh(new THREE.BoxGeometry(2.55,2.9,10.6),
  [side,side,mat(0xe8ecee,.7),mat(0x333a40,.9),
   new THREE.MeshStandardMaterial({color:col,roughness:.4,metalness:.2,envMapIntensity:.9}),
   new THREE.MeshStandardMaterial({color:col,roughness:.4,metalness:.2})]);
 body.position.y=1.95;body.castShadow=true;g.add(body);
 const shield=new THREE.Mesh(new THREE.PlaneGeometry(2.25,1.25),
  new THREE.MeshStandardMaterial({color:0x18303e,roughness:.1,metalness:.4,envMapIntensity:1.4}));
 shield.position.set(0,2.55,5.32);g.add(shield);
 const board=signBoard('মিরপুর — গুলশান','MIRPUR · GULSHAN','#123a5e',2.3,.72);
 board.position.set(0,3.62,5.32);g.add(board);
 for(const sx of[-1.18,1.18])for(const sz of[-3.6,3.6]){
  const w=wheelMesh(.55,.3);w.position.set(sx,.55,sz);g.add(w)}
 for(const sx of[-.85,.85]){const hl=new THREE.Mesh(new THREE.CircleGeometry(.17,12),
   new THREE.MeshStandardMaterial({color:0xfff3d0,emissive:0xffe9a8,emissiveIntensity:.5}));
  hl.position.set(sx,1.05,5.32);g.add(hl)}
 mergeGroup(g);return g}
function motorcycleMesh(withRider){const g=new THREE.Group();
 const col=pick([0xd83a2e,0x22303c,0x2e6fd8,0x12a04e]);
 for(const sz of[-.78,.82]){const w=wheelMesh(.37,.11);w.position.set(0,.37,sz);g.add(w)}
 const tank=new THREE.Mesh(new THREE.SphereGeometry(.3,12,9),
  new THREE.MeshStandardMaterial({color:col,roughness:.25,metalness:.45,envMapIntensity:1.2}));
 tank.scale.set(.72,.72,1.7);tank.position.set(0,.82,.18);tank.castShadow=true;g.add(tank);
 const seat=new THREE.Mesh(new THREE.BoxGeometry(.34,.13,.85),mat(0x1c1f24,.85));
 seat.position.set(0,.88,-.42);g.add(seat);
 const engine=new THREE.Mesh(new THREE.BoxGeometry(.42,.42,.7),mat(0x6a747a,.45,.7));
 engine.position.set(0,.42,-.02);g.add(engine);
 const fork=new THREE.Mesh(new THREE.CylinderGeometry(.04,.04,1.05,7),mat(0x9aa4aa,.4,.7));
 fork.position.set(0,.78,.74);fork.rotation.x=.42;g.add(fork);
 const bar=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,.72,6),mat(0x39434a,.5,.6));
 bar.rotation.z=Math.PI/2;bar.position.set(0,1.18,.56);g.add(bar);
 const lamp=new THREE.Mesh(new THREE.CircleGeometry(.11,12),
  new THREE.MeshStandardMaterial({color:0xfff3d0,emissive:0xffe9a8,emissiveIntensity:.7}));
 lamp.position.set(0,.98,.88);g.add(lamp);
 if(withRider){const rider=personFigure(pick([0x22303c,0xe84a4a,0x2e7fd8,0xf2f2f2]),0x2c343a);
  rider.position.set(0,.42,-.28);rider.rotation.x=.3;g.add(rider);
  const helmet=new THREE.Mesh(new THREE.SphereGeometry(.21,14,10,0,Math.PI*2,0,1.85),
   new THREE.MeshStandardMaterial({color:pick([0xd83a2e,0xf2c81d,0x22303c]),roughness:.3,metalness:.3,envMapIntensity:1}));
  helmet.position.set(0,2.12,-.14);g.add(helmet);
  for(const sx of[-.24,.24]){const arm=limb(.055,.5,0x8a5a3a);
   arm.position.set(sx,1.86,-.16);arm.rotation.x=-1.15;g.add(arm);
   const leg=limb(.075,.5,0x2c343a);leg.position.set(sx*.8,1.28,-.3);leg.rotation.x=-.9;g.add(leg)}}
 mergeGroup(g);return g}
function variantCarMesh(kind){ /* SUV/hatch/microbus/taxi/ambulance/fire truck, shaped + reflective paint */
 const g=new THREE.Group();
 const paint=c=>new THREE.MeshStandardMaterial({color:c,roughness:.28,metalness:.5,envMapIntensity:1.15});
 const glassM=new THREE.MeshStandardMaterial({color:0x9fd3e8,roughness:.12,metalness:.35,envMapIntensity:1.3});
 const colours={suv:0x2a4a6e,hatchback:0xe86a2e,microbus:0xe8e2d2,taxi:0xf2c81d,
  ambulance:0xf4f6f8,firetruck:0xc8231d};
 const col=colours[kind]||0x2e6fd8;
 const L=kind==='firetruck'?7.6:kind==='microbus'||kind==='ambulance'?5.6:4.7;
 const H=kind==='suv'?1.05:kind==='microbus'||kind==='ambulance'?1.75:kind==='firetruck'?1.6:.78;
 const body=new THREE.Mesh(new THREE.BoxGeometry(1.95,H,L),paint(col));
 body.position.y=.62+H/2;body.castShadow=true;g.add(body);
 const nose=new THREE.Mesh(new THREE.BoxGeometry(1.86,.52,1.05),paint(col));
 nose.position.set(0,.78,L/2+.42);nose.rotation.x=.1;g.add(nose);
 if(kind==='suv'||kind==='hatchback'||kind==='taxi'){
  const cab=new THREE.Mesh(new THREE.BoxGeometry(1.74,.72,L*.52),glassM);
  cab.position.set(0,1.32,-.25);g.add(cab);
  const roof=new THREE.Mesh(new THREE.BoxGeometry(1.8,.1,L*.56),paint(col));
  roof.position.set(0,1.72,-.25);g.add(roof)}
 else{const shield=new THREE.Mesh(new THREE.BoxGeometry(1.8,.85,.14),glassM);
  shield.position.set(0,1.72,L/2-.05);shield.rotation.x=-.18;g.add(shield);
  const band=new THREE.Mesh(new THREE.BoxGeometry(1.97,.62,L*.8),glassM);
  band.position.set(0,1.78,-.3);g.add(band)}
 for(const sx of[-.82,.82]){const hl=new THREE.Mesh(new THREE.BoxGeometry(.42,.2,.1),
   new THREE.MeshStandardMaterial({color:0xfff3c8,emissive:0xffe9a8,emissiveIntensity:.75,roughness:.3}));
  hl.position.set(sx,.86,L/2+.96);g.add(hl);
  const tl=new THREE.Mesh(new THREE.BoxGeometry(.42,.18,.08),
   new THREE.MeshStandardMaterial({color:0xc8231d,emissive:0x8e1008,emissiveIntensity:.5}));
  tl.position.set(sx,.92,-L/2-.03);g.add(tl)}
 const wheels=[];
 for(const [wx,wz] of[[-.92,L/2-.75],[.92,L/2-.75],[-.92,-L/2+.85],[.92,-L/2+.85]]){
  const w=wheelMesh(.4,.24);w.position.set(wx,.4,wz);g.add(w);wheels.push(w)}
 g.userData.wheels=wheels;
 if(kind==='taxi'){const sign=new THREE.Mesh(new THREE.BoxGeometry(.95,.3,.4),
   new THREE.MeshStandardMaterial({color:0xffffff,emissive:0xffd23e,emissiveIntensity:.55}));
  sign.position.set(0,1.95,-.25);g.add(sign);
  const chk=signBoard('ট্যাক্সি','TAXI','#22303c',2.6,1);
  chk.position.set(.99,1.05,0);chk.rotation.y=Math.PI/2;g.add(chk);
  const chk2=chk.clone();chk2.position.x=-.99;chk2.rotation.y=-Math.PI/2;g.add(chk2)}
 if(kind==='ambulance'){const cross=signBoard('অ্যাম্বুলেন্স','AMBULANCE +','#c8231d',3.6,1.5);
  cross.position.set(.99,1.35,-.4);cross.rotation.y=Math.PI/2;g.add(cross);
  const cross2=cross.clone();cross2.position.x=-.99;cross2.rotation.y=-Math.PI/2;g.add(cross2);
  for(const [lx,lc] of[[-.45,0xe83a2e],[.45,0x2e6fd8]]){
   const lamp=new THREE.Mesh(new THREE.BoxGeometry(.5,.2,.4),
    new THREE.MeshStandardMaterial({color:lc,emissive:lc,emissiveIntensity:1.2}));
   lamp.position.set(lx,2.62,L/2-.5);g.add(lamp)}}
 if(kind==='firetruck'){const ladder=new THREE.Mesh(new THREE.BoxGeometry(.7,.22,6.4),mat(0xd8dee2,.4,.7));
  ladder.position.set(0,2.72,-.4);ladder.rotation.x=.06;g.add(ladder);
  for(let i=0;i<7;i++){const rung=new THREE.Mesh(new THREE.BoxGeometry(.78,.07,.14),mat(0x9aa4aa,.45,.7));
   rung.position.set(0,2.86,-3.2+i*.95);g.add(rung)}
  const ft=signBoard('ফায়ার সার্ভিস','FIRE SERVICE','#8e1008',4.2,1.6);
  ft.position.set(.99,1.4,-.6);ft.rotation.y=Math.PI/2;g.add(ft);
  const ft2=ft.clone();ft2.position.x=-.99;ft2.rotation.y=-Math.PI/2;g.add(ft2)}
 if(kind==='microbus'){const mb=signBoard('মাইক্রোবাস','MICROBUS','#0e6e8e',3.2,1.3);
  mb.position.set(.99,1.15,-.5);mb.rotation.y=Math.PI/2;g.add(mb)}
 const keepWheels=new Set();wheels.forEach(w=>w.traverse(o=>{o.userData.keep=true;keepWheels.add(o)}));
 mergeGroup(g);g.userData.wheels=wheels;return g}
function makeCustomVehicle(kind,x,z,heading,opts={}){
 const mesh=kind==='rickshaw'?rickshawMesh():kind==='cng'?cngMesh():
  kind==='bus'?busMesh():kind==='motorcycle'?motorcycleMesh(!!opts.traffic):
  variantCarMesh(kind);
 mesh.position.set(x,0.03,z);mesh.rotation.y=heading;scene.add(mesh);
 const spec={rickshaw:{maxSpeed:7.5,accel:3.2,name:'Rickshaw'},
  cng:{maxSpeed:24,accel:10,name:'CNG Auto'},
  bus:{maxSpeed:26,accel:7,name:'Dhaka Bus'},
  motorcycle:{maxSpeed:38,accel:17,name:'Motorcycle'},
  suv:{maxSpeed:36,accel:14,name:'New SUV'},
  hatchback:{maxSpeed:34,accel:14,name:'Hatchback'},
  microbus:{maxSpeed:29,accel:9,name:'Microbus'},
  taxi:{maxSpeed:34,accel:13,name:'Dhaka Taxi'},
  ambulance:{maxSpeed:36,accel:13,name:'Ambulance'},
  firetruck:{maxSpeed:30,accel:8,name:'Fire Truck'}}[kind];
 const car={kind,mesh,tint:0xffffff,x,z,heading,speed:0,...spec,doors:null,doorT:0,noDoor:kind==='rickshaw'||kind==='motorcycle',
  traffic:!!opts.traffic,lane:opts.lane||null,dir:opts.dir||1,cruise:opts.cruise||8,
  damage:0,pedalPhase:rnd()*6,y:0};
 if(car.traffic)traffic.push(car);else cars.push(car);
 return car}

async function buildCars(){
 /* drivable parked: boulevard parking strip + cross streets + lot */
 await makeCar('sedan',14.7,2,Math.PI,{name:'Dhaka Sedan',tint:0x2e6fd8});
 const spots=[[14.7,-46,'sports'],[14.7,64,'pickup'],[14.7,118,'sedan'],[14.7,-118,'sedan'],
  [14.7,196,'sports'],[14.7,-196,'pickup'],[44,-141.5,'sedan'],[70,8.5,'sports'],
  [118,141.5,'pickup'],[86.5,-70,'sedan'],[97.5,84,'sedan'],[140,-8.5,'pickup']];
 await Promise.all(spots.map(([x,z,k])=>makeCar(k,x,z,Math.abs(x-14.7)<1?Math.PI:(rnd()<.5?Math.PI/2:-Math.PI/2),
  {name:k==='sports'?'Sports Car':k==='pickup'?'Pickup Truck':'City Sedan'})));
 /* traffic: boulevard lanes (east side northbound dir=-1, west side southbound dir=+1) */
 const lanes=[{x:3.8,dir:-1},{x:7.4,dir:-1},{x:-3.8,dir:1},{x:-7.4,dir:1},
  {x:88.2,dir:1},{x:95.8,dir:-1}];
 const tjobs=[];
 for(const lane of lanes){const n=3;
  for(let i=0;i<n;i++){const z=-250+i*(500/n)+rnd()*40;
   tjobs.push(makeCar(pick(['sedan','sedan','sports','pickup']),lane.x,z,lane.dir<0?Math.PI:0,
    {traffic:true,lane:lane.x,dir:lane.dir,cruise:9+rnd()*5,driver:true}))}}
 await Promise.all(tjobs);
 /* Dhaka traffic mix: rickshaws (slow lane), CNG, buses, motorcycles */
 for(let i=0;i<3;i++){makeCustomVehicle('rickshaw',11,-210+i*165+rnd()*40,Math.PI,{traffic:true,lane:11,dir:-1,cruise:3.1+rnd()});
  makeCustomVehicle('rickshaw',-11,-160+i*165+rnd()*40,0,{traffic:true,lane:-11,dir:1,cruise:3.1+rnd()})}
 for(let i=0;i<2;i++){makeCustomVehicle('cng',7.4,-120+i*230+rnd()*50,Math.PI,{traffic:true,lane:7.4,dir:-1,cruise:8+rnd()*2});
  makeCustomVehicle('cng',-7.4,-40+i*230+rnd()*50,0,{traffic:true,lane:-7.4,dir:1,cruise:8+rnd()*2});
  makeCustomVehicle('motorcycle',5.6,-180+i*260+rnd()*60,Math.PI,{traffic:true,lane:5.6,dir:-1,cruise:13+rnd()*3});
  makeCustomVehicle('motorcycle',-5.6,-90+i*260+rnd()*60,0,{traffic:true,lane:-5.6,dir:1,cruise:13+rnd()*3})}
 makeCustomVehicle('bus',3.8,-60,Math.PI,{traffic:true,lane:3.8,dir:-1,cruise:8.5});
 makeCustomVehicle('bus',-3.8,120,0,{traffic:true,lane:-3.8,dir:1,cruise:8.5});
 makeCustomVehicle('bus',95.8,-30,Math.PI,{traffic:true,lane:95.8,dir:-1,cruise:8.5});
 /* drivable Dhaka vehicles parked near spawn */
 makeCustomVehicle('cng',14.7,-26,Math.PI,{});
 makeCustomVehicle('rickshaw',14.7,46,Math.PI,{});
 makeCustomVehicle('motorcycle',14.7,56,Math.PI,{});
 makeCustomVehicle('bus',52,-8.5,Math.PI/2,{});
 makeCustomVehicle('cng',14.7,150,Math.PI,{});
 makeCustomVehicle('rickshaw',-14.7,-120,0,{});
 /* new car lineup parked by cross street + zones, plus traffic variants */
 makeCustomVehicle('suv',14.7,-78,Math.PI,{});
 makeCustomVehicle('hatchback',14.7,86,Math.PI,{});
 makeCustomVehicle('taxi',14.7,-150+8.5,Math.PI/2,{});
 makeCustomVehicle('microbus',86.5,150-8.5,Math.PI/2,{});
 makeCustomVehicle('ambulance',104,44,Math.PI,{});
 makeCustomVehicle('firetruck',104,84,Math.PI,{});
 makeCustomVehicle('suv',44,218,Math.PI,{});
 makeCustomVehicle('taxi',52,-218,Math.PI/2,{});
 makeCustomVehicle('microbus',14.7,238,Math.PI,{});
 makeCustomVehicle('hatchback',97.5,-120,Math.PI,{});
 makeCustomVehicle('suv',7.4,-190,Math.PI,{traffic:true,lane:7.4,dir:-1,cruise:11});
 makeCustomVehicle('taxi',-7.4,60,0,{traffic:true,lane:-7.4,dir:1,cruise:11});
 makeCustomVehicle('microbus',95.8,170,Math.PI,{traffic:true,lane:95.8,dir:-1,cruise:9.5});
 makeCustomVehicle('hatchback',88.2,120,0,{traffic:true,lane:88.2,dir:1,cruise:12});
 makeCustomVehicle('ambulance',3.8,190,Math.PI,{traffic:true,lane:3.8,dir:-1,cruise:12});
 /* police cars at station + one patrol on avenue */
 await makeCar('sedan',106,54,Math.PI,{name:'Police Car',tint:0xf2f4f6,police:true});
 await makeCar('sedan',106,74,Math.PI,{name:'Police Car',tint:0xf2f4f6,police:true});
 const patrol=await makeCar('sedan',88.2,-90,0,{name:'Police Car',tint:0xf2f4f6,police:true,
  traffic:true,lane:88.2,dir:1,cruise:12,driver:true});
 /* army trucks inside cantonment */
 await makeCar('pickup',138,-78,Math.PI/2,{name:'Army Truck',tint:0x4a5e3a});
 await makeCar('pickup',162,-42,-Math.PI/2,{name:'Army Truck',tint:0x4a5e3a});
 await makeCar('pickup',150,-84,0,{name:'Army Truck',tint:0x55663f});
 /* boat / helicopter / fighter jet (real GLBs reused from Porag City) */
 async function makeSpecial(kind,x,z,heading,name,maxSpeed,accel,len,tint){
  try{const g=await loadModel(kind);const inner=g.scene.clone(true);
   inner.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;
    if(tint&&o.material&&o.material.color){o.material=o.material.clone();
     o.material.color.lerp(new THREE.Color(tint),.4);
     o.material.roughness=Math.min(o.material.roughness??.6,.4);
     o.material.metalness=Math.max(o.material.metalness??0,.3);
     o.material.envMapIntensity=1.05}}});
   const mesh=fitLen(inner,len,'z',kind);
   mesh.position.set(x,kind==='boat'?-1.02:0.03,z);mesh.rotation.y=heading;scene.add(mesh);
   const car={kind,mesh,tint:tint||0xffffff,x,z,heading,speed:0,maxSpeed,accel,name,
    doors:null,doorT:0,y:0,traffic:false,lane:null,dir:1,cruise:0,damage:0,pedalPhase:0,
    noDoor:true,boat:kind==='boat',fly:kind==='heli'||kind==='jet'};
   if(kind==='heli'){const rotor=new THREE.Mesh(new THREE.BoxGeometry(9.5,.07,.5),
     mat(0x2c343a,.5,.5));rotor.position.y=3.1;mesh.add(rotor);car.rotor=rotor;
}
   cars.push(car);return car}catch(e){console.warn(kind+' failed',e);return null}}
 await makeSpecial('boat',24,304,Math.PI/2,'River Boat',17,6,9.5,0x2e9e8e);
 await makeSpecial('boat',-16,398,0,'Island Boat',17,6,9.5,0xe86a2e);
 await makeSpecial('heli',128,-226,Math.PI,'Helicopter',46,16,11.5,0x4a6e4a);
 await makeSpecial('jet',158,-178,Math.PI,'Fighter Jet',72,15,15,0x8aa4b8);
 /* deck cars on overpass */
 await Promise.all([0,1,2,3,4].map(async i=>{const dir=i%2?1:-1;
  const c=await makeCar(pick(['sedan','sports','pickup']),-120+i*62,-212+(dir>0?-3.4:3.4),
   dir>0?Math.PI/2:-Math.PI/2,{traffic:true,dir,cruise:17+rnd()*6});
  c.deck=true;c.mesh.position.y=7.78;deckCars.push(c)}));
 console.log('cars',cars.length,'traffic',traffic.length);
}

/* ---------------- player ---------------- */
const player={pos:new THREE.Vector3(18,0,30),heading:Math.PI,vy:0,onGround:true,
 group:new THREE.Group(),mixer:null,walk:null,run:null,idle:null,mode:'foot',vehicle:null,speed:0};
scene.add(player.group);player.group.position.copy(player.pos);player.group.rotation.y=player.heading;
let heroReady=false;
function recolourHero(inner){ /* black top/trousers, tan shoes (vertex colours) */
 inner.traverse(o=>{if(!o.isMesh||!o.geometry.attributes.color)return;
  const col=o.geometry.attributes.color,pos=o.geometry.attributes.position;
  for(let i=0;i<col.count;i++){const r=col.getX(i),g=col.getY(i),b=col.getZ(i),y=pos.getY(i);
   const isSkin=r>.2&&r<.5&&g>.08&&g<.25&&b<.12;
   if(isSkin)continue;
   if(y<.17&&(r>.4||(r>.3&&g<.1))){col.setXYZ(i,.42,.26,.12)}            // tan shoes
   else if(r>.3&&g<.1&&b<.1){col.setXYZ(i,.014,.014,.016)}               // red tee/cap -> black
   else if(b>r+.015&&b<.16){col.setXYZ(i,.02,.02,.026)}                  // navy jacket -> black
   else if(r>.18&&g>.18&&b>.18&&y>.5&&y<1.3){col.setXYZ(i,.05,.05,.055)} // zipper darken
  }
  col.needsUpdate=true})}
async function buildPlayer(){
 try{const g=await loadModel('hero-v3');const inner=g.scene;
  recolourHero(inner);
  inner.traverse(o=>{if(o.isMesh){o.castShadow=true;o.frustumCulled=false}});
  player.group.add(fitLen(inner,1.8,'y'));
  player.mixer=new THREE.AnimationMixer(inner);
  const find=n=>g.animations.find(a=>a.name.toLowerCase()===n);
  const mk=c=>{if(!c)return null;const a=player.mixer.clipAction(c);a.play();a.paused=true;return a};
  player.walk=mk(find('walk'));player.run=mk(find('run'));player.idle=mk(find('idle'));
  inner.traverse(o=>{if(o.isBone&&/UpperArm\.R/.test(o.name))player.armR=o;
   if(o.isBone&&/LowerArm\.R/.test(o.name))player.foreR=o});
 }catch(e){console.warn('hero failed',e)}
 heroReady=true;checkReady();
}
/* ---------------- NPC pedestrians ---------------- */
const npcs=[];const PEOPLE=['Casual_Male','Casual_Female','Casual2_Male','Casual2_Female','Casual3_Male','Casual3_Female'];
async function makeNPC(x,z,route,model,tintAll){
 try{const g=await loadModel(model||pick(PEOPLE));const inner=skeletonClone(g.scene);
  const tint=pick(CAR_COLOURS);
  inner.traverse(o=>{if(o.isMesh){o.castShadow=false;o.frustumCulled=false;
   if(o.material&&o.material.color&&(tintAll||/shirt|dress|top|jacket/i.test(o.material.name||''))){
    o.material=o.material.clone();o.material.color.lerp(new THREE.Color(tintAll||tint),tintAll?.62:.5)}}});
  const wrap=fitLen(inner,1.62+rnd()*.22,'y',inner.uuid&&undefined);
  wrap.position.set(x,0,z);scene.add(wrap);
  const mixer=new THREE.AnimationMixer(inner);
  const wc=g.animations.find(a=>/walk$/i.test(a.name));
  const walk=wc?mixer.clipAction(wc):null;if(walk){walk.play();walk.time=rnd()*2}
  let armR=null;inner.traverse(o=>{if(o.isBone&&/UpperArm\.R/.test(o.name))armR=o});
  npcs.push({group:wrap,mixer,walk,route,wp:Math.floor(rnd()*route.length),
   speed:1.05+rnd()*.75,heading:rnd()*6.28,waveT:0,hopY:0,hopVy:0,armR,acc:rnd()*.2});
 }catch(e){console.warn('npc failed',e)}}
async function buildNPCs(){
 const jobs=[];
 for(let i=0;i<10;i++){const x=pick([18.2,21.4,-15.2,-19]),z0=-230+rnd()*180;
  jobs.push(makeNPC(x,z0+rnd()*160,[[x,z0],[x,z0+170+rnd()*120]]))}
 for(let i=0;i<7;i++){const z0=-230+rnd()*200;
  jobs.push(makeNPC(-25.5+(rnd()-.5)*3,z0+rnd()*140,[[-25.5,z0],[-25.5,z0+150+rnd()*110]]))}
 for(let i=0;i<5;i++)jobs.push(makeNPC(-58+rnd()*24,-160+rnd()*320,
  [[-66+rnd()*20,-170+rnd()*60],[-50+rnd()*16,60+rnd()*120]]));
 for(let i=0;i<4;i++){const cz=pick([-150,0,150]);
  jobs.push(makeNPC(30+rnd()*120,cz+pick([-9.7,9.7]),[[26,cz+pick([-9.7,9.7])],[170,cz+pick([-9.7,9.7])]]))}
 for(const st of TEA_STALLS){jobs.push(makeNPC(st.x+(st.rotY<0?-1.6:1.6),st.z+.8,[[st.x+(st.rotY<0?-1.6:1.6),st.z+.8]]));
  jobs.push(makeNPC(st.x+(st.rotY<0?1.8:-1.8),st.z+1.2,[[st.x+(st.rotY<0?1.8:-1.8),st.z+1.2]]))}
 for(let i=0;i<4;i++)jobs.push(makeNPC(19.4+rnd()*1.6,4+i*3.4,[[19.4+rnd()*1.6,4+i*3.4]]));   /* bus stop */
 for(let i=0;i<5;i++)jobs.push(makeNPC(pick([17.8,21.2]),-88+rnd()*36,[[pick([17.8,21.2]),-88],[pick([17.8,21.2]),-52]])); /* metro station footpath */
 for(let i=0;i<5;i++)jobs.push(makeNPC(34+rnd()*44,-224+rnd()*6,[[34,-224],[78,-220]]));     /* airport front */
 for(let i=0;i<5;i++)jobs.push(makeNPC(24+rnd()*60,142+rnd()*16,[[24,146],[84,154]]));       /* New Market */
 for(let i=0;i<4;i++)jobs.push(makeNPC(20+rnd()*8,206+rnd()*36,[[20,206],[28,242]]));         /* Mirpur bazaar */
 for(let i=0;i<5;i++)jobs.push(makeNPC(126,-80+i*3,[[126,-82],[126,-40]],'BlueSoldier_Male',0x4a5e3a)); /* marching soldiers */
 for(let i=0;i<3;i++)jobs.push(makeNPC(140+i*8,-52,[[140+i*8,-52]] ,'BlueSoldier_Male',0x4a5e3a));
 for(let i=0;i<4;i++)jobs.push(makeNPC(107,50+i*8,[[107,48],[107,80]],'police',null));
 for(let i=0;i<3;i++)jobs.push(makeNPC(30.5,-40+i*6,[[30.5,-40+i*6]],null,null)); /* bank staff */
 for(let i=0;i<4;i++)jobs.push(makeNPC(24+rnd()*18,282+rnd()*4,[[22,283],[46,283]])); /* port */
 for(let i=0;i<6;i++){const a=rnd()*6.28;jobs.push(makeNPC(Math.cos(a)*30,438+Math.sin(a)*30,
  [[-26,414],[26,462]],null,null))} /* Saint Martin islanders */
 await Promise.all(jobs);console.log('npcs',npcs.length);
}

/* ---------------- missions ---------------- */
const MISSIONS=[
 {title:'Walk to the bus stop',x:19,z:10,r:6.5,reward:60},
 {title:'Drive to Hatirjheel bridge',x:7.4,z:-92,r:10,reward:150},
 {title:'Reach the Metro Station',x:-14,z:-150,r:10,reward:150},
 {title:'Cruise to Dhanmondi Lake',x:-7.4,z:205,r:11,reward:200},
 {title:'Visit Gulshan Avenue',x:92,z:60,r:11,reward:200},
 {title:'New Market delivery',x:60,z:150,r:10,reward:250},
 {title:'Mirpur 10 roundabout',x:13,z:225,r:11,reward:300},
 {title:'Shahjalal Airport terminal',x:40,z:-222,r:12,reward:350},
 {title:'Bank deposit delivery',x:24,z:-34,r:9,reward:300},
 {title:'Police Station visit',x:106,z:64,r:10,reward:250},
 {title:'Army Cantonment gate',x:112,z:-60,r:11,reward:300},
 {title:'Sadarghat river port',x:34,z:284,r:11,reward:350},
 {title:'Saint Martin Island',x:0,z:398,r:16,reward:600},
];
let money=500,missionIdx=0;
const cpRing=new THREE.Mesh(new THREE.TorusGeometry(2.3,.13,8,36),
 new THREE.MeshStandardMaterial({color:0xffd23e,emissive:0xcc8f00,emissiveIntensity:.7,roughness:.4}));
cpRing.rotation.x=Math.PI/2;scene.add(cpRing);
const cpBeam=new THREE.Mesh(new THREE.CylinderGeometry(1.1,1.1,26,14,1,true),
 new THREE.MeshBasicMaterial({color:0xffe27a,transparent:true,opacity:.20,side:THREE.DoubleSide,depthWrite:false}));
scene.add(cpBeam);
function mission(){return MISSIONS[missionIdx%MISSIONS.length]}
function placeCheckpoint(){const m=mission();
 cpRing.position.set(m.x,.16,m.z);cpBeam.position.set(m.x,13,m.z);
 $('missionTitle').textContent='Mission: '+m.title+'  (+TK '+m.reward+')'}
let toastT=0;
function toast(msg){const t=$('toast');t.textContent=msg;t.style.display='block';toastT=2.6}
function completeMission(){const m=mission();money+=m.reward;
 $('money').textContent='TK '+money;
 toast('Mission complete! +TK '+m.reward);
 missionIdx++;placeCheckpoint()}

/* ---------------- input ---------------- */
const keys={};let started=false,paused=false;
addEventListener('keydown',e=>{keys[e.code]=true;
 if(e.code==='Space')e.preventDefault();
 if(!started)return;
 if(e.code==='KeyE')toggleCar();
 if(e.code==='KeyH')horn();
 if(e.code==='KeyG')wave();
 if(e.code==='KeyP'||e.code==='Escape')togglePause();
 if(e.code==='KeyM')toggleMap();
});
addEventListener('keyup',e=>keys[e.code]=false);
let camYaw=Math.PI,camPitch=.30,camDist=8.4,dragging=false,lastPX=0,lastPY=0;
renderer.domElement.addEventListener('pointerdown',e=>{dragging=true;lastPX=e.clientX;lastPY=e.clientY});
addEventListener('pointerup',()=>dragging=false);
addEventListener('pointermove',e=>{if(!dragging)return;
 camYaw-=(e.clientX-lastPX)*.0052;camPitch=clamp(camPitch+(e.clientY-lastPY)*.004,.06,1.15);
 lastPX=e.clientX;lastPY=e.clientY});
addEventListener('wheel',e=>{camDist=clamp(camDist+e.deltaY*.012,5,17)},{passive:true});
/* touch joystick */
const joy={x:0,y:0,active:false};
if('ontouchstart'in window){$('touch').style.display='flex';
 const base=$('joyBase'),knob=$('joyKnob');
 const setJoy=e=>{const r=base.getBoundingClientRect();
  let dx=(e.clientX-(r.left+r.width/2))/(r.width/2),dy=(e.clientY-(r.top+r.height/2))/(r.height/2);
  const len=Math.hypot(dx,dy);if(len>1){dx/=len;dy/=len}
  joy.x=dx;joy.y=dy;knob.style.left=(33+dx*32)+'px';knob.style.top=(33+dy*32)+'px'};
 base.addEventListener('pointerdown',e=>{joy.active=true;base.setPointerCapture(e.pointerId);setJoy(e)});
 base.addEventListener('pointermove',e=>{if(joy.active)setJoy(e)});
 const endJoy=()=>{joy.active=false;joy.x=joy.y=0;knob.style.left='33px';knob.style.top='33px'};
 base.addEventListener('pointerup',endJoy);base.addEventListener('pointercancel',endJoy);
 $('tUse').addEventListener('click',()=>toggleCar());
 $('tJump').addEventListener('pointerdown',()=>keys.Space=true);
 $('tJump').addEventListener('pointerup',()=>keys.Space=false);
 $('tHorn').addEventListener('click',()=>horn());
}
let audioCtx=null;
function horn(){try{audioCtx=audioCtx||new(window.AudioContext||window.webkitAudioContext)();
 const t=audioCtx.currentTime;
 for(const f of[392,494]){const o=audioCtx.createOscillator(),g=audioCtx.createGain();
  o.type='square';o.frequency.value=f;g.gain.setValueAtTime(.06,t);
  g.gain.exponentialRampToValueAtTime(.001,t+.42);o.connect(g).connect(audioCtx.destination);
  o.start(t);o.stop(t+.45)}}catch(e){}}
function wave(){let best=null,bd=9;
 for(const n of npcs){const d=Math.hypot(n.group.position.x-player.pos.x,n.group.position.z-player.pos.z);
  if(d<bd){bd=d;best=n}}
 if(best){best.waveT=2.2;best.hopVy=2.6;
  best.heading=Math.atan2(player.pos.x-best.group.position.x,player.pos.z-best.group.position.z);
  toast('Hello!')}
 else toast('Wave hello!')}
function togglePause(){paused=!paused;$('pause').style.display=paused?'flex':'none'}
let bigMap=false;
function toggleMap(){bigMap=!bigMap;const c=$('minimap');
 c.width=c.height=bigMap?300:150;c.style.width=c.style.height=(bigMap?300:150)+'px'}

/* ---------------- collision ---------------- */
function collide(pos,r){
 pos.x=clamp(pos.x,WORLD.x0,WORLD.x1);pos.z=clamp(pos.z,WORLD.z0,WORLD.z1);
 for(const c of colliders){
  if(pos.x>c.x0-r&&pos.x<c.x1+r&&pos.z>c.z0-r&&pos.z<c.z1+r){
   const dxl=pos.x-(c.x0-r),dxr=(c.x1+r)-pos.x,dzl=pos.z-(c.z0-r),dzr=(c.z1+r)-pos.z;
   const m=Math.min(dxl,dxr,dzl,dzr);
   if(m===dxl)pos.x=c.x0-r;else if(m===dxr)pos.x=c.x1+r;
   else if(m===dzl)pos.z=c.z0-r;else pos.z=c.z1+r}}
 for(const c of circleColliders){const dx=pos.x-c.x,dz=pos.z-c.z,d2=dx*dx+dz*dz,rr=r+c.r;
  if(d2<rr*rr&&d2>1e-6){const d=Math.sqrt(d2);pos.x=c.x+dx/d*rr;pos.z=c.z+dz/d*rr}}
}

/* ---------------- enter / exit car ---------------- */
let doorAnim=null; // {car,t,phase:'in'|'out'|'driverOut',from,doorPt,seatPt}
const walkers=[]; // drivers who politely got out and walk away
function doorPoint(car,sideSign){const side=new THREE.Vector3(Math.cos(car.heading),0,-Math.sin(car.heading));
 const fwd=new THREE.Vector3(Math.sin(car.heading),0,Math.cos(car.heading));
 const d=car.boat?3.2:car.fly?4.2:2.15;
 return new THREE.Vector3(car.x+side.x*d*sideSign+fwd.x*.2,car.y||0,car.z+side.z*d*sideSign+fwd.z*.2)}
function nearestCar(){let best=null,bd=7;
 for(const c of cars){const d=Math.hypot(c.x-player.pos.x,c.z-player.pos.z);
  if(d<bd){bd=d;best=c}}
 if(best)return best;
 for(const c of traffic){if(c.deck||Math.abs(c.speed)>1.6)continue;
  const d=Math.hypot(c.x-player.pos.x,c.z-player.pos.z);
  if(d<bd){bd=d;best=c}}
 return best}
function startEnter(car){ensureDoors(car);
 const sideSign=(player.pos.x-car.x)*Math.cos(car.heading)-(player.pos.z-car.z)*Math.sin(car.heading)>=0?1:-1;
 doorAnim={car,t:0,phase:'in',sideSign,from:player.pos.clone(),
  doorPt:doorPoint(car,sideSign),seatPt:new THREE.Vector3(car.x,car.y||0,car.z)};
 toast(car.name+(car.fly?' — W fly, Space up, C down, E exit':
  car.boat?' — W sail, E exit':' — W to drive, E to exit'))}
function toggleCar(){if(!started||paused||doorAnim)return;
 if(player.mode==='foot'){const car=nearestCar();if(!car)return;
  if(car.traffic){ /* stopped car with driver: he politely gets out and walks away */
   ensureDoors(car);
   doorAnim={car,t:0,phase:'driverOut',sideSign:-1,
    doorPt:doorPoint(car,-1),seatPt:new THREE.Vector3(car.x,0,car.z)};
   toast('Driver: "Okay Bro, take the car!"');return}
  startEnter(car);
 }else{const car=player.vehicle;ensureDoors(car);
  const sideSign=1;
  doorAnim={car,t:0,phase:'out',sideSign,from:new THREE.Vector3(car.x,car.y||0,car.z),
   doorPt:doorPoint(car,sideSign),seatPt:new THREE.Vector3(car.x,car.y||0,car.z)}}}
const easeIO=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
const seg=(t,a,b)=>easeIO(clamp((t-a)/(b-a),0,1));
function finishDoor(){const {car,phase}=doorAnim;
 if(car.doors)for(const sd of[-1,1])car.doors[sd].rotation.y=0;
 if(phase==='in'){player.mode='drive';player.vehicle=car;player.group.visible=false;
  player.pos.set(car.x,car.y||0,car.z);player.heading=car.heading;
  $('speedo').style.display='block';$('helpHint').style.display='none'}
 else if(phase==='out'){player.mode='foot';player.vehicle=null;player.group.visible=true;
  player.pos.copy(doorAnim.doorPt);player.vy=0;player.speed=0;
  $('speedo').style.display='none';
  if(innerWidth>700)$('helpHint').style.display='block'}
 doorAnim=null}
function updateDoor(dt){if(!doorAnim)return;const {car,phase}=doorAnim;
 if(keys.KeyW||keys.KeyA||keys.KeyS||keys.KeyD){ /* skippable, never trap */
  if(phase==='driverOut'){doorAnim.t=1}else{finishDoor();return}}
 doorAnim.t+=dt/1.15;const t=clamp(doorAnim.t,0,1);
 const open=seg(t,.18,.45)*(1-seg(t,.78,1));
 if(car.doors)for(const sd of[-1,1])car.doors[sd].rotation.y=sd*open*1.05;
 if(phase==='in'){
  const walk=seg(t,0,.38),sit=seg(t,.45,.82);
  player.pos.lerpVectors(doorAnim.from,doorAnim.doorPt,walk);
  if(sit>0)player.pos.lerp(doorAnim.seatPt,sit);
  player.pos.y=(car.y||0)+Math.sin(sit*Math.PI)*.28-sit*.32;
  player.heading=angLerp(player.heading,
   sit>.1?car.heading:Math.atan2(doorAnim.doorPt.x-player.pos.x,doorAnim.doorPt.z-player.pos.z),
   Math.min(1,dt*8));
  player.group.visible=sit<.92;
  if(player.mixer){if(player.walk){player.walk.paused=walk>=1;player.walk.timeScale=1.15}
   if(player.idle)player.idle.paused=walk<1;player.mixer.update(dt)}
  if(t>=1)finishDoor();
 }else if(phase==='out'){
  if(player.mode==='drive'){player.mode='foot';player.vehicle=null;
   player.group.visible=true;$('speedo').style.display='none';
   if(innerWidth>700)$('helpHint').style.display='block'}
  const step=seg(t,.25,.72),away=seg(t,.72,1);
  player.pos.lerpVectors(doorAnim.seatPt,doorAnim.doorPt,step);
  player.pos.y=(car.y||0)+Math.sin(step*Math.PI)*.3-(1-step)*.32;
  const side=new THREE.Vector3(Math.cos(car.heading),0,-Math.sin(car.heading));
  player.pos.x+=side.x*away*1.1;player.pos.z+=side.z*away*1.1;
  player.heading=angLerp(player.heading,car.heading+doorAnim.sideSign*1.2,Math.min(1,dt*7));
  if(player.mixer){if(player.walk){player.walk.paused=step<=0;player.walk.timeScale=1}
   if(player.idle)player.idle.paused=step>0;player.mixer.update(dt)}
  if(t>=1)finishDoor();
 }else{ /* driverOut */
  const fig=car.driverFig;
  if(fig){const step=seg(t,.2,.62);
   const local=new THREE.Vector3(-.38,.32,.15).lerp(new THREE.Vector3(-2.3,0,.3),step);
   fig.position.copy(local);fig.position.y+=Math.sin(step*Math.PI)*.25;
   fig.rotation.y=-step*1.2}
  if(t>=1){ /* transfer car to player, driver walks away */
   const i=traffic.indexOf(car);if(i>=0)traffic.splice(i,1);
   car.traffic=false;car.speed=0;cars.push(car);
   if(fig){scene.attach(fig);
    walkers.push({fig,x:fig.position.x,z:fig.position.z,
     heading:Math.atan2(fig.position.x-car.x,fig.position.z-car.z),t:0})}
   car.driverFig=null;doorAnim=null;startEnter(car);return}
 }
 player.group.position.copy(player.pos);player.group.rotation.y=player.heading;
}
function updateWalkers(dt){for(let i=walkers.length-1;i>=0;i--){const w=walkers[i];w.t+=dt;
 w.x+=Math.sin(w.heading)*1.7*dt;w.z+=Math.cos(w.heading)*1.7*dt;
 w.fig.position.set(w.x,Math.abs(Math.sin(w.t*7))*.07,w.z);w.fig.rotation.y=w.heading;
 if(w.t>14||Math.hypot(w.x-player.pos.x,w.z-player.pos.z)>70){
  scene.remove(w.fig);walkers.splice(i,1)}}}

/* ---------------- Water Blaster (toy) + police fine ---------------- */
let stars=0,starDecay=0;
function setStars(n){stars=clamp(n,0,5);
 const el=$('stars');if(el){el.textContent='★'.repeat(stars)+'☆'.repeat(5-stars);
  el.style.display=stars>0?'block':'none'}}
function policeNear(x,z,r=30){
 if(Math.hypot(x-POLICE_STATION.x,z-POLICE_STATION.z)<r+14)return true;
 for(const c of traffic)if(c.police&&Math.hypot(c.x-x,c.z-z)<r)return true;
 for(const c of cars)if(c.police&&Math.hypot(c.x-x,c.z-z)<r)return true;
 return false}
function policeFine(amount,why){const pay=Math.min(money,amount);money-=pay;
 $('money').textContent='TK '+money;setStars(stars+1);starDecay=26;
 toast('Police fine -TK '+pay+' ('+why+')');horn()}
function waterBlaster(){if(!started||paused||player.mode!=='foot'||doorAnim)return;
 const fx=player.pos.x+Math.sin(player.heading)*3.4,
       fz=player.pos.z+Math.cos(player.heading)*3.4;
 burst(fx,1.3,fz,26,4.5,2.6);crashSound(false);
 let hit=null,bd=8;
 for(const n of npcs){const d=Math.hypot(n.group.position.x-fx,n.group.position.z-fz);
  if(d<bd){bd=d;hit=n}}
 if(hit){hit.waveT=2.4;hit.hopVy=3.2;
  hit.heading=Math.atan2(player.pos.x-hit.group.position.x,player.pos.z-hit.group.position.z);
  toast('Ha ha! Soaked!')}
 else toast('Water Blaster!');
 if(policeNear(player.pos.x,player.pos.z,26))policeFine(100,'spraying near police')}
addEventListener('keydown',e=>{if(e.code==='KeyF')waterBlaster()});

/* ---------------- crash + damage + repair ---------------- */
let camShake=0,slowMo=0;
const particlePool=[];
{const geo=new THREE.BufferGeometry();
 const N=260,posArr=new Float32Array(N*3);
 geo.setAttribute('position',new THREE.BufferAttribute(posArr,3));
 const pts=new THREE.Points(geo,new THREE.PointsMaterial({color:0xd8c8a8,size:.34,
  transparent:true,opacity:.9,depthWrite:false}));
 pts.frustumCulled=false;scene.add(pts);
 for(let i=0;i<N;i++)particlePool.push({i,life:0,x:0,y:-10,z:0,vx:0,vy:0,vz:0});
 particlePool.geo=geo}
function burst(x,y,z,n,spread,up){let done=0;
 for(const p of particlePool){if(p.life>0)continue;
  p.life=.7+Math.random()*.7;p.x=x;p.y=y;p.z=z;
  p.vx=(Math.random()-.5)*spread;p.vz=(Math.random()-.5)*spread;
  p.vy=Math.random()*up+1;if(++done>=n)break}}
const smokePool=[];
for(let i=0;i<22;i++){const sp=new THREE.Sprite(new THREE.SpriteMaterial({
  map:blobTex('rgba(70,74,80,.55)','rgba(70,74,80,0)'),transparent:true,depthWrite:false}));
 sp.visible=false;scene.add(sp);smokePool.push({sp,life:0})}
let smokeAcc=0;
function crashSound(big){try{audioCtx=audioCtx||new(window.AudioContext||window.webkitAudioContext)();
 const t=audioCtx.currentTime,dur=big?.5:.28;
 const buf=audioCtx.createBuffer(1,audioCtx.sampleRate*dur,audioCtx.sampleRate);
 const d=buf.getChannelData(0);
 for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,1.6);
 const src=audioCtx.createBufferSource();src.buffer=buf;
 const f=audioCtx.createBiquadFilter();f.type='lowpass';f.frequency.value=big?520:900;
 const g=audioCtx.createGain();g.gain.value=big?.5:.3;
 src.connect(f).connect(g).connect(audioCtx.destination);src.start(t)}catch(e){}}
function applyDamageVisual(car){
 const d=car.damage/100;
 car.mesh.scale.set(1,1-d*.05,1-d*.045);           /* crumpled body */
 car.mesh.rotation.x=d*.035;
 if(car.damage>22&&!car.crack){                    /* cracked windshield decal */
  const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');
  g.clearRect(0,0,256,256);g.strokeStyle='rgba(240,248,255,.92)';g.lineWidth=2.4;
  const cx=128,cy=128;
  for(let i=0;i<13;i++){const a=i/13*Math.PI*2;g.beginPath();g.moveTo(cx,cy);
   let x=cx,y=cy;for(let j=0;j<4;j++){x+=Math.cos(a+(Math.random()-.5)*.5)*30;
    y+=Math.sin(a+(Math.random()-.5)*.5)*30;g.lineTo(x,y)}g.stroke()}
  for(const r of[34,62,94]){g.beginPath();g.arc(cx,cy,r,0,7);g.stroke()}
  const tex=new THREE.CanvasTexture(c);
  car.crack=new THREE.Mesh(new THREE.PlaneGeometry(1.5,1.05),
   new THREE.MeshBasicMaterial({map:tex,transparent:true,opacity:.95,depthWrite:false}));
  car.crack.position.set(0,1.28,1.06);car.crack.rotation.x=-.38;
  car.mesh.add(car.crack)}
 if(car.crack)car.crack.visible=car.damage>22;
 const bar=$('damageFill');if(bar&&player.vehicle===car){
  bar.style.width=car.damage+'%';
  bar.style.background=car.damage>65?'#e83a2e':car.damage>35?'#f28c1d':'#2ee66b';
  $('damageWrap').style.display=car.damage>2?'block':'none'}}
function onCrash(car,impact){
 const dmg=Math.min(46,impact*2.1);
 car.damage=Math.min(100,car.damage+dmg);
 camShake=Math.min(1.1,impact*.09);slowMo=impact>13?.55:0;
 burst(car.x+Math.sin(car.heading)*2,.7,car.z+Math.cos(car.heading)*2,
  Math.min(60,14+impact*3),7,4.5);
 crashSound(impact>11);
 car.speed=-car.speed*.24;
 car.heading+=(Math.random()-.5)*Math.min(.5,impact*.03);
 applyDamageVisual(car);
 toast(car.damage>72?'Heavy damage! Repair at the Garage [R]':
  car.damage>38?'Car damaged! Garage repair [R]':'Crash! Careful, Bro');
 for(const n of npcs){const d=Math.hypot(n.group.position.x-car.x,n.group.position.z-car.z);
  if(d<26){n.waveT=1.6;n.hopVy=2.4;
   n.heading=Math.atan2(car.x-n.group.position.x,car.z-n.group.position.z)}}
 if(impact>10&&policeNear(car.x,car.z,34))policeFine(150,'reckless crash near police')}
function repairCar(){if(player.mode!=='drive')return;const car=player.vehicle;
 const d=Math.hypot(car.x-GARAGE.ringX,car.z-GARAGE.ringZ);
 if(d>8){toast('Drive to the green Garage ring to repair');return}
 if(car.damage<2){toast('Car is fine, no repair needed');return}
 const cost=Math.round(car.damage*2);
 if(money<cost){toast('Need TK '+cost+' for repair');return}
 money-=cost;$('money').textContent='TK '+money;
 car.damage=0;applyDamageVisual(car);
 burst(car.x,1.2,car.z,26,3,3);
 toast('Repaired! -TK '+cost)}
addEventListener('keydown',e=>{if(e.code==='KeyR'&&started)repairCar();
 if(e.code==='KeyQ'&&started)toggleQuality()});
function updateDamageFx(dt){
 const posAttr=particlePool.geo.attributes.position;
 for(const p of particlePool){if(p.life>0){p.life-=dt;
   p.vy-=7*dt;p.x+=p.vx*dt;p.y=Math.max(.06,p.y+p.vy*dt);p.z+=p.vz*dt;
   if(p.life<=0)p.y=-10}
  posAttr.setXYZ(p.i,p.x,p.y,p.z)}
 posAttr.needsUpdate=true;
 const car=player.mode==='drive'?player.vehicle:null;
 if(car&&car.damage>52){smokeAcc+=dt;
  if(smokeAcc>.09){smokeAcc=0;
   const s=smokePool.find(x=>x.life<=0);
   if(s){s.life=1.5;s.sp.visible=true;
    s.sp.position.set(car.x+Math.sin(car.heading)*1.9,1.15,car.z+Math.cos(car.heading)*1.9);
    s.sp.scale.set(1,1,1)}}}
 for(const s of smokePool){if(s.life>0){s.life-=dt;
   s.sp.position.y+=dt*1.7;s.sp.position.x+=dt*.7;
   const sc=s.sp.scale.x+dt*2.1;s.sp.scale.set(sc,sc,1);
   s.sp.material.opacity=Math.min(.6,s.life*.5);
   if(s.life<=0)s.sp.visible=false}}
 camShake=Math.max(0,camShake-dt*2.6);
}
/* ---------------- graphics quality ---------------- */
let qualityHigh=true;
function applyQuality(){
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,qualityHigh?1.25:1));
 renderer.shadowMap.enabled=qualityHigh;
 sun.castShadow=qualityHigh;
 if(qualityHigh){sun.shadow.mapSize.set(1024,1024);
  if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}}
 scene.environmentIntensity=qualityHigh?.55:.14;
 seaUniforms.uReflect.value=qualityHigh?1:.3;
 if(window.__wetMat)window.__wetMat.envMapIntensity=qualityHigh?1.5:.25;
 clouds.forEach((c,i)=>c.visible=qualityHigh||i%2===0);
 renderer.shadowMap.needsUpdate=true;
 const qb=$('qualityBtn');if(qb)qb.textContent='Graphics: '+(qualityHigh?'High':'Low');
}
function toggleQuality(){qualityHigh=!qualityHigh;applyQuality();
 toast('Graphics '+(qualityHigh?'High — reflections + shadows':'Low — smooth on weak phone'))}

/* ---------------- updates ---------------- */
function updatePlayer(dt){
 if(player.mode!=='foot'||doorAnim)return;
 let ix=0,iz=0;
 if(keys.KeyW||keys.ArrowUp)iz+=1;if(keys.KeyS||keys.ArrowDown)iz-=1;
 if(keys.KeyA||keys.ArrowLeft)ix-=1;if(keys.KeyD||keys.ArrowRight)ix+=1;
 if(joy.active){ix+=joy.x;iz-=joy.y}
 const len=Math.hypot(ix,iz);
 const run=keys.ShiftLeft||keys.ShiftRight;
 const inWater=inWaterAt(player.pos.x,player.pos.z);player.swimming=inWater;
 const maxSp=(run?8.6:4.6)*(inWater?.45:1);
 if(len>.08){ix/=Math.max(len,1);iz/=Math.max(len,1);
  const moveAng=camYaw+Math.atan2(ix,iz);
  player.heading=angLerp(player.heading,moveAng,Math.min(1,dt*11));
  player.speed=lerp(player.speed,maxSp*Math.min(len,1),Math.min(1,dt*8));
 }else player.speed=lerp(player.speed,0,Math.min(1,dt*9));
 player.pos.x+=Math.sin(player.heading)*player.speed*dt;
 player.pos.z+=Math.cos(player.heading)*player.speed*dt;
 if(keys.Space&&player.onGround){player.vy=5.4;player.onGround=false}
 player.vy-=15*dt;player.pos.y+=player.vy*dt;
 const gy=groundHeightAt(player.pos.x,player.pos.z);
 if(inWater){player.pos.y=lerp(player.pos.y,-.34+Math.sin(performance.now()*.003)*.06,Math.min(1,dt*5));
  player.vy=0;player.onGround=false;
  if(Math.random()<dt*3)burst(player.pos.x,.15,player.pos.z,3,1.6,1.1)}
 else if(player.pos.y<=gy){player.pos.y=gy;player.vy=0;player.onGround=true}
 collide(player.pos,.45);
 player.group.position.copy(player.pos);player.group.rotation.y=player.heading;
 player.group.rotation.x=lerp(player.group.rotation.x,inWater?1.02:0,Math.min(1,dt*6));
 /* animation blend */
 const sp=player.speed;
 if(player.mixer){const moving=sp>.35,running=sp>5.6;
  if(player.idle)player.idle.paused=moving;
  if(player.walk){player.walk.paused=!moving||running;player.walk.timeScale=sp/4.4}
  if(player.run){player.run.paused=!running;player.run.timeScale=sp/8.2}
  player.mixer.update(dt)}
}
function updateDriving(dt){
 if(player.mode!=='drive')return;const car=player.vehicle;
 if(car.boat||car.fly){updateSpecialDrive(dt,car);return}
 let throttle=0,steer=0;
 if(keys.KeyW||keys.ArrowUp)throttle+=1;if(keys.KeyS||keys.ArrowDown)throttle-=1;
 if(keys.KeyA||keys.ArrowLeft)steer+=1;if(keys.KeyD||keys.ArrowRight)steer-=1;
 if(joy.active){throttle-=joy.y;steer-=joy.x}
 const hand=keys.Space;
 if(throttle>0)car.speed+=car.accel*throttle*dt*(1-Math.max(car.speed,0)/car.maxSpeed);
 else if(throttle<0){if(car.speed>.6)car.speed-=26*dt;
  else car.speed=Math.max(car.speed-9*dt,-11)}
 else car.speed-=car.speed*.55*dt;
 if(hand)car.speed-=car.speed*2.6*dt;
 car.speed=clamp(car.speed,-11,car.maxSpeed);
 const steerAmt=steer*clamp(Math.abs(car.speed)/9,0,1)*(hand?1.55:1);
 car.heading+=steerAmt*dt*1.55*Math.sign(car.speed||1);
 const cap=car.maxSpeed*(1-car.damage/100*.55);
 if(car.speed>cap)car.speed=Math.max(cap,car.speed-14*dt);
 const px=car.x,pz=car.z,preSpeed=car.speed;
 car.x+=Math.sin(car.heading)*car.speed*dt;
 car.z+=Math.cos(car.heading)*car.speed*dt;
 const tmp={x:car.x,z:car.z};collide(tmp,1.55);
 if(Math.abs(tmp.x-car.x)>.01||Math.abs(tmp.z-car.z)>.01){
  if(Math.abs(preSpeed)>5.5&&(!car.crashCd||performance.now()>car.crashCd)){
   car.crashCd=performance.now()+900;onCrash(car,Math.abs(preSpeed))}
  else car.speed*=.45}
 /* pothole bump */
 if(Math.abs(car.speed)>7&&(!car.potCd||performance.now()>car.potCd)){
  for(const p of potholes){if(Math.hypot(car.x-p.x,car.z-p.z)<p.r){
   car.potCd=performance.now()+1100;camShake=Math.max(camShake,.32);
   burst(car.x,.25,car.z,10,3.4,2);crashSound(false);break}}}
 car.x=tmp.x;car.z=tmp.z;
 car.mesh.position.set(car.x,0.03,car.z);car.mesh.rotation.y=car.heading;
 car.mesh.rotation.z=lerp(car.mesh.rotation.z,-steerAmt*.045,Math.min(1,dt*6))
  +(car.damage>40&&Math.abs(car.speed)>4?Math.sin(performance.now()*.02)*.012*(car.damage/100):0);
 if(car.kind==='rickshaw'&&car.mesh.userData.legs){car.pedalPhase+=dt*Math.abs(car.speed)*2.4;
  car.mesh.userData.legs[0].rotation.x=Math.sin(car.pedalPhase)*.75;
  car.mesh.userData.legs[1].rotation.x=Math.sin(car.pedalPhase+Math.PI)*.75}
 if(car.mesh.userData.wheels)for(let wi=0;wi<car.mesh.userData.wheels.length;wi++){
  const w=car.mesh.userData.wheels[wi];w.rotation.x+=car.speed*dt/.4;
  if(wi<2)w.rotation.y=steer*.42}
 player.pos.set(car.x,0,car.z);player.heading=car.heading;
 $('speedVal').textContent=Math.round(Math.abs(car.speed)*3.6);
 camYaw=angLerp(camYaw,car.heading,Math.min(1,dt*(Math.abs(car.speed)>3?.9:.25)));
}
function updateSpecialDrive(dt,car){
 let throttle=0,steer=0;
 if(keys.KeyW||keys.ArrowUp)throttle+=1;if(keys.KeyS||keys.ArrowDown)throttle-=1;
 if(keys.KeyA||keys.ArrowLeft)steer+=1;if(keys.KeyD||keys.ArrowRight)steer-=1;
 if(joy.active){throttle-=joy.y;steer-=joy.x}
 if(car.boat){
  if(throttle>0)car.speed+=car.accel*throttle*dt*(1-Math.max(car.speed,0)/car.maxSpeed);
  else if(throttle<0)car.speed=Math.max(car.speed-7*dt,-5);
  else car.speed-=car.speed*.4*dt;
  car.heading+=steer*dt*.85*Math.sign(car.speed||1)*clamp(Math.abs(car.speed)/6,0,1);
  car.x+=Math.sin(car.heading)*car.speed*dt;
  car.z+=Math.cos(car.heading)*car.speed*dt;
  car.x=clamp(car.x,-105,205);car.z=clamp(car.z,296,492);
  if(car.z<332)car.z=Math.max(car.z,296);
  const islD=Math.hypot(car.x,car.z-438);
  if(islD<54&&islD>1){car.x=car.x/islD*54;car.z=438+(car.z-438)/islD*54;car.speed*=.6}
  car.y=-1.02+Math.sin(performance.now()*.0016)*.13;
  car.mesh.position.set(car.x,car.y,car.z);car.mesh.rotation.y=car.heading;
  car.mesh.rotation.z=lerp(car.mesh.rotation.z,-steer*.06+Math.sin(performance.now()*.0013)*.02,Math.min(1,dt*4));
  if(Math.abs(car.speed)>3&&Math.random()<dt*8)
   burst(car.x-Math.sin(car.heading)*4,.25,car.z-Math.cos(car.heading)*4,4,2.4,1.4);
 }else{ /* helicopter / jet */
  const heli=car.kind==='heli';
  if(throttle>0)car.speed+=car.accel*throttle*dt*(1-Math.max(car.speed,0)/car.maxSpeed);
  else if(throttle<0)car.speed=Math.max(car.speed-(heli?16:11)*dt,heli?-8:0);
  else car.speed-=car.speed*(heli?.5:.12)*dt;
  car.heading+=steer*dt*(heli?1.05:.62)*clamp(Math.abs(car.speed)/14,.25,1);
  let vy=0;
  if(keys.Space)vy+=heli?11:(car.speed>17?13:0);
  if(keys.KeyC||keys.ShiftLeft||keys.ShiftRight)vy-=heli?10:11;
  if(!heli&&car.y>1&&car.speed<15)vy-=(15-car.speed)*.55; /* stall sink */
  car.y=clamp((car.y||0)+vy*dt,0,78);
  if(car.y<=0&&vy<0){car.y=0}
  car.x+=Math.sin(car.heading)*car.speed*dt;
  car.z+=Math.cos(car.heading)*car.speed*dt;
  car.x=clamp(car.x,WORLD.x0+6,WORLD.x1-6);car.z=clamp(car.z,WORLD.z0+6,WORLD.z1-6);
  if(car.y<1.2){const tmp={x:car.x,z:car.z};collide(tmp,2.2);car.x=tmp.x;car.z=tmp.z}
  car.mesh.position.set(car.x,car.y,car.z);car.mesh.rotation.y=car.heading;
  car.mesh.rotation.z=lerp(car.mesh.rotation.z,-steer*(heli?.3:.55),Math.min(1,dt*4));
  car.mesh.rotation.x=lerp(car.mesh.rotation.x,clamp(-vy*.022,-.3,.3)+(heli?throttle*.1:0),Math.min(1,dt*4));
  if(car.rotor)car.rotor.rotation.y+=dt*(car.y>0||throttle?34:6);
 }
 player.pos.set(car.x,car.y||0,car.z);player.heading=car.heading;
 $('speedVal').textContent=Math.round(Math.abs(car.speed)*3.6);
 camYaw=angLerp(camYaw,car.heading,Math.min(1,dt*(Math.abs(car.speed)>3?.85:.25)));
}
function updateTraffic(dt){
 for(const car of traffic){
  car.mesh.visible=Math.hypot(car.x-player.pos.x,car.z-player.pos.z)<132;
  if(car.deck){car.x+=car.dir*car.cruise*dt;
   if(car.x>205)car.x=-130;if(car.x<-130)car.x=205;
   car.mesh.position.set(car.x,7.78,car.z);continue}
  let target=car.cruise;
  /* red light stop (NS lanes only) */
  if(lightCycle.ns!=='green'){
   for(const cz of[-150,0,150]){const stopZ=cz-car.dir*13.5;
    const dist=(stopZ-car.z)*car.dir;
    if(dist>0&&dist<17)target=Math.min(target,Math.max(0,(dist-2.5)*.8))}}
  /* car ahead in same lane */
  for(const o of traffic){if(o===car||o.deck||o.lane!==car.lane)continue;
   const gap=(o.z-car.z)*car.dir;
   if(gap>0&&gap<11)target=Math.min(target,Math.max(0,o.speed*(gap-6)/5))}
  /* player / player car ahead */
  const pdx=player.pos.x-car.x,pdz=(player.pos.z-car.z)*car.dir;
  if(Math.abs(pdx)<2.4&&pdz>0&&pdz<13)target=0;
  car.speed=lerp(car.speed,target,Math.min(1,dt*(target<car.speed?2.2:.8)));
  car.z+=car.dir*car.speed*dt;
  if(car.z>268)car.z=-268;if(car.z<-268)car.z=268;
  car.x=car.lane;car.mesh.position.set(car.x,0.03,car.z);
  if(car.mesh.userData.wheels)for(const w of car.mesh.userData.wheels)w.rotation.x+=car.speed*dt/.4;
  car.mesh.rotation.y=car.dir<0?Math.PI:0;
  if(car.kind==='rickshaw'&&car.mesh.userData.legs){car.pedalPhase+=dt*car.speed*2.4;
   car.mesh.userData.legs[0].rotation.x=Math.sin(car.pedalPhase)*.75;
   car.mesh.userData.legs[1].rotation.x=Math.sin(car.pedalPhase+Math.PI)*.75}
  if(started&&Math.random()<dt*.012&&Math.hypot(car.x-player.pos.x,car.z-player.pos.z)<42)horn();
 }
}
function updateNPCs(dt){
 for(const n of npcs){const p=n.group.position;
  const distP=Math.hypot(p.x-player.pos.x,p.z-player.pos.z);
  n.group.visible=distP<48;if(!n.group.visible)continue;
  if(n.waveT>0){n.waveT-=dt;
   if(n.armR)n.armR.rotation.z=-2.4+Math.sin(performance.now()*.012)*.5;
  }else if(n.armR)n.armR.rotation.z=0;
  if(n.hopVy!==0||n.hopY>0){n.hopY+=n.hopVy*dt;n.hopVy-=12*dt;
   if(n.hopY<=0){n.hopY=0;n.hopVy=0}}
  /* jump aside from a moving vehicle (never hit) */
  const veh=player.mode==='drive'?player.vehicle:null;
  if(veh&&Math.abs(veh.speed)>4){const dx=p.x-veh.x,dz=p.z-veh.z,d=Math.hypot(dx,dz);
   if(d<6&&n.hopVy===0){n.hopVy=3.4;n.heading=Math.atan2(dx,dz);
    p.x+=dx/Math.max(d,.1)*1.6;p.z+=dz/Math.max(d,.1)*1.6}}
  if(n.waveT<=0){const [tx,tz]=n.route[n.wp];
   const dx=tx-p.x,dz=tz-p.z,d=Math.hypot(dx,dz);
   if(d<1.2)n.wp=(n.wp+1)%n.route.length;
   else{const want=Math.atan2(dx,dz);n.heading=angLerp(n.heading,want,Math.min(1,dt*4));
    p.x+=Math.sin(n.heading)*n.speed*dt;p.z+=Math.cos(n.heading)*n.speed*dt}}
  p.y=n.hopY;n.group.rotation.y=n.heading;
  n.acc+=dt;if(n.acc>.05){if(distP<44)n.mixer.update(n.acc);n.acc=0}}
}
function updateCamera(dt){
 const target=player.mode==='drive'&&player.vehicle?
  new THREE.Vector3(player.vehicle.x,(player.vehicle.y||0)+1.5,player.vehicle.z):
  new THREE.Vector3(player.pos.x,player.pos.y+1.65,player.pos.z);
 if(!started){const t=performance.now()*.00005;
  camera.position.set(10+Math.sin(t)*7,9.5,104);camera.lookAt(-16,3,-30);return}
 const dist=player.mode==='drive'?camDist+(player.vehicle&&(player.vehicle.fly||player.vehicle.boat)?7.5:3.5):camDist;
 const cx=target.x-Math.sin(camYaw)*Math.cos(camPitch)*dist;
 const cz=target.z-Math.cos(camYaw)*Math.cos(camPitch)*dist;
 const cy=target.y+Math.sin(camPitch)*dist;
 camera.position.lerp(new THREE.Vector3(cx,Math.max(cy,1.1),cz),Math.min(1,dt*7));
 if(camShake>0){camera.position.x+=(Math.random()-.5)*camShake*.55;
  camera.position.y+=(Math.random()-.5)*camShake*.4}
 camera.lookAt(target.x,target.y+.4,target.z);
 sun.position.set(player.pos.x-140,190,player.pos.z+90);
 sun.target.position.set(player.pos.x,0,player.pos.z);
}
function drawMinimap(){
 const c=$('minimap'),g=c.getContext('2d'),W=c.width;
 const scale=W/340,ox=W/2-player.pos.x*scale,oz=W/2-player.pos.z*scale;
 g.fillStyle='#7fc46a';g.fillRect(0,0,W,W);
 g.fillStyle='#2e8fc4';g.fillRect(0,0,ox-78*scale,W);               // sea
 g.fillStyle='#6fae5a';g.fillRect(ox-52*scale,0,24*scale,W);       // lake bank
 g.fillStyle='#a97c50';g.fillRect(ox-30*scale,0,9*scale,W);        // boardwalk
 g.fillStyle='#454c54';
 g.fillRect(ox-13*scale,0,29.5*scale,W);                            // boulevard
 g.fillRect(ox+84*scale,0,16*scale,W);                              // avenue
 for(const cz of[-150,0,150])g.fillRect(ox+12*scale,oz+cz*scale-8*scale,200*scale,16*scale);
 g.fillStyle='#57a84e';g.fillRect(ox-2.2*scale,0,4.4*scale,W);     // median
 g.fillStyle='#2e8fc4';g.fillRect(0,oz+293*scale,W,39*scale);       // Buriganga river
 g.fillStyle='#2e8fc4';g.fillRect(0,oz+332*scale,W,W);               // sea south
 g.fillStyle='#eed9a4';g.beginPath();g.arc(ox,oz+438*scale,58*scale,0,7);g.fill(); // island
 g.fillStyle='#57a84e';g.beginPath();g.arc(ox,oz+438*scale,42*scale,0,7);g.fill();
 g.fillStyle='#454c54';g.fillRect(ox-12*scale,oz+286*scale,24*scale,50*scale); // bridge
 const m=mission();
 g.fillStyle='#ffd23e';g.beginPath();
 g.arc(ox+m.x*scale,oz+m.z*scale,6+Math.sin(performance.now()*.006)*2,0,7);g.fill();
 g.strokeStyle='#8a5f00';g.stroke();
 g.fillStyle='#ffffff';
 for(const car of cars){g.fillRect(ox+car.x*scale-2,oz+car.z*scale-2,4,4)}
 const zones=[['Hatirjheel',-52,-70],['Metro Stn',0,-70],['Gulshan',92,34],
  ['Dhanmondi',-46,128],['Mirpur 10',0,225],['Stadium',-58,228],['Zoo',42,252],
  ['Airport',58,-240],['New Market',60,150],['Bank',34,-34],['Police Stn',122,64],
  ['Army Base',150,-60],['River Port',34,292],['Buriganga',-60,311],
  ['Saint Martin',0,438]];
 g.font='bold '+(bigMap?13:9)+'px Arial';g.textAlign='center';
 for(const [name,zx,zz] of zones){if(!bigMap&&!['Mirpur 10','Airport','Gulshan'].includes(name))continue;
  const lx=ox+zx*scale,ly=oz+zz*scale;
  if(lx<-30||lx>W+30||ly<-10||ly>W+10)continue;
  g.fillStyle='rgba(255,255,255,.88)';g.fillText(name,lx+1,ly+1);
  g.fillStyle='#0a3448';g.fillText(name,lx,ly)}
 g.save();g.translate(W/2,W/2);g.rotate(-player.heading+Math.PI);
 g.fillStyle='#e83a2e';g.beginPath();g.moveTo(0,-8);g.lineTo(5.5,6);g.lineTo(-5.5,6);
 g.closePath();g.fill();g.restore();
}

/* ---------------- boot + loop ---------------- */
let cityReady=false,carsReady=false;
function checkReady(){if(heroReady&&cityReady&&carsReady){
 const b=$('playBtn');b.disabled=false;b.textContent='PLAY';
 $('loadMsg').textContent='Dhaka ready — '+buildingsPlaced+' buildings, '+cars.length+' cars to drive.';
}}
if('ontouchstart'in window&&Math.min(innerWidth,innerHeight)<500)qualityHigh=false;
applyQuality();
$('qualityBtn').addEventListener('click',()=>{qualityHigh=!qualityHigh;applyQuality()});
$('playBtn').addEventListener('click',()=>{if(!heroReady)return;
 started=true;$('menu').style.display='none';$('hud').style.display='block';
 camYaw=player.heading;placeCheckpoint();
 camera.position.set(player.pos.x-Math.sin(camYaw)*8,4.6,player.pos.z-Math.cos(camYaw)*8);
 toast('Welcome to Porag Dhaka!')});
(async()=>{try{
 await Promise.all([buildCity(),buildCars(),buildNPCs(),buildPlayer(),buildPlanes()]);
 cityReady=true;carsReady=true;checkReady();
}catch(e){console.error(e);$('loadMsg').textContent='Loading problem — please refresh.'}})();

const clock=new THREE.Clock();let mapAcc=0,shadowAcc=1;
let frameNo=0;
function animate(){requestAnimationFrame(animate);
 let dt=Math.min(clock.getDelta(),.12);
 if(slowMo>0){slowMo-=dt;dt*=.38}
 if(!started&&(frameNo++%3))return;
 seaUniforms.uT.value+=dt;
 for(const c of clouds){c.position.x+=dt*1.6;if(c.position.x>560)c.position.x=-460}
 cpRing.rotation.z+=dt*1.4;
 if(started&&!paused){
  updateLights(dt);updateDoor(dt);updatePlayer(dt);updateDriving(dt);
  updateMetro(dt);updatePlane(dt);updateDamageFx(dt);
  updateTraffic(dt);updateNPCs(dt);updateRiver(dt);updateWalkers(dt);
  for(const c of[...traffic,...cars])if(c.lightBar){
   const ph=Math.sin(performance.now()*.014)>0;
   c.lightBar[0].emissiveIntensity=ph?2.2:.15;c.lightBar[1].emissiveIntensity=ph?.15:2.2}
  if(stars>0){starDecay-=dt;if(starDecay<=0){setStars(stars-1);starDecay=26}}
  /* mission check */
  const m=mission();
  const md=Math.hypot(player.pos.x-m.x,player.pos.z-m.z);
  $('missionDist').textContent=Math.round(md)+' m away · follow the yellow marker';
  if(md<m.r)completeMission();
  /* prompt */
  const pr=$('prompt');
  if(player.mode==='foot'&&!doorAnim){const car=nearestCar();
   if(car){pr.textContent=car.traffic?
     'Press E — ask driver politely for the '+car.name:
     'Press E — '+(car.fly?'fly':car.boat?'sail':'drive')+' the '+car.name;
    pr.style.display='block'}
   else pr.style.display='none'}
  else{pr.textContent='';pr.style.display='none'}
  if(toastT>0){toastT-=dt;if(toastT<=0)$('toast').style.display='none'}
  mapAcc+=dt;if(mapAcc>.12){mapAcc=0;drawMinimap();
   for(const b of buildingWraps)b.wrap.visible=
    Math.hypot(b.x-player.pos.x,b.z-player.pos.z)<255}
 }
 if(!started){updateMetro(dt);updatePlane(dt);updateRiver(dt)}
 updateCamera(dt);
 shadowAcc+=dt;if(shadowAcc>.6){shadowAcc=0;renderer.shadowMap.needsUpdate=true}
 renderer.render(scene,camera);
}
animate();
placeCheckpoint();

/* test hooks (headless verification) */
window.__scene=scene;window.__renderer=renderer;window.__dhaka={info:()=>({calls:renderer.info.render.calls,tris:renderer.info.render.triangles}),teleport:(x,z,heading)=>{player.pos.set(x,0,z);player.heading=heading;
  camYaw=heading;player.speed=0;
  if(player.mode==='drive'&&player.vehicle){const c=player.vehicle;
   c.x=x;c.z=z;c.heading=heading;c.speed=0;c.mesh.position.set(x,c.y||.03,z);c.mesh.rotation.y=heading}
  camera.position.set(x-Math.sin(heading)*9,(player.vehicle?(player.vehicle.y||0):0)+5,z-Math.cos(heading)*9)},
 stoppedTraffic:()=>{const c=traffic.find(c=>!c.deck&&Math.abs(c.speed)<1.6);
  return c?{x:c.x,z:c.z,kind:c.kind,speed:c.speed}:null},
 state:()=>({ready:heroReady&&cityReady&&carsReady,started,
 mode:player.mode,x:+player.pos.x.toFixed(1),z:+player.pos.z.toFixed(1),
 heading:+player.heading.toFixed(2),speed:+(player.mode==='drive'&&player.vehicle?
  player.vehicle.speed:player.speed).toFixed(1),
 money,mission:missionIdx,nextCp:{x:mission().x,z:mission().z},
 cars:cars.length,traffic:traffic.length,npcs:npcs.length,buildings:buildingsPlaced,
 light:lightCycle.ns,damage:player.vehicle?Math.round(player.vehicle.damage):0,
 quality:qualityHigh?'high':'low',
 metroZ:metroTrains.length?Math.round(metroTrains[0].group.position.z):null,
 garageDist:Math.round(Math.hypot(player.pos.x-GARAGE.ringX,player.pos.z-GARAGE.ringZ)),
 y:+(player.vehicle?(player.vehicle.y||0):player.pos.y).toFixed(1),
 kind:player.vehicle?player.vehicle.kind:null,stars,
 swimming:!!player.swimming,door:doorAnim?doorAnim.phase:null})};
