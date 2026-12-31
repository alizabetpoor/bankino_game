import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { freshLearning, practice, type Learning, type PracticeAction } from "../../game/learning.ts";

const slice = createSlice({
  name: "learning",
  initialState: freshLearning,
  reducers: {
    restoreLearning: (_state, action: PayloadAction<Learning>) => action.payload,
    performPractice: (state, { payload }: PayloadAction<{ action: PracticeAction; at: number }>) => practice(state, payload.action, payload.at),
  },
});
export const { restoreLearning, performPractice } = slice.actions;
export default slice.reducer;
