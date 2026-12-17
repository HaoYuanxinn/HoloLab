/* 光路与工艺模型。波长、胶厚和局部场坐标用 nm，光束与孔位用 mm。 */
(function(G){
'use strict';
const pi=Math.PI,D=pi/180, {sin,cos,sqrt,exp,abs,atan2,acos,hypot}=Math;
const defaults={lambda:325,power:50,waist:1.2,hwp:45,plate:true,shutter:true,time:70,ref:220,
 pin:15,filter:true,spot:1.5,focus:500,diam:75,offset:0,stop:true,gap:24,size:1,stray:8,
 theta1:35,theta2:5.375,balance:1,phase:0,coherence:1,lloyd:true,
 mode:'trace',period:180,alpha:34.68,phi:28.16,nx:-.7156,ny:.573,npri:1.48,nliq:1.479,npr:1.8,nsub:1.48,
 reflect:true,height:260,absorb:0,dev:5,threshold:15.4,gamma:5,rmax:36,etch:45,rate:3.33,select:1,al:40};
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), mul=(a,m)=>a.map(v=>v*m),add=(a,b)=>a.map((v,i)=>v+b[i]);
const norm=a=>sqrt(dot(a,a)),unit=a=>mul(a,1/norm(a));
const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
const rot=([x,y,z],a)=>[x,y*cos(a)-z*sin(a),y*sin(a)+z*cos(a)],N=[0,0,1];
function check(ok,msg){if(!ok)throw new Error(msg)}
function source(p){
  const beta=(p.plate?90-2*p.hwp:90)*D;
  return {beta,s:cos(beta),v:sin(beta),open:p.shutter?p.time:0,source:p.power};
}
// 物镜等效焦距固定，焦面 1/e² 半径按 λ/w_in 缩放。spot 是基准输入下的假设值。
function collimation(p){
  const focal=p.spot*(p.lambda/defaults.lambda)*(defaults.waist/p.waist);
  const pinT=p.filter?1-exp(-2*(p.pin/2/focal)**2):1;
  const w=p.lambda*.001*p.focus/(pi*focal);
  const through=1-exp(-2*(p.diam/(2*w))**2);
  return {pinT,w,through,focal};
}
const quad=[[0,0],[6.1,3.5],[8.9,14.5],[2.9,11]];
function polygon(p,sign){
 return quad.map(([u,v])=>[(u-4.475)*p.size,(v-7.25)*p.size+sign*p.gap/2]);
}
function radial(p,w,x,y){
 const rr=(x-p.offset)**2+y*y;
 return rr>(p.diam/2)**2?0:2*exp(-2*rr/(w*w))/(pi*w*w);
}
// 对四边形作双线性映射，含雅可比。移除光阑时保留几何接收窗口，另外引入可调散射背景。
function port(p,w,sign){
 const [a,b,c,d]=polygon(p,sign),m=32;
 let sum=0;
 for(let i=0;i<m;i++)for(let j=0;j<m;j++){
   const u=(i+.5)/m,v=(j+.5)/m;
   const dx=b[0]-a[0],dy=b[1]-a[1],gx=d[0]-a[0],gy=d[1]-a[1];
   const ex=c[0]-b[0]-d[0]+a[0],ey=c[1]-b[1]-d[1]+a[1];
   const jac=abs((dx+v*ex)*(gy+u*ey)-(dy+v*ey)*(gx+u*ex));
   sum+=jac*radial(p,w,a[0]+u*dx+v*gx+u*v*ex,a[1]+u*dy+v*gy+u*v*ey);
 }
 return sum/(m*m)
}
function train(p){
 const a=source(p),b=collimation(p),mask=p.stop?p:{...p,gap:defaults.gap,size:1};
 check(mask.gap>=14.5*mask.size,'两孔包络重叠。请增大孔心间距或缩小通孔。');
 const up=p.power*b.pinT*port(mask,b.w,1),down=p.power*b.pinT*port(mask,b.w,-1);
 const theta=90-2*(p.theta1-p.theta2);
 check(p.theta1>=p.theta2&&p.theta1<=45&&p.theta2>=0,'镜组要求 0° ≤ θ₂ ≤ θ₁ ≤ 45°。');
 return {...a,...b,up,down,theta,ports:[p.lloyd?up*p.balance:0,down]};
}
function refract(k,E,n,N1,N2,where){
 const ci=-dot(k,n),q=N1/N2,ct2=1-q*q*(1-ci*ci);
 check(ci>1e-8,where+' 入射方向越过工作面，请检查角度。');
 check(ct2>1e-10,where+' 发生全反射或达到临界角，当前传播波模型不计算倏逝场。');
 const ct=sqrt(ct2),kt=add(mul(k,q),mul(n,q*ci-ct));
 // 正入射时入射面不唯一，直接以横向电场为 s 轴，倾斜界面也成立。
 const axis=cross(k,n),s=norm(axis)<1e-10?unit(E):unit(axis);
 const p=cross(s,k),pt=cross(s,kt);
 const ts=2*N1*ci/(N1*ci+N2*ct),tp=2*N1*ci/(N2*ci+N1*ct);
 const et=add(mul(s,ts*dot(E,s)),mul(pt,tp*dot(E,p)));
 const T=dot(et,et)/dot(E,E)*N2*ct/(N1*ci);
 return {k:kt,E:et,T,i:acos(Math.min(1,ci))/D,t:acos(Math.min(1,ct))/D};
}
function reflect(k,E,n,m){
 const kr=[k[0],k[1],-k[2]],ci=-k[2],ct2=1-(n/m)**2*(1-ci*ci);
 check(ct2>=0,'胶与基底界面达到全反射区，超出该实系数模型。请减小旋转角或提高基底折射率。');
 const ct=sqrt(ct2),rs=(n*ci-m*ct)/(n*ci+m*ct),rp=(m*ci-n*ct)/(m*ci+n*ct);
 const axis=cross(k,N),s=norm(axis)<1e-10?unit(E):unit(axis);
 const r=add(mul(s,rs*dot(E,s)),mul(cross(s,kr),rp*dot(E,cross(s,k))));
 return {kr,r,rs,rp};
}
// 正向模式依次经过三个折射界面。坐标绕 x 轴转 -φ，转入以基底为 xy 面的坐标系。
function trace(p,t,sign){
 const u=t.theta*D,k=[sign*sin(u),0,-cos(u)],E=[sign*cos(u)*t.v,t.s,sin(u)*t.v];
 return traceBeam(p,k,E,sign);
}
function traceBeam(p,k,E,sign){
 check(p.nx**2+p.ny**2<1,'主面法向量无实数 z 分量，需 Nx² + Ny² < 1。');
 const side=[sign*p.nx,p.ny,sqrt(1-p.nx**2-p.ny**2)];
 const prism=refract(k,E,side,1,p.npri,'空气 → 棱镜');
 const mismatch=dot(prism.k,[-side[0],side[1],side[2]]);
 const liquid=refract(rot(prism.k,-p.phi*D),rot(prism.E,-p.phi*D),N,p.npri,p.nliq,'棱镜 → 浸没液');
 const film=refract(liquid.k,liquid.E,N,p.nliq,p.npr,'浸没液 → 光刻胶');
 const K=film.k,pol=unit(film.E),alpha=atan2(-K[1],-K[2])/D;
 return {K,pol,alpha,period:p.lambda/(2*p.npr*abs(K[0])),mismatch,T:prism.T*liquid.T*film.T,layers:[{k,E,T:1},prism,liquid,film]};
}
// §3.4 为固定条纹周期的胶内对照。β=0 对应论文设定，允许叠加正交偏振偏差。
function ideal(p,t,sign,alpha,P){
 const x=p.lambda/(2*p.npr*P),a=alpha*D;
 check(x<1,'给定波长、周期和胶折射率不支持该传播方向。');
 const c=sqrt(1-x*x),K=[sign*x,-c*sin(a),-c*cos(a)],E=[0,cos(a),-sin(a)];
 const pol=add(mul(E,t.s),mul(cross(K,E),sign*t.v));
 return {K,pol,alpha,period:P,T:1};
}
function mVal(p,alpha,P){
 const {K,pol}=ideal(p,{s:1,v:0},1,alpha,P);
 const {r}=reflect(K,pol,p.npr,p.nsub);
 return abs(dot(r,pol))
}
function scan(p,P){
 const step=.05,curve=[]; let a=0,m=Infinity;
 for(let i=0;i<=1100;i++){
   const x=i*step;let y;
   try{y=mVal(p,x,P)}catch(e){break}
   if(y<m){a=x;m=y}
   if(i%4===0)curve.push([x,y]);
 }
 check(curve.length>0,'当前组合在基底上没有可用的传播解。');
 const anchor=a;
 for(let i=-50;i<=50;i++){
   const x=anchor+.0005*i;
   if(x<0)continue;
   let y;try{y=mVal(p,x,P)}catch(e){continue}
   if(y<m){a=x;m=y}
 }
 return {curve,opt:a,min:m,base:curve[0][1]};
}
// 固定第二调节镜，其余参数保持不变。先搜索有效传播区间，再按周期残差二分。
function aim(p,target=180){
 let prev=null;
 const evalAt=theta1=>{
   const v={...p,theta1,mode:'trace'},t={...source(v),theta:90-2*(theta1-p.theta2)};
   const ray=trace(v,t,1);
   if(p.reflect)reflect(ray.K,ray.pol,p.npr,p.nsub);
   return ray.period-target;
 };
 for(let j=0;j<=450;j++){
  const x=p.theta2+(45-p.theta2)*j/450;
  let y;try{y=evalAt(x)}catch(e){prev=null;continue}
  if(Math.abs(y)<1e-9)return x;
  if(prev&&y*prev.y<0){
   let lo=prev.x,hi=x;
   for(let k=0;k<42;k++){
    const mid=(lo+hi)/2;
    if(evalAt(mid)*prev.y>0)lo=mid;else hi=mid;
   }
   return (lo+hi)/2;
  }
  prev={x,y};
 }
 throw Error('固定 θ₂ 时未找到满足目标周期的传播解。');
}
const baseline=train(defaults);
const T0=trace(defaults,baseline,1).T;
const baseFlux=(baseline.up+baseline.down)*T0;
function solve(p){
 const t=train(p),arms=[1,-1].map((sign,j)=>{
   const ray=p.mode==='trace'?trace(p,t,sign):ideal(p,t,sign,p.alpha,p.period);
   const {K,pol}=ray,refl=p.reflect?reflect(K,pol,p.npr,p.nsub):{kr:[K[0],K[1],-K[2]],r:[0,0,0],rs:0,rp:0};
   const power=t.ports[j]*(p.mode==='trace'?ray.T:T0);
   return {...ray,...refl,power,amp:sqrt(power/baseFlux*p.ref)};
 });
 const [a,b]=arms,period=a.period,alpha=a.alpha,sweep=scan(p,period);
 const I0=a.amp**2+b.amp**2,bg=p.stop?0:I0*p.stray/100;
 const zPeriod=p.lambda/(2*p.npr*abs(a.K[2])),M=abs(dot(a.pol,a.r)),ratio=sweep.base>1e-10?M/sweep.base:null;
 const vis=I0>0?2*a.amp*b.amp*abs(dot(a.pol,b.pol))*p.coherence/I0:0;
 const dose=I0*t.open/1000,kx=pi/period,kz=pi/zPeriod;
 const aa=dot(a.pol,a.pol)*a.amp**2+dot(b.pol,b.pol)*b.amp**2;
 const bb=dot(a.r,a.r)*a.amp**2+dot(b.r,b.r)*b.amp**2;
 const ab=dot(a.pol,a.r)*a.amp**2+dot(b.pol,b.r)*b.amp**2;
 const fac=2*a.amp*b.amp*p.coherence;
 const cross1=fac*dot(a.pol,b.pol),cross2=fac*dot(a.r,b.r),cross3=fac*dot(a.pol,b.r),cross4=fac*dot(a.r,b.pol);
 // 入射场与反射场以 z=0 基底为相位参考。对称两臂有相同 ky，横向交叉项可分离。
 function row(z){
  const att=p.absorb/(1000*abs(a.K[2]));
  const di=exp(-att*(p.height-z)),dr=exp(-att*(p.height+z)),w=sqrt(di*dr),u=2*kz*z;
  return [aa*di+bb*dr+2*ab*w*cos(u)+bg*di,
    cross1*di+cross2*dr+(cross3+cross4)*w*cos(u),(cross3-cross4)*w*sin(u)];
 }
 function intensity(x,z){const [A,B,C]=row(z),u=2*kx*x+p.phase*D;return Math.max(0,A+B*cos(u)+C*sin(u))}
 function phase(x,z){ // Ey, 正负传播方向以基片为参考
  let re=0,im=0;
  for(let j=0;j<2;j++){
   const arm=arms[j],u=(j===0?1:-1)*(kx*x+p.phase*D/2),att=p.absorb/(2000*abs(a.K[2]));
   for(let s of [-1,1]){
    const v=arm.amp*(s<0?arm.pol:arm.r)[1]*exp(-att*(p.height+s*z));
    re+=v*cos(u+s*kz*z);im+=v*sin(u+s*kz*z)
   }
  }
  return hypot(re,im)>1e-7?atan2(im,re):NaN
 }
 return {p,t,arms,period,alpha,sweep,I0,dose,bg,zPeriod,M,ratio,vis,row,intensity,phase};
}

// 面包板在棱镜前交付两路独立的局部入射条件。角度用度，功率用 mW，
// 已含分光、口径、反射损耗及光斑走离。相位以胶层基底中心为参考。
function benchArm(p,beam,sign){
 const {power,angle=sign*30.75,elevation=0,beta=0}=beam;
 check(Number.isFinite(power)&&power>=0,'入射臂功率须为非负有限值。');
 try{
  check([angle,elevation,beta].every(Number.isFinite)&&abs(angle)<90&&abs(elevation)<90,
    '入射方向不在接收端正向半空间内。');
  const u=angle*D,v=elevation*D,b=beta*D;
  const k=[sin(u)*cos(v),sin(v),-cos(u)*cos(v)];
  // 以出平面方向的切向基为零偏振角，保留原双孔两臂的镜像约定。
  const ev=[-sin(u)*sin(v),cos(v),cos(u)*sin(v)],eu=[cos(u),0,sin(u)];
  const E=add(mul(ev,cos(b)),mul(eu,sign*sin(b)));
  const ray=traceBeam(p,k,E,sign),{K,pol}=ray;
  const refl=p.reflect?reflect(K,pol,p.npr,p.nsub):{kr:[K[0],K[1],-K[2]],r:[0,0,0],rs:0,rp:0};
  const flux=power*ray.T;
  return {...ray,...refl,angle,elevation,beta,active:power>0,power:flux,amp:sqrt(flux/baseFlux*p.ref)};
 }catch(err){
  if(power>0)throw Error((sign>0?'反射臂':'直射臂')+' · '+err.message);
  // 丢失光臂没有可用方向。占位矢量的振幅严格为零，不影响有效臂。
  return {active:false,angle:null,elevation:null,beta:null,alpha:null,layers:[],K:[0,0,-1],
   kr:[0,0,1],pol:[0,1,0],r:[0,0,0],T:0,rs:0,rp:0,power:0,amp:0};
 }
}
function solveBench(params,input){
 check(Array.isArray(input?.arms)&&input.arms.length===2,'曝光计算需要两路入射条件，缺失光臂请置零功率。');
 const p={...defaults,...params,mode:'trace'};
 if(input.lambda!=null)p.lambda=input.lambda;
 const extra=input.phase??0;
 check(Number.isFinite(p.phase)&&Number.isFinite(extra),'光程相位须为有限值。');
 p.phase=((p.phase+extra)%360+540)%360-180;
 check([p.lambda,p.npri,p.nliq,p.npr,p.nsub].every(x=>Number.isFinite(x)&&x>0),'波长和折射率须为正数。');
 check(Number.isFinite(p.ref)&&p.ref>=0&&p.coherence>=0&&p.coherence<=1,'请检查基准辐照度和互相干度。');
 const arms=input.arms.map((beam,i)=>benchArm(p,beam,i===0?1:-1));
 const [a,b]=arms,main=arms.find(arm=>arm.active)||a;
 const ports=input.arms.map(beam=>beam.power);
 const beta=main.beta*D;
 const t={...source(p),...collimation(p),ports,up:ports[0],down:ports[1],theta:abs(main.angle),beta,s:cos(beta),v:sin(beta)};
 const k=2*pi*p.npr/p.lambda,dkx=k*(a.K[0]-b.K[0]),dky=k*(a.K[1]-b.K[1]);
 const period=2*pi/abs(dkx),alpha=main.alpha;
 // 不计基底反射时，即使理想对照光波落在全反射区也应允许求入射场。
 const sweep=p.lambda/(2*period)<Math.min(p.npr,p.nsub)
   ?scan(p,period):{base:0,min:null,opt:null,curve:[]};
 const I0=a.amp**2+b.amp**2,bg=p.stop?0:I0*p.stray/100,dose=I0*t.open/1000;
 const vis=I0>0?2*a.amp*b.amp*abs(dot(a.pol,b.pol))*p.coherence/I0:0;
 const zPeriod=pi/(k*abs(main.K[2])),M=abs(dot(main.pol,main.r)),ratio=sweep.base>1e-10?M/sweep.base:null;

 // 各臂在深度 z 处先叠加本臂入射与反射矢量，再合并两臂。
 // 两者可有不同 kz 及吸收光程。背景按两臂入射强度的衰减加权。
 function field(arm,z){
  const att=p.absorb/(2000*abs(arm.K[2])),u=k*arm.K[2]*z;
  const di=arm.amp*exp(-att*(p.height-z)),dr=arm.amp*exp(-att*(p.height+z));
  const incident=mul(arm.pol,di),echo=mul(arm.r,dr);
  return {re:mul(add(incident,echo),cos(u)),im:mul(add(incident,mul(echo,-1)),sin(u)),direct:di*di};
 }
 // 系数只随 z 变化，胶顶俯视图及整行采样可以复用。
 let lastZ,fa,fb,coeff;
 function row(z){
  if(z===lastZ)return coeff;
  fa=field(a,z);fb=field(b,z);
  const energy=f=>dot(f.re,f.re)+dot(f.im,f.im);
  const background=I0>0?bg*(fa.direct+fb.direct)/I0:0;
  const A=energy(fa)+energy(fb)+background;
  const B=2*p.coherence*(dot(fa.re,fb.re)+dot(fa.im,fb.im));
  const C=2*p.coherence*(dot(fa.re,fb.im)-dot(fa.im,fb.re));
  lastZ=z;coeff=[A,B,C];return coeff;
 }
 function intensity(x,z,y=0){
  const [A,B,C]=row(z),u=dkx*x+dky*y+p.phase*D;
  return Math.max(0,A+B*cos(u)+C*sin(u));
 }
 function phase(x,z,y=0){
  row(z);
  let re=0,im=0;
  for(const [j,f] of [fa,fb].entries()){
   const K=arms[j].K,u=k*(K[0]*x+K[1]*y)+(j===0?1:-1)*p.phase*D/2;
   re+=f.re[1]*cos(u)-f.im[1]*sin(u);
   im+=f.re[1]*sin(u)+f.im[1]*cos(u);
  }
  return hypot(re,im)>1e-7?atan2(im,re):NaN;
 }
 return {p,t,arms,period,alpha,sweep,I0,dose,bg,zPeriod,M,ratio,vis,row,intensity,phase,dkx,dky};
}
// 面包板模式按实际纵向空间频率取样。每周期不少于 8 个间隔，
// 强度吸收的 1/e 深度不少于 4 个间隔。保留奇数点，使中心层可精确选取。
function depthCount(S){
 if(S.dkx===undefined)return 131;
 const {p,arms}=S,active=arms.filter(a=>a.amp>0);
 let frequency=0;
 if(active.length===2&&p.coherence>0)
  frequency=abs(active[0].K[2]-active[1].K[2])*p.npr/p.lambda;
 // 含反射时，用 2·max|kz| 同时覆盖同臂驻波以及跨臂的和频项。
 const echo=active.some(arm=>dot(arm.r,arm.r)>1e-24);
 let loss=0;
 for(const arm of active){
  const z=abs(arm.K[2]);
  if(echo)frequency=Math.max(frequency,2*z*p.npr/p.lambda);
  loss=Math.max(loss,p.absorb/(1000*z));
 }
 const m=1+2*Math.ceil(p.height*Math.max(8*frequency,4*loss)/2);
 check(m<=1501,'当前胶厚、波长或吸收强度需要 '+m+' 个深度采样点，超过 1501 点上限。请减小胶厚或改用更细的离线求解。');
 return Math.max(131,m);
}
// 实测输入是局部剂量对溶解速率，不可直接使用最终槽深。范围外拒绝外推。
function dissolution(p,dose){
 const rows=p.rates;
 if(!rows)return dose<=1e-12?0:p.rmax/(1+(p.threshold/dose)**p.gamma);
 let a=0,b=rows.length-1;
 while(a+1<b){
  const mid=(a+b)>>1;
  if(rows[mid][0]>dose)b=mid;else a=mid;
 }
 const [d0,r0]=rows[a],[d1,r1]=rows[b];
 return r0+(dose-d0)*(r1-r0)/(d1-d0);
}
// 正胶显影从顶面逐层推进。只有上一层已溶解，下一层才可接触显影液。
function process(S,n=401,m=depthCount(S)){
 const p=S.p,dx=1000/(n-1),dz=p.height/(m-1);
 const xs=Array.from({length:n},(_,i)=>i*dx-500),zs=Array.from({length:m},(_,j)=>j*dz);
 const u=x=>(S.dkx===undefined?2*pi*x/S.period:S.dkx*x)+p.phase*D;
 const I=new Float64Array(n*m),A=xs.map(x=>cos(u(x))),B=xs.map(x=>sin(u(x)));
 let peak=0;
 for(let j=0;j<m;j++){
  const [aa,bb,cc]=S.row(zs[j]);
  for(let i=0;i<n;i++){
   const y=Math.max(0,aa+bb*A[i]+cc*B[i]);I[j*n+i]=y;
   if(y>peak)peak=y;
  }
 }
 const peakDose=peak*S.t.open/1000;
 if(p.rates&&p.dev>0&&peakDose>p.rates.at(-1)[0])throw Error('局部峰值剂量 '+peakDose.toFixed(3)+' mJ/cm² 超出显影标定范围，请补齐曲线或降低剂量。');
 const left=[],quartz=[];let v0=Infinity,v1=-Infinity;
 for(let i=0;i<n;i++){
  let remain=p.height,time=p.dev;
  for(let j=m-1;j>0&&time>0;j--){
   const dose=(I[j*n+i]+I[(j-1)*n+i])*.5*S.t.open/1000;
   const rate=dissolution(p,dose);
   if(!rate)break;
   const dist=Math.min(dz,rate*time);
   remain-=dist;time-=dist/rate;
   if(dist<dz)break;
  }
  remain=Math.max(0,remain);left.push(remain);
  quartz.push(-Math.max(0,p.rate*p.etch-remain*p.select));
  v0=Math.min(v0,remain);v1=Math.max(v1,remain);
 }
 const depth=v1-v0,quartzDepth=Math.max(...quartz)-Math.min(...quartz);
 return {I,n,m,xs,zs,peak,left,quartz,depth,quartzDepth};
}
G.Holo={defaults,source,collimation,polygon,radial,port,train,refract,reflect,trace,ideal,scan,mVal,solve,solveBench,process,unit,dot,baseFlux,aim};
})(typeof window==='undefined'?globalThis:window);
