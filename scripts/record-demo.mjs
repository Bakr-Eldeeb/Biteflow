// Capture a fresh integrated ordering session in a temporary database.
import {chromium} from '../frontend/node_modules/playwright/index.mjs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,mkdir,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import net from 'node:net';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const output=join(root,'docs/release/evidence'),shots=join(output,'screens');
await mkdir(shots,{recursive:true});
const scratch=await mkdtemp(join(tmpdir(),'biteflow-film-'));
async function port(){const s=net.createServer();s.listen(0,'127.0.0.1');await once(s,'listening');const p=s.address().port;await new Promise(r=>s.close(r));return p}
const apiPort=await port(),webPort=await port();
const env={...process.env,BITEFLOW_PORT:String(apiPort),BITEFLOW_DB:join(scratch,'demo.sqlite'),BITEFLOW_DEMO:'1',BITEFLOW_ENV:'test'};
const children=[
 spawn(join(root,'build/biteflow'),[],{cwd:root,env,stdio:'ignore'}),
 spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--strictPort','--port',String(webPort)],{cwd:join(root,'frontend'),env,stdio:'ignore'})
];
let browser;
try{
 const origin='http://127.0.0.1:'+webPort;
 let ready=false;
 for(let i=0;i<100&&!ready;i++){try{ready=(await (await fetch(origin+'/api/health')).json()).ok===true}catch{}if(!ready)await new Promise(r=>setTimeout(r,100))}
 if(!ready)throw Error('Both services must be ready for filming');
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader',...(process.env.BITEFLOW_BROWSER_SINGLE==='1'?['--single-process','--no-zygote','--no-proxy-server']:[])]});
 const ctx=await browser.newContext({viewport:{width:1366,height:820},recordVideo:{dir:scratch,size:{width:1366,height:820}}});
 const p=await ctx.newPage(),video=p.video(),errors=[],failed=[],warnings=[],stamps=[];
 const start=Date.now();
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',msg=>{if(['error','warning'].includes(msg.type()))warnings.push(msg.type()+' '+msg.text())});
 p.on('response',r=>{if(r.status()>=400)failed.push([new URL(r.url()).pathname,r.status()])});
 p.setDefaultTimeout(12000);
 const pause=ms=>p.waitForTimeout(ms);
 const stamp=title=>stamps.push({title,elapsedMs:Date.now()-start});
 const shot=async name=>{await p.screenshot({path:join(shots,name+'.png')})};
 const login=async role=>{await p.goto(origin+'/login');await p.getByRole('button',{name:role,exact:true}).click();await p.waitForURL(/menu|operations/)};
 const scroll=async target=>{await target.evaluate(el=>el.scrollIntoView({behavior:'smooth',block:'center'}));await pause(700)};
 stamp('Double Ember assembly');await p.goto(origin);await p.waitForSelector('[data-entrance=playing]');await pause(1250);await shot('hero-entering');await p.waitForSelector('[data-entrance=complete]');await pause(350);await shot('hero-desktop');
 const track=p.locator('.story-track');const geometry=await track.evaluate(el=>[el.getBoundingClientRect().top+scrollY,el.clientHeight-innerHeight]);
 stamp('Every Layer Matters');await p.evaluate(y=>scrollTo({top:y,behavior:'smooth'}),geometry[0]+geometry[1]*.70);await pause(1000);
 await p.getByRole('button',{name:'Golden cheddar'}).click();await pause(650);await shot('every-layer-desktop');
 await p.evaluate(y=>scrollTo({top:y,behavior:'smooth'}),geometry[0]+geometry[1]*.975);await pause(650);
 stamp('Food Universe');await scroll(p.locator('.food-universe'));await p.getByRole('button',{name:'Pizza',exact:true}).click();await pause(500);await shot('food-universe');
 stamp('Burger Lab');await p.goto(origin+'/meal/2');await p.getByRole('button',{name:'Add Extra cheese',exact:true}).click();await pause(450);
 await p.getByRole('button',{name:'Separate layers'}).click();await pause(460);await p.getByRole('button',{name:'Assemble layers'}).click();await pause(600);await shot('burger-lab-standard');
 await p.getByRole('button',{name:/Add to cart.*217/}).click();await p.getByRole('button',{name:'customer',exact:true}).click();
 await p.waitForURL(/meal\/2/);await p.getByRole('button',{name:/Add to cart.*217/}).click();await p.getByRole('dialog').waitFor();await p.getByText('1× Extra cheese').waitFor();await shot('cart-drawer');await pause(550);await p.keyboard.press('Escape');
 stamp('Pizza Lab and oven preview');await p.goto(origin+'/meal/6');await p.getByRole('button',{name:'Add Smoked beef',exact:true}).click();await pause(460);await p.getByRole('button',{name:'Fire it up'}).click();await pause(910);await shot('oven-preview');await pause(2000);await shot('pizza-lab-standard');
 await p.getByRole('button',{name:/Add to cart.*250/}).click();await p.getByRole('dialog').waitFor();await p.getByRole('link',{name:'Checkout',exact:true}).click();
 stamp('Checkout');await p.getByLabel('Delivery address').fill('Release demonstration counter 12');await p.getByRole('combobox',{name:'Discount',exact:true}).selectOption('FLAME10');
 await p.getByRole('button',{name:'Place order'}).waitFor();await pause(500);await shot('checkout');await p.getByRole('button',{name:'Place order'}).click();await p.waitForURL(/orders\/\d+/);const oid=p.url().split('/').at(-1);await pause(500);await shot('order-created');
 stamp('Kitchen');await login('kitchen');const kitchen=p.locator('article.order-card').filter({has:p.getByText('#'+oid,{exact:true})});
 for(const name of ['Confirm','Start preparing','Mark ready']){await kitchen.getByRole('button',{name,exact:true}).click();await pause(300)}
 await shot('kitchen');stamp('Delivery');await login('delivery');const job=p.locator('article.order-card').filter({has:p.getByText('#'+oid,{exact:true})});
 for(const name of ['Claim delivery','Confirm pickup','Confirm delivery']){if(name==='Confirm delivery')p.once('dialog',d=>d.accept());await job.getByRole('button',{name,exact:true}).click();await pause(300)}
 await job.getByText('collected',{exact:true}).waitFor();await shot('delivery');
 stamp('Delivered order');await login('customer');await p.goto(origin+'/orders/'+oid);await p.locator('.timeline .current').getByText('Delivered').waitFor();await shot('tracking');
 stamp('Admin and Developer Studio');await login('admin');await p.getByRole('img',{name:'Daily revenue chart in EGP'}).waitFor();await pause(450);await shot('admin');
 await p.getByRole('link',{name:'Developer Studio'}).click();await p.locator('.pattern-board button').nth(4).click();await p.getByRole('checkbox',{name:'Command only'}).check();await pause(650);await shot('developer-studio');
 if(errors.length||failed.length||warnings.some(v=>v.startsWith('error ')))throw Error(JSON.stringify({errors,failed,warnings}));
 await ctx.close();await video.saveAs(join(output,'release-demo.webm'));
 await writeFile(join(output,'recording.json'),JSON.stringify({viewport:[1366,820],chapters:stamps,pageErrors:errors,httpErrors:failed,console:warnings},null,2));
 console.log('PASS recorded',stamps.length,'chapters; no page, console or HTTP errors');
} finally{
 if(browser)await browser.close();
 for(const child of children){if(child.exitCode===null)child.kill('SIGTERM')}
 await rm(scratch,{force:true,recursive:true});
}
