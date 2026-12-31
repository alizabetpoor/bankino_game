"use client";

import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, LocateFixed, Minus, Plus, RotateCcw, RotateCw, Move, MousePointer2 } from "lucide-react";
import { Component, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { Color, OrthographicCamera, Vector3 } from "three";
import { ATM, distance, entrance, NPCS, PLACES, route, SPEED, WORLD, walkable, type PlaceId, type Point } from "@/game/city";
import { ACTIVITIES, approach, FURNITURE, HOME, HOME_DOOR, homeNavigator, homeWalkable, type ActivityId, type Furnishing, type LifeState } from "@/game/life";
import type { Avatar } from "@/types/game";
import { HomeModels, npcAt, PlayerModel, SCALE, TownModels, type Pose } from "./Models";

const KEYS: Record<string,Point> = { arrowup:{x:0,y:-1}, w:{x:0,y:-1}, arrowdown:{x:0,y:1}, s:{x:0,y:1}, arrowleft:{x:-1,y:0}, a:{x:-1,y:0}, arrowright:{x:1,y:0}, d:{x:1,y:0} };
const PAD = [["arrowup","بالا",ArrowUp],["arrowleft","چپ",ArrowLeft],["arrowdown","پایین",ArrowDown],["arrowright","راست",ArrowRight]] as const;
export type Intent = { kind:"place"; id:PlaceId } | {kind:"npc";index:number} | {kind:"exit"} | {kind:"atm"} | {kind:"activity";id:ActivityId;furniture?:string};
export type Command = { token:number; label:string; icon:string; intent:Intent; legacy?: boolean };
type CameraRig = { angle:number; zoom:number; follow:boolean; center:Point; base:number };

type Props = {
  life:LifeState; start:Point; avatar:Avatar; outfit:string; bike:boolean; helmet:boolean; light:boolean; kite:boolean; carried:boolean;
  suspended:boolean; speed:number; editing:boolean; objective:PlaceId|"atm"|null; queue:Command[];
  selected:string|null; ghost:Furnishing|null; allowed:boolean;
  save:(point:Point)=>void; done:(command:Command, success:boolean)=>void; clearQueue:()=>void;
  onPlace:(id:PlaceId)=>void; onNpc:(index:number)=>void; onATM:()=>void; onObject:(uid:string)=>void; onExit:()=>void;
  onGrid:(at:Point, commit:boolean)=>void; onNearInteraction:(intent:Intent)=>void;
};

function Camera({pose,rig}:{pose:RefObject<Pose>;rig:RefObject<CameraRig>}) {
  const aim=useRef(new Vector3());
  const firstFrame=useRef(true);
  const position=useRef(new Vector3());
  useFrame(({camera,scene,size}, dt)=>{
    const cfg=rig.current;
    const edge=cfg.base===1.35 ? HOME : WORLD;
    const p=cfg.follow ? pose.current.at : cfg.center;
    const x=Math.min(edge.w-85,Math.max(85,p.x))*SCALE;
    const z=Math.min(edge.h-85,Math.max(85,p.y))*SCALE;
    const ease=firstFrame.current?1:Math.min(1,dt*6.5);
    firstFrame.current=false;
    aim.current.lerp(position.current.set(x,.22,z),ease);
    position.current.set(aim.current.x+Math.sin(cfg.angle)*17,16,aim.current.z+Math.cos(cfg.angle)*17);
    camera.position.lerp(position.current,ease);
    camera.lookAt(aim.current);
    const ortho=camera as OrthographicCamera;
    const aspect=size.width/Math.max(1,size.height);
    ortho.left=-9*aspect;ortho.right=9*aspect;ortho.top=9;ortho.bottom=-9;
    ortho.zoom+=(cfg.zoom-ortho.zoom)*ease;
    ortho.updateProjectionMatrix();
    scene.userData.minutes=pose.current.minutes;
  });
  return null;
}

function WorldRender({ props,pose,rig,tap }: {props:Props;pose:RefObject<Pose>;rig:RefObject<CameraRig>;tap:(at:Point)=>void}) {
  const hour=(props.life.minutes%1440)/60;
  const sun=Math.min(1,Math.max(.15,Math.sin((hour-5)/24*Math.PI*2)*.65+.55));
  const color=new Color("#8ab2de").lerp(new Color("#fff1d2"),sun);
  const position=(e:ThreeEvent<MouseEvent>)=>({x:e.point.x/SCALE,y:e.point.z/SCALE});
  return <>
    <color attach="background" args={[props.life.area==="home"?"#cedfd2":"#acd5da"]} />
    <hemisphereLight args={["#fff6dc","#91b7a5",.65+sun*.98]} />
    <directionalLight color={color} position={[16,25,11]} intensity={.68+sun*1.35} castShadow shadow-mapSize={[1024,1024]}
      shadow-camera-left={-25} shadow-camera-right={33} shadow-camera-top={23} shadow-camera-bottom={-21}
      shadow-normalBias={.05} shadow-bias={-.0002} />
    <Camera pose={pose} rig={rig} />
    {props.life.area==="home" ? <HomeModels furniture={props.life.furniture} wall={props.life.wall} floor={props.life.floor}
      selected={props.selected} editing={props.editing} ghost={props.ghost} allowed={props.allowed} select={props.onObject}
      pick={e=>{
        if(e.button!==0) return;
        const at=position(e);
        if (props.editing) props.onGrid(at,true);
        else if (distance(at,HOME_DOOR)<40) props.onExit();
        else tap(at);
      }} moveCursor={e=>{if(props.editing) props.onGrid({x:e.point.x/SCALE,y:e.point.z/SCALE},false);}} /> :
      <TownModels objective={props.objective} pickGround={e=>{if(e.button===0) tap(position(e));}} open={p=>props.onPlace(p.id)} onNpc={props.onNpc} onATM={props.onATM} />}
    <PlayerModel pose={pose} avatar={props.avatar} color={props.outfit} bike={props.bike && props.life.area==="town"}
      helmet={props.helmet} light={props.light} carried={props.carried} kite={props.kite && props.life.area==="town"} />
  </>;
}

class GraphicsBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed:boolean }> {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  render(){return this.state.failed?this.props.fallback:this.props.children;}
}

export default function LifeWorld(props: Props) {
  const live=useRef(props);
  const pose=useRef<Pose>({at:props.start,yaw:.55,walking:false,minutes:props.life.minutes,speed:props.speed});
  const base=props.life.area==="home"?1.35:1.55;
  const rig=useRef<CameraRig>({angle:.61,zoom:base,base,follow:true,center:props.start});
  const beforeBuild=useRef<CameraRig|null>(null);
  const keys=useRef(new Set<string>());
  const pressed=useRef(0);
  const path=useRef<Point[]>([]);
  const directMove=useRef(false);
  const drag=useRef<{x:number;y:number;move:boolean}|null>(null);
  const [following,setFollowing]=useState(true);
  const [panning,setPanning]=useState(false);
  const panMode=useRef(false);
  const nav=useMemo(()=>homeNavigator(props.life.furniture),[props.life.furniture]);
  const home=props.life.area==="home";
  const navRef=useRef(nav);
  useEffect(()=>{live.current=props;pose.current.minutes=props.life.minutes;pose.current.speed=props.speed;},[props]);
  useEffect(()=>{navRef.current=nav;},[nav]);
  useEffect(()=>{
    if(props.editing) {
      beforeBuild.current={...rig.current};
      rig.current={...rig.current,follow:false,zoom:.88,center:{x:400,y:216}};
    } else if(beforeBuild.current) {
      rig.current=beforeBuild.current;
      beforeBuild.current=null;
    }
  },[props.editing]);

  function tap(at:Point) {
    if(props.suspended || props.editing || drag.current?.move) return;
    directMove.current=props.queue.length>0;
    if(props.queue.length) props.clearQueue();
    path.current=(home?nav:route)(pose.current.at,at);
  }
  function pan(x:number,y:number) {
    const camera=rig.current;
    const p=camera.follow?pose.current.at:camera.center;
    const c=Math.cos(camera.angle),s=Math.sin(camera.angle);
    const edge=home?HOME:WORLD;
    camera.follow=false;
    setFollowing(false);
    camera.center={x:Math.min(edge.w-70,Math.max(70,p.x+x*c+y*s)),y:Math.min(edge.h-70,Math.max(70,p.y-x*s+y*c))};
  }
  function zoom(factor:number) {
    rig.current.zoom=Math.max(.63,Math.min(3.2,rig.current.zoom*factor));
  }

  useEffect(()=>{
    let frame=0, previous=performance.now(), lastSave=0, saved=pose.current.at, moving=false;
    let active=0, elapsed=0, stationary=0;
    const small=(p:Point)=>home ? homeWalkable(p,live.current.life.furniture) : walkable(p);
    const findPath=(a:Point,b:Point)=>(home?navRef.current:route)(a,b);
    const sync=()=>{
      const point=pose.current.at;
      if(distance(saved,point)>.05) {live.current.save(point);saved=point;}
    };
    function nearest() {
      const state=live.current, at=pose.current.at;
      if(state.suspended||state.editing) return;
      if(home) {
        if(distance(at,HOME_DOOR)<65) {state.onExit();return;}
        const item=state.life.furniture.find(f=>approach(f,at,state.life.furniture).some(p=>distance(p,at)<69));
        if(item) state.onObject(item.uid);
      } else {
        if(distance(at,ATM)<46) {state.onNearInteraction({kind:"atm"}); return;}
        const place=PLACES.find(p=>distance(at,entrance(p))<68);
        if(place) state.onNearInteraction({kind:"place",id:place.id});
        else {
          const index=NPCS.findIndex((_,i)=>distance(at,npcAt(i,state.life.minutes))<58);
          if(index>=0) state.onNearInteraction({kind:"npc",index});
        }
      }
    }
    function key(e:KeyboardEvent) {
      if(e.altKey||e.ctrlKey||e.metaKey||live.current.suspended||live.current.editing||
        (e.target instanceof HTMLElement && (e.target.matches("input,textarea,select")||e.target.isContentEditable))) return;
      const name=e.key.toLowerCase(), physical=e.code.startsWith("Key")?e.code.slice(3).toLowerCase():name;
      if(physical==="e"&&!e.repeat) {e.preventDefault();nearest();return;}
      if(KEYS[physical]) {e.preventDefault();keys.current.add(physical);}
    }
    function release(e:KeyboardEvent) {
      keys.current.delete(e.key.toLowerCase());
      if(e.code.startsWith("Key")) keys.current.delete(e.code.slice(3).toLowerCase());
    }
    function blur() {keys.current.clear();sync();}
    function destination(current:Command, at:Point):Point[] {
      const intent=current.intent, state=live.current;
      if(intent.kind==="exit") return home?[HOME_DOOR]:[];
      if(intent.kind==="atm") return home?[]:[ATM];
      if(intent.kind==="place") {
        const p=PLACES.find(place=>place.id===intent.id);
        return !home&&p?[entrance(p)]:[];
      }
      if(intent.kind==="npc") return !home&&NPCS[intent.index]?[npcAt(intent.index,state.life.minutes)]:[];
      const furnishing=state.life.furniture.find(f=>f.uid===intent.furniture);
      return furnishing&&home?approach(furnishing,at,state.life.furniture):[at];
    }
    function tick(now:number) {
      frame=requestAnimationFrame(tick);
      const dt=Math.min(.12,(now-previous)/1000);
      previous=now;
      const state=live.current, p=pose.current, before=p.at;
      if(state.suspended||state.editing||state.speed===0) {
        keys.current.clear(); p.walking=false; sync(); return;
      }
      const task=state.queue[0];
      if(task && task.token!==active) {
        active=task.token;elapsed=0;stationary=0;directMove.current=false;p.activity=undefined;
        const options=destination(task,p.at);
        path.current=[];
        for(const candidate of options) {
          const candidatePath=findPath(p.at,candidate);
          if(candidatePath.length && distance(candidatePath[candidatePath.length-1],candidate)<44) {
            path.current=candidatePath;break;
          }
        }
        if(!path.current.length) {state.done(task,false);return;}
      } else if(!task&&active) {
        active=0;elapsed=0;p.activity=undefined;
        if(!directMove.current) path.current=[];
        directMove.current=false;
      }
      let vx=0,vy=0;
      for(const k of keys.current) {vx+=KEYS[k].x;vy+=KEYS[k].y;}
      let direction:Point|null=null;
      let limit=Infinity;
      if(vx||vy) {
        if(task) {state.clearQueue();active=0;p.activity=undefined;}
        path.current=[];
        const c=Math.cos(rig.current.angle),s=Math.sin(rig.current.angle);
        direction={x:Math.sign(vx)*c+Math.sign(vy)*s,y:Math.sign(vy)*c-Math.sign(vx)*s};
      } else if(path.current.length) {
        const first=path.current[0];
        limit=distance(p.at,first);
        if(limit<1.1) {path.current.shift();stationary=0;}
        else direction={x:first.x-p.at.x,y:first.y-p.at.y};
      } else if(task) {
        const intent=task.intent;
        const duration=intent.kind==="activity"?ACTIVITIES[intent.id].duration:0;
        p.activity=intent.kind==="activity"?intent.id:undefined;
        elapsed+=dt*(state.speed===4?1.8:1);
        if(elapsed>=duration) {sync();p.activity=undefined;state.done(task,true);}
      }
      if(direction) {
        const length=Math.min(limit,(home?147:state.bike?SPEED.bicycle:200)*dt);
        const steps=Math.max(1,Math.ceil(length/5));
        const scale=length/(Math.hypot(direction.x,direction.y)*steps);
        for(let i=0;i<steps;i++) {
          const x=p.at.x+direction.x*scale,y=p.at.y+direction.y*scale;
          if(small({x,y})) p.at={x,y};
          else {
            if(small({x,y:p.at.y})) p.at={x,y:p.at.y};
            if(small({x:p.at.x,y})) p.at={x:p.at.x,y};
          }
        }
        if(distance(before,p.at)>.01) {p.yaw=Math.atan2(p.at.x-before.x,p.at.y-before.y);stationary=0;}
        else if (path.current.length) {
          stationary+=dt;
          if(stationary>.5) {
            path.current=[];
            if(task) {state.done(task,false);return;}
          }
        }
      }
      p.walking=distance(before,p.at)>.02;
      if((moving&&!p.walking)||now-lastSave>820) {sync();lastSave=now;}
      moving=p.walking;
    }
    window.addEventListener("keydown",key);
    window.addEventListener("keyup",release);
    window.addEventListener("blur",blur);
    window.addEventListener("pagehide",sync);
    const interact=()=>nearest();
    window.addEventListener("bankino-interact",interact);
    frame=requestAnimationFrame(tick);
    return ()=>{
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown",key);
      window.removeEventListener("keyup",release);
      window.removeEventListener("blur",blur);
      window.removeEventListener("pagehide",sync);
      window.removeEventListener("bankino-interact",interact);
      sync();
    };
  },[home]);

  const fallback=<div className="life-no-webgl">
    <strong>نمای سادهٔ {home?"خانه":"شهر"}</strong>
    <div>{home ? <>{props.life.furniture.map(f=><button className="outline" key={f.uid} onClick={()=>props.onObject(f.uid)}>{FURNITURE[f.kind].icon} {FURNITURE[f.kind].label}</button>)}
      <button className="primary" onClick={props.onExit}>درِ شهر</button></> :
       <>{PLACES.map(p=><button key={p.id} className="outline" onClick={()=>props.onPlace(p.id)}>{p.name}</button>)}<button className="outline" onClick={props.onATM}>دستگاه خودپرداز</button></>}</div>
  </div>;
  return <>
    <div className="life-scene" role="region" aria-label={home?"خانه سه‌بعدی بانکینو":"شهر سه‌بعدی بانکینو"}
      onContextMenu={e=>e.preventDefault()}
      onPointerDown={e=>{
        if(e.button!==1 && e.button!==2 && !e.shiftKey && !panMode.current) return;
        drag.current={x:e.clientX,y:e.clientY,move:true};e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={e=>{
        const current=drag.current;
        if(current) {pan((current.x-e.clientX)*2,(current.y-e.clientY)*2);current.x=e.clientX;current.y=e.clientY;}
      }}
      onPointerUp={()=>{window.setTimeout(()=>{drag.current=null;},0);}} onPointerCancel={()=>{drag.current=null;}}
      onWheel={e=>zoom(e.deltaY<0?1.09:1/1.09)}>
      <GraphicsBoundary fallback={fallback}><Canvas dpr={[1,1.35]} shadows orthographic frameloop={props.suspended ? "demand" : "always"}
        camera={{position:[21,16,23],near:.1,far:110,zoom:base}}
        gl={{antialias:true,powerPreference:"high-performance"}}
        fallback={fallback}>
        <WorldRender props={props} pose={pose} rig={rig} tap={at=>{if(!panMode.current)tap(at);}} />
      </Canvas></GraphicsBoundary>
    </div>
    <div className="life-camera" aria-label="دوربین">
      <button title="چرخش چپ" aria-label="چرخش چپ" onClick={()=>{rig.current.angle-=Math.PI/4;}}><RotateCcw size={17}/></button>
      <button title="چرخش راست" aria-label="چرخش راست" onClick={()=>{rig.current.angle+=Math.PI/4;}}><RotateCw size={17}/></button>
      <button title="نزدیک‌تر" aria-label="نزدیک‌تر" onClick={()=>zoom(1.2)}><Plus size={17}/></button>
      <button title="دورتر" aria-label="دورتر" onClick={()=>zoom(1/1.2)}><Minus size={17}/></button>
      <button title="جابجایی دوربین" aria-label="جابجایی دوربین" aria-pressed={panning} onClick={()=>{panMode.current=!panMode.current;setPanning(panMode.current);}}><Move size={17}/></button>
      <button title="دنبال‌کردن و بازنشانی دوربین" aria-label="دنبال‌کردن و بازنشانی دوربین" aria-pressed={following} onClick={()=>{rig.current.follow=true;rig.current.angle=.61;rig.current.zoom=base;panMode.current=false;setFollowing(true);setPanning(false);}}><LocateFixed size={17}/></button>
    </div>
    {!props.editing && <div className="life-movement">
      <div className="city-controls" dir="ltr" aria-label="کنترل حرکت">
        {PAD.map(([k,label,Icon])=><button key={k} className={k} type="button" aria-label={`حرکت به ${label}`}
          onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);pressed.current=e.timeStamp;keys.current.add(k);}}
          onPointerUp={e=>{keys.current.delete(k);if(e.timeStamp-pressed.current<100){const d=KEYS[k];tap({x:pose.current.at.x+d.x*36,y:pose.current.at.y+d.y*36});}}} onLostPointerCapture={()=>keys.current.delete(k)}
          onClick={e=>{if(e.detail===0) { const d=KEYS[k];tap({x:pose.current.at.x+d.x*36,y:pose.current.at.y+d.y*36});}}}>
          <Icon size={18}/></button>)}
      </div>
      <button type="button" className="life-interact" onClick={()=>window.dispatchEvent(new Event("bankino-interact"))}><MousePointer2 size={17}/> تعامل <kbd>E</kbd></button>
    </div>}
  </>;
}
