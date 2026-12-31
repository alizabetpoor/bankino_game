import type { MissionId, Skill, Avatar } from "../types/game.ts";
export const GOAL_PRICE = 100;
export const STARTING_COINS = 100;
export const AVATARS: { id: Avatar; emoji: string; name: string }[] = [
  {id:"fox",emoji:"🦊",name:"روباه کنجکاو"},
  {id:"panda",emoji:"🐼",name:"پاندای دانا"},
  {id:"cat",emoji:"🐱",name:"گربه باهوش"},
  {id:"bear",emoji:"🐻",name:"خرس شجاع"}
];
export const MISSIONS: {id:MissionId; name:string; task:string; emoji:string; color:string; skill:Skill; xp:number}[] = [
  {id:"bank",name:"بانک شهر",task:"اولین حساب من",emoji:"🏦",color:"#ac91e8",skill:"banking",xp:20},
  {id:"business",name:"غرفه لیموناد",task:"کسب درآمد",emoji:"🍋",color:"#f4c86c",skill:"earning",xp:20},
  {id:"budget",name:"خانه قلک‌ها",task:"مدیریت پول",emoji:"🏠",color:"#ef9eae",skill:"budgeting",xp:20},
  {id:"shopping",name:"فروشگاه",task:"خرید اینترنتی امن",emoji:"🛍️",color:"#81c9af",skill:"payment",xp:20},
  {id:"security",name:"مرکز کارآگاهی",task:"محافظت از حساب",emoji:"🛡️",color:"#a1b7e7",skill:"safety",xp:20},
];
export const PRODUCTS = [{id:"helmet",name:"کلاه ایمنی دوچرخه",price:30,emoji:"⛑️"},{id:"light",name:"چراغ دوچرخه",price:30,emoji:"🔦"}] as const;
