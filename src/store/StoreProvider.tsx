"use client";
import {useEffect,useState,type ReactNode} from "react";
import {Provider} from "react-redux";
import {makeStore} from "./store";
import {restoreGame} from "./slices/gameSlice";
import {MISSIONS,AVATARS} from "../data/missions";
import type {GameState} from "../types/game";
const KEY="bankino-world-v1";
function valid(x:unknown):x is GameState {
  if(!x||typeof x!=="object")return false;
  const s=x as GameState;
  return s.version===1 && (s.player===null||(typeof s.player?.nickname==="string"&&AVATARS.some(a=>a.id===s.player?.avatar))) &&
  [s.wallet,s.savings,s.xp,s.securityAttempts].every(n=>Number.isFinite(n)&&n>=0) &&
  Array.isArray(s.completed)&&s.completed.length<=MISSIONS.length&&s.completed.every((m,i)=>m===MISSIONS[i].id) &&
  typeof s.card==="boolean"&&typeof s.goalPurchased==="boolean"&&Array.isArray(s.transactions)&&
  s.transactions.every(t=>typeof t?.title==="string"&&Number.isFinite(t.amount)&&["wallet","savings"].includes(t.account));
}
export default function StoreProvider({children}:{children:ReactNode}){
  const [store]=useState(makeStore);
  const [ready,setReady]=useState(false);
  useEffect(()=>{
    try{const raw=localStorage.getItem(KEY);if(raw){const parsed=JSON.parse(raw);if(valid(parsed))store.dispatch(restoreGame(parsed));}}catch{}
    const unsubscribe=store.subscribe(()=>{try{localStorage.setItem(KEY,JSON.stringify(store.getState().game));}catch{}});
    queueMicrotask(()=>setReady(true));
    return unsubscribe;
  },[store]);
  return <Provider store={store}>{ready?children:<div className="loading">در حال ورود به بانکینو…</div>}</Provider>;
}
