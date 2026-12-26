'use client';
import {Pup,C,px,st,seq,spin,tile,Spark,Lamp,Bits} from '@/video/pixel/art';
import {Item,Helper} from '@/video/pixel/actors';
import {PanelRoom,Bench,Mug,DeskLamp,Screen} from '@/video/pixel/workshop';
import styles from './pixel.module.css';

export function StudioArt(){
  return <svg aria-hidden="true" width="100%" height="100%" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" shapeRendering="crispEdges">
    <PanelRoom g={81} dawn={.93} />
    <Bench y={133}/>
    <DeskLamp x={34} y={136} s={1.45}/>
    <Pup x={123} y={136} g={67} s={2.08} think/>
    <g className={styles.float}><Helper x={205} y={61} s={1.46} happy g={46} pick/></g>
    <g transform={st(202,117)}>
      {tile(-32,-21,64,42,C.ink,3)}{tile(-30,-19,60,36,C.blue,2)}
      <Screen x={-26} y={-16} w={52} h={28} g={3}>
        <path d="M22 7l11 7l-11 7z" fill={C.mint}/>
      </Screen>
      <Lamp x={16} y={14} r={2} c={C.yellow}/><Lamp x={23} y={14} r={2}/>
    </g>
    <Mug x={154} y={135} g={42}/>
    <Item kind="book" x={253} y={123} s={1.25} g={7} angle={-8}/>
    <Item kind="bulb" x={154} y={36} g={5} s={1.12} glow angle={16}/>
    <Spark x={244} y={34} f={22} c={C.cream} s={1.1}/><Spark x={82} y={68} f={22} s={.9}/>
    <g transform={st(84,153)+' '+spin(-5)}>
      {tile(-18,-10,36,20,C.ink,3)}
      {seq(5).map(i=><g key={i}>{px(-14+i*6,-6,2,11,C.edge)}</g>)}
    </g>
    <Bits v="PIXEL STUDIO" x={202} y={162} s={1.04} c={C.paper}/>
  </svg>
}
