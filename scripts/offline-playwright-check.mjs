#!/usr/bin/env node
/** Integration smoke test for an already generated portable, offline file.
 * Run using installed Chromium, or pass CHROMIUM_PATH to choose another build.
 * This tests the file from a clean browser context, not the hosted site.
 */
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { strict as assert } from 'node:assert';

if (!process.argv[2]) throw new Error('usage: node scripts/offline-playwright-check.mjs <Steel Horizon Offline.html>');
const executablePath = process.env.CHROMIUM_PATH || '/usr/bin/chromium';
const browser = await chromium.launch({executablePath, headless: true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const requests=[],errors=[];
try {
  const context=await browser.newContext({viewport:{width:1280,height:800}});
  // Fail closed for any HTTP transport, even to a local server.
  await context.route(/^(?:https?|wss?):/,r=>r.abort('internetdisconnected'));
  const start = pathToFileURL(resolve(process.argv[2])).href;
  const page=await context.newPage();
  page.on('request', r=>requests.push(r.url()));
  page.on('pageerror', e=>errors.push(e.message));
  await page.goto(start);
  if (await page.locator("#sh-title-enter").count()) await page.locator("#sh-title-enter").click();
  await page.getByRole('button',{name:/offline|离线|单人/i}).first().waitFor({timeout:20000});
  assert.equal(await page.locator('#b-online').isVisible(),false);
  await page.locator('#b-offline').click();
  await page.locator('#go').click();
  await page.locator('#spawn').waitFor({timeout:30000});
  // Exercise the file through to the local 3D scene, not just the gallery.
  await page.locator('#spawn').click();
  await page.waitForFunction(()=>window.app?.game?.alive,undefined,{timeout:30000});
  assert.equal(await page.evaluate(()=>window.app.transport.local),true);
  const assetFailures=requests.filter(u=>u!==start&&!u.startsWith('data:')&&!u.startsWith('blob:'));
  assert.deepEqual(assetFailures,[]);
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({offlineMenu:true,local3DScene:true,externalRequests:assetFailures.length,noPageErrors:true}));
} finally {
  await browser.close();
}
