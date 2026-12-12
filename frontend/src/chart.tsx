import React,{useEffect,useRef} from 'react';
import {BarController,BarElement,CategoryScale,Chart,LinearScale,Tooltip} from 'chart.js';

Chart.register(BarController,BarElement,CategoryScale,LinearScale,Tooltip);
type Sale={day:string,value:number};
export default function SalesChart({rows,ar}:{rows:Sale[],ar:boolean}){
  const canvas=useRef<HTMLCanvasElement>(null);
  const payload=JSON.stringify(rows);
  useEffect(()=>{
    const element=canvas.current!;
    const theme=getComputedStyle(element);
    const data:Sale[]=JSON.parse(payload);
    const currency=new Intl.NumberFormat(ar?'ar-EG':'en-EG',{style:'currency',currency:'EGP',maximumFractionDigits:2,minimumFractionDigits:0});
    const chart=new Chart(element,{
      type:'bar',
      data:{labels:data.map(row=>row.day.slice(5)),datasets:[{
        label:ar?'الإيراد المسجل':'Recorded revenue',data:data.map(row=>row.value/100),
        backgroundColor:'#ff5b16',borderRadius:5,maxBarThickness:44
      }]},
      options:{
        responsive:true,maintainAspectRatio:false,
        color:theme.getPropertyValue('--muted'),
        animation:matchMedia('(prefers-reduced-motion: reduce)').matches?false:{duration:520},
        scales:{x:{grid:{display:false}},y:{beginAtZero:true,grid:{color:theme.getPropertyValue('--line')}}},
        plugins:{tooltip:{callbacks:{label:context=>currency.format(context.parsed.y||0)}}}
      }
    });
    return()=>chart.destroy();
  },[payload,ar]);
  return <div className="revenue-chart"><canvas ref={canvas} role="img" aria-label={ar?'رسم الإيرادات اليومية بالجنيه المصري':'Daily revenue chart in EGP'}/>
    <ul className="sr-only">{rows.map(row=><li key={row.day}>{row.day} · EGP {row.value/100}</li>)}</ul>
  </div>
}
