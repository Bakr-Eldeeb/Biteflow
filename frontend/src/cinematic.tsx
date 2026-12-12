import {ArrowUpRight} from 'lucide-react';
import {Link} from 'react-router-dom';
import {Signature} from './signature';
import {Universe} from './universe';
import {asset,type Translation} from './model-stage';
import productMap from './visual-data/menu-mapping.json';
import config from './visual-data/layer-config.json';
import './cinematic.css';
import './release.css';

const photos=new Map(productMap.map(item=>[item.id,item.asset]));
export const menuPhoto=(id:number,fallback:string)=>photos.has(id)?asset(photos.get(id)!):'/food/'+fallback+'.webp';
export const pizzaBases=config.pizza.baked_base_assets as Record<string,string>;

export function CinematicLanding({t}:{t:Translation}){
 return <main className="bf-cinematic"><Signature t={t}/>
  <Universe t={t}/>
  <section className="bf-pizza-chapter">
   <img src={asset('pizza/bases/06-baked.png')} alt={t('Smoked Pepperoni pizza','بيتزا بيبروني مدخن')} loading="lazy"/>
   <div><p className="bf-eyebrow">{t('PIZZA LAB','معمل البيتزا')}</p><h2>{t('Make it yours.','جهّزها بمزاجك.')}</h2><p>{t('Start with Smoked Pepperoni. Add extra cheese or smoked beef and see it on your pizza.','ابدأ ببيتزا بيبروني مدخن. أضف الجبن أو اللحم المدخن وشوف النتيجة.')}</p>
    <Link className="button hot" to="/meal/6">{t('Build my pizza','جهّز البيتزا')}<ArrowUpRight size={18}/></Link>
   </div>
  </section>
  <section className="bf-kitchen">
   <div><h2>{t('From our kitchen to your door.','من مطبخنا لحد بابك.')}</h2><Link to="/menu" className="button hot">{t('Explore the full menu','استكشف المنيو')}</Link></div>
   {['grill','box','handoff'].map((key,i)=><figure key={key}><img loading="lazy" src={asset('environments/'+key+'.webp')} alt=""/><figcaption>{[t('Flame grilled','مشوي على اللهب'),t('Packed fresh','يتعبأ طازج'),t('At your door','لحد بابك')][i]}</figcaption></figure>)}
  </section>
 </main>;
}

export {BurgerStack as BurgerLayers} from './burger-stack';
export function PizzaLayers({id,selected}:{id:number;selected:Record<number,number>}){
 const base=pizzaBases[id];
 const pieces=[1,3].flatMap(addon=>Array.from({length:(selected[addon]||0)*(addon===1?8:6)},(_,i)=>{
  const radius=.41*Math.sqrt((i+.6)/((addon===1?24:18)+.3));
  const angle=i*2.39996+(addon===1?.4:1.78);
  const path=addon===1?'cheese-0'+(i%8+1):'smoked-beef-0'+(i%4+1);
  return <img className="bf-pizza-piece" key={addon+'-'+i} src={asset('pizza/ingredients/single/'+path+'.png')} alt=""
   style={{left:(50+100*radius*Math.cos(angle))+'%',top:(50+100*radius*Math.sin(angle))+'%',rotate:(i*73)+'deg',width:(addon===1?13:18)+'%',animationDelay:(i%8)*35+'ms'}}/>;
 }));
 return <div className="bf-pizza-stack" data-topping-count={pieces.length} aria-hidden="true">
  <img src={base?asset(base):menuPhoto(id,'pizza')} alt=""/>{pieces}
 </div>;
}
