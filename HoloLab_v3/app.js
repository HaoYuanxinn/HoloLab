(()=>{
'use strict';
const $=id=>document.getElementById(id),H=Holo,C=PlotLab,D=H.defaults;
const fixed=(x,n=2)=>Number.isFinite(x)?x.toFixed(n):'—',pct=x=>x==null?'—':fixed(x*100,2)+'%',vec=v=>v.map(x=>fixed(x,4)).join(' , ');
const names=['氦镉激光器','半波片与快门','空间滤波器','扩束准直透镜','双孔光阑','调节镜组与洛埃镜','棱镜与浸没层','曝光与显影'];
const desc=['线偏振 · 相干长度 > 30 cm','λ/2 波片 · 快门响应 10 ms','LMU-20X-UVB · 焦面针孔','LA4246-UV · 高斯束准直','式 (3-38) · 平行四边形通孔','式 (3-35) · 两路对称干涉','六面体棱镜 · 丙三醇 · 石英','AZ MiR 701 正胶 · ZX-238'];
let p={...D},stage=6,view='field',field='I',layer='film',probe={i:200,j:65},yaw=24,tilt=34,S,F,valid=false,raf,toastTimer;
const specs={
 lambda:['波长 λ',300,390,1,'nm'],power:['激光功率',0,100,.5,'mW'],waist:['源面光束半径',.1,5,.1,'mm'],
 hwp:['半波片快轴角',0,90,.1,'°'],time:['曝光时间',0,180,1,'s'],ref:['基准辐照度',0,600,1,'μW/cm²'],
 pin:['针孔直径',.5,30,.5,'μm'],spot:['基准焦斑半径',.5,8,.1,'μm'],
 focus:['准直焦距',100,900,5,'mm'],diam:['有效口径',1,100,1,'mm'],offset:['横向偏心',-25,25,.5,'mm'],
 size:['通孔缩放',.3,1.5,.01,'×'],gap:['两孔中心距',15,65,.5,'mm'],stray:['散射背景占比',0,40,1,'%'],
 theta1:['调节镜 θ₁',0,45,.005,'°'],theta2:['调节镜 θ₂',0,45,.005,'°'],
 balance:['反射臂相对功率',0,1.5,.01,'×'],phase:['两臂相位差',-180,180,1,'°'],coherence:['互相干度',0,1,.01,''],
 phi:['底面倾角 φ',0,50,.01,'°'],alpha:['胶内旋转角 α',0,55,.01,'°'],period:['目标周期 Λ',115,400,.1,'nm'],
 nx:['左面法向量 Nx',-.85,-.25,.0001,''],ny:['左面法向量 Ny',.15,.78,.0001,''],
 npri:['棱镜折射率',1.3,1.8,.001,''],nliq:['浸没液折射率',1,1.7,.001,''],npr:['胶折射率 · 假设',1.5,2.1,.001,''],nsub:['基底折射率',1.3,2,.001,''],
 height:['初始胶厚',50,500,2,'nm'],absorb:['吸收系数',0,5,.01,'μm⁻¹'],dev:['显影时间',0,15,.1,'s'],threshold:['半速剂量 D₅₀',1,60,.1,'mJ/cm²'],gamma:['溶解曲线指数',1,15,.1,''],rmax:['饱和溶解速率',1,100,.5,'nm/s'],
 etch:['RIE 时间',0,120,1,'s'],rate:['石英刻蚀速率',.1,8,.01,'nm/s'],select:['石英 / 胶选择比',.1,3,.1,''],al:['铝层厚度',0,100,1,'nm']};
const switches={plate:'插入半波片',shutter:'允许快门曝光',filter:'启用针孔',stop:'插入双孔光阑',lloyd:'启用洛埃镜反射臂',reflect:'计入基底一次反射'};
function note(s){return `<div class="note">${s}</div>`}
function seg(key,arr,sel){
 return `<div class="seg">${arr.map(([id,label])=>`<button data-${key}="${id}" aria-pressed="${id===sel}">${label}</button>`).join('')}</div>`
}
function knobs(...keys){
 return keys.map(k=>{
  if(k in switches)return `<label class="toggle">${switches[k]} <input id="b-${k}" data-key="${k}" type="checkbox" ${p[k]?'checked':''}></label>`;
  const [name,min,max,step,unit]=specs[k],arg=`data-key="${k}" min="${min}" max="${max}" step="${step}" value="${p[k]}" aria-label="${name}"`;
  return `<div class="knob"><div class="control"><label for="r-${k}">${name}</label><span class="num"><input type="number" id="n-${k}" ${arg}>${unit}</span></div><input type="range" id="r-${k}" ${arg}></div>`
 }).join('')
}
function group(title,inner){return `<details><summary>${title}</summary>${inner}</details>`}
function toast(s){$('toast').hidden=false;$('toast').textContent=s;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3200)}
function sidebar(){
 $('sideTitle').innerHTML=`<div class="row"><span class="badge">0${stage+1}</span><h2>${names[stage]}</h2><span class="grow"></span><button class="link" id="again">复位</button></div><p class="caption">${desc[stage]}</p>`;
 let h='',K=knobs,local='';
 switch(stage){
 case 0: h=K('lambda','power','waist')+note('输入为竖直线偏振。物镜焦斑随输入束腰增大而缩小。改变波长时不自动拟合色散。');break;
 case 1: h=K('plate')+(p.plate?K('hwp'):'')+K('shutter','time')+note('快轴角相对初始偏振方向计。45° 转为水平 s 偏振。关快门时保留开闸光场预览，剂量为零。');break;
 case 2: h=K('filter')+(p.filter?K('pin'):'')+K('spot')+note('基准焦斑对应 325 nm、1.2 mm 入射半径。按高斯包络积分估算针孔透过率，忽略高频噪声。');break;
 case 3: h=K('focus','diam','offset')+note('以焦面高斯腰斑估计准直包络。口径截断与偏心会改变后续两孔的通光量。');break;
 case 4: h=K('stop')+(p.stop?K('size','gap'):K('stray'))+note(p.stop?'上孔通向洛埃镜，下孔直入棱镜。孔心距是可调假设。孔形采用式 (3-38) 四顶点。':'移除光阑后保留两路基准接收区，另加非相干背景。散射比例为示意值。');break;
 case 5: h=K('theta1','theta2','lloyd')+(p.lloyd?K('balance','phase','coherence'):'')+note('θᵢₙ = 90° − 2(θ₁ − θ₂)。两镜初值是满足该关系的一组示例解。'+(p.mode==='ideal'?'胶内目标模式下镜角不决定周期。':'默认对准中心，未建模镜距和走离。'));break;
 case 6:
 h=seg('mode',[['trace','正向追迹'],['ideal','胶内目标']],p.mode);
 if(p.mode==='trace')h+=K('phi')+`<div class="cap"><span class="small">空气角由镜组决定</span><button class="link" id="mirrors">调节镜组 →</button></div><div class="cap"><button class="link" id="aim">固定 θ₂，反算 180 nm 对应的 θ₁</button></div>`;
 else h+=K('period','alpha')+`<div class="cap"><button class="link" id="zero">共面 0°</button><button class="link" id="paper">论文 34.68°</button><button class="link" id="opt">扫描最优角</button></div>`;
 h+=K('reflect','npr','nsub');
 if(p.mode==='trace')h+=group('棱镜主面与浸没层',K('nx','ny','npri','nliq'));
 h+=note(p.mode==='trace'?'空气 → 棱镜 → 浸没液 → 光刻胶。周期与 α 由折射追迹计算。切到「胶内目标」可复现图 3.9。':'固定周期与胶内角，沿用上游两臂功率，绕过棱镜几何约束。用于隔离偏振调制效应。');
 break;
 case 7:h=K('time','ref','height','dev')+group('正胶响应 · 未标定',K('threshold','gamma','rmax','absorb'))+group('图案转移 · 几何近似',K('etch','rate','select','al'))+note('以论文 §4.1 的 220 μW/cm² 作为默认配置下双臂合计参考值。局部光强随干涉位置变化。');break;
 }
 if(stage<=5) local=`<h3>${['源面光斑','偏振后光斑','焦面强度','准直光斑','光阑出射','两臂通光'][stage]} <span class="small">· 相对值</span></h3><canvas id="local"></canvas>`;
 $('portview').innerHTML=local;$('controls').innerHTML=h;
 $('again').onclick=()=>{
   const groups=[['lambda','power','waist'],['plate','shutter','hwp','time'],['filter','pin','spot'],['focus','diam','offset'],['stop','gap','size','stray'],['theta1','theta2','balance','phase','coherence','lloyd'],['mode','phi','nx','ny','npri','nliq','npr','nsub','reflect','alpha','period'],['height','time','dev','ref','threshold','gamma','rmax','absorb','etch','rate','select','al']];
   for(const k of groups[stage])p[k]=D[k];custom(true)
 };
 if($('mirrors'))$('mirrors').onclick=()=>selectStage(5);
 if($('aim'))$('aim').onclick=()=>{
   try{p.theta1=+H.aim(p,180).toFixed(6);custom(true);toast('已反算 θ₁ = '+fixed(p.theta1,4)+'°，仅约束条纹周期')}catch(e){toast(e.message)}
 };
 if($('paper')){
  $('paper').onclick=()=>{p.alpha=34.68;custom(true)};
  $('zero').onclick=()=>{p.alpha=0;custom(true)};
  $('opt').onclick=()=>{try{const q=H.scan(p,p.period);if(q.base<1e-10)throw Error('折射率匹配，无需优化。');p.alpha=+q.opt.toFixed(2);custom(true);toast('按理想 s 偏振扫描，已设置 α = '+p.alpha+'°')}catch(e){toast(e.message)}};
 }
}
function custom(side=false){$('examples').value='custom';if(side)sidebar();calc()}
function selectStage(i){
 stage=i;
 if(i===7)view='surface';else if(['surface','report'].includes(view))view='field';
 sidebar();calc()
}
$('controls').oninput=e=>{
 const t=e.target,k=t.dataset.key;
 if(!k||t.type!=='range')return;
 p[k]=+t.value;$('n-'+k).value=t.value;$('examples').value='custom';
 cancelAnimationFrame(raf);raf=requestAnimationFrame(calc)
};
$('controls').onchange=e=>{
 const t=e.target,k=t.dataset.key;if(!k)return;
 if(t.type==='checkbox'){p[k]=t.checked;custom(!['reflect','shutter'].includes(k));return}
 if(t.type==='number'){
 const [,lo,hi,step]=specs[k],v=t.valueAsNumber;
 if(!Number.isFinite(v)||v<lo||v>hi){t.value=p[k];toast('有效范围 '+lo+' – '+hi);return}
 p[k]=+v.toFixed(6);$('r-'+k).value=p[k];custom()
 }
};
$('controls').onclick=e=>{
 const q=e.target.dataset.mode;if(!q||p.mode===q)return;
 p.mode=q;custom(true)
};
function setup(key){
 p={...D};view='field';stage=6;field='I';probe={i:200,j:65};layer='film';yaw=24;tilt=34;
 if(key==='ideal'||key==='zero'){p.mode='ideal';p.alpha=key==='zero'?0:34.68;view='compare'}
 if(key==='blind'){p.stop=false;stage=4}
 if(key==='swap'){p.phi=30.75;p.theta1=36.295;view='path'}
 if(key==='noecho'){p.reflect=false}
 $('examples').value=key;sidebar();calc()
}
$('examples').onchange=e=>setup(e.target.value);
$('reset').onclick=()=>setup('trace');
$('help').onclick=()=>{view='report';render()};
$('views').onclick=e=>{if(e.target.dataset.view){view=e.target.dataset.view;render()}};
function kpi(a,b,c,d){return `<div><p>${a}</p><b>${b}</b><small>${c}</small><p>${d}</p></div>`}
function calc(){
 cancelAnimationFrame(raf);
 window.opticRail($('optics'),p,stage,selectStage);
 try{
   S=H.solve(p);F=H.process(S);valid=true;
 }catch(e){
   valid=false;$('notice').hidden=false;$('notice').textContent=e.message;
   $('figures').innerHTML='';$('view').innerHTML=note('此配置超出模型范围。调整当前参数或点击“恢复默认”。');$('sideInfo').innerHTML='';
   if($('local'))$('local').getContext('2d').clearRect(0,0,$('local').width,$('local').height);return
 }
 const t=S.t,trace=p.mode==='trace',noBeam=S.I0<1e-9;
 const messages=[];
 if(!p.shutter||!t.open)messages.push('零曝光，当前光强为开闸预览。');
 if(noBeam||S.vis<1e-6)messages.push('没有可见的双臂条纹，周期仅为波矢推算值。');
 if($('examples').value==='swap')messages.push('诊断试算将 φ 与 θᵢₙ 互换，未确认是论文勘误。');
 if(p.mode==='ideal'&&(p.period< p.lambda/(2*Math.min(p.npri,p.nliq))||Math.hypot(...S.arms[0].K.slice(0,2))*p.npr>Math.min(p.npri,p.nliq)))messages.push('该胶内目标不满足当前浸没层传播条件，不能直接映射到实物。');
 $('notice').hidden=!messages.length;$('notice').textContent=messages.join(' ');
 $('figures').innerHTML=kpi('光栅周期 Λ',fixed(S.period),'nm',trace?'正向计算 · 设计 180 nm':'指定胶内周期')+kpi('胶内旋转角 α',fixed(S.alpha),'°','空气入射角 '+fixed(t.theta)+'°'+(trace?'':' · 旁路'))+kpi('驻波振幅比',S.ratio==null?'—':fixed(S.ratio*100),S.ratio==null?'':'%','相对同周期共面 s 偏振')+kpi('双臂参考剂量',fixed(S.dose),'mJ/cm²','平均入射 '+fixed(S.I0,1)+' μW/cm²');
 $('sideInfo').innerHTML=[
 `源功率 ${p.power} mW · 波长 ${p.lambda} nm`,`偏振偏角 β = ${fixed(t.beta/Math.PI*180)}°<br>s 偏振功率占比 ${pct(t.s*t.s)} · 曝光 ${t.open} s`,
 `当前焦斑半径 ${fixed(t.focal,3)} μm<br>针孔透过率 ${pct(t.pinT)} · 理想基模`,`准直 1/e² 半径 ${fixed(t.w)} mm<br>居中时口径内功率占比 ${pct(t.through)}`,
 `上孔 ${fixed(t.up,3)} mW · 下孔 ${fixed(t.down,3)} mW<br>光斑为入射面截取，未含边缘衍射。`,
 `空气角 ${fixed(t.theta,3)}° · 两臂可见度 ${pct(S.vis)}<br>相位差和相对功率均以直射臂为参考。`,
 `光刻胶内入射角 ${fixed(Math.acos(-S.arms[0].K[2])*180/Math.PI)}°<br>驻波纵向周期 ${fixed(S.zPeriod)} nm<br>rₛ = ${fixed(S.arms[0].rs,4)} · rₚ = ${fixed(S.arms[0].rp,4)}`,
 `局部峰值剂量 ${fixed(F.peak*t.open/1000)} mJ/cm²<br>显影槽深 ${fixed(F.depth,1)} nm · 模型估计`][stage];
 if($('local'))C.footprint('local',S,stage);render()
}

const canvas=(id,cls='lineplot')=>`<canvas id="${id}" class="${cls}"></canvas>`;
const cap=(a,b='')=>`<div class="cap"><h3>${a}</h3>${b}</div>`;
const small=a=>`<span class="small">${a}</span>`;
const legend=(a,c)=>`<span class="legend" style="--legend:${c}">${a}</span>`;
function plotField(){
 const top=field==='top',phase=field==='phase',dose=field==='dose',unit=phase?'rad':dose?'mJ/cm²':'μW/cm²';
 const mul=dose?S.t.open/1000:1,hi=phase?Math.PI:Math.max(1,Math.ceil(Math.max(F.peak*mul,dose?40:550)/10)*10),lo=phase?-Math.PI:0;
 const {xs,zs,n,m}=F;
 const val=(i,j)=>phase?S.phase(xs[i],zs[j]):F.I[j*n+i]*mul;
 $('view').innerHTML=cap((top?'胶顶 x–y 光强 ':'光刻胶 x–z 截面 ')+small(' / '+unit),seg('field',[['I','光强'],['top','俯视'],['dose','剂量'],['phase','Eᵧ 相位']],field))+canvas('mainMap','fullmap')+
 `<div class="readout"><div class="read" id="cursor"></div>${small(top?'胶顶俯视 · 两臂同 kᵧ，沿栅线均匀':'点击或拖动十字线 · z = 0 为石英界面')}</div>`+
 `<div class="grid"><div>${cap('横向条纹',small('x / nm'))}${canvas('alongX')}</div><div>${cap('深度方向',small('z / nm'))}${canvas('alongZ')}</div></div>`+
 note((phase?'相位显示全相干分量 Eᵧ 的主值，忽略非相干背景，零振幅处留空。':dose?'按局部光强 × 有效时间换算，颜色上限可随峰值增大。':'光强以 220 μW/cm² 参考配置换算，允许峰值超过两臂平均值。')+' '+(p.mode==='trace'?'折射率与角度按当前输入正向计算。':'胶内目标模式旁路棱镜几何。'));
 function draw(){
  const i=probe.i,j=top?m-1:probe.j;
  C.heat('mainMap',top?{...F,zs:[0,360]}:F,top?(idx)=>val(idx,m-1):val,lo,hi,{phase,yname:top?'y / nm':'z / nm',probe:top?{i,j:65}:probe,pick:(u,v)=>{probe={i:u,j:top?probe.j:v};draw()}});
  const vx=xs.map((x,k)=>val(k,j)),vz=zs.map((z,k)=>val(i,k));
  $('cursor').textContent='x = '+fixed(xs[i],1)+' nm　z = '+fixed(zs[j],1)+' nm　读数 '+fixed(val(i,j),phase?3:2)+' '+unit;
  C.lineplot('alongX',[[xs,vx,C.teal]],-500,500,lo,hi,'x / nm',xs[i],[xs[i],val(i,j)]);
  let max=phase?hi:Math.max(1,...vz)*1.1;
  C.lineplot('alongZ',[[zs,vz,C.blue]],0,p.height,lo,max,'z / nm',zs[j],[zs[j],val(i,j)]);
 }
 draw();
}
function compare(){
 const t={...p,mode:'ideal',period:S.period,hwp:45,plate:true,alpha:0,reflect:true};
 const std=H.solve(t),base=H.process(std),mx=Math.max(F.peak,base.peak,1);
 const {curve,opt,min,base:m0}=S.sweep;
 const last=curve.at(-1)[0],list=curve.filter(q=>q[0]<=Math.max(45,opt+6,S.alpha+1));
 const hi=Math.max(m0*1.5,1e-4,Math.min(.3,Math.max(...list.map(q=>q[1]))));
 const stat=m0>1e-10?`${fixed(opt)}° · 剩余 ${pct(min/m0)}`:'折射率匹配';
 $('view').innerHTML=`<div class="cap"><h3>同周期驻波对照 · ${fixed(S.period)} nm</h3><button class="link" id="replicate">加载图 3.9 条件 →</button></div>`+
 `<div class="grid"><div>${cap('共面 s 偏振',small('α = 0°'))}${canvas('base','smallmap')}</div><div>${cap('当前光路',small('α = '+fixed(S.alpha)+'°'))}${canvas('current','smallmap')}</div></div>`+
 `<div class="readout">${small('共用色标 · 单位 μW/cm² · z / nm')}${small('左图保持当前上游设置，使用参考透射率')}</div>`+
 `<div class="grid"><div>${cap('理想振幅 M(α)',small('最小点 '+fixed(opt)+'°'))}${canvas('sweep')}</div><div>${cap('中心 z 向光强',legend('共面',C.blue)+legend('当前',C.teal))}${canvas('depth')}</div></div>`+
 note(`<strong>理想 s 偏振扫描</strong>　${stat}。横轴为胶内旋转角，计算保留一次反射，扫描到 55° 或全反射边界。曲线仅显示最优点附近的可用区间。论文 180 nm 条件报告 34.68°，M 剩余 60.84%，即下降 39.16%。`);
 $('replicate').onclick=()=>setup('ideal');
 for(const [id,data] of [['base',base],['current',F]])C.heat(id,data,(i,j)=>data.I[j*data.n+i],0,mx);
 C.lineplot('sweep',[[list.map(q=>q[0]),list.map(q=>q[1]),C.blue]],0,Math.max(1,Math.min(last,Math.ceil(list.at(-1)[0]))),0,hi,'α / °',S.alpha,[opt,min]);
 C.lineplot('depth',[[F.zs,F.zs.map(z=>std.intensity(0,z)),C.blue,true],[F.zs,F.zs.map(z=>S.intensity(0,z)),C.teal]],0,p.height,0,mx*1.05,'z / nm');
}
function surface(){
 const film=layer==='film',met=layer==='metal',vals=film?F.left:F.quartz,th=met?p.al:0;
 $('view').innerHTML=cap('三维形貌 '+small('原理性仿真'),seg('layer',[['film','显影后'],['quartz','石英刻蚀'],['metal','铝层沉积']],layer))+
 canvas('surface3','surface3')+
 `<div class="readout"><span class="read">槽深 ${fixed(film?F.depth:F.quartzDepth,1)} nm　${met?'铝层 '+p.al+' nm':film?'初始胶厚 '+p.height+' nm':'选择比 '+p.select}</span><button id="editProcess" class="link">调整工艺参数 →</button></div>`+
 cap(film?'剩余胶厚 / nm':'相对原石英表面的高度 / nm',met?legend('石英',C.blue)+legend('铝层顶面',C.teal):'')+canvas('surfaceLine')+
 note('由 x–z 截面沿栅线方向等截面拉伸。正胶从表面逐层溶解，RIE 按胶耗尽后的剩余时间垂直转移，铝层按垂直沉积近似。未标定胶参数、残液、侧蚀与阴影效应，不能用作实测槽深。');
 const draw=()=>C.surface('surface3',S,F,layer,yaw,tilt,(a,b)=>{yaw=a;tilt=b;draw()});draw();
 $('editProcess').onclick=()=>selectStage(7);
 const curves=[[F.xs,vals,met?C.blue:C.teal]];
 if(met)curves.push([F.xs,vals.map(x=>x+th),C.teal]);
 C.lineplot('surfaceLine',curves,-500,500,film?0:Math.min(-10,...vals)*1.05,film?p.height:Math.max(10,th*1.1),'x / nm')
}
function table(cols,rows){return `<div class="scroll"><table><thead><tr>${cols.map(v=>'<th>'+v+'</th>').join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`}
function path(){
 const a=S.arms[0],t=S.t,is=p.mode==='trace';
 const list=is?a.layers.map((v,i)=>[["空气","棱镜","丙三醇","光刻胶"][i],i?fixed(v.i)+'° → '+fixed(v.t)+'°':'入棱镜前',vec(v.k),vec(H.unit(v.E)),i?pct(v.T):'—']):[['光刻胶','指定目标',vec(a.K),vec(a.pol),'—']];
 list.push(['基底反射','返回胶内',vec(a.kr),H.dot(a.r,a.r)>1e-16?vec(H.unit(a.r)):'无反射',pct(H.dot(a.r,a.r))]);
 $('view').innerHTML=`<div class="sheet">${cap('光路各级输出',small('分波前 · 上孔经洛埃镜反射'))}`+
 table(['环节','当前输出','参数来源 / 计算方法'],[
 ['光源与波片',fixed(p.power)+' mW　s 占比 '+pct(t.s**2),'输入竖直偏振，经理想半波片旋转'],
 ['空间滤波',fixed(t.pinT*p.power,3)+' mW','焦面高斯强度对圆孔积分'],
 ['扩束准直','半径 '+fixed(t.w)+' mm','λf / (πw₀)，口径截断后分孔积分'],
 ['上孔 / 下孔',fixed(t.up,3)+' / '+fixed(t.down,3)+' mW',p.stop?'按式 (3-38) 的四边形积分':'只计基准接收窗口'],
 ['反射臂 / 直射臂',fixed(t.ports[0],3)+' / '+fixed(t.ports[1],3)+' mW','洛埃镜相对功率与偏差由用户给定'],
 ['胶内双臂参考',fixed(S.I0)+' μW/cm²','标量参考定标 · 可见度 '+pct(S.vis)],
 ['光强峰值 → 剂量',fixed(F.peak)+' μW/cm² → '+fixed(F.peak*t.open/1000)+' mJ/cm²','局部峰值 · 背景 '+fixed(S.bg)+' μW/cm²']
 ])+`<h3>上孔光臂 · 单位波矢与电场方向</h3>`+
 table(['位置','入射 → 折射','K (x, y, z)','E 方向 (x, y, z)','T 或 R'],list)+
 note(is?`空气与棱镜用台面坐标，后两层转入基底坐标。T 为本界面的法向能流透过率。式 (3-33) 平行性残差 K · N右 = ${fixed(a.mismatch,6)}，理想值为 0。`:'胶内目标模式使用指定周期和偏振，跳过前三个折射界面，上游功率按默认透射率折算。')+
 `<div class="cap"><h3>几何一致性检查</h3><button class="link" id="trySwap">用交换角度的配置试算 →</button></div><p>标称 θᵢₙ = 30.75°、φ = 28.16°。按式 (3-27)–(3-35) 及 n棱镜 = 1.48 正推时，周期约 173.80 nm。交换两角试算得到约 180.16 nm，只作诊断，未认定论文有误。</p></div>`;
 $('trySwap').onclick=()=>setup('swap')
}
function report(){
 const q=H.scan({...D,npr:p.npr,nsub:p.nsub},180);
 $('view').innerHTML=`<div class="sheet"><div class="cap"><h3>论文、模型与实测</h3><button class="link" id="replicate">加载 180 nm 对照 →</button></div>`+
 table(['对照项目','论文记录','当前计算'],[
 ['光路 · 图 3.14–3.15','325 nm / 50 mW / θᵢₙ 30.75°',p.lambda+' nm / '+p.power+' mW / '+fixed(S.t.theta)+'°'],
 ['设计周期 · §3.4','180 nm',fixed(S.period)+' nm · '+(p.mode==='ideal'?'目标输入':'几何追迹')],
 ['固定 325 nm、180 nm 的理想最优角','34.68°',q.base>1e-10?fixed(q.opt,3)+'°':'无反射'],
 ['同条件最小 M / M₀ · 图 3.8','60.84%',q.base>1e-10?pct(q.min/q.base):'无定义'],
 ['曝光 · §4.1','220 μW/cm² × 70 s',fixed(S.dose)+' mJ/cm² · 双臂参考'],
 ['显影胶 · 图 4.1 实测','周期 176.8 nm · 槽深 163.0 nm','模型槽深 '+fixed(F.depth,1)+' nm'],
 ['石英 · 图 4.5 实测','周期 173.6 nm · 槽深 167.9 nm','模型槽深 '+fixed(F.quartzDepth,1)+' nm'],
 ['铝厚 · 图 4.6','设定 40 nm · 实测约 43 nm','当前设定 '+p.al+' nm']
 ])+
 `<p>两行最优值用当前胶与基底折射率、理想 s 偏振和一次反射独立扫描。光刻胶 n = ${p.npr} 为可改假设。加工后各阶段的周期按光场继承，未拟合工艺收缩。</p>
 <h3>哪些参数需要实测</h3>
 <ul><li>物镜焦斑、光源束腰、双孔间距、镜组两角的具体分配和反射损耗没有完整给出。上游采用高斯包络和接收窗口积分，忽略镜间衍射、像差和真实角隅散射。</li>
 <li>第 3 章在洛埃镜处、第 4 章在曝光面描述 220 μW/cm²。本演示按第 4 章将其解释为标称两臂合计值。它只在参考配置下校准一次，未对每张图重新归一化。</li>
 <li>式 (3-15) 计算两个入射波和两个基底一次反射波的矢量叠加，忽略多次反射。假设正胶与石英折射率为实数，吸收只作强度衰减。波长改变不自动更新材料色散。</li>
 <li>260 nm 为曝光前胶厚，163 nm 为显影后槽深。显影速率、刻蚀速率均需标定。本演示未模拟 632 nm 器件性能测试。</li></ul>
 <p>依据　吕浩，清华大学硕士论文，第 2.5、3.1、3.4–3.6、4.1–4.5 节。所有论文读数均单独列示。</p></div>`;
 $('replicate').onclick=()=>setup('ideal')
}
function render(){
 document.querySelectorAll('[data-view]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.view===view));
 if(!valid)return;
 ({field:plotField,compare,surface,path,report})[view]()
}
$('view').addEventListener('click',e=>{
 if(e.target.dataset.field){field=e.target.dataset.field;render()}
 if(e.target.dataset.layer){layer=e.target.dataset.layer;render()}
});

function save(name,blob){
 const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download=name;
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000)
}
function dump(key){
 if(key==='json'){
 const metrics=valid?{period_nm:S.period,alpha_deg:S.alpha,air_deg:S.t.theta,M_ratio:S.ratio,mean_input_uW_cm2:S.I0,dose_mJ_cm2:S.dose,peak_uW_cm2:F.peak,model_resist_depth_nm:F.depth,model_silica_depth_nm:F.quartzDepth}:null;
 save('holography.json',new Blob([JSON.stringify({version:1,parameters:p,metrics},null,2)],{type:'application/json'}))
 }else if(key==='png'){
 const nodes=[...$('view').querySelectorAll('canvas')];
 const out=document.createElement('canvas');out.width=Math.max(740,...nodes.map(c=>c.width))+30;out.height=nodes.reduce((h,c)=>h+c.height+46,96);
 const ctx=out.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,out.width,out.height);ctx.font='16px sans-serif';ctx.fillStyle='#143850';
 ctx.fillText('全息光刻    λ '+p.lambda+' nm    Λ '+fixed(S.period)+' nm    α '+fixed(S.alpha)+'°    '+fixed(S.t.open,1)+' s',16,27);
 ctx.fillText('x、y、z 单位 nm    '+(view==='surface'?'形貌模型 · 未标定':view==='field'?({I:'光强 μW/cm²',top:'胶顶光强 μW/cm²',dose:'剂量 mJ/cm²',phase:'Ey 相位 rad'})[field]:'光强 μW/cm² · 理想 M 扫描'),16,52);
 const labels={mainMap:field==='top'?'胶顶 x–y 场':'胶内 x–z 场',alongX:'横向 x 截面',alongZ:'垂直 z 截面',base:'共面基准',current:'当前光路',sweep:'M(α)',depth:'中心纵向强度 · 虚线为共面',surface3:({film:'显影后',quartz:'刻蚀后',metal:'铝层沉积'})[layer],surfaceLine:'高度截面 / nm'};
 let y=80;for(const node of nodes){ctx.fillText(labels[node.id]||'',16,y);ctx.drawImage(node,15,y+12);y+=node.height+46}
 out.toBlob(b=>save('holography-'+view+'.png',b))
 }else{
 const lines=[];
 if(key==='profile'){
 lines.push('x_nm,resist_nm,quartz_z_nm,al_top_z_nm');
 F.xs.forEach((x,i)=>lines.push([x,F.left[i],F.quartz[i],F.quartz[i]+p.al].join(',')))
 }else if(key==='sweep'){
 lines.push('alpha_deg,M,M_over_M0');for(const [x,y] of S.sweep.curve)lines.push([x,y,S.sweep.base>1e-10?y/S.sweep.base:''].join(','))
 }else{
 lines.push('x_nm,z_nm,I_uW_cm2,D_mJ_cm2,Ey_phase_rad_coherent');
 for(let j=0;j<F.m;j++)for(let i=0;i<F.n;i++){
  const x=F.xs[i],z=F.zs[j],val=F.I[j*F.n+i],ph=S.phase(x,z);
  lines.push([x,z,val,val*S.t.open/1000,Number.isFinite(ph)?ph:''].join(','))
 }
 }
 save('holography-'+key+'.csv',new Blob(['\uFEFF'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'}))
 }
 $('exportBox').close()
}
$('download').onclick=()=>{
 const opts=[['json','参数与指标 · JSON，可重新导入']];
 if(valid){
  opts.push(['field','胶内光强、剂量与相位 · CSV'],['profile','显影与图案转移截面 · CSV'],['sweep','理想偏振角扫描 · CSV']);
  if($('view').querySelector('canvas'))opts.push(['png','当前结果图 · PNG'])
 }
 $('files').innerHTML=opts.map(([k,t])=>`<button data-export="${k}">${t}</button>`).join('');
 $('exportBox').showModal()
};
$('files').onclick=e=>{if(e.target.dataset.export)dump(e.target.dataset.export)};
$('closeBox').onclick=()=>$('exportBox').close();
$('load').onclick=()=>$('file').click();
$('file').onchange=async e=>{
 try{
 const file=e.target.files[0];if(!file)return;
 if(file.size>200000)throw Error('请选择此程序导出的参数 JSON。');
 const data=JSON.parse(await file.text()),input=data.parameters,test={...D};
 if(data.version!==1||!input)throw Error('文件格式不兼容。');
 for(const k of Object.keys(D)){
  const x=input[k],d=specs[k];
  if(typeof x!==typeof D[k]||(d&&(!Number.isFinite(x)||x<d[1]||x>d[2]))||(k==='mode'&&!['ideal','trace'].includes(x)))throw Error('参数不合法 '+k);
  test[k]=x
 }
 p=test;custom(true);toast('已载入光路参数')
 }catch(err){toast(err.message)}finally{e.target.value=''}
};
let resizeTimer;window.addEventListener('resize',()=>{if($('legacy').hidden)return;clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(valid&&!$('legacy').hidden){if($('local'))C.footprint('local',S,stage);render()}},100)});
let opened=false;
window.showReference=()=>{if(opened)calc();else {opened=true;setup('trace')}};
})();
