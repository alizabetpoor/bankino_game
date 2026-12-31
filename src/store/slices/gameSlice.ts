import {createSlice, type PayloadAction} from "@reduxjs/toolkit";
import type {Avatar, GameState, MissionId} from "../../types/game.ts";
import {GOAL_PRICE, MISSIONS, STARTING_COINS} from "../../data/missions.ts";

export const initialState: GameState = {
  version:1, player:null, wallet:0, savings:0, xp:0, completed:[], card:false,
  goalPurchased:false, transactions:[], securityAttempts:0
};
const active = (s:GameState,id:MissionId) => !!s.player && MISSIONS[s.completed.length]?.id===id;
function complete(s:GameState,id:MissionId) {
  s.completed.push(id); s.xp += MISSIONS.find(m=>m.id===id)!.xp;
}
const gameSlice = createSlice({
  name:"game", initialState,
  reducers:{
    startGame(state, action:PayloadAction<{nickname:string;avatar:Avatar}>) {
      if(state.player) return;
      state.player = { nickname:action.payload.nickname.trim().slice(0,18)||"قهرمان کوچک",avatar:action.payload.avatar };
    },
    restoreGame(_state, action:PayloadAction<GameState>) { return action.payload; },
    resetGame() {return initialState;},
    openAccount(state) {
      if(!active(state,"bank"))return;
      state.wallet=STARTING_COINS;state.card=true;
      state.transactions.push({title:"هدیه شروع بازی",amount:STARTING_COINS,account:"wallet"});
      complete(state,"bank");
    },
    runBusiness(state) {
      if(!active(state,"business")||state.wallet<60)return;
      state.wallet+=90;
      state.transactions.push({title:"خرید مواد اولیه",amount:-60,account:"wallet"},{title:"فروش لیموناد",amount:150,account:"wallet"});
      complete(state,"business");
    },
    allocateBudget(state,action:PayloadAction<{fun:number;saving:number}>) {
      if(!active(state,"budget"))return;
      const {fun,saving}=action.payload;
      if(!Number.isInteger(fun)||!Number.isInteger(saving)||fun<0||saving<GOAL_PRICE||40+fun+saving+30>state.wallet)return;
      state.wallet-=40+fun+saving; state.savings+=saving;
      state.transactions.push({title:"نیازهای ضروری",amount:-40,account:"wallet"},{title:"تفریح",amount:-fun,account:"wallet"},{title:"انتقال به قلک",amount:-saving,account:"wallet"},{title:"پس‌انداز هدف",amount:saving,account:"savings"});
      complete(state,"budget");
    },
    buyProduct(state,action:PayloadAction<"helmet"|"light">) {
      if(!active(state,"shopping")||!state.card||state.wallet<30||!["helmet","light"].includes(action.payload))return;
      state.wallet-=30;state.transactions.push({title:action.payload==="helmet"?"کلاه ایمنی":"چراغ دوچرخه",amount:-30,account:"wallet"});complete(state,"shopping");
    },
    answerSecurity(state,action:PayloadAction<boolean>) {
      if(!active(state,"security"))return;
      if(!action.payload){state.securityAttempts++;return;}
      complete(state,"security");
    },
    claimGoal(state) {
      if(state.goalPurchased||state.completed.length!==MISSIONS.length||state.savings<GOAL_PRICE)return;
      state.savings-=GOAL_PRICE;state.goalPurchased=true;
      state.transactions.push({title:"خرید دوچرخه رؤیایی",amount:-GOAL_PRICE,account:"savings"});
    }
  }
});
export const {startGame,restoreGame,resetGame,openAccount,runBusiness,allocateBudget,buyProduct,answerSecurity,claimGoal}=gameSlice.actions;
export default gameSlice.reducer;
