// node wave.test.js  无第三方依赖。独立复矢量叠加校验面包板的逐行快速算法。
'use strict';
const assert=require('node:assert/strict');
require('./model.js');
const H=globalThis.Holo, D=Math.PI/180;
function near(a,b,msg,tol=2e-10){
 assert.ok(Number.isFinite(a)&&Math.abs(a-b)<tol,msg+'  '+a+' != '+b);
}
function direct(s,x,z,y){
 const {p,arms}=s, k=2*Math.PI*p.npr/p.lambda;
 // 用实、虚两组三维分量分别累加四束平面波，不使用 row() 或 dkx/dky。
 const fields=arms.map((arm,i)=>{
  const v=[0,0,0,0,0,0];
  for(const echo of [false,true]){
   const K=echo?arm.kr:arm.K,E=echo?arm.r:arm.pol;
   const path=(p.height+(echo?z:-z))/Math.abs(K[2]);
   const a=arm.amp*Math.exp(-p.absorb*path/2000);
   const u=k*(K[0]*x+K[1]*y+K[2]*z)+(i===0?1:-1)*p.phase*D/2;
   for(let j=0;j<3;j++){
    v[j]+=E[j]*a*Math.cos(u);
    v[j+3]+=E[j]*a*Math.sin(u);
   }
  }
  return v;
 });
 const [a,b]=fields,total=a.map((v,i)=>v+b[i]),norm2=v=>H.dot(v,v);
 const I=p.coherence*norm2(total)+(1-p.coherence)*(norm2(a)+norm2(b));
 return {I,phase:Math.atan2(total[4],total[1])};
}

let worst=0;
for(const option of [{},{hwp:26,theta1:32.1,phase:-15,coherence:.8,absorb:1.6,stop:false},
                     {reflect:false,offset:4.1,balance:.84,alpha:31,power:37}]){
 const p={...H.defaults,...option},v2=H.solve(p),t=v2.t;
 const data={arms:t.ports.map((power,i)=>({power,angle:i?-t.theta:t.theta,beta:t.beta/D}))};
 const v3=H.solveBench(p,data),ref=H.process(v2),res=H.process(v3);
 for(const key of ['period','alpha','I0','dose','vis','M','zPeriod','ratio']){
  near(v3[key],v2[key],'V2 '+key);
 }
 for(let i=0;i<ref.I.length;i++)worst=Math.max(worst,Math.abs(ref.I[i]-res.I[i]));
 for(const key of ['depth','quartzDepth','peak'])near(res[key],ref[key],'V2 '+key);
}
assert.ok(worst<2e-10);
console.log('PASS  V2 equivalence: 3 × 131 × 401, max |ΔI| =',worst);

const input={arms:[{angle:28.4,elevation:3.2,beta:21,power:.53},
                   {angle:-39,elevation:-6,beta:-7,power:.27}],phase:44};
for(const coherence of [0,.48,1]){
 const p={...H.defaults,coherence,absorb:1.4,phase:17};
 const s=H.solveBench(p,input),f=H.process(s);
 near(s.p.phase,61,'accumulated phase'); near(p.phase,17,'immutable setup');
 near(s.period,p.lambda/(p.npr*Math.abs(s.arms[0].K[0]-s.arms[1].K[0])),'x period');
 for(const arm of s.arms){
  for(const {k,E,T} of arm.layers){
   near(Math.hypot(...k),1,'unit ray');
   near(H.dot(k,E),0,'transverse field');
   assert.ok(T>0&&T<=1+1e-12);
  }
  near(H.dot(arm.kr,arm.r),0,'transverse echo');
 }
 for(const i of [0,44,200,355,400]){
  for(const j of [0,28,65,110,130]){
   const x=f.xs[i],z=f.zs[j];
   near(s.intensity(x,z),f.I[i+j*f.n],'matrix vs point');
   for(const y of [0,76,221,360]){
    const expected=direct(s,x,z,y);
    near(s.intensity(x,z,y),expected.I,'oblique 4-wave intensity');
    near(Math.sin(s.phase(x,z,y)-expected.phase),0,'Ey phase');
    near(Math.cos(s.phase(x,z,y)-expected.phase),1,'Ey phase sign');
   }
  }
 }
 if(!coherence)near(s.intensity(0,230,80),s.intensity(45,230,121),'incoherent sum');
 else assert.ok(Math.abs(s.intensity(0,230,80)-s.intensity(0,230,230))>1);
}
console.log('PASS  Independent complex field: 300 points, absorption, coherence, phase, x/y/z tilt');

const p=H.defaults,miss={power:0,angle:170},live={power:.4};
for(const arms of [[miss,live],[live,miss],[miss,miss]]){
 const s=H.solveBench(p,{arms}),f=H.process(s);
 near(s.vis,0,'missing arm'); near(f.depth,0,'no lateral modulation');
 near(s.intensity(0,100),s.intensity(45,100,47),'single-arm uniformity');
 if(arms.includes(live))assert.ok(s.dose>0&&f.peak>0);
 else{near(s.dose,0,'dark dose'); near(f.peak,0,'dark field')}
}
const shutter=H.solveBench({...p,shutter:false},input);
near(shutter.dose,0,'closed shutter'); near(H.process(shutter).depth,0,'unexposed');
const normal=H.reflect([0,0,-1],[0,1,0],1.8,1.48);
near(normal.r[1],(1.8-1.48)/(1.8+1.48),'normal incidence');
assert.throws(()=>H.solveBench(p,{arms:[{...live,angle:100},live]}),/正向半空间/);
assert.throws(()=>H.solveBench(p,{arms:[{...live,elevation:70},live]}),/工作面/);
assert.throws(()=>H.solveBench(p,{arms:[{power:-1},live]}),/非负/);
assert.throws(()=>H.solveBench({...p,nsub:1},input),/全反射/);
console.log('PASS  Missing arms, dark field, shutter, normal incidence, extreme input validation');

const equal={arms:[live,live]},thick=H.solveBench({...p,height:6000},equal);
const field=H.process(thick);
assert.equal(H.process(H.solveBench(p,equal)).m,131);
assert.ok(field.m>131&&field.m<=1501&&field.m%2===1);
assert.ok(field.zs[1]<=thick.zPeriod/8);
near(field.zs.at(-1),6000,'thick resist top');
const absorbent=H.solveBench({...p,height:1000,absorb:100,reflect:false},equal);
assert.ok(H.process(absorbent).zs[1]<=1000*Math.abs(absorbent.arms[0].K[2])/(4*100));
const dense=H.solveBench({...p,height:10000,npr:5},{...equal,lambda:100});
near(dense.p.lambda,100,'beam source wavelength');
assert.throws(()=>H.process(dense),/1501/);
assert.equal(H.process(H.solveBench({...dense.p,reflect:false},equal)).m,131);
console.log('PASS  Adaptive depth sampling, upper bound, wavelength and absorption');
