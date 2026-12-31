"use client";

import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { CanvasTexture, Group, SRGBColorSpace } from "three";
import { ATM, NPCS, PLACES, WORLD, type Place, type Point } from "@/game/city";
import { FLOORS, FURNITURE, HOME, HOME_DIVIDERS, WALLS, footprint, type Furnishing, type FurnitureId } from "@/game/life";
import type { Avatar } from "@/types/game";

export const SCALE = .028;
type Vector = [number, number, number];
type Click = (e: ThreeEvent<MouseEvent>) => void;

function Block({ at, size, color, shadow = true }: { at: Vector; size: Vector; color: string; shadow?: boolean }) {
  return <mesh position={at} castShadow={shadow} receiveShadow><boxGeometry args={size} /><meshStandardMaterial color={color} roughness={.86} /></mesh>;
}

function Orb({ at, size, color }: { at: Vector; size: Vector; color: string }) {
  return <mesh position={at} scale={size} castShadow><sphereGeometry args={[1, 10, 7]} /><meshStandardMaterial color={color} roughness={.82} /></mesh>;
}

function Tube({ at, radii, height, color }: { at: Vector; radii: [number, number]; height: number; color: string }) {
  return <mesh position={at} castShadow receiveShadow><cylinderGeometry args={[radii[0], radii[1], height, 12]} /><meshStandardMaterial color={color} roughness={.8} /></mesh>;
}

function Ground({ w, h, color, onClick, onMove }: { w: number; h: number; color: string; onClick: Click; onMove?: (e: ThreeEvent<PointerEvent>) => void }) {
  return <mesh position={[w*SCALE/2, -.025, h*SCALE/2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow onClick={onClick} onPointerMove={onMove}>
    <planeGeometry args={[w*SCALE,h*SCALE]} /><meshStandardMaterial color={color} />
  </mesh>;
}

export function Sign({ text, at, size=1.6, gold=false }: { text: string; at: Vector; size?: number; gold?: boolean }) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width=512; canvas.height=128;
    const c=canvas.getContext("2d")!;
    c.beginPath(); c.roundRect(12,12,488,100,36); c.fillStyle=gold?"#ffe18b":"#fff0cc"; c.fill();
    c.strokeStyle="#76503c"; c.lineWidth=7; c.stroke();
    c.font="bold 44px Tahoma,Arial"; c.textAlign="center"; c.textBaseline="middle";
    c.fillStyle="#243845"; c.fillText(text,256,64,440);
    const map=new CanvasTexture(canvas); map.colorSpace=SRGBColorSpace; return map;
  }, [text,gold]);
  useEffect(() => () => texture.dispose(),[texture]);
  return <sprite position={at} scale={[size,size*.25,1]} raycast={() => null}><spriteMaterial map={texture} transparent depthWrite={false} /></sprite>;
}

function Tree({ at, orange=false }: { at: Vector; orange?: boolean }) {
  return <group position={at}>
    <Tube at={[0,.45,0]} radii={[.10,.15]} height={.9} color="#92613e" />
    <Orb at={[0,1.22,0]} size={[.55,.65,.51]} color="#527f57" />
    <Orb at={[-.22,1.29,.21]} size={[.41,.4,.4]} color="#7aa15a" />
    <Orb at={[.27,1.46,-.08]} size={[.35,.42,.34]} color="#639350" />
    {orange && [[-.34,1.38,.55],[.23,1.45,.42],[.4,1.22,.35]].map(([x,y,z])=><Orb key={x} at={[x,y,z]} size={[.09,.09,.09]} color="#f0ac49" />)}
  </group>;
}

function Flowers({ at, pink=true }: { at:Vector; pink?:boolean }) {
  return <group position={at}>
    <Block at={[0,.09,0]} size={[.86,.18,.38]} color="#be8664" />
    {[-.29,-.09,.11,.31].map((x,i)=><group key={x} position={[x,0,0]}>
      <Orb at={[0,.25,0]} size={[.16,.14,.15]} color="#568058" />
      <Orb at={[.01,.36,i%2*.08]} size={[.085,.06,.085]} color={pink ? i%2 ? "#f29eab" : "#c94e79" : "#fbc965"} />
    </group>)}
  </group>;
}

function LampPost({ at }: { at:Vector }) {
  return <group position={at}>
    <Tube at={[0,.56,0]} radii={[.045,.075]} height={1.12} color="#2a6967" />
    <Block at={[0,1.16,0]} size={[.21,.26,.21]} color="#e1bd70" />
    <Tube at={[0,1.35,0]} radii={[.05,.17]} height={.15} color="#275d5f" />
  </group>;
}

const facade = ["#f0d7b1","#eaceaa","#f5e1be","#e5bd93"];

function Building({ place, active, onClick }: { place: Place; active: boolean; onClick: Click }) {
  const x = place.x*SCALE, z=place.y*SCALE, w=place.w*SCALE, d=place.h*SCALE;
  const bank=place.id==="bank", stall=place.id==="business" || place.id==="future";
  const height = bank ? 2.95 : stall ? 1.95 : 2.48;
  const body = facade[(place.x + place.y) % facade.length];
  const tone=bank?"#316f77":place.id==="shopping"?"#4d9d97":place.color;
  const roof=bank?"#cd855e":stall?"#a75e40":"#cd7359";
  return <group position={[x+w/2,0,z+d/2]} onClick={onClick}>
    <Block at={[0,.09,0]} size={[w+.25,.18,d+.24]} color="#cfa787" />
    <Block at={[0,height/2,0]} size={[w,height,d]} color={body} />
    <Block at={[0,height-.1,0]} size={[w+.13,.18,d+.12]} color="#f4e3bf" />
    <mesh position={[0,height+.39,0]} rotation={[0,Math.PI/4,0]} scale={[w*.74,1,d*.74]} castShadow receiveShadow>
      <cylinderGeometry args={[.21,1,.84,4]} /><meshStandardMaterial color={roof} roughness={.98} />
    </mesh>
    <Block at={[0,height+.05,0]} size={[w+.22,.15,d+.2]} color="#b76d4b" />
    {!stall && <Block at={[w*.3,height+.5,-d*.13]} size={[.38,.73,.4]} color="#b9785b" />}
    <Block at={[0,.75,d/2+.065]} size={[.78,1.5,.16]} color="#715242" />
    <Block at={[0,.69,d/2+.16]} size={[.64,1.37,.07]} color={tone} />
    <Block at={[.2,.65,d/2+.22]} size={[.11,.07,.07]} color="#f6c469" />
    <Block at={[0,.08,d/2+.34]} size={[1.3,.16,.68]} color="#cfb798" />
    {[-1,1].map(side=><group key={side} position={[w*.32*side,0,0]}>
      <Block at={[0,1.25,d/2+.05]} size={[.75,.91,.12]} color="#8c6952" />
      <Block at={[0,1.25,d/2+.125]} size={[.62,.76,.045]} color="#4d8995" />
      <Block at={[0,1.25,d/2+.16]} size={[.048,.76,.05]} color="#e4d8ac" />
      <Block at={[0,1.24,d/2+.16]} size={[.62,.046,.05]} color="#e4d8ac" />
      <Flowers at={[0,.68,d/2+.19]} pink={side===1} />
      {bank && <Tube at={[side*.37,1.21,d/2+.11]} radii={[.13,.14]} height={2.25} color="#fbebc9" />}
    </group>)}
    {stall || place.id==="shopping" ? [-2,-1,0,1,2].map((n)=><Block key={n} at={[n*.35,1.74,d/2+.38]} size={[.35,.095,.64]} color={n%2===0 ? tone : "#fff0ce"} />):null}
    <Sign text={place.name} at={[0,height+.74,d/2+.1]} size={2.34} gold={active} />
    {active && <mesh position={[0,.06,d/2+.80]} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[.43,.57,28]} /><meshBasicMaterial color="#f0ac3c" /></mesh>}
  </group>;
}

function CoastalWater() {
  const waves=useRef<Group>(null), boat=useRef<Group>(null);
  useFrame(({clock})=>{
    if(waves.current) waves.current.position.x=Math.sin(clock.elapsedTime*.7)*.29;
    if(boat.current) {boat.current.position.y=.12+Math.sin(clock.elapsedTime*1.1)*.07;boat.current.rotation.z=Math.sin(clock.elapsedTime*1.1)*.035;}
  });
  return <>
    <Block at={[21,-.07,-.37]} size={[42,.28,.66]} color="#e2c39a" shadow={false} />
    <Block at={[43,.03,14]} size={[.55,.18,25]} color="#dfbf96" shadow={false} />
    <group ref={waves}>
      {[[31,-1.2],[32.5,-2.3],[36,-1.6],[38,-3.3],[45,3.0],[47,5.5],[46,12],[44,17.4],[46,23]].map(([x,z],i)=>
        <Block key={i} at={[x,-.12,z]} size={[i%2?.54:1.04,.024,.044]} color="#c6e8df" shadow={false}/>)}
    </group>
    <group ref={boat} position={[44.8,.12,3]} rotation={[0,.45,0]}>
      <mesh position={[0,.09,0]} scale={[.43,.17,.80]}><sphereGeometry args={[1,10,6]}/><meshStandardMaterial color="#b76a4d"/></mesh>
      <Block at={[0,.54,0]} size={[.04,1.04,.04]} color="#74533e" />
      <mesh position={[.032,.70,.07]} rotation={[0,0,-.17]}><planeGeometry args={[.53,.81]}/><meshStandardMaterial color="#fff4d7" side={2}/></mesh>
    </group>
  </>;
}

export function TownModels({ pickGround, open, onNpc, onATM, objective }: {pickGround: Click; open: (p:Place)=>void; onNpc:(i:number)=>void; onATM:()=>void; objective: string|null}) {
  return <group>
    <Block at={[WORLD.w*SCALE/2,-.25,WORLD.h*SCALE/2]} size={[60,.2,47]} color="#72baca" shadow={false} />
    <CoastalWater />
    <Ground w={WORLD.w} h={WORLD.h} color="#a8bd89" onClick={pickGround} />
    {[318,650,912].map(y=><group key={y}>
      <Block at={[WORLD.w*SCALE/2,.006,y*SCALE]} size={[WORLD.w*SCALE,.025,1.92]} color="#e9ceaa" shadow={false} />
      <Block at={[WORLD.w*SCALE/2,.024,y*SCALE]} size={[WORLD.w*SCALE,.03,1.33]} color="#bca99a" shadow={false} />
      {Array.from({length:20},(_,i)=><Block key={i} at={[i*2.15+.45,.043,y*SCALE]} size={[.48,.016,.045]} color="#eee0bf" shadow={false} />)}
    </group>)}
    {[365,750,1128].map(x=><Block key={x} at={[x*SCALE,.023,WORLD.h*SCALE/2]} size={[1.30,.025,WORLD.h*SCALE]} color="#d5bc9b" shadow={false} />)}
    {PLACES.filter(p=>p.h).map(p=><Building place={p} active={p.id===objective} key={p.id} onClick={e=>{ e.stopPropagation(); open(p); }} />)}
    <group position={[750*SCALE,0,444*SCALE]} onClick={e=>{e.stopPropagation(); open(PLACES.find(p=>p.id==="park")!);}}>
      <Tube at={[0,.05,0]} radii={[2.22,2.28]} height={.1} color="#ddc59f" />
      <Tube at={[0,.25,0]} radii={[.85,.94]} height={.37} color="#f8e0b5" />
      <Tube at={[0,.445,0]} radii={[.72,.72]} height={.03} color="#69b7c8" />
      <Tube at={[0,.62,0]} radii={[.105,.18]} height={.37} color="#e8d6a6" />
      <Tube at={[0,.83,0]} radii={[.36,.23]} height={.13} color="#f1d9a8" />
      <Orb at={[0,1.05,0]} size={[.075,.23,.075]} color="#b7e5df" />
    </group>
    {[[61,238],[302,228],[667,180],[847,255],[1090,121],[1435,243],[95,563],[395,477],[599,413],[931,468],[1004,529],[1450,549],[58,867],[366,824],[704,792],[904,830],[1031,790],[1409,884]].map(([x,y],i)=><Tree key={x} at={[x*SCALE,0,y*SCALE]} orange={i%2===0} />)}
    {[[569,448],[683,429],[836,429],[957,483],[433,567],[604,565],[918,577],[1071,563],[1108,754],[380,311]].map(([x,y],i)=><Flowers key={x} at={[x*SCALE,0,y*SCALE]} pink={i%3!==0} />)}
    {[[328,297],[691,297],[814,294],[1111,291],[385,622],[723,606],[876,608],[1151,640],[679,883],[1064,880]].map(([x,y])=><LampPost key={x} at={[x*SCALE,0,y*SCALE]} />)}
    <group position={[ATM.x*SCALE,0,(ATM.y-16)*SCALE]} onClick={e=>{e.stopPropagation();onATM();}}>
      <Block at={[0,.59,0]} size={[.59,1.18,.42]} color="#3f8284" />
      <Block at={[0,.85,.23]} size={[.38,.33,.06]} color="#b2d8ca" />
      <Block at={[0,.56,.25]} size={[.21,.06,.045]} color="#264a56" />
      <Sign text="دستگاه بانک" at={[0,1.47,0]} size={1.42} />
      {objective === "atm" && <Orb at={[0,1.95,0]} size={[.14,.18,.14]} color="#ffd361" />}
    </group>
    {NPCS.map((npc,i)=><Npc key={npc.name} index={i} onClick={()=>onNpc(i)} />)}
  </group>;
}

const ROUTINES: Point[][] = [
  [{x:810,y:540},{x:835,y:590},{x:819,y:646},{x:800,y:555}],
  [{x:593,y:279},{x:625,y:318},{x:687,y:309},{x:620,y:276}],
  [{x:1055,y:281},{x:1090,y:315},{x:1020,y:320},{x:995,y:272}],
  [{x:1365,y:596},{x:1330,y:620},{x:1270,y:614},{x:1325,y:566}],
  [{x:916,y:655},{x:869,y:653},{x:821,y:629},{x:898,y:616}],
];
export function npcAt(index: number, minutes: number): Point {
  const route=ROUTINES[index];
  const phase=(minutes/(180+index*14))%route.length;
  const a=route[Math.floor(phase)], b=route[(Math.floor(phase)+1)%route.length];
  const u=phase%1,t=u*u*(3-2*u);
  return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
}
export type Pose = { at:Point; yaw:number; walking:boolean; activity?:string; minutes:number; speed: number };
function Npc({ index, onClick }: {index:number;onClick:()=>void}) {
  const root=useRef<Group>(null);
  const cityTime=useRef(0);
  useFrame(({clock,scene}, dt)=>{
    cityTime.current=Number(scene.userData.minutes ?? 420);
    const at=npcAt(index,cityTime.current);
    if(root.current) {
      root.current.position.lerp({x:at.x*SCALE,y:Math.sin(clock.elapsedTime*3+index)*.027,z:at.y*SCALE},Math.min(1,dt*4));
      root.current.rotation.y=.56+Math.sin(clock.elapsedTime*.28+index)*.35;
    }
  });
  const a=NPCS[index].at;
  return <group ref={root} position={[a.x*SCALE,0,a.y*SCALE]} onClick={e=>{e.stopPropagation();onClick();}}>
    <CharacterModel color={NPCS[index].color} />
    <Sign text={NPCS[index].name.split("،")[0]} at={[0,1.72,0]} size={.91} />
  </group>;
}

function CharacterModel({ avatar, color, legs, helmet, carried }: {avatar?:Avatar;color:string;legs?:RefObject<Group|null>[];helmet?:boolean;carried?:boolean}) {
  const fur = !avatar ? "#e4b18a" : {fox:"#e28f54",panda:"#eee5d9",cat:"#eab46b",bear:"#ae805c"}[avatar];
  return <group>
    {[-1,1].map((side,i)=><group key={side} ref={legs?.[i]} position={[side*.13,.43,0]}>
      <Block at={[0,-.17,0]} size={[.16,.34,.16]} color="#497482" />
      <Orb at={[0,-.33,.047]} size={[.106,.084,.15]} color="#344755" />
    </group>)}
    <Orb at={[0,.64,0]} size={[.27,.33,.2]} color={color} />
    <Block at={[0,.67,-.17]} size={[.34,.37,.16]} color="#a34b46" />
    {[-1,1].map(side=><Orb key={side} at={[side*.27,.61,.03]} size={[.09,.24,.085]} color={fur} />)}
    <Orb at={[0,1.16,.008]} size={[.285,.29,.25]} color={fur} />
    {avatar ? [-1,1].map(side=><group key={side} position={[.19*side,1.37,0]} rotation={[0,0,-.25*side]}>
      {avatar==="fox" || avatar==="cat" ? <mesh position={[0,.06,0]}><coneGeometry args={[.113,.25,4]} /><meshStandardMaterial color={fur} /></mesh>:
        <Orb at={[0,.02,0]} size={[.102,.106,.08]} color={avatar==="panda"?"#3e4850":"#8c614b"} />}
    </group>):<Orb at={[0,1.32,-.035]} size={[.29,.12,.25]} color="#59443d" />}
    <Orb at={[0,1.065,.233]} size={[.135,.083,.045]} color="#fff1d2" />
    {[-1,1].map(side=><Orb key={side} at={[.106*side,1.17,.222]} size={[.029,.039,.037]} color="#243644" />)}
    <Orb at={[0,1.09,.275]} size={[.045,.031,.023]} color="#705055" />
    {helmet && <Orb at={[0,1.37,0]} size={[.32,.11,.279]} color="#f4c34f" />}
    {carried && <Block at={[.21,.59,.22]} size={[.26,.24,.23]} color="#d6a366" />}
  </group>;
}

export function PlayerModel({ pose, avatar,color,bike,helmet,light,carried,kite }: {pose:RefObject<Pose>;avatar:Avatar;color:string;bike:boolean;helmet:boolean;light:boolean;carried:boolean;kite:boolean}) {
  const root=useRef<Group>(null), body=useRef<Group>(null), left=useRef<Group>(null), right=useRef<Group>(null);
  useFrame(({clock},dt)=>{
    if(!root.current||!body.current) return;
    const p=pose.current, time=clock.elapsedTime;
    root.current.position.set(p.at.x*SCALE,0,p.at.y*SCALE);
    const delta=Math.atan2(Math.sin(p.yaw-root.current.rotation.y),Math.cos(p.yaw-root.current.rotation.y));
    root.current.rotation.y+=delta*Math.min(1,dt*13);
    const sway=p.walking ? Math.sin(time*(bike?16:12)) : 0;
    body.current.position.y=(bike?.21:0)+(p.walking?Math.abs(sway)*.045:Math.sin(time*2.2)*.018);
    body.current.rotation.x=p.activity==="sleep" ? -1.12 : p.activity ? Math.sin(time*7)*.13+.14 : bike ? .17 : 0;
    if(left.current) left.current.rotation.x=sway*.5;
    if(right.current) right.current.rotation.x=-sway*.5;
  });
  return <group ref={root}>
    {bike && <>
      {[-.48,.48].map(z=><mesh key={z} position={[0,.23,z]} rotation={[0,Math.PI/2,0]}><torusGeometry args={[.2,.049,7,18]} /><meshStandardMaterial color="#41535a" /></mesh>)}
      <Block at={[0,.32,0]} size={[.12,.1,.79]} color="#329c98" />
      <Block at={[0,.48,.41]} size={[.34,.06,.11]} color="#3e716a" />
    </>}
    {light && <pointLight position={[0,.52,.62]} intensity={3} distance={2.1} color="#ffe8aa" />}
    {kite && <group position={[.56,1.8,-.52]} rotation={[.3,.5,.5]}>
      <Block at={[0,-.45,0]} size={[.018,.9,.018]} color="#8f5840" /><Block at={[0,0,0]} size={[.32,.32,.035]} color="#f0a94b" />
    </group>}
    <group ref={body}><CharacterModel avatar={avatar} color={color} legs={[left,right]} helmet={helmet} carried={carried} /></group>
  </group>;
}

function FurnitureModel({ type, w, d, upgraded }: { type:FurnitureId;w:number;d:number;upgraded?:boolean }) {
  const color = upgraded ? "#d9ae61" : FURNITURE[type].color;
  if (type==="bed") return <>
    <Block at={[0,.19,0]} size={[w,.34,d]} color="#aa7658" />
    <Block at={[0,.40,0]} size={[w*.96,.24,d*.94]} color="#fff0d9" />
    <Block at={[0,.54,d*.13]} size={[w*.98,.15,d*.65]} color={color} />
    <Block at={[0,.62,-d*.32]} size={[w*.68,.18,d*.23]} color="#fff7de" />
    <Block at={[0,.56,-d*.49]} size={[w,.95,.12]} color="#ba7c55" />
    <Block at={[0,.63,d*.23]} size={[w*.96,.035,.15]} color="#dbe9c3" />
  </>;
  if(type==="fridge"||type==="wardrobe") return <>
    <Block at={[0,.76,0]} size={[w,1.52,d]} color={color} />
    <Block at={[0,.45,d*.51]} size={[w*.90,.75,.064]} color={type==="fridge"?"#cbe7d8":"#bf956c"} />
    <Block at={[0,1.10,d*.51]} size={[w*.90,.45,.064]} color={type==="fridge"?"#dcebd8":"#d4ad80"} />
    <Block at={[w*.30,.9,d*.56]} size={[.06,.21,.05]} color="#876e53" />
  </>;
  if(type==="sofa") return <>
    <Block at={[0,.25,0]} size={[w,.47,d]} color={color} />
    <Block at={[0,.56,-d*.38]} size={[w,.54,d*.24]} color={color} />
    {[-1,1].map(side=><group key={side}>
      <Block at={[side*w*.43,.46,0]} size={[w*.12,.38,d]} color={color} />
      <Block at={[side*w*.21,.48,.03]} size={[w*.38,.15,d*.65]} color="#efa589" />
      <Orb at={[side*w*.30,.62,-d*.21]} size={[.19,.15,.13]} color={side>0?"#f3d87c":"#7bb09c"} />
    </group>)}
  </>;
  if(type==="shower") return <>
    <Block at={[0,.11,0]} size={[w,.2,d]} color="#dfe6d9" />
    <Block at={[0,.76,-d*.45]} size={[w,1.45,.07]} color="#9bc9cd" />
    <Block at={[w*.44,.65,0]} size={[.055,1.25,d]} color={color} />
    <Tube at={[-.21,1.31,-.23]} radii={[.13,.07]} height={.085} color="#e4d0a6" />
  </>;
  if(type==="lamp") return <>
    <Tube at={[0,.10,0]} radii={[.21,.27]} height={.16} color="#a07756" />
    <Tube at={[0,.57,0]} radii={[.055,.065]} height={.92} color="#567c72" />
    <Tube at={[0,1.05,0]} radii={[.18,.34]} height={.43} color={color} />
    <Orb at={[0,.91,0]} size={[.15,.095,.15]} color="#fff1a1" />
  </>;
  if(type==="plant") return <>
    <Tube at={[0,.22,0]} radii={[.28,.19]} height={.42} color={color} />
    <Orb at={[0,.57,0]} size={[.28,.23,.29]} color="#5e975d" />
    <Orb at={[.10,.76,.11]} size={[.12,.08,.105]} color="#ec869a" />
    <Orb at={[-.13,.68,.14]} size={[.12,.08,.105]} color="#d9717d" />
  </>;
  if (type==="rug") return <>
    <Block at={[0,.028,0]} size={[w,.045,d]} color={color} />
    <Block at={[0,.055,0]} size={[w*.78,.014,d*.72]} color="#e5b292" shadow={false} />
    <mesh position={[0,.068,0]} rotation={[-Math.PI/2,0,0]}><circleGeometry args={[.27,4]} /><meshBasicMaterial color="#a47181" /></mesh>
  </>;
  const height=type==="chair"?.38:.63;
  return <>
    {[-1,1].flatMap(x=>[-1,1].map(z=><Block key={`${x}${z}`} at={[x*w*.37,height/2,z*d*.34]} size={[.11,height,.11]} color="#93644e" />))}
    <Block at={[0,height,0]} size={[w,.12,d]} color={color} />
    {type==="chair" && <Block at={[0,.65,-d*.4]} size={[w,.50,.1]} color={color} />}
    {type==="tv" && <><Block at={[0,.98,0]} size={[w*.84,.65,.19]} color="#465d65" /><Block at={[0,.98,.109]} size={[w*.74,.50,.028]} color="#77a9aa" /></>}
    {type==="desk" && <><Block at={[.22,.73,.11]} size={[.39,.06,.31]} color="#eec58a" /><Block at={[-.31,.8,-.11]} size={[.25,.25,.23]} color="#79a38e" /></>}
    {type==="table" && <Orb at={[.04,.73,.02]} size={[.24,.095,.21]} color="#e5c76f" />}
  </>;
}

export function HomeModels({ furniture,wall,floor, selected, editing,pick,moveCursor, select,ghost,allowed }: {
  furniture:Furnishing[];wall:number;floor:number;selected:string|null;editing:boolean;
  pick:Click;moveCursor:(e:ThreeEvent<PointerEvent>)=>void;select:(id:string)=>void;ghost:Furnishing|null;allowed:boolean;
}) {
  const base=FLOORS[floor], plaster=WALLS[wall];
  return <group>
    <Block at={[9.52,-.30,6.72]} size={[19.6,.38,13.8]} color="#a4bd87" shadow={false} />
    <Ground w={HOME.w} h={HOME.h} color={base} onClick={pick} onMove={moveCursor} />
    {[[150,117,6.6,4.7,"#efd1a0"],[518,112,6.5,4.3,"#e8d9ba"],[142,344,6.6,4.6,"#d4ae84"],[557,298,4.1,2.9,"#d6ddd1"],[556,394,4.6,2.55,"#a4bf82"]].map(([x,y,w,d,color])=>
      <mesh key={x} position={[Number(x)*SCALE,-.012,Number(y)*SCALE]} rotation={[-Math.PI/2,0,0]} receiveShadow raycast={()=>null}>
        <planeGeometry args={[Number(w),Number(d)]}/><meshStandardMaterial color={floor===0 ? String(color) : base} />
      </mesh>)}
    {Array.from({length:13},(_,i)=><mesh key={i} position={[9.5,-.009,(41+i*31)*SCALE]} rotation={[-Math.PI/2,0,0]} raycast={()=>null}>
      <planeGeometry args={[16.9,.018]}/><meshBasicMaterial color="#85745c" transparent opacity={.28}/></mesh>)}
    <Block at={[9.52,.47,.86]} size={[17.5,.94,.18]} color={plaster} />
    <Block at={[.91,.37,6.38]} size={[.18,.74,11.06]} color={plaster} />
    <Block at={[18.1,.37,6.38]} size={[.18,.74,11.06]} color={plaster} />
    <Block at={[6.87,.22,11.92]} size={[4.2,.45,.15]} color={plaster} />
    <Block at={[14.85,.22,11.92]} size={[5.0,.45,.15]} color={plaster} />
    {HOME_DIVIDERS.map((section,i)=><Block key={i} at={[(section.x+section.w/2)*SCALE,.22,(section.y+section.h/2)*SCALE]}
      size={[section.w*SCALE,.44,section.h*SCALE]} color={plaster} />)}
    <Block at={[9.53,.025,11.89]} size={[1.35,.045,.58]} color="#467c77" />
    {[[3.48,2.28],[14.12,2.57]].map(([x,y])=><group key={x} position={[x,0,.85]}>
      <Block at={[0,1.08,0]} size={[y,1.35,.14]} color="#458784" />
      <Block at={[0,1.09,.095]} size={[y*.85,1.05,.02]} color="#9cc8ce" />
      <Block at={[0,1.08,.12]} size={[.058,1.11,.034]} color="#f4e4b5" />
      <Block at={[0,1.08,.12]} size={[y*.85,.055,.034]} color="#f4e4b5" />
    </group>)}
    <Block at={[14.62,.38,1.57]} size={[1.82,.76,.88]} color="#9f775c" />
    <Block at={[14.62,.79,1.57]} size={[1.88,.085,.94]} color="#f0dbba" />
    <Block at={[14.78,.44,8.35]} size={[1,.88,.81]} color="#e5e9d8" />
    <Block at={[14.78,.93,8.35]} size={[1.03,.09,.84]} color="#8eb9b5" />
    <Flowers at={[17,0,11.06]} />
    <Flowers at={[1.4,0,11.38]} pink={false}/>
    <Tree at={[18.25,0,11.32]} orange />
    {furniture.map(f=>{
      const {x,y,w,h}=footprint(f), item=FURNITURE[f.kind];
      return <group key={f.uid} position={[(x+w/2)*SCALE,0,(y+h/2)*SCALE]} rotation={[0,f.rotation*Math.PI/2,0]}
        onClick={e=>{e.stopPropagation();select(f.uid);}}>
        <FurnitureModel type={f.kind} upgraded={f.upgraded} w={item.w*40*SCALE*.85} d={item.h*40*SCALE*.85} />
        {selected===f.uid && <mesh position={[0,.025,0]} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[.45,.55,30]}/><meshBasicMaterial color="#f1b645"/></mesh>}
        {!editing && ["bed","fridge","shower","sofa"].includes(f.kind) && <Sign text={item.label} at={[0,f.kind==="fridge"?1.73:1.55,0]} size={1.07} />}
      </group>;
    })}
    {ghost && (()=>{const f=footprint(ghost);return <mesh position={[(f.x+f.w/2)*SCALE,.08,(f.y+f.h/2)*SCALE]} raycast={()=>null}>
      <boxGeometry args={[f.w*SCALE,.06,f.h*SCALE]}/><meshBasicMaterial color={allowed?"#33ab83":"#d46058"} transparent opacity={.64}/></mesh>;})()}
    <Sign text="درِ شهر" at={[9.53,.73,11.90]} size={1.2} gold />
  </group>;
}
