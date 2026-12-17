/* 面包板仿真结果。所有图表读取同一次求解，不使用论文对照页的状态。 */
(function(G){
'use strict';
const C=G.PlotLab,esc=G.BenchDraw.esc;
const fixed=(v,n=2)=>Number.isFinite(v)?v.toFixed(n):'—';
const reading=(v,n=3)=>Number.isFinite(v)&&v!==0&&(Math.abs(v)<10**-n||Math.abs(v)>=1e5)
 ?v.toExponential(2):fixed(v,n);
const vector=(v,n=4)=>v?v.map(x=>fixed(x,n)).join('，'):'—';
const note=text=>`<div class="note">${esc(text)}</div>`;
const cap=(title,extra='')=>`<div class="cap"><h3>${esc(title)}</h3>${extra}</div>`;
const tiny=text=>`<span class="small">${esc(text)}</span>`;
const buttons=(options,active)=>`<div class="seg">${options.map(([id,label])=>
 `<button type="button" data-ana="${id}" aria-pressed="${active===id}">${label}</button>`).join('')}</div>`;
function canvas(id,label,cls='lineplot'){
 const style=id==='anaShape'?'height:300px;background:#f4f9fb;border-radius:9px;cursor:grab;touch-action:none':'';
 return `<canvas id="${id}" class="${cls}" style="${style}" data-label="${esc(label)}" aria-label="${esc(label)}"></canvas>`;
}
function table(labels,rows){
 const tr=(cells,tag)=>'<tr>'+cells.map(c=>`<${tag} style="white-space:nowrap">${esc(c)}</${tag}>`).join('')+'</tr>';
 return `<div class="scroll"><table><thead>${tr(labels,'th')}</thead><tbody>${rows.map(r=>tr(r,'td')).join('')}</tbody></table></div>`;
}
function bind(container,select){
 for(const btn of container.querySelectorAll('[data-ana]'))btn.onclick=()=>select(btn.dataset.ana);
}
// 保留归一化探针位置。改动胶厚后，深度网格的点数可能变化。
let field='I',layer='film',yaw=24,tilt=34;
const probe={x:.5,y:.5,z:.5};
function plotField(container,S,F){
 const {p}=S,top=field==='top',phase=field==='phase',dose=field==='dose';
 const plane=top?'胶顶 x–y':'胶内 x–z',quantity=phase?'Eᵧ 相位':dose?'曝光剂量':'光强';
 const unit=phase?'rad':dose?'mJ/cm²':'μW/cm²',axis=top?'y':'z';
 const {xs,n}=F,m=top?181:F.m,ys=top?Array.from({length:m},(_,j)=>j*360/(m-1)):F.zs;
 const grid=top?{n,m,zs:ys}:F;
 // 胶顶图按实际 Δky 逐点取样；只有对称双臂才沿 y 不变。
 const values=field==='I'?F.I:new Float64Array(n*m);
 let peak=field==='I'?F.peak:0;
 if(values!==F.I){
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){
   const k=j*n+i;
   const value=top?S.intensity(xs[i],p.height,ys[j]):dose?F.I[k]*S.t.open/1000:S.phase(xs[i],ys[j]);
   values[k]=value;
   if(value>peak)peak=value;
  }
 }
 const exponent=!phase&&peak>0?3*Math.floor(Math.log10(peak)/3):0,scale=10**exponent;
 const scaleUnit=exponent?'10^'+exponent+' '+unit:unit;
 const val=(i,j)=>values[j*n+i]/scale;
 const lo=phase?-Math.PI:0,hi=phase?Math.PI:Math.max(1,Math.ceil(peak/scale*10)/10);
 const warning=!S.t.open?'当前剂量为零，光强与相位显示开闸预览。':
  S.I0<=1e-12?'样品中心没有有效入射光，请检查逐段追迹。':
  S.vis<1e-6?'当前双臂条纹不可见，请检查通光、偏振和互相干度。':'';
 const summary=phase?'显示相干分量的 Eᵧ 相位主值，灰色代表零振幅附近。':
  dose?'按局部光强乘以有效曝光时间 '+fixed(S.t.open,2)+' s 换算。':
  '用参考辐照度 '+reading(p.ref,1)+' μW/cm² 换算，保留各臂透射损耗。';
 const heading=plane+' '+quantity+' / '+scaleUnit;
 container.innerHTML=cap(heading,buttons([['I','光强'],['top','胶顶俯视'],['dose','剂量'],['phase','Eᵧ 相位']],field))+
  canvas('anaMap',heading,'fullmap')+
  `<div class="readout"><span class="read" id="anaCursor"></span>${tiny('点击或拖动十字线 · 方向键微调')}</div>`+
  `<div class="grid"><div>${cap('横向截面 / '+scaleUnit)}${canvas('anaX','横向截面 / '+scaleUnit)}</div>`+
  `<div>${cap((top?'纵向截面':'深度截面')+' / '+scaleUnit)}${canvas('anaY',(top?'纵向':'深度')+'截面 / '+scaleUnit)}</div></div>`+
  note([warning,summary,top?'胶顶 z = '+fixed(p.height,1)+' nm，沿 y 方向计算两臂相位差。':
    '截面位于 y = 0，z = 0 为基底界面。',n+' × '+m+' 采样点。'].filter(Boolean).join(' '));
 bind(container,id=>{field=id;plotField(container,S,F)});
 const map=container.querySelector('#anaMap');
 let i=Math.round(probe.x*(n-1)),j=Math.round(probe[axis]*(m-1));
 function pick(u,v){
  i=Math.max(0,Math.min(n-1,u));j=Math.max(0,Math.min(m-1,v));
  probe.x=i/(n-1);probe[axis]=j/(m-1);
  C.heat('anaMap',grid,val,lo,hi,{phase,yname:axis+' / nm',probe:{i,j},pick});
  const q=val(i,j);
  const read='x = '+fixed(xs[i],1)+' nm　'+axis+' = '+fixed(ys[j],1)+' nm　'+reading(values[j*n+i])+' '+unit;
  container.querySelector('#anaCursor').textContent=read;
  map.setAttribute('aria-label',heading+'。'+read);
  const line=(id,points,series,color,idx,name)=>{
   const max=phase?hi:Math.max(...series)*1.08||1;
   C.lineplot(id,[[points,series,color]],points[0],points.at(-1),lo,max,name+' / nm',
    points[idx],Number.isFinite(q)?[points[idx],q]:null);
  };
  line('anaX',xs,xs.map((_,k)=>val(k,j)),C.teal,i,'x');
  line('anaY',ys,ys.map((_,k)=>val(i,k)),C.blue,j,axis);
 }
 map.tabIndex=0;
 map.onkeydown=e=>{
  const delta={ArrowUp:[0,1],ArrowDown:[0,-1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
  if(delta){e.preventDefault();pick(i+delta[0],j+delta[1])}
 };
 pick(i,j);
}

function plotSurface(container,S,F){
 const {p}=S,film=layer==='film',metal=layer==='metal';
 const samples=film?F.left:F.quartz,offset=metal?p.al:0,depth=film?F.depth:F.quartzDepth;
 const label=film?'显影后胶层':metal?'沉积铝层':'刻蚀后石英';
 const legend=(name,color)=>`<span class="legend" style="--legend:${color}">${name}</span>`;
 const keys=metal?legend('石英',C.blue)+'　'+legend('铝层上表面',C.teal):'';
 const text=film?'初始胶厚 '+fixed(p.height,1)+' nm · 显影 '+reading(p.dev,2)+' s':
  metal?'垂直沉积 '+fixed(offset,1)+' nm':'刻蚀时间 '+reading(p.etch,2)+' s';
 container.innerHTML=cap('三维形貌预览',buttons([['film','显影后'],['quartz','石英刻蚀'],['metal','铝层沉积']],layer))+
  canvas('anaShape',label+'形貌','')+
  `<div class="readout"><span class="read">预测槽深 ${reading(depth,2)} nm　${text}</span>`+
  '<button type="button" class="link" id="anaReset">重置视角</button></div>'+
  cap('高度截面 / nm',keys)+canvas('anaProfile',label+'高度截面 / nm')+
  note('模型结果取 y = 0 处的计算截面，沿 y 方向等截面拉伸 360 nm。未求解横向显影、侧蚀及沉积阴影，槽深需用实测数据核验。');
 bind(container,id=>{layer=id;plotSurface(container,S,F)});
 function rotate(a,b){
  yaw=a;tilt=b;C.surface('anaShape',S,F,layer,yaw,tilt,rotate);
 }
 rotate(yaw,tilt);
 container.querySelector('#anaReset').onclick=()=>rotate(24,34);
 const curves=[[F.xs,samples,film?C.teal:C.blue]];
 if(metal)curves.push([F.xs,samples.map(v=>v+offset),C.teal]);
 const min=Math.min(...samples),max=Math.max(...samples)+offset,pad=Math.max(1,(max-min)*.08);
 C.lineplot('anaProfile',curves,-500,500,min-pad,max+pad,'x / nm');
}

function armName(arm){
 if(!arm)return '—';
 const [group,...branches]=arm.split('/');
 const label={main:'主光路',upper:'上孔',lower:'下孔'}[group]||group;
 return label+(branches.length?' · '+branches.join(''):'');
}
function path(container,project,data){
 const {trace,S,error}=data,{segments,hits,input,warnings}=trace;
 const items=new Map(project.scene.items.map(o=>[o.id,o]));
 let html=cap('台面追迹',tiny(segments.length+' 个传播段 · '+hits.length+' 次命中'));
 if(error)html+=note(error);
 if(!segments.length){
  container.innerHTML=html+note(warnings[0]||'在面包板上添加并启用激光器后即可检查传播路径。');return;
 }
 const detectors=hits.filter(h=>items.get(h.id)?.type==='detector');
 if(detectors.length){
  html+=cap('探测器读数',tiny('按光束分别估算口径内功率'))+
   table(['探测器','光源','光臂','入射 / mW','接收 / mW','偏心 / mm','快门'],
    detectors.map(h=>[h.id+' · '+items.get(h.id).name,h.source,armName(h.arm),reading(h.incidentPower,4),
     reading(h.power,4),fixed(h.offset,3),h.shutter===false?'关 · 预览':'开']));
 }
 if(input){
  const opd=Number.isFinite(input.opd)?'中心光程差 '+fixed(input.opd,6)+' mm · 光程相位 '+fixed(input.phase,2)+'°':'两路未同时到达样品中心';
  html+=cap('样品中心',tiny(opd))+
   table(['光臂','入射角 / °','仰角 / °','偏振角 / °','偏心 / mm','中心有效功率 / mW','胶内 / mW'],
    input.arms.map((a,i)=>[armName(a.arm),fixed(a.angle,3),fixed(a.elevation,3),fixed(a.beta,2),fixed(a.offset,3),
      reading(a.power,5),reading(S?.arms[i].power,5)]));
  if(S&&S.I0>0){
   const layers=[];
   for(const [i,a] of S.arms.entries()){
    if(!a.active)continue;
    const key=armName(input.arms[i].arm);
    for(const [j,v] of a.layers.entries()){
     layers.push([key,['空气','棱镜','浸没液','光刻胶'][j],vector(v.k),vector(Holo.unit(v.E)),j?fixed(v.T*100,3)+'%':'—']);
    }
    if(S.p.reflect)layers.push([key,'基底反射',vector(a.kr),Holo.dot(a.r,a.r)>1e-16?vector(Holo.unit(a.r)):'—',
     fixed(100*Holo.dot(a.r,a.r),3)+'%']);
   }
   html+='<details><summary>查看两臂折射与偏振方向</summary>'+
    table(['光臂','介质','传播方向 K','电场方向 E','透射率 / 反射率'],layers)+
    note('空气和棱镜采用接收端局部坐标，浸没液及胶层采用基底坐标。光程相位相对项目参考光程差，叠加附加相位后为 '+fixed(S.p.phase,2)+'°。')+'</details>';
  }
 }
 const rows=[],coordinates=[];
 let hitIndex=0;
 for(const [i,s] of segments.entries()){
  const h=s.toId?hits[hitIndex++]:null;
  const end=s.toId||'未接收',dir=s.to.map((x,j)=>x-s.from[j]),distance=Math.hypot(...dir);
  rows.push([i+1,armName(s.arm),s.fromId+' → '+end,fixed(distance,3),fixed(h?.offset,3),reading(s.radius),reading(s.power,5)]);
  coordinates.push([i+1,end,vector(s.to,3),distance>0?vector(dir.map(x=>x/distance)):'—',fixed(h?.path,5)]);
 }
 html+=cap('逐段传播',tiny('R 为反射支路，T 为透射支路'))+
  table(['序号','光臂','起点 → 终点','段长 / mm','偏心 / mm','束半径 / mm','功率 / mW'],rows)+
  '<details><summary>查看命中坐标与累计光程</summary>'+
  table(['序号','终点','终点坐标 XYZ / mm','单位方向向量','累计光程 / mm'],coordinates)+'</details>';
 if(warnings.length)html+=`<div class="warn">${warnings.map(esc).join('<br>')}</div>`;
 container.innerHTML=html+note('数据由当前项目的空间位姿和器件参数计算，示例布局尚需与实物核对。段功率取到达终点前的值，偏心为命中点距光学面中心的距离。关闭快门时显示开闸预览。');
}
function draw(container,project,data,view){
 if(view==='path'){path(container,project,data);return}
 if(data.error||!data.S||!data.F){
  const sample=project.scene.items.some(o=>o.type==='sample'&&o.enabled);
  container.innerHTML=note(data.error||(sample?'尚无胶内场结果，请检查光源、口径及接收方向。':
   '添加并启用“棱镜与曝光面”后可计算胶内光场和加工形貌。使用探测器时，请查看逐段追迹。'));
  return;
 }
 if(view==='surface')plotSurface(container,data.S,data.F);
 else plotField(container,data.S,data.F);
}
G.Analysis={draw};
})(window);
