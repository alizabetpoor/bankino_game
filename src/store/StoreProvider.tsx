"use client";
import {useEffect,useState,type ReactNode} from "react";
import BrandLogo from "@/components/game/BrandLogo";
import {Provider} from "react-redux";
import {makeStore} from "./store";
import {restoreGame} from "./slices/gameSlice";
import {restoreSave} from "./restoreSave";
import {restoreLearning} from "./slices/learningSlice";
import {restorePractice} from "@/game/learning";
const KEY="bankino-world-v1";
const LEARNING_KEY="bankino-practice-v1";
export default function StoreProvider({children}:{children:ReactNode}){
  const [store]=useState(makeStore);
  const [ready,setReady]=useState(false);
  useEffect(()=>{
    try{const raw=localStorage.getItem(KEY);if(raw){const parsed=restoreSave(JSON.parse(raw));if(parsed)store.dispatch(restoreGame(parsed));}}catch{}
    try{const raw=localStorage.getItem(LEARNING_KEY);if(raw){const parsed=restorePractice(JSON.parse(raw));if(parsed)store.dispatch(restoreLearning(parsed));}}catch{}
    let previous=store.getState();
    const unsubscribe=store.subscribe(()=>{
      const state=store.getState();
      try{if(state.game!==previous.game)localStorage.setItem(KEY,JSON.stringify(state.game));}catch{}
      try{if(state.learning!==previous.learning)localStorage.setItem(LEARNING_KEY,JSON.stringify(state.learning));}catch{}
      previous=state;
    });
    queueMicrotask(()=>setReady(true));
    return unsubscribe;
  },[store]);
  return <Provider store={store}>{ready?children:<div className="loading"><BrandLogo size={116} />در حال ورود به بانکینو…</div>}</Provider>;
}
