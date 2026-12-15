const $=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const RGB=['255,200,87','255,122,156','61,220,151','77,163,255','167,139,250'];
const def=[{id:1,t:'Daftar belanja',c:2,p:1,b:'',todo:[['Telur 1 kg',1],['Susu UHT',0],['Roti tawar',0],['Kopi bubuk',1]]},{id:2,t:'Ide konten minggu ini',c:0,p:0,b:'1. Tips produktif dengan catatan mengambang\n2. Review aplikasi favorit\n3. Video singkat: 5 trik HP',todo:null}];
function load(){try{if(window.AndroidFloat){const r=AndroidFloat.getNotesJson();if(r)return JSON.parse(r)}}catch(e){}return def}
function save(){if(window.AndroidFloat)AndroidFloat.saveNotesJson(JSON.stringify(notes))}

let prefs={bubSize:58,bubOpacity:100,tabMode:'top',sideDock:'right'};
try{
  if(window.AndroidFloat?.getPrefsJson){
    prefs=Object.assign(prefs,JSON.parse(AndroidFloat.getPrefsJson()));
  }
}catch(e){}

let notes=load(),eid=notes[0]?.id||1,fs=14,cfgOpen=false;
const cur=()=>notes.find(n=>n.id==eid)||notes[0];
const txt=n=>n.todo?n.todo.map(x=>(x[1]?'☑ ':'☐ ')+x[0]).join('\n'):n.b;
const wc=n=>n.b.trim()?n.b.trim().split(/\s+/).length:0;
const info=n=>n.todo?`${n.todo.filter(x=>x[1]).length} dari ${n.todo.length} item selesai`:`${wc(n)} kata, ${n.b.length} karakter`;
let tm;const toast=s=>{const t=$('#tst');t.textContent=s;t.classList.add('on');clearTimeout(tm);tm=setTimeout(()=>t.classList.remove('on'),1400)};

function applyBubbleStyle(){
  document.documentElement.style.setProperty('--bsz',prefs.bubSize+'px');
  document.documentElement.style.setProperty('--bop',(prefs.bubOpacity/100).toFixed(2));
  $('#rSz').value=prefs.bubSize;
  $('#vSz').textContent=prefs.bubSize+'px';
  $('#rOp').value=prefs.bubOpacity;
  $('#vOp').textContent=prefs.bubOpacity+'%';
  $('#mTop').classList.toggle('on',prefs.tabMode==='top');
  $('#mSide').classList.toggle('on',prefs.tabMode==='side');
  $('#wrap').className=prefs.sideDock==='left'?'left':'right';
}

function syncPrefs(){
  applyBubbleStyle();
  window.AndroidFloat?.updateSettings(prefs.bubSize,prefs.bubOpacity,prefs.tabMode);
}

function render(){
  notes=load();
  if(!notes.length){notes=[{id:Date.now(),t:'',c:3,p:0,b:'',todo:null}];save()}
  const n=cur();eid=n.id;
  $('#win').style.setProperty('--rgb',RGB[n.c||0]);
  $('#cfgBtn').classList.toggle('on',cfgOpen);
  $('#noteView').style.display=cfgOpen?'none':'flex';
  $('#cfg').style.display=cfgOpen?'flex':'none';

  const isSide=prefs.tabMode==='side';
  $('#tabs').style.display=isSide?'none':'flex';
  $('#stabs').style.display=(isSide&&!cfgOpen)?'flex':'none';

  $('#tabs').innerHTML=notes.map(x=>`<button class="tab ${x.id==eid?'on':''}" style="--rgb:${RGB[x.c||0]}" data-a="sel" data-id="${x.id}">${esc(x.t||'Tanpa judul')}</button>`).join('')+`<button class="tab addt" data-a="addn">＋</button>`;
  $('#stabs').innerHTML=notes.map(x=>`<button class="stab ${x.id==eid?'on':''}" style="--rgb:${RGB[x.c||0]}" data-a="sel" data-id="${x.id}">${esc(x.t||'Tanpa judul')}</button>`).join('')+`<button class="stab adds" data-a="addn">＋ Baru</button>`;

  $('#ttl').value=n.t||'';
  $('#bd').innerHTML=n.todo
    ?n.todo.map((x,k)=>`<div class="tr"><button class="chk ${x[1]?'on':''}" data-a="tg" data-k="${k}"></button><input class="${x[1]?'d':''}" data-i="ti" data-k="${k}" value="${esc(x[0])}" placeholder="Item"></div>`).join('')+`<button class="add" data-a="addi">＋ Tambah item</button>`
    :`<textarea data-i="b" placeholder="Tulis catatan di atas aplikasi lain...">${esc(n.b||'')}</textarea>`;
  $('#cnt').textContent=info(n);
  $('#ft').innerHTML=`<button class="pill" data-a="cp">Salin</button><button class="pill" data-a="ps">Tempel</button><button class="pill" data-a="md">${n.todo?'Aa Teks':'☑ Checklist'}</button><button class="pill" data-a="pin">${n.p?'Lepas':'Sematkan'}</button>`;
  applyBubbleStyle();
}

window.selectByTitle=t=>{notes=load();const f=notes.find(x=>(x.t||'Tanpa judul')==t);if(f)eid=f.id;render()};
window.setSideDock=d=>{prefs.sideDock=d;$('#wrap').className=d==='left'?'left':'right'};
window.setMode=m=>{
  $('#bub').style.display=m?'none':'block';
  $('#wrap').style.display=m?'flex':'none';
  if(m){cfgOpen=false;render()}
};

const A={
  cfg:()=>{cfgOpen=!cfgOpen;render()},
  tmode:(id,k,el)=>{prefs.tabMode=el.dataset.m;syncPrefs();render()},
  min:()=>{cfgOpen=false;window.AndroidFloat?.collapse()},
  fm:()=>{fs=Math.max(11,fs-1);document.documentElement.style.setProperty('--fs',fs+'px')},
  fp:()=>{fs=Math.min(20,fs+1);document.documentElement.style.setProperty('--fs',fs+'px')},
  sel:id=>{eid=+id;render()},
  addn:()=>{const n={id:Date.now(),t:'',c:notes.length%5,p:0,b:'',todo:null};notes.unshift(n);eid=n.id;save();render()},
  tg:(id,k)=>{const n=cur();n.todo[k][1]=n.todo[k][1]?0:1;save();render()},
  addi:()=>{cur().todo.push(['',0]);save();render()},
  cp:()=>{const n=cur(),s=(n.t+'\n'+txt(n)).trim();window.AndroidFloat?AndroidFloat.copyText(s):navigator.clipboard?.writeText(s);toast('Tersalin')},
  ps:()=>{const n=cur(),t=window.AndroidFloat?AndroidFloat.pasteText():'';if(!t)return toast('Clipboard kosong');if(n.todo)n.todo.push([t,0]);else n.b+=(n.b?'\n':'')+t;save();render();toast('Ditempel')},
  md:()=>{const n=cur();if(n.todo){n.b=n.todo.map(x=>x[0]).join('\n');n.todo=null}else{n.todo=n.b.split('\n').filter(Boolean).map(x=>[x,0]);if(!n.todo.length)n.todo=[['',0]];n.b=''}save();render()},
  pin:()=>{const n=cur();n.p=n.p?0:1;save();render();toast(n.p?'Disematkan':'Dilepas')}
};

document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;A[b.dataset.a]?.(b.dataset.id,b.dataset.k,b)});
$('#rSz').addEventListener('input',e=>{prefs.bubSize=+e.target.value;syncPrefs()});
$('#rOp').addEventListener('input',e=>{prefs.bubOpacity=+e.target.value;syncPrefs()});
$('#ttl').addEventListener('input',e=>{
  cur().t=e.target.value;save();
  const label=e.target.value||'Tanpa judul';
  const on1=$('.tab.on');if(on1)on1.textContent=label;
  const on2=$('.stab.on');if(on2)on2.textContent=label;
});
document.addEventListener('input',e=>{const t=e.target,k=t.dataset.i;if(!k)return;const n=cur();if(k=='b')n.b=t.value;else if(k=='ti')n.todo[t.dataset.k][0]=t.value;save();$('#cnt').textContent=info(n)});

function bindDrag(el,isBub){
  let sx=0,sy=0,wx=0,wy=0,moved=false;
  const dpr=window.devicePixelRatio||1;
  el.addEventListener('touchstart',e=>{
    if(e.target.closest('button'))return;
    const t=e.touches[0];sx=t.screenX;sy=t.screenY;moved=false;
    const p=(window.AndroidFloat?.getPos()||'40,200').split(',');wx=+p[0];wy=+p[1];
  },{passive:true});
  el.addEventListener('touchmove',e=>{
    if(e.target.closest('button'))return;
    const t=e.touches[0],dx=t.screenX-sx,dy=t.screenY-sy;
    if(Math.abs(dx)>4||Math.abs(dy)>4)moved=true;
    if(moved)window.AndroidFloat?.setPos(Math.round(wx+dx*dpr),Math.round(wy+dy*dpr));
  },{passive:true});
  el.addEventListener('touchend',()=>{
    if(!isBub)return;
    if(!moved)window.AndroidFloat?.expand();
    else window.AndroidFloat?.snapBubble();
  });
}
bindDrag($('#bub'),true);
bindDrag($('#hdr'),false);

let rx=0,ry=0,rw=300,rh=400;
$('#rsz').addEventListener('touchstart',e=>{
  const t=e.touches[0];rx=t.screenX;ry=t.screenY;
  const p=(window.AndroidFloat?.getPos()||'0,0,300,400').split(',');rw=+p[2]||300;rh=+p[3]||400;
},{passive:true});
$('#rsz').addEventListener('touchmove',e=>{
  const t=e.touches[0];
  window.AndroidFloat?.setSize(Math.round(rw+(t.screenX-rx)),Math.round(rh+(t.screenY-ry)));
},{passive:true});

applyBubbleStyle();
render();
