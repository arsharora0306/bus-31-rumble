import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {FontLoader} from 'three/addons/loaders/FontLoader.js'
import {TextGeometry} from 'three/addons/geometries/TextGeometry.js'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
globalThis.FileReader=class{
  async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend?.()}
  async readAsDataURL(blob){this.result='data:application/octet-stream;base64,'+Buffer.from(await blob.arrayBuffer()).toString('base64');this.onloadend?.()}
}
const scene=new T.Scene();scene.name='AA_CHAMPIONSHIP_STADIUM'
const mats={
  apron:new T.MeshStandardMaterial({color:'#18181B',roughness:.87}),
  blue:new T.MeshStandardMaterial({color:'#E2E8F0',roughness:.91}),
  seat:new T.MeshStandardMaterial({color:'#1D4ED8',roughness:.47,metalness:.12}),
  steel:new T.MeshStandardMaterial({color:'#8e969e',metalness:.8,roughness:.32}),
  concrete:new T.MeshStandardMaterial({color:'#55565d',roughness:.96}),
  wood:new T.MeshStandardMaterial({color:'#A16207',roughness:.67}),
  gold:new T.MeshStandardMaterial({color:'#d4a55e',roughness:.4,metalness:.58}),
  red:new T.MeshStandardMaterial({color:'#9e292e',roughness:.86}),
  black:new T.MeshStandardMaterial({color:'#1E293B',roughness:.57}),
  white:new T.MeshStandardMaterial({color:'#f4f1df',roughness:.5}),
  lamp:new T.MeshStandardMaterial({color:'#ffffff',emissive:'#fff8e7',emissiveIntensity:2}),
  frontRail:new T.MeshStandardMaterial({color:'#1E293B',transparent:true,opacity:.13,depthWrite:false,roughness:.6}),
  frontFence:new T.MeshStandardMaterial({color:'#64748B',transparent:true,opacity:.05,depthWrite:false,metalness:.75,roughness:.35}),
  fence:new T.MeshStandardMaterial({color:'#64748B',metalness:.75,roughness:.35,transparent:true,opacity:.16,depthWrite:false}),
}
const batches=new Map()
function add(geometry,material,position=[0,0,0],rotation=[0,0,0]){
  const mesh=new T.Mesh(geometry,material);mesh.position.set(...position);mesh.rotation.set(...rotation);mesh.updateMatrix()
  const g=geometry.index?geometry.toNonIndexed():geometry.clone()
  g.applyMatrix4(mesh.matrix)
  const list=batches.get(material)||[];list.push(g);batches.set(material,list);geometry.dispose()
}
function box(size,position,material,rotation=[0,0,0]){add(new T.BoxGeometry(...size),material,position,rotation)}
function beam(a,b,r,material){
  const va=new T.Vector3(...a),vb=new T.Vector3(...b),d=vb.clone().sub(va)
  const g=new T.CylinderGeometry(r,r,d.length(),6).toNonIndexed()
  const matrix=new T.Matrix4().compose(va.add(vb).multiplyScalar(.5),new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()),new T.Vector3(1,1,1))
  g.applyMatrix4(matrix)
  const list=batches.get(material)||[];list.push(g);batches.set(material,list)
}
add(new T.CylinderGeometry(5.5,5.5,1.1,8),mats.apron,[0,.55,0],[0,Math.PI/8,0])
add(new T.CircleGeometry(5.48,8),mats.blue,[0,1.101,0],[-Math.PI/2,0,Math.PI/8])
box([36,.12,32],[0,-.08,0],mats.wood)
for(let x=-18;x<18;x+=.55)box([.012,.006,32],[x,-.015,0],mats.black)
box([3,.015,10],[0,.012,-10],mats.red)
for(const side of [-1,1]){
  for(let i=0;i<5;i++)box([1.8,.22,.38],[side*(5.2+i*.33),.99-i*.2,0],mats.steel)
  beam([side*5.15,1.8,-.83],[side*6.7,.75,-.83],.035,mats.steel)
  beam([side*5.15,1.8,.83],[side*6.7,.75,.83],.035,mats.steel)
}
const points=Array.from({length:8},(_,i)=>[Math.cos((i+.5)*Math.PI/4)*5.2,Math.sin((i+.5)*Math.PI/4)*5.2])
for(let i=0;i<8;i++){
  const [ax,az]=points[i],[bx,bz]=points[(i+1)%8]
  beam([ax,1.1,az],[ax,3.15,az],.08,mats.steel)
  box([.25,1.75,.25],[ax,2.05,az],i<4?mats.red:mats.black)
  for(const y of [1.18,3.12])beam([ax,y,az],[bx,y,bz],.055,az>0&&bz>0?mats.frontRail:mats.black)
  // Crossing thin mesh strands with low-opacity material preserve fighter visibility.
  const width=Math.hypot(bx-ax,bz-az)
  for(let u=0;u<width;u+=.18){
    for(const slope of [-1,1]){
      const v=Math.min(width,u+1.88)
      const p=t=>[ax+(bx-ax)*t/width,az+(bz-az)*t/width]
      const [x1,z1]=p(u),[x2,z2]=p(v)
      beam([x1,slope>0?1.2:3.08,z1],[x2,slope>0?1.2+(v-u):3.08-(v-u),z2],.004,az>0&&bz>0?mats.frontFence:mats.fence)
    }
  }
  const mid=[(ax+bx)/2,(az+bz)/2]
  box([2.5,.5,.045],[mid[0],.56,mid[1]],i%2?mats.red:mats.gold,[0,Math.atan2(bx-ax,bz-az)+Math.PI/2,0])
}
function chair(x,y,z,angle=0){
  const rot=[0,angle,0]
  box([.43,.07,.42],[x,y+.43,z],mats.seat,rot)
  box([.43,.4,.065],[x,y+.66,z-.18],mats.seat,rot)
  for(const dx of [-.17,.17])beam([x+dx,y,z-.15],[x+dx,y+.44,z+.14],.016,mats.steel)
}
for(const side of [-1,1])for(let row=0;row<3;row++)for(let col=0;col<12;col++)chair(side*(7+row*.65),0,(col-5.5)*.63,side*Math.PI/2)
for(let row=0;row<9;row++){
  const y=row*.38,z=-8-row*.64
  box([29,.38,.67],[0,y-.12,z],mats.concrete)
  for(let col=0;col<39;col++){if(col%13<2)continue;chair((col-19)*.66,y,z)}
}
for(const side of [-1,1])for(let row=0;row<7;row++){
  box([.7,.38,22],[side*(11+row*.7),row*.4-.12,1],mats.concrete)
  for(let col=0;col<24;col++)chair(side*(11+row*.7),row*.4,(col-11.5)*.75,side*Math.PI/2)
}
box([3.5,.16,1],[0,.83,6.9],mats.black)
for(const x of [-1.5,1.5])box([.13,.8,.7],[x,.4,6.9],mats.black)
chair(-.8,0,7.8);chair(.8,0,7.8)
box([29,.55,.15],[0,5.1,-14.2],mats.black)
for(let i=0;i<18;i++)box([1.1,.07,.02],[(i-8.5)*1.5,5.1,-14.1],i%2?mats.gold:mats.red)
for(const z of [-6,6]){
  for(const y of [7.3,7.8])beam([-7,y,z],[7,y,z],.055,mats.steel)
  for(let x=-7;x<7;x++)beam([x,7.3,z],[x+1,7.8,z],.028,mats.steel)
}
for(const x of [-7,7]){
  for(const y of [7.3,7.8])beam([x,y,-6],[x,y,6],.055,mats.steel)
  for(let z=-6;z<6;z++)beam([x,7.3,z],[x,7.8,z+1],.028,mats.steel)
}
for(let i=0;i<24;i++){
  const angle=i*Math.PI/12,x=Math.cos(angle)*6.6,z=Math.sin(angle)*5.8
  add(new T.CylinderGeometry(.15,.2,.35,10),mats.black,[x,7.1,z],[.15*Math.cos(angle),0,.15*Math.sin(angle)])
  add(new T.CircleGeometry(.15,10),mats.lamp,[x,6.91,z],[Math.PI/2,0,0])
}
const font=new FontLoader().parse(JSON.parse(await readFile('node_modules/three/examples/fonts/helvetiker_bold.typeface.json','utf8')))
const logo=new TextGeometry('AA FIGHTERS',{font,size:.48,depth:.003,curveSegments:3})
logo.computeBoundingBox()
const width=logo.boundingBox.max.x-logo.boundingBox.min.x
add(logo,mats.black,[-width/2,1.11,.22],[-Math.PI/2,0,0])
for(const [material,geometries]of batches){
  const merged=mergeGeometries(geometries,false)
  const mesh=new T.Mesh(merged,material);mesh.name='Stadium_'+Object.keys(mats).find(key=>mats[key]===material);scene.add(mesh)
  for(const g of geometries)g.dispose()
}
const markers={P1_SPAWN:[-2,1.1,0],P2_SPAWN:[2,1.1,0],CAM_BROADCAST:[0,2.7,7.6],CAM_DYNAMIC:[-3.4,2.3,5.2],CAM_CLOSE:[0,2.2,4.4],CAM_TOP:[0,8.5,4.5]}
for(const [name,position]of Object.entries(markers)){const node=new T.Object3D();node.name=name;node.position.set(...position);scene.add(node)}
await mkdir('web/public/models/arena',{recursive:true})
const data=await new GLTFExporter().parseAsync(scene,{binary:true})
await writeFile('web/public/models/arena/stadium.glb',Buffer.from(data))
console.log('stadium.glb exported:',data.byteLength,'bytes;',batches.size,'material batches')
