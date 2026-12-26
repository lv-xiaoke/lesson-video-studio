import React,{useCallback,useState} from 'react';
import {AbsoluteFill,Composition,Sequence,registerRoot,useCurrentFrame,useDelayRender,staticFile} from 'remotion';
import {type Film,FPS,type Beat} from '../../shared/pixel';
import {Poster,StoryFrame} from './scenes';
import {StageView} from './noodle/StageView';
import {samplePlay} from './noodle/sample';

type Options={film:Film;poster:boolean};
function Diner({shot,poster}:{shot:Beat;poster:boolean}){
  const f=useCurrentFrame();
  const {delayRender,continueRender,cancelRender}=useDelayRender();
  const [handle]=useState(()=>delayRender('载入面馆布景'));
  const ready=useCallback(()=>continueRender(handle),[continueRender,handle]);
  const fail=useCallback((e:Error)=>cancelRender(e),[cancelRender]);
  return <StageView shot={shot} f={f} poster={poster} ready={ready} fail={fail}
    src={staticFile('pixel/noodle/'+shot.stage!.set+'.png')}/>;
}
function Segment({film,index}:{film:Film;index:number}){
  const f=useCurrentFrame(),shot=film.shots[index];
  if(shot.stage)return <Diner shot={shot} poster={false}/>;
  return <StoryFrame film={film} index={index} frame={{f,g:f+shot.from,shot}}/>;
}
function PixelStory({film,poster}:Options){
  const shot=film.shots[0];
  return <AbsoluteFill style={{backgroundColor:'#161a30'}}>
    {poster?(shot?.stage?<Diner shot={shot} poster/>:<Poster film={film}/>):film.shots.map((s,i)=>
      <Sequence key={i} name={s.title} from={s.from} durationInFrames={s.frames}>
        <Segment film={film} index={i}/>
      </Sequence>)}
  </AbsoluteFill>
}
function Root(){
  return <Composition id="PixelStory" component={PixelStory} width={1920} height={1080} fps={FPS}
    durationInFrames={600} calculateMetadata={({props})=>({durationInFrames:props.film.frames})}
    defaultProps={{film:samplePlay,poster:false}}/>;
}
registerRoot(Root);
