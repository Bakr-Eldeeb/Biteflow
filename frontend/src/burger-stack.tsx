import {cloneElement,type ReactNode,type CSSProperties} from 'react';
import {TransitionGroup} from './presence';
import {asset} from './model-stage';
import config from './visual-data/layer-config.json';

const specs:Record<string,[number,number,number,number]>={
 // Width, silhouette height, visible rise, lateral offset, all relative to product width.
 'bottom-bun':[.92,.283,.080,0],lettuce:[1.045,.228,.042,-.006],pickles:[.92,.188,.031,.01],
 tomato:[.965,.215,.040,-.005],'beef-patty':[1,.285,.090,0],cheddar:[1.025,.235,.033,.009],
 'beef-patty-alt':[.995,.29,.084,-.007],'cheddar-alt':[1.012,.225,.037,-.004],
 'grilled-onion':[.89,.20,.032,.006],'signature-sauce':[.88,.14,.019,.002],
 'smoked-beef':[.96,.245,.055,.009],'top-bun':[.968,.356,0,.003]
};
type Layer={key:string;id:string};
const base=config.burger.base_order_bottom_to_top;

function recipe(product:number,extras:Record<number,number>){
 const stack:Layer[]=base.filter(key=>product===2||!['beef-patty-alt','cheddar-alt'].includes(key)).map(key=>({key,id:key}));
 if(product===3)stack.splice(stack.length-2,0,{key:'smoked-beef',id:'base-smoked'});
 for(const addon of config.addons){
  const key=addon.burger;
  if(!key)continue;
  const count=extras[addon.id]||0;
  const index=addon.id===2?stack.reduce((last,layer,i)=>layer.key.includes('patty')?i:last,-1)+1:stack.length-1;
  stack.splice(index,0,...Array.from({length:count},(_,i)=>({key,id:'extra-'+addon.id+'-'+i})));
 }
 return stack;
}
export function BurgerStack({selected={},productId=2,separated=false,opening=false,pins}:{selected?:Record<number,number>;productId?:number;separated?:boolean;opening?:boolean;pins?:Record<string,ReactNode>}){
 const layers=recipe(productId,selected);
 const compressed=Math.max(.62,1-(layers.length-11)*.034);
 let rise=0;
 const slots=layers.map((layer,i)=>{
  const [w,h,step,x]=specs[layer.key];
  const position=rise;rise+=step*compressed;
  return {...layer,index:i,w,h,position,x};
 });
 const height=rise+specs['top-bun'][1];
 const gap=opening?.235:.14;
 const style={'--stack-h':height,'--gap-h':(layers.length-1)*gap,...(!opening?{'--spread':separated?1:0}:{})} as CSSProperties;
 const images=slots.map(({id,key,index,w,h,position,x})=>({id,node:<div className="ingredient-slot" data-layer={key} style={{
  '--w':w,'--h':h,'--base':position,'--lift':index*gap,'--x':x,'--sway':opening?(index-(layers.length-1)/2)*.033:0,zIndex:index+1
 } as CSSProperties}><img src={asset('burger/ingredients/'+key+'.webp')} alt="" draggable={false} fetchPriority={opening?'high':'auto'} />{pins?.[key]}</div>}));
 return <div className={'photo-stage'+(opening?' signature-stack':' lab-stack')} data-ingredient-count={layers.length} style={style} aria-hidden={pins?undefined:true}>
   <div className="stack-shadow"/><div className="photo-stack">
    {opening?images.map(({id,node})=>cloneElement(node,{key:id})):<TransitionGroup items={images}/>}
   </div>
 </div>;
}
