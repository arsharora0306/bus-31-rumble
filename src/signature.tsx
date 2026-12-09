import { useMemo } from 'react'
import { DoubleSide, Shape } from 'three'
import type { Fighter } from './assets'

type Vec=[number,number,number]
function BurstRing({radius,opacity,color}:{radius:number,opacity:number,color:string}){
  return <mesh rotation={[-Math.PI/2,0,0]} position={[0,.04,0]} scale={Math.max(.05,radius)}>
    <ringGeometry args={[.88,1,48]}/><meshBasicMaterial color={color} transparent opacity={opacity} side={DoubleSide} depthWrite={false}/>
  </mesh>
}
function IceCream({at,rotation,opacity}:{at:Vec,rotation:number,opacity:number}) {
  const heart=useMemo(()=>{
    const s=new Shape()
    s.moveTo(0,-.13)
    s.bezierCurveTo(-.1,-.03,-.27,.06,-.22,.2)
    s.bezierCurveTo(-.17,.32,-.035,.29,0,.18)
    s.bezierCurveTo(.05,.29,.18,.32,.23,.2)
    s.bezierCurveTo(.28,.06,.12,-.04,0,-.13)
    return s
  },[])
  return <group position={at} rotation={[0,rotation,.25]}>
    <mesh><extrudeGeometry args={[heart,{depth:.08,bevelEnabled:false}]}/><meshStandardMaterial color="#fff2ba" emissive="#ff5a9d" emissiveIntensity={.66} transparent opacity={opacity}/></mesh>
    <mesh position={[0,-.21,.04]}><coneGeometry args={[.105,.28,6]}/><meshStandardMaterial color="#ffc78e" roughness={.75}/></mesh>
  </group>
}
function HorseEcho({at,opacity}:{at:Vec,opacity:number}) {
  const silhouette: {at:Vec, size:Vec, roll:number}[]=[
    {at:[0,0,0],size:[.51,.23,.13],roll:0},{at:[.23,.19,0],size:[.14,.31,.13],roll:-.48},{at:[.36,.32,0],size:[.24,.12,.12],roll:0},
    {at:[-.12,-.19,.03],size:[.08,.29,.07],roll:-.55},{at:[.18,-.19,0],size:[.075,.26,.07],roll:.64},{at:[-.32,-.045,0],size:[.23,.075,.06],roll:.58},
  ]
  return <group position={at}>{silhouette.map((part,i)=><mesh key={i} position={part.at} rotation={[0,0,part.roll]}><boxGeometry args={part.size}/><meshBasicMaterial color="#83ffe3" transparent opacity={opacity} depthWrite={false}/></mesh>)}</group>
}
export function SignatureEffect({fighter,age,at,direction}:{fighter:Fighter,age:number,at:Vec,direction:number}) {
  const fade=Math.max(0,1-age/1.45)
  const id=fighter.id
  const pulse=Math.max(0,age-.2)
  if(fade===0) return null
  return <group position={at}>
    {(id==='arsh'||id==='harshit') && <>
      <BurstRing radius={pulse*6.5} color={id==='arsh'?'#ffc024':'#ff8845'} opacity={fade}/>
      <BurstRing radius={pulse*4} color="#ff2547" opacity={fade*.6}/>
      {Array.from({length:9},(_,i)=><mesh key={i} position={[Math.cos(i*.7)*pulse*1.9,.06,Math.sin(i*.7)*pulse*1.9]} rotation={[-Math.PI/2,0,i*.7]}><planeGeometry args={[pulse*1.45,.037]}/><meshBasicMaterial color="#ffd495" transparent opacity={fade}/></mesh>)}
    </>}
    {id==='paras' && Array.from({length:6},(_,i)=>{
      const t=age-i*.09
      return t>0?<IceCream key={i} at={[direction*t*7,1.2+Math.sin(t*9)*.24,Math.sin(i*4)*.27]} rotation={t*5} opacity={fade}/>:null
    })}
    {id==='rudra' && <group position={[direction*4.3*Math.sin(age*Math.PI/1.45),1.16,Math.sin(age*4)*.63]} rotation={[age*9,0,age*17]}>
      <mesh><torusGeometry args={[.44,.11,10,24]}/><meshStandardMaterial color="#392350" emissive="#d288ff" emissiveIntensity={1.1}/></mesh>
      {Array.from({length:12},(_,i)=><mesh key={i} position={[Math.cos(i*Math.PI/6)*.45,Math.sin(i*Math.PI/6)*.45,0]}><sphereGeometry args={[.14,8,6]}/><meshStandardMaterial color="#46293b" emissive="#ac52d5" emissiveIntensity={.43}/></mesh>)}
    </group>}
    {(id==='diku'||id==='abhishek') && Array.from({length:24},(_,i)=>{
      const angle=i*.89+age*15
      const y=i*.105
      const radius=(1.18-y*.25)*Math.min(1,age*6)
      return <mesh key={i} position={[Math.cos(angle)*radius+direction*age*.72,y,Math.sin(angle)*radius]} rotation={[y,angle,angle]}>
        {id==='diku'?<boxGeometry args={[.45,.034,.045]}/>:<sphereGeometry args={[.132,5,4]}/>}
        <meshBasicMaterial color={id==='diku'?(i%2?'#71faff':'#ffd600'):'#a6ff43'} transparent opacity={fade} depthWrite={false}/>
      </mesh>
    })}
    {id==='abhinav' && <>
      <mesh rotation={[-Math.PI/2,0,0]} position={[direction*.72,.07,0]} scale={.28+age*.88}><circleGeometry args={[1.15,16]}/><meshBasicMaterial color="#60f929" transparent opacity={fade*.73}/></mesh>
      {Array.from({length:9},(_,i)=><mesh key={i} position={[direction*.72+Math.cos(i*3)*age,.1+(age*1.65+i*.16)%1.05,Math.sin(i*3)*age]}><sphereGeometry args={[.055+i%3*.021,8,6]}/><meshBasicMaterial color="#aaff60" transparent opacity={fade}/></mesh>)}
    </>}
    {id==='inder' && <>
      {[-1,0,1].map(i=><mesh key={i} position={[direction*.7,.14,i*.09]} rotation={[.5,0,i*.85]}><torusGeometry args={[.25,.044,7,13,2]}/><meshStandardMaterial color="#ffd940" emissive="#d89908" emissiveIntensity={.49}/></mesh>)}
      {Array.from({length:12},(_,i)=><mesh key={i} position={[direction*(.35+i*.16),1.37+Math.sin(i*2+age*26)*.19,Math.cos(i+age*12)*.11]} rotation={[0,0,Math.cos(i+age*21)*.87]}><boxGeometry args={[.21,.027,.03]}/><meshBasicMaterial color="#bdfbff" transparent opacity={fade}/></mesh>)}
    </>}
    {id==='bhullar' && <>
      <mesh position={[direction*.39,1.75+Math.sin(age*6)*.24,.22]} rotation={[0,0,age*3]}><cylinderGeometry args={[.08,.105,.35,12]}/><meshStandardMaterial color="#1af269" emissive="#09ef40" emissiveIntensity={1.22}/></mesh>
      {Array.from({length:12},(_,i)=><mesh key={i} position={[Math.cos(i*2+age)*(.38+age*.4),.28+(age*2+i*.26)%2.25,Math.sin(i*2+age)*(.33+age*.33)]}><sphereGeometry args={[.13+i%3*.036,8,6]}/><meshBasicMaterial color="#30ff87" transparent opacity={fade*.38} depthWrite={false}/></mesh>)}
    </>}
    {id==='kavya' && Array.from({length:4},(_,i)=><HorseEcho key={i} at={[direction*(age*5-i*.65),.74+Math.sin(age*25+i)*.16,i%2?.32:-.32]} opacity={fade*(1-i*.17)}/>)}
  </group>
}
