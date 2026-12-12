import {cloneElement,useEffect,useLayoutEffect,useRef,useState,type ReactElement} from 'react';
type Node=ReactElement<{className:string}>;
type Item={id:string;node:Node};
export function TransitionGroup({items}:{items:Item[]}){
 const previous=useRef<Item[]>([]);
 const [leaving,setLeaving]=useState<Item[]>([]);
 const timers=useRef(new Map<string,ReturnType<typeof setTimeout>>());
 const keys=items.map(item=>item.id).join(',');
 useLayoutEffect(()=>{
  const live=new Set(items.map(item=>item.id));
  const removed=previous.current.filter(item=>!live.has(item.id));
  for(const id of live){clearTimeout(timers.current.get(id));timers.current.delete(id)}
  setLeaving(old=>[...old.filter(item=>!live.has(item.id)&&!removed.some(r=>r.id===item.id)),...removed]);
  for(const item of removed)timers.current.set(item.id,setTimeout(()=>{
    timers.current.delete(item.id);setLeaving(old=>old.filter(entry=>entry.id!==item.id));
  },210));
  previous.current=items;
 },[keys]);
 useEffect(()=>()=>{for(const timer of timers.current.values())clearTimeout(timer)},[]);
 return <>{items.map(item=>cloneElement(item.node,{key:item.id}))}{leaving.filter(item=>!items.some(live=>live.id===item.id)).map(item=>cloneElement(item.node,{key:'out-'+item.id,className:item.node.props.className+' leaving'}))}</>;
}
