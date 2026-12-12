import {chromium} from '../frontend/node_modules/playwright/index.mjs';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader',...(process.env.BITEFLOW_BROWSER_SINGLE==='1'?['--single-process','--no-zygote','--no-proxy-server']:[])]});
try{
 const page=await browser.newPage({viewport:{width:1366,height:820}}),errors=[],failed=[];
 page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())});page.on('pageerror',err=>errors.push(err.message));page.on('response',res=>{if(res.status()>=400)failed.push([new URL(res.url()).pathname,res.status()])});
 await page.addInitScript(()=>{
  const frame=[];let last=0,start=0;
  const sample=t=>{const state=document.querySelector('.story-track')?.dataset.entrance;if(state==='playing'){
   if(!start)start=t;if(last)frame.push(t-last);last=t;
  }else if(start&&state==='complete'){frame.sort((a,b)=>a-b);window.entranceSample={durationMs:Math.round(t-start),frames:frame.length,medianFrameMs:+frame[Math.floor(frame.length/2)].toFixed(1),p95FrameMs:+frame[Math.floor(.95*frame.length)].toFixed(1)};return}
   if(t<11000)requestAnimationFrame(sample)};
  requestAnimationFrame(sample);
 });
 const origin=process.env.BITEFLOW_CHECK_ORIGIN;
 await page.goto(origin);await page.waitForFunction(()=>window.entranceSample);
 const sample=await page.evaluate(()=>({...window.entranceSample,landingGLBRequests:performance.getEntriesByType('resource').filter(e=>e.name.endsWith('.glb')).length}));
 await page.goto(origin+'/meal/6');await page.getByRole('button',{name:'View in 3D'}).click();await page.waitForSelector('[data-render-state=ready]',{timeout:25000});
 await page.goto(origin+'/login');if(await page.getByRole('button',{name:'admin',exact:true}).count())throw Error('Demo shortcut visible in production');
 if(errors.length||failed.length)throw Error(JSON.stringify({errors,failed}));
 console.log('PASS production proxy in Chromium: landing, on-demand GLB, CSP, production login and zero unexpected console/HTTP errors');
 console.log('ANIMATION',JSON.stringify(sample));
} finally{await browser.close()}
