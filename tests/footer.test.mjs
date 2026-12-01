import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {createSsrFixture} from './helpers/ssr-fixture.mjs';

test('footer navigation uses a mobile two-column grid without changing its links or wider layout', {timeout:180000}, async () => {
 const fixture=await createSsrFixture(); let browser;
 try {
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-gpu']});
  const page=await browser.newPage({viewport:{width:320,height:900},reducedMotion:'reduce'}); await page.goto(fixture.url);
  const footer=page.locator('footer'), nav=page.getByRole('navigation',{name:'Footer navigation'});
  assert.equal(await nav.count(),1);
  assert.deepEqual(await nav.locator('a').evaluateAll(links=>links.map(link=>link.getAttribute('href'))),['#writing','#projects','#experience','#achievements','#contact']);
  assert.equal(await footer.locator(':scope > span').textContent(),'ARVIN / PROFILE');
  assert.equal(await footer.locator(':scope > a[href="#top"]').count(),1);
  assert.equal(await footer.locator(':scope > nav').count(),1);

  for (const width of [320,390,495,600,601,768,1280]) {
   await page.setViewportSize({width,height:900});
   const layout=await footer.evaluate(element=>{
    const nav=element.querySelector('nav'), style=getComputedStyle(nav);
    const links=[...nav.querySelectorAll('a')].filter(link=>getComputedStyle(link).display!=='none');
    return {
     navDisplay:style.display,
     columns:style.gridTemplateColumns.trim().split(/\s+/).length,
     documentWidth:document.documentElement.scrollWidth,
     viewportWidth:innerWidth,
     footerWidth:element.clientWidth,
     footerScrollWidth:element.scrollWidth,
     navWidth:nav.clientWidth,
     navScrollWidth:nav.scrollWidth,
     links:links.map(link=>{
      const rect=link.getBoundingClientRect(), range=document.createRange();
      range.selectNodeContents(link);
      return {width:rect.width,height:rect.height,left:rect.left,top:rect.top,textRows:range.getClientRects().length};
     }),
    };
   });
   assert.ok(layout.documentWidth<=layout.viewportWidth,`${width}px page overflows horizontally: ${JSON.stringify(layout)}`);
   assert.ok(layout.footerScrollWidth<=layout.footerWidth,`${width}px footer overflows horizontally: ${JSON.stringify(layout)}`);
   assert.ok(layout.navScrollWidth<=layout.navWidth,`${width}px footer navigation overflows horizontally: ${JSON.stringify(layout)}`);
   if(width<=600) {
    assert.equal(layout.navDisplay,'grid',`${width}px footer nav should be a grid`);
    assert.equal(layout.columns,2,`${width}px footer nav should have two columns`);
    assert.ok(layout.links.every(link=>link.width>=44&&link.height>=44),`${width}px footer links need 44px tap targets`);
    assert.ok(layout.links.every(link=>link.textRows===1),`${width}px footer link text should not wrap: ${JSON.stringify(layout.links)}`);
    for(let i=1;i<layout.links.length;i++) {
     const previous=layout.links[i-1], current=layout.links[i];
     if(Math.abs(previous.top-current.top)<1) assert.ok(previous.left<current.left,'same-row links should follow DOM order left to right');
     else assert.ok(previous.top<current.top,'later DOM links should occupy later rows');
    }
   } else assert.notEqual(layout.navDisplay,'grid',`${width}px must retain the wider footer layout`);
   assert.notEqual(await page.locator('.site-header nav').evaluate(element=>getComputedStyle(element).display),'grid','footer styling must not change top navigation');
  }

  await page.setViewportSize({width:390,height:900});
  await nav.locator('a[href="#projects"]').evaluate(link=>link.hidden=true);
  await nav.evaluate(element=>{const link=document.createElement('a');link.href='#tools';link.textContent='Tools';element.append(link);});
  assert.deepEqual(await nav.locator('a').evaluateAll(links=>links.filter(link=>getComputedStyle(link).display!=='none').map(link=>link.getAttribute('href'))),['#writing','#experience','#achievements','#contact','#tools']);
  const first=nav.locator('a[href="#writing"]');
  await first.hover();
  assert.equal(await first.evaluate(link=>getComputedStyle(link).backgroundSize),'100% 1px','hover should sweep the footer link');
  await page.mouse.move(0,0); await first.focus(); await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('href')),'#experience','keyboard focus should follow visible DOM order');
  assert.equal(await nav.locator('a[href="#experience"]').evaluate(link=>getComputedStyle(link).backgroundSize),'100% 1px','keyboard focus should sweep the footer link');
 } finally {if(browser) await browser.close(); await fixture.dispose();}
});
