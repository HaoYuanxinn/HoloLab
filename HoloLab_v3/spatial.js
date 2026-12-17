/* 正交投影检查视图。使用求交器的世界坐标和轨迹，镜架外形仅作示意。 */
(() => {
  'use strict';
  const RAD = Math.PI / 180, TAU = 2 * Math.PI;
  const {cos, sin, abs, max, min, hypot} = Math;
  const clamp = (x, lo, hi) => min(hi, max(lo, x));
  const dot = (a,b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  const mix = (a,b,t) => a.map((x,i) => x + t * (b[i] - x));
  const plane = (z,w,h) => [[0,0,z],[w,0,z],[w,h,z],[0,h,z]];
  const camera = () => ({yaw: 18*RAD, tilt: 37*RAD, zoom: 1, dx: 0, dy: 0});
  const views = new WeakMap();
  let current;

  // 局部坐标系第一轴为光轴或镜面法向。滚转只作用于横向两轴。
  function frame(o) {
    const a = o.yaw*RAD, b = o.pitch*RAD, r = o.roll*RAD;
    const n = [cos(a)*cos(b),sin(a)*cos(b),sin(b)];
    const u = [-sin(a),cos(a),0], v = [-cos(a)*sin(b),-sin(a)*sin(b),cos(b)];
    const axes = [n,u.map((x,i)=>x*cos(r)+v[i]*sin(r)),v.map((x,i)=>x*cos(r)-u[i]*sin(r))];
    const P = (s,t=0,h=0) => [o.x,o.y,o.z].map((x,i)=>x+s*n[i]+t*axes[1][i]+h*axes[2][i]);
    return {P,axes};
  }
  function project(view,W,H) {
    const {yaw:a,tilt:b,zoom,dx,dy} = view.cam;
    const {width:w,height:h,items} = view.scene;
    const right = [cos(a),sin(a),0], down = [sin(a)*sin(b),-cos(a)*sin(b),-cos(b)];
    const eye = [sin(a)*cos(b),-cos(a)*cos(b),sin(b)];
    let z0=-24, z1=0;
    for(const o of items){
      z0=min(z0,o.z-o.diameter/2); z1=max(z1,o.z+o.diameter/2);
    }
    const center=[w/2,h/2,(z0+z1)/2];
    const span=axis=>abs(axis[0])*w + abs(axis[1])*h + abs(axis[2])*(z1-z0);
    const scale = zoom*max(.00001,min(max(W-46,W*.65)/span(right),max(H-80,H*.62)/span(down)));
    const cx=W/2+dx-scale*dot(center,right), cy=H/2+dy+4-scale*dot(center,down);
    const point=p=>[cx+scale*dot(p,right),cy+scale*dot(p,down)];
    return {point,scale,eye,right,down,depth:p=>dot(p,eye)};
  }

  function paint(view) {
    const {canvas,scene,result,selectedId,hover} = view;
    if (!canvas.isConnected) return;
    const W=canvas.clientWidth,H=canvas.clientHeight;
    if(!W || !H) return;
    const dpi=clamp(window.devicePixelRatio || 1,1,2);
    const px=Math.round(W*dpi), py=Math.round(H*dpi);
    if(canvas.width!==px || canvas.height!==py){canvas.width=px;canvas.height=py}
    const c=canvas.getContext('2d');
    c.setTransform(dpi,0,0,dpi,0,0);
    c.lineJoin='round';c.lineCap='round';
    const {point:S,scale,eye,right,down,depth}=project(view,W,H);
    const {width:w,height:h,items}=scene;
    const font='"Segoe UI","Microsoft YaHei UI","Microsoft YaHei",sans-serif';
    function gradient(a,b,...colors) {
      const g=c.createLinearGradient(...a,...b);
      colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));
      return g;
    }
    function path(points,fill,stroke,size=1) {
      c.beginPath(); c.moveTo(...points[0]);
      for(let i=1;i<points.length;i++) c.lineTo(...points[i]);
      if(fill){c.closePath(); c.fillStyle=fill; c.fill()}
      if(stroke){c.strokeStyle=stroke;c.lineWidth=size;c.stroke()}
    }
    const face=(points,...args)=>path(points.map(S),...args);
    function ellipse([x,y],rx,ry,fill,stroke,size=1){
      c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);
      if(fill){c.fillStyle=fill;c.fill()}
      if(stroke){c.strokeStyle=stroke;c.lineWidth=size;c.stroke()}
    }
    function box({P,axes},center,sides,colors,edge='#233f5e68'){
      // 正交投影下长方体每组平行面仅有一个朝向观察者。
      for(let i=0;i<3;i++){
        const far=dot(axes[i],eye)>0?1:-1;
        const j=(i+1)%3,k=(i+2)%3;
        const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>{
          const v=center.slice();
          v[i]+=far*sides[i]/2;v[j]+=a*sides[j]/2;v[k]+=b*sides[k]/2;
          return P(...v);
        });
        face(corners,colors[i],edge,.7);
      }
    }
    // 圆筒的可见母线位于两个端面投影的公共切线上。
    function tube({P,axes},s,len,r,metal,cap) {
      const dir=dot(axes[0],eye)>0 ? 1 : -1;
      const a=s-dir*len/2, b=s+dir*len/2;
      const phi=Math.atan2(dot(axes[2],eye),dot(axes[1],eye));
      const arc=(q,t)=>S(P(q,r*cos(t),r*sin(t)));
      const rim=(q,t,n)=>Array.from({length:n+1},(_,i)=>arc(q,t+Math.PI*i/20));
      if(len>0){
        const side=gradient(arc(a,phi-Math.PI/2),arc(a,phi+Math.PI/2),...metal);
        path([...rim(a,phi-Math.PI/2,20),...rim(b,phi+Math.PI/2,20)],side,'#23415c70',.65);
      }
      path(rim(b,phi,40),cap,'#18334e95',.65);
      return b;
    }
    function table(){
      c.fillStyle=gradient([0,0],[0,H],'#eff5f9','#f9fbfd'); c.fillRect(0,0,W,H);
      const top=plane(0,w,h), bottom=plane(-24,w,h);
      c.save();
      c.shadowColor='#122e4650';c.shadowBlur=14*dpi;c.shadowOffsetY=8*dpi;
      face(bottom,'#56758d');c.restore();
      const normals=[[0,-1,0],[1,0,0],[0,1,0],[-1,0,0]];
      for(let i=0;i<4;i++){
        if(dot(normals[i],eye)<0)continue;
        const j=(i+1)%4;
        face([bottom[i],bottom[j],top[j],top[i]],i%2?'#536f87':'#718da1','#3b5e79',.75);
      }
      face(top,gradient(S(top[3]),S(top[1]),'#f2f7fb','#dbe7ef','#c8dae6'),'#90aaba');
      c.save();c.clip();
      const pitch=scene.pitch>0 ? scene.pitch : 25;
      const step=pitch*max(1,Math.ceil(5/(scale*pitch)),Math.ceil(Math.sqrt(w*h/7000)/pitch));
      const r=clamp(scale*3,.72,step*scale*.23);
      for(let x=step;x<w;x+=step){
        for(let y=step;y<h;y+=step){
          const p=S([x,y,0]);
          if(p[0]<-r||p[0]>W+r||p[1]<-r||p[1]>H+r)continue;
          ellipse([p[0],p[1]+.8],r,r*eye[2],'#ffffffd8');
          ellipse(p,r,max(.45,r*eye[2]),'#819bad');
        }
      }
      for(const o of items){
        const p=S([o.x,o.y,0]),r=clamp(o.diameter*.55,16,55)*scale;
        const shadow=c.createRadialGradient(0,0,0,0,0,1);
        shadow.addColorStop(0,'#1735514c');shadow.addColorStop(1,'#1b344800');
        c.save();c.translate(p[0]+.48*r,p[1]);c.scale(r*1.75,r*eye[2]);c.fillStyle=shadow;
        c.fillRect(-1,-1,2,2);c.restore();
      }
      c.restore();
    }
    const steel=['#53728b','#edf7ff','#abbdd0','#465c78'];
    const navy=['#142d43','#496980','#284967','#102b48'];
    const bronze=['#945222','#ffe197','#c58439','#854823'];
    const dark=['#203d55','#284761','#486880'];
    const light=['#7092ac','#9cb7cb','#d0deea'];
    const queue=[], hotspots=[];
    const schedule=(at,draw)=>queue.push({d:depth(at),draw});
    function equipment(o){
      const f=frame(o),{P,axes}=f;
      const mid=P(0), pos=S(mid);
      const front=dot(eye,axes[0])>0 ? 1 : -1;
      const r=max(.1,o.diameter/2), mount=clamp(r*.72,13,30);
      const on=o.id===selectedId||o.id===hover;
      const active=o.enabled!==false;
      const draw=fn=>()=>{c.globalAlpha=active?1:.32;fn();c.globalAlpha=1};
      const shaft=frame({...o,z:0,yaw:0,pitch:90,roll:0});
      const stem=max(0,o.z-.66*r*abs(cos(o.pitch*RAD)));
      const selectable=[[S(shaft.P(0)),pos,max(4,8*scale)]];
      if(stem>0){
        schedule(shaft.P(stem/2),draw(()=>{
          const foot=min(8,stem);
          tube(shaft,foot/2,foot,mount,navy,on?'#10b6a3':'#547685');
          if(stem>foot){
            tube(shaft,(stem+foot)/2,stem-foot,5,steel,'#b2c4d0');
            tube(shaft,(stem+foot)/2-(stem-foot)*.23,(stem-foot)*.54,9,navy,'#4e7089');
          }
        }));
      }
      const glass=gradient([pos[0]-r*scale,pos[1]-r*scale],[pos[0]+r*scale,pos[1]+r*scale],
        '#297ab1','#9ce6fa','#e3faff','#52b9d6','#187eae');
      const optic=(d,radius,fill)=>tube(f,front*d,0,radius,navy,fill);
      if(o.type==='laser')selectable.push([S(P(-max(r*4,82))),pos,max(r,18)*scale]);
      schedule(mid,draw(()=>{
        switch(o.type){
          case 'laser': {
            const L=max(r*4,82), B=max(r*2,36);
            box(f,[-.5*L,0,0],[L,B,B],dark);
            for(let j=2;j<=7;j++)box(f,[-j*L*.105,0,B*.52],[L*.045,B*.88,B*.05],light);
            if(front>0){
              tube(f,0,8,.38*B,steel,'#172d41');
              optic(4,.23*B,'#0f253e');optic(4,.11*B,'#7bffec');
            }else{
              tube(f,-L,4,.29*B,navy,'#142d43');
            }
            break;
          }
          case 'detector': case 'mask': {
            const B=2*r+6;
            box(f,[0,0,0],[8,B,B],dark);
            if(o.type==='detector'){
              box(f,[4*front,0,0],[1,1.7*r,1.7*r],['#367e8b','#4e7c9b','#4d9bb2']);
              for(let i=-1;i<=1;i++){
                face([P(5*front,i*r/2,-.84*r),P(5*front,i*r/2,.84*r)],null,'#b1f4eb',.7);
                face([P(5*front,-.84*r,i*r/2),P(5*front,.84*r,i*r/2)],null,'#b1f4eb',.7);
              }
            }else{
              for(const k of [-1,1]){
                const h=k*o.params.gap/2;
                const q=o.params.size || 1;
                face([[0,0],[6.1,3.5],[8.9,14.5],[2.9,11]].map(([a,b])=>P(5*front,h+(b-7.25)*q,(a-4.475)*q)),'#d9faf7','#92d8d4',1);
              }
            }
            break;
          }
          case 'sample':case 'splitter': {
            box(f,[0,0,-r],[2.35*r,2.35*r,6],dark);
            box(f,[0,0,0],[2*r,2*r,2*r],['#53a1bd9e','#76caddbd','#c9f5fcaa'],'#326e98');
            face([P(-r,r,r),P(r,-r,r),P(r,-r,-r),P(-r,r,-r)],o.type==='sample'?'#20ae9ec2':'#c1e4f088','#3a81a3',1);
            break;
          }
          default: {
            const filter=o.type==='filter', mirror=o.type==='mirror', wave=o.type==='hwp';
            const body=filter?30:mirror?8:12;
            tube(f,0,body,r+3,wave?bronze:navy,mirror?'#829bab':'#273e54');
            optic(body/2,r,filter||o.type==='aperture'?'#172433':glass);
            if(filter || o.type==='aperture')optic(body/2,r*(filter ? .1 : .8),'#b6e6ea');
            if(wave){
              const a=(o.params.hwp||0)*RAD;
              face([-1,1].map(k=>P(front*6,k*r*sin(a),k*r*cos(a))),null,'#197c82',1.5);
            }
          }
        }
      }));
      hotspots.push({p:pos,id:o.id,depth:depth(mid),o,r:clamp((r+4)*scale,8,58),selectable});
    }
    function beam(seg){
      const {from,to,arm}=seg;
      const reflected=String(arm).startsWith('upper')||String(arm).endsWith('/R');
      const line=reflected?'#dc820e':'#008f85', glow=reflected?'#ffb62e44':'#26ceba40';
      const a=S(from),b=S(to),width=clamp(scale*4,1.55,3.6);
      const length=hypot(a[0]-b[0],a[1]-b[1]);
      if(length<.01)return;
      // 长线分段参与画家排序，使光束在经过其他镜架的背面时自然遮挡。
      const steps=clamp(Math.ceil(length/24),1,min(36,max(1,Math.floor(6000/result.segments.length))));
      for(let i=0;i<steps;i++){
        schedule(mix(from,to,(i+.5)/steps),()=>{
          const part=[mix(a,b,i/steps),mix(a,b,(i+1)/steps)];
          path(part,null,glow,width*3);path(part,null,line,width);
          if(length>45 && i===Math.floor(steps/2)){
            c.save();c.translate(...mix(a,b,.5));c.rotate(Math.atan2(b[1]-a[1],b[0]-a[0]));
            path([[-3,-3.7],[5,0],[-3,3.7]],line);c.restore();
          }
        });
      }
    }
    function labels(){
      const selected=q=>q.id===selectedId, pointed=q=>q.id===hover;
      hotspots.sort((l,r)=>(selected(r)-selected(l))||(pointed(r)-pointed(l))||r.depth-l.depth);
      view.targets=[];
      const occupied=[[2,H-84,85,82],[W-124,H-49,124,47]];
      for(const {p,r} of hotspots)occupied.push([p[0]-r,p[1]-r,2*r,2*r]);
      const collides=(x,y,w,h)=>occupied.some(([a,b,m,n])=>x<a+m+4&&x+w+4>a&&y<b+n+4&&y+h+4>b);
      for(const q of hotspots){
        const {o,p:[x,y],r}=q;
        if(x<-r||y<-r||x>W+r||y>H+r)continue;
        const active=selected(q)||pointed(q);
        if(active){
          ellipse(q.p,r+5,r+5,'#18bbac13','#008a7e',1.4);
          ellipse(q.p,r+8,r+8,null,'#0aa7914f',1);
        }
        view.targets.push(q);
        c.font=(active?'600 12px ':'500 11px ')+font;
        const name=String(o.name||o.id);
        let text=name.length>13?name.slice(0,12)+'…':name;
        if(active)text+='  ·  Z '+Number(o.z.toFixed(2))+' mm';
        const tw=Math.ceil(c.measureText(text).width+14), th=active?24:20;
        let place=null;
        const anchors=[[0,-1],[1,-1],[-1,-1],[1,0],[-1,0],[1,1],[-1,1],[0,1]];
        for(const pad of [14,34,57]){
          for(const [u,v] of anchors){
            const a=x-tw/2+u*(tw/2+r+pad), b=y-th/2+v*(th/2+r+pad);
            if(a<4||b<5||a+tw>W-4||b+th>H-4||collides(a,b,tw,th))continue;
            place=[a,b,tw,th];break;
          }
          if(place)break;
        }
        if(!place&&!active)continue;
        const [a,b]=place||[clamp(x-tw/2,4,W-tw-4),clamp(y-r-th-15,4,H-th-4)];
        occupied.push(q.rect=[a,b,tw,th]);
        const px=clamp(x,a,a+tw),py=clamp(y,b,b+th);
        path([mix(q.p,[px,py],min(.9,r/max(1,hypot(x-px,y-py)))),[px,py]],null,active?'#008879':'#7894a8',1);
        c.beginPath();c.roundRect(a,b,tw,th,5);
        c.fillStyle=active?'#00786e':'#ffffffed';c.fill();
        c.strokeStyle=active?'#00685d':'#c9d8e2';c.lineWidth=.8;c.stroke();
        c.fillStyle=active?'white':o.enabled===false?'#8194a2':'#294961';
        c.textAlign='center';c.textBaseline='middle';c.fillText(text,a+tw/2,b+th/2);
      }
    }
    function key(){
      const root=[44,H-40];
      c.font='600 11px '+font;c.textAlign='center';c.textBaseline='middle';
      ['#b65f43','#007c71','#296ea5'].forEach((col,i)=>{
        const target=t=>[root[0]+right[i]*t,root[1]+down[i]*t];
        path([root,target(22)],null,col,1.8);ellipse(target(22),2,2,col);
        c.fillStyle=col;c.fillText('XYZ'[i],...target(32));
      });
      ellipse(root,2.7,2.7,'#34556e');
      const unit=10**Math.floor(Math.log10(96/scale));
      const n=[5,2,1].find(q=>q*unit*scale<=96)*unit;
      const x=W-20, y=H-17,dx=n*scale;
      c.fillStyle='#45637c';c.font='11px '+font;
      c.fillText(Number(n.toPrecision(4))+' mm',x-dx/2,y-13);
      path([[x-dx,y-5],[x-dx,y],[x,y],[x,y-5]],null,c.fillStyle,1.2);
    }
    table();
    for(const o of items)equipment(o);
    for(const seg of result?.segments||[])if(seg.power>0)beam(seg);
    queue.sort((a,b)=>a.d-b.d);
    for(const job of queue)job.draw();
    labels();key();
  }

  function update(view) {
    if(!view || view.pending)return;
    view.pending=requestAnimationFrame(()=>{view.pending=0; paint(view)});
  }
  function reset(view=current){
    if(view){view.cam=camera();update(view)}
  }
  function zoom(factor,view=current,anchor){
    if(!view || !(factor>0))return;
    const {cam,canvas}=view,old=cam.zoom;
    cam.zoom=clamp(old*factor,.28,12);
    const k=cam.zoom/old;
    const x=anchor?anchor[0]-canvas.clientWidth/2:0;
    const y=anchor?anchor[1]-canvas.clientHeight/2-4:0;
    cam.dx=x+(cam.dx-x)*k;cam.dy=y+(cam.dy-y)*k;
    update(view);
  }
  function create(){
    const canvas=document.createElement('canvas');
    canvas.style.cssText='display:block;width:100%;height:100%;touch-action:none;cursor:grab;user-select:none';
    canvas.tabIndex=0;
    canvas.setAttribute('aria-label','三维光路检查。方向键旋转，加减键缩放，Home 复位。');
    const view={canvas,cam:camera(),targets:[]};
    const local=e=>{const box=canvas.getBoundingClientRect();return [e.clientX-box.left,e.clientY-box.top]};
    const hit=([x,y])=>{
      let best=Infinity,id=null;
      for(const q of view.targets){
        const [a,b,w,h]=q.rect||[];
        if(x>=a&&x<=a+w&&y>=b&&y<=b+h)return q.id;
        const d=hypot(q.p[0]-x,q.p[1]-y);
        if(d<q.r+5&&d<best){best=d;id=q.id}
      }
      if(id!=null)return id;
      for(const q of view.targets){
        for(const [[ax,ay],[bx,by],r] of q.selectable){
          const dx=bx-ax,dy=by-ay;
          const t=clamp(((x-ax)*dx+(y-ay)*dy)/max(.01,dx*dx+dy*dy),0,1);
          const d=hypot(x-ax-t*dx,y-ay-t*dy);
          if(d<r&&d<best){best=d;id=q.id}
        }
      }
      return id;
    };
    let drag=null;
    function hover(id){
      if(view.hover===id)return;
      view.hover=id;canvas.style.cursor=id!=null?'pointer':'grab';update(view);
    }
    canvas.addEventListener('pointerdown',e=>{
      if(drag || e.button>1)return;
      canvas.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,anchor:local(e),base:{...view.cam},pan:e.shiftKey||e.button===1};
      hover(null);canvas.style.cursor='grabbing';e.preventDefault();
    });
    canvas.addEventListener('pointermove',e=>{
      if(!drag){hover(hit(local(e)));return}
      if(drag.id!==e.pointerId)return;
      const [x,y]=local(e),{base,anchor,pan}=drag;
      const dx=x-anchor[0],dy=y-anchor[1];
      if(!drag.moved && hypot(dx,dy)<3)return;
      drag.moved=true;
      if(pan){view.cam.dx=base.dx+dx;view.cam.dy=base.dy+dy}
      else{view.cam.yaw=base.yaw-dx*.008;view.cam.tilt=clamp(base.tilt+dy*.007,.08,Math.PI/2-.03)}
      update(view);
    });
    canvas.addEventListener('pointerleave',()=>hover(null));
    canvas.addEventListener('pointerup',e=>{
      if(drag?.id!==e.pointerId)return;
      const id=drag.moved||drag.pan ? null : hit(local(e));
      drag=null;canvas.style.cursor='grab';
      if(id!=null)view.onSelect?.(id);
    });
    canvas.addEventListener('lostpointercapture',()=>{drag=null;canvas.style.cursor='grab'});
    canvas.addEventListener('dblclick',()=>reset(view));
    canvas.addEventListener('wheel',e=>{
      e.preventDefault();
      zoom(Math.exp(-clamp(e.deltaY*(e.deltaMode?16:1),-360,360)*.0016),view,local(e));
    },{passive:false});
    canvas.addEventListener('keydown',e=>{
      switch(e.key){
        case 'ArrowRight':view.cam.yaw-=.12;break;
        case 'ArrowLeft':view.cam.yaw+=.12;break;
        case 'ArrowDown':view.cam.tilt=min(Math.PI/2-.03,view.cam.tilt+.09);break;
        case 'ArrowUp':view.cam.tilt=max(.08,view.cam.tilt-.09);break;
        case 'Home': reset(view);break;
        case '+':case '=':zoom(1.2,view);break;
        case '-':zoom(1/1.2,view);break;
        default:return;
      }
      e.stopPropagation();e.preventDefault();update(view);
    });
    new ResizeObserver(()=>update(view)).observe(canvas);
    return view;
  }
  function draw(container,scene,result,selectedId,onSelect){
    let view=views.get(container);
    if(!view){view=create();views.set(container,view)}
    current=view;
    Object.assign(view,{scene,result,selectedId,onSelect});
    if(view.canvas.parentNode!==container)container.replaceChildren(view.canvas);
    paint(view);
  }
  window.Spatial={draw,reset:()=>reset(),zoom:factor=>zoom(factor)};
})();
