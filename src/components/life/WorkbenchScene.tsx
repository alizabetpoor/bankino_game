"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { Group, Plane, Vector3 } from "three";
import { OVEN_OVER, OVEN_READY, type Slot, type WorkState } from "@/game/workbench";

export function workCell(index: number, total: number) {
  const row = Math.floor(index / 3);
  const columns = Math.min(3, total - row * 3);
  return { x: 1 - (index % 3 + .5) / columns, y: total <= 3 ? .49 : row === 0 ? .25 : .75 };
}

type Vec = [number, number, number];
function Box({ at, size, color }: { at: Vec; size: Vec; color: string }) {
  return <mesh position={at}><boxGeometry args={size} /><meshStandardMaterial color={color} roughness={.75} /></mesh>;
}
function Round({ at, size, color }: { at: Vec; size: Vec; color: string }) {
  return <mesh position={at} scale={size}><sphereGeometry args={[1, 16, 10]} /><meshStandardMaterial color={color} roughness={.66} /></mesh>;
}
function Jar({ at, top, bottom, height, color }: { at: Vec; top: number; bottom: number; height: number; color: string }) {
  return <mesh position={at}><cylinderGeometry args={[top, bottom, height, 20]} /><meshStandardMaterial color={color} roughness={.67} /></mesh>;
}
function Loaf({ baked, score = 0 }: { baked: boolean; score?: number }) {
  return <group>
    <Round at={[0, .28, 0]} size={[.76 + score * .025, .24, .38 + score * .018]} color={baked ? "#c98139" : "#f2cd88"} />
    {[-.33, 0, .33].map(x => <mesh key={x} position={[x, .48, .016]} rotation={[0, -.55, 0]}>
      <boxGeometry args={[.054, .031, .25]} /><meshStandardMaterial color={baked ? "#f5bb6e" : "#d9a964"} />
    </mesh>)}
  </group>;
}
function Container({ color, amount = 0, parcel = false }: { color: string; amount?: number; parcel?: boolean }) {
  return <group>
    <Box at={[0, .077, 0]} size={[1.65, .15, .95]} color={color} />
    {[-1, 1].map(side => <group key={side}>
      <Box at={[side * .78, .24, 0]} size={[.085, .34, .94]} color={color} />
      <Box at={[0, .23, side * .43]} size={[1.55, .28, .09]} color={color} />
    </group>)}
    {amount > 0 && (parcel ? <Box at={[0,.42,0]} size={[.86,.42,.55]} color="#dcaa68" /> :
      <Round at={[0,.25,0]} size={[.56,.19,.28]} color="#e8b865" />)}
  </group>;
}

function ObjectModel({ slot, work }: { slot: Slot; work: WorkState }) {
  const n = slot.amount ?? 0;
  switch (slot.prop) {
    case "dough": return <>
      <Box at={[0,.07,0]} size={[1.65,.12,1.05]} color="#a46d4a" />
      {n > 0 && <Loaf baked={false} score={n} />}
      <mesh position={[0,.21,-.51]} rotation={[0,0,Math.PI/2]}><cylinderGeometry args={[.08,.08,1.25,12]} /><meshStandardMaterial color="#c18553" /></mesh>
    </>;
    case "oven": {
      const ms = work.ovenMs ?? 0;
      const color = ms >= OVEN_OVER ? "#c25845" : ms >= OVEN_READY ? "#ffb945" : n ? "#d78251" : "#334b51";
      return <>
        <Box at={[0,.56,0]} size={[1.52,1.10,.85]} color="#6e9890" />
        <Box at={[0,.54,.44]} size={[1.20,.61,.065]} color="#3e565c" />
        <Box at={[0,.54,.49]} size={[1.02,.45,.04]} color={color} />
        {n > 0 && <Round at={[0,.45,.53]} size={[.37,.11,.045]} color="#edba67" />}
        <Box at={[0,.83,.50]} size={[.78,.062,.105]} color="#f0cd82" />
        {[-.40,-.22,.39].map(x => <Round key={x} at={[x,1,.45]} size={[.065,.065,.044]} color={n ? "#ffcf74" : "#ede4c9"} />)}
      </>;
    }
    case "basket": return <Container color="#be874e" amount={n} />;
    case "lemon": return <>
      <Container color="#9b774c" />
      {[-.43,0,.42].map((x,i) => <Round key={x} at={[x,.28,i%2 ? -.10 : .08]} size={[.26,.20,.21]} color={i%2 ? "#f2cc57" : "#ebad43"} />)}
    </>;
    case "sugar": return <>
      <Jar at={[0,.38,0]} top={.37} bottom={.31} height={.68} color="#f3e5c4" />
      <Jar at={[0,.76,0]} top={.37} bottom={.38} height={.12} color="#be8b59" />
      <Box at={[0,.39,.306]} size={[.4,.225,.08]} color="#cfb88f" />
    </>;
    case "water": return <>
      <Jar at={[0,.36,0]} top={.31} bottom={.39} height={.67} color="#76b0ba" />
      <Jar at={[0,.73,0]} top={.24} bottom={.29} height={.12} color="#b4d7ce" />
      <Box at={[.41,.4,0]} size={[.38,.13,.16]} color="#83b5bb" />
      <Round at={[-.22,.50,-.14]} size={[.15,.095,.15]} color="#e4edcf" />
    </>;
    case "jug": return <>
      <Jar at={[0,.39,0]} top={.42} bottom={.35} height={.72} color="#6aa8a6" />
      <Jar at={[0,.762,0]} top={.418} bottom={.415} height={.035} color={n ? "#f5bd4b" : "#446e75"} />
      <mesh position={[.44,.44,0]}><torusGeometry args={[.23,.055,8,16]} /><meshStandardMaterial color="#8fbbb2" /></mesh>
    </>;
    case "glass": return <>
      <Jar at={[0,.34,0]} top={.26} bottom={.19} height={.58} color={n ? "#e6b347" : "#a8d1d1"} />
      <Jar at={[0,.64,0]} top={.24} bottom={.24} height={.034} color={n ? "#ffd371" : "#d6ece2"} />
      {n > 0 && <mesh position={[.09,.77,.03]} rotation={[0,0,-.17]}><cylinderGeometry args={[.021,.021,.40,9]} /><meshStandardMaterial color="#cb7365" /></mesh>}
    </>;
    case "seed": return <>
      <Box at={[0,.13,0]} size={[1.20,.25,.72]} color="#e4b976" />
      <Box at={[0,.264,0]} size={[.86,.031,.45]} color="#93a96b" />
      {[-.21,0,.2].map(x => <Round key={x} at={[x,.29,.06]} size={[.05,.026,.067]} color="#89623d" />)}
    </>;
    case "pot": return <>
      <Jar at={[0,.24,0]} top={.46} bottom={.34} height={.43} color="#b87858" />
      <Jar at={[0,.48,0]} top={.48} bottom={.47} height={.085} color="#d59968" />
      <Jar at={[0,.53,0]} top={.39} bottom={.39} height={.024} color="#846044" />
      {n > 0 && <>
        <Jar at={[0,.69,0]} top={.024} bottom={.045} height={.32} color="#54835b" />
        <Round at={[-.12,.78,0]} size={[.19,.084,.093]} color="#73a164" />
        <Round at={[.11,.88,0]} size={[.15,.088,.10]} color="#86ae61" />
        {n > 1 && <Round at={[0,1.03,0]} size={[.15,.13,.13]} color="#cf8061" />}
      </>}
    </>;
    case "parcel": return n > 0 ? <>
      <Box at={[0,.32,0]} size={[1.14,.62,.75]} color="#dca96d" />
      <Box at={[0,.64,0]} size={[.22,.025,.75]} color="#efd6a4" />
      <Box at={[.26,.649,.10]} size={[.28,.026,.23]} color={slot.tone ?? "#deb25c"} />
    </> : <Box at={[0,.042,0]} size={[1.18,.065,.76]} color="#b78e66" />;
    case "box": return <Container color={slot.tone ?? "#ca9b61"} amount={n} parcel />;
    case "bread": return <Loaf baked />;
    case "bag": return <>
      <Box at={[0,.30,0]} size={[.91,.56,.58]} color="#d9a568" />
      <mesh position={[0,.63,0]}><torusGeometry args={[.20,.036,8,16,Math.PI]} /><meshStandardMaterial color="#856345" /></mesh>
      {n > 0 && <Round at={[0,.59,0]} size={[.24,.15,.23]} color="#dab34c" />}
    </>;
  }
}

function PropModel({ slot, work, index, total }: { slot: Slot; work: WorkState; index: number; total: number }) {
  const position = useRef<Group>(null);
  const model = useRef<Group>(null);
  const camera = useThree(s => s.camera);
  const viewport = useThree(s => s.size);
  const { x, y } = workCell(index, total);
  const [unprojected, direction, output, plane] = useMemo(() => [
    new Vector3(), new Vector3(), new Vector3(), new Plane(new Vector3(0, 1, 0), 0),
  ] as const, []);
  useFrame(({ clock }, dt) => {
    if (!position.current || !model.current) return;
    unprojected.set(x * 2 - 1, 1 - y * 2, 0).unproject(camera);
    camera.getWorldDirection(direction);
    const length = -(unprojected.dot(plane.normal) + plane.constant) / direction.dot(plane.normal);
    output.copy(unprojected).addScaledVector(direction, length);
    position.current.position.copy(output);
    const zoom = "zoom" in camera ? Number(camera.zoom) : 55;
    position.current.scale.setScalar(Math.min(viewport.width / 3.65, viewport.height / (total > 3 ? 3.6 : 2.4)) / zoom * .83);
    const selected = work.selection === slot.id;
    model.current.position.y += ((selected ? .17 : 0) - model.current.position.y) * Math.min(dt * 10, 1);
    model.current.rotation.y = Math.sin(clock.elapsedTime * 2 + index) * (selected ? .14 : .02) - .14;
  });
  return <group ref={position}>
    <Jar at={[0,-.095,0]} top={.95} bottom={.98} height={.14} color={work.selection === slot.id ? "#e7ae4b" : slot.active ? "#ceb171" : "#b9986d"} />
    <group ref={model}><ObjectModel slot={slot} work={work} /></group>
  </group>;
}

export default function WorkbenchScene({ slots, work }: { slots: Slot[]; work: WorkState }) {
  return <Canvas aria-hidden="true" frameloop="always" dpr={[1,1.3]} orthographic
    camera={{position:[0,7,9], near:.1, far:50, zoom:52}}
    onCreated={({camera}) => { camera.lookAt(0,0,0); camera.updateMatrixWorld(); }}
    gl={{alpha:true,antialias:true}}
    fallback={<div className="work-flat" />}>
    <hemisphereLight args={["#fff1c8","#796c69",1.58]} />
    <directionalLight position={[-3,7,4]} color="#fff4dd" intensity={2.25} />
    {slots.map((slot,i) => <PropModel key={slot.id} slot={slot} work={work} index={i} total={slots.length} />)}
  </Canvas>;
}
