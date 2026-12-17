/* HoloLab v3 离线实验台。所有改动先写入项目，计算结果和视图不作为数据源。 */
(()=>{
'use strict';
const P=Project,E=BenchEngine,B=BenchDraw,{icon,esc,mini,clamp}=B;
const $=id=>document.getElementById(id),fmt=(n,k=2)=>Number.isFinite(n)?n.toFixed(k):'—';
const node=(a,k)=>a.find(i=>i.id===k),cur=()=>node(d.scene.items,sel),copy=P.copy;
let d=P.fresh(),sel='M1',tab='bench',section='props',analysis='field',lib='parts',snap=false;
let data=P.compute(d),undo=[],redo=[],drag=null,tipTimer,renderId,dirty=false,localKey='hololab.v3.library';
const cam={mode:'top',zoom:1,panX:0,panY:0,labels:true};
const btn=(action,text='',sym='',title='',cls='bare',more='')=>`<button type="button" data-do="${action}" class="${cls}" title="${esc(title||text)}" aria-label="${esc(title||text)}" ${more}>${sym?icon(sym):''}${text}</button>`;
const ico=(a,i,t,active=false)=>btn(a,'',i,t,'ico'+(active?' active':''));
const sep='<span class="sep"></span>',grow='<span class="grow"></span>';
const block=(title,body)=>`<div class="propBlock">${title?'<h4 class="flex">'+title+'</h4>':''}${body}</div>`;
const fact=(a,b)=>`<div class="propertyFacts"><span>${a}</span><strong>${b}</strong></div>`;
const field=(k,layer,values)=>{
 const [title,unit,min,max,step]=P.specs[k],v=values[k],tag=`data-field="${k}" data-layer="${layer}" aria-label="${title}"`;
 return `<label class="fieldRow">${title}${typeof v==='boolean'?`<input type="checkbox" ${tag} ${v?'checked':''}>`:
 `<span class="inset"><input type="number" ${tag} min="${min}" max="${max}" step="${step}" value="${+v.toFixed(9)}"><em>${unit}</em></span>`}</label>`;
};
function notify(msg){$('statusTip').textContent=msg;$('statusTip').hidden=false;clearTimeout(tipTimer);tipTimer=setTimeout(()=>$('statusTip').hidden=true,3600)}
$('svgDefs').innerHTML=B.defs;
document.querySelectorAll('[data-icon]').forEach(n=>n.innerHTML=icon(n.dataset.icon));
const storeLib=()=>{try{localStorage.setItem(localKey,JSON.stringify(d.library))}catch{notify('浏览器本地存储不可用，请导出项目保存元件库')}};
try{
 const library=JSON.parse(localStorage.getItem(localKey)||'[]');
 P.validate({...d,library});d.library=library;
}catch{}
function restore(entry){
 const previous=JSON.stringify(d.library);
 d=JSON.parse(entry.str);sel=node(d.scene.items,entry.sel)?.id||null;
 if(JSON.stringify(d.library)!==previous)storeLib();
 dirty=true;renderAll();
}
const snapshot=()=>({str:JSON.stringify(d),sel});
function remember(old){
 if(old.str===JSON.stringify(d))return;
 undo.push(old);if(undo.length>65)undo.shift();redo.length=0;dirty=true;
}
function alter(fn,full=true){
 const old=snapshot();
 try{fn();P.validate(d);remember(old)}
 catch(e){d=JSON.parse(old.str);sel=old.sel;notify(e.message);full=true}
 if(full)renderAll();else refresh();
}
function goBack(back=true){
 const src=back?undo:redo,dst=back?redo:undo;if(!src.length)return;
 dst.push(snapshot());restore(src.pop());
}
function resetView(){cam.zoom=1;cam.panX=cam.panY=0;if(cam.mode==='3d')Spatial.reset();draw()}
function switchTab(newTab){
 tab=newTab;$('workspace').hidden=$('infoLine').hidden=tab!=='bench';$('analytics').hidden=tab!=='analysis';$('legacy').hidden=tab!=='legacy';
 if(tab!=='analysis')$('analytics').replaceChildren();
 head();if(tab==='legacy')window.showReference();else renderAll();
}
function head(){
 $('workTabs').innerHTML=[['bench','光学面包板','bench'],['analysis','仿真分析','chart'],['legacy','论文对照','book']].map(([k,t,i])=>btn('tab:'+k,t,i,t,tab===k?'active':'')).join('');
 $('fileActions').innerHTML=tab==='legacy'?btn('tab:bench','返回面包板','bench','','primary'):
 ico('guide','help','操作指南与模型范围')+sep+btn('open','<span class="captionBtn">打开</span>','file','打开项目','')+btn('save','<span class="captionBtn">保存</span>','save','保存项目 JSON','')+
 (tab==='bench'?btn('run','运行仿真','play','重新计算并查看分析','primary'):btn('export','导出结果','export','','primary'));
}
function bar(){
 const s=d.scene;
 $('benchBar').innerHTML=btn('project','<span class="cut">'+esc(d.name)+'</span>'+icon('down',14),'','项目管理','bare titleBtn')+
 `<span class="dim">${s.width} × ${s.height} mm</span>`+grow+
 btn('undo','','undo','撤销 · Ctrl+Z','ico',undo.length?'':'disabled')+btn('redo','','redo','重做 · Ctrl+Y','ico',redo.length?'':'disabled')+
 sep+ico('snap','snap','吸附到孔阵 · '+s.pitch+' mm',snap)+ico('labels','tag','切换元件标注',cam.labels)+ico('settings','gear','面包板设置');
 $('viewTools').innerHTML=[['top','俯视'],['side','侧视'],['3d','3D']].map(([k,v])=>btn('mode:'+k,v,k==='3d'?'cube':'',v,'bare'+(k===cam.mode?' active':''))).join('');
 $('mapTools').innerHTML=ico('smaller','minus','缩小')+(cam.mode==='3d'?'':btn('fit',Math.round(cam.zoom*100)+'%','','重置视图'))+ico('bigger','plus','放大')+sep+ico('fit','fit','适应窗口');
}
function draw(){
 if(tab!=='bench')return;
 const space=cam.mode==='3d';
 $('flat').hidden=space;$('perspective').hidden=!space;$('readXY').hidden=space;
 $('flat').parentElement.classList.toggle('space',space);
 if(space)Spatial.draw($('perspective'),d.scene,data.trace,sel,select);
 else B.draw($('flat'),d.scene,data.trace,sel,cam);
}
function select(id){sel=id;section='props';inspector();$('attributes').scrollTop=0;draw()}
const materials=[
 ['熔融石英','npri',1.48,'棱镜',''],['丙三醇','nliq',1.479,'浸没液','liquid'],['AZ MiR 701','npr',1.8,'正胶 · 假设','resist'],['石英基底','nsub',1.48,'基底','substrate']
];
function catalog(){
 $('libTabs').innerHTML=[['parts','元件'],['materials','材料'],['custom','我的']].map(([k,t])=>btn('lib:'+k,t,'',t,k===lib?'active':'')).join('');
 const q=$('query').value.trim().toLowerCase();
 $('query').placeholder=lib==='materials'?'搜索材料':'搜索元件或型号';
 let body='',group='';
 const row=(action,picture,title,note='',draggable=true)=>`<button class="lib" type="button" title="${esc(title)}" data-do="${action}" draggable="${draggable}">${picture}<span>${esc(title)}${note?'<small>'+esc(note)+'</small>':''}</span>${icon('plus',14)}</button>`;
 if(lib==='parts')for(const [k,[name,,g]] of Object.entries(P.types)){
  if(!(name+' '+g+' '+k).toLowerCase().includes(q))continue;
  if(g!==group){body+='<h4>'+icon('down',13)+g+'</h4>';group=g}
  body+=row('add:'+k,mini(k),name);
 }
 if(lib==='custom'){
  d.library.forEach((i,j)=>{
   if((i.name+' '+(i.model||'')+' '+i.type).toLowerCase().includes(q))body+='<div class="flex" style="gap:0">'+row('use:'+j,mini(i.type),i.name,i.model||P.types[i.type][0])+ico('forget:'+j,'bin','移出元件库')+'</div>';
  });
  if(!body&&!q)body='<div class="boxed">在右侧设置元件参数，点击“存入库”即可重复使用。</div>';
 }
 if(lib==='materials'){
  materials.forEach(([n,k,v,t,style],j)=>{if((n+t).toLowerCase().includes(q))body+=row('mat:'+j,'<i class="material '+style+'"></i>',n,t+' · '+v,false)});
  body+='<div class="boxed">应用到棱镜与曝光面。默认折射率沿用 325 nm 示例，可在属性中录入实测值或导入色散曲线。</div>';
 }
 $('catalogBody').innerHTML=(body||'<div class="boxed">未找到匹配项</div>')+`<div style="margin:15px 4px">${btn('custom','自定义元件','plus','','wide')}</div>`;
}
function add(type,base=null,at=null){
 const s=d.scene,ids=s.items.map(i=>i.id),prefix=P.types[type][1];let n=1;
 while(ids.includes(prefix+n))n++;
 const id=prefix+n;
 let x=s.width*.42,y=s.height*.5;
 if(at)[x,y]=at;
 else if(base&&base===cur()){x=base.x+s.pitch;y=base.y-s.pitch}
 else if(cur()&&cur().type!=='sample'){
  const c=cur(),a=c.yaw*Math.PI/180;
  x=c.x+120*Math.cos(a);y=c.y+120*Math.sin(a);
 }
 if(snap)[x,y]=[x,y].map(v=>Math.round(v/s.pitch)*s.pitch);
 const it=base?{...copy(base),id}:E.create(type,id,x,y);
 it.x=clamp(+x.toFixed(6),0,s.width);it.y=clamp(+y.toFixed(6),0,s.height);
 if(!at)for(let j=0;j<25&&s.items.some(o=>Math.hypot(it.x-o.x,it.y-o.y)<10);j++)it.y=(it.y+Math.min(s.pitch,50))%s.height;
 alter(()=>{s.items.push(it);sel=id;section='props'});
 $('attributes').scrollTop=0;
}
function applyMaterial(j){
 const dest=cur()?.type==='sample'?cur():d.scene.items.find(i=>i.type==='sample'&&i.enabled);
 if(!dest)return notify('先在面包板放置棱镜与曝光面');
 const [name,k,v]=materials[j];
 alter(()=>{sel=dest.id;section='props';dest.params[k]=v;if(dest.curves)delete dest.curves[k]});
 notify('已应用 '+name+' · '+v+'，可继续修改');
}
function processForm(){
 const panel=(name,keys)=>block(name,keys.split(' ').map(k=>field(k,'process',d.process)).join(''));
 const rates=d.process.rates;
 return panel('曝光设置','time ref')+panel('两臂干涉','phase coherence balance lloyd')+
 block('实测校准',btn('calibrate','标定辐照度与相位','focus','','wide')+(d.calibration.length?'<small>'+esc(d.calibration.at(-1))+'</small>':'<small>示例参数未做设备标定。</small>'))+
 block('正胶显影',field('dev','process',d.process)+
  (rates?'<small>实测速率表 · '+rates.length+' 点，0 至 '+rates.at(-1)[0]+' mJ/cm²</small>':
  ['threshold','gamma','rmax'].map(k=>field(k,'process',d.process)).join(''))+
  btn('rates',rates?'查看或移除曲线':'导入实测显影曲线','chart','','wide'))+
 panel('图案转移','etch rate select al')+
 block('',btn('processReset','恢复工艺默认值','undo','','wide'));
}
function inspector(){
 const i=cur(),sc=$('attributes').scrollTop;
 $('insTabs').innerHTML=[['props','元件属性'],['objects','对象 '+d.scene.items.length],['process','工艺设置']].map(([k,t])=>btn('sec:'+k,t,'',t,section===k?'active':'')).join('');
 let html='';
 if(section==='objects'){
  html=block('台面对象',d.scene.items.map(it=>btn('pick:'+it.id,mini(it.type)+'<span class="cut">'+esc(it.id+' · '+it.name)+'</span>'+grow+(it.enabled?'':'关'),'',it.name,'bare objectRow'+(sel===it.id?' active':''))).join('')||'暂无元件');
 }else if(section==='process')html=processForm();
 else if(!i)html=block('面包板',fact('长度',d.scene.width+' mm')+fact('宽度',d.scene.height+' mm')+fact('孔距',d.scene.pitch+' mm')+btn('settings','编辑台面','gear','','wide')+'<div class="boxed">选择元件查看位置与参数。拖动空白区域平移视图，滚轮缩放。</div>');
 else{
  const prop=k=>field(k,'item',i);
  html=block('',`<div class="propTitle">${mini(i.type)}<div style="flex:1;min-width:0"><input class="name" aria-label="元件名称" value="${esc(i.name)}" maxlength="60"><div class="minor">${esc(i.id)} · ${P.types[i.type][0]}</div></div><input type="checkbox" data-enable aria-label="启用元件" title="启用元件" ${i.enabled?'checked':''}></div>`+
   '<div class="toolrow">'+btn('duplicate','复制','copy','','')+btn('stash','存入库','star','','')+btn('remove','','bin','删除元件','ico danger')+'</div>');
  html+=block('空间位姿'+grow+btn('relative','相对定位'),'<div class="formGrid">'+['x','y','z','yaw','pitch','roll'].map(prop).join('')+'</div>'+
   (['mirror','splitter'].includes(i.type)?'<div class="toolrow">'+btn('aim','中心对准','focus','','')+btn('resetPose','复位姿态','undo','','bare')+'</div>':'')+
   '<small>位置单位 mm，角度单位 °。'+(i.type==='laser'||i.type==='sample'?'方位角沿光轴，从 +X 转向 +Y。':'方位角沿工作面法线，从 +X 转向 +Y。')+'</small>');
  const rows=P.keys(i.type).map(k=>{
   if(!i.curves?.[k])return field(k,'param',i.params);
   let value;try{value=fmt(P.evaluate(i.curves[k],data.p?.lambda||325),5)}catch{value='超范围'}
   return '<div class="fieldRow">'+P.specs[k][0]+btn('curve:'+k,value+' · 曲线','chart')+'</div>';
  }).join('');
  html+=block('光学参数'+grow+(P.curvesFor(i.type).length?btn('curve','光谱曲线'):''),
    prop('diameter')+rows+(i.type==='splitter'?'<small>透射率取 1 − 反射率，忽略镀膜相移。</small>':'')+
    (i.type==='mirror'?'<small>功率反射率范围 0 至 1。</small>':''));
  html+='<div class="propBlock" id="hitFacts"></div>';
  html+=block('实物信息','<input class="wide" id="modelName" placeholder="厂商 / 型号 / 标定编号" maxlength="100" value="'+esc(i.model)+'">');
 }
 $('attributes').innerHTML=html;$('attributes').scrollTop=sc;hitFacts();
}
function hitFacts(){
 if(!$('hitFacts')||!cur())return;
 const it=cur(),hits=data.trace.hits.filter(h=>h.id===sel),laser=it.type==='laser';
 let status=!it.enabled?'未启用':laser?'光源':hits.length?hits.length+' 次命中':'未命中';
 const title=it.type==='detector'?'口径内功率':'入射功率';
 $('hitFacts').innerHTML='<h4 class="flex">光束追迹'+grow+'<span class="minor">'+status+'</span></h4>'+
 (laser?fact('发射功率',fmt(it.enabled?it.params.power:0)+' mW'):
 fact(title,fmt(hits.reduce((a,h)=>a+h.power,0),5)+' mW')+hits.slice(0,3).map(h=>fact('偏心 / 光程',fmt(h.offset)+' / '+fmt(h.path)+' mm')).join(''))+
 btn('path','查看逐段追迹','arr','','bare');
}

function warnings(){
 const list=data.error?[data.error]:[...data.trace.warnings];
 if(data.S){
  if(!data.S.t.open)list.unshift('快门关闭或曝光时间为零，光强为预览。');
  if(data.S.vis<1e-6)list.push('无可见双臂条纹，请检查两臂是否到达曝光面。');
 }
 return list;
}
function summary(spark=true){
 const {S,F}=data;
 if(!S||!F){
  const hits=data.trace.hits.filter(h=>node(d.scene.items,h.id)?.type==='detector');
  return '<div class="boxed">'+esc(data.error||('探测器接收 '+fmt(hits.reduce((a,h)=>a+h.power,0),6)+' mW · '+data.trace.segments.length+' 段传播。添加棱镜与曝光面后可计算光场与形貌。'))+'</div>';
 }
 const a=F.xs.map((x,i)=>F.I[(F.m-1)*F.n+i]);
 const near=F.zs.map((z,j)=>F.I[j*F.n+Math.round(F.n/2)]*S.t.open/1000);
 const pulse=a.filter((_,i)=>i%4===0);
 const stripe='<div style="height:100%;background:linear-gradient(90deg,'+pulse.map(y=>`hsl(${191-20*y/(F.peak||1)} 64% ${16+y/(F.peak||1)*64}%)`).join(',')+')"></div>';
 const wave=(xs,color)=>{
  const lo=Math.min(...xs),hi=Math.max(...xs);
  const pts=xs.map((v,i)=>(i*170/(xs.length-1)).toFixed(2)+','+(27-(v-lo)/(hi-lo||1)*23).toFixed(2)).join(' ');
  return `<svg viewBox="0 0 170 30" preserveAspectRatio="none"><polygon points="0,30 ${pts} 170,30" fill="${color}" opacity=".1"/><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>`;
 };
 const metric=(name,n,unit,graph,title)=>'<div title="'+title+'">'+name+'<b>'+n+'<small>'+unit+'</small></b>'+(spark?'<div class="spark">'+graph+'</div>':'')+'</div>';
 return '<div class="values">'+metric('光栅周期 · X',S.vis<1e-6?'—':fmt(S.period),'nm',stripe,'胶顶横向光强分布')+metric('条纹可见度',fmt(S.vis*100,1),'%',wave(a,'#168d88'),'双臂入射可见度，曲线为胶顶横向光强')+metric('参考剂量',fmt(S.dose),'mJ/cm²',wave(near,'#c88626'),'平均入射剂量，曲线为中心纵向局部剂量')+metric('显影槽深',fmt(F.depth,1),'nm',wave(F.left,'#4a70b3'),'显影后正胶截面 · 模型预测')+'</div>';
}
function overview(){
 const flags=warnings(),n=flags.length;
 $('overview').innerHTML=`<div class="summaryTitle">仿真预览<span class="badgeLine ${n?'amber':''}"><i class="dot"></i>${n?'有 '+n+' 条提示':data.S?'双臂干涉':'几何追迹'}</span>${grow}${btn('run','查看分析','arr')}</div>`+summary();
 $('infoLine').innerHTML=(n?btn('warnings','<span class="badgeLine amber cut"><i class="dot"></i>'+esc(flags[0].slice(0,47))+'</span>','','查看全部提示'):'<span class="badgeLine"><i class="dot"></i>追迹完成</span>')+
 `<span class="lessImportant">${d.scene.items.length} 个元件 · ${data.trace.segments.length} 段光路</span>${grow}<span class="lessImportant">孔距 ${d.scene.pitch} mm</span><span class="cut">${d.calibration.length?'已记录 '+d.calibration.length+' 项标定':'示例参数 · 待实测标定'}</span><span class="lessImportant">${dirty?'有未导出的修改':'本地计算'}</span>`;
 $('readXY').textContent=cam.mode==='side'?'X–Z 侧视 · mm':'X–Y 俯视 · mm';
}
function analytics(){
 const cont=$('analytics');
 const top=['field','surface','path'].map((k,i)=>btn('result:'+k,['胶内光场','加工形貌','逐段追迹'][i],['chart','cube','list'][i],'','tab'+(k===analysis?' active':''))).join('');
 cont.innerHTML='<div class="analysisBar">'+btn('tab:bench','返回台面','bench')+sep+top+grow+'<span class="minor cut">'+esc(d.name)+'</span></div><div class="anaGrid"><div class="panel" id="analysisProps">'+processForm()+'</div><div id="analysisMain"><div id="anaStats"></div><div class="panel" id="anaContent"></div></div></div>';
 resultPlot();
}
function resultPlot(){
 const list=warnings();
 $('anaStats').innerHTML=summary(false)+(list.length?'<div class="warn">'+esc(list[0])+' '+btn('warnings','详情')+'</div>':'');
 Analysis.draw($('anaContent'),d,data,analysis);
}
function refresh(){
 data=P.compute(d);
 if(tab==='bench'){bar();draw();overview();hitFacts()}
 if(tab==='analysis')resultPlot();
}
function renderAll(){
 if(tab==='legacy')return;
 data=P.compute(d);
 if(tab==='bench'){bar();catalog();inspector();draw();overview()}
 else analytics();
}
function edit(t){
 const k=t.dataset.field,i=cur(),v=t.type==='checkbox'?t.checked:t.valueAsNumber;
 if(k){
  const dest=t.dataset.layer==='process'?d.process:t.dataset.layer==='param'?i.params:i;
  if(!P.validParam(k,v)||(k==='focus'&&(v===0||i.type==='collimator'&&v<0))){
   notify('请输入有效值，范围 '+P.specs[k][2]+' 至 '+P.specs[k][3]+(k==='focus'?'，焦距须非零，准直焦距须为正':''));t.value=dest[k];return;
  }
  alter(()=>{dest[k]=v;if(k==='diameter'&&i.type==='collimator')i.params.diam=v},false);
 }else if(t.hasAttribute('data-enable'))alter(()=>i.enabled=t.checked);
 else if(t.classList.contains('name'))alter(()=>i.name=t.value.trim());
 else if(t.id==='modelName')alter(()=>i.model=t.value.trim(),false);
}
$('shell').onchange=e=>edit(e.target);
$('query').oninput=catalog;
function show(title,inner,submit,label='确定'){
 const el=$('popup');
 if(el.open)el.close();
 el.innerHTML='<form><div class="boxTitle"><h2>'+esc(title)+'</h2>'+ico('close','close','关闭')+'</div>'+inner+
 '<div class="errorMsg" role="alert"></div>'+(submit?'<div class="dialogButtons">'+btn('close','取消','','','')+'<button class="primary">'+label+'</button></div>':'')+'</form>';
 el.querySelector('form').onsubmit=e=>{
  e.preventDefault();
  try{if(submit){submit(new FormData(e.target));el.close()}}catch(err){el.querySelector('.errorMsg').textContent=err.message}
 };
 el.showModal();
}
const txt=(key,label,value='',type='text',more='')=>`<label class="fieldRow">${label}<input name="${key}" type="${type}" value="${esc(value)}" ${more}></label>`;
const option=(v,t,yes=false)=>`<option value="${esc(v)}" ${yes?'selected':''}>${esc(t)}</option>`;
function projects(){
 show('项目管理','<p class="minor">当前项目 · '+esc(d.name)+'</p>'+
 btn('settings','项目名称与面包板尺寸','gear','','choice')+
 btn('poses','实测坐标表 · 导入与导出','list','','choice')+
 btn('new','新建空白面包板','plus','','choice')+
 btn('template','载入全息光刻示例','bench','','choice')+
 btn('open','从本机打开项目','file','','choice')+btn('save','保存完整项目','save','','choice')+
 '<div class="note">切换项目后可撤销。请先保存需要长期保留的修改。</div>');
}
function positions(){
 if(!d.scene.items.length)return notify('请先在台面上添加元件');
 const csv=P.poseCSV(d);
 show('实测坐标表','<p>先导出当前布局，在表格中填写实物坐标，再导入或粘贴。按编号和类型匹配，可仅保留要更新的行。坐标与口径用 mm，角度用 °。</p>'+
  '<div class="toolrow"><input id="poseFile" style="min-width:0;width:60%" type="file" accept=".csv,.txt">'+btn('poseDownload','下载模板','export','','')+'</div>'+
  '<textarea style="font:12px/1.8 Consolas,monospace;white-space:pre" name="positions" rows="10" id="poseText">'+esc(csv)+'</textarea>'+
  '<div class="note">以元件工作面中心为准。机架孔位需要换算光心偏移。录入后请检查命中和相位基准，必要时重新标定。</div>',f=>{
    const changed=P.withPoses(d,f.get('positions'));
    alter(()=>d=changed);notify('已更新台面位姿并重新追迹');
  },'应用坐标');
 $('poseFile').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  if(file.size>200000){$('popup').querySelector('.errorMsg').textContent='表格过大，请检查文件';return}
  const raw=await file.text();if($('poseText'))$('poseText').value=raw;
 };
}
function settings(){
 const s=d.scene;
 show('面包板设置',txt('name','项目名称',d.name,'text','required maxlength="60"')+
 [['width','长度'],['height','宽度'],['pitch','孔距']].map(([k,t])=>txt(k,t+' / mm',s[k],'number','required step="any" min="'+(k==='pitch'?1:100)+'" max="'+(k==='pitch'?500:10000)+'"')).join('')+
 '<label>测量条件与备注<textarea name="notes" maxlength="5000">'+esc(d.notes)+'</textarea></label>',form=>{
  const changed={...d,name:form.get('name').trim(),notes:form.get('notes'),scene:{...s,...Object.fromEntries(['width','height','pitch'].map(k=>[k,+form.get(k)]))}};
  P.validate(changed);alter(()=>d=changed);resetView();
 });
}
function relative(aim=false){
 const i=cur(),list=d.scene.items.filter(x=>x.id!==i.id);
 if(!list.length)return notify('至少需要另一个元件');
 const menu=(key,title,pre)=>'<label class="fieldRow">'+title+'<select name="'+key+'">'+list.map(q=>option(q.id,q.id+' · '+q.name,pre===q.id)).join('')+'</select></label>';
 const before=data.trace.segments.find(s=>s.toId===sel)?.fromId,after=data.trace.segments.find(s=>s.fromId===sel)?.toId;
 const fields=aim?menu('target','反射目标',after)+'<div class="note">按上游中心、镜心与目标中心计算法向。仅在此操作时改变角度，不持续跟随。偏轴入射请检查实际命中位置。</div>':
 ['x','y','z'].map(k=>txt(k,'Δ'+k.toUpperCase()+' / mm',0,'number','required step="any"')).join('')+'<small>绝对位置 = 参照元件光心 + 偏移量</small>';
 show(aim?'反射镜中心对准':'相对定位',menu('id',aim?'上游元件':'参照元件',before)+fields,f=>{
  const ref=node(list,f.get('id'));
  if(aim&&ref.id===f.get('target'))throw Error('请选择不同的上游和目标');
  const change=aim?E.aim(d.scene,ref.id,sel,f.get('target')):Object.fromEntries(['x','y','z'].map(k=>[k,ref[k]+Number(f.get(k))]));
  if(!aim&&['x','y','z'].some(k=>!P.validParam(k,change[k])||change[k]>({x:d.scene.width,y:d.scene.height,z:5000})[k]))throw Error('目标位置超出台面');
  alter(()=>Object.assign(i,change));
 });
}
function importRows(){
 $('curveFile').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  if(file.size>350000){$('popup').querySelector('.errorMsg').textContent='曲线文件过大';return}
  const raw=await file.text();if($('curveData'))$('curveData').value=raw;
 };
}
function rates(){
 const text=(d.process.rates||[]).map(v=>v.join(', ')).join('\n');
 show('实测显影曲线','<p>每行填局部剂量（mJ/cm²）与正胶溶解速率（nm/s），从零剂量开始，按剂量严格递增。填入同一工艺条件下的速率，勿用最终槽深代替。</p><input type="file" id="curveFile" accept=".csv,.txt"><textarea id="curveData" name="rows" rows="7" placeholder="dose_mJ_cm2,rate_nm_s">'+esc(text)+'</textarea><small>采用分段线性插值，禁止外推。清空并应用可恢复参数化显影模型。</small>',form=>{
  const raw=form.get('rows').trim(),points=raw?P.parseCurve('rmax',raw):null;
  alter(()=>{if(points)d.process.rates=points;else delete d.process.rates});
 },'应用');
 importRows();
}
function curve(key){
 const i=cur(),keys=P.curvesFor(i.type);key=key||keys[0];
 const str=k=>(i.curves?.[k]||[]).map(r=>r.join(', ')).join('\n');
 show('导入光谱曲线','<select id="curveKey" class="wide" name="key">'+keys.map(k=>option(k,P.specs[k][0],k===key)).join('')+'</select><p>每行填写波长（nm）与参数值，用逗号或空格分隔。反射率使用 0 至 1 的小数。范围内线性插值，禁止外推。</p><input type="file" id="curveFile" accept=".csv,.txt"><textarea id="curveData" name="rows" rows="7" placeholder="300, 0.92&#10;350, 0.97">'+esc(str(key))+'</textarea><small>清空数据并应用可恢复单值参数。</small>',f=>{
  const k=f.get('key'),raw=f.get('rows').trim(),points=raw?P.parseCurve(k,raw):null;
  alter(()=>{i.curves??={};if(points)i.curves[k]=points;else delete i.curves[k]});
 },'应用');
 $('curveKey').onchange=e=>$('curveData').value=str(e.target.value);
 importRows();
}
function calibration(){
 const {S,trace}=data,opd=trace.input?.opd;
 show('实测校准',fact('当前入射辐照度',fmt(S?.I0,4)+' μW/cm²')+fact('两臂等效光程差',fmt(opd,9)+' mm')+
 txt('measured','实测入射值 / μW·cm⁻²','','number','min="0.000001" step="any" placeholder="选填"')+
 '<label class="fieldRow">以当前光程差为零相位基准<input type="checkbox" name="zero" '+(Number.isFinite(opd)?'':'disabled')+'></label>'+
 '<div class="note">使用当前布局的实测双臂平均入射值，等比例更新全局辐照度系数。光程置零保留工艺中的附加相位。标定不会自动校正元件位置或显影曲线。</div>'+
 (d.calibration.length?'<details><summary>标定记录</summary>'+d.calibration.map(v=>'<p>'+esc(v)+'</p>').join('')+'</details>':''),f=>{
  const measured=Number(f.get('measured')),zero=f.has('zero');
  if(!measured&&!zero)throw Error('请填写实测值或选择光程置零');
  let ref=d.process.ref;
  if(measured){
   if(!(S?.I0>1e-9))throw Error('当前无有效入射光');
   ref=ref*measured/S.I0;
   if(!P.validParam('ref',ref))throw Error('输入超出标定范围');
  }
  alter(()=>{
   d.process.ref=ref;if(zero)d.scene.phaseRef=opd;
   d.calibration.push(new Date().toLocaleString()+' · '+(measured?'实测 '+measured+' μW/cm²，参考值 '+fmt(ref,5)+'。':'')+(zero?'光程基准 '+fmt(opd,9)+' mm':''));
   d.calibration=d.calibration.slice(-100);
  });
 },'记录并应用');
}

function save(name,content,type){
 const url=URL.createObjectURL(content instanceof Blob?content:new Blob([content],{type}));
 const a=document.createElement('a');a.href=url;a.download=d.name.replace(/[\\/:*?"<>|]/g,'_')+name;
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);
}
function exportMenu(){
 const menu=[['save','完整项目 · JSON'],['csv:path','光路命中点与功率 · CSV']];
 if(data.S)menu.push(['csv:field','光强、剂量与相位 · CSV'],['csv:profile','显影与刻蚀截面 · CSV']);
 if($('anaContent')?.querySelector('canvas'))menu.push(['png','当前分析图 · PNG']);
 show('导出仿真结果',menu.map(([action,t])=>btn(action,t,'export','','choice')).join(''));
}
function csv(key){
 const {S,F,trace}=data;
 let lines=[];
 if(key==='field'){
  lines=['x_nm,z_nm,I_uW_cm2,D_mJ_cm2,Ey_phase_rad'];
  for(let j=0;j<F.m;j++)for(let i=0;i<F.n;i++){
   const x=F.xs[i],z=F.zs[j],I=F.I[j*F.n+i],ph=S.phase(x,z);
   lines.push([x,z,I,I*S.t.open/1000,Number.isFinite(ph)?ph:''].join(','));
  }
 }else if(key==='profile'){
  lines=['x_nm,resist_nm,quartz_nm,al_top_nm',...F.xs.map((x,i)=>[x,F.left[i],F.quartz[i],F.quartz[i]+S.p.al].join(','))];
 }else lines=['component,arm,x_mm,y_mm,z_mm,power_mW,offset_mm,beam_radius_mm,path_mm',...trace.hits.map(h=>[h.id,h.arm,...h.point,h.power,h.offset,h.radius,h.path].join(','))];
 save('-'+key+'.csv','\uFEFF'+lines.join('\r\n'),'text/csv;charset=utf-8');
}
function png(){
 const nodes=[...$('anaContent').querySelectorAll('canvas')].filter(x=>x.width&&x.height);
 const cv=document.createElement('canvas');cv.width=Math.max(920,...nodes.map(n=>n.width))+60;cv.height=nodes.reduce((a,n)=>a+n.height+56,80);
 const c=cv.getContext('2d');c.fillStyle='white';c.fillRect(0,0,cv.width,cv.height);c.fillStyle='#183450';c.font='bold 19px Microsoft YaHei';
 c.fillText(d.name+'   '+data.p.lambda+' nm   '+data.S.t.open+' s   · 模型预测',30,34);
 let y=64;c.font='16px Microsoft YaHei';
 for(const n of nodes){c.fillText(n.dataset.label||n.ariaLabel||'',30,y+20);c.drawImage(n,30,y+31);y+=n.height+56}
 cv.toBlob(blob=>{if(blob)save('-'+analysis+'.png',blob)});
}
function load(project,id){
 P.validate(project);
 // 打开实验时保留本机已存的器件，避免下一次存入库时覆盖其它项目的元件。
 const known=new Set(project.library.map(q=>JSON.stringify(q)));
 try{
  const stored=JSON.parse(localStorage.getItem(localKey)||'[]');
  P.validate({...project,library:stored});
  const extra=stored.filter(q=>!known.has(JSON.stringify(q)));
  if(project.library.length+extra.length<=250)project.library.push(...extra);
 }catch{}
 alter(()=>{d=project;sel=id||d.scene.items[0]?.id||null;section='props';lib='parts'});
 $('query').value='';cam.mode='top';resetView();switchTab('bench');
}
$('openProject').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 try{
  if(file.size>16*1024*1024)throw Error('项目文件超过 16 MB');
  const project=P.validate(JSON.parse(await file.text()));
  load(project);dirty=false;overview();notify('已恢复项目与参数，结果已重新计算');
 }catch(err){notify('未载入 · '+err.message)}finally{e.target.value=''}
};
function runAction(action){
 const [a,k]=action.split(':'),i=cur();
 if(a==='poseDownload')return save('-positions.csv','\uFEFF'+P.poseCSV(d),'text/csv;charset=utf-8');
 if($('popup').open)$('popup').close();
 switch(a){
 case 'tab':switchTab(k);break;
 case 'run':case 'path':analysis=a==='path'||!data.S?'path':'field';switchTab('analysis');break;
 case 'result':analysis=k;analytics();break;
 case 'lib':lib=k;$('query').value='';catalog();break;
 case 'sec':section=k;inspector();$('attributes').scrollTop=0;break;
 case 'project':projects();break;
 case 'settings':settings();break;
 case 'poses':positions();break;
 case 'new':case 'template':{const q=P.fresh(a==='new');q.library=copy(d.library);load(q,a==='new'?null:'M1');break}
 case 'add':add(k);break;
 case 'use':{const libItem=d.library[+k];add(libItem.type,libItem);break}
 case 'mat':applyMaterial(+k);break;
 case 'forget':show('移出元件库','<p>'+esc(d.library[+k].name)+' 将从本机元件库移除，已放置的元件保留。</p>',()=>{alter(()=>d.library.splice(+k,1));storeLib()},'移除');break;
 case 'custom':
  show('新建自定义元件','<label class="fieldRow">物理模型<select name="type">'+Object.keys(P.types).map(t=>option(t,P.types[t][0],t===i?.type)).join('')+'</select></label>'+txt('name','元件名称','','text','required maxlength="50"')+txt('model','厂商或型号','','text','maxlength="100"')+'<div class="note">添加后可设置位置、性能和实测曲线，点击“存入库”保存为个人元件。</div>',f=>{
   const type=f.get('type'),it=E.create(type,'custom',0,0);it.name=f.get('name').trim();it.model=f.get('model');if(!it.name)throw Error('请输入名称');add(type,it);
  },'添加到台面');break;
 case 'stash':if(i)show('保存个人元件',txt('name','库中名称',i.name,'text','required maxlength="60"')+'<p>保存光学参数、几何尺寸、型号与曲线到本机库及当前项目。新实例可独立调整。</p>',f=>{
   const entry=copy(i);entry.name=f.get('name').trim();entry.enabled=true;
   if(!entry.name||d.library.length>=250)throw Error('请填写名称，库容量为 250 个元件');
   alter(()=>{d.library.push(entry);lib='custom';$('query').value=''});storeLib();
  },'保存');break;
 case 'pick':select(k);$('attributes').scrollTop=0;break;
 case 'duplicate':if(i)add(i.type,i);break;
 case 'remove':if(i)alter(()=>{d.scene.items=d.scene.items.filter(q=>q.id!==sel);sel=null;section='objects'});break;
 case 'resetPose':if(i)alter(()=>{const obj=E.template().items.find(q=>q.id===sel&&q.type===i.type)??E.create(i.type,sel,0,0);for(const k of ['yaw','pitch','roll'])i[k]=obj[k]});break;
 case 'relative':relative();break;
 case 'aim':relative(true);break;
 case 'calibrate':calibration();break;
 case 'rates':rates();break;
 case 'curve':curve(k);break;
 case 'processReset':alter(()=>{d.process=P.fresh().process;if(d.calibration.length)d.calibration.push('已恢复默认工艺与参考辐照度，保留光程基准');d.calibration=d.calibration.slice(-100)});break;
 case 'warnings':show('光路检查',warnings().map(t=>'<p>'+esc(t)+'</p>').join('')+btn('path','检查逐段追迹','arr','','choice'));break;
 case 'guide':
  show('使用光学实验台','<p><b>搭建光路</b>　点击或拖入元件，拖动元件可移动，拖选中元件的绿色圆点可旋转。用数值框精调坐标和姿态。滚轮缩放、拖动空白处平移、双击空白处复位。蓝绿色与橙色光束区分两臂。</p><p><b>复现实验</b>　试将 M1 方位角从 35° 改成 35.1°，观察剂量和槽深，再按 Ctrl+Z 撤销。中心对准只在点击时反算镜面法向。未命中时请检查坐标、有效口径与高度。</p><p><b>保存与分析</b>　Ctrl+S 保存项目。项目名称菜单可新建空白台面、载入示例或修改尺寸。仿真分析使用当前台面，论文对照使用独立的 v2 参数。</p><p><b>模型范围</b>　台面尺寸与元件位置为示例。中心光线结合近轴高斯光束，曝光端计算最多两路同源光的局部矢量干涉。孔边衍射、机械碰撞和镀膜相移未建模。支架、图标、光束线宽为示意。三维形貌沿截面拉伸，槽深须实测标定。</p>');break;
 case 'mode':cam.mode=k;bar();resetView();overview();break;
 case 'labels':cam.labels=!cam.labels;bar();draw();break;
 case 'fit':resetView();bar();break;
 case 'smaller':case 'bigger':zoom(a==='bigger'?1.2:1/1.2);break;
 case 'snap':snap=!snap;bar();notify(snap?'拖动时吸附到孔位，按住 Alt 可临时关闭':'已关闭孔位吸附');break;
 case 'undo':goBack();break;
 case 'redo':goBack(false);break;
 case 'save':{
  try{P.validate(d);const raw=JSON.stringify(d,null,2);if(new Blob([raw]).size>16*1024*1024)throw Error('项目过大，请精简曲线或个人元件库');
   save('.hololab.json',raw,'application/json');dirty=false;if(tab==='bench')overview();notify('已生成完整项目文件');
  }catch(e){notify(e.message)}break;
 }
 case 'open':$('openProject').click();break;
 case 'export':exportMenu();break;
 case 'csv':csv(k);break;
 case 'png':png();break;
 }
}
document.addEventListener('click',e=>{
 const t=e.target.closest('[data-do]');
 if(t&&!t.disabled){e.preventDefault();runAction(t.dataset.do)}
});
function zoom(factor,center){
 if(cam.mode==='3d')return Spatial.zoom(factor);
 const z=cam.zoom;cam.zoom=clamp(cam.zoom*factor,.35,16);
 if(center){
  const [x,y]=center,ratio=cam.zoom/z;
  cam.panX+=(x-$('flat').clientWidth/2-7-cam.panX)*(1-ratio);
  cam.panY+=(y-$('flat').clientHeight/2+4-cam.panY)*(1-ratio);
 }
 draw();bar();
}
const local=e=>{const box=$('flat').getBoundingClientRect();return [e.clientX-box.left,e.clientY-box.top]};
const flat=$('flat');
flat.onwheel=e=>{e.preventDefault();zoom(e.deltaY<0?1.14:1/1.14,local(e))};
flat.ondblclick=e=>{if(!e.target.closest('[data-item]')){resetView();bar()}};
flat.onpointerdown=e=>{
 if(e.button!==0||drag)return;
 const q=e.target.closest('[data-item]'),turn=e.target.closest('[data-turn]'),[x,y]=local(e);
 flat.setPointerCapture(e.pointerId);
 if(q){
  if(sel!==q.dataset.item||section!=='props')$('attributes').scrollTop=0;
  sel=q.dataset.item;section='props';inspector();
  drag={kind:turn?'rotation':'translate',id:e.pointerId,x,y,old:snapshot(),item:copy(cur())};draw();
 }else drag={kind:'pan',id:e.pointerId,x,y,px:cam.panX,py:cam.panY};
};
flat.onpointermove=e=>{
 if(!cam.unproject)return;
 const [x,y]=local(e),[u,v]=cam.unproject(x,y);
 $('readXY').textContent='X '+fmt(u,1)+'   '+(cam.mode==='side'?'Z':'Y')+' '+fmt(v,1)+' mm';
 if(!drag||drag.id!==e.pointerId)return;
 const a=drag,dx=x-a.x,dy=y-a.y;
 if(!a.moved&&Math.hypot(dx,dy)<3)return;
 a.moved=true;
 if(a.kind==='pan'){cam.panX=a.px+dx;cam.panY=a.py+dy;draw();return}
 const i=cur(),s=d.scene;
 if(a.kind==='rotation'){
  const angle=Math.atan2(v-i.y,u-i.x)*180/Math.PI;
  i.yaw=e.shiftKey?Math.round(angle/5)*5:+angle.toFixed(4);
 }else{
  const quant=t=>snap&&!e.altKey?Math.round(t/s.pitch)*s.pitch:+t.toFixed(5);
  i.x=clamp(quant(a.item.x+dx/cam.s),0,s.width);
  if(cam.mode==='side')i.z=clamp(quant(a.item.z-dy/cam.s),0,5000);
  else i.y=clamp(quant(a.item.y-dy/cam.s),0,s.height);
 }
 cancelAnimationFrame(renderId);
 renderId=requestAnimationFrame(()=>{
  if(!drag)return;
  data=P.compute(d,true);draw();hitFacts();
  for(const k of ['x','y','z','yaw']){const el=document.querySelector('#attributes [data-field="'+k+'"]');if(el)el.value=i[k]}
  $('overview').querySelector('.summaryTitle .badgeLine').textContent='拖动中 · 松开后更新';
 });
};
function release(e,cancel=false){
 if(!drag||drag.id!==e.pointerId)return;
 const a=drag;drag=null;cancelAnimationFrame(renderId);
 if(a.kind==='pan'){if(!a.moved)select(null);return}
 if(cancel)d=JSON.parse(a.old.str);else remember(a.old);
 refresh();inspector();
}
flat.onpointerup=e=>release(e);flat.onpointercancel=e=>release(e,true);
$('catalogBody').ondragstart=e=>{
 const target=e.target.closest('.lib');if(!target)return;
 e.dataTransfer.setData('text/plain',target.dataset.do);e.dataTransfer.effectAllowed='copy';
};
flat.ondragover=e=>{e.preventDefault();e.dataTransfer.dropEffect='copy'};
flat.ondrop=e=>{
 e.preventDefault();const [a,key]=e.dataTransfer.getData('text/plain').split(':'),where=cam.unproject(...local(e));
 if(cam.mode==='side')return notify('请切到俯视图放置元件');
 if(a==='add'&&Object.hasOwn(P.types,key))add(key,null,where);
 if(a==='use'&&d.library[+key])add(d.library[+key].type,d.library[+key],where);
};
window.addEventListener('keydown',e=>{
 if(tab==='legacy'||$('popup').open||drag)return;
 if(e.key==='Enter'&&!e.isComposing&&e.target.matches('#shell input:not([type=checkbox])')){e.preventDefault();e.target.blur();return}
 const ctrl=e.ctrlKey||e.metaKey,k=e.key.toLowerCase();
 if(ctrl&&k==='s'){e.preventDefault();document.activeElement.blur();runAction('save');return}
 if(e.target.closest('input,select,textarea,[contenteditable]'))return;
 if(ctrl&&['z','y'].includes(k)){e.preventDefault();goBack(k==='z'&&!e.shiftKey);return}
 if(tab!=='bench')return;
 if(e.key==='Delete'&&cur())runAction('remove');
 if(ctrl&&k==='d'&&cur()){e.preventDefault();runAction('duplicate')}
 if(e.key==='Escape')select(null);
 if(cur()&&e.key.startsWith('Arrow')){
  e.preventDefault();const axis=['ArrowUp','ArrowDown'].includes(e.key)?(cam.mode==='side'?'z':'y'):'x';
  const step=e.shiftKey?1:(e.altKey ? .001 : .1);
  alter(()=>cur()[axis]=+(cur()[axis]+(['ArrowUp','ArrowRight'].includes(e.key)?step:-step)).toFixed(9));
 }
});
let timer;
window.addEventListener('resize',()=>{clearTimeout(timer);timer=setTimeout(()=>{if(tab==='bench')draw();if(tab==='analysis')resultPlot()},100)});
head();renderAll();
})();
