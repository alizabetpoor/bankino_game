import {configureStore} from "@reduxjs/toolkit";
import game from "./slices/gameSlice";
import learning from "./slices/learningSlice";
export const makeStore=()=>configureStore({reducer:{game,learning}});
export type AppStore=ReturnType<typeof makeStore>;
export type RootState=ReturnType<AppStore["getState"]>;
export type AppDispatch=AppStore["dispatch"];
