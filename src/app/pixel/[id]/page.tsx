import { Screening } from '@/features/pixel/Screening';

export default async function MoviePage({params}:{params:Promise<{id:string}>}){
  const {id}=await params;
  return <Screening id={id}/>;
}
