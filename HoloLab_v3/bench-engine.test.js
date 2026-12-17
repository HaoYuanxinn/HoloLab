// 运行 node bench-engine.test.js。仅依赖 Node.js 内置模块，不启动浏览器。
'use strict';
const assert=require('node:assert/strict');
require('./model.js');
require('./bench-engine.js');
require('./project.js');
const B=globalThis.BenchEngine, H=globalThis.Holo, P=globalThis.Project, p=H.defaults;
const scene=B.template(), first=JSON.stringify(scene), base=B.trace(scene,p);
const modified=(id,changes)=>{
  const s=JSON.parse(first);
  Object.assign(s.items.find(o=>o.id===id),changes);
  return B.trace(s,p);
};
const near=(a,b,tol=1e-9)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<tol,a+' ≠ '+b);
const path=(t,arm)=>t.segments.filter(q=>q.arm===arm).map(q=>q.toId);
const bench=(...items)=>B.trace({width:1200,height:750,items,phaseRef:0},p);
const beam=(t,j)=>t.input.arms[j];
const results=t=>{
  const s=H.solveBench({...p,shutter:t.input.shutter,lambda:t.input.lambda},t.input);
  return {dose:s.dose,period:s.period,vis:s.vis,depth:H.process(s).depth};
};

assert.equal(JSON.stringify(scene),first,'追迹不可改变用户设计');
assert.deepEqual(base.warnings,[]);
assert.deepEqual(path(base,'main'),['W1','F1','C1','A1']);
assert.deepEqual(path(base,'upper'),['M1','M2','LM','S1']);
assert.deepEqual(path(base,'lower'),['M1','M2','S1']);
const original=H.solve(p);
for(const j of [0,1]) {
  near(beam(base,j).power,original.t.ports[j],2e-9);
  near(beam(base,j).angle,j?-30.75:30.75);
  near(beam(base,j).elevation,0);
  near(beam(base,j).offset,0);
  near(beam(base,j).beta,0);
}
near(base.input.opd,p.gap*Math.tan(30.75*Math.PI/180));
near(base.input.phase,0);
const reference=results(base);
near(reference.period,original.period);
near(reference.dose,15.4,2e-8);
near(reference.depth,H.process(original).depth,1e-5);
assert.deepEqual(B.trace({...scene,items:[...scene.items].reverse()},p),base);
console.log('PASS  Template geometry, V2 coupling, optical path, order independence');

const tilted=modified('M1',{yaw:35.1}), after=results(tilted);
near(beam(tilted,0).angle,30.55);
assert.ok(beam(tilted,1).offset>2);
assert.ok(after.period>reference.period && after.dose<reference.dose && after.depth<reference.depth);
const nonPlanar=modified('M1',{pitch:0.1});
assert.ok(beam(nonPlanar,0).elevation<-.1);
assert.ok(beam(nonPlanar,0).point[2]<99);
const lm=scene.items.find(o=>o.id==='LM');
const delta=1e-5, shifted=modified('LM',{y:lm.y+delta});
near(shifted.input.phase,-2*delta*Math.sin(30.75*Math.PI/180)*1e6/p.lambda*360,1e-5);
near(beam(shifted,0).offset,2*delta);
const refScene=JSON.parse(first);
refScene.items.find(o=>o.id==='LM').y+=delta;
refScene.phaseRef=shifted.input.opd;
near(B.trace(refScene,p).input.phase,0);
const defocus=modified('C1',{x:810});
assert.ok(Math.abs(beam(defocus,0).angle+beam(defocus,1).angle)>0.01);
console.log('PASS  Yaw, pitch, 10 nm mirror translation, phase zeroing, collimation error');

const single=modified('LM',{enabled:false}), dark=modified('M1',{yaw:35.5});
near(beam(single,0).power,0);
near(beam(single,1).power,beam(base,1).power);
near(results(single).depth,0);
for(const t of [dark,modified('L1',{enabled:false}),modified('F1',{enabled:false}),
                modified('M1',{z:200}),modified('C1',{enabled:false})]) {
  near(results(t).dose,0);
  near(results(t).depth,0);
  assert.ok(t.warnings.length);
  assert.equal(t.input.opd,null);
}
const closed=modified('W1',{params:{plate:true,shutter:false,hwp:30}});
near(beam(closed,0).beta,30);
near(beam(closed,0).power,beam(base,0).power);
near(results(closed).dose,0);
const loss=modified('LM',{params:{reflectivity:0.7}});
near(beam(loss,0).power,beam(base,0).power*0.7);
near(beam(loss,1).power,beam(base,1).power);
assert.equal(modified('S1',{enabled:false}).input,null);
console.log('PASS  Lost beams, single arm, disabled sample, shutter and reflectivity');

// 转动接收端，使两个孔的光同时从同一侧照到棱镜。不能让较弱的一束
// 进入另一主面的求解流程，也不应产生虚假的条纹或槽深。
for(const yaw of [140,220]) {
  const oneSide=modified('S1',{yaw}), live=yaw===140?1:0;
  assert.equal(oneSide.hits.filter(h=>h.id==='S1').length,2);
  near(beam(oneSide,live).power,beam(base,0).power);
  near(beam(oneSide,1-live).power,0);
  assert.equal(oneSide.input.opd,null);
  assert.ok(oneSide.warnings.some(w=>w.includes('同侧')));
  assert.ok(oneSide.warnings.some(w=>w.includes('单臂')));
  const exposed=results(oneSide);
  assert.ok(exposed.dose>0);
  near(exposed.vis,0);
  near(exposed.depth,0);
}
const free=B.create('laser','free',100,200);
const sample={...B.create('sample','target',300,200),yaw:0.1};
const direct=bench(free,sample);
assert.ok(direct.warnings.some(w=>w.includes('实测辐照度校准')));
const firstSplit={...B.create('splitter','B1',200,200),yaw:-89.9,params:{reflectivity:0.01}};
const secondSplit={...B.create('splitter','B2',250,200),yaw:89.9,params:{reflectivity:0.3}};
const three=bench(free,firstSplit,secondSplit,sample);
const sorted=three.hits.filter(h=>h.id===sample.id).sort((a,b)=>b.centerPower-a.centerPower);
assert.equal(sorted.length,3);
// 最强两束从同一侧照射；第三束到达另一面，仍应生效。
near(beam(three,0).power,sorted[0].centerPower);
near(beam(three,1).power,sorted[2].centerPower);
assert.ok(beam(three,1).angle<0 && beam(three,0).angle>0);
console.log('PASS  Prism ports: same-side beams, weaker third beam from opposite side, calibration notice');

const src=B.create('laser','source',25,250), lens=B.create('lens','lens',125,250);
const obj=B.create('splitter','split',225,250), dst=B.create('detector','direct',325,250);
const via={...B.create('detector','via',225,150),yaw:-90};
obj.params.reflectivity=.33;
const split=bench(dst,obj,via,src);
near(split.hits.find(h=>h.id==='via').power,src.params.power*.33);
near(split.hits.find(h=>h.id==='direct').power,src.params.power*.67);
const dst3D={...via,z:150};
const adjust=B.aim({items:[src,obj,dst3D]},src.id,obj.id,dst3D.id);
const elevated=bench({...obj,...adjust},src,dst3D);
near(elevated.hits.at(-1).offset,0);
near(elevated.hits.at(-1).path,200+Math.hypot(50,100));
assert.throws(()=>B.aim({items:[src,obj,dst]},src.id,obj.id,dst.id));
const focused=bench(src,lens,{...dst,x:225});
near(focused.hits.at(-1).radius,p.lambda*1e-6*lens.params.focus/(Math.PI*p.waist));
const hole={...B.create('aperture','hole',125,250),diameter:1};
const clipped=bench(hole,dst,src), w=clipped.hits[0].radius;
near(clipped.hits.at(-1).power,p.power*(1-Math.exp(-.5/(w*w))));
const tiny=bench(src,{...lens,diameter:0.2},dst);
near(tiny.hits.at(-1).power,p.power*(1-Math.exp(-.02/(w*w))));
assert.ok(tiny.warnings.some(w=>w.includes('口径限制')));
const noFocus=bench(src,{...lens,params:{focus:0}},dst);
assert.ok(noFocus.warnings.some(w=>w.includes('焦距不能为零')));
assert.equal(noFocus.hits.length,1);
const cavity=bench(src,{...B.create('mirror','m1',15,250),yaw:0},
                       {...B.create('mirror','m2',125,250),yaw:0});
assert.ok(cavity.segments.length<70 && cavity.warnings.length);
console.log('PASS  Free assembly, splitter power conservation, 3D alignment, beam waist, iris and cavity limit');

const project=P.fresh();
project.scene.items=Object.keys(P.types).map((type,j)=>B.create(type,type,100+j*50,125));
P.validate(project);
const restored=P.validate(JSON.parse(JSON.stringify(P.fresh())));
near(P.compute(restored).S.dose,reference.dose);
console.log('PASS  All component defaults satisfy the project schema and the template survives JSON');
