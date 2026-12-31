"use client";
import {useEffect,useState,type ReactNode} from "react";
import {Provider} from "react-redux";
import {makeStore} from "./store";
import {restoreGame} from "./slices/gameSlice";
import {restoreSave} from "./restoreSave";
const KEY="bankino-world-v1";
export default function StoreProvider({children}:{children:ReactNode}){
  const [store]=useState(makeStore);
  const [ready,setReady]=useState(false);
  useEffect(()=>{
    try{const raw=localStorage.getItem(KEY);if(raw){const parsed=restoreSave(JSON.parse(raw));if(parsed)store.dispatch(restoreGame(parsed));}}catch{}
    const unsubscribe=store.subscribe(()=>{try{localStorage.setItem(KEY,JSON.stringify(store.getState().game));}catch{}});
    queueMicrotask(()=>setReady(true));
    return unsubscribe;
  },[store]);
  return <Provider store={store}>{ready?children:<div className="loading">در حال ورود به بانکینو…</div>}</Provider>;
}
