// Only used for the Studio blocking preview. Jobs always supply the actual director's plan.
import {directNoodles} from '../../../shared/noodle';
import {layout} from '../../../server/pixel/timing';

export const samplePlay=layout(directNoodles({
  garnish:'香菜',soup:'牛肉面',
  shots:[
    {beat:'order',line:'来碗牛肉面，别放香菜！',camera:'wide',move:'point'},
    {beat:'save',line:'不加香菜，记住啦！',camera:'push',move:'write'},
    {beat:'return',line:'老板，老样子！',camera:'follow',move:'wave'},
    {beat:'stop',line:'等等，这碗不放香菜！',camera:'close',move:'brake'},
    {beat:'serve',line:'嘿，你还记得呀！',camera:'wide',move:'carry'},
    {beat:'taste',line:'记忆，让智能体听懂了老样子。',camera:'push',move:'slurp'},
  ],
}),[2.18,1.74,1.58,2.23,1.88,2.96],20);
