const $=i=>document.getElementById(i),sb=supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
const NAMES=['شکۆ','کارزان','هەردووکمان'],ITEMS=['کێبڵ','کەللە','باڵانس','حەقدەست','شەحنی کامل','دەفتەر','قەڵەم','درع','درعی کامێرا','بەرگ','Apple ID'];
const TABS={home:['سەرەکی','M3 11l9-8 9 8M5 10v10h14V10'],shift:['شەفت','M12 7v5l3 2M12 3a9 9 0 100 18 9 9 0 000-18'],sales:['فرۆشتن','M4 5h2l2 10h10l2-7H7M9 20h.1M18 20h.1'],cash:['قاسە','M3 7h18v12H3zM3 11h18M16 15h2'],more:['زیاتر','M5 12h.1M12 12h.1M19 12h.1']};
const SUB={products:'کاڵا و کۆگا',customers:'کڕیار و قەرز',reports:'ڕاپۆرتەکان',theme:'ڕووکار و تەمە'};
let S={},view='home',from,to;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const money=n=>Number(n||0).toLocaleString('en-US')+' د.ع';
const when=d=>new Date(d).toLocaleString('en-GB',{dateStyle:'short',timeStyle:'short'});
const day=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const sum=(a,f)=>a.reduce((t,x)=>t+Number(f(x)||0),0);
function toast(m){$('toast').textContent=m;$('toast').classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>$('toast').classList.remove('on'),3000)}
async function q(r){const{data,error}=await r;if(error){toast('هەڵە: '+error.message);throw error}return data}
async function all(t,sel='*'){let o=[];for(let i=0;;i+=1000){const d=await q(sb.from(t).select(sel).order('id').range(i,i+999));o=o.concat(d);if(d.length<1000)return o}}
async function load(){
  const [products,customers,sales,shifts,entries,moves,debts]=await Promise.all([all('products'),all('customers'),all('sales','*,sale_items(*),customers(name)'),all('cash_shifts'),all('shift_entries'),all('cash_moves'),all('customer_debts')]);
  const by=(a,k)=>a.sort((x,y)=>String(y[k]).localeCompare(String(x[k])));
  S={products,customers,sales:by(sales,'created_at'),shifts:by(shifts,'opened_at'),entries:by(entries,'created_at'),moves:by(moves,'created_at'),debts:by(debts,'created_at')};
  draw();
}
const open_=()=>S.shifts.find(s=>!s.closed_at);
const profitOf=id=>sum(S.entries.filter(e=>e.shift_id===id),e=>e.profit);
const debtOf=id=>sum(S.debts.filter(d=>d.customer_id===id),d=>d.amount);
// قاسە = دوایین پارەی ژمێردراو + جوڵەکانی دوای ئەو شەفتە
function box(){const last=S.shifts.filter(s=>s.closed_at).sort((a,b)=>b.closed_at.localeCompare(a.closed_at))[0];
  const later=S.moves.filter(m=>!last||new Date(m.created_at)>new Date(last.closed_at));
  return{last,total:Number(last?.closing_cash||0)+sum(later,m=>m.direction==='in'?m.amount:-m.amount)}}
const acts=(k,id,edit=true)=>`${edit?`<button class="icon" aria-label="دەستکاری" data-a="edit" data-k="${k}" data-id="${id}">✎</button>`:''}<button class="icon neg" aria-label="سڕینەوە" data-a="del" data-k="${k}" data-id="${id}">✕</button>`;
const row=(a,b,v,x='',c='')=>`<div class="row"><div><b>${esc(a)}</b><small>${esc(b)}</small></div><em class="${c}">${v}</em>${x}</div>`;
const card=(t,h)=>`<section class="card"><h2>${t}</h2>${h||'<small>هێشتا هیچ تۆمارێک نییە.</small>'}</section>`;
const hero=(t,v,s)=>`<div class="hero"><small>${t}</small><strong>${money(v)}</strong><small>${s}</small></div>`;
const stat=(t,v)=>`<div class="card stat"><small>${t}</small><strong>${v}</strong></div>`;
const add=(k,t,c='')=>`<button class="btn ${c}" data-a="add" data-k="${k}">${t}</button>`;
const shiftRow=s=>row(`${s.staff_name} · ${s.period}`,`${when(s.opened_at)} · ${s.closed_at?'پارەی ژمێردراو '+money(s.closing_cash):'کراوەیە'}${s.note?' · '+s.note:''}`,money(profitOf(s.id)),acts('shift',s.id),'pos');
const entryRow=e=>row(e.item,(e.sale_id?'فرۆشتن · ':'')+(e.brand?e.brand+' · ':'')+when(e.created_at),money(e.profit),e.sale_id?'':acts('entry',e.id),e.profit<0?'neg':'pos');
const VIEWS={
 home(){const t=new Date().toDateString(),today=x=>new Date(x.created_at).toDateString()===t,b=box(),o=open_();
  return hero('پارەی ناو قاسە',b.total,b.last?'دوایین ژماردن: '+money(b.last.closing_cash):'هێشتا هیچ شەفتێک دانەخراوە')+
  `<div class="pair">${stat('قازانجی ئەمڕۆ',money(sum(S.entries.filter(today),e=>e.profit)))}${stat('فرۆشتنی ئەمڕۆ',money(sum(S.sales.filter(today),s=>s.total)))}${stat('کۆی قەرز',money(sum(S.debts,d=>d.amount)))}${stat('شەفت',o?esc(o.staff_name):'داخراوە')}</div>`+
  card('دوایین شەفتەکان',S.shifts.slice(0,4).map(shiftRow).join(''))},
 shift(){const o=open_();if(!o)return card('هیچ شەفتێک کراوە نییە',add('shift','کردنەوەی شەفت'));
  const l=S.entries.filter(e=>e.shift_id===o.id);
  return hero(`قازانجی شەفتی ${esc(o.staff_name)} (${esc(o.period)})`,profitOf(o.id),'لە '+when(o.opened_at))+
  `<div class="chips">${ITEMS.map((n,i)=>`<button data-a="add" data-k="entry" data-id="${i}">${n}</button>`).join('')}<button data-a="add" data-k="entry">+ هی تر</button></div><br>`+
  card('تۆمارەکانی ئەم شەفتە',l.map(entryRow).join(''))+`<button class="btn" data-a="close">داخستنی شەفت</button>`},
 sales(){return add('sale','فرۆشتنی نوێ')+'<br><br>'+card('فرۆشتنەکان',S.sales.map(s=>{const i=s.sale_items[0]||{};return row(`${i.product_name||'—'} × ${i.quantity||0}`,`${s.customers?.name||'نەقد'}${s.payment_method==='debt'?' · قەرز':''} · ${when(s.created_at)}`,money(s.total),acts('sale',s.id))}).join(''))},
 cash(){const b=box();return hero('پارەی ناو قاسە',b.total,'دوایین ژماردن + جوڵەکانی دوای ئەو')+add('move','پارە خستنە ناو / دەرهێنان')+'<br><br>'+
  card('جوڵەکان',S.moves.map(m=>row(m.note||(m.direction==='in'?'خستنە ناو':'دەرهێنان'),`${m.staff_name} · ${when(m.created_at)}`,money(m.amount),acts('move',m.id),m.direction==='in'?'pos':'neg')).join(''))+
  card('پارەی ژمێردراوی شەفتەکان',S.shifts.filter(s=>s.closed_at).map(s=>row(`${s.staff_name} · ${s.period}`,when(s.closed_at),money(s.closing_cash),acts('shift',s.id))).join(''))},
 theme(){const m=localStorage.rcMode||'auto',t=localStorage.rcTheme||'aurora';return card('دۆخ',`<div class="modes">${[['auto','سیستەم'],['light','ڕۆژ'],['dark','شەو']].map(([k,n])=>`<button class="btn ${k===m?'':'soft'}" data-a="mode" data-k="${k}">${n}</button>`).join('')}</div>`)+card('تەمەکان',`<div class="themes">${Object.entries(THEMES).map(([k,v])=>`<button class="${k===t?'on':''}" data-a="theme" data-k="${k}" style="background:linear-gradient(135deg,${v[1]},${v[2]} 55%,${v[3]})">${v[0]}</button>`).join('')}</div>`)},
 more(){return Object.entries(SUB).map(([k,t])=>`<button class="btn soft" data-a="go" data-k="${k}">${t}</button>`).join('')},
 products(){return add('product','زیادکردنی کاڵا')+'<br><br>'+card('کاڵاکان',S.products.map(p=>row(p.name,`کڕین ${money(p.purchase_price)} · ماوە ${p.quantity}`,money(p.sale_price),acts('product',p.id),p.quantity<5?'neg':'')).join(''))},
 customers(){return add('customer','زیادکردنی قەرزدار')+'<br><br>'+card('کڕیارەکان',S.customers.map(c=>row(c.name,c.phone||'',money(debtOf(c.id)),(debtOf(c.id)>0?`<button class="icon pos" aria-label="دانەوەی قەرز" data-a="pay" data-id="${c.id}">﹩</button>`:'')+`<button class="icon" aria-label="زیادکردنی قەرز" data-a="owe" data-id="${c.id}">＋</button>`+acts('customer',c.id))).join(''))+
  card('قەرز و دانەوەکان',S.debts.filter(d=>!d.sale_id).map(d=>row(S.customers.find(c=>c.id===d.customer_id)?.name,(d.amount<0?'دانەوە':'قەرز'+(d.note?' · '+d.note:''))+' · '+when(d.created_at),money(Math.abs(d.amount)),acts('debt',d.id),d.amount<0?'pos':'neg')).join(''))},
 reports(){const In=d=>{const x=day(new Date(d));return x>=from&&x<=to},list=S.shifts.filter(s=>In(s.opened_at)),total=a=>sum(a,s=>profitOf(s.id));
  const item=e=>{const n=S.sales.find(s=>s.id===e.sale_id)?.sale_items[0]?.quantity;return row(e.item+(n>1?' × '+n:''),(e.sale_id?'فرۆشتن':'')+(e.brand?' '+e.brand:''),money(e.profit),e.sale_id?'':acts('entry',e.id),e.profit<0?'neg':'pos')};
  return `<section class="card"><div class="pair"><button class="btn soft" data-a="range" data-k="week">ئەم هەفتەیە</button><button class="btn soft" data-a="range" data-k="month">ئەم مانگە</button></div><button class="btn soft" data-a="range" data-k="last">مانگی پێشوو</button><br><div class="pair"><label>لە<input type="date" id="from" value="${from}"></label><label>بۆ<input type="date" id="to" value="${to}"></label></div></section>`+
  `<div class="hero split"><div><small>کۆی قازانج</small><strong>${money(total(list))}</strong><small>${from} — ${to}</small></div><ul>${NAMES.map(n=>`<li><span>${n}</span><b>${money(total(list.filter(s=>s.staff_name===n)))}</b></li>`).join('')}</ul></div>`+
  (list.map(s=>`<section class="card">${shiftRow(s)}<div class="items">${S.entries.filter(e=>e.shift_id===s.id).map(item).join('')||'<small>هیچ کاڵایەک تۆمار نەکراوە.</small>'}</div></section>`).join('')||card('شەفتەکان',''))+'<button class="btn" data-a="pdf">داگرتنی ڕاپۆرت (PDF)</button><button class="btn danger" data-a="purge">سڕینەوەی داتای ئەم ماوەیە</button>'}
};
function draw(){$('title').textContent=(TABS[view]?.[0])||SUB[view];$('main').innerHTML=VIEWS[view]();
  $('tabs').innerHTML=Object.entries(TABS).map(([k,[t,d]])=>`<button class="${k===view||(k==='more'&&SUB[view])?'on':''}" data-a="go" data-k="${k}"><svg viewBox="0 0 24 24"><path d="${d}"/></svg>${t}</button>`).join('')}
// پەنجەرەیەکی هاوبەش بۆ هەموو زیادکردن و دەستکارییەک
function form(title,fields,save){const d=$('dlg');
  d.innerHTML=`<form><h3>${title}</h3>${fields.map(([n,l,v='',type='text',opt])=>`<label>${l}${Array.isArray(type)?`<select name="${n}">${type.map(([a,b])=>`<option value="${a}" ${a==v?'selected':''}>${esc(b)}</option>`).join('')}</select>`:`<input name="${n}" type="${type}" ${type==='number'?'inputmode="decimal" step="any"':''} value="${esc(v)}" ${opt?'':'required'}>`}</label>`).join('')}<button class="btn">پاشەکەوت</button><button type="button" class="btn soft">پاشگەزبوونەوە</button></form>`;
  d.querySelector('.soft').onclick=()=>d.close();
  d.querySelector('form').onsubmit=async ev=>{ev.preventDefault();const b=ev.submitter;if(b)b.disabled=true;try{await save(Object.fromEntries(new FormData(ev.target)));d.close();await load()}finally{if(b)b.disabled=false}};
  d.showModal();if(d.querySelector('[name=item]')?.value)d.querySelector('[name=profit]').focus()}
const names=NAMES.map(n=>[n,n]);
const TABLE={shift:'cash_shifts',entry:'shift_entries',move:'cash_moves',product:'products',customer:'customers',debt:'customer_debts'};
const LIST={shift:'shifts',entry:'entries',move:'moves',product:'products',customer:'customers',debt:'debts',sale:'sales'};
function edit(k,id,preset){const r=id?S[LIST[k]].find(x=>x.id===id):{};
  const write=data=>q(id?sb.from(TABLE[k]).update(data).eq('id',id):sb.from(TABLE[k]).insert(data));
  if(k==='shift')return form('شەفت',[['staff_name','ناو',r.staff_name,names],['period','کات',r.period,[['ڕۆژ','ڕۆژ'],['شەو','شەو']]],...(r.closed_at?[['closing_cash','پارەی ژمێردراو',r.closing_cash,'number'],['note','تێبینی',r.note,'text',1]]:[])],write);
  if(k==='entry')return form('قازانج',[['item','کاڵا',r.item??preset],['brand','براند (ئارەزوومەندانە)',r.brand,'text',1],['profit','قازانج',r.profit,'number']],d=>write(id?d:{...d,shift_id:open_().id}));
  if(k==='move')return form('جوڵەی قاسە',[['direction','جۆر',r.direction,[['in','خستنە ناو'],['out','دەرهێنان']]],['amount','بڕ',r.amount,'number'],['staff_name','ناو',r.staff_name,names],['note','تێبینی',r.note,'text',1]],write);
  if(k==='product')return form('کاڵا',[['name','ناو',r.name],['purchase_price','نرخی کڕین',r.purchase_price,'number'],['sale_price','نرخی فرۆشتن',r.sale_price,'number'],['quantity','بڕی کۆگا',r.quantity,'number']],write);
  if(k==='customer'&&id)return form('کڕیار',[['name','ناو',r.name],['phone','مۆبایل',r.phone,'tel',1]],write);
  if(k==='customer')return form('قەرزداری نوێ',[['name','ناوی قەرزدار',''],['phone','مۆبایل','','tel',1],['amount','بڕی قەرز','','number',1],['note','تێبینی (چی بردووە)','','text',1]],async d=>{
    const name=d.name.trim();let c=S.customers.find(x=>x.name.trim().toLowerCase()===name.toLowerCase());
    if(!c)[c]=await q(sb.from('customers').insert({name,phone:d.phone}).select());
    if(+d.amount>0)await q(sb.from('customer_debts').insert({customer_id:c.id,amount:+d.amount,note:d.note}))});
  if(k==='debt')return form(r.amount<0?'دانەوەی قەرز':'قەرز',[['amount','بڕ',Math.abs(r.amount),'number'],['note','تێبینی',r.note,'text',1]],d=>write({amount:Math.sign(r.amount)*Math.abs(d.amount),note:d.note}));
  if(k==='sale'&&id){const i=r.sale_items[0];return form('دەستکاری فرۆشتن',[['qty','ژمارە',i.quantity,'number'],['price','نرخی دانە',i.unit_price,'number']],d=>q(sb.rpc('edit_sale',{p_sale:id,p_qty:+d.qty,p_price:+d.price})))}
  if(!open_())return toast('سەرەتا شەفتێک بکەرەوە');
  if(!S.products.length)return toast('سەرەتا کاڵا زیاد بکە');
  form('فرۆشتنی نوێ',[['p','کاڵا','',S.products.map(p=>[p.id,`${p.name} — ${money(p.sale_price)} (${p.quantity})`])],['n','ژمارە',1,'number'],['c','ناوی کڕیار (بۆ قەرز پێویستە)','','text',1],['m','پارەدان','cash',[['cash','نەقد'],['debt','قەرز']]]],d=>q(sb.rpc('make_sale',{p_product:d.p,p_qty:+d.n,p_customer:d.c,p_payment:d.m})))}
function range(k){const n=new Date(),f=new Date(n);if(k==='last'){from=day(new Date(n.getFullYear(),n.getMonth()-1,1));to=day(new Date(n.getFullYear(),n.getMonth(),0));return}k==='week'?f.setDate(n.getDate()-(n.getDay()+1)%7):f.setDate(1);from=day(f);to=day(n)}
async function act({a,k,id}){
  if(a==='go'){view=k;draw();scrollTo(0,0);return load()}
  if(a==='range'){range(k);return draw()}
  if(a==='add')return edit(k,null,k==='entry'?ITEMS[id]:undefined);
  if(a==='edit')return edit(k,id);
  if(a==='del'){if(!confirm(k==='shift'?'شەفتەکە و هەموو قازانجەکانی دەسڕدرێنەوە. دڵنیایت؟':'دڵنیایت لە سڕینەوە؟'))return;
    await q(k==='sale'?sb.rpc('drop_sale',{p_sale:id}):sb.from(TABLE[k]).delete().eq('id',id));return load()}
  if(a==='close')return form('داخستنی شەفت',[['closing_cash','پارەی ژمێردراو','','number'],['note','تێبینی','','text',1]],d=>q(sb.from('cash_shifts').update({...d,closed_at:new Date().toISOString()}).eq('id',open_().id)));
  if(a==='pay')return form('دانەوەی قەرز',[['amount','بڕ',debtOf(id),'number']],async d=>{if(!(+d.amount>0&&+d.amount<=debtOf(id))){toast('بڕەکە دروست نییە');throw 0}await q(sb.from('customer_debts').insert({customer_id:id,amount:-d.amount,note:'دانەوە'}))});
  if(a==='owe')return form('زیادکردنی قەرز',[['amount','بڕ','','number'],['note','تێبینی','','text',1]],async d=>{if(!(+d.amount>0)){toast('بڕەکە دروست نییە');throw 0}await q(sb.from('customer_debts').insert({customer_id:id,amount:+d.amount,note:d.note}))});
  if(a==='mode'||a==='theme'){localStorage[a==='mode'?'rcMode':'rcTheme']=k;applyTheme();return draw()}
  if(a==='pdf')return pdf();
  if(a==='purge')return form(`سڕینەوەی داتا: ${from} — ${to}`,[['ok','سەرەتا PDF دابگرە. ئەمە ناگەڕێتەوە. بۆ دڵنیابوون بنووسە: سڕینەوە','']],async d=>{
    if(d.ok.trim()!=='سڕینەوە'){toast('وشەکە دروست نییە');throw 0}
    await q(sb.rpc('purge',{p_from:new Date(from+'T00:00').toISOString(),p_to:new Date(to+'T23:59:59.999').toISOString()}));toast('داتاکە سڕایەوە')});
}
function pdf(){const In=d=>{const x=day(new Date(d));return x>=from&&x<=to},list=S.shifts.filter(s=>In(s.opened_at)).reverse(),total=a=>sum(a,s=>profitOf(s.id));
  const table=(h,rows)=>`<table><thead><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(x=>`<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  $('print').innerHTML=`<h1>RCENTER — ڕاپۆرت</h1><p>${from} — ${to}</p><h2>کۆی قازانج: ${money(total(list))}</h2>`+
  table(['ناو','قازانج'],NAMES.map(n=>[n,money(total(list.filter(s=>s.staff_name===n)))]))+
  list.map(s=>`<h3>${esc(s.staff_name)} · ${esc(s.period)} · ${when(s.opened_at)}</h3><p>قازانج: ${money(profitOf(s.id))} — پارەی ژمێردراو: ${s.closed_at?money(s.closing_cash):'کراوەیە'}${s.note?' — '+esc(s.note):''}</p>`+
    table(['کاڵا','قازانج'],S.entries.filter(e=>e.shift_id===s.id).map(e=>[esc(e.item+(e.brand?' '+e.brand:'')),money(e.profit)]))).join('')+
  '<h3>جوڵەی قاسە</h3>'+table(['بەروار','ناو','تێبینی','بڕ'],S.moves.filter(m=>In(m.created_at)).map(m=>[when(m.created_at),esc(m.staff_name),esc(m.note),(m.direction==='in'?'هاتوو ':'دەرچوو ')+money(m.amount)]))+
  `<p>کۆی قەرزی ئێستا: ${money(sum(S.debts,d=>d.amount))}</p>`;
  window.print()}
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b)act(b.dataset)});
$('main').addEventListener('change',e=>{if(e.target.id==='from'||e.target.id==='to'){from=$('from').value;to=$('to').value;draw()}});
$('logout').onclick=async()=>{await sb.auth.signOut();location.reload()};
async function start(){range('month');
  if((await sb.auth.getSession()).data.session){$('tabs').hidden=$('logout').hidden=false;return load()}
  $('main').innerHTML='<form class="card" id="login"><h2>چوونەژوورەوە</h2><label>ئیمەیڵ<input id="email" type="email" required></label><label>وشەی نهێنی<input id="pw" type="password" required></label><button class="btn">چوونەژوورەوە</button></form>';
  $('login').onsubmit=async e=>{e.preventDefault();await q(sb.auth.signInWithPassword({email:$('email').value.trim(),password:$('pw').value}));start()}}
start();
