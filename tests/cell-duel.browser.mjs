import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { mkdir, readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import { Duel, neighbors, territory } from '../src/lib/cell-duel/game.ts';
import config from '../astro.config.mjs';
import test from 'node:test';

const base = `${(config.base ?? '/').replace(/\/+$/, '')}/`;
const dist = path.resolve(process.env.CELL_DUEL_DIST || 'dist');
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.svg': 'image/svg+xml' };
const snapshot = page => page.locator('.duel-cell').evaluateAll(cells => cells.map(c => Math.max(0,['empty','blue','red'].indexOf(c.dataset.owner))));

test('Cell Duel browser behavior, accessibility, and responsive layouts', async t => {
  const server=http.createServer(async(req,res)=>{
    const url=new URL(req.url,'http://localhost');
    const relative=url.pathname.startsWith(base)?url.pathname.slice(base.length):'__missing__';
    let file=path.resolve(dist,relative);
    if(url.pathname.endsWith('/'))file=path.join(file,'index.html');
    try {
      if(!file.startsWith(dist+path.sep))throw new Error('outside build');
      const content=await readFile(file);res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(content);
    }catch{res.writeHead(404);res.end('Not found');}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const browser=await chromium.launch();
  t.after(async()=>{await browser.close();await new Promise(resolve=>server.close(resolve));});
  const context=await browser.newContext();
  const page=await context.newPage();
  page.setDefaultTimeout(10000);
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>{let seed=1;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);});
  const origin=`http://127.0.0.1:${server.address().port}`;
  await page.goto(origin+base);
  await page.getByRole('link',{name:'Cell Duel',exact:false}).click();
  assert.equal(new URL(page.url()).pathname,base+'projects/cell-duel/');
  await page.waitForSelector('[data-duel]:not([hidden])');
  await page.clock.install();
  await page.clock.pauseAt(new Date());
  const initialRed=await snapshot(page);
  const terrain=await page.locator('.duel-cell').evaluateAll(cells=>cells.map(c=>c.dataset.owner==='blocked'));
  const positions=[0,3,10];

  await t.test('free placement, obstacles, keyboard placement, three-cell budget, and clear',async()=>{
    assert.equal(await page.locator('[data-start]').isDisabled(),true);
    assert.equal(await page.locator('.duel-cell[tabindex="0"]').count(),1);
    assert.equal(await page.locator('.duel-cell[data-owner="blocked"]').count(),24);
    await page.locator('.duel-cell').first().focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Space');
    assert.equal(await page.locator('[data-remaining]').textContent(),'1');
    await page.keyboard.press('Space');
    assert.equal(await page.locator('[data-remaining]').textContent(),'2');
    await page.locator('[data-clear]').click();
    assert.deepEqual(await snapshot(page),initialRed);
    await page.locator('.duel-cell[data-owner="blocked"]').first().click({force:true});
    assert.match(await page.locator('[data-status]').textContent(),/Obstacles/);
    await page.locator('.duel-cell[data-owner="red"]').first().click({force:true});
    assert.match(await page.locator('[data-status]').textContent(),/Red starting cells/);
    assert.deepEqual(await snapshot(page),initialRed);
    for(const i of positions)await page.locator('.duel-cell').nth(i).click();
    await page.locator('.duel-cell').nth(26).click({force:true});
    assert.match(await page.locator('[data-status]').textContent(),/All 3/);
    assert.equal(await page.locator('[data-remaining]').textContent(),'0');
    assert.equal(await page.locator('[data-blue]').textContent(),'3');
    assert.equal(await page.locator('[data-neutral]').textContent(),'109');
    assert.equal(await page.locator('[data-blue-percent]').textContent(),'2.5%');
    assert.equal(await page.locator('[data-start]').isDisabled(),false);
    assert.ok(await page.locator('.duel-cell[data-owner="blocked"]').evaluateAll(cells=>cells.every(c=>getComputedStyle(c).backgroundImage.includes('linear-gradient'))));
    assert.ok(await page.locator('.duel-cell[data-owner="blue"]').evaluateAll(cells=>cells.every(c=>getComputedStyle(c).backgroundColor==='rgb(198, 211, 255)')));
    const widths=await page.locator('[data-territory-bar] span').evaluateAll(cells=>cells.map(c=>parseFloat(c.style.width)));
    assert.ok(Math.abs(widths.reduce((a,b)=>a+b,0)-100)<0.01);
  });

  await t.test('timing, expansion, capture highlights, exact retry, and hidden-tab pause',async()=>{
    const initial=await snapshot(page);
    const expected=new Duel({terrain,board:initial});expected.start();
    await page.locator('[data-start]').click();
    await page.locator('.duel-cell').first().click({force:true});
    assert.deepEqual(await snapshot(page),initial);
    await page.clock.runFor(1499);
    assert.equal(await page.locator('[data-generation]').textContent(),'0 / 40');
    await page.clock.runFor(1);expected.tick();
    assert.equal(await page.locator('[data-generation]').textContent(),'1 / 40');
    assert.deepEqual(await snapshot(page),expected.board);
    assert.ok(await page.locator('[data-change="claimed"]').count()>0);
    await page.emulateMedia({reducedMotion:'reduce'});
    assert.equal(await page.locator('[data-change="claimed"]').first().evaluate(c=>getComputedStyle(c).animationName),'none');
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.locator('[data-pause]').click();
    await page.clock.runFor(3000);
    assert.equal(await page.locator('[data-generation]').textContent(),'1 / 40');
    await page.locator('[data-step]').click();expected.tick();
    assert.equal(await page.locator('[data-generation]').textContent(),'2 / 40');
    await page.locator('[data-speed]').selectOption('4');
    await page.locator('[data-pause]').click();
    await page.clock.runFor(375);expected.tick();
    assert.deepEqual(await snapshot(page),expected.board);
    await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});
    await page.clock.runFor(1000);
    assert.equal(await page.locator('[data-duel]').getAttribute('data-phase'),'paused');
    assert.equal(await page.locator('[data-generation]').textContent(),'3 / 40');
    await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'));});
    assert.equal(await page.locator('[data-duel]').getAttribute('data-phase'),'paused');
    await page.locator('[data-retry]').click();expected.retry();
    assert.deepEqual(await snapshot(page),initial);
    assert.deepEqual(await page.locator('.duel-cell').evaluateAll(cells=>cells.map(c=>c.dataset.owner==='blocked')),terrain);
    assert.equal(await page.locator('[data-generation]').textContent(),'0 / 40');
    await page.locator('[data-start]').click();expected.start();
    let sawCapture=false;
    while(!expected.result) {
      expected.tick();await page.clock.runFor(375);
      assert.deepEqual(await snapshot(page),expected.board);
      if(await page.locator('[data-change="captured"]').count())sawCapture=true;
    }
    assert.ok(sawCapture,'fixture must exercise a visible capture');
    assert.equal(await page.locator('[data-duel]').getAttribute('data-phase'),'finished');
    assert.equal(await page.locator('[data-generation]').textContent(),`${expected.generation} / 40`);
    const counts=territory(expected.board,terrain);
    const result=await page.locator('[data-result]').textContent();
    assert.ok(result.includes(`Blue: ${counts.blue}`));assert.ok(result.includes(`Red: ${counts.red}`));
    assert.match(result,/borders have settled/);
    await page.clock.runFor(20000);assert.deepEqual(await snapshot(page),expected.board);
    await mkdir('.cache/cell-duel-browser',{recursive:true});
    await page.screenshot({path:'.cache/cell-duel-browser/finished.png',fullPage:true});
    await page.locator('[data-new]').click();
    assert.equal(await page.locator('[data-remaining]').textContent(),'3');
    assert.equal(await page.locator('[data-neutral]').textContent(),'112');
    assert.notDeepEqual(await page.locator('.duel-cell').evaluateAll(cells=>cells.map(c=>c.dataset.owner==='blocked')),terrain);
    assert.notDeepEqual(await snapshot(page),initialRed);
  });

  await t.test('map options reset placement, lock during play, and survive retry and new map',async()=>{
    for(const obstacles of [false,true])for(const wrap of [false,true]) {
      await page.locator('.duel-cell').first().click();
      await page.locator('[data-obstacles]').setChecked(obstacles);
      await page.locator('input[data-wrap]').setChecked(wrap);
      // New map applies the currently selected options even when they did not change.
      await page.locator('[data-new]').click();
      assert.equal(await page.locator('[data-remaining]').textContent(),'3');
      assert.equal(await page.locator('[data-playable]').textContent(),obstacles?'120':'144');
      assert.equal(await page.locator('[data-neutral]').textContent(),obstacles?'112':'136');
      assert.equal(await page.locator('.duel-cell[data-owner="blocked"]').count(),obstacles?24:0);
      assert.equal(await page.locator('[data-duel]').getAttribute('data-wrap'),String(wrap));
      assert.match(await page.locator('[data-topology]').textContent(),wrap?/edges connect/:/cannot spread/);
      await page.locator('.duel-cell').first().focus();
      await page.keyboard.press('ArrowLeft');
      assert.equal(await page.evaluate(()=>document.activeElement.dataset.index),wrap?'11':'0');
      await page.keyboard.press('ArrowUp');
      assert.equal(await page.evaluate(()=>document.activeElement.dataset.index),wrap?'143':'0');
      for(const i of [0,1,2])await page.locator('.duel-cell').nth(i).click();
      const initial=await snapshot(page);
      const terrain=await page.locator('.duel-cell').evaluateAll(cells=>cells.map(c=>c.dataset.owner==='blocked'));
      const expected=new Duel({terrain,board:initial,wrap});assert.ok(expected.start());
      await page.locator('[data-start]').click();
      assert.equal(await page.locator('[data-obstacles]').isDisabled(),true);
      assert.equal(await page.locator('input[data-wrap]').isDisabled(),true);
      await page.clock.runFor(375);expected.tick();
      assert.deepEqual(await snapshot(page),expected.board);
      while(!expected.result)expected.tick();
      await page.clock.runFor(20000);
      assert.deepEqual(await snapshot(page),expected.board);
      await page.locator('[data-retry]').click();
      assert.deepEqual(await snapshot(page),initial);
      assert.deepEqual(await page.locator('.duel-cell').evaluateAll(cells=>cells.map(c=>c.dataset.owner==='blocked')),terrain);
      assert.equal(await page.locator('[data-obstacles]').isChecked(),obstacles);
      assert.equal(await page.locator('input[data-wrap]').isChecked(),wrap);
      assert.equal(await page.locator('input[data-wrap]').isDisabled(),false);
      await page.locator('[data-new]').click();
    }
    // Changing an option immediately clears an existing placement.
    await page.locator('.duel-cell').first().click();
    await page.locator('[data-obstacles]').uncheck();
    assert.equal(await page.locator('[data-blue]').textContent(),'0');
    assert.equal(await page.locator('[data-playable]').textContent(),'144');
    await page.locator('.duel-cell').first().click();
    await page.locator('input[data-wrap]').uncheck();
    assert.equal(await page.locator('[data-blue]').textContent(),'0');
  });

  await t.test('larger maps fit the available width, simulate, retain settings, and support keyboard focus', async () => {
    for (const size of [18, 24]) {
      await page.locator('.duel-cell').first().click();
      await page.locator('[data-size]').selectOption(String(size));
      assert.equal(await page.locator('.duel-cell').count(), size * size);
      assert.equal(await page.locator('[data-blue]').textContent(), '0');
      assert.equal(await page.locator('[data-playable]').textContent(), String(size * size));
      await page.locator('[data-obstacles]').check();
      await page.locator('input[data-wrap]').check();
      assert.equal(await page.locator('.duel-cell[data-owner="blocked"]').count(), size * size / 6);
      assert.equal(await page.locator('[data-playable]').textContent(), String(size * size * 5 / 6));
      for (const width of [390, 320, 1440]) {
        await page.setViewportSize({ width, height: 950 });
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
        await page.locator('.duel-cell').first().focus();
        await page.keyboard.press('ArrowLeft');
        await page.keyboard.press('ArrowUp');
        assert.equal(await page.evaluate(() => document.activeElement.dataset.index), String(size * size - 1));
        await page.locator('[data-grid]').scrollIntoViewIfNeeded();
        const geometry = await page.locator('[data-grid]').evaluate(grid => {
          const bounds = grid.getBoundingClientRect();
          return {
            fits: grid.scrollWidth <= grid.clientWidth + 1 && grid.scrollHeight <= grid.clientHeight + 1,
            fillsWidth: Math.abs(bounds.width - grid.parentElement.getBoundingClientRect().width) < 1,
            cells: [...grid.querySelectorAll('.duel-cell')].map(cell => {
              const r = cell.getBoundingClientRect();
              return {
                inside: r.left >= bounds.left && r.right <= bounds.right && r.top >= bounds.top && r.bottom <= bounds.bottom,
                hit: document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('[data-index]')?.getAttribute('data-index'),
              };
            }),
          };
        });
        assert.ok(geometry.fits, 'the entire board fits without internal scrolling');
        assert.ok(geometry.fillsWidth, 'the board adapts to the available width');
        geometry.cells.forEach((cell, i) => {
          assert.ok(cell.inside, 'every hexagon is inside the board');
          assert.equal(cell.hit, String(i), 'every hexagon stays visible and clickable');
        });
        await page.screenshot({path: `.cache/cell-duel-browser/size-${size}-${width}.png`, fullPage: true});
        await page.keyboard.press('ArrowRight');
        await page.keyboard.press('ArrowDown');
      }
      for (const i of [0, size * (size - 1), size * (size - 1) + 1]) await page.locator('.duel-cell').nth(i).click();
      const initial = await snapshot(page);
      const terrain = await page.locator('.duel-cell').evaluateAll(cells => cells.map(c => c.dataset.owner === 'blocked'));
      const expected = new Duel({ terrain, board: initial, wrap: true, size });
      assert.ok(expected.start());
      await page.locator('[data-start]').click();
      assert.equal(await page.locator('[data-size]').isDisabled(), true);
      await page.clock.runFor(375); expected.tick();
      assert.deepEqual(await snapshot(page), expected.board);
      while (!expected.result) expected.tick();
      await page.clock.runFor(16000);
      assert.deepEqual(await snapshot(page), expected.board);
      await page.locator('[data-retry]').click();
      assert.deepEqual(await snapshot(page), initial);
      assert.equal(await page.locator('[data-size]').inputValue(), String(size));
      assert.equal(await page.locator('[data-size]').isDisabled(), false);
      await page.locator('[data-new]').click();
      assert.equal(await page.locator('.duel-cell').count(), size * size);
      assert.equal(await page.locator('[data-blue]').textContent(), '0');
      await page.locator('[data-obstacles]').uncheck();
      await page.locator('input[data-wrap]').uncheck();
    }
    await page.locator('[data-size]').selectOption('12');
    assert.equal(await page.locator('.duel-cell').count(), 144);
  });

  await t.test('desktop/mobile layout, accessibility, and no-JavaScript fallback',async()=>{
    await page.clock.resume();
    await mkdir('.cache/cell-duel-browser',{recursive:true});
    for(const width of [1440,390,320]) {
      await page.setViewportSize({width,height:950});
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      await page.locator('[data-grid]').scrollIntoViewIfNeeded();
      const geometry=await page.locator('.duel-cell').evaluateAll(cells=>cells.map(c=>{
        const r=c.getBoundingClientRect();
        const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
        return {x:r.x+r.width/2,y:r.y+r.height/2,hit:hit?.closest('[data-index]')?.getAttribute('data-index'),shape:getComputedStyle(c).clipPath};
      }));
      geometry.forEach((cell,i)=>{assert.equal(cell.hit,String(i),'hex center must hit its own cell');assert.ok(cell.shape.startsWith('polygon('));});
      for(const i of [52,64]) {
        const distances=neighbors(i).map(j=>Math.hypot(geometry[i].x-geometry[j].x,geometry[i].y-geometry[j].y));
        assert.ok(Math.max(...distances)/Math.min(...distances)<1.03,'six neighbors must be equally spaced visually');
      }
      const violations=(await new AxeBuilder({page}).analyze()).violations;
      assert.deepEqual(violations.map(v=>`${v.id}: ${v.description}`),[]);
      await page.screenshot({path:`.cache/cell-duel-browser/${width}.png`,fullPage:true});
    }
    const noJS=await browser.newContext({javaScriptEnabled:false});
    const fallback=await noJS.newPage();await fallback.goto(origin+base+'projects/cell-duel/');
    assert.equal(await fallback.locator('noscript .empty-state').isVisible(),true);
    await noJS.close();
    assert.deepEqual(errors,[]);
  });
});
