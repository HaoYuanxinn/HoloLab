/* 实验文件、参数单位和校准。数据不依赖 DOM，所有视图共用。 */
(function(G){
'use strict';
const H=G.Holo,E=G.BenchEngine;
const types={
 laser:['激光器','L','光源与调制','lambda power waist'],hwp:['半波片与快门','W','光源与调制','plate hwp shutter'],
 filter:['空间滤波器','F','整形与传输','filter pin spot'],collimator:['准直透镜','C','整形与传输','focus'],
 lens:['薄透镜','T','整形与传输','focus'],mirror:['反射镜','M','整形与传输','reflectivity'],splitter:['分光镜','B','整形与传输','reflectivity'],
 mask:['双孔光阑','A','光阑与探测','stop gap size stray'],aperture:['圆孔光阑','P','光阑与探测',''],
 detector:['探测器','D','光阑与探测',''],sample:['棱镜与曝光面','S','光阑与探测','phi nx ny npri nliq npr nsub height absorb reflect']
};
const specs={
 lambda:['波长','nm',100,2500,1],power:['功率','mW',0,1e6,1],waist:['束腰半径','mm',.001,500,.1],
 plate:['插入半波片'],hwp:['快轴角','°',-360,360,.1],shutter:['允许曝光'],filter:['插入针孔'],pin:['针孔直径','μm',.01,5000,.5],spot:['焦斑半径','μm',.01,500,.1],
 focus:['焦距','mm',-1e5,1e5,1],stop:['插入双孔'],gap:['孔心间距','mm',.01,500,.5],size:['孔形缩放','×',.01,50,.01],stray:['散射背景','%',0,100,1],
 reflectivity:['功率反射率','',0,1,.01],phi:['底面倾角','°',-90,90,.01],nx:['法向量 Nx','',-1,1,.0001],ny:['法向量 Ny','',-1,1,.0001],
 npri:['棱镜折射率','',1,5,.001],nliq:['浸没液折射率','',1,5,.001],npr:['胶折射率','',1,5,.001],nsub:['基底折射率','',1,5,.001],
 height:['胶层厚度','nm',1,10000,1],absorb:['吸收系数','μm⁻¹',0,100,.01],reflect:['基底一次反射'],
 time:['曝光时间','s',0,1e6,1],ref:['参考辐照度','μW/cm²',0,1e7,1],phase:['附加相位','°',-360,360,1],
 coherence:['互相干度','',0,1,.01],balance:['上臂功率倍率','×',0,10,.01],lloyd:['开启反射臂'],
 dev:['显影时间','s',0,1e4,.1],threshold:['半速剂量 D₅₀','mJ/cm²',.001,1e5,.1],gamma:['溶解指数','',.1,50,.1],
 rmax:['饱和速率','nm/s',0,1e4,1],etch:['刻蚀时间','s',0,1e5,1],rate:['刻蚀速率','nm/s',0,1000,.01],select:['石英 / 胶选择比','',0,100,.1],al:['沉积铝厚','nm',0,1e4,1],
 x:['X','mm',0,10000,1],y:['Y','mm',0,10000,1],z:['Z','mm',0,5000,1],yaw:['方位角','°',-360,360,.1],pitch:['俯仰角','°',-90,90,.1],roll:['滚转角','°',-360,360,.1],
 diameter:['有效口径','mm',.001,2500,1]
};
const processKeys='time ref phase coherence balance lloyd dev threshold gamma rmax etch rate select al'.split(' ');
const keys=type=>types[type][3].split(' ').filter(Boolean);
const copy=obj=>JSON.parse(JSON.stringify(obj));
function fresh(blank=false){
 const scene=E.template();
 if(blank){scene.items=[];scene.phaseRef=0}
 return {version:3,name:blank?'空白光学实验':'空间偏振全息光刻',scene,process:Object.fromEntries(processKeys.map(k=>[k,H.defaults[k]])),library:[],calibration:[],notes:''};
}
function validParam(k,v){
 const spec=specs[k];
 return spec && (spec.length===1?typeof v==='boolean':Number.isFinite(v)&&v>=spec[2]&&v<=spec[3]);
}
function checkCurve(key,points){
 if(!Array.isArray(points)||points.length<2||points.length>5000)throw Error('曲线需要 2 至 5000 行数据');
 let last=key==='rmax'?-1:0;
 for(const row of points){
  if(!Array.isArray(row)||row.length!==2||!Number.isFinite(row[0])||row[0]<=last||!validParam(key,row[1]))throw Error(key==='rmax'?'请按剂量升序填写非负速率，每行两个数':'波长须为递增正数，参数须在允许范围内');
  last=row[0];
 }
 if(key==='rmax'&&points[0][0]!==0)throw Error('首行请提供零剂量时的溶解速率');
 return points;
}
function parseCurve(key,text){
 const rows=text.trim().split(/\r?\n/).filter(x=>x.trim()).map(x=>x.trim().split(/[,，;\s]+/));
 if(rows[0]&&isNaN(Number(rows[0][0])))rows.shift();
 return checkCurve(key,rows.map(r=>r.map(v=>v===''?NaN:Number(v))));
}
function evaluate(points,lambda){
 if(lambda<points[0][0]||lambda>points.at(-1)[0])throw Error('波长超出曲线范围 '+points[0][0]+' – '+points.at(-1)[0]+' nm');
 const j=points.findIndex(r=>r[0]>=lambda);
 if(!j)return points[0][1];
 const [x,a]=points[j-1],[y,b]=points[j];return a+(b-a)*(lambda-x)/(y-x);
}
const curvesFor=type=>keys(type).filter(k=>['npri','npr','nsub','nliq','reflectivity','absorb','focus'].includes(k));
function validateItem(it){
 if(!it||typeof it.type!=='string'||!Object.hasOwn(types,it.type)||typeof it.id!=='string'||!/^[a-zA-Z0-9_][-a-zA-Z_0-9]{0,35}$/.test(it.id)||typeof it.name!=='string'||!it.name.trim()||it.name.length>90||typeof it.enabled!=='boolean'||!it.params)throw Error('元件数据不完整');
 for(const k of ['x','y','z','yaw','pitch','roll','diameter'])if(!validParam(k,it[k]))throw Error(it.id+' 的 '+k+' 越界');
 for(const k of keys(it.type))if(!validParam(k,it.params[k]))throw Error(it.id+' 参数无效 '+k);
 if(keys(it.type).includes('focus')&&(!it.params.focus||it.type==='collimator'&&it.params.focus<0))throw Error('焦距须非零，准直焦距须为正');
 for(const [k,v] of Object.entries(it.curves||{})){
  if(!curvesFor(it.type).includes(k))throw Error('不支持的曲线参数');
  checkCurve(k,v);
 }
 if(it.model!=null&&typeof it.model!=='string')throw Error('型号格式无效');
}
function validate(d){
 if(d?.version!==3||typeof d.name!=='string'||!d.name.trim()||d.name.length>90||!d.scene||!d.process||!Array.isArray(d.library)||d.library.length>250)throw Error('请选择 HoloLab v3 项目文件。旧参数可在论文对照中打开。');
 const s=d.scene;
 if(![s.width,s.height,s.pitch,s.phaseRef].every(Number.isFinite)||s.width<100||s.height<100||s.width>10000||s.height>10000||s.pitch<1||s.pitch>500||!Array.isArray(s.items)||s.items.length>200)throw Error('面包板参数无效或元件过多');
 const ids=new Set();
 for(const it of s.items){
  validateItem(it);
  if(ids.has(it.id)||it.x>s.width||it.y>s.height)throw Error('元件编号重复或位置超出面包板');
  ids.add(it.id);
 }
 for(const it of d.library)validateItem(it);
 for(const k of processKeys)if(!validParam(k,d.process[k]))throw Error('工艺参数无效 '+k);
 if(d.process.rates!=null)checkCurve('rmax',d.process.rates);
 if(!Array.isArray(d.calibration)||d.calibration.length>100||d.calibration.some(v=>typeof v!=='string')||typeof d.notes!=='string')throw Error('标定记录无效');
 return d;
}
// 只更新台面位姿。导入前验证整表，避免一部分实物数据静默覆盖已有布局。
const poseHeader='id,type,x_mm,y_mm,z_mm,yaw_deg,pitch_deg,roll_deg,diameter_mm';
const axes=['x','y','z','yaw','pitch','roll','diameter'];
function poseCSV(project){
 return [poseHeader,...project.scene.items.map(i=>[i.id,i.type,...axes.map(k=>i[k])].join(','))].join('\r\n');
}
function withPoses(project,text){
 const next=copy(project),seen=new Set(),lines=text.trim().split(/\r?\n/).filter(x=>x.trim());
 const split=line=>line.trim().split(/[,，\t]/).map(s=>s.trim().replace(/^"(.*)"$/,'$1'));
 if(lines.length<2||split(lines[0]).join(',')!==poseHeader)throw Error('需要表头和数据行，请按导出表的列顺序填写');
 for(const [n,line] of lines.slice(1).entries()){
  const [id,type,...cells]=split(line);
  const item=next.scene.items.find(v=>v.id===id);
  if(!item||item.type!==type||seen.has(id))throw Error('第 '+(n+2)+' 行元件不存在、类型不符或编号重复');
  if(cells.length!==axes.length||cells.some(v=>!v||!Number.isFinite(Number(v))))throw Error(id+' 的坐标、角度及口径须为数值');
  axes.forEach((key,j)=>item[key]=Number(cells[j]));
  if(item.type==='collimator')item.params.diam=item.diameter;
  seen.add(id);
 }
 return validate(next);
}
function prepare(project){
 const scene=copy(project.scene),p={...H.defaults};
 for(const key of processKeys)p[key]=project.process[key];
 if(project.process.rates)p.rates=project.process.rates;
 const active=scene.items.filter(i=>i.enabled);
 const lambda=active.find(i=>i.type==='laser')?.params.lambda??p.lambda;
 if(active.some(i=>i.curves&&Object.keys(i.curves).length)&&active.some(i=>i.type==='laser'&&i.params.lambda!==lambda))throw Error('使用光谱曲线时请保留单一工作波长');
 const seen=new Set();
 for(const i of active){
  for(const [key,curve] of Object.entries(i.curves||{})){
   try{i.params[key]=evaluate(curve,lambda)}catch(e){throw Error(i.id+' · '+e.message)}
   if(key==='focus'&&(!i.params.focus||(i.type==='collimator'&&i.params.focus<0)))throw Error(i.id+' · 当前波长的焦距无效');
  }
  if(i.type==='collimator')i.params.diam=i.diameter;
  if(!seen.has(i.type)&&['laser','hwp','filter','collimator','mask','sample'].includes(i.type)){
   for(const k of keys(i.type))p[k]=i.params[k];
   if(i.type==='collimator')p.diam=i.diameter;
   seen.add(i.type);
  }
 }
 return {scene,p};
}
function compute(project,fast=false){
 let trace={hits:[],warnings:[],segments:[],input:null},p,S,F;
 try{
  const data=prepare(project);p=data.p;trace=E.trace(data.scene,p);
  if(!fast&&trace.input){
   p.lambda=trace.input.lambda??p.lambda;
   p.shutter=trace.input.shutter??p.shutter;
   S=H.solveBench(p,trace.input);F=H.process(S);
   if(!Number.isFinite(F.peak)||!Number.isFinite(S.dose)||!Number.isFinite(F.depth))throw Error('当前组合超出数值范围');
  }
  return {trace,p,S,F};
 }catch(e){return {trace,p,error:e.message}}
}
G.Project={types,specs,keys,processKeys,copy,fresh,validate,validParam,parseCurve,evaluate,curvesFor,prepare,compute,poseCSV,withPoses};
})(globalThis);
