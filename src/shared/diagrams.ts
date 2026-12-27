import type {Shot,Film} from './pixel.ts';

export const graphicNames={
  cache:'浏览器与缓存',lookup:'二分查找',orbit:'地轴与日照',sensor:'光控路灯',
  cycle:'蒸发与降水',circuit:'电路开合',wave:'波的传播',plant:'叶片和光照',
  network:'节点传递',filter:'筛选与聚焦',layers:'分层存储',flow:'流程传递',versus:'两种结果',steps:'逐步演示'
} as const;
export type Graphic=keyof typeof graphicNames;
export function inferGraphic(s:Shot,title:string):Graphic {
  if(s.graphic)return s.graphic;
  const text=[s.title,...s.lines,s.left,s.right].join('');
  const rules:[RegExp,Graphic][]=[
    [/网页|浏览器|缓存|服务器|网址|下载|网站/,'cache'],[/二分|中间的数|有序数组|查找范围/,'lookup'],
    [/地轴|地球公转|四季|黄赤交角|冬至|夏至/,'orbit'],[/光控|路灯|光线传感|光敏/,'sensor'],
    [/水循环|降水|下雨|蒸发|水蒸气|降雨/,'cycle'],[/电路|电流|电池|电源|导线/,'circuit'],
    [/声波|波长|频率|波动|振动/,'wave'],[/叶绿|光合|叶片|植物|树叶/,'plant']
  ];
  const focus=rules.find(([r])=>r.test(text))?.[1];
  if(focus)return focus;
  if(s.scene==='hook'||s.scene==='wrap'||s.scene==='discover'){
    const theme=rules.find(([r])=>r.test(title))?.[1];
    if(theme)return theme;
  }
  if(s.scene==='compare')return 'versus';
  if(s.scene==='search'||s.scene==='inspect')return 'filter';
  if(s.scene==='store'||/记录|保存|存储|偏好|记忆|档案/.test(text))return 'layers';
  if(s.scene==='map'||/第一步|第二步|最后一步/.test(text))return 'steps';
  if(s.scene==='chat'||/神经|网络|节点|数据|模型|人工智能|AI/.test(text+title))return 'network';
  return 'flow';
}
export function usesDiagram(film:Film,index:number){
  return (!!film.visual&&film.visual!=='pixel')||!!film.shots[index]?.graphic;
}
