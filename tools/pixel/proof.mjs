// Offline visual regression sheet. No API requests or access to course/voice data.
import {bundle} from '@remotion/bundler';
import {openBrowser,selectComposition,renderStill} from '@remotion/renderer';
import {resolve,join} from 'node:path';
import {mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {sceneNames,actions,cameras,moods,places,props,readBoard} from '../../src/shared/pixel.ts';
import {layout} from '../../src/server/pixel/timing.ts';

const dir=resolve('data/productions/scene-proof');
mkdirSync(dir,{recursive:true});
const choice=(collection,i)=>Object.keys(collection)[i%Object.keys(collection).length];
const shots=Array.from({length:10},(_,i)=>({
  title:'一张纸的旅程',scene:choice(sceneNames,i),prop:choice(props,i),action:choice(actions,i),
  place:choice(places,i),camera:choice(cameras,i),mood:choice(moods,i),
  left:'装进信封',right:'抵达远方',lines:['装进信封，再贴上邮票。','小机器人把我们的信送到了远方。'],
}));
const board=readBoard({title:'一封信怎样送到远方？',summary:'跟着小机器人寄一次信。',shots},60);
const film=layout(board,Array(20).fill(2.44),60);
const serveUrl=await bundle({entryPoint:resolve('src/video/pixel/index.tsx')});
const browser=await openBrowser('chrome',{logLevel:'error'});
try{
  const inputProps={film,poster:false};
  const common={serveUrl,inputProps,puppeteerInstance:browser,logLevel:'error'};
  const composition=await selectComposition({...common,id:'PixelStory'});
  if(composition.durationInFrames!==film.frames)throw new Error('Frame budget not applied');
  for(const [i,s] of film.shots.entries()){
    for(const j of [0,1]){
      await renderStill({...common,composition,scale:.25,frame:s.from+(j?s.reveal+8:s.hit+5),
        output:join(dir,'shot-'+String(i*2+j).padStart(2,'0')+'.png'),imageFormat:'png',overwrite:true});
    }
  }
  const cover={...common,inputProps:{film,poster:true}};
  const poster=await selectComposition({...cover,id:'PixelStory'});
  await renderStill({...cover,composition:poster,frame:0,scale:.5,
    output:join(dir,'cover.png'),imageFormat:'png',overwrite:true});
  execFileSync('ffmpeg',['-loglevel','error','-y','-i',join(dir,'shot-%02d.png'),'-vf','tile=4x5',
    '-frames:v','1',join(dir,'sheet.png')],{windowsHide:true});
  console.log('20 scene samples and poster rendered under '+dir);
}finally{await browser.close({silent:true})}
