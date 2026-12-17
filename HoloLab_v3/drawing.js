/* 俯视与正投影视图。屏幕像素只用于选取和绘制，坐标均保存在场景中。 */
(function(G){
'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const symbols={
 bench:'M3 4h18v16H3zM8 4v16m8-16v16M3 9h18M3 15h18',
 chart:'M3 3v17h18M6 15l4-5 4 3 6-8',book:'M3 5q4-2 9 1 5-3 9-1v14q-5-2-9 1-5-3-9-1zM12 6v14',
 undo:'M8 5 3 10l5 5M4 10h9q7 0 7 8',redo:'M16 5l5 5-5 5M20 10h-9q-7 0-7 8',
 plus:'M12 4v16M4 12h16',minus:'M4 12h16',search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6',
 file:'M3 19V5h7l2 3h9v4M3 19h16l3-8H6z',save:'M4 3h13l4 4v14H4zM8 3v6h8V3M8 21v-8h9v8',
 down:'M6 9l6 6 6-6',close:'M5 5l14 14M5 19 19 5',play:'M6 4v16l13-8z',
 help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM9 9a3 3 0 1 1 4.4 2.7Q12 12.4 12 14m0 3v.2',
 fit:'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5M8 8h8v8H8z',
 snap:'M4 4v10a8 8 0 0 0 16 0V4h-5v10a3 3 0 0 1-6 0V4zM4 9h5m6 0h5',
 copy:'M9 9h12v12H9zM4 15H3V3h12v2',bin:'M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3m-5 4v7m4-7v7',
 arr:'M4 12h16m-6-6 6 6-6 6',cube:'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5m-9 5v10',
 export:'M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6',list:'M8 5h13M8 12h13M8 19h13M3 5h.4M3 12h.4M3 19h.4',
 focus:'M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM12 2v5m0 10v5M2 12h5m10 0h5',gear:'M3 6h5m4 0h9M3 18h11m4 0h3M3 12h10m4 0h4M8 4v4h4V4zM13 10v4h4v-4zM14 16v4h4v-4z',
 tag:'M4 4h9l8 8-9 9-8-8zM9 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0Z',ok:'M4 12l5 5L20 6',
 pin:'M4 12h16M12 4v16M6 6l12 12M18 6 6 18',star:'M12 3l3 6 6.5 1-4.7 4.6 1.2 6.5-6-3.1-6 3.1 1.2-6.5L2.5 10 9 9z',
};
const icon=(key,size=17)=>'<svg class="icon" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.75" aria-hidden="true"><path d="'+symbols[key]+'"/></svg>';
const defs=`<defs>
<linearGradient id="steel" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#7891a4"/><stop offset=".18" stop-color="#cbdae2"/><stop offset=".39" stop-color="#839bac"/><stop offset=".72" stop-color="#465f75"/><stop offset="1" stop-color="#263951"/></linearGradient>
<linearGradient id="rim"><stop stop-color="#33485f"/><stop offset=".25" stop-color="#adc2d0"/><stop offset=".44" stop-color="#7a93a6"/><stop offset=".84" stop-color="#283f55"/><stop offset="1" stop-color="#516b82"/></linearGradient>
<linearGradient id="glass" x2=".75" y2="1"><stop stop-color="#f4feff"/><stop offset=".31" stop-color="#8aede7"/><stop offset=".68" stop-color="#3cb8c7"/><stop offset="1" stop-color="#20849f"/></linearGradient>
<linearGradient id="plate" x2=".3" y2="1"><stop stop-color="#e7eef3"/><stop offset="1" stop-color="#d3dfe8"/></linearGradient>
<linearGradient id="violet" x2=".25" y2="1"><stop stop-color="#c9d1ff"/><stop offset=".5" stop-color="#758ac6"/><stop offset="1" stop-color="#515988"/></linearGradient>
<filter id="benchShadow" x="-60%" y="-50%" width="220%" height="220%"><feDropShadow dx="0" dy="2" stdDeviation="1.5" flood-color="#102837" flood-opacity=".28"/></filter>
</defs>`;
const rect=(x,y,w,h,f,r=1.6,s='#33495e')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" stroke="${s}" stroke-width=".8"/>`;
const oval=(x,y,w,h,f,s='#36526b')=>`<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${f}" stroke="${s}" stroke-width=".9"/>`;
const metal='url(#steel)',rim='url(#rim)',glass='url(#glass)',dark='#23394e';
function part(t){
 const body=rect(-11,-10,22,20,metal,3), face=rect(-6,-15,12,30,rim);
 switch(t){
 case 'laser':return rect(-22,-10,38,20,metal,3)+rect(-23,-9,4,18,dark)+rect(13,-9,4,18,rim)+rect(17,-6,6,12,metal)+rect(21,-4,3,8,'#5ce3d2')+rect(-15,-5,12,8,'#ecb34b',1)+[1,4,7].map(x=>rect(x,-6,1,12,dark)).join('');
 case 'mirror':return rect(-8,-13,15,26,metal,2)+rect(-5,-17,9,34,rim)+rect(-6,-16,3,32,'#85e3ef',1,'#3b708d')+rect(6,-10,6,5,metal)+rect(6,5,6,5,metal);
 case 'hwp':return face+oval(0,0,6,13,'url(#violet)')+oval(1,0,3.6,11,'#a9d9ff')+rect(-1,-19,4,5,metal);
 case 'filter':return body+rect(-17,-7,8,14,metal)+rect(10,-8,4,16,rim)+rect(-6,-12,6,24,rim)+rect(2,-8,2,16,'#d4ad5d')+oval(13,0,2,4,glass);
 case 'lens':case 'collimator':return rect(-6,-17,12,34,rim,3)+oval(0,0,6.8,16,glass)+oval(-1.8,0,2.1,13,'#e4fbff','#86ccd7')+rect(-6,-19,12,4,metal)+rect(-6,15,12,4,metal);
 case 'mask':case 'aperture':return rect(-6,-18,12,36,rim,2)+rect(-2,-17,4,34,dark)+ (t==='mask'?[-7,7]:[0]).map(y=>rect(-6,y-2.8,12,5.6,'#bce2e7',.7)).join('');
 case 'splitter':return rect(-13,-13,26,26,glass,1)+ '<path d="M-13 -13 13 13M-12 -8 8 12" stroke="white" stroke-width="1.6"/>';
 case 'detector':return body+rect(-14,-11,6,22,metal)+rect(-16,-9,3,18,'#d0ac59')+rect(9,-7,6,14,dark);
 case 'sample':return rect(-1,-16,9,32,metal)+rect(1,-14,3,28,'#e2af52')+'<path d="M-15 0-1-14V14Z" fill="url(#glass)" stroke="#3f8995"/>';
 default:return body;
 }
}
const mini=t=>`<svg class="partIcon" viewBox="-26 -23 52 46" aria-hidden="true"><g transform="rotate(-25) skewX(5)">${part(t)}</g></svg>`;
const labelNames={laser:'激光器',hwp:'半波片',filter:'空间滤波',collimator:'准直透镜',mask:'双孔',sample:'曝光面',mirror:'反射镜',aperture:'光阑',splitter:'分光镜',lens:'薄透镜',detector:'探测器'};
const color=a=>a?.startsWith('upper')?'#0e9f92':a?.startsWith('lower')||a?.endsWith('/R')?'#d27a10':'#047f92';
function beam(seg,pt){
 const [x,y]=pt(...seg.from),[u,v]=pt(...seg.to),len=Math.hypot(x-u,y-v),c=color(seg.arm);
 if(!len)return '';
 const a=Math.atan2(v-y,u-x)*180/Math.PI;
 return `<g transform="translate(${x} ${y}) rotate(${a})" opacity="${seg.power>0?1:.25}"><path d="M0 0H${len}" stroke="${c}" stroke-opacity=".15" stroke-width="8"/><path d="M0 0H${len}" stroke="${c}" stroke-width="2.2"/>${len>52?'<path d="M'+(len*.58-5)+' -4l9 4-9 4Z" fill="'+c+'"/>':''}</g>`;
}
function draw(container,scene,result,selected,cam){
 const W=container.clientWidth,H=container.clientHeight;
 if(!W||!H)return;
 const side=cam.mode==='side',height=side?Math.max(240,...scene.items.map(i=>i.z+65)):scene.height;
 const s=cam.zoom*Math.max(.01,Math.min((W-76)/scene.width,(H-88)/height));
 const pw=scene.width*s,ph=height*s,x0=(W-pw)/2+cam.panX+7,y0=(H+ph)/2+cam.panY-4;
 const pt=(x,y,z)=>[x0+x*s,y0-(side?z:y)*s];
 cam.project=pt;cam.s=s;cam.unproject=(x,y)=>[(x-x0)/s,(y0-y)/s];
 const step=scene.pitch*s,grid=step*Math.max(1,Math.ceil(5/step)),tick=grid*Math.ceil(53/grid);
 const top=y0-ph;
 const holes=`<pattern id="holes" patternUnits="userSpaceOnUse" x="${x0-grid/2}" y="${y0-grid/2}" width="${grid}" height="${grid}"><circle cx="${grid/2}" cy="${grid/2+1}" r="${clamp(grid*.093,.8,3.2)}" fill="#fff" opacity=".86"/><circle cx="${grid/2}" cy="${grid/2}" r="${clamp(grid*.093,.8,3.2)}" fill="#70899c" opacity=".64"/></pattern>`;
 let svg='<defs>'+holes+'</defs>';
 if(side)svg+=rect(x0,y0,pw,10,metal);
 else svg+=rect(x0,top+4,pw,ph,'#b1c2ce',8,'#a7bac9')+rect(x0,top,pw,ph,'url(#plate)',8,'#adbdcb')+rect(x0+3,top+3,pw-6,ph-6,'url(#holes)',6,'#f4fafb');
 svg+='<g fill="#657e91" font-size="10.5" font-family="Segoe UI, sans-serif">';
 for(let x=0;x<pw+1;x+=tick){
  if(!side&&top<69&&x0+x>W-190)continue;
  svg+=`<text x="${x0+x}" y="${(side?y0+26:top-9)}" text-anchor="middle">${+(x/s).toFixed(1)}</text>`;
 }
 for(let y=0;y<ph+1;y+=tick)svg+=`<text x="${x0-8}" y="${y0-y+3}" text-anchor="end">${+(y/s).toFixed(1)}</text>`;
 svg+='</g>';
 if(side)for(const it of scene.items){
  const [x,y]=pt(it.x,it.y,it.z);
  svg+=rect(x-3,y,6,Math.max(1,y0-y),rim)+rect(x-12,y0-5,24,5,metal);
 }
 const segs=result.segments||[];
 svg+=segs.map(a=>beam(a,pt)).join('');
 const parts=scene.items.map(it=>{
  const [x,y]=pt(it.x,it.y,it.z),a=side?-it.pitch:-it.yaw;
  const scale=clamp((it.diameter*s)/36,.78,1.55);
  return {x,y,it,a,scale:it.type==='laser'?1.07:scale};
 });
 const boxes=parts.map(({x,y,scale})=>[x-16*scale,y-16*scale,x+16*scale,y+16*scale]);
 const labels=[];
 for(const {x,y,it,a,scale} of parts.sort((a,b)=>(a.it.id===selected)-(b.it.id===selected))){
  const on=it.id===selected,active=it.enabled,hit=it.type==='laser'||result.hits?.some(h=>h.id===it.id);
  const r=scale*21+3;
  const group=`<g data-item="${esc(it.id)}" opacity="${active?1:.48}"><title>${esc(it.id+' '+it.name+'  ('+[it.x,it.y,it.z].map(n=>+n.toFixed(3)).join(', ')+') mm')}</title>`;
  svg+=group+`<g transform="translate(${x} ${y})"><circle r="${r}" fill="${on?'#18aa9915':'transparent'}" stroke="${on?'#008579':'transparent'}" stroke-width="1.6" stroke-dasharray="4 2"/><g transform="rotate(${a}) scale(${scale})" filter="url(#benchShadow)">${part(it.type)}</g>`;
  if(on&&!side)svg+=`<g transform="rotate(${a})" data-turn="1" class="turn"><path d="M${r} 0h12" stroke="#008579" stroke-width="1.5"/><circle cx="${r+12}" r="5.6" fill="#008579" stroke="white" stroke-width="1.8"/></g>`;
  svg+='</g></g>';
  if(!cam.labels&&!on)continue;
  const text=it.id+'  '+(it.id==='LM'?'洛埃镜':labelNames[it.type]);
  const w=it.id.length*7.2+(text.length-it.id.length-2)*12+19;
  const d=r+17;
  let options=[[0,d],[0,-d],[-w/2-d+6,0],[w/2+d-6,0],[w/2+6,d],[-w/2-6,d],[-w/2-6,-d],[w/2+6,-d],[0,d+24],[0,-d-24]];
  if(['A1','M1','M2','S1'].includes(it.id))options.unshift([0,-d]);
  if(it.id==='S1'&&pw>780)options.unshift([-w/2-d,0]);
  if(it.id==='M1')options.unshift([w/2+d-8,0]);
  if(it.id==='M2')options.unshift([w/2+d-8,0]);
  if(it.id==='LM')options.unshift([w/2+d,0]);
  let pos;
  for(const [dx,dy] of options){
   const u=x+dx,v=y+dy;
   if(u-w/2<1||u+w/2>W-1||v<12||v>H-12||boxes.some(([l,t,b,c])=>u+w/2+3>l&&u-w/2-3<b&&v+12>t&&v-12<c))continue;
   pos=[u,v];break;
  }
  if(!pos&&!on)continue;
  const [u,v]=pos||[x,y+d];
  boxes.push([u-w/2,v-11,u+w/2,v+11]);
  labels.push(group+`<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="#607c93" opacity=".55" stroke-dasharray="2 2"/>`+rect(u-w/2,v-10,w,20,on?'#087971':'#f9fcfef5',4,on?'#087971':'#bcced9')+`<text x="${u}" y="${v+4}" text-anchor="middle" font-size="11.4" font-weight="550" fill="${on?'white':active&&!hit?'#9b581e':'#283e55'}">${esc(text)}</text></g>`);
 }
 svg+=labels.join('');
 // 局部放大图使用实际命中段，避开台面上后来放置的器件。
 const sample=scene.items.find(i=>i.id==='S1'),lm=scene.items.find(i=>i.id==='LM');
 if(!side&&cam.zoom<=1.03&&cam.labels&&sample&&lm&&pw>460&&ph>285&&Math.hypot(sample.x-lm.x,sample.y-lm.y)<80){
  const w=Math.min(238,pw*.35),h=Math.min(148,ph*.42),x=x0+21,y=y0-h-22;
  if(!parts.some(i=>i.x>x-20&&i.x<x+w+20&&i.y>y-18&&i.y<y+h+20)&&!segs.some(i=>Math.min(i.from[0],i.to[0])*s+x0<x+w&&Math.max(pt(...i.from)[1],pt(...i.to)[1])>y)){
   const [sx,sy]=pt(sample.x,sample.y,sample.z),mag=Math.min(w/100,(h-23)/57);
   const local=(a,b)=>[x+w*.29+(a-sample.x)*mag,y+h*.59-(b-sample.y)*mag];
   svg+=`<g pointer-events="none"><line x1="${x+w}" y1="${y+15}" x2="${sx-10}" y2="${sy-12}" stroke="#7394a8" stroke-dasharray="4 4"/>`+rect(x,y,w,h,'#f7fbffec',7,'#aec3d1')+`<text x="${x+12}" y="${y+17}" fill="#405b70" font-size="11.5" font-weight="600">曝光区放大</text><clipPath id="detail"><rect x="${x+2}" y="${y+23}" width="${w-4}" height="${h-26}"/></clipPath><g clip-path="url(#detail)">`;
   for(const a of segs)svg+=beam(a,local);
   for(const obj of [sample,lm]){
    const [cx,cy]=local(obj.x,obj.y);
    svg+=`<g transform="translate(${cx} ${cy}) rotate(${-obj.yaw}) scale(.85)" opacity="${obj.enabled?1:.35}">${part(obj.type)}</g><text x="${cx-20}" y="${cy+4}" text-anchor="end" font-size="10.5" fill="#435f77">${esc(obj.id)}</text>`;
   }
   svg+='</g></g>';
  }
 }
 if(!parts.length)svg+=`<text font-size="15" fill="#536d81" text-anchor="middle" x="${W/2}" y="${H/2}">从左侧拖入元件，或点击元件添加到台面</text>`;
 container.innerHTML=`<svg width="100%" height="100%" viewBox="0 0 ${W} ${H}" role="img" aria-label="光学面包板 ${side?'侧视':'俯视'}图">${svg}</svg>`;
}
G.BenchDraw={draw,icon,mini,defs,esc,clamp,color};
})(window);
