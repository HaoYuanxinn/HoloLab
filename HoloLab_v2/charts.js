/* 原生 Canvas 绘图，无网络依赖。 */
window.PlotLab=(()=>{
const ink='#50697c',teal='#008477',blue='#5268c5',orange='#c26621',pi=Math.PI;
const pal=[[14,22,61],[33,58,126],[22,109,161],[18,167,176],[90,209,159],[211,232,116],[255,200,72],[249,113,58],[173,33,60]];
const phasePal=[[40,42,106],[61,134,187],[181,227,225],[245,242,216],[248,168,96],[170,60,82],[40,42,106]];
const resPal=[[10,23,48],[20,90,125],[15,164,170],[158,226,186],[254,233,139]];
function colors(pal) {
 return Array.from({length:256},(_,j)=>{
   const q=(pal.length-1)*j/255,i=Math.min(pal.length-2,Math.floor(q));
   return pal[i].map((v,k)=>Math.round(v+(q-i)*(pal[i+1][k]-v)));
 })
}
const fire=colors(pal),phase=colors(phasePal),ice=colors(resPal);
function base(id){
 const cv=document.getElementById(id),w=Math.round(cv.clientWidth),h=Math.round(cv.clientHeight);
 const ratio=Math.min(2,window.devicePixelRatio||1);
 cv.width=w*ratio;cv.height=h*ratio;
 const c=cv.getContext('2d');c.scale(ratio,ratio);c.lineJoin='round';c.lineCap='round';c.font='11.5px "Segoe UI","Microsoft YaHei",sans-serif';c.textBaseline='middle';
 const text=(t,x,y,align='left',color=ink)=>{c.fillStyle=color;c.textAlign=align;c.fillText(t,x,y)};
 const line=(x,y,x1,y1,color='#e0e8ee',lw=1)=>{c.lineWidth=lw;c.strokeStyle=color;c.beginPath();c.moveTo(x,y);c.lineTo(x1,y1);c.stroke()};
 return {cv,w,h,c,text,line}
}
const label=x=>String(+x.toFixed(Math.abs(x)<1?3:1));
function image(n,m,value,lo,hi,lut){
 const buffer=document.createElement('canvas');buffer.width=n;buffer.height=m;
 const ctx=buffer.getContext('2d'),data=ctx.createImageData(n,m);
 for(let j=0;j<m;j++)for(let i=0;i<n;i++){
   const q=value(i,m-1-j),k=(j*n+i)*4;
   const a=Number.isFinite(q)?lut[Math.max(0,Math.min(255,Math.round(255*(q-lo)/(hi-lo))))]:[202,210,216];
   data.data[k]=a[0];data.data[k+1]=a[1];data.data[k+2]=a[2];data.data[k+3]=255;
 }
 ctx.putImageData(data,0,0);return buffer
}
function heat(id,F,fn,lo,hi,opt={}){
 const {cv,w,h,c,text,line}=base(id),L=45,T=10,W=w-L-(opt.noScale?12:68),H=h-42;
 const lut=opt.phase?phase:fire;
 const buffer=image(F.n,F.m,fn,lo,hi,lut);
 c.imageSmoothingEnabled=!opt.phase;c.drawImage(buffer,L,T,W,H);
 const count=w<470?2:4;
 for(let i=0;i<=count;i++){
  let u=i/count; text(label(-500+1000*u),L+u*W,T+H+11,'center')
 }
 for(let j=0;j<=2;j++)text(label(F.zs.at(-1)*j/2),L-6,T+H*(1-j/2),'right');
 text('x / nm',L+W/2,h-6,'center');c.save();c.translate(6,T+H/2);c.rotate(-Math.PI/2);text(opt.yname||'z / nm',0,0,'center');c.restore();
 if(!opt.noScale){
 const b=L+W+13;
 for(let j=0;j<256;j++){c.fillStyle='rgb('+lut[j]+')';c.fillRect(b,T+H*(1-(j+1)/256),9,H/256+1)}
 for(let i=0;i<3;i++)text(label(hi-(hi-lo)*i/2),b+14,T+H*i/2);
 }
 if(opt.probe){
   const x=L+opt.probe.i/(F.n-1)*W,y=T+(1-opt.probe.j/(F.m-1))*H;
   c.setLineDash([5,4]);line(x,T,x,T+H,'#ffffffca',1.25);line(L,y,L+W,y,'#ffffffca',1.25);c.setLineDash([]);
   c.strokeStyle='white';c.lineWidth=2;c.beginPath();c.arc(x,y,4,0,2*pi);c.stroke();
   function pick(e){
     let r=cv.getBoundingClientRect(),u=(e.clientX-r.left-L)/W,v=1-(e.clientY-r.top-T)/H;
     if(u<0||u>1||v<0||v>1)return;
     opt.pick(Math.round((F.n-1)*u),Math.round((F.m-1)*v))
   }
   cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);pick(e)};
   cv.onpointermove=e=>{if(e.buttons)pick(e)};
 }
}
function lineplot(id,curves,xmin,xmax,lo,hi,xlabel,cursor=null,marker=null){
 const {c,w,h,text,line}=base(id),L=39,T=11,W=w-L-18,H=h-44;
 const x=u=>L+W*(u-xmin)/(xmax-xmin),y=v=>T+H-H*(v-lo)/(hi-lo);
 for(let i=0;i<=3;i++){
   const v=lo+i/3*(hi-lo);
   line(L,y(v),L+W,y(v));text(label(v),L-6,y(v),'right')
 }
 for(let i=0;i<=4;i++){const u=xmin+(xmax-xmin)*i/4;text(label(u),x(u),T+H+12,'center')}
 text(xlabel,L+W/2,h-6,'center');
 c.save();c.beginPath();c.rect(L-1,T-2,W+2,H+4);c.clip();
 if(cursor!=null){c.setLineDash([4,3]);line(x(cursor),T,x(cursor),T+H,'#8b9ab3');c.setLineDash([])}
 for(const [xs,ys,color,style] of curves){
  c.beginPath();c.lineWidth=1.9;c.strokeStyle=color;
  if(style)c.setLineDash([5,3]);
  let first=true;
  for(let i=0;i<xs.length;i++)if(Number.isFinite(ys[i])){
     if(first)c.moveTo(x(xs[i]),y(ys[i]));else c.lineTo(x(xs[i]),y(ys[i]));first=false
  }else first=true;
  c.stroke();c.setLineDash([]);
 }
 if(marker){c.fillStyle=orange;c.beginPath();c.arc(x(marker[0]),y(marker[1]),4.2,0,pi*2);c.fill()}
 c.restore()
}
function footprint(id,S,stage){
 const {c,w,h,text}=base(id),{p,t}=S,H=h-23,W=Math.min(w,H*1.44),L=(w-W)/2,Q=stage===2?Math.max(p.pin*.7,3*t.focal):stage===0||stage===1?2*p.waist:Math.max(40,p.diam/2);
 function inside(x,y,q){let z=false;for(let i=0,j=q.length-1;i<q.length;j=i++){
   const [x0,y0]=q[j],[x1,y1]=q[i];if((y1>y)!=(y0>y)&&x<(x0-x1)*(y-y1)/(y0-y1)+x1)z=!z
 }return z}
 const up=Holo.polygon(p,1),dn=Holo.polygon(p,-1);
 function value(i,j){
   const x=(i/249-.5)*2*Q*W/H,y=(j/179-.5)*2*Q;
   if(p.power===0)return 0;
   if(stage<2)return Math.exp(-2*(x*x+y*y)/p.waist**2);
   if(stage===2)return p.filter&&Math.hypot(x,y)>p.pin/2?0:Math.exp(-2*(x*x+y*y)/t.focal**2);
   const shape=stage<4||!p.stop?1:inside(x,y,up)?(stage===5?(p.lloyd?p.balance:0):1):inside(x,y,dn)?1:0;
   return shape*Holo.radial(p,t.w,x,y)*pi*t.w*t.w/2;
 }
 c.drawImage(image(250,180,value,0,1,ice),L,0,W,H);
 text('±'+label(Q)+(stage===2?' μm':' mm')+'  ·  纵向范围',w/2,h-9,'center');
}
function surface(id,S,F,layer,yaw,tilt,change){
 const {cv,w,h,c,text,line}=base(id),isFilm=layer==='film',metal=layer==='metal';
 const values=isFilm?F.left:F.quartz,baseZ=isFilm?0:Math.min(...values),th=metal?S.p.al:0;
 const H=Math.max(120,Math.max(...values)-baseZ+th);
 const a=yaw*pi/180,b=tilt*pi/180,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
 const depth=360,u=Math.min((w-55)/(1000*ca+depth*sa),(h-50)/((1000*sa+depth*ca)*sb+(H+24)*cb));
 const q=(x,y,z)=>[w/2+(x*ca+y*sa)*u,h/2+((-y*ca+x*sa)*sb-(z-baseZ-H/2+10)*cb)*u];
 const path=(pts,color,stroke)=>{
   c.beginPath();pts.forEach(([x,y],i)=>{if(i)c.lineTo(x,y);else c.moveTo(x,y)});c.closePath();c.fillStyle=color;c.fill();
   if(stroke){c.strokeStyle=stroke;c.lineWidth=.6;c.stroke()}
 };
 const side=-depth/2,back=depth/2,floor=baseZ-24;
 const A=q(-500,side,floor),B=q(500,side,floor),C=q(500,back,floor);
 path([A,B,q(500,side,baseZ),q(-500,side,baseZ)],'#58728c');
 path([B,C,q(500,back,baseZ),q(500,side,baseZ)],'#415e77');
 path([q(500,side,baseZ),q(500,back,baseZ),q(500,back,values.at(-1)),q(500,side,values.at(-1))],isFilm?'#106564':'#436581');
 for(let i=1;i<F.n;i++){
   const [x,X,z,Z]=[F.xs[i-1],F.xs[i],values[i-1],values[i]];
   const slope=(Z-z)/(X-x),shade=(1+.62*slope)/Math.hypot(1,slope);
   const light=40+26*shade;
   const color=metal?'hsl(216 14% '+(light+13)+'%)':isFilm?'hsl(173 48% '+light+'%)':'hsl(204 46% '+light+'%)';
   const pts=[q(x,side,z+th),q(X,side,Z+th),q(X,back,Z+th),q(x,back,z+th)];
   const normalFront=sb-sa*cb*slope>0;
   if(normalFront)path(pts,color,color);
   path([q(x,side,baseZ),q(X,side,baseZ),q(X,side,Z),q(x,side,z)],isFilm?'#19817b':'#507ba0',isFilm?'#19817b':'#507ba0');
   if(metal)path([q(x,side,z),q(X,side,Z),q(X,side,Z+th),q(x,side,z+th)],'#8998ac','#8998ac');
 }
 if(metal&&th>0){
   const z=values.at(-1);
   path([q(500,side,z),q(500,back,z),q(500,back,z+th),q(500,side,z+th)],'#75879f');
 }
 text('x  1000 nm     y  360 nm',14,15);text('拖动旋转',w-13,15,'right');
 line(12,h-16,12+100*u,h-16,ink,2);text('100 nm',18+100*u,h-16);
 cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);let x=e.clientX,y=e.clientY;
 cv.onpointermove=ev=>{if(ev.buttons)change(Math.max(3,Math.min(70,yaw+(ev.clientX-x)*.24)),Math.max(10,Math.min(78,tilt+(ev.clientY-y)*.28)))}
 }
}
return {lineplot,heat,footprint,surface,teal,blue,orange};
})();
