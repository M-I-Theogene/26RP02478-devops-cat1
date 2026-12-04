window.DP=(function(){
const $=(s,c=document)=>c.querySelector(s);
const $$=(s,c=document)=>Array.from(c.querySelectorAll(s));

function counters(){
  $$('.kpi-num[data-count]').forEach(el=>{
    const target=parseFloat(el.dataset.count);
    const pre=el.dataset.prefix||'';
    const suf=el.dataset.suffix||'';
    const dec=parseInt(el.dataset.decimals||'0');
    const t0=performance.now(),dur=900;
    function frame(t){
      const p=Math.min(1,(t-t0)/dur);
      const e=1-Math.pow(1-p,3);
      const v=target*e;
      el.textContent=pre+(dec?v.toFixed(dec):Math.round(v).toLocaleString())+suf;
      if(p<1)requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });
}

function sparkline(cv,data,color){
  if(!cv||!data||!data.length)return;
  const dpr=window.devicePixelRatio||1;
  const w=cv.clientWidth||cv.parentElement.clientWidth;
  const h=cv.clientHeight||44;
  cv.width=w*dpr;cv.height=h*dpr;
  const x=cv.getContext('2d');x.scale(dpr,dpr);
  const min=Math.min(...data),max=Math.max(...data),rng=(max-min)||1;
  const pad=3;
  const pts=data.map((v,i)=>[pad+i*(w-2*pad)/(data.length-1),h-pad-((v-min)/rng)*(h-2*pad)]);
  const hex=color||'#0F7B54';
  const gr=x.createLinearGradient(0,0,0,h);
  gr.addColorStop(0,hex+'3d');gr.addColorStop(1,hex+'00');
  x.beginPath();
  x.moveTo(pts[0][0],pts[0][1]);
  for(let i=1;i<pts.length;i++){
    const [x0,y0]=pts[i-1],[x1,y1]=pts[i];
    x.quadraticCurveTo(x0,y0,(x0+x1)/2,(y0+y1)/2);
  }
  x.lineTo(pts[pts.length-1][0],pts[pts.length-1][1]);
  const line=new Path2D();
  x.strokeStyle=hex;x.lineWidth=2;x.lineCap='round';x.lineJoin='round';x.stroke();
  x.lineTo(pts[pts.length-1][0],h);x.lineTo(pts[0][0],h);x.closePath();
  x.fillStyle=gr;x.fill();
  const last=pts[pts.length-1];
  x.beginPath();x.arc(last[0],last[1],3,0,7);x.fillStyle=hex;x.fill();
  x.beginPath();x.arc(last[0],last[1],6,0,7);x.fillStyle=hex+'33';x.fill();
}

function initSparks(){
  $$('.spark').forEach(cv=>{
    const d=(cv.dataset.spark||'').split(',').map(Number).filter(n=>!isNaN(n));
    sparkline(cv,d,cv.dataset.color);
  });
}

function openModal(id){const m=$('#'+id);if(m)m.classList.add('show')}
function closeModal(id){const m=$('#'+id);if(m)m.classList.remove('show')}

let toastT;
function toast(msg){
  let t=$('.toast');
  if(!t){t=document.createElement('div');t.className='toast';document.body.appendChild(t)}
  t.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>'+msg;
  requestAnimationFrame(()=>t.classList.add('show'));
  clearTimeout(toastT);
  toastT=setTimeout(()=>t.classList.remove('show'),2400);
}

function deduct(btn,amount){
  const sub=btn.closest('.stock').querySelector('.stock-sub');
  const m=sub.textContent.match(/([\d,]+)\s*(kg|units|doses|L)/);
  if(m){
    let v=Math.max(0,parseInt(m[1].replace(/,/g,''))-amount);
    sub.textContent=sub.textContent.replace(/[\d,]+\s*(kg|units|doses|L)/,v.toLocaleString()+' '+m[2]);
    toast('Deducted '+amount+' '+m[2]);
  }
  btn.style.transform='scale(.9)';
  setTimeout(()=>btn.style.transform='',160);
}

document.addEventListener('click',e=>{
  const ov=e.target.closest('.overlay');
  if(ov&&e.target===ov)ov.classList.remove('show');
  const seg=e.target.closest('.seg button');
  if(seg){$$('.seg button',seg.parentElement).forEach(b=>b.classList.remove('active'));seg.classList.add('active')}
  const chip=e.target.closest('.chip');
  if(chip){$$('.chip',chip.parentElement).forEach(b=>b.classList.remove('active'));chip.classList.add('active')}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')$$('.overlay.show').forEach(o=>o.classList.remove('show'))});

if(window.Chart){
  Chart.defaults.font.family="'Inter',sans-serif";
  Chart.defaults.font.size=11;
  Chart.defaults.color='#8B9A91';
}
const tip={backgroundColor:'#0C1D13',padding:12,cornerRadius:12,titleColor:'#fff',titleFont:{family:"'Inter',sans-serif",weight:'600',size:12},bodyColor:'#D7E4DA',bodyFont:{family:"'Inter',sans-serif",size:12},boxWidth:8,boxHeight:8,usePointStyle:true,padding:12};
const legend={usePointStyle:true,pointStyle:'circle',boxWidth:8,padding:16,font:{family:"'Inter',sans-serif",size:12,weight:'500'},color:'#75857B'};
const ax={x:{grid:{display:false},border:{display:false},ticks:{color:'#8B9A91'}},y:{grid:{color:'#ECF1EC'},border:{display:false},ticks:{color:'#8B9A91'}}};

document.addEventListener('DOMContentLoaded',()=>{counters();initSparks()});
window.addEventListener('resize',()=>{clearTimeout(window.__sr);window.__sr=setTimeout(initSparks,200)});

return{$,$$,counters,sparkline,initSparks,openModal,closeModal,toast,deduct,tip,legend,ax};
})();
