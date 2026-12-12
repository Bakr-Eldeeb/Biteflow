import {test,expect,type Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {mkdirSync,writeFileSync} from 'node:fs';
const output=process.env.BITEFLOW_TEST_ARTIFACTS||'../docs/release/evidence/screens';
mkdirSync(output,{recursive:true});
const login=async(page:Page,role:string)=>{await page.goto('/login');await page.getByRole('button',{name:role,exact:true}).click();await expect(page).toHaveURL(role==='customer'?/menu/:/operations/)};

test('guest recipe survives registration, cart drawer focus and keyboard, stale pricing and interrupted preview',async({page})=>{
 await page.goto('/meal/2');
 const cheese=page.getByRole('spinbutton',{name:'Extra cheese'});
 await cheese.fill('2');await page.getByLabel('Quantity',{exact:true}).fill('2');
 await page.getByRole('button',{name:/Add to cart.*470/}).click();
 await page.getByRole('link',{name:'Create an account'}).click();
 await page.getByLabel('Name',{exact:true}).fill('Release Guest');
 await page.getByLabel('Email',{exact:true}).fill('release-'+Date.now()+'@example.test');
 await page.getByLabel('Password',{exact:true}).fill('ReleaseGuest2026!');
 await page.getByRole('button',{name:'Register',exact:true}).click();
 await expect(page).toHaveURL(/meal\/2/);await expect(cheese).toHaveValue('2');
 let delayed=false;
 await page.route('**/api/food/preview',async route=>{const request=route.request().postDataJSON();const res=await route.fetch();
  if(request.addons?.[0]?.quantity===1){delayed=true;await new Promise(r=>setTimeout(r,420))}
  await route.fulfill({response:res});
 });
 await cheese.fill('1');await expect.poll(()=>delayed).toBe(true);await cheese.fill('3');
 await expect(page.getByRole('button',{name:/Add to cart.*506/})).toBeEnabled();
 await page.waitForTimeout(430);await expect(page.getByRole('button',{name:/Add to cart.*506/})).toBeEnabled();
 await page.unroute('**/api/food/preview');await page.route('**/api/food/preview',route=>route.abort());
 await cheese.fill('2');await expect(page.getByRole('button',{name:/Add to cart/})).toBeDisabled();await expect(page.getByRole('button',{name:'Retry price'})).toBeVisible();
 await page.unroute('**/api/food/preview');await page.getByRole('button',{name:'Retry price'}).click();
 const add=page.getByRole('button',{name:/Add to cart.*470/});await add.click();
 const dialog=page.getByRole('dialog');await expect(dialog).toBeVisible();
 await expect(dialog.getByText('2× Extra cheese')).toBeVisible();
 await page.keyboard.press('Shift+Tab');await page.keyboard.press('Tab');expect(await dialog.evaluate(el=>el.contains(document.activeElement))).toBe(true);
 await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);await expect(add).toBeFocused();
});

test('six categories, filtered deep links, catalog images, tablet, mobile RTL and keyboard navigation',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/');await page.locator('.food-universe').scrollIntoViewIfNeeded();
 for(const [i,name] of ['Burgers','Pizza','Chicken','Sides','Drinks','Desserts'].entries()){
  await page.getByRole('button',{name,exact:true}).click();const link=page.getByRole('link',{name:'Explore '+name});await expect(link).toHaveAttribute('href','/menu?category='+(i+1));
 }
 const next=page.getByRole('button',{name:'Next category'});await next.focus();await page.keyboard.press('ArrowRight');await expect(page.getByRole('heading',{name:'Burgers',exact:true})).toBeVisible();
 const scene=page.locator('.universe-scene');const box=(await scene.boundingBox())!;await page.mouse.move(box.x+box.width*.78,box.y+box.height/2);await page.mouse.down();await page.mouse.move(box.x+box.width*.25,box.y+box.height/2,{steps:5});await page.mouse.up();
 await expect(page.getByRole('link',{name:'Explore Pizza'})).toBeVisible();await page.screenshot({path:output+'/food-universe.png'});
 await page.getByRole('link',{name:'Explore Pizza'}).click();await expect(page.locator('.meal-card')).toHaveCount(4);
 await page.reload();await expect(page.locator('.meal-card')).toHaveCount(4);await page.getByRole('button',{name:'All',exact:true}).click();await expect(page.locator('.meal-card')).toHaveCount(24);
 const imageFailures=await page.locator('.meal-card img').evaluateAll(async els=>{const result=await Promise.all(els.map(async e=>{const im=e as HTMLImageElement;im.loading='eager';try{await im.decode();return im.naturalWidth>0}catch{return false}}));return result.filter(v=>!v).length});
 expect(imageFailures).toBe(0);await page.screenshot({path:output+'/menu.png'});
 for(const id of [1,2,3,4,5,6,7,8,9,13,17,21,24]){await page.goto('/meal/'+id);await expect(page.getByRole('button',{name:/Add to cart/})).toBeEnabled()}
 await page.setViewportSize({width:820,height:1180});await page.goto('/');await expect(page.locator('[data-entrance=complete]')).toBeVisible();await page.screenshot({path:output+'/hero-tablet.png'});
 await page.setViewportSize({width:390,height:844});await page.goto('/');await page.screenshot({path:output+'/hero-mobile.png'});
 await page.locator('.story-down').click();await page.getByRole('slider').fill('90');await page.screenshot({path:output+'/every-layer-mobile.png'});
 await page.getByRole('button',{name:'Switch to Arabic'}).click();await expect(page.locator('html')).toHaveAttribute('dir','rtl');
 await page.goto('/meal/2');await expect(page.getByRole('button',{name:/أضف للسلة/})).toBeEnabled();await page.screenshot({path:output+'/burger-mobile-rtl.png',fullPage:true});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);expect(errors).toEqual([]);
});

test('two open cart tabs reconcile quantities, checkout and Developer Studio enforce session state',async({page,context})=>{
 await login(page,'customer');await page.goto('/meal/6');
 await page.getByRole('button',{name:/Add to cart/}).click();await page.getByRole('link',{name:'View full cart'}).click();
 const sibling=await context.newPage();const session=await page.evaluate(()=>sessionStorage.getItem('biteflow-session'));
 await sibling.addInitScript(s=>sessionStorage.setItem('biteflow-session',s!),session);await sibling.goto('/cart');
 const line=page.locator('.cart-lines .cart-line').last(),other=sibling.locator('.cart-lines .cart-line').last();
 const initial=Number(await line.locator('.cart-quantity').innerText());
 await line.getByRole('button',{name:'Increase quantity'}).click();await expect(other.locator('.cart-quantity')).toHaveText(String(initial+1));
 await sibling.goto('/operations/logs');await expect(sibling).toHaveURL(/menu/);
 await page.getByRole('link',{name:'Checkout',exact:true}).click();await expect(page.getByRole('button',{name:'Place order'})).toBeEnabled();
 await login(sibling,'admin');await sibling.keyboard.press('Control+k');await expect(sibling.getByRole('dialog')).toBeVisible();await sibling.getByRole('searchbox').fill('studio');
 await sibling.getByRole('dialog').getByRole('link',{name:'Developer Studio'}).click();await expect(sibling.locator('.pattern-board button')).toHaveCount(6);
 await page.getByLabel('Delivery address').fill('Release test address 12');await page.getByRole('button',{name:'Place order'}).click();await expect(page).toHaveURL(/orders\/\d+/);
 await expect(sibling.locator('.logs')).toContainText('CashPayment::pay');await sibling.locator('.pattern-board button').filter({hasText:'Strategy'}).click();
 await sibling.getByRole('checkbox',{name:'Strategy only'}).check();await expect(sibling.locator('.logs')).toContainText('[STRATEGY]');await expect(sibling.locator('.logs')).not.toContainText('[COMMAND]');
 await sibling.getByText('UML and participants').click();await expect(sibling.locator('.uml')).toBeVisible();await sibling.close();
});

test('browser performance sample, reduced-motion entrance, accessible drawer and checkout',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('/');await expect(page.locator('.story-track')).toHaveAttribute('data-entrance','still');
 await expect(page.locator('.signature-art img')).toHaveCount(11);await expect(page.locator('canvas')).toHaveCount(0);
 const html=await page.evaluate(()=>({navigation:performance.getEntriesByType('navigation')[0].toJSON(),paint:performance.getEntriesByType('paint').map(e=>e.toJSON()),resources:performance.getEntriesByType('resource').filter(e=>/\.js($|\?)/.test(e.name)).map(e=>({name:e.name.split('/').pop(),duration:e.duration})),glb:performance.getEntriesByType('resource').filter(r=>r.name.endsWith('.glb')).length}));
 expect(html.glb).toBe(0);writeFileSync(output+'/browser-performance.json',JSON.stringify(html,null,2));
 await login(page,'customer');await page.goto('/meal/2');await page.getByRole('button',{name:/Add to cart/}).click();
 await expect(page.getByRole('dialog')).toBeVisible();
 for(const state of ['drawer','checkout']){
  if(state==='checkout'){await page.getByRole('link',{name:'Checkout',exact:true}).click();await expect(page.getByRole('button',{name:'Place order'})).toBeEnabled()}
  const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(result.violations.map(v=>[v.id,v.nodes.map(n=>n.target)])).toEqual([]);
 }
});

test('order list and detail support back and forward without stale page data',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await login(page,'customer');await page.getByRole('link',{name:'Orders',exact:true}).click();
 await page.locator('.page .cart-line').first().click();await expect(page.getByRole('heading',{name:/Track order/})).toBeVisible();await expect(page.locator('.timeline .current')).toHaveText('Delivered');
 await page.goBack();await expect(page.locator('.page .cart-line').first()).toBeVisible();await page.goForward();await expect(page.locator('.timeline .current')).toHaveText('Delivered');expect(errors).toEqual([]);
});
