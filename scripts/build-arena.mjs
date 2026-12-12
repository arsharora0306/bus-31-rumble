import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {writeFile} from 'node:fs/promises'
globalThis.FileReader=class{
  async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend?.()}
  async readAsDataURL(blob){this.result='data:application/octet-stream;base64,'+Buffer.from(await blob.arrayBuffer()).toString('base64');this.onloadend?.()}
}
const scene=new T.Scene()
const steel=new T.MeshStandardMaterial({color:'#423e40',metalness:.8,roughness:.36})
const gold=new T.MeshStandardMaterial({color:'#a48251',metalness:.65,roughness:.42})
function beam(a,b,r=.045,material=steel){
  const delta=new T.Vector3().subVectors(b,a)
  const mesh=new T.Mesh(new T.CylinderGeometry(r,r,delta.length(),6),material)
  mesh.position.copy(a).add(b).multiplyScalar(.5)
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize())
  scene.add(mesh)
}
for(const z of [-4.3,4.3]){
  for(const y of [6.5,7]){
    beam(new T.Vector3(-6,y,z),new T.Vector3(6,y,z))
    for(let x=-6;x<6;x++)beam(new T.Vector3(x,6.5,z),new T.Vector3(x+1,7,z),.028)
  }
  for(const x of [-6,6]){
    beam(new T.Vector3(x,0,z),new T.Vector3(x,7,z),.08)
    beam(new T.Vector3(x-.3,0,z),new T.Vector3(x-.3,7,z),.045)
    for(let y=0;y<7;y++)beam(new T.Vector3(x,y,z),new T.Vector3(x-.3,y+1,z),.025)
  }
}
for(const x of [-6,6])beam(new T.Vector3(x,7,-4.3),new T.Vector3(x,7,4.3),.065,gold)
const result=await new GLTFExporter().parseAsync(scene,{binary:true})
await writeFile('web/public/models/arena/stadium-truss.glb',Buffer.from(result))
console.log('Original modular stadium truss exported.')
