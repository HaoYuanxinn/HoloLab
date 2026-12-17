/* 三维台面。长度 mm、功率 mW、角度 °。角度指面法线；光源和接收端使用正向光轴。
 * 追踪光束中心与标量高斯包络，双孔平面做面积积分。棱镜后的场由 Holo 求解。
 * 所有求交都基于当前几何，不使用模板中的器件顺序来替代实际命中。 */
(function (G) {
'use strict';
const H = G.Holo, D = Math.PI / 180, EPS = 1e-7;
const {cos,sin,atan2,hypot,abs,sqrt,exp,min,max,PI} = Math;
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const mag = a => hypot(...a);
const scale = (a,s) => a.map(x => x*s);
const shift = (a,b,s=1) => a.map((x,i) => x+s*b[i]);
const sub = (a,b) => shift(a,b,-1);
const unit = a => scale(a,1/mag(a));
const pos = o => [o.x,o.y,o.z];
const wrap = a => ((a+180)%360+360)%360-180;
const mirrorDir = (d,n) => unit(shift(d,n,-2*dot(d,n)));
function basis(o) {
  const a = o.yaw*D, b = o.pitch*D, r = o.roll*D;
  const n = [cos(a)*cos(b),sin(a)*cos(b),sin(b)];
  const l = [-sin(a),cos(a),0], z = [-cos(a)*sin(b),-sin(a)*sin(b),cos(b)];
  return {n, left:shift(scale(l,cos(r)),z,sin(r)), up:shift(scale(z,cos(r)),l,-sin(r))};
}
function normal(o) { return basis(o).n; }
function aim(scene,fromId,mirrorId,toId) {
  const [a,b,c] = [fromId,mirrorId,toId].map(id => scene.items.find(o=>o.id===id));
  if(!a || !b || !c || !['mirror','splitter'].includes(b.type)) throw Error('请先选择入射元件、反射面和目标。');
  const i = sub(pos(b),pos(a)), t = sub(pos(c),pos(b));
  if(min(mag(i),mag(t))<EPS) throw Error('入射点、镜心和目标点应分开。');
  let n = sub(unit(i),unit(t));
  if(mag(n)<EPS) throw Error('出入方向相同，无法确定唯一反射面。');
  if(dot(n,normal(b))<0) n=scale(n,-1);
  return {yaw:atan2(n[1],n[0])/D,pitch:atan2(n[2],hypot(n[0],n[1]))/D};
}
// 仅为模板的默认值，独立实例不共享参数对象。
const kinds = {
  laser:['激光器',25.4,'lambda power waist'],
  hwp:['半波片与快门',25.4,'hwp plate shutter'],
  filter:['空间滤波器',25.4,'pin filter spot'],
  collimator:['准直透镜',75,'focus diam'],
  mask:['双孔光阑',75,'stop gap size stray'],
  mirror:['平面反射镜',50.8,'',{reflectivity:1}],
  splitter:['分光镜',50.8,'',{reflectivity:0.5}],
  lens:['薄透镜',50.8,'',{focus:100}],
  aperture:['圆孔光阑',10,''],
  detector:['探测器',25.4,''],
  sample:['棱镜与曝光面',15,'phi nx ny npri nliq npr nsub reflect height absorb']
};
function create(type,id,x,y) {
  if(!Object.hasOwn(kinds,type)) throw Error('未知元件类型');
  const [name,diameter,keys,extra] = kinds[type], params = {...extra};
  if(keys) for(const k of keys.split(' ')) params[k]=H.defaults[k];
  return {id,type,name,x,y,z:100,yaw:['mirror','splitter'].includes(type)?45:0,
    pitch:0,roll:0,diameter,enabled:true,params};
}
function template() {
  // 示范安装坐标，并非论文实测值。f = 500，第二折转后主轴方位 −149.25°。
  const items=[], scene={width:1200,height:750,pitch:25,items,phaseRef:0};
  const add = (type,id,x,y,patch) => items.push({...create(type,id,x,y),...patch});
  add('laser','L1',75,625,{name:'氦镉激光器'});
  add('hwp','W1',200,625);
  add('filter','F1',300,625);
  add('collimator','C1',800,625);
  add('mask','A1',925,625);
  const mx = 1050-350*Math.tan(20*D), my=275;
  add('mirror','M1',1050,625,{name:'调节镜 M1',yaw:35,diameter:75});
  add('mirror','M2',mx,my,{name:'调节镜 M2',yaw:-39.625,diameter:120});
  const s=sin(30.75*D), c=cos(30.75*D), h=H.defaults.gap/2;
  // 直射束偏离主轴 −h。将其终点对洛埃镜取镜像，必在另一束的延长线上。
  const x=mx-345*c-h*s, y=my-345*s+h*c;
  add('mirror','LM',x+h/s,y-h/c,{name:'洛埃镜',yaw:90,diameter:25.4});
  add('sample','S1',x,y,{yaw:180});
  scene.phaseRef=trace(scene,H.defaults).input.opd ?? 0;
  return scene;
}
// q 的实部是到束腰的有符号距离，虚部为瑞利长度。λ 由 nm 换算为 mm。
const waist = (w,lambda) => [0,PI*w*w*1e6/lambda];
function radius([x,y],lambda) { return hypot(x,y)*sqrt(lambda*1e-6/(PI*y)); }
function thinLens([x,y],f) {
  const denom=(f-x)**2+y*y;
  return [f*(x*(f-x)-y*y)/denom,f*f*y/denom];
}
// 居中圆孔有解析解。偏心时在束斑平面沿高斯分布积分圆内所占的方位角。
function apertureFraction(w,r,off) {
  if(off<EPS) return -Math.expm1(-2*(r/w)**2);
  if(off>=r+5*w) return 0;
  if(r>=off+5*w) return 1;
  const a=abs(r-off), b=min(r+off,5*w);
  let v=off<r ? -Math.expm1(-2*(a/w)**2) : 0;
  for(let i=0;i<64;i++) {
    const d=a+(b-a)*(i+0.5)/64;
    const c=(d*d+off*off-r*r)/(2*d*off);
    v+=Math.acos(max(-1,min(1,c)))/PI*4*d/(w*w)*exp(-2*(d/w)**2)*(b-a)/64;
  }
  return min(1,max(0,v));
}
const transverse = (delta,d) => mag(shift(delta,d,-dot(delta,d)));
// 沿用 v2 式 (3-38) 孔形和 32×32 双线性求积；扩展为任意入射位姿、偏心及裁切。
function windowFraction(o,b,ray,p,sign,w,delta) {
  const [a,q,c,d]=H.polygon(p,sign);
  const dx=q[0]-a[0],dy=q[1]-a[1],gx=d[0]-a[0],gy=d[1]-a[1];
  const ex=c[0]-q[0]-d[0]+a[0], ey=c[1]-q[1]-d[1]+a[1];
  const m=32, lim=(o.diameter/2)**2, clear=(ray.clear??Infinity)**2;
  const off=shift(delta,b.up,p.offset);
  const ox=dot(off,b.up), oy=dot(off,b.left), ax=dot(ray.dir,b.up), ay=dot(ray.dir,b.left);
  let sum=0;
  for(let i=0;i<m;i++) for(let j=0;j<m;j++) {
    const u=(i+0.5)/m, v=(j+0.5)/m;
    const x=a[0]+u*dx+v*gx+u*v*ex, y=a[1]+u*dy+v*gy+u*v*ey;
    if(x*x+y*y>lim) continue;
    const rr=(x-ox)**2+(y-oy)**2-((x-ox)*ax+(y-oy)*ay)**2;
    if(rr>clear) continue;
    const jac=abs((dx+v*ex)*(gy+u*ey)-(dy+v*ey)*(gx+u*ex));
    sum+=jac*exp(-2*rr/(w*w));
  }
  return sum*abs(dot(ray.dir,b.n))*2/(PI*w*w*m*m);
}
function edgeDistance(scene,o,d) {
  let t=Infinity;
  for(let j=0;j<3;j++) {
    if(d[j]<-EPS) t=min(t,-o[j]/d[j]);
    if(j<2 && d[j]>EPS) t=min(t,((j===0?scene.width:scene.height)-o[j])/d[j]);
  }
  return Number.isFinite(t)?max(0,t):hypot(scene.width,scene.height);
}
// 找前向最近的有限光学面。独立光阑的边框采用至少 25.4 mm 的外径。
function intersect(scene,objects,ray) {
  let distance=edgeDistance(scene,ray.point,ray.dir), target=null, miss=null;
  for(const face of objects) {
    const {o,b,center}=face;
    if(o.id===ray.fromId || o.type==='laser') continue;
    const den=dot(b.n,ray.dir);
    if(abs(den)<EPS) continue;
    const t=dot(sub(center,ray.point),b.n)/den;
    if(t<=EPS || t>distance+EPS) continue;
    const point=shift(ray.point,ray.dir,t), delta=sub(point,center), offset=mag(delta);
    const r=o.diameter/2, edge=offset-r;
    if(edge>EPS && !(o.type==='aperture' && offset<=12.7)) {
      if(!miss || edge<miss.edge) miss={o,edge};
      continue;
    }
    target={...face,point,delta,offset,den};
    distance=t;
  }
  return {distance,target,miss};
}
function trace(scene,parameters={}) {
  const p={...H.defaults,...parameters}, segments=[],hits=[], warnings=new Set();
  const objects=scene.items.filter(o=>o.enabled!==false).map(o=>({o,center:pos(o),b:basis(o)}));
  const sources=objects.filter(f=>f.o.type==='laser'), targets=objects.filter(f=>f.o.type==='sample');
  const sample=targets[0]?.o, queue=[], arrivals=[];
  if(!sources.length) warnings.add('请添加或启用激光器。');
  if(targets.length>1) warnings.add('多个曝光面仅计算首个启用样品的胶内场。');
  for(const {o,center,b} of sources) {
    const {power,lambda,waist:w}={...p,...o.params};
    queue.push({fromId:o.id,source:o.id,point:center,dir:b.n,power,lambda,sourceWaist:w,
      q:waist(w,lambda),beta:90,shutter:true,arm:'main',path:0,steps:0});
  }
  // 允许多次折返，限制封闭腔与分支爆炸；低功率分支不继续追迹。
  const limit=2048;
  for(let k=0;k<queue.length && k<limit;k++) {
    const ray=queue[k];
    const {distance:t,target,miss}=intersect(scene,objects,ray);
    const end=target?target.point:shift(ray.point,ray.dir,t);
    const q=[ray.q[0]+t,ray.q[1]], w=radius(q,ray.lambda);
    segments.push({from:ray.point,to:end,power:ray.power,arm:ray.arm,
      fromId:ray.fromId,toId:target?.o.id??null,radius:w});
    if(!target) {
      const label=miss&&miss.edge<100?'，偏离 '+miss.o.name+' 口径 '+miss.edge.toFixed(2)+' mm':'';
      warnings.add(ray.fromId+' 出射光未被接收'+label+'。');
      continue;
    }
    const {o,point,delta,offset,b,den}=target, a=o.params, r=o.diameter/2;
    const projected=transverse(delta,ray.dir);
    const hit={id:o.id,point,dir:ray.dir,power:ray.power,arm:ray.arm,
      path:ray.path+t,offset,radius:w,source:ray.source,shutter:ray.shutter};
    hits.push(hit);
    const next={...ray,fromId:o.id,point,path:hit.path,q,steps:ray.steps+1};
    const emit=changes=>{
      const child={...next,...changes};
      if(child.steps>64) warnings.add('单路超过 64 次相交，可能存在循环光路。');
      else if(child.power>1e-15) queue.push(child);
    };
    if(o.type==='sample') {
      if(den<=0) { warnings.add(o.name+' 从背面入射，请旋转样品光轴。'); continue; }
      // 局部高斯包络只在接收中心取值；相位按到达样品中心的等效平面波前计算。
      const angle=atan2(-dot(ray.dir,b.left),den)/D;
      const elevation=Math.asin(max(-1,min(1,dot(ray.dir,b.up))))/D;
      const centerPower=ray.power*exp(-2*(projected/w)**2);
      hit.centerPower=centerPower;
      if(sample.id===o.id) arrivals.push({...hit,angle,elevation,beta:ray.beta,
        power:centerPower,centerPath:hit.path-dot(ray.dir,delta),lambda:ray.lambda});
      continue;
    }
    if(o.type==='detector') {
      hit.incidentPower=ray.power;
      hit.power*=apertureFraction(w,r*abs(den),projected);
      continue;
    }
    if(o.type==='mask') {
      const mask={...p,...a};
      if(!mask.stop) { mask.gap=H.defaults.gap; mask.size=1; }
      if(mask.gap<14.5*mask.size) { warnings.add('双孔包络重叠，请增大孔距或缩小孔形。'); continue; }
      const fractions=[1,-1].map(sign=>windowFraction(o,b,ray,mask,sign,w,delta));
      // 准直孔径已在双孔积分中裁切，按上一步保留的功率归一，避免二次衰减。
      const norm=max(ray.norm??1,fractions[0]+fractions[1],1e-16);
      const width=4.45*mask.size;
      // 高斯波前在两个孔心处分别取切向。平面波极限保留平行双束；
      // 准直透镜离焦或移除时，二次相位和两臂方向随波前曲率变化。
      const curvature=q[0]/(q[0]*q[0]+q[1]*q[1]);
      const invR=abs(curvature)<1e-10?0:curvature;
      for(let j=0;j<2;j++) {
        const sign=j===0?1:-1, split=shift(pos(o),b.left,sign*mask.gap/2);
        const factor=j===0?(p.lloyd?p.balance:0):1;
        const diff=sub(split,point), along=dot(diff,ray.dir), side=shift(diff,ray.dir,-along);
        emit({arm:j===0?'upper':'lower',point:split,dir:unit(shift(ray.dir,side,invR)),
          path:hit.path+along+0.5*invR*dot(side,side),power:ray.power*fractions[j]*factor/norm,
          q:waist(width,ray.lambda),clear:undefined,norm:1});
      }
      continue;
    }
    if(o.type==='aperture' || o.type==='collimator' || o.type==='lens') {
      const fraction=apertureFraction(w,r*abs(den),projected);
      next.power*=fraction;
      if(fraction<1e-10) warnings.add(o.name+' 遮挡光束。');
      else if(o.type==='lens' && fraction<0.99) warnings.add(o.name+' 受口径限制，估计通光率 '+(fraction*100).toFixed(1)+'%。');
      if(o.type==='collimator') { next.clear=r; next.norm=fraction; }
    } else if(o.type==='mirror' || o.type==='splitter') {
      // 斜入射下以最近边缘投影估算边界截断，光束中心落在面外时按失光处理。
      const margin=(r-offset)*abs(den);
      if(margin<w) {
        // 极小口径时还应满足功率不大于束斑峰值辐照度乘投影面积。
        next.power*=min(0.5+0.5*max(0,margin/w),2*(r/w)**2*abs(den));
        warnings.add(o.name+' 靠近口径边缘，通光量为截断估计。');
      }
    }
    switch(o.type) {
    case 'mirror':
    case 'splitter': {
      const ratio=max(0,min(1,a.reflectivity)), split=o.type==='splitter';
      emit({dir:mirrorDir(ray.dir,b.n),power:next.power*ratio,arm:split?ray.arm+'/R':ray.arm});
      if(split) emit({power:next.power*(1-ratio),arm:ray.arm+'/T'});
      break;
    }
    case 'lens':
    case 'collimator': {
      const f=a.focus;
      if(abs(f)<EPS) { warnings.add('透镜焦距不能为零。'); break; }
      const dir=unit(shift(ray.dir,delta,-abs(den)/f));
      emit({dir,q:thinLens(q,f),path:hit.path-offset*offset/(2*f)});
      break;
    }
    case 'hwp':
      emit({beta:a.plate?wrap(180-ray.beta-2*(a.hwp+o.roll)):ray.beta,
        shutter:ray.shutter && a.shutter!==false});
      break;
    case 'filter': {
      const z=H.collimation({...p,...a,lambda:ray.lambda,waist:ray.sourceWaist});
      emit({point:pos(o),dir:scale(b.n,Math.sign(den)),q:waist(z.focal*1e-3,ray.lambda),
        power:ray.power*z.pinT,clear:undefined,norm:1});
      break;
    }
    default: emit({});
    }
  }
  if(queue.length>limit) warnings.add('光路分支超过 2048 段，已停止追迹。');
  const seen=new Set(hits.map(h=>h.id));
  const missing=objects.filter(f=>f.o.type!=='laser'&&!seen.has(f.o.id)).map(f=>f.o.id);
  if(missing.length) warnings.add('未照到 '+missing.slice(0,8).join('、')+(missing.length>8?' 等元件':'')+'。');
  let input=null;
  if(sample) {
    // 所有到达光路均关闸时仍可预览开闸光场，曝光时间由求解器置零。
    const shutter=!arrivals.length||arrivals.some(a=>a.shutter);
    const active=shutter?arrivals.filter(a=>a.shutter):arrivals;
    const weights=new Map();
    for(const a of active) weights.set(a.source,(weights.get(a.source)||0)+a.power);
    const chosen=Array.from(weights).sort((a,b)=>b[1]-a[1])[0]?.[0];
    if(weights.size>1) warnings.add('不同光源不假设互相干，仅预览最强光源的样品响应。');
    const beams=active.filter(a=>a.source===chosen).sort((a,b)=>b.power-a.power);
    const pair=[null,null];
    // 依到达中心功率从强到弱遍历。接收端每侧只有一个通道，同侧的其余光束
    // 不能借用另一侧主面折射。入射角数值上为零时统一归入正侧。
    for(const a of beams) {
      const j=a.angle < -1e-9?1:0;
      if(!pair[j]) pair[j]=a;
      else if(a.power>1e-14) warnings.add('棱镜同侧有多束入射光，每侧仅计样品中心功率最强的一束。');
    }
    if(pair.some(a=>a && a.arm.startsWith('main') && a.power>1e-14) && p.ref===H.defaults.ref) {
      warnings.add('自由光路未经过双孔，v2 默认辐照度换算仅供示意。定量估算剂量和形貌前，请用实测辐照度校准。');
    }
    const arms=pair.map(a=>a || {power:0,offset:null,path:null,radius:null});
    const both=arms.every(a=>a.power>1e-14);
    const opd=both?arms[0].centerPath-arms[1].centerPath:null;
    const lambda=beams[0]?.lambda??p.lambda;
    const phase=both?wrap((opd-(scene.phaseRef??0))*1e6/lambda*360):0;
    input={arms,opd,phase,lambda,shutter};
    if(!both) warnings.add(arms.some(a=>a.power>1e-14)?'样品中心仅有单臂，双束条纹消失。':'样品中心无有效入射光。');
  }
  return {segments,hits,warnings:Array.from(warnings),input};
}
G.BenchEngine={create,template,trace,normal,aim};
})(globalThis);
