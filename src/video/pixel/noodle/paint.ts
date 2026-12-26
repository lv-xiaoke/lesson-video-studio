import {pt, type P} from './motion';
export const ink='#21192d',white='#fff4d2',vanilla='#fff0bc',mint='#5bfbd3',coral='#ff5d47';
export type Brush=ReturnType<typeof painter>;
export const wave=(n:number)=>Math.sin(n*Math.PI*2);

export function painter(c:CanvasRenderingContext2D){
  const {round,ceil,min,max}=Math;
  const box=(x:number,y:number,w:number,h:number,col:string)=>{
    c.fillStyle=col;c.fillRect(round(x),round(y),round(w),round(h));
  };
  function slot(x:number,y:number,w:number,h:number,n:number,col:string){
    box(x+n,y,w-2*n,h,col);box(x,y+n,w,h-2*n,col);
    for(let i=1;i<n;i++){
      box(x+n-i,y+i,w-2*(n-i),1,col);
      box(x+n-i,y+h-1-i,w-2*(n-i),1,col);
    }
  }
  function panel(x:number,y:number,w:number,h:number,col:string,r=4,border=2,stroke=ink){
    slot(x,y,w,h,r,stroke);
    slot(x+border,y+border,w-2*border,h-2*border,max(1,r-1),col);
  }
  function oval(x:number,y:number,rx:number,ry:number,col:string){
    if(rx<.5||ry<.5)return;
    c.fillStyle=col;c.beginPath();
    for(let i=0;i<round(ry)*2;i++){
      const v=(i+.5)/round(ry)-1,w=max(1,round(rx*Math.sqrt(max(0,1-v*v))));
      c.rect(round(x)-w,round(y-ry)+i,w*2,1);
    }
    c.fill();
  }
  function line(points:number[],w:number,col:string){
    c.fillStyle=col;
    const off=Math.floor(w/2);
    for(let i=2;i<points.length;i+=2){
      const x=points[i-2],y=points[i-1],dx=points[i]-x,dy=points[i+1]-y;
      const n=max(1,ceil(max(Math.abs(dx),Math.abs(dy))));
      for(let j=0;j<=n;j++)c.fillRect(round(x+dx*j/n)-off,round(y+dy*j/n)-off,w,w);
    }
  }
  // Scanline fill keeps angled contours on the native pixel grid.
  function poly(points:number[],col:string,edge=0,outline=ink){
    const v=points.filter((_,i)=>i%2);
    c.fillStyle=col;c.beginPath();
    for(let row=round(min(...v));row<round(max(...v));row++){
      const hits:number[]=[];
      for(let i=0,j=points.length-2;i<points.length;j=i,i+=2){
        const ya=points[i+1],yb=points[j+1],y=row+.5;
        if((ya>y)!==(yb>y))hits.push(round(points[i]+(y-ya)*(points[j]-points[i])/(yb-ya)));
      }
      hits.sort((a,b)=>a-b);
      for(let k=0;k+1<hits.length;k+=2)c.rect(hits[k],row,hits[k+1]-hits[k],1);
    }
    c.fill();
    if(edge>0)line([...points,points[0],points[1]],edge,outline);
  }
  function at(x:number,y:number,scale:number,draw:()=>void,rotation=0,mirror=false){
    c.save();c.translate(round(x),round(y));
    if(rotation)c.rotate(rotation);
    c.scale(mirror?-scale:scale,scale);draw();c.restore();
  }
  const fade=(a:number,draw:()=>void)=>{
    if(a<=0)return;
    c.save();c.globalAlpha*=min(1,a);draw();c.restore();
  };
  const glow=(x:number,y:number,r:number,col:string,a=.38)=>fade(a,()=>{
    const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col+'00');
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
  });
  function label(text:string,x:number,y:number,sz:number,color=ink,stroke?:string){
    c.save();
    c.font='900 '+sz+'px "Microsoft YaHei", "SimHei", sans-serif';c.textAlign='center';c.textBaseline='middle';
    if(stroke){c.strokeStyle=stroke;c.lineWidth=3;c.lineJoin='round';c.strokeText(text,round(x),round(y))}
    c.fillStyle=color;c.fillText(text,round(x),round(y));c.restore();
  }
  function sparkle(x:number,y:number,r:number,col=white){
    const d=round(r);
    if(d<1)return;
    box(x-1,y-d,3,d*2+1,col);box(x-d,y-1,2*d+1,3,col);
    if(d>4)box(x-2,y-2,5,5,col);
  }
  function heart(x:number,y:number,s:number,col='#ff5260'){
    at(x,y,s,()=>{
      poly([-7,-4,-5,-7,-2,-7,0,-4,3,-7,6,-7,8,-5,8,-1,0,7,-7,0],col,2,'#822245');
      box(-5,-5,3,2,'#ffeed4');box(-5,-3,1,1,'#ffeed4');
    });
  }
  function stroke(a:P,b:P,w:number,col:string){
    line([a.x,a.y,b.x,b.y],w,col);
  }
  function shaft(a:P,b:P,w:number,col:string,lit:string){
    stroke(a,b,w+4,ink);stroke(a,b,w,col);
    stroke(pt(a.x,a.y-2),pt(b.x,b.y-2),Math.max(1,Math.floor(w/3)),lit);
  }
  return {c,box,panel,slot,oval,line,poly,at,fade,glow,label,sparkle,heart,shaft,stroke};
}
