import {useRef,useState,type CSSProperties} from 'react';
import {Link} from 'react-router-dom';
import {ArrowLeft,ArrowRight,ArrowUpRight} from 'lucide-react';
import {asset,type Translation} from './model-stage';

const categories=[
 ['Burgers','برجر','burger','#783419'],['Pizza','بيتزا','pizza','#9b421c'],['Chicken','دجاج','chicken','#855118'],
 ['Sides','أطباق جانبية','sides','#816534'],['Drinks','مشروبات','drinks','#315c45'],['Desserts','حلويات','desserts','#744a44']
];
export function Universe({t}:{t:Translation}){
 const [index,select]=useState(0),start=useRef<number|null>(null);
 const [en,ar,photo,wash]=categories[index];
 const step=(offset:number)=>select(i=>(i+offset+categories.length)%categories.length);
 const direction=document.documentElement.dir==='rtl'?-1:1;
 return <section className="food-universe" aria-labelledby="universe-title" style={{'--wash':wash} as CSSProperties}
  onKeyDown={e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();step((e.key==='ArrowRight'?1:-1)*direction)}}}>
  <div className="universe-head"><h2 id="universe-title">{t('Food universe','عالم المنيو')}</h2><div className="universe-arrows">
   <button aria-label={t('Previous category','القسم السابق')} onClick={()=>step(-1)}><ArrowLeft/></button>
   <button aria-label={t('Next category','القسم التالي')} onClick={()=>step(1)}><ArrowRight/></button>
  </div></div>
  <div className="universe-scene" onPointerDown={e=>{start.current=e.clientX;e.currentTarget.setPointerCapture(e.pointerId)}}
   onPointerCancel={()=>{start.current=null}} onPointerUp={e=>{if(start.current!==null&&Math.abs(e.clientX-start.current)>48)step((e.clientX<start.current?1:-1)*direction);start.current=null}}>
   <img key={photo} draggable={false} loading="lazy" alt="" src={asset('menu/fallbacks/'+photo+'.webp')}/>
   <div aria-live="polite"><h3 key={en}>{t(en,ar)}</h3></div>
  </div>
  <div className="universe-foot"><div className="universe-dots">{categories.map(([name,arabic],i)=><button key={name} aria-pressed={i===index} onClick={()=>select(i)}>{t(name,arabic)}</button>)}</div>
   <Link to={'/menu?category='+(index+1)}>{t('Explore '+en,'استكشف '+ar)}<ArrowUpRight size={17}/></Link></div>
 </section>;
}
