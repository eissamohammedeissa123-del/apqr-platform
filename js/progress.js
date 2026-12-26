import { S, ls } from "./store.js";
export const progressKey=()=> "path-v2-"+(S.user?.id||"guest");
export const progress=()=>ls.get(progressKey(),{});
export function setStep(step,on=true){const p=progress();p[step]=on;ls.set(progressKey(),p);}
