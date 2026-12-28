import React from 'react';
import {Composition, registerRoot, staticFile, useCurrentFrame} from 'remotion';
import {FPS, type Film} from '../../shared/pixel';
import {originalEdits} from '../../shared/hybrid';
import {StoryFrame} from '../pixel/scenes';
import {samplePlay} from '../pixel/noodle/sample';
import {HybridVisual, type HybridProps} from './HybridVisual';

function Movie({film, edits, clips}: Omit<HybridProps,'onClipError'>) {
  const staged=Object.fromEntries(Object.entries(clips).map(([key,clip])=>
    [key,{...clip,src:staticFile(clip.src)}]));
  return <HybridVisual film={film} edits={edits} clips={staged}/>;
}

function Take({film}:{film:Film}) {
  const f=useCurrentFrame();
  return <StoryFrame frame={{shot:film.shots[0], f, g:f}} film={film} index={0} clean/>;
}

const sample:Film={
  title:'镜头预览', summary:'', frames:120, captions:[],
  shots:[{scene:'hook',camera:'push',place:'studio',mood:'curious',action:'inspect',prop:'book',
    title:'镜头预览',left:'提问',right:'查证',lines:[''],from:0,frames:120,first:3,second:59,hit:32,reveal:95}],
};
function Root() {
  return <>
    <Composition id="HybridMovie" component={Movie} width={1920} height={1080} fps={FPS}
      durationInFrames={samplePlay.frames} calculateMetadata={({props})=>({durationInFrames:props.film.frames})}
      defaultProps={{film:samplePlay,edits:originalEdits(samplePlay),clips:{}}}/>
    <Composition id="LocalTake" component={Take} width={1920} height={1080} fps={FPS}
      durationInFrames={sample.frames} calculateMetadata={({props})=>({durationInFrames:props.film.frames})}
      defaultProps={{film:sample}}/>
  </>;
}

registerRoot(Root);
