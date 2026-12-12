import {useEffect,useRef,useState} from 'react';
export const patterns=[
  {name:'Factory Method',type:'Creational',problem:'Construct the category-specific FoodItem from validated database values.',why:'FoodCreator centralizes validation while each Concrete Creator determines its product.',classes:'FoodCreator, BurgerCreator, PizzaCreator, SandwichCreator, SideCreator, FoodItem and BaseFood products',diagram:'factory',flow:'Open a meal or request a cart quote. FoodCreator::prepare calls the subclass createFood method.',benefit:'Dependency inversion keeps the price workflow dependent on FoodItem. New categories can add a creator without duplicating validation.'},
  {name:'Decorator',type:'Structural',problem:'Price repeated combinations of compatible ingredients.',why:'Each wrapper delegates before adding its price and description.',classes:'FoodItem, FoodDecorator, ExtraCheese, ExtraBeef, SmokedBeef, SpecialSauce, MenuAddon',diagram:'decorator',flow:'Add two portions of cheese and one of beef to Classic Flame.',benefit:'Composition avoids a separate class for every recipe variant and lets new wrappers extend the cost without altering base food.'},
  {name:'Strategy',type:'Behavioral',problem:'Select different payment and discount rules at checkout.',why:'Checkout delegates to interchangeable strategy interfaces.',classes:'Checkout, PaymentStrategy, CashPayment, CardPayment, WalletPayment, DiscountStrategy, NoDiscount, PercentageDiscount, FixedDiscount',diagram:'strategy',flow:'Select FLAME10 and choose cash, card simulation or wallet simulation.',benefit:'Encapsulates rules that vary. Checkout can swap algorithms without embedding payment and discount calculations.'},
  {name:'Observer',type:'Behavioral',problem:'An order event needs to update four audiences.',why:'Order notifies loosely coupled observers implementing update.',classes:'Subject, Order, Observer, CustomerObserver, KitchenObserver, DeliveryObserver, AdminObserver',diagram:'observer',flow:'Confirm an order from the kitchen. A customer notification, kitchen projection and audit event update in the same SQLite transaction. Ready activates the delivery projection.',benefit:'Fan-out does not require the subject to know database or role-specific reaction details.'},
  {name:'Command',type:'Behavioral',problem:'Reverse cart operations with their original state intact.',why:'Commands encapsulate requests and store the data each undo requires.',classes:'CartController, CartCommandInvoker, Command, ShoppingCart, AddItemCommand, RemoveItemCommand, UpdateQuantityCommand',diagram:'command',flow:'Remove a customized cart line and press Undo to restore it.',benefit:'The invoker stays independent of cart operation details and can compensate for a failed save.'},
  {name:'Singleton',type:'Creational',problem:'Coordinate writes to a process-wide activity log.',why:'A function-local static gives synchronized initialization; a mutex protects the ring.',classes:'ActivityLogger',diagram:'singleton',flow:'Open live logs after checkout. Startup records a same-address check for two getInstance calls.',benefit:'All C++ paths share the same bounded log within one process. Copy and assignment are deleted.'}
];
type EventLine={id:number;time:number;request:number;event:string};
const groups=['FACTORY','DECORATOR','STRATEGY','OBSERVER','COMMAND','SINGLETON'];
const groupOf=(line:EventLine)=>line.event.match(/^\[([^\]]+)\]/)?.[1]||'OTHER';
export function Studio({logs,ar}:{logs:EventLine[];ar:boolean}){
 const [selected,select]=useState(0),[filter,setFilter]=useState(false),[request,setRequest]=useState('all');
 const [changed,mark]=useState<string[]>([]);
 const previous=useRef<number|null>(null);
 useEffect(()=>{
  const newest=logs.at(-1)?.id??0;
  const added=previous.current===null?[]:logs.filter(e=>e.id>previous.current!);
  previous.current=newest;
  mark([...new Set(added.map(groupOf))]);
  const timer=setTimeout(()=>mark([]),2400);return()=>clearTimeout(timer);
 },[logs]);
 const p=patterns[selected],group=groups[selected];
 const scope=logs.filter(e=>request==='all'||e.request===Number(request));
 const requests=[...new Set(logs.map(e=>e.request))].reverse();
 const records=scope.filter(e=>!filter||groupOf(e)===group);
 const counts=scope.reduce<Record<string,number>>((a,e)=>{const k=groupOf(e);a[k]=(a[k]||0)+1;return a},{});
 return <><div className="studio-tools"><label>{ar?'الطلب البرمجي':'Request'} <select value={request} onChange={e=>setRequest(e.target.value)}>
  <option value="all">{ar?'كل الطلبات':'All requests'}</option>{requests.map(id=><option value={id} key={id}>{id?'#'+id:(ar?'بدء التشغيل':'Startup')}</option>)}
 </select></label><span>{ar?'الأحداث المحتفظ بها':'Events in buffer'} · {logs.length}</span></div>
 <section className="pattern-board" aria-label={ar?'خريطة الأنماط':'Pattern activity'}>
 {patterns.map((entry,i)=><button key={entry.name} aria-pressed={i===selected} data-active={changed.includes(groups[i])} onClick={()=>select(i)}>
  <small>{entry.type}</small><strong>{entry.name}</strong><span>{counts[groups[i]]||0} {ar?'حدث':'events'}</span></button>)}</section>
 <details className="panel studio-uml" key={p.name}><summary>{ar?'المخطط والمشاركون':'UML and participants'} · {p.name}</summary><p>{p.problem} {p.why}</p>
 <p>{p.classes}</p><p>{p.flow}</p><img className="uml" src={'/uml/'+p.diagram+'.png'} alt={p.name+' UML class diagram'}/></details>
 <div className="studio-tools"><h2>{ar?'سجل التنفيذ المباشر':'Live C++ execution trace'}</h2>
 <label className="check"><input type="checkbox" checked={filter} onChange={e=>setFilter(e.target.checked)}/>{p.name} {ar?'فقط':'only'}</label></div>
 <ol className="logs">{[...records].reverse().map(line=><li key={line.id}><time dateTime={new Date(line.time*1000).toISOString()}>{new Date(line.time*1000).toLocaleTimeString(ar?'ar-EG':'en-GB')}</time>
 <span className="request-id">{line.request?'#'+line.request:'startup'}</span><code dir="ltr">{line.event}</code></li>)}</ol>
 {!records.length&&<p>{ar?'لا توجد أحداث مطابقة.':'No matching execution events.'}</p>}</>;
}
