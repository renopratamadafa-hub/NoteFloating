const $=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const RGB=['255,200,87','255,122,156','61,220,151','77,163,255','167,139,250'];
const N=(id,t,c,p,b,todo)=>({id,t,c,p,b:b||'',todo:todo||null});
const def=[N(1,'Daftar belanja',2,1,'',[['Telur 1 kg',1],['Susu UHT',0],['Roti tawar',0],['Kopi bubuk',1]]),N(2,'Ide konten',0,0,'1. Tips catatan mengambang\n2. Review aplikasi favorit'),N(3,'Rapat tim 15.00',3,1,'Bahas target kuartal & bawa laptop.')];
function load(){try{if(window.AndroidApp){const r=window.AndroidApp.getNotesJson();if(r)return JSON.parse(r)}const l=localStorage.getItem('nf');if(l)return JSON.parse(l)}catch(e){}return def}
function save(){const j=JSON.stringify(S.notes);localStorage.setItem('nf',j);if(window.AndroidApp)window.AndroidApp.saveNotesJson(j)}
window.syncFromAndroid=()=>{S.notes=load();render()};
const S={v:'home',q:'',f:0,eid:1,on:0,notes:load()};
const note=id=>S.notes.find(n=>n.id==id),cur=()=>note(S.eid),re=()=>{save();render()};
const T=n=>n.todo?n.todo.map(x=>(x[1]?'☑ ':'☐ ')+x[0]).join('\n'):n.b;
const wc=n=>n.b.trim()?n.b.trim().split(/\s+/).length:0;
const cnt=n=>n.todo?`${n.todo.filter(x=>x[1]).length} dari ${n.todo.length} selesai`:`${wc(n)} kata, ${n.b.length} karakter`;
const card=n=>`<div class="card g" style="--rgb:${RGB[n.c]}" data-a="edit" data-id="${n.id}"><h3><i></i>${esc(n.t||'Tanpa judul')}${n.p?'<em>📌</em>':''}</h3><p>${esc(T(n))}</p><small>${n.todo?'☑ '+n.todo.filter(x=>x[1]).length+'/'+n.todo.length:wc(n)+' kata'}</small></div>`;
const grid=()=>{const q=S.q.toLowerCase();return S.notes.filter(n=>(S.f==0||(S.f==1?n.p:n.todo))&&(n.t+' '+T(n)).toLowerCase().includes(q)).sort((a,b)=>b.p-a.p).map(card).join('')||'<p style="color:var(--mu)">Tidak ada catatan.</p>'};
const body=n=>n.todo?n.todo.map((x,k)=>`<div class="tr"><button class="cb ${x[1]?'on':''}" data-a="tg" data-k="${k}"></button><input class="${x[1]?'d':''}" data-i="ti" data-k="${k}" value="${esc(x[0])}" placeholder="Item"></div>`).join('')+'<button class="add" data-a="add">＋ Tambah item</button>':`<textarea data-i="b" placeholder="Tulis sesuatu…">${esc(n.b)}</textarea>`;
const tools=n=>`<div class="tools"><button class="g pl" data-a="cp">Salin</button><button class="g pl" data-a="ps">Tempel</button><button class="g pl" data-a="md">${n.todo?'Aa Teks':'☑ Checklist'}</button><button class="g pl" data-a="pin">${n.p?'Lepas':'Sematkan'}</button></div>`;
const V={
home:()=>`<header><div class="hd"><h1>Catatan</h1><span class="wm">@davxyyy</span></div><p>${S.notes.length} catatan tersimpan</p></header><section class="g hero"><div class="orb"></div><div class="hi"><b><i class="dot ${S.on?'on':''}"></i>${S.on?'Bola aktif':'Bola mati'}</b><span>Ketuk bola di aplikasi mana pun untuk membuka catatan.</span></div><button class="tg ${S.on?'on':''}" data-a="tog"><i></i></button></section><label class="g search"><input data-i="q" placeholder="Cari catatan…" value="${esc(S.q)}"></label><div class="g seg">${['Semua','Disematkan','Checklist'].map((l,i)=>`<button class="${S.f==i?'on':''}" data-a="f" data-id="${i}">${l}</button>`).join('')}</div><div class="grid" id="grid">${grid()}</div>`,
edit:()=>{const n=note(S.eid);if(!n)return '<p>Kosong.</p>';return `<div class="bar"><button class="g rb" data-a="home">‹</button><b>Edit catatan</b><button class="g pl" data-a="dup">Duplikat</button><button class="g pl red" data-a="del">Hapus</button></div><div class="g sheet" style="--rgb:${RGB[n.c]}"><input class="t" data-i="t" placeholder="Judul" value="${esc(n.t)}"><hr>${body(n)}<div class="cnt" id="cn">${cnt(n)}</div></div>${tools(n)}<div class="dots">${RGB.map((r,i)=>`<button class="${n.c==i?'on':''}" style="--rgb:${r}" data-a="col" data-id="${i}"></button>`).join('')}</div><button class="cta" data-a="fl">Buka mengambang di atas aplikasi lain</button>`}
};
function render(){$('#m').innerHTML=V[S.v]();$('#fab').hidden=S.v!='home'}
let tm;const toast=s=>{const t=$('#toast');t.textContent=s;t.classList.add('on');clearTimeout(tm);tm=setTimeout(()=>t.classList.remove('on'),1800)};
const A={home:()=>{S.v='home';render()},edit:id=>{S.eid=+id;S.v='edit';render()},new:()=>{const n=N(Date.now(),'',S.notes.length%5,0);S.notes.unshift(n);S.eid=n.id;S.v='edit';re()},f:id=>{S.f=+id;render()},tog:()=>{S.on=!S.on;if(window.AndroidApp)window.AndroidApp.toggleBubble(Boolean(S.on));render()},col:id=>{cur().c=+id;re()},pin:()=>{const n=cur();n.p=n.p?0:1;re()},md:()=>{const n=cur();if(n.todo){n.b=n.todo.map(x=>x[0]).join('\n');n.todo=null}else{n.todo=n.b.split('\n').filter(Boolean).map(x=>[x,0]);if(!n.todo.length)n.todo=[['',0]];n.b=''}re()},tg:(i,k)=>{const x=cur().todo[k];x[1]=x[1]?0:1;re()},add:()=>{cur().todo.push(['',0]);re()},cp:()=>{const n=cur();navigator.clipboard?.writeText((n.t+'\n'+T(n)).trim());toast('Tersalin')},ps:async()=>{const n=cur();let tx='Teks tempel';try{tx=await navigator.clipboard.readText()||tx}catch(e){}if(n.todo)n.todo.push([tx,0]);else n.b+=(n.b?'\n':'')+tx;re();toast('Ditempel')},dup:()=>{const m=JSON.parse(JSON.stringify(cur()));m.id=Date.now();m.t=(m.t||'Tanpa judul')+' (salinan)';m.p=0;S.notes.unshift(m);S.eid=m.id;re();toast('Diduplikat')},del:()=>{S.notes=S.notes.filter(n=>n.id!=S.eid);S.eid=S.notes.length?S.notes[0].id:0;S.v='home';re()},fl:()=>{const n=cur();S.on=1;save();if(window.AndroidApp)window.AndroidApp.openFloatingWindow(n.t||'Tanpa judul',T(n))}};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;const f=A[b.dataset.a];f&&f(b.dataset.id,b.dataset.k)});
document.addEventListener('input',e=>{const t=e.target,k=t.dataset.i;if(!k)return;if(k=='q'){S.q=t.value;$('#grid').innerHTML=grid();return}const n=cur();if(k=='t')n.t=t.value;else if(k=='b')n.b=t.value;else if(k=='ti')n.todo[t.dataset.k][0]=t.value;save();const c=$('#cn');if(c)c.textContent=cnt(n)});
const intro=$('#intro'),sk=$('#skip');
if(intro){
  let canSkip=false;
  const hide=()=>intro.classList.add('hide');
  setTimeout(()=>{canSkip=true;sk?.classList.add('on')},2000);
  setTimeout(hide,3000);
  intro.onclick=()=>{if(canSkip)hide()};
}
save();render();
