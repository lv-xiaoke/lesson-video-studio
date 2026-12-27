// Keep cut detection at low resolution. For style, also look at a few larger luma
// frames. Sharp steps on both axes survive area scaling in a pixel sprite. Smooth
// gradients, typography and a white slide with one border are weak evidence.
export const gridWidth=640,gridHeight=360,gridSamples=12;
export const gridSize=gridWidth*gridHeight;
export function pixelGrid(frames:Buffer){
  const w=gridWidth,n=Math.floor(frames.length/gridSize);
  let aligned=0,stepped=0;
  for(let f=0;f<n;f++){
    let flat=0;
    const xEdges=[0,0],yEdges=[0,0],sharp=[0,0];
    // Exclude letterbox edges, the title bar and the usual lower caption band.
    for(let y=30;y<290;y++)for(let x=16;x<624;x++){
      const i=f*gridSize+y*w+x;
      for(let axis=0;axis<2;axis++){
        const step=axis?w:1,delta=Math.abs(frames[i]-frames[i-step]);
        if(delta<4)flat++;
        if(delta<=36)continue;
        if(axis)yEdges[y%2]++;else xEdges[x%2]++;
        if(Math.abs(frames[i-step]-frames[i-2*step])<9&&Math.abs(frames[i]-frames[i+step])<9)sharp[axis]++;
      }
    }
    const nx=xEdges[0]+xEdges[1],ny=yEdges[0]+yEdges[1];
    const area=(290-30)*(624-16);
    if(flat<area*1.55||Math.min(nx,ny)<area*.008)continue;
    const hard=(sharp[0]+sharp[1])/(nx+ny);
    const grid=Math.min(Math.abs(xEdges[0]-xEdges[1])/nx,Math.abs(yEdges[0]-yEdges[1])/ny);
    if(grid>.44&&hard>.45)aligned++;
    if(hard>.16&&Math.min(sharp[0]/nx,sharp[1]/ny)>.085)stepped++;
  }
  // A camera push can move the grid off integer boundaries for entire shots.
  return n>=3&&(aligned>=Math.max(2,Math.ceil(n/6))||stepped>=Math.ceil(n*.58));
}
