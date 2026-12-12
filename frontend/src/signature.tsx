import {useLayoutEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowDown,ArrowUpRight} from 'lucide-react';
import gsap from 'gsap';
import {ScrollTrigger} from 'gsap/ScrollTrigger';
import {BurgerStack} from './burger-stack';
import type {Translation} from './model-stage';

const ingredients=[
 ['Toasted brioche','بريوش محمص','A sesame crown with a soft centre and a toasted edge.','خبز سمسم طري من الداخل ومحمص على الأطراف.'],
 ['Golden cheddar','شيدر ذهبي','Two slices of cheddar melt over the seared patties.','شريحتان من الشيدر الذائب فوق اللحم المشوي.'],
 ['Smash patties','لحم سماش','Two patties, pressed on the grill for a deeply browned crust.','قطعتان من اللحم على الصاج بقشرة محمّرة.']
];
export function Signature({t}:{t:Translation}){
 const track=useRef<HTMLElement>(null),stage=useRef<HTMLDivElement>(null),slider=useRef<HTMLInputElement>(null);
 const [chapter,setChapter]=useState(false),[spot,setSpot]=useState(0);
 const seen=useRef(sessionStorage.getItem('biteflow-entrance')==='seen');
 function spread(value:number){
  if(stage.current){stage.current.style.setProperty('--spread',String(value));stage.current.dataset.separation=value.toFixed(3)}
  if(slider.current)slider.current.value=String(Math.round(value*100));
 }
 useLayoutEffect(()=>{
  const host=track.current!,art=stage.current!;
  gsap.registerPlugin(ScrollTrigger);
  let cancelled=false;
  const mm=gsap.matchMedia();
  mm.add({animated:'(prefers-reduced-motion: no-preference)',reduced:'(prefers-reduced-motion: reduce)'},ctx=>{
   const animated=ctx.conditions!.animated && !(navigator as Navigator&{connection?:{saveData?:boolean}}).connection?.saveData;
   let isChapter=false;
   const enter=gsap.timeline({paused:true,onComplete:()=>{
    host.dataset.entrance='complete';seen.current=true;sessionStorage.setItem('biteflow-entrance','seen');
   }});
   const images=Array.from(art.querySelectorAll<HTMLImageElement>('.ingredient-slot img'));
   let timeout=0,active=true;
   if(animated&&!seen.current&&window.scrollY<innerHeight*.35){
    host.dataset.entrance='playing';
    gsap.set(images,{y:()=>-art.clientHeight*1.15-90,opacity:0});
    images.forEach((image,i)=>{
     const start=.12+i*.285;
     enter.to(image,{opacity:1,duration:.14},start)
      .to(image,{y:0,duration:.59,ease:'power3.in',rotation:0,startAt:{rotation:i%2?3:-3}},start)
      .fromTo(image,{scaleY:.94,scaleX:1.018},{scaleX:1,scaleY:1,duration:.27,ease:'sine.out',immediateRender:false},start+.59);
    });
    enter.fromTo('.story-words span',{yPercent:14,opacity:.12},{yPercent:0,opacity:1,duration:.7,stagger:.14,ease:'power2.out'},.06)
     .fromTo('.story-atmosphere',{opacity:.05},{opacity:.24,duration:2.7},.15)
     .fromTo('.stack-shadow',{scaleX:.55,opacity:.1},{scaleX:1,opacity:.78,duration:2.9},.45)
     .fromTo('.product-camera',{y:-4},{y:0,duration:.43,ease:'sine.inOut',immediateRender:false},3.45);
    const begin=()=>{if(!cancelled&&active&&!seen.current)enter.play()};
    Promise.race([Promise.all(images.map(image=>image.decode().catch(()=>{}))),new Promise<void>(resolve=>{timeout=window.setTimeout(resolve,600)})]).then(begin);
   }else{host.dataset.entrance=animated?'complete':'still';gsap.set(images,{clearProps:'all'})}
   function scroll(ratio:number){
    const blend=gsap.utils.clamp(0,1,(ratio-.035)/.33);
    const next=ratio>=.235;
    // The two copy blocks are out of view at the hand-off.
    host.style.setProperty('--blend',String(animated?blend:Number(next)));
    host.style.setProperty('--herotext',String(animated?1-gsap.utils.clamp(0,1,(ratio-.035)/.14):Number(!next)));
    host.style.setProperty('--chaptertext',String(animated?gsap.utils.clamp(0,1,(ratio-.235)/.13):Number(next)));
    if(next!==isChapter){isChapter=next;setChapter(next)}
    if(next&&host.dataset.entrance==='playing'){enter.progress(1);enter.pause()}
    const phase=gsap.utils.clamp(0,1,(ratio-.34)/.65);
    const openness=phase<.56?phase/.56:(1-phase)/.44;
    spread(animated?gsap.utils.clamp(0,1,openness):Number(next));
   }
   const trigger=ScrollTrigger.create({trigger:host,start:'top top',end:'bottom bottom',onUpdate:self=>scroll(self.progress),onRefresh:self=>scroll(self.progress)});
   scroll(trigger.progress);
   return()=>{active=false;clearTimeout(timeout);enter.kill();trigger.kill()};
  },host);
  return()=>{cancelled=true;mm.revert()};
 },[]);
 return <section className="story-track" ref={track} data-entrance={seen.current?'complete':'waiting'} aria-label={t('Double Ember signature burger','برجر دبل إمبر المميز')}>
  <div id="assembly" className="assembly-anchor" aria-hidden="true"/>
  <div className="story-sticky">
   <div className="story-night"/><div className="story-atmosphere"/><div className="story-paper"/>
   <div className="story-grid">
    <div className="story-copy">
     <div className="intro-copy" inert={chapter} aria-hidden={chapter}>
      <p className="bf-eyebrow"><i/>{t('BITEFLOW SIGNATURE','وجبة بايت فلو المميزة')}</p>
      <h1 id="double-ember" className="story-words"><span className="bf-hero-word">{t('DOUBLE','دبل')}</span><span className="bf-hero-word">{t('EMBER.','إمبر.')}</span></h1>
      <p className="story-note">{t('Two smash patties, golden cheddar and our signature sauce on toasted sesame brioche.','قطعتان من لحم السماش مع شيدر ذهبي وصوص بايت فلو في خبز بريوش بالسمسم.')}</p>
      <Link className="button hot" to="/meal/2">{t('Build my burger','جهّز برجرِك')}<ArrowUpRight size={18}/></Link>
     </div>
     <div className="chapter-copy" inert={!chapter} aria-hidden={!chapter}>
      <p className="bf-eyebrow"><i/>{t('INSIDE THE DOUBLE EMBER','داخل دبل إمبر')}</p>
      <h2>{t('Every layer matters.','كل طبقة تفرق.')}</h2>
      <p className="ingredient-note" aria-live="polite"><strong>{t(ingredients[spot][0],ingredients[spot][1])}</strong> {t(ingredients[spot][2],ingredients[spot][3])}</p>
      <label className="story-range">{t('Ingredient separation','فصل المكونات')}<input ref={slider} type="range" min="0" max="100" step="1" defaultValue={0} onChange={e=>spread(+e.currentTarget.value/100)}/></label>
      <Link className="story-link" to="/meal/2">{t('Customize Double Ember','خصص دبل إمبر')}<ArrowUpRight size={16}/></Link>
     </div>
    </div>
    <div className="signature-art" ref={stage} data-separation="0" role="group" aria-label={t('Double Ember ingredient stack','طبقات دبل إمبر')}>
     <div className="product-camera"><BurgerStack opening pins={chapter?Object.fromEntries(['top-bun','cheddar','beef-patty-alt'].map((key,i)=>[key,
      <button className={'layer-pin pin-'+i} key={key} type="button" aria-label={t(ingredients[i][0],ingredients[i][1])} aria-pressed={spot===i} onClick={()=>setSpot(i)}>{String(i+1).padStart(2,'0')}</button>
     ])):undefined}/></div>
    </div>
   </div>
   {!chapter&&<a className="story-down" href="#assembly"><ArrowDown size={16}/>{t('See the layers','شوف الطبقات')}</a>}
  </div>
 </section>;
}
