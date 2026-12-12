import {useEffect,useLayoutEffect,useRef,type ReactNode} from 'react';
export function Modal({onClose,label,children,drawer=false,returnTo}:{onClose:()=>void;label:string;children:ReactNode;drawer?:boolean;returnTo?:HTMLElement|null}){
 const ref=useRef<HTMLDialogElement>(null);
 const close=useRef(onClose);close.current=onClose;
 useLayoutEffect(()=>{
  const dialog=ref.current!,trigger=returnTo||document.activeElement as HTMLElement|null;
  dialog.showModal();
  const overflow=document.body.style.overflow;document.body.style.overflow='hidden';
  return()=>{dialog.close();document.body.style.overflow=overflow;if(trigger?.isConnected)trigger.focus({preventScroll:true})};
 },[]);
 useEffect(()=>{const dialog=ref.current!;const escape=(e:Event)=>{e.preventDefault();close.current()};
  dialog.addEventListener('cancel',escape);return()=>dialog.removeEventListener('cancel',escape);
 },[]);
 return <dialog ref={ref} className={drawer?'cart-drawer':'command-palette'} aria-label={label} onClick={e=>{
  if(e.target===ref.current){const r=ref.current.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close.current()}
 }}>{children}</dialog>;
}
