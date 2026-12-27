import {planFor} from './reference.ts';
import type {Brief} from './pixel.ts';

// CNY per million tokens, uncached, peak hours. Non-peak rates are half.
// Source checked 2026-12-27. No account lookup or external request is made here.
export const pricingPage='https://api-docs.deepseek.com/zh-cn/quick_start/pricing/';
const rates:Record<string,[number,number]>={
  'deepseek-flash':[2,8],'deepseek-v4-flash':[2,8],'deepseek-v4-flash-vision-exp':[2,8],'deepseek-v4-pro':[9,27]
};
export function priceEstimate(model:string,brief:Brief,first=true,edit=false){
  if(!Object.hasOwn(rates,model)||(!first&&!edit))return;
  const [read,write]=rates[model];
  const count=planFor(brief).count;
  // Approximate the prompt protocol, topic, shot vocabulary, narration and optional revision separately.
  // Actual tokens depend on segmentation, returned JSON, and whether a revision is needed.
  const topic=Array.from(brief.prompt).length;
  const initial=brief.story?{input:650+topic,output:225}:
    {input:1300+topic+(brief.reference?150+count*5:0),output:65+count*112+brief.seconds*3};
  const revision={input:550+topic+count*40+brief.seconds*4,output:45+count*35+brief.seconds*4};
  const round=(x:number)=>Math.ceil(x/50)*50;
  const input=round((first?initial.input:0)+(edit?revision.input:0));
  const output=round((first?initial.output:0)+(edit?revision.output:0));
  const min=first?(round(initial.input)*read+round(initial.output)*write)/2e6:0;
  return {min,max:(input*read+output*write)/1e6,input,output};
}
