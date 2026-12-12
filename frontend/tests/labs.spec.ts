import {expect,test} from '@playwright/test';
import {mkdirSync} from 'node:fs';
const output=process.env.BITEFLOW_TEST_ARTIFACTS||'../docs/phase-03/screenshots';
mkdirSync(output,{recursive:true});
test('maximum burger layers and pizzas use live compatible extras and complete a real cart operation',async({page})=>{
 test.setTimeout(90000);
 await page.goto('/login');
 await page.getByRole('button',{name:'customer',exact:true}).click();
 await expect(page).toHaveURL(/menu/);
 await page.goto('/meal/2');
 for(const [label,value] of [['Extra cheese','3'],['Extra beef','2'],['Smoked beef','3'],['Special sauce','3']])
  await page.getByRole('spinbutton',{name:label,exact:true}).fill(value);
 await expect(page.getByRole('button',{name:/Add to cart.*484/})).toBeEnabled();
 await expect(page.locator('[data-ingredient-count]')).toHaveAttribute('data-ingredient-count','22');
 await page.screenshot({path:output+'/burger-lab.png',animations:'disabled'});
 await expect.poll(()=>page.locator('[data-ingredient-count]').evaluate(stage=>{
  const bounds=stage.getBoundingClientRect();
  return [...stage.querySelectorAll('img')].every(img=>{
   const shape=img.getBoundingClientRect();
   return img.complete&&img.naturalWidth>0&&shape.top>=bounds.top-2&&shape.bottom<=bounds.bottom+2;
  });
 })).toBe(true);
 await page.getByRole('button',{name:'Remove Extra cheese',exact:true}).click();
 await expect(page.getByRole('button',{name:/Add to cart.*466/})).toBeEnabled();
 await page.goto('/meal/6');
 await expect(page.getByRole('spinbutton',{name:'Extra beef',exact:true})).toHaveCount(0);
 await page.getByRole('spinbutton',{name:'Extra cheese',exact:true}).fill('2');
 await page.getByRole('button',{name:'Add Smoked beef',exact:true}).click();
 await expect(page.locator('[data-topping-count]')).toHaveAttribute('data-topping-count','22');
 await expect(page.getByRole('button',{name:/Add to cart.*286/})).toBeEnabled();
 await page.screenshot({path:output+'/pizza-lab.png',animations:'disabled'});
 await page.setViewportSize({width:390,height:840});
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
 await page.screenshot({path:output+'/pizza-mobile.png',fullPage:true,animations:'disabled'});
 await page.getByRole('button',{name:/Add to cart.*286/}).click();
 await expect(page.getByRole('dialog',{name:'Shopping cart'})).toBeVisible();
 await expect(page.getByText('2× Extra cheese')).toBeVisible();
 await expect(page.getByText('1× Smoked beef')).toBeVisible();
 await page.goto('/meal/6');
 await page.getByRole('button',{name:'Switch to Arabic'}).click();
 await expect(page.locator('html')).toHaveAttribute('dir','rtl');
 await expect(page.getByRole('heading',{name:'بيبروني مدخن'})).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
 await page.screenshot({path:output+'/pizza-arabic-mobile.png',fullPage:true,animations:'disabled'});
});

test('finished pizza selection uses a retained GLB canvas and leaves the quote intact',async({page})=>{
 test.setTimeout(90000);
 await page.goto('/meal/6');
 await page.getByRole('button',{name:'View in 3D'}).click();
 const model=page.locator('.bf-lab .bf-viewport');
 await expect(model).toHaveAttribute('data-render-state','ready',{timeout:25000});
 await model.locator('canvas').evaluate(canvas=>canvas.dataset.checkpoint='pizza');
 const ready=page.waitForResponse(r=>r.url().endsWith('pizza-bigboss.glb')&&r.ok());
 await page.getByRole('combobox',{name:'Finished pizza'}).selectOption('pizza-bigboss');
 await ready;
 await expect(model).toHaveAttribute('data-render-state','ready',{timeout:25000});
 await page.getByRole('button',{name:'Rotate'}).click();
 await expect(model.locator('canvas')).toHaveAttribute('data-turn','0.55');
 await expect(model.locator('canvas')).toHaveAttribute('data-checkpoint','pizza');
 await expect(page.getByRole('button',{name:/Add to cart.*215/})).toBeEnabled();
 await page.screenshot({path:output+'/pizza-finished-example.png',animations:'disabled'});
});
