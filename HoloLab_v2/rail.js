/* Optical path of the Lloyd-mirror interference system, after Fig. 3.14–3.15.
   Diagram coordinates are unfolded for legibility, not a metrical ray trace. */
(() => {
  'use strict';
  const bounds=[0,126,249,376,502,620,874,994,1160];
  const labels=['氦镉激光器','半波片与快门','空间滤波','扩束准直','双孔光阑','调节镜组与洛埃镜','棱镜与浸没层','曝光显影'];
  const fmt=(x,n=2)=>Number.isFinite(+x)?String(+Number(x).toFixed(n)):'—';
  const mirror=(x,y,length,angle,back)=>`
    <g transform="translate(${x},${y}) rotate(${angle}) scale(1,${back})">
      <rect x="${-length/2}" width="${length}" height="7" rx="1" fill="url(#or-steel)" stroke="#435773"/>
      <path d="M${-length/2} 0h${length}" stroke="#40b8cc" stroke-width="2.5"/>
      <path d="M${-length/2+3} 2h${length-6}" stroke="#eefbff"/>
    </g>`;
  window.opticRail=(target,p,selected,onSelect)=>{
    const theta=90-2*(p.theta1-p.theta2);
    const open=p.shutter!==false, filtered=p.filter!==false, plate=p.plate!==false, lloyd=p.lloyd!==false;
    const vals=[fmt(p.lambda)+' nm · '+fmt(p.power)+' mW',open?(plate?fmt(p.hwp)+'°':'无波片')+' · '+fmt(p.time)+' s':'快门关闭',
      filtered?'针孔 Ø '+fmt(p.pin)+' μm':'已旁路','f = '+fmt(p.focus??500)+' mm',p.stop?'分波前':'已移除',
      lloyd?'θᵢₙ = '+fmt(theta)+'°':'仅直射臂',p.mode==='ideal'?'胶内目标':'φ = '+fmt(p.phi)+'°','AZ MiR 701'];
    const active=document.activeElement;
    const hadFocus=target.contains(active);
    const opacity=Math.min(1,Math.sqrt(Math.max(0,p.power)/50));
    const showBeam=p.time>0&&open?opacity:0;
    const focusAperture=Math.min(6,Math.max(0,p.pin/5));
    target.innerHTML=`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1160 176" width="100%" role="group" aria-label="全息曝光光路展开示意，可选择各模块" style="display:block;font-family:inherit;user-select:none">
    <defs>
      <linearGradient id="or-steel" x2="0" y2="1">
        <stop stop-color="#45546b"/><stop offset=".19" stop-color="#8292a7"/><stop offset=".46" stop-color="#4a5d76"/><stop offset=".84" stop-color="#2c3d55"/><stop offset="1" stop-color="#516982"/>
      </linearGradient>
      <linearGradient id="or-chrome" x2="0" y2="1">
        <stop stop-color="#8399b1"/><stop offset=".28" stop-color="#e4f1f8"/><stop offset=".6" stop-color="#93abc3"/><stop offset=".9" stop-color="#5c7088"/><stop offset="1" stop-color="#b7c7d7"/>
      </linearGradient>
      <linearGradient id="or-glass">
        <stop stop-color="#6aafcf" stop-opacity=".85"/><stop offset=".37" stop-color="#dcfbff" stop-opacity=".84"/><stop offset="1" stop-color="#61bbd6" stop-opacity=".69"/>
      </linearGradient>
      <linearGradient id="or-face" x2="1" y2=".65">
        <stop stop-color="#8ccbe2"/><stop offset=".65" stop-color="#e9fafd"/><stop offset="1" stop-color="#85cfdb"/>
      </linearGradient>
      <linearGradient id="or-uv" x2="0" y2="1">
        <stop stop-color="#6963ee" stop-opacity=".10"/><stop offset=".5" stop-color="#6a5bea" stop-opacity=".33"/><stop offset="1" stop-color="#6963ee" stop-opacity=".10"/>
      </linearGradient>
      <style>
        .or-key{cursor:pointer}
        .or-key:focus{outline:none}
        .or-key:hover .or-zone{fill:#009f8f;fill-opacity:.045}
        .or-key:focus-visible .or-zone{stroke:#007d72;stroke-width:2;stroke-dasharray:5 3}
        .or-key:hover .or-name{fill:#007d72}
      </style>
    </defs>
    <g pointer-events="none">
      ${bounds.slice(0,-1).map((x,i)=>i===selected?
        `<rect x="${x+2}" y="2" width="${bounds[i+1]-x-4}" height="172" rx="11" fill="#eaf8f5" stroke="#8ccfc4"/>`:'').join('')}
      <path d="M20 61H638" stroke="#a5b3c6" stroke-dasharray="3 5"/>
      <!-- Laser housing, cooling fins and exit tube -->
      <g transform="translate(23 61)">
        <rect x="6" y="18" width="58" height="5" rx="2" fill="#344962"/>
        <path d="M3 -19l6 -5h62l-5 5z" fill="#99aabe"/>
        <path d="M66 -19l5 -5v38l-5 5z" fill="#263b52"/>
        <rect y="-20" width="66" height="39" rx="3" fill="url(#or-steel)" stroke="#42546a"/>
        <path d="M4 -15H62" stroke="#cbd9ea" opacity=".8"/>
        <rect x="4" y="-9" width="56" height="19" rx="1" fill="#263b52"/>
        <text x="32" y="4" font-size="10.5" font-weight="600" text-anchor="middle" fill="#e0edff">He–Cd</text>
        <circle cx="57" cy="14" r="1.8" fill="${p.power>0?'#55e4bc':'#8292a7'}"/>
        <rect x="66" y="-12" width="11" height="24" rx="1.5" fill="url(#or-chrome)" stroke="#576d84"/>
        <rect x="77" y="-8" width="7" height="16" rx="1" fill="url(#or-steel)"/>
      </g>
      <!-- Half-wave plate and shutter -->
      <g opacity="${plate?1:.16}">
      <ellipse cx="165" cy="61" rx="10" ry="29" fill="url(#or-steel)" stroke="#455b78"/>
      <ellipse cx="168" cy="61" rx="9.4" ry="28" fill="url(#or-glass)" stroke="#3e8aab"/>
      <path d="M168 37Q180 58 168 85" fill="none" stroke="white" stroke-width="1.6"/>
      <path d="M159 70L177 52" stroke="#287d9a" stroke-width="1.5"/>
      </g><g transform="translate(210 61)">
        <rect x="-7" y="-26" width="14" height="52" rx="2" fill="url(#or-steel)"/>
        <rect x="-4" y="-8" width="11" height="16" fill="#c1ced9"/>
        <rect x="-7" y="-6" width="14" height="12" fill="${showBeam?'#f7fbfe':'#33435c'}"/>
        <rect x="-8" y="-31" width="16" height="8" rx="2" fill="#475c76"/>
        <circle cy="-27" r="2" fill="${showBeam?'#54dec8':'#9aaec5'}"/>
      </g>
      <!-- Microscope objective and pinhole -->
      <g transform="translate(268 61)" stroke="#536780">
        <rect y="-17" width="30" height="34" rx="2" fill="url(#or-steel)"/>
        <path d="M29 -16L42 -10V10L29 16Z" fill="url(#or-chrome)"/>
        <rect x="39" y="-12" width="6" height="24" rx="1" fill="url(#or-steel)"/>
        <rect x="4" y="-17" width="4" height="34" fill="#46b6ad" stroke="none"/>
        <path d="M11 -16V16M14 -16V16M17 -16V16M20 -16V16M23 -16V16" stroke="#233349" opacity=".6"/>
        <ellipse cx="45" cy="0" rx="3.5" ry="9" fill="url(#or-glass)"/>
      </g>
      <g fill="url(#or-steel)" opacity="${filtered?1:.12}">
        <rect x="351" y="33" width="6" height="${28-focusAperture}" rx="1"/>
        <rect x="351" y="${61+focusAperture}" width="6" height="${28-focusAperture}" rx="1"/>
      </g>
      <g opacity="${opacity}">
        <path d="M107 61H203" stroke="#7064ee" stroke-width="7" opacity=".19"/>
        <path d="M107 61H203" stroke="#6143dc" stroke-width="2.5"/>
      </g>
      <g opacity="${showBeam}">
        <path d="M203 61H268" stroke="#7064ee" stroke-width="7" opacity=".19"/>
        <path d="M203 61H268" stroke="#6143dc" stroke-width="2.5"/>
        <path d="M314 53L354 61L314 69Z" fill="#6a54e8" fill-opacity=".28" stroke="#7664ec"/>
        <path d="M354 61L438 29H561V93H438Z" fill="url(#or-uv)"/>
        <path d="M354 61L438 29H561M354 61L438 93H561" stroke="#7868ee" stroke-width="1.3" fill="none"/>
        <path d="M354 61H561" stroke="#7868ee" stroke-width="1.4"/>
        <path d="M354 61L438 45H561M354 61L438 77H561" stroke="#7868ee" stroke-width="1.3" fill="none"/>
      </g>
      <path d="M438 24C421 34 421 88 438 98C455 88 455 34 438 24Z" fill="url(#or-glass)" stroke="#3985a7" stroke-width="1.6"/>
      <path d="M437 28C425 42 425 80 437 94" fill="none" stroke="white" stroke-width="2"/>
      <g opacity="${p.stop?1:.12}" fill="url(#or-steel)" stroke="#374b66">
        <rect x="554" y="20" width="14" height="20" rx="1.5"/>
        <rect x="554" y="50" width="14" height="22" rx="1.5"/>
        <rect x="554" y="82" width="14" height="20" rx="1.5"/>
      </g>
      <!-- The upper beam reflects at the Lloyd mirror, the lower beam goes directly to the prism. -->
      <g fill="none" stroke-linejoin="round" opacity="${showBeam}">
        ${p.stop?'':'<path d="M561 29H637L719 111 864 55" stroke="#7764ef" stroke-width="36" opacity=".08"/>'}
        <path d="M561 45H657L708 96 852 52${lloyd?' 906 60 930 63':''}" stroke="#7553f6" stroke-width="6" opacity=".28"/>
        <path d="M561 77H734.25L768.25 111 906 69 930 63" stroke="#4a7dfa" stroke-width="6" opacity=".28"/>
        <path d="M561 45H657L708 96 852 52${lloyd?' 906 60 930 63':''}" stroke="#7546dc" stroke-width="2.1"/>
        <path d="M561 77H734.25L768.25 111 906 69 930 63" stroke="#3667e8" stroke-width="2.1"/>
        <path d="M596 41l8 4-8 4z M785 68l8 1-6 6z" fill="#7546dc"/>
        <path d="M596 73l8 4-8 4z M840 85l8 1-6 6z" fill="#3667e8"/>
      </g>
      ${mirror(695.63,61,111,22.5,-1)}
      ${mirror(738.12,103.5,86,14,1)}
      <g opacity="${lloyd?1:.12}">${mirror(852,52,38,-4.3,-1)}</g>
      <g fill="#526b84" font-size="11.5" text-anchor="middle" font-weight="500">
        <text x="713" y="38">M₁</text>
        <text x="796" y="112">M₂</text>
        <text x="842" y="33">洛埃镜</text>
      </g>
      <!-- Main prism faces and liquid / resist stack, shown edge-on. -->
      <path d="M898 62L930 26 930 100Z" fill="url(#or-face)" fill-opacity=".72" stroke="#3c90b2" stroke-width="1.6"/>
      <path d="M898 62L888 56 920 20 930 26Z" fill="#d5f3fc" stroke="#3c90b2"/>
      <path d="M888 56V66L920 95 930 100 898 62Z" fill="#8fc3dc" fill-opacity=".67" stroke="#3c90b2"/>
      <g opacity="${showBeam}" fill="none" stroke-width="2">
        <path d="M894 58L906 60 935 63" stroke="#7546dc" opacity="${lloyd?1:0}"/>
        <path d="M894 73L906 69 935 63" stroke="#3667e8"/>
      </g>
      <path d="M933 28V97" stroke="#48bece" stroke-width="3"/>
      <path d="M937 28V97" stroke="#e29934" stroke-width="4"/>
      <rect x="940" y="22" width="8" height="81" fill="url(#or-glass)" stroke="#4f8aa3" rx="1"/>
      <path d="M953 60L1022 31M953 66L1009 88" stroke="#90a7b7" stroke-dasharray="4 4"/>
      <!-- Enlarged grating cross section, schematic only. -->
      <g stroke-linejoin="round">
        <path d="M1011 78L1043 52H1143L1111 78Z" fill="#cae3f2" stroke="#5686a3"/>
        <path d="M1011 78H1111V91H1011Z" fill="#a8cddd" stroke="#5686a3"/>
        <path d="M1111 78L1143 52V65L1111 91Z" fill="#79abc6" stroke="#5686a3"/>
        ${Array.from({length:6},(_,i)=>`
          <g transform="translate(${1012+i*18} 77)" stroke="#186e76" stroke-width=".85">
            <path d="M0 0V-22L32 -48H41V-26L9 0Z" fill="#45969d"/>
            <path d="M0 0H9V-22H0Z" fill="#5ab9b6"/>
            <path d="M0 -22L32 -48H41L9 -22Z" fill="#a9ece1"/>
          </g>`).join('')}
      </g>
    </g>
    ${labels.map((name,i)=>{
      const x=bounds[i],w=bounds[i+1]-x,c=x+w/2,sel=selected===i;
      return `<g role="button" class="or-key" tabindex="0" aria-label="${name}，${vals[i]}" aria-pressed="${sel}" data-stage="${i}">
        <rect class="or-zone" x="${x+2}" y="2" width="${w-4}" height="172" rx="11" fill="transparent"/>
        <text x="${x+12}" y="20" font-size="11" fill="${sel?'#007d72':'#8499ac'}" font-weight="600">0${i+1}</text>
        <text class="or-name" x="${c}" y="140" text-anchor="middle" font-size="14.5" font-weight="600" fill="${sel?'#007d72':'#1e3751'}">${name}</text>
        <text x="${c}" y="161" text-anchor="middle" fill="${sel?'#067567':'#5a7187'}" font-size="12.5" style="font-variant-numeric:tabular-nums">${vals[i]}</text>
      </g>`;
    }).join('')}
    </svg>`;
    target.querySelectorAll('[data-stage]').forEach(el=>{
      const idx=Number(el.dataset.stage);
      el.addEventListener('click',()=>onSelect(idx));
      el.addEventListener('keydown',e=>{
        const dir=({ArrowRight:1,ArrowLeft:-1})[e.key];
        if(e.key!==' '&&e.key!=='Enter'&&!dir)return;
        e.preventDefault();
        onSelect((idx+(dir||0)+labels.length)%labels.length);
      });
      if(hadFocus&&idx===selected)el.focus({preventScroll:true});
    });
  };
})();
