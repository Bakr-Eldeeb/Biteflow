import {lazy,Suspense,useEffect,useRef,useState,type RefObject} from 'react';
const Renderer=lazy(()=>import('./scene'));
export type ModelId='burger-layered'|'burger-scan'|'pizza-compact'|'pizza-plated'|'pizza-bigboss';
export type Translation=(en:string,ar:string)=>string;
export const asset=(path:string)=>'/assets/biteflow/'+path;
const credits:Record<ModelId,string>={
 'burger-layered':'Ehsan Abbasi · CC BY-SA 4.0',
 'burger-scan':'Myrtille · CC BY 4.0',
 'pizza-compact':'erebus3d · CC BY 4.0',
 'pizza-plated':'Rigsters · CC BY 4.0',
 'pizza-bigboss':'ponomarovmax · CC BY 4.0'
};
export function ModelStage({model,t,progress,interactive=false}:{model:ModelId;t:Translation;progress?:RefObject<number>;interactive?:boolean}){
 const host=useRef<HTMLDivElement>(null);
 const [started,start]=useState(false);
 const [visible,setVisible]=useState(false);
 const [reduced,setReduced]=useState(false);
 const [status,setStatus]=useState('loading');
 const [turn,setTurn]=useState(0);
 const [zoom,setZoom]=useState(1);
 useEffect(()=>{
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const update=()=>setReduced(media.matches);update();
  media.addEventListener('change',update);
  const observed=new IntersectionObserver(([entry])=>{
   setVisible(entry.isIntersecting);
   if(entry.isIntersecting&&!media.matches)start(true);
  },{rootMargin:'80px'});
  if(host.current)observed.observe(host.current);
  return()=>{observed.disconnect();media.removeEventListener('change',update)};
 },[]);
 useEffect(()=>{if(visible&&!reduced)start(true)},[visible,reduced]);
 const shown=reduced?'reduced-motion':status;
 return <figure className="bf-model">
  <div className="bf-viewport" ref={host} data-render-state={shown} data-model={model}>
   {started&&<Suspense fallback={null}><Renderer model={model} progress={progress} interactive={interactive}
     active={visible&&!reduced} turn={turn} zoom={zoom} status={setStatus}/></Suspense>}
   {shown!=='ready'&&<img className="bf-model-poster" src={'/assets/3d/previews/'+(model==='burger-layered'?'burger-layered-exploded':model)+'.webp'} alt="" />}
  </div>
  <figcaption><a href={'/assets/3d/licenses/'+model+'.txt'}>{credits[model]}</a>
   {interactive&&shown==='ready'&&<span className="bf-orbit"><button type="button" onClick={()=>setTurn(turn+.55)}>{t('Rotate','لف النموذج')}</button>
    <button type="button" aria-pressed={zoom!==1} onClick={()=>setZoom(zoom===1?1.23:1)}>{t('Zoom','تكبير')}</button></span>}
   {(shown==='lost'||shown==='unavailable')&&<span role="status">{t('Static preview shown','يتم عرض صورة ثابتة')}</span>}
  </figcaption>
 </figure>;
}
