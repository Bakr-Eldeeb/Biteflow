import { expect,test } from '@playwright/test';

test('WebGL retains its canvas across model changes and recovers a lost context',async({page})=>{
  test.setTimeout(100000);
  await page.setViewportSize({width:850,height:640});
  await page.goto('/meal/6');
  await page.getByRole('button',{name:'View in 3D'}).click();
  const hero=page.locator('.bf-lab .bf-viewport');
  await hero.scrollIntoViewIfNeeded();await expect(hero).toHaveAttribute('data-render-state','ready',{timeout:25000});
  await hero.locator('canvas').evaluate(el=>el.dataset.checkpoint='hero');
  await page.getByRole('combobox',{name:'Finished pizza'}).selectOption('pizza-plated');
  await expect(hero).toHaveAttribute('data-model','pizza-plated');
  await expect(hero).toHaveAttribute('data-render-state','ready',{timeout:25000});
  await page.getByRole('button',{name:'Rotate'}).click();
  await expect(hero.locator('canvas')).toHaveAttribute('data-turn','0.55');
  await page.getByRole('button',{name:'Zoom'}).click();
  await expect(page.getByRole('button',{name:'Zoom'})).toHaveAttribute('aria-pressed','true');
  await page.evaluate(()=>window.scrollTo(0,0));
  await hero.scrollIntoViewIfNeeded();
  await expect(hero.locator('canvas')).toHaveAttribute('data-checkpoint','hero');
  await hero.locator('canvas').evaluate(canvas=>{
    const gl=(canvas as HTMLCanvasElement).getContext('webgl2');
    const extension=gl?.getExtension('WEBGL_lose_context');
    if(!extension)throw new Error('Chromium WebGL test extension unavailable');
    Object.assign(canvas,{restoreTestContext:()=>extension.restoreContext()});
    extension.loseContext();
  });
  await expect(hero).toHaveAttribute('data-render-state','lost',{timeout:15000});
  await expect(hero.locator('.bf-model-poster')).toBeVisible();
  await hero.locator('canvas').evaluate(canvas=>(canvas as unknown as {restoreTestContext:()=>void}).restoreTestContext());
  await expect(hero).toHaveAttribute('data-render-state','ready',{timeout:15000});
  await expect(hero.locator('canvas')).toHaveAttribute('data-checkpoint','hero');
  await expect(hero.locator('.bf-model-poster')).toHaveCount(0);
});

test('WebGL unavailable keeps ordering controls and the poster usable',async({page})=>{
  const errors:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type:string,...args:unknown[]){
      if(type==='webgl'||type==='webgl2')return null;
      return Reflect.apply(original,this,[type,...args]);
    } as typeof original;
  });
  await page.goto('/meal/1');
  await page.getByRole('button',{name:'View in 3D'}).click();
  const view=page.locator('.bf-lab .bf-viewport');
  await expect(view).toHaveAttribute('data-render-state','unavailable');
  await expect(view.locator('.bf-model-poster')).toBeVisible();
  await expect(page.getByRole('button',{name:/Add to cart/})).toBeEnabled();
  await page.getByRole('button',{name:'Your creation'}).click();
  await expect(page.getByRole('button',{name:'Separate layers'})).toBeVisible();
  expect(errors).toEqual([]);
});
