// Charts drawn as SVG. Colours are page tokens, so they follow light and dark; saved images always use the light set.
const LIGHT={'--ink':'#1b1d1f','--mute':'#5c6166','--line':'#d9dbdd','--s1':'#2f6296','--s2':'#009f75','--bg':'#ffffff'};
const FONT='Arial,Helvetica,sans-serif';
const xesc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const meas=document.createElement('canvas').getContext('2d');
const tw=(t,s=13)=>{meas.font=s+'px '+FONT;return meas.measureText(t).width};
const fit=(t,w,s=13)=>{if(tw(t,s)<=w)return t;let a=0,b=t.length;while(a<b){const m=(a+b+1)>>1;tw(t.slice(0,m)+'…',s)<=w?a=m:b=m-1}return t.slice(0,a).trimEnd()+'…'};
const txt=(x,y,t,o='')=>`<text x="${x}" y="${y}" font-size="13" fill="var(--ink)" ${o}>${xesc(t)}</text>`;
const ticks=(max,n=4)=>{if(!(max>0))return[0];const r=max/n,p=10**Math.floor(Math.log10(r)),s=[1,2,2.5,5,10].map(k=>k*p).find(k=>k>=r),o=[];for(let v=0;v<=max*1.0001;v+=s)o.push(v);return o};

// rows: {label, v:[a,b?], tip, go}
function barSvg(W,rows,{fmt}){
  const lw=Math.min(300,Math.max(110,Math.min(W*.38,Math.max(...rows.map(r=>tw(r.label)))+12))),vw=Math.max(...rows.map(r=>tw(fmt(r.t))))+10,pw=Math.max(40,W-lw-vw),max=Math.max(...rows.map(r=>r.t))||1,H=rows.length*28+4;
  const bar=(x,w,y,c,end)=>{if(w<=0)return'';const r=end?Math.min(4,w/2):0;return`<path d="M${x} ${y}h${w-r}q${r} 0 ${r} ${r}v${16-2*r}q0 ${r} ${-r} ${r}h${r-w}z" fill="var(${c})"/>`};
  return{H,s:`<path d="M${lw} 0V${H}" stroke="var(--line)"/>`+rows.map((r,i)=>{const y=i*28+6,a=Math.max(0,r.v[0])/max*pw,b=r.v.length>1?Math.max(0,r.v[1])/max*pw:0,g=a>3&&b>3?2:0;
    return`<g data-i="${i}" ${r.go?'tabindex="0" role="button" class="hit"':''} aria-label="${xesc(r.label+': '+fmt(r.t))}"><rect x="0" y="${y-6}" width="${W}" height="28" fill="transparent"/>${txt(lw-8,y+13,fit(r.label,lw-10),'text-anchor="end"')}${bar(lw,a,y,'--s1',!b)}${bar(lw+a+g,b-g,y,'--s2',true)}${txt(lw+a+b+6,y+13,fmt(r.t))}</g>`}).join('')}
}
function colSvg(W,rows,{fmt}){
  const H=250,b=44,max=Math.max(...rows.map(r=>r.t))||1,s=W/rows.length,w=Math.min(56,s*.62);
  return{H,s:`<path d="M0 ${H-b}H${W}" stroke="var(--line)"/>`+rows.map((r,i)=>{const h=r.t/max*(H-b-24),x=i*s+(s-w)/2,y=H-b-h,q=Math.min(4,h/2),L=r.label.split('|');
    return`<g data-i="${i}"><rect x="${i*s}" y="0" width="${s}" height="${H}" fill="transparent"/>${h>0?`<path d="M${x} ${H-b}V${y+q}q0 ${-q} ${q} ${-q}h${w-2*q}q${q} 0 ${q} ${q}V${H-b}z" fill="var(--s1)"/>`:''}${txt(i*s+s/2,y-6,fmt(r.t),'text-anchor="middle"')}${L.map((l,k)=>txt(i*s+s/2,H-b+17+k*15,fit(l,s-2),'text-anchor="middle"')).join('')}</g>`}).join('')}
}
// share of output held by the largest 1..n factories
function curveSvg(W,pts,{marks}){
  const H=250,l=44,b=40,t=12,r=16,n=pts.length,X=i=>l+(n>1?i/(n-1):1)*(W-l-r),Y=v=>t+(1-v)*(H-t-b),st=Math.max(1,Math.floor(n/300));let d='';
  for(let i=0;i<n;i+=st)d+=(d?'L':'M')+X(i).toFixed(1)+' '+Y(pts[i]).toFixed(1);d+='L'+X(n-1)+' '+Y(pts[n-1]);
  return{H,l,r,s:[0,.25,.5,.75,1].map(v=>`<path d="M${l} ${Y(v)}H${W-r}" stroke="var(--line)"/>${txt(l-6,Y(v)+4,v*100+'%','text-anchor="end"')}`).join('')+`<path d="${d}" fill="none" stroke="var(--s1)" stroke-width="2" stroke-linejoin="round"/>`+marks.filter(k=>k<=n).map(k=>`<circle cx="${X(k-1)}" cy="${Y(pts[k-1])}" r="5" fill="var(--s1)" stroke="var(--bg)" stroke-width="2"/>`).join('')+txt(l,H-18,'1')+txt(W-r,H-18,n.toLocaleString('en-IN'),'text-anchor="end"')+txt((W+l)/2,H-4,'Factories, largest first','text-anchor="middle" style="fill:var(--mute)"')+`<path class="cross" d="" stroke="var(--mute)"/>`};
}
// import price as a multiple of the domestic price, log scale, 1 = same price
function ratioSvg(W,rows){
  const lw=Math.min(300,Math.max(110,Math.min(W*.42,Math.max(...rows.map(r=>tw(r.label)))+12))),vw=52,pw=W-lw-vw,m=Math.max(1,...rows.map(r=>Math.abs(Math.log10(r.t)))),X=v=>lw+8+(Math.log10(Math.max(v,1e-9))/m+1)/2*(pw-16),H=rows.length*28+30;
  const tk=m<=1?[.1,.3,1,3,10].filter(v=>Math.abs(Math.log10(v))<=m+.001):Array.from({length:2*Math.floor(m)+1},(_,i)=>10**(i-Math.floor(m)));
  return{H,s:tk.map(v=>`<path d="M${X(v)} 0V${H-24}" stroke="var(${v===1?'--mute':'--line'})"/>`+txt(X(v),H-8,v===1?'Same':(+v.toPrecision(2))+'×','text-anchor="middle"')).join('')+rows.map((r,i)=>{const y=i*28+14,x=X(r.t);
    return`<g data-i="${i}" tabindex="0" role="button" class="hit" aria-label="${xesc(r.label)}"><rect x="0" y="${y-14}" width="${W}" height="28" fill="transparent"/>${txt(lw-8,y+4,fit(r.label,lw-10),'text-anchor="end"')}<path d="M${X(1)} ${y}H${x}" stroke="var(--s1)" stroke-width="2"/><circle cx="${x}" cy="${y}" r="5" fill="var(--s1)"/>${txt(W-vw+6,y+4,r.t>=10?Math.round(r.t)+'×':r.t.toFixed(r.t<.1?2:1)+'×')}</g>`}).join('')}
}
// a finished SVG with title, legend and source, for saving as an image
function toPng(title,sub,legend,src,body,W,H){
  const h=H+92+(legend?24:0),top=60+(legend?24:0);let s=`<svg xmlns="http://www.w3.org/2000/svg" width="${W+48}" height="${h}" viewBox="0 0 ${W+48} ${h}" font-family="Arial,Helvetica,sans-serif"><rect width="100%" height="100%" fill="var(--bg)"/><text x="24" y="30" font-size="18" font-weight="700" fill="var(--ink)">${xesc(fit(title,W,18))}</text><text x="24" y="50" font-size="13" fill="var(--mute)">${xesc(fit(sub,W))}</text>${legend?`<rect x="24" y="62" width="12" height="12" fill="var(--s1)"/>${txt(42,73,'Domestic')}<rect x="116" y="62" width="12" height="12" fill="var(--s2)"/>${txt(134,73,'Imported')}`:''}<g transform="translate(24 ${top})">${body}</g><text x="24" y="${h-12}" font-size="12" fill="var(--mute)">${xesc(src)}</text></svg>`;
  s=s.replace(/var\((--\w+)\)/g,(_,k)=>LIGHT[k]);
  return new Promise((y,n)=>{const i=new Image();i.onload=()=>{const c=document.createElement('canvas');c.width=(W+48)*2;c.height=h*2;const x=c.getContext('2d');x.scale(2,2);x.drawImage(i,0,0);c.toBlob(b=>b?y(b):n(Error('The image could not be made.')),'image/png')};i.onerror=()=>n(Error('The image could not be made.'));i.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s)});
}
