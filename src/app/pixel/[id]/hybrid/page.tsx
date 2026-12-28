import {HybridEditor} from '@/features/hybrid/HybridEditor';

export default async function HybridPage({params}:{params:Promise<{id:string}>}){
  const {id}=await params;
  return <HybridEditor key={id} id={id}/>;
}
