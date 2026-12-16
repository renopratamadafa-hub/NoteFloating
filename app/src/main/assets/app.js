const $=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const RGB=['255,200,87','255,122,156','61,220,151','77,163,255','167,139,250'];
const DEF=[
  {id:1,t:'Daftar belanja',c:2,p:1,b:'',todo:[['Telur 1 kg',1],['Susu UHT',0],['Roti tawar',0],['Kopi bubuk',1]]},
  {id:2,t:'Ide konten minggu ini',c:0,p:0,b:'1. Tips produktif dengan catatan mengambang\n2. Review aplikasi favorit\n3. Video singkat: 5 trik HP',todo:null},
  {id:3,t:'Rapat tim 15.00',c:3,p:0,b:'Bahas jadwal rilis, pembagian tugas desain, dan target pengujian.',todo:null}
];
function loadNotes(){
  try{
    if(window.AndroidApp&&AndroidApp.getNotesJson){
      const raw=AndroidApp.getNotesJson();
      if(raw)return JSON.parse(raw);
    }
  }catch(e){}
  return JSON.parse(localStorage.getItem('nf_notes')||'null')||DEF;
}
function save(){
  const raw=JSON.stringify(S.notes);
  localStorage.setItem('nf_notes',raw);
  if(window.AndroidApp&&AndroidApp.saveNotesJson)AndroidApp.saveNotesJson(raw);
}
const S={
  v:'home',q:'',f:'all',eid:null,fs:16,impMode:'merge',
  on:localStorage.getItem('nf_on')==='1',
  notes:loadNotes()
};
const cur=()=>S.notes.find(n=>n.id===S.eid);
const txt=n=>n.todo?n.todo.map(x=>(x[1]?'☑ ':'☐ ')+x[0]).join('\n'):n.b;
const wc=n=>n.b.trim()?n.b.trim().split(/\s+/).length:0;
const info=n=>n.todo?`${n.todo.filter(x=>x[1]).length} dari ${n.todo.length} item selesai`:`${wc(n)} kata · ${n.b.length} karakter`;
let tm;const toast=s=>{const t=$('#toast');t.textContent=s;t.classList.add('on');clearTimeout(tm);tm=setTimeout(()=>t.classList.remove('on'),1600)};

function buildBackupJson(){
  return JSON.stringify({app:'NoteFloat',version:1,exportedAt:new Date().toISOString(),notes:S.notes},null,2);
}

function buildReadableText(){
  if(!S.notes.length)return '';
  return S.notes.map((n,i)=>`${i+1}. ${n.t||'Tanpa judul'}${n.p?' 📌':''}\n${txt(n)||'(Kosong)'}`).join('\n\n──────────\n\n');
}

function applyImportedJson(raw){
  let parsed;
  try{parsed=JSON.parse(String(raw).trim())}catch(e){return toast('Format backup tidak valid')}
  const list=Array.isArray(parsed)?parsed:(Array.isArray(parsed?.notes)?parsed.notes:null);
  if(!list||!list.length)return toast('Tidak ada catatan di dalam backup');
  const now=Date.now();
  const clean=list.map((item,idx)=>({
    id:now+idx+Math.floor(Math.random()*1000),
    t:String(item.t||''),
    c:Number(item.c)||0,
    p:item.p?1:0,
    b:String(item.b||''),
    todo:Array.isArray(item.todo)?item.todo.map(r=>[String(r[0]||''),r[1]?1:0]):null
  }));
  if(S.impMode==='replace'){
    S.notes=clean;
  }else{
    S.notes=[...clean,...S.notes];
  }
  save();
  $('#xfer').classList.remove('on');
  $('#impBox').value='';
  render();
  toast(`${clean.length} catatan berhasil diimpor`);
}

window.onBackupFileLoaded=raw=>applyImportedJson(raw);

function render(){
  if(S.v==='edit'){
    const n=cur();if(!n){S.v='home';return render()}
    $('#app').innerHTML=`
      <div class="eb"><button class="glass bk" data-a="bk">‹</button><span>Edit catatan</span>
      <button class="pill" data-a="dup">Duplikat</button><button class="pill" data-a="del">Hapus</button></div>
      <div class="sheet" style="--rgb:${RGB[n.c]}">
        <input class="ttl" id="ttl" value="${esc(n.t)}" placeholder="Judul catatan...">
        ${n.todo?n.todo.map((x,k)=>`<div class="tr"><button class="chk ${x[1]?'on':''}" data-a="tg" data-k="${k}"></button><input class="${x[1]?'d':''}" data-i="ti" data-k="${k}" value="${esc(x[0])}" placeholder="Item daftar"></div>`).join('')+`<button class="pill" style="margin-top:8px" data-a="addi">＋ Tambah item</button>`:`<textarea class="body" data-i="b" placeholder="Tulis catatan Anda di sini...">${esc(n.b)}</textarea>`}
        <div class="meta" id="meta">${info(n)}</div>
      </div>
      <div class="tools">
        <button class="pill" data-a="cp">Salin</button><button class="pill" data-a="ps">Tempel</button>
        <button class="pill" data-a="md">${n.todo?'Teks':'Checklist'}</button><button class="pill" data-a="pin">${n.p?'Lepas':'Sematkan'}</button>
      </div>
      <div class="glass cols"><span style="font-size:13px;color:var(--mu)">Warna catatan</span><div class="dots">${RGB.map((_,idx)=>`<button class="cd ${n.c===idx?'on':''}" style="--rgb:${RGB[idx]}" data-a="col" data-k="${idx}"></button>`).join('')}</div></div>
      <button class="cta" data-a="flt">Buka mengambang di atas aplikasi lain</button>`;
    return;
  }
  const list=S.notes.filter(n=>(S.f==='all'||(S.f==='pin'&&n.p)||(S.f==='todo'&&n.todo))&&(!S.q||(n.t+' '+txt(n)).toLowerCase().includes(S.q.toLowerCase())));
  $('#app').innerHTML=`
    <div class="hdr">
      <div><h1>Catatan</h1><p id="sub">${S.notes.length} catatan tersimpan</p></div>
      <div class="hact">
        <button class="xbtn" data-a="openXfer">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
          <span>Bagikan</span>
        </button>
        <span class="wm">@davxyyy</span>
      </div>
    </div>
    <div class="glass hero">
      <div class="orb"></div>
      <div class="htxt"><b><i class="dot ${S.on?'on':''}"></i>${S.on?'Bola aktif':'Bola mati'}</b><span>${S.on?'Mengambang di atas aplikasi lain':'Ketuk sakelar untuk mengaktifkan'}</span></div>
      <button class="sw ${S.on?'on':''}" data-a="bub"><i></i></button>
    </div>
    <div class="glass srch"><span>⌕</span><input id="q" value="${esc(S.q)}" placeholder="Cari catatan…"></div>
    <div class="glass seg">${[['all','Semua'],['pin','Disematkan'],['todo','Checklist']].map(([k,l])=>`<button class="${S.f===k?'on':''}" data-a="fltby" data-k="${k}">${l}</button>`).join('')}</div>
    ${list.length?`<div class="grid">${list.map(n=>`<article class="card" style="--rgb:${RGB[n.c]}" data-a="op" data-id="${n.id}"><h3>${n.p?'📌 ':''}${esc(n.t||'Tanpa judul')}</h3><p>${esc(txt(n)||'Catatan kosong')}</p><span class="tag">${n.todo?`${n.todo.filter(x=>x[1]).length}/${n.todo.length} selesai`:`${wc(n)} kata`}</span></article>`).join('')}</div>`:`<div class="empty">Belum ada catatan pada filter ini.</div>`}
    <button class="fab" data-a="add">＋</button>`;
}

const A={
  bub:()=>{S.on=!S.on;localStorage.setItem('nf_on',S.on?'1':'0');window.AndroidApp?.toggleBubble(S.on);render()},
  fltby:(_,k)=>{S.f=k;render()},
  op:id=>{S.eid=+id;S.v='edit';render()},
  bk:()=>{S.v='home';render()},
  add:()=>{const n={id:Date.now(),t:'',c:S.notes.length%5,p:0,b:'',todo:null};S.notes.unshift(n);S.eid=n.id;S.v='edit';save();render()},
  dup:()=>{const n=cur(),c=JSON.parse(JSON.stringify(n));c.id=Date.now();c.t=(c.t||'Catatan')+' (Salinan)';S.notes.unshift(c);save();toast('Catatan diduplikat')},
  del:()=>{S.notes=S.notes.filter(n=>n.id!==S.eid);S.v='home';save();render();toast('Catatan dihapus')},
  tg:(_,k)=>{const n=cur();n.todo[k][1]=n.todo[k][1]?0:1;save();render()},
  addi:()=>{cur().todo.push(['',0]);save();render()},
  cp:()=>{const n=cur(),s=txt(n).trim();if(!s)return toast('Catatan kosong');navigator.clipboard?.writeText(s);toast('Isi tersalin')},
  ps:async()=>{const t=await navigator.clipboard?.readText().catch(()=>'');if(!t)return toast('Clipboard kosong');const n=cur();if(n.todo)n.todo.push([t,0]);else n.b+=(n.b?'\n':'')+t;save();render();toast('Ditempel')},
  md:()=>{const n=cur();if(n.todo){n.b=n.todo.map(x=>x[0]).join('\n');n.todo=null}else{n.todo=n.b.split('\n').filter(Boolean).map(x=>[x,0]);if(!n.todo.length)n.todo=[['',0]];n.b=''}save();render()},
  pin:()=>{const n=cur();n.p=n.p?0:1;save();render();toast(n.p?'Disematkan':'Dilepas')},
  col:(_,k)=>{cur().c=+k;save();render()},
  flt:()=>{const n=cur();S.on=true;localStorage.setItem('nf_on','1');window.AndroidApp?.openFloatingWindow(n.t||'Tanpa judul',txt(n));toast('Membuka jendela mengambang…')},
  openXfer:()=>{
    $('#xInfo').textContent=`${S.notes.length} catatan siap dikirim atau digabungkan antar perangkat.`;
    $('#xfer').classList.add('on');
  },
  closeXfer:()=>$('#xfer').classList.remove('on'),
  imMode:(_,k)=>{
    S.impMode=k;
    $('#imMerge').classList.toggle('on',k==='merge');
    $('#imRepl').classList.toggle('on',k==='replace');
  },
  shFile:()=>{
    if(!S.notes.length)return toast('Belum ada catatan');
    const json=buildBackupJson();
    if(window.AndroidApp?.shareAllNotesFile){
      AndroidApp.shareAllNotesFile(json);
    }else{
      navigator.clipboard?.writeText(json);
      toast('Kode backup disalin');
    }
  },
  shTxt:()=>{
    const text=buildReadableText();
    if(!text)return toast('Belum ada catatan');
    if(window.AndroidApp?.shareAllNotesText){
      AndroidApp.shareAllNotesText(text);
    }else{
      navigator.clipboard?.writeText(text);
      toast('Teks catatan disalin');
    }
  },
  cpCode:()=>{
    if(!S.notes.length)return toast('Belum ada catatan');
    navigator.clipboard?.writeText(buildBackupJson());
    toast('Kode backup tersalin');
  },
  impFile:()=>{
    if(window.AndroidApp?.importBackupFile){
      AndroidApp.importBackupFile();
    }else{
      toast('Gunakan tempel kode backup di bawah');
    }
  },
  impCode:()=>{
    const raw=$('#impBox').value;
    if(!raw.trim())return toast('Tempel kode backup terlebih dahulu');
    applyImportedJson(raw);
  }
};

document.addEventListener('click',e=>{
  if(e.target.id==='xfer'){A.closeXfer();return}
  const b=e.target.closest('[data-a]');if(!b)return;
  A[b.dataset.a]?.(b.dataset.id,b.dataset.k||b.dataset.m);
});
document.addEventListener('input',e=>{
  const t=e.target;
  if(t.id==='q'){S.q=t.value;render();const i=$('#q');i.focus();i.setSelectionRange(S.q.length,S.q.length);return}
  const n=cur();if(!n)return;
  if(t.id==='ttl')n.t=t.value;
  else if(t.dataset.i==='b')n.b=t.value;
  else if(t.dataset.i==='ti')n.todo[t.dataset.k][0]=t.value;
  save();$('#meta').textContent=info(n);
});

window.syncFromAndroid=()=>{S.notes=loadNotes();render()};
render();

(function(){
  const intro=$('#intro'),skip=$('#skipIntro');
  let done=false;
  const closeIntro=()=>{if(done)return;done=true;intro.classList.add('hide')};
  setTimeout(()=>skip.classList.add('show'),2000);
  setTimeout(closeIntro,3000);
  skip.addEventListener('click',closeIntro);
})();
