// 可选回归，需 Playwright 和本机 Chrome。使用临时浏览器上下文，不读写用户项目。
const pw=require("playwright"),path=require("path"),fs=require('fs'),{pathToFileURL}=require("url"),dir=__dirname;
(async()=>{
 const browser=await pw.chromium.launch({channel:process.env.HOLO_BROWSER||'chrome',headless:true});
 try{
 const p=await browser.newPage({viewport:{width:1440,height:920},acceptDownloads:true});
 const errors=[];p.on('pageerror',e=>{console.error(e);errors.push(e.message)});p.on('console',e=>{if(e.type()==='error')console.log(e.text())});
 const load=async(file='HoloLab.html')=>p.goto(pathToFileURL(path.resolve(dir,file)).href);

 const doIt=async a=>p.locator('[data-do="'+a+'"]:visible').first().click({timeout:3000});
 const edit=async(k,v)=>{let t=p.locator('[data-field="'+k+'"]:visible').first();await t.fill(String(v));await t.blur()};
 const assert=require('node:assert/strict');
 await load();
 p.setDefaultTimeout(4000);
const form=async(name,value)=>p.locator('#popup [name="'+name+'"]').fill(String(value));
const apply=async()=>{await p.locator('#popup .primary').click();assert.equal(await p.locator('#popup').isVisible(),false,'dialog failed '+await p.locator('#popup').innerText())};
const metric=async()=>p.locator('#overview').innerText();
const dl=async a=>{const [x]=await Promise.all([p.waitForEvent('download'),doIt(a)]);return fs.readFileSync(await x.path())};
const clean=async()=>{await doIt('project');await doIt('template')};
assert.match(await metric(),/173.80/);
await doIt('project');await doIt('poses');
const poses=(await dl('poseDownload')).toString();
assert.match(poses,/yaw_deg/);
await form('positions',poses.replace('M1,mirror,1050,625,100,35,','M1,mirror,1050,625,100,35.1,'));
await apply();assert.match(await metric(),/7.87/);await doIt('undo');
await doIt('sec:process');await doIt('rates');await form('rows','0,5\n100,5');await apply();
assert.match(await metric(),/0.0nm/);
await doIt('undo');await doIt('sec:props');assert.match(await metric(),/174.2nm/);
console.log('PASS measured poses CSV, development table, reversible import');
await edit('yaw',35.1);assert.match(await metric(),/7.87/);
await doIt('undo');assert.match(await metric(),/15.40/);await doIt('redo');assert.match(await metric(),/7.87/);
await doIt('aim');await apply();assert.match(await metric(),/15.40/);
await edit('yaw',35.5);assert.match(await metric(),/0.00mJ/);
await doIt('undo');
await doIt('curve');await form('rows','300,0.75\n350,0.85');await apply();
assert.match(await metric(),/12.32/);
await doIt('stash');await form('name','Test optic');await apply();
await doIt('use:0');await doIt('remove');await doIt('undo');await doIt('redo');
const file=await dl('save'),project=JSON.parse(file);
assert.equal(project.library[0].name,'Test optic');assert.equal(project.scene.items.length,9);
await clean();assert.match(await metric(),/15.40/);
await p.locator('#openProject').setInputFiles({name:'reload.json',mimeType:'application/json',buffer:file});
await p.waitForFunction(()=>document.querySelector('#overview').textContent.includes('12.32'));
await p.locator('#openProject').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{"version":3}')});
await p.waitForTimeout(60);assert.match(await metric(),/12.32/);
console.log('PASS pose, aim, undo/redo, spectral interpolation, library, project reload, invalid input rejection');
await clean();await doIt('sec:process');await edit('time',35);assert.match(await metric(),/7.70/);await doIt('calibrate');await form('measured',240);
await p.locator('#popup [name=zero]').check();await apply();assert.match(await metric(),/8.40/);
await doIt('run');await doIt('result:surface');await doIt('export');
const png=await dl('png');assert.equal(png.toString('ascii',1,4),'PNG');
await doIt('export');assert.equal((await dl('csv:profile')).toString().split('\n').length,402);
await doIt('result:path');await doIt('export');assert.equal((await dl('csv:path')).toString().split('\n').length,12);
await doIt('result:field');await doIt('export');assert.equal((await dl('csv:field')).toString().split('\n').length,52532);
console.log('PASS exposure, calibration, shape, PNG and all CSV exports');
await doIt('tab:bench');await clean();
await doIt('mode:side');await doIt('mode:3d');await doIt('mode:top');
const dragBy=async (id,dx,dy)=>{
 const box=await p.locator('#flat [data-item="'+id+'"] circle').first().boundingBox();let x=box.x+box.width/2,y=box.y+box.height/2;
 await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+dx,y+dy,{steps:5});await p.mouse.up();
};
await dragBy('M1',35,48);
assert.ok(!(await metric()).includes('15.40'));await doIt('undo');assert.match(await metric(),/15.40/);
await doIt('relative');await form('x',125);await apply();assert.match(await metric(),/15.40/);
await doIt('project');await doIt('new');await doIt('lib:parts');
await doIt('add:laser');await doIt('add:detector');await doIt('path');assert.equal(await p.locator('#anaContent table').count()>=2,true);
await doIt('tab:bench');await doIt('settings');await form('width',1400);await apply();
await doIt('custom');await form('name','Generic lens');await p.locator('select[name=type]').selectOption('lens');await apply();
await edit('focus',-75);await doIt('duplicate');
await p.locator('[data-do="add:splitter"]').dragTo(p.locator('#flat'));
let doc=JSON.parse(await dl('save'));assert.equal(doc.scene.items.length,5);assert.equal(doc.scene.items.at(-1).type,'splitter');
console.log('PASS 3D, dragging, relative position, free assembly, custom lens, duplicate, detector');
await doIt('tab:legacy');await p.locator('#examples').selectOption('ideal');assert.match(await p.locator('#figures').innerText(),/180.00/);
for(const preset of ['trace','ideal','zero','blind','swap','noecho']){
 await p.locator('#examples').selectOption(preset);
 for(const v of ['field','compare','surface','path','report']){
   await p.locator('[data-view="'+v+'"]').click();
   assert.equal(await p.locator('#view').isVisible(),true);
   assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('[id]')].map(e=>e.id).filter((id,i,a)=>a.indexOf(id)!==i)),[]);
 }
}
await doIt('tab:bench');assert.equal(JSON.parse(await dl('save')).scene.items.length,5);
console.log('PASS separate V2 experiment');
await load('index.html');assert.match(await metric(),/173.80/);
await p.setViewportSize({width:390,height:844});await p.waitForTimeout(200);
assert.ok(await p.evaluate(()=>document.body.scrollWidth<=window.innerWidth));
console.log('PASS source entry and mobile width');
assert.deepEqual(errors,[])}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
