'use client';
import {captionIndices,layouts,shownTime,type ShotEdit} from '@/shared/hybrid';
import {FPS,type Film} from '@/shared/pixel';
import ui from './editor.module.css';

type Props={
  film:Film; index:number; edit:ShotEdit; update:(v:Partial<ShotEdit>)=>void;
  frames?:number; seek:(frame:number)=>void; frame:number;
};
export function Picture({edit,frames,update,seek,film,index}:Omit<Props,'frame'>){
  const shot=film.shots[index];
  const span=edit.span??{start:0,end:shot.frames};
  const length=span.end-span.start;
  function trim(start:number,end:number,frame:number){
    update({span:start===0&&end===shot.frames?undefined:{start,end}});
    seek(shot.from+frame);
  }
  return <div className={ui.block}>
    <div className={ui.row}><strong>画面布局</strong><small>{frames?'原配音不变':'先应用一条素材'}</small></div>
    <div className={ui.layouts}>
      {(Object.keys(layouts) as ShotEdit['layout'][]).map(layout=>
        <button key={layout} aria-pressed={edit.layout===layout} disabled={!frames&&layout!=='original'}
          onClick={()=>{update({layout});seek(shot.from)}}>
          <span data-mode={layout}/>{layouts[layout]}
        </button>)}
    </div>
    {frames!==undefined&&edit.layout!=='original'&&<>
      <div className={ui.fields}>
        <label>适配方式<select value={edit.fit} onChange={e=>update({fit:e.target.value as ShotEdit['fit']})}>
          <option value="contain">完整显示</option><option value="cover">居中裁切</option>
        </select></label>
        <label>素材入点 · 帧<input type="number" min={0} max={frames-1} value={edit.offset}
          onChange={e=>{update({offset:Math.min(frames-1,Math.max(0,Math.floor(Number(e.target.value))))});seek(shot.from+span.start)}}/></label>
      </div>
      <details open={!!edit.span||undefined}>
        <summary>替换区间 · {(span.start/FPS).toFixed(2)} – {(span.end/FPS).toFixed(2)} 秒</summary>
        <label>开始 · 第 {span.start} 帧
          <input aria-label="替换开始帧" type="range" min={0} max={shot.frames-1} value={span.start}
            onChange={e=>{const f=Number(e.target.value);trim(f,Math.max(f+1,span.end),f)}}/></label>
        <label>结束 · 第 {span.end} 帧前
          <input aria-label="替换结束帧" type="range" min={1} max={shot.frames} value={span.end}
            onChange={e=>{const f=Number(e.target.value);trim(Math.min(f-1,span.start),f,f-1)}}/></label>
        <div className={ui.row}><small>区间外沿用原动画</small><button className={ui.link}
          onClick={()=>trim(0,shot.frames,0)}>覆盖全镜</button></div>
      </details>
      <small>从素材 {(edit.offset/FPS).toFixed(2)} 秒起播，{frames-edit.offset<length?'素材偏短，镜内循环播放':frames-edit.offset>length?'超出区间的部分将裁掉':'长度正好匹配'}。</small>
    </>}
  </div>;
}

export function Layers({film,index,edit,update,frame,seek}:Props){
  const shot=film.shots[index], d=film.demonstrations?.[index];
  const {board,number,captions}=edit;
  const example=d&&'claim' in d?(edit.example??{claim:d.claim,last:d.last}):null;
  const labels=edit.labels??{title:shot.title,left:shot.left,right:shot.right};
  return <>
    <div className={ui.block}>
      <div className={ui.row}><strong>板书</strong>
        <label className={ui.check}><input type="checkbox" checked={board.visible} onChange={e=>update({board:{...board,visible:e.target.checked}})}/>显示板书</label>
      </div>
      {board.visible?<><label>板书标题<input value={board.title} maxLength={40} onChange={e=>update({board:{...board,title:e.target.value}})}/></label>
        <label>板书正文<textarea rows={2} value={board.text} maxLength={96} onChange={e=>update({board:{...board,text:e.target.value}})}/></label></>:
        <small>给这一镜加一张说明卡，不会写进原始素材。</small>}
    </div>
    <div className={ui.block}>
      <div className={ui.row}><strong>数字标注</strong><label className={ui.check}>
        <input type="checkbox" checked={number.visible} onChange={e=>update({number:{...number,visible:e.target.checked}})}/>显示数字</label></div>
      {number.visible&&<>
        <label>数字和单位<input value={number.text} placeholder="例如 第 42 页" maxLength={16} onChange={e=>update({number:{...number,text:e.target.value}})}/></label>
        <div className={ui.row}><span>出现时间 · 镜内 {(number.from/FPS).toFixed(2)} 秒</span>
          <button className={ui.link} onClick={()=>update({number:{...number,from:Math.max(0,Math.min(shot.frames-1,frame-shot.from))}})}>用当前帧</button></div>
        <input type="range" aria-label="数字出现帧" max={shot.frames-1} min={0} value={number.from}
          onChange={e=>{const from=Number(e.target.value);update({number:{...number,from}});seek(shot.from+from)}}/>
        <small>叠加标注不会擦掉视频里已经拍到的数字。</small>
      </>}
    </div>
    {edit.layout!=='replace'&&!shot.stage&&<div className={ui.block}>
      <div className={ui.row}><strong>原动画 · {example?'页码示例':'镜头文字'}</strong>
        <button className={ui.link} onClick={()=>update({example:undefined,labels:undefined})}>还原</button></div>
      {example?<div className={ui.fields}>{(['claim','last'] as const).map(key=>
        <label key={key}>{key==='claim'?'回答页码':'末页'}<input type="number" min={1} max={9999} value={example[key]}
          onChange={e=>update({example:{...example,[key]:Math.min(9999,Math.max(1,Math.trunc(Number(e.target.value))))}})}/></label>)}</div>:
        (['title','left','right'] as const).map(key=><label key={key}>{{title:'镜头标题',left:'第一短语',right:'第二短语'}[key]}
          <input value={labels[key]} maxLength={key==='title'?16:11} onChange={e=>update({labels:{...labels,[key]:e.target.value}})}/></label>)}
      <small>{example?'仅修改这一镜的示例。请核对相邻镜头、字幕和原声。':'不同动画模板会选用不同短语，原声保持不变。'}</small>
    </div>}
    <div className={ui.block}>
      <div className={ui.row}><strong>字幕</strong>
        <label className={ui.check}><input type="checkbox" checked={captions.visible} onChange={e=>update({captions:{...captions,visible:e.target.checked}})}/>显示字幕</label></div>
      {captions.visible&&captionIndices(film,shot).map(i=>{
        const c=film.captions[i],start=Math.max(shot.from,Math.round(c.startMs*FPS/1000));
        return <div key={i}>
          <div className={ui.row}><button className={ui.link} onClick={()=>seek(start)}>▷ {shownTime(start)}</button>
            {captions.lines[i]!==undefined&&<button className={ui.link} onClick={()=>{
              const lines={...captions.lines};delete lines[i];update({captions:{...captions,lines}});
            }}>还原这句</button>}</div>
          <textarea rows={2} aria-label={'字幕 '+(i+1)} maxLength={88} value={captions.lines[i]??c.text}
            onChange={e=>update({captions:{...captions,lines:{...captions.lines,[i]:e.target.value}}})}/>
        </div>;
      })}
      <small>保留原有时码。修改字幕不会重新合成配音。</small>
    </div>
  </>;
}
