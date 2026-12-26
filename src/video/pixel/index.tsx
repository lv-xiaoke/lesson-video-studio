import React from 'react';
import {AbsoluteFill,Composition,Sequence,registerRoot,useCurrentFrame} from 'remotion';
import {type Film,FPS} from '../../shared/pixel';
import {Poster,StoryFrame} from './scenes';

type Options={film:Film;poster:boolean};
function Segment({film,index}:{film:Film;index:number}){
  const f=useCurrentFrame(),shot=film.shots[index];
  return <StoryFrame film={film} index={index} frame={{f,g:f+shot.from,shot}}/>;
}
function PixelStory({film,poster}:Options){
  return <AbsoluteFill style={{backgroundColor:'#161a30'}}>
    {poster?<Poster film={film}/>:film.shots.map((s,i)=>
      <Sequence key={i} name={s.title} from={s.from} durationInFrames={s.frames}>
        <Segment film={film} index={i}/>
      </Sequence>)}
  </AbsoluteFill>
}
function Root(){
  return <Composition id="PixelStory" component={PixelStory} width={1920} height={1080} fps={FPS}
    durationInFrames={FPS} calculateMetadata={({props})=>({durationInFrames:props.film.frames})}
    defaultProps={{film:{title:'',summary:'',frames:FPS,shots:[],captions:[]},poster:false}}/>;
}
registerRoot(Root);
