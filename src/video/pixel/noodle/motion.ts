// Coordinates are in a 480x270 pixel stage. The controller owns contacts,
// not individual sprites: both actors sample the very same prop trajectory.
export type P={x:number;y:number};
export const pt=(x:number,y:number):P=>({x,y});
export const mix=(a:number,b:number,u:number)=>a+(b-a)*u;
export const phase=(t:number,a:number,b:number)=>Math.min(1,Math.max(0,(t-a)/(b-a)));
export function ease(t:number,a:number,b:number){
  const u=phase(t,a,b);
  return u*u*(3-2*u);
}
export const up=(u:number,start:number,end:number)=>Math.sin(Math.PI*phase(u,start,end));
export const between=(a:P,b:P,u:number)=>pt(mix(a.x,b.x,u),mix(a.y,b.y,u));

export function handOff(u:number,move:'brake'|'dash'){
  const wind=ease(u,.02,.255),back=ease(u,.31,.59),drop=phase(u,.28,.4);
  const pinch=pt(295-47*wind+35*back,128-54*wind-22*back+84*ease(u,.56,.75));
  const rush=move==='dash';
  const enter=ease(u,rush?.201:.133,.36);
  const robot=pt(-98+198*enter+13*up(u,.3,.478)-14*ease(u,.54,.83),
    99-19*up(u,.18,.40)+9*up(u,.35,.48)+2*Math.cos(u*18));
  const palm=between(pt(robot.x+49,robot.y+54),pt(241,119),ease(u,.261,.40));
  palm.y+=8*up(u,.40,.477)-9*up(u,.477,.57);
  palm.x-=92*ease(u,.54,.81);
  palm.y+=11*ease(u,.55,.82);
  const leaf=u<.28?pinch:u<.40?pt(248-7*drop,74+45*drop*drop):palm;
  return {robot,palm,pinch,leaf,landed:u>=.4,enter};
}
export function service(u:number,move:'carry'|'slide'){
  const slide=move==='slide',arrive=ease(u,0,.36);
  const robot=pt(515-189*arrive+39*ease(u,.41,.9),99+12*up(u,.16,.42)+3*Math.sin(13*u));
  const bowl=pt(413-(slide?171:199)*arrive-(slide?82:54)*ease(u,.36,slide?.60:.54),
    158+38*ease(u,.195,.36)-7*up(u,0,.26));
  const release=ease(u,slide?.355:.493,.72);
  const hand=between(pt(bowl.x+45,bowl.y-20),pt(robot.x-44,robot.y+52),release);
  return {robot,bowl,hand,placed:u>=.36,released:release>.95};
}
export function grip(u:number,move:'bite'|'slurp'){
  const lift=ease(u,.035,.245),down=ease(u,.476,.68);
  const approach=ease(u,.20,move==='bite'?.313:.48);
  const eat=ease(u,.29,move==='bite'?.4:.522);
  const tips=pt(190+6*lift-15*approach+44*down,163-46*lift+4*approach+45*down);
  const paw=pt(tips.x+56+4*down,tips.y-19+12*approach-12*down);
  const head=pt(142+9*approach-10*down,90+6*approach-5*down+2*Math.sin(59*u)*up(u,.54,.84));
  return {head,tips,paw,lift,eat,down};
}

// A spring-loaded segmented elbow. Extend the forearm only after the elbow straightens.
export function elbow(from:P,to:P,bend:number):P{
  const dx=to.x-from.x,dy=to.y-from.y,d=Math.max(.01,Math.hypot(dx,dy));
  const h=Math.min(23,Math.sqrt(Math.max(0,46*46-.25*d*d))) * bend;
  return pt(from.x+dx*.5-dy/d*h,from.y+dy*.5+dx/d*h);
}
