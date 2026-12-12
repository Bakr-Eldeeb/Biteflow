import React,{createContext,lazy,Suspense,useCallback,useContext,useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {BrowserRouter,Link,NavLink,Navigate,Route,Routes,useLocation,useNavigate,useParams,useSearchParams} from 'react-router-dom';
import {ArrowDown,ArrowLeft,ArrowRight,Flame,Search,ShoppingBag,User,ChevronLeft,ChevronRight,Undo2,Bell,Menu as MenuIcon} from 'lucide-react';
import '@fontsource/barlow-condensed/800.css';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/tajawal/400.css';
import '@fontsource/tajawal/700.css';
import 'tailwindcss/theme.css';
import './style.css';
import {Modal} from './modal';
const Studio=lazy(()=>import('./studio').then(module=>({default:module.Studio})));

import {CinematicLanding,BurgerLayers,PizzaLayers,menuPhoto} from './cinematic';
import {ModelStage,asset,type ModelId} from './model-stage';
const SalesChart=lazy(()=>import('./chart'));
type RecordData=Record<string,any>;
type Session={token:string,user:{id:number,name:string,email:string,role:string}};
type AppContext={ar:boolean,t:(en:string,ar:string)=>string,session:Session|null,setSession:(session:Session|null)=>void,api:(path:string,method?:string,body?:unknown,requestKey?:string)=>Promise<any>,toast:(message:string)=>void,openCart:(trigger?:HTMLElement|null)=>void};
const Context=createContext<AppContext>(null!);
const useApp=()=>useContext(Context);
const newKey=()=>globalThis.crypto?.randomUUID?.()??(Date.now()+'-'+Math.random());
function retryKey(storage:string,signature:string){
 try{const entry=JSON.parse(sessionStorage.getItem(storage)||'null');if(entry?.signature===signature)return entry.key as string}catch{}
 const key=newKey();sessionStorage.setItem(storage,JSON.stringify({key,signature}));return key;
}
function mealDraft(id:number){
 try{const saved=JSON.parse(sessionStorage.getItem('bf-meal-draft')||'null');if(saved?.food===id)return saved}catch{}
 return {addons:{},quantity:1};
}
function broadcastCart(local=true){localStorage.setItem('bf-cart-update',newKey());if(local)window.dispatchEvent(new Event('bf-cart-update'))}
function useCartUpdates(refresh:()=>void){
 useEffect(()=>{const update=(e:StorageEvent)=>{if(e.key==='bf-cart-update')refresh()};
  window.addEventListener('storage',update);window.addEventListener('bf-cart-update',refresh);
  return()=>{window.removeEventListener('storage',update);window.removeEventListener('bf-cart-update',refresh)};
 },[refresh]);
}
const statusEn=['Pending','Confirmed','Preparing','Ready','Out for delivery','Delivered','Cancelled'];
const statusAr=['قيد الانتظار','مؤكد','قيد التحضير','جاهز','في الطريق','تم التوصيل','ملغي'];
const roles:Record<string,string>={customer:'عميل',kitchen:'المطبخ',delivery:'التوصيل',admin:'الإدارة'};
const categoriesArt=['burger','pizza','chicken','sides','drinks','desserts'];
const errorTranslations:Record<string,string>={
  'Sign in required':'سجّل الدخول أولًا','Invalid credentials':'بيانات الدخول غير صحيحة','Access denied':'غير مصرح بالدخول',
  'Your cart is empty':'السلة فارغة','Simulated payment declined':'تم رفض الدفع التجريبي','Invalid email':'بريد إلكتروني غير صالح',
  'Account already exists':'الحساب موجود بالفعل','Enter a complete delivery address':'أدخل عنوان التوصيل بالكامل',
  'Discount is unavailable for this cart':'الخصم غير متاح لهذه السلة','Request could not be completed':'تعذّر إتمام الطلب',
  'Action is unavailable for this order':'هذا الإجراء غير متاح لهذا الطلب','Connection failed':'تعذّر الاتصال بالخادم',
  'Meal unavailable':'الوجبة غير متاحة','Incompatible addon or quantity':'إضافة أو كمية غير متوافقة',
  'Record not found':'السجل غير موجود','Record conflicts with existing data':'البيانات تتعارض مع سجل موجود'
};
const money=(cents:number,ar:boolean)=>new Intl.NumberFormat(ar?'ar-EG':'en-EG',{style:'currency',currency:'EGP',maximumFractionDigits:2,minimumFractionDigits:0}).format((cents||0)/100);
function useFetch(path:string,interval=0){
  const {api}=useApp();
  const [snapshot,store]=useState<{path:string;api:typeof api;value:any}|null>(null);
  const set=useCallback((value:any)=>store({path,api,value}),[path,api]);
  const data=snapshot?.path===path&&snapshot.api===api?snapshot.value:null;
  const [error,setError]=useState('');
  const generation=useRef(0);
  const refresh=useCallback(async()=>{
    const request=++generation.current;
    try{
      const result=await api(path);
      if(request===generation.current){set(result);setError('')}
    }catch(e){if(request===generation.current)setError((e as Error).message)}
  },[path,api,set]);
  useEffect(()=>{
    set(null);setError('');void refresh();
    const visible=()=>{if(!document.hidden)void refresh()};
    const timer=interval?setInterval(visible,interval):undefined;
    if(interval)document.addEventListener('visibilitychange',visible);
    return()=>{generation.current++;clearInterval(timer);document.removeEventListener('visibilitychange',visible)}
  },[refresh,interval]);
  return {data,error,refresh,set};
}
function useAction(){
  const {toast}=useApp();
  const [busy,set]=useState(false);
  const running=useRef(false);
  async function run(action:()=>Promise<void>){
    if(running.current)return;
    running.current=true;set(true);
    try{await action()}catch(e){toast((e as Error).message)}finally{running.current=false;set(false)}
  }
  return {busy,run};
}
function Load({error}:{error:string}){const {t}=useApp();return <p className={error?'error':'muted'} role={error?'alert':'status'}>{error||t('Loading…','جارٍ التحميل…')}</p>}

function Landing(){const {t}=useApp();return <CinematicLanding t={t}/>;}
function Menu(){
  const {ar,t,api,session,openCart}=useApp();
  const {busy,run}=useAction();
  const navigate=useNavigate();
  async function quickAdd(id:number,trigger:HTMLElement){
    if(session?.user.role!=='customer'){navigate('/meal/'+id);return}
    const payload={food:id,quantity:1,addons:[]};
    await api('cart/items','POST',payload,retryKey('bf-add-intent',session.user.id+JSON.stringify(payload)));
    sessionStorage.removeItem('bf-add-intent');openCart(trigger);
  }
  const {data,error}=useFetch('menu');
  const [search,setSearch]=useState('');
  const [params,setParams]=useSearchParams();
  const cat=params.get('category')||'';
  const setCat=(id:string)=>setParams(id?{category:id}:{});
  const items=(data?.items||[]).filter((item:RecordData)=>(!cat||String(item.category_id)===cat)&&
    (item.name+' '+item.arabic).toLowerCase().includes(search.trim().toLowerCase()));
  return <main className="page"><p className="kicker"><span/>{t('BITEFLOW KITCHEN','مطبخ بايت فلو')}</p><h1>{t('The menu','المنيو')}</h1>
    <label className="search"><Search size={19}/><input aria-label={t('Search meals','ابحث عن وجبة')} placeholder={t('Search meals','ابحث عن وجبة')} value={search} onChange={e=>setSearch(e.target.value)}/></label>
    {!data?<Load error={error}/>:<><div className="filters"><button aria-pressed={!cat} onClick={()=>setCat('')}>{t('All','الكل')}</button>{data.categories.map((c:RecordData)=><button key={c.id} aria-pressed={cat===String(c.id)} onClick={()=>setCat(String(c.id))}>{ar?c.arabic:c.name}</button>)}</div>
    <div className="menu-grid">{items.map((item:RecordData)=><article className="menu-entry" key={item.id}><Link className="meal-card" to={'/meal/'+item.id}><img src={menuPhoto(item.id,categoriesArt[item.category_id-1]||'burger')} alt="" loading="lazy"/><div><h2>{ar?item.arabic:item.name}</h2><strong>{item.active?money(item.price,ar):t('Unavailable','غير متاح')}</strong><ArrowRight size={18}/></div></Link>{!!item.active&&(!session||session.user.role==='customer')&&<button className="quick-add" disabled={busy} onClick={e=>{const trigger=e.currentTarget;void run(()=>quickAdd(item.id,trigger))}} aria-label={t('Add standard ','أضف الوجبة الأساسية ')+(ar?item.arabic:item.name)}>+</button>}</article>)}</div>{items.length===0&&<p>{t('No meals match your search.','لا توجد وجبات مطابقة.')}</p>}</>}
  </main>
}
function Meal(){
 const {id}=useParams();
 return <MealDetail key={id} id={Number(id)}/>;
}
function MealDetail({id}:{id:number}){
 const {ar,t,api,session,openCart}=useApp();
 const navigate=useNavigate();
 const {data,error}=useFetch('menu');
 const item=data?.items.find((it:RecordData)=>it.id===id);
 const [selected,select]=useState<Record<number,number>>(()=>mealDraft(id).addons);
 const [quantity,setQty]=useState<number>(()=>mealDraft(id).quantity);
 const [quote,setQuote]=useState<{key:string;total:number}|null>(null);
 const [failure,setFailure]=useState<{key:string;message:string}|null>(null);
 const [separated,setSeparated]=useState(false);
 const [showModel,setShowModel]=useState(false);
 const [opened,setOpened]=useState(false);
 const [retry,setRetry]=useState(0);
 const [firing,fire]=useState(false);
 useEffect(()=>{if(!firing)return;const timer=setTimeout(()=>fire(false),matchMedia('(prefers-reduced-motion: reduce)').matches?1300:2600);return()=>clearTimeout(timer)},[firing]);
 const [pizzaModel,setPizzaModel]=useState<ModelId>('pizza-compact');
 const {busy,run}=useAction();
 const addButton=useRef<HTMLButtonElement>(null);
 const options:RecordData[]=item?.options||[];
 const payload={food:id,quantity,addons:options.filter(option=>selected[option.id]>0)
  .map(option=>({id:option.id,quantity:selected[option.id]}))};
 const payloadKey=JSON.stringify(payload);
 useEffect(()=>{
  if(!item?.active)return;
  let current=true;
  const timer=setTimeout(()=>api('food/preview','POST',JSON.parse(payloadKey))
   .then(value=>{if(current){setQuote({key:payloadKey,total:value.total});setFailure(null)}})
   .catch(error=>{if(current){setQuote(null);setFailure({key:payloadKey,message:error.message})}}),100);
  return()=>{current=false;clearTimeout(timer)};
 },[item,api,payloadKey,retry]);
 if(!data)return <main className="page"><Load error={error}/></main>;
 if(!item)return <Missing/>;
 const burger=item.kind==='burger',pizza=item.kind==='pizza',lab=burger||pizza;
 const category=categoriesArt[item.category_id-1]||'burger';
 const title=ar?item.arabic:item.name;
 const currentQuote=quote?.key===payloadKey?quote:null;
 const currentError=failure?.key===payloadKey?failure.message:'';
 function update(id:number,qty:number,max:number){select(previous=>({...previous,[id]:Math.round(Math.max(0,Math.min(max,qty||0)))}))}
 return <main className="bf-lab">
  <Link className="back" to="/menu"><ArrowLeft size={16}/>{t('Menu','المنيو')}</Link>
  <div className="bf-lab-layout">
   <header className="bf-lab-intro">
    <p className="bf-eyebrow">{burger?t('BURGER LAB','معمل البرجر'):pizza?t('PIZZA LAB','معمل البيتزا'):t('BITEFLOW KITCHEN','مطبخ بايت فلو')}</p>
    <h1>{title}</h1><p>{ar?t('','اختَر الإضافات المتاحة وجهّز وجبتك على مزاجك.'):item.description}</p>
    {lab&&<div className="bf-lab-tabs">
     <button type="button" aria-pressed={!showModel} onClick={()=>setShowModel(false)}>{t('Your creation','وجبتك')}</button>
     <button type="button" aria-pressed={showModel} onClick={()=>{setOpened(true);setShowModel(true)}}>{t('View in 3D','اعرضها ثلاثية الأبعاد')}</button>
    </div>}
   </header>
   <div className="bf-lab-art">
    <div hidden={showModel}>
     <div className={'bf-build-stage'+(pizza?' pizza':'')+(firing?' fire-preview':'')}>
      {pizza&&firing&&<img className="oven-photo" alt="" src={asset('environments/oven.webp')}/>}
      {burger?<BurgerLayers selected={selected} productId={id} separated={separated}/>:pizza?<PizzaLayers id={id} selected={selected}/>:
       <img className="bf-standard-photo" src={menuPhoto(id,category)} alt={title}/>}
     </div>
     {pizza&&<div className="oven-controls"><button className="bf-stage-action" type="button" disabled={firing} onClick={()=>fire(true)}>{t('Fire it up','دخّلها الفرن')}</button><small>{t('Oven preview','معاينة الفرن')}</small></div>}
     {burger&&<button className="bf-stage-action" type="button" aria-pressed={separated} onClick={()=>setSeparated(!separated)}>{separated?t('Assemble layers','جمّع الطبقات'):t('Separate layers','افصل الطبقات')}</button>}
    </div>
    {opened&&<div className="bf-lab-3d" hidden={!showModel}>
     {pizza&&<label className="bf-model-choice">{t('Finished pizza','بيتزا جاهزة')} <select value={pizzaModel} onChange={e=>setPizzaModel(e.target.value as ModelId)}>
      <option value="pizza-compact">{t('Cheese','جبن')}</option><option value="pizza-plated">{t('Greens','خضار')}</option><option value="pizza-bigboss">{t('Meat','لحم')}</option>
     </select></label>}
     <ModelStage model={pizza?pizzaModel:'burger-scan'} interactive t={t}/>
     <p className="bf-caption">{t('Finished example shown separately from your selected ingredients.','هذا نموذج جاهز منفصل عن المكونات التي اخترتها.')}</p>
    </div>}
   </div>
   <aside className="bf-receipt">
    <h2>{t('Your order','طلبك')}</h2>
    <div className="bf-receipt-row"><span>{title}</span><span>{money(item.price,ar)}</span></div>
    {options.filter(o=>selected[o.id]>0).map(o=><div className="bf-receipt-row" key={o.id}><span>{selected[o.id]} × {ar?o.arabic:o.name}</span><span>{money(selected[o.id]*o.price,ar)}</span></div>)}
    {!item.active?<p role="status">{t('Meal unavailable','الوجبة غير متاحة')}</p>:<>
     <label className="bf-quantity">{t('Quantity','الكمية')}<input type="number" min={1} max={30} value={quantity} onChange={e=>setQty(Math.round(Math.max(1,Math.min(30,Number(e.target.value)||1))))}/></label>
     <div className="bf-receipt-row bf-total"><strong>{t('Total','الإجمالي')}</strong><strong aria-live="polite" key={currentQuote?.total}>{currentQuote?money(currentQuote.total,ar):'…'}</strong></div>
     {currentError&&<p role="alert">{currentError} <button onClick={()=>setRetry(r=>r+1)}>{t('Retry price','أعد المحاولة')}</button></p>}
     <button ref={addButton} className="hot wide" disabled={!currentQuote||busy} onClick={()=>void run(async()=>{
      if(!session){sessionStorage.setItem('bf-meal-draft',JSON.stringify({food:id,addons:selected,quantity}));navigate('/login?next=/meal/'+id);return}
      const key=retryKey('bf-add-intent',session.user.id+payloadKey);
      await api('cart/items','POST',payload,key);sessionStorage.removeItem('bf-add-intent');sessionStorage.removeItem('bf-meal-draft');openCart(addButton.current);
     })}><ShoppingBag size={18}/>{t('Add to cart','أضف للسلة')} · {currentQuote?money(currentQuote.total,ar):'…'}</button>
    </>}
   </aside>
   {item.active&&options.length>0&&<section className="bf-picker" aria-label={t('Ingredients','المكونات')}>
    <div className="bf-picker-heading"><h2>{t('Pick your extras','اختار الإضافات')}</h2>
     <button type="button" onClick={()=>{select({});setQty(1);setSeparated(false)}}>{t('Reset customization','إعادة ضبط الإضافات')}</button></div>
    <div className="bf-picker-strip">{options.map(o=>{
     const value=selected[o.id]||0,label=ar?o.arabic:o.name;
     const thumb=({1:'cheddar',2:'beef-patty',3:'smoked-beef',4:'signature-sauce'} as Record<number,string>)[o.id];
     return <article className="bf-addon" key={o.id}>
      {thumb&&<img src={asset(pizza?'pizza/ingredients/single/'+(o.id===1?'cheese-01':'smoked-beef-01')+'.png':'burger/ingredients/'+thumb+'.webp')} alt=""/>}
      <div><strong>{label}</strong><small>{money(o.price,ar)}</small></div>
      <div className="bf-stepper"><button type="button" aria-label={t('Remove ','إزالة ')+label} disabled={!value} onClick={()=>update(o.id,value-1,o.maximum)}>−</button>
       <input type="number" aria-label={label} min={0} max={o.maximum} value={value} onChange={e=>update(o.id,Number(e.target.value),o.maximum)}/>
       <button type="button" aria-label={t('Add ','إضافة ')+label} disabled={value>=o.maximum} onClick={()=>update(o.id,value+1,o.maximum)}>+</button></div>
     </article>;
    })}</div>
   </section>}
  </div>
 </main>;
}
function Auth({register=false}:{register?:boolean}){
  const {api,setSession,t}=useApp();
  const {data:config}=useFetch('config');
  const navigate=useNavigate();
  const {busy,run}=useAction();
  const [name,setName]=useState('');
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  async function signIn(credentials:RecordData){
    const result=await api('auth/'+(register?'register':credentials.demo?'demo':'login'),'POST',credentials);
    setSession(result);
    const next=new URLSearchParams(location.search).get('next');
    navigate(result.user.role!=='customer'?'/operations':next&&/^\/meal\/\d+$/.test(next)?next:'/menu');
  }
  return <main className="page narrow"><h1>{register?t('Create an account','إنشاء حساب'):t('Sign in','تسجيل الدخول')}</h1>
    <form className="panel form" onSubmit={e=>{e.preventDefault();void run(()=>signIn({name,email,password}))}}>
      {register&&<label>{t('Name','الاسم')}<input required autoComplete="name" value={name} onChange={e=>setName(e.target.value)}/></label>}
      <label>{t('Email','البريد الإلكتروني')}<input type="email" required autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/></label>
      <label>{t('Password','كلمة المرور')}<input type="password" minLength={register?10:1} required autoComplete={register?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)}/></label>
      <button className="hot" disabled={busy}>{register?t('Register','سجّل'):t('Sign in','تسجيل الدخول')}</button>
      <Link to={(register?'/login':'/register')+location.search}>{register?t('Already have an account?','عندك حساب؟'):t('Create an account','أنشئ حسابًا')}</Link>
    </form>
    {!register&&config?.demo&&<section className="demo"><h2>{t('Local demo accounts','حسابات العرض المحلية')}</h2><div className="filters">{Object.keys(roles).map(role=><button disabled={busy} key={role} onClick={()=>void run(()=>signIn({demo:role}))}>{t(role,roles[role])}</button>)}</div></section>}
  </main>
}
function Cart({drawer=false,close,returnTo}:{drawer?:boolean;close?:()=>void;returnTo?:HTMLElement|null}){
  const {api,t,ar}=useApp();
  const {data,error,set,refresh}=useFetch('cart');
  useCartUpdates(refresh);
  const {busy,run}=useAction();
  function mutate(path:string,method:string,body?:unknown){void run(async()=>{
    const scope='bf-cart-intent';const key=retryKey(scope,path+method+JSON.stringify(body));
    try{set(await api(path,method,body,key));sessionStorage.removeItem(scope)}catch(e){await refresh();throw e}
  })}
  const contents=<><div className="cart-head"><h1>{t('Your cart','سلتك')}</h1>{drawer&&<button autoFocus onClick={close} aria-label={t('Close cart','إغلاق السلة')}>×</button>}</div>
   {!data?<Load error={error}/>:<>
    {data.lines.length===0?<div className="panel"><p>{t('Your cart is empty.','السلة فارغة.')}</p><Link to="/menu" onClick={close}>{t('Browse menu','تصفح المنيو')}</Link></div>:
    <div className="panel cart-lines">{data.lines.map((line:RecordData)=><div className="cart-line" key={line.id}>
     <img width="68" height="68" src={menuPhoto(line.food,'burger')} alt=""/><div><h2>{line.unavailable?t('Meal unavailable','الوجبة غير متاحة'):ar?line.arabic:line.name}</h2>
     {line.addons?.map((addon:RecordData)=><small key={addon.id}>{addon.quantity}× {ar?addon.arabic:addon.name} </small>)}</div>
     <strong>{line.unavailable?'—':money(line.total,ar)}</strong>
     <div className="filters"><button disabled={busy||line.quantity<=1||line.unavailable} aria-label={t('Decrease quantity','تقليل الكمية')} onClick={()=>mutate('cart/items/'+line.id,'PATCH',{quantity:line.quantity-1,expectedQuantity:line.quantity})}>−</button>
      <span className="cart-quantity" key={line.quantity}>{line.quantity}</span>
      <button disabled={busy||line.quantity>=30||line.unavailable} aria-label={t('Increase quantity','زيادة الكمية')} onClick={()=>mutate('cart/items/'+line.id,'PATCH',{quantity:line.quantity+1,expectedQuantity:line.quantity})}>+</button>
      <button disabled={busy} onClick={()=>mutate('cart/items/'+line.id,'DELETE')}>{t('Remove','احذف')}</button></div></div>)}</div>}
    <div className="summary"><button disabled={!data.canUndo||busy} onClick={()=>mutate('cart/undo','POST')}><Undo2 size={17}/>{t('Undo','تراجع')}</button>
    <strong>{t('Subtotal','المجموع')} {money(data.subtotal,ar)}</strong>
    {data.lines.length>0&&!data.lines.some((line:RecordData)=>line.unavailable)&&<Link className="button hot" to="/checkout" onClick={close}>{t('Checkout','إتمام الطلب')}</Link>}</div>
    {drawer&&<Link className="full-cart" to="/cart" onClick={close}>{t('View full cart','اعرض السلة بالكامل')}</Link>}
   </>}</>;
  return drawer?<Modal drawer returnTo={returnTo} label={t('Shopping cart','سلة الطلبات')} onClose={close!}>{contents}</Modal>:<main className="page">{contents}</main>
}
function Checkout(){
  const {api,ar,t}=useApp();
  const {data:profile}=useFetch('profile');
  const {data:discounts}=useFetch('checkout/discounts');
  const [address,setAddress]=useState('');
  const [code,setCode]=useState('');
  const [method,setMethod]=useState('cash');
  const [fail,setFail]=useState(false);
  const [quote,setQuote]=useState<RecordData|null>(null);
  const [error,setError]=useState('');
  const [revision,revise]=useState(0);
  const refreshQuote=useCallback(()=>revise(n=>n+1),[]);useCartUpdates(refreshQuote);
  const navigate=useNavigate();
  const {busy,run}=useAction();
  useEffect(()=>{
    let active=true;setQuote(null);setError('');
    api('checkout/preview','POST',{code}).then(data=>{if(active)setQuote(data)}).catch(e=>{if(active)setError(e.message)});
    return()=>{active=false};
  },[api,code,revision]);
  return <main className="page"><h1>{t('Checkout','إتمام الطلب')}</h1><div className="checkout-grid">
    <form className="panel form" onSubmit={e=>{e.preventDefault();void run(async()=>{if(!quote)return;const payload={address,code,method,fail,quoteKey:quote.quoteKey};
      const key=retryKey('bf-checkout-intent',JSON.stringify(payload));
      try{const order=await api('orders','POST',{...payload,key});sessionStorage.removeItem('bf-checkout-intent');broadcastCart(false);navigate('/orders/'+order.id)}
      catch(e){refreshQuote();throw e}})}}>
      <label>{t('Delivery address','عنوان التوصيل')}<textarea required minLength={8} maxLength={400} value={address} onChange={e=>setAddress(e.target.value)}/></label>
      {profile?.addresses?.length>0&&<label>{t('Saved addresses','العناوين المحفوظة')}<select value="" onChange={e=>setAddress(e.target.value)}><option value="">{t('Choose an address','اختر عنوانًا')}</option>{profile.addresses.map((entry:RecordData)=><option key={entry.id} value={entry.address}>{entry.address}</option>)}</select></label>}
      <label>{t('Discount','الخصم')}<select value={code} onChange={e=>setCode(e.target.value)}><option value="">{t('No discount','بدون خصم')}</option>{discounts?.map((d:RecordData)=><option key={d.code}>{d.code}</option>)}</select></label>
      <label>{t('Payment method','طريقة الدفع')}<select value={method} onChange={e=>setMethod(e.target.value)}><option value="cash">{t('Cash on delivery','نقدًا عند الاستلام')}</option><option value="card">{t('Card · simulation','بطاقة · محاكاة')}</option><option value="wallet">{t('Wallet · simulation','محفظة · محاكاة')}</option></select></label>
      {method!=='cash'&&<label className="check"><input type="checkbox" checked={fail} onChange={e=>setFail(e.target.checked)}/>{t('Simulate a payment decline','محاكاة رفض الدفع')}</label>}
      <button className="hot" disabled={!quote||busy}>{t('Place order','أكّد الطلب')}</button>
    </form>
    <aside className="panel"><h2>{t('Order summary','ملخص الطلب')}</h2>{quote?<>{quote.lines.map((item:RecordData)=><div className="split" key={item.id}><span>{item.quantity}× {ar?item.arabic:item.name}</span><strong>{money(item.total,ar)}</strong></div>)}<div className="split"><span>{t('Delivery','التوصيل')}</span>{money(quote.fee,ar)}</div><div className="split"><span>{t('Savings','الخصم')}</span>{money(quote.savings,ar)}</div><div className="split grand"><span>{t('Total','الإجمالي')}</span>{money(quote.total,ar)}</div></>:<Load error={error}/>}</aside>
  </div></main>
}
function Orders({single=false}:{single?:boolean}){
  const {id}=useParams();
  const {data,error,refresh}=useFetch(single?'orders/'+id:'orders',4000);
  const {t,ar,api,toast}=useApp();
  const {busy,run}=useAction();
  const navigate=useNavigate();
  const status=(n:number)=>(ar?statusAr:statusEn)[n];
  return <main className="page"><h1>{single?t('Track order','تتبّع طلبك')+' #'+id:t('Your orders','طلباتك')}</h1>
    {!data?<Load error={error}/>:single?<><div className="timeline">{(data.status===6?[0,6]:[0,1,2,3,4,5]).map(step=><div key={step} className={step===data.status?'current':step<data.status?'done':''}>{status(step)}</div>)}</div>
    <article className="panel"><div className="tracking-art"><img src={'/food/'+(data.status<3?'grill':data.status===3?'box':'handoff')+'.webp'} alt="" /></div><h2>{status(data.status)}</h2><p>{data.address}</p>{data.items.map((item:RecordData)=><div key={item.id} className="split"><span>{item.quantity}× {item.description}</span>{money(item.unit*item.quantity,ar)}</div>)}<p><strong>{money(data.total,ar)}</strong></p>
    <details><summary>{t('Status history','سجل الحالات')}</summary>{data.history.map((entry:RecordData,index:number)=><p key={index}>{status(entry.status)} · {entry.created} UTC</p>)}</details>
    <div className="filters">{data.status===0&&<button disabled={busy} onClick={()=>{if(confirm(t('Cancel this order?','إلغاء هذا الطلب؟')))void run(async()=>{await api('orders/'+id+'/status','POST',{action:'cancel'});await refresh()})}}>{t('Cancel order','إلغاء الطلب')}</button>}
    <button disabled={busy} onClick={()=>void run(async()=>{await api('orders/'+id+'/reorder','POST');toast(t('Available meals added to cart','تمت إضافة الوجبات المتاحة للسلة'));navigate('/cart')})}>{t('Reorder','اطلب مرة أخرى')}</button></div></article></>:data.length===0?<p>{t('You have no orders yet.','لا توجد طلبات حتى الآن.')}</p>:
    <div className="panel">{data.map((entry:RecordData)=><Link to={'/orders/'+entry.id} className="cart-line" key={entry.id}><strong>#{entry.id} · {status(entry.status)}</strong><span>{entry.created.slice(0,10)}</span><strong>{money(entry.total,ar)}</strong><ArrowRight size={17}/></Link>)}</div>}
  </main>
}
function Notifications(){
  const {data,error,set}=useFetch('notifications',5000);
  const {api,t,ar}=useApp();
  const {busy,run}=useAction();
  return <main className="page"><h1>{t('Notifications','الإشعارات')}</h1>{!data?<Load error={error}/>:<><button disabled={busy||!data.some((n:RecordData)=>!n.seen)} onClick={()=>void run(async()=>set(await api('notifications','POST')))}>{t('Mark all read','تحديد الكل كمقروء')}</button><div className="panel">{data.length===0&&<p>{t('No notifications yet.','لا توجد إشعارات.')}</p>}{data.map((n:RecordData)=><Link className="cart-line" key={n.id} to={'/orders/'+n.order_id}><strong>{!n.seen?'● ':''}#{n.order_id}</strong><span>{(ar?statusAr:statusEn)[n.status]}</span><span>{n.created} UTC</span></Link>)}</div></>}</main>
}
function Profile(){
  const {data,error,refresh}=useFetch('profile');
  const {api,t,session,setSession,toast}=useApp();
  const [name,setName]=useState('');
  const [address,setAddress]=useState('');
  const {busy,run}=useAction();
  useEffect(()=>{if(data)setName(data.name)},[data]);
  if(!data)return <main className="page"><Load error={error}/></main>;
  return <main className="page narrow"><h1>{t('Profile','الملف الشخصي')}</h1><form className="form panel" onSubmit={e=>{e.preventDefault();void run(async()=>{const updated=await api('profile','PATCH',{name});if(session)setSession({...session,user:updated});toast(t('Profile saved','تم حفظ الملف'));await refresh()})}}><p>{data.email}</p><label>{t('Name','الاسم')}<input required maxLength={100} value={name} onChange={e=>setName(e.target.value)}/></label><button disabled={busy} className="hot">{t('Save profile','احفظ الملف')}</button></form>
    {data.role==='customer'&&<section className="panel"><h2>{t('Saved addresses','العناوين المحفوظة')}</h2>{data.addresses.map((a:RecordData)=><div className="split" key={a.id}><span>{a.address}</span><button disabled={busy} onClick={()=>void run(async()=>{await api('addresses/'+a.id,'DELETE');await refresh()})}>{t('Remove','احذف')}</button></div>)}
    <form className="form" onSubmit={e=>{e.preventDefault();void run(async()=>{await api('addresses','POST',{address});setAddress('');await refresh()})}}><label>{t('New address','عنوان جديد')}<input required minLength={8} maxLength={400} value={address} onChange={e=>setAddress(e.target.value)}/></label><button disabled={busy}>{t('Save address','احفظ العنوان')}</button></form></section>}</main>
}
const actionLabels:Record<string,[string,string]>={
  confirm:['Confirm','أكّد'],cancel:['Reject','ارفض'],prepare:['Start preparing','ابدأ التحضير'],ready:['Mark ready','الطلب جاهز'],
  claim:['Claim delivery','استلم المهمة'],pickup:['Confirm pickup','أكّد الاستلام'],
  deliver:['Confirm delivery','أكّد التوصيل']
};
function Operations(){
  const {section='orders'}=useParams();
  const {session,t,ar}=useApp();
  const [light,setLight]=useState(false);
  const [collapsed,collapse]=useState(false);
  const role=session!.user.role;
  const [palette,showPalette]=useState(false),[term,searchTerm]=useState('');
  useEffect(()=>{
   if(role!=='admin')return;
   function shortcut(e:KeyboardEvent){if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();searchTerm('');showPalette(open=>!open)}}
   window.addEventListener('keydown',shortcut);return()=>window.removeEventListener('keydown',shortcut);
  },[role]);
  const workspace=role==='admin'?(section==='orders'&&location.pathname==='/operations'?'stats':section):'orders';
  const links=role==='admin'?[['stats','Overview','نظرة عامة'],['orders','Orders','الطلبات'],['categories','Categories','الأقسام'],['menu','Menu items','الوجبات'],['addons','Add-ons','الإضافات'],['discounts','Discounts','الخصومات'],['users','Accounts','الحسابات'],['settings','Settings','الإعدادات'],['logs','Developer Studio','استوديو المطوّر']]:[['orders',role==='kitchen'?'Kitchen queue':'Deliveries',role==='kitchen'?'طلبات المطبخ':'طلبات التوصيل']];
  const title=links.find(entry=>entry[0]===workspace)||links[0];
  return <main className={'operations '+(light?'light ':'')+(collapsed?'collapsed':'')}>
    <aside className="sidebar"><div className="split"><strong>BiteFlow OS</strong><button onClick={()=>collapse(!collapsed)} aria-label={t('Toggle navigation','طي أو فتح القائمة')}><MenuIcon size={17}/></button></div>
      <nav aria-label={t('Operations','إدارة العمليات')}>{!collapsed&&links.map(([id,en,ar])=><NavLink key={id} to={'/operations/'+id}>{t(en,ar)}</NavLink>)}</nav>
    </aside>
    {palette&&role==='admin'&&<Modal label={t('Find a workspace','ابحث في الإدارة')} onClose={()=>showPalette(false)}>
      <div className="split"><h2>{t('Find a workspace','ابحث في الإدارة')}</h2><button onClick={()=>showPalette(false)} aria-label={t('Close','إغلاق')}>×</button></div>
      <input autoFocus type="search" aria-label={t('Search workspaces','ابحث عن قسم')} value={term} onChange={e=>searchTerm(e.target.value)}/>
      {links.filter(([,en,arabic])=>(en+' '+arabic).toLowerCase().includes(term.toLowerCase())).map(([id,en,arabic])=><Link key={id} to={'/operations/'+id} onClick={()=>showPalette(false)}>{t(en,arabic)}</Link>)}</Modal>}
    <div className="ops-content"><div className="split"><p className="kicker"><span/>{t(role,roles[role])}</p><button onClick={()=>setLight(!light)}>{light?t('Dark theme','الوضع الداكن'):t('Light theme','الوضع الفاتح')}</button></div>
      <div className="workspace-head"><h1>{t(title[1],title[2])}</h1>{role==='admin'&&<button onClick={()=>{searchTerm('');showPalette(true)}}><Search size={14}/>{t('Find workspace','ابحث عن قسم')} <kbd>Ctrl K</kbd></button>}</div>
      {workspace==='orders'?<StaffOrders key={role}/>:workspace==='stats'?<Analytics/>:workspace==='logs'?<LiveStudio/>:links.some(entry=>entry[0]===workspace)?<Management key={workspace} name={workspace}/>:<Missing/>}
    </div>
  </main>
}
function LiveStudio(){
  const {ar}=useApp();
  const {data,error}=useFetch('admin/logs',3000);
  return data?<Suspense fallback={<Load error=""/>}><Studio logs={data} ar={ar}/></Suspense>:<Load error={error}/>;
}
function StaffOrders(){
  const {session,api,t,ar}=useApp();
  const {data,error,refresh}=useFetch('orders',3500);
  const [search,setSearch]=useState('');
  const {busy,run}=useAction();
  const role=session!.user.role;
  if(!data)return <Load error={error}/>;
  const entries=data.filter((o:RecordData)=>('#'+o.id+' '+o.state+' '+o.items.map((item:RecordData)=>item.name).join(' ')).toLowerCase().includes(search.trim().toLowerCase()));
  const sections=role==='kitchen'?[
    [t('New orders','طلبات جديدة'),(o:RecordData)=>o.status<=1],
    [t('Preparing','قيد التحضير'),(o:RecordData)=>o.status===2],
    [t('Ready','جاهز'),(o:RecordData)=>o.status===3],
    [t('History','السجل'),(o:RecordData)=>o.status>=4]
  ]:role==='delivery'?[
    [t('Available','متاح'),(o:RecordData)=>!o.driver],
    [t('Assigned to you','مُسندة إليك'),(o:RecordData)=>o.driver&&o.status<5],
    [t('History','السجل'),(o:RecordData)=>o.status>=5]
  ]:[[t('All orders','كل الطلبات'),()=>true]];
  function actions(o:RecordData):string[]{
    if(role==='kitchen')return ({0:['confirm','cancel'],1:['prepare'],2:['ready']} as Record<number,string[]>)[o.status]||[];
    if(role==='delivery')return o.status===3?[o.driver?'pickup':'claim']:o.status===4?['deliver']:[];
    return [];
  }
  const paymentNames:Record<string,string>={pending:'قيد الانتظار',paid_simulated:'مدفوع تجريبيًا',collected:'تم التحصيل',reversed_simulated:'تم رد المحاكاة',void:'ملغي'};
  return <><label className="search"><Search size={16}/><input aria-label={t('Search orders','ابحث عن طلب')} value={search} onChange={e=>setSearch(e.target.value)} placeholder={t('Search orders','ابحث عن طلب')}/></label>
    <div className={'board '+(role==='admin'?'single':'')}>{sections.map(([heading,filter])=>{
      const list=entries.filter(filter as (o:RecordData)=>boolean);
      return <section key={heading as string}><h2>{heading as string} <span className="muted">{list.length}</span></h2>
        {!list.length&&<p className="muted">{t('No orders here.','لا توجد طلبات هنا.')}</p>}
        {list.map((o:RecordData)=><article className="panel order-card" key={o.id}><div className="split"><strong>#{o.id}</strong><span className="pill">{(ar?statusAr:statusEn)[o.status]}</span></div>
          <p>{o.created} UTC</p>{o.items.map((item:RecordData)=><p key={item.id}>{item.quantity}× {item.description}</p>)}
          {o.address&&<p>{o.address}</p>}
          {o.prepSeconds!=null&&role==='kitchen'&&<p>{t('Prep time','مدة التحضير')} {Math.floor(o.prepSeconds/60)}m {o.prepSeconds%60}s</p>}
          <div className="split"><strong>{money(o.total,ar)}</strong><span>{ar?paymentNames[o.payment]:o.payment.replaceAll('_',' ')}</span></div>
          <div className="filters">{actions(o).map(action=><button className={action==='cancel'?'':'hot'} disabled={busy} key={action} onClick={()=>{
            const cash=o.method==='cash'&&action==='deliver';
            if((cash&&!confirm(t('Confirm cash collected?','هل تم تحصيل المبلغ؟')))||(action==='cancel'&&!confirm(t('Reject this order?','رفض هذا الطلب؟'))))return;
            void run(async()=>{await api('orders/'+o.id+'/status','POST',{action,collected:cash});await refresh()})
          }}>{t(...actionLabels[action])}</button>)}</div>
        </article>)}
      </section>
    })}</div></>;
}
function Analytics(){
  const {data,error}=useFetch('admin/stats',8000);
  const {t,ar}=useApp();
  if(!data)return <Load error={error}/>;
  const metrics=[['total','Total orders','إجمالي الطلبات'],['active','Active orders','الطلبات النشطة'],['completed','Completed','مكتملة'],['revenue','Recorded revenue','الإيراد المسجل'],['average','Average paid order','متوسط الطلب المدفوع'],['customers','Customers','العملاء']];
  return <><div className="metrics">{metrics.map(([key,en,arLabel])=><article className="panel" key={key}><p>{t(en,arLabel)}</p><strong>{key==='revenue'||key==='average'?money(data[key],ar):data[key]}</strong></article>)}</div>
    <div className="checkout-grid"><section className="panel"><h2>{t('Recorded revenue by day','الإيراد المسجل يوميًا')}</h2>
    <p className="muted">{t('Includes simulated payments and collected cash.','يشمل الدفع التجريبي والنقد المحصّل.')}</p>
    {data.trend.length?<Suspense fallback={<Load error=""/>}><SalesChart ar={ar} rows={[...data.trend].reverse()}/></Suspense>:<p>{t('No revenue recorded.','لا يوجد إيراد مسجل.')}</p>}</section>
    <section className="panel"><h2>{t('Popular meals','الوجبات الأكثر طلبًا')}</h2>{data.popular.map((item:RecordData)=><div className="split" key={item.name}><span>{item.name}</span><strong>{item.quantity}</strong></div>)}<h2>{t('Payments','المدفوعات')}</h2>{data.payments.map((p:RecordData)=><div className="split" key={p.status}><span>{p.status.replaceAll('_',' ')}</span><strong>{p.count}</strong></div>)}</section></div></>;
}
type Field=[string,string,string,'text'|'number'|'check'|'choice'|'options'|'password',string[]?];
const fields:Record<string,Field[]>={
  categories:[['name','Name','الاسم','text'],['arabic','Arabic name','الاسم بالعربي','text'],['kind','Product type','نوع المنتج','choice',['burger','pizza','sandwich','side']]],
  menu:[['name','Name','الاسم','text'],['arabic','Arabic name','الاسم بالعربي','text'],['description','Description','الوصف','text'],['category_id','Category ID','رقم القسم','number'],['price','Price (piasters)','السعر (قرش)','number'],['options','Compatible add-ons','الإضافات المتوافقة','options'],['active','Active','متاح','check']],
  addons:[['name','Name','الاسم','text'],['arabic','Arabic name','الاسم بالعربي','text'],['kind','Ingredient type','نوع الإضافة','choice',['cheese','beef','smoked','sauce','other']],['price','Price (piasters)','السعر (قرش)','number'],['active','Active','متاح','check']],
  discounts:[['code','Discount code','كود الخصم','text'],['kind','Type','النوع','choice',['percent','fixed']],['amount','Amount (% or piasters)','القيمة (نسبة أو قرش)','number'],['minimum','Minimum subtotal (piasters)','الحد الأدنى (قرش)','number'],['active','Active','متاح','check']],
  users:[['name','Name','الاسم','text'],['email','Email','البريد الإلكتروني','text'],['password','Initial password','كلمة المرور الأولية','password'],['role','Role','الدور','choice',['customer','kitchen','delivery','admin']],['active','Active','نشط','check']],
  settings:[['fee','Delivery fee (piasters)','رسوم التوصيل (قرش)','number']]
};
function Management({name}:{name:string}){
  const {api,t,toast}=useApp();
  const {data,error,set}=useFetch('admin/'+name);
  const [editor,edit]=useState<RecordData|null>(null);
  const [addons,setAddons]=useState<RecordData[]>([]);
  const [categories,setCategories]=useState<RecordData[]>([]);
  const [search,setSearch]=useState('');
  const {busy,run}=useAction();
  const schema=fields[name];
  useEffect(()=>{
    if(name!=='menu')return;
    let active=true;
    Promise.all([api('admin/addons'),api('admin/categories')]).then(([a,c])=>{if(active){setAddons(a);setCategories(c)}}).catch(e=>toast(e.message));
    return()=>{active=false};
  },[api,name,toast]);
  if(!data)return <Load error={error}/>;
  const rowName=(row:RecordData)=>row.name||row.code||t('Restaurant settings','إعدادات المطعم');
  const clear=()=>edit(null);
  const start=()=>edit(Object.fromEntries(schema.map(([key,,,_type,options])=>[key,_type==='check'?true:_type==='choice'?options![0]:_type==='number'?0:_type==='options'?[]:''])));
  return <><div className="split"><label className="search"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} aria-label={t('Filter records','تصفية السجلات')} placeholder={t('Filter records','تصفية السجلات')}/></label>{name!=='settings'&&<button className="hot" onClick={start}>{t('New record','سجل جديد')}</button>}</div>
    {editor&&<form className="panel form" onSubmit={e=>{e.preventDefault();void run(async()=>{if(!confirm(t('Save these changes?','حفظ التغييرات؟')))return;set(await api('admin/'+name,'POST',editor));clear();toast(t('Changes saved','تم حفظ التغييرات'))})}}>
      <h2>{t('Edit record','تعديل السجل')}</h2>
      {schema.filter(([key])=>!(key==='password'&&editor.id)).map(([key,en,ar,type,options])=>{
        if(type==='check')return <label key={key} className="check"><input type="checkbox" checked={!!editor[key]} onChange={e=>edit({...editor,[key]:e.target.checked})}/>{t(en,ar)}</label>;
        if(type==='options')return <fieldset key={key}><legend>{t(en,ar)}</legend>{addons.map(addon=><label className="option" key={addon.id}>{addon.name}<input type="number" min="0" max="8" aria-label={addon.name} value={editor.options.find((o:RecordData)=>o.id===addon.id)?.maximum||0} onChange={e=>{const n=Number(e.target.value);edit({...editor,options:[...editor.options.filter((o:RecordData)=>o.id!==addon.id),...(n?[{id:addon.id,maximum:n}]:[])]})}}/></label>)}</fieldset>;
        if(key==='category_id'&&categories.length)return <label key={key}>{t('Category','القسم')}<select required value={editor[key]||''} onChange={e=>edit({...editor,[key]:Number(e.target.value)})}><option value="">{t('Choose a category','اختر القسم')}</option>{categories.map(cat=><option key={cat.id} value={cat.id}>{cat.name}</option>)}</select></label>;
        return <label key={key}>{t(en,ar)}{type==='choice'?<select value={editor[key]} onChange={e=>edit({...editor,[key]:e.target.value})}>{options?.map(value=><option key={value}>{value}</option>)}</select>:
          <input type={type} min={type==='number'?0:undefined} minLength={type==='password'?10:undefined} step={type==='number'?1:undefined} required value={editor[key]} onChange={e=>edit({...editor,[key]:type==='number'?Number(e.target.value):e.target.value})}/>}</label>
      })}
      <div className="filters"><button className="hot" disabled={busy}>{t('Save','احفظ')}</button><button type="button" disabled={busy} onClick={clear}>{t('Cancel','إلغاء')}</button></div>
    </form>}
    <div className="panel table-wrap"><table><thead><tr><th scope="col">{t('Record','السجل')}</th><th scope="col">{t('Details','التفاصيل')}</th><th scope="col">{t('Action','الإجراء')}</th></tr></thead><tbody>
      {data.filter((row:RecordData)=>rowName(row).toLowerCase().includes(search.trim().toLowerCase())).map((row:RecordData)=><tr key={row.id||row.code||'settings'}><th scope="row">{row.id?'#'+row.id+' · ':''}{rowName(row)}</th><td>{row.email||row.kind||(row.fee!==undefined?row.fee:row.price)} {row.active===0?t('· Inactive','· غير نشط'):''}</td><td><button onClick={()=>edit({...row})}>{t('Edit','عدّل')}</button></td></tr>)}
    </tbody></table></div></>;
}
function Missing(){
  const {t}=useApp();
  return <main className="page"><h1>{t('Page not found','الصفحة غير موجودة')}</h1><Link className="button hot" to="/menu">{t('Go to the menu','العودة للمنيو')}</Link></main>;
}
function Guard({children,staff=false}:{children:React.ReactNode,staff?:boolean}){
  const {session}=useApp();
  if(!session)return <Navigate to="/login" replace/>;
  if(staff===(session.user.role==='customer'))return <Navigate to={staff?'/menu':'/operations'} replace/>;
  return children;
}
function App(){
  const [ar,setAr]=useState(localStorage.getItem('biteflow-language')==='ar');
  const [session,saveSession]=useState<Session|null>(()=>{try{return JSON.parse(sessionStorage.getItem('biteflow-session')||'null')}catch{return null}});
  const [message,setMessage]=useState('');
  const [drawer,setDrawer]=useState(false);
  const cartTrigger=useRef<HTMLElement|null>(null);
  const route=useLocation();
  useEffect(()=>{setDrawer(false);setMobile(false);if(!route.hash)window.scrollTo(0,0)},[route.pathname]);
  useEffect(()=>()=>clearTimeout(timeout.current),[]);
  const timeout=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const toast=useCallback((value:string)=>{clearTimeout(timeout.current);setMessage(value);timeout.current=setTimeout(()=>setMessage(''),4300)},[]);
  const t=(en:string,arText:string)=>ar?arText:en;
  const currentToken=useRef(session?.token);
  const setSession=useCallback((value:Session|null)=>{
    currentToken.current=value?.token;
    saveSession(value);
    if(value)sessionStorage.setItem('biteflow-session',JSON.stringify(value));else sessionStorage.removeItem('biteflow-session');
  },[]);
  const token=session?.token;
  const api=useCallback(async(path:string,method='GET',body?:unknown,requestKey?:string)=>{
    const headers:Record<string,string>={};
    if(token)headers.Authorization='Bearer '+token;
    if(method!=='GET'&&path.startsWith('cart/'))
      headers['Idempotency-Key']=requestKey||newKey();
    if(body!==undefined)headers['Content-Type']='application/json';
    let response:Response;
    try{response=await fetch('/api/'+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)})}
    catch{throw new Error(ar?'تعذّر الاتصال بالخادم':'Connection failed')}
    const data=await response.json().catch(()=>null);
    if(!response.ok){
      if(response.status===401&&token&&currentToken.current===token&&!path.startsWith('auth/'))setSession(null);
      const error=data?.error||(response.status===404?'BiteFlow API not found. Open the URL printed by scripts/start.sh.':'Request could not be completed');
      throw new Error(ar?errorTranslations[error]||'تعذّر إتمام الطلب':error)
    }
    if(data===null)throw new Error(ar?'استجابة غير صالحة من خادم BiteFlow':'Invalid BiteFlow API response. Check the startup URL and backend.');
    if(method!=='GET'&&path.startsWith('cart/'))broadcastCart();
    return data;
  },[token,ar,setSession]);
  useEffect(()=>{document.documentElement.dir=ar?'rtl':'ltr';document.documentElement.lang=ar?'ar':'en';localStorage.setItem('biteflow-language',ar?'ar':'en')},[ar]);
  const [mobile,setMobile]=useState(false);
  return <Context.Provider value={{ar,t,session,setSession,api,toast,openCart:trigger=>{cartTrigger.current=trigger||null;setDrawer(true)}}}>
    <a className="skip" href="#content">{t('Skip to content','انتقل للمحتوى')}</a>
    <header className="nav">
      <Link to="/" className="brand" aria-label="BiteFlow"><span><Flame size={23} fill="currentColor"/></span>Bite<span className="brand-accent">Flow</span></Link>
      <button className="mobile-nav" aria-expanded={mobile} aria-label={t('Toggle navigation','إظهار القائمة')} onClick={()=>setMobile(!mobile)}><MenuIcon size={19}/></button>
      <nav className={mobile?'open':''} aria-label={t('Main navigation','القائمة الرئيسية')} onClick={()=>setMobile(false)}>
        <NavLink to="/menu">{t('Menu','المنيو')}</NavLink>{session?.user.role==='customer'&&<NavLink to="/orders">{t('Orders','طلباتي')}</NavLink>}{session&&session.user.role!=='customer'&&<NavLink to="/operations">{t('Operations','العمليات')}</NavLink>}
      </nav>
      <div className="nav-actions"><button onClick={()=>setAr(!ar)} aria-label={t('Switch to Arabic','Switch to English')}>{ar?'EN':'عربي'}</button>
        {session?<><Link className="icon" to="/profile" aria-label={t('Profile','الملف الشخصي')}><User size={20}/></Link>
        {session.user.role==='customer'&&<Link className="icon" to="/notifications" aria-label={t('Notifications','الإشعارات')}><Bell size={19}/></Link>}
        <button className="signout" onClick={async()=>{try{await api('auth/logout','POST')}catch(e){toast((e as Error).message)}finally{setSession(null)}}}>{t('Sign out','خروج')}</button></>:
        <Link className="icon" to="/login" aria-label={t('Sign in','تسجيل الدخول')}><User size={20}/></Link>}
        {(!session||session.user.role==='customer')&&<Link className="icon bag" to="/cart" aria-label={t('Cart','السلة')}><ShoppingBag size={19}/></Link>}
      </div>
    </header>
    <div id="content" className="min-w-0" tabIndex={-1}><Routes>
      <Route path="/" element={<Landing/>}/><Route path="/menu" element={<Menu/>}/><Route path="/meal/:id" element={<Meal/>}/>
      <Route path="/login" element={<Auth key="login"/>}/><Route path="/register" element={<Auth key="register" register/>}/>
      <Route path="/cart" element={<Guard><Cart/></Guard>}/><Route path="/checkout" element={<Guard><Checkout/></Guard>}/>
      <Route path="/orders" element={<Guard><Orders/></Guard>}/><Route path="/orders/:id" element={<Guard><Orders single/></Guard>}/>
      <Route path="/notifications" element={<Guard><Notifications/></Guard>}/><Route path="/profile" element={session?<Profile/>:<Navigate to="/login" replace/>}/>
      <Route path="/operations/:section?" element={<Guard staff><Operations/></Guard>}/><Route path="*" element={<Missing/>}/>
    </Routes></div>
    <footer><Link to="/" className="brand">Bite<span className="brand-accent">Flow</span></Link><span>{t('Order. Customize. Enjoy.','اطلب. خصّص. استمتع.')}</span></footer>
    {drawer&&session?.user.role==='customer'&&<Cart drawer returnTo={cartTrigger.current} close={()=>setDrawer(false)}/>}
    {message&&<div className="toast" role="status">{message}<button onClick={()=>setMessage('')} aria-label={t('Dismiss','إغلاق')}>×</button></div>}
  </Context.Provider>
}
createRoot(document.getElementById('root')!).render(<BrowserRouter><App/></BrowserRouter>);
