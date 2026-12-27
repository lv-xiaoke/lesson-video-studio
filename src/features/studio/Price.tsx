import {useState} from 'react';
import {priceEstimate,pricingPage} from '@/shared/pricing';
import type {Brief} from '@/shared/pixel';

export function Price({model,brief,first,edit}:{model:string;brief:Brief;first:boolean;edit:boolean}){
  const [details,show]=useState(false);
  if(!first&&!edit)return null;
  const estimate=priceEstimate(model,brief,first,edit);
  return <div className="model-price">
    <div><b>{estimate?'预计约 ¥'+estimate.min.toFixed(4)+'～¥'+estimate.max.toFixed(4):'暂无该模型参考单价'}</b>
      {estimate&&<button className="link" aria-expanded={details} onClick={()=>show(!details)}>{details?'收起':'估算依据'}</button>}</div>
    {(details||!estimate)&&<p>{estimate&&<>按最多 {Number(first)+Number(edit)} 次请求、约 {estimate.input} 个输入和 {estimate.output} 个输出 token 估算。低值按空闲时段、高值按高峰时段{first&&edit?'且包含一次精简':''}计算，均不计缓存折扣。以实际用量和平台账单为准。 </>}
      <a href={pricingPage} rel="noreferrer" target="_blank">查看 DeepSeek 官方价格 ↗</a></p>}
  </div>
}
