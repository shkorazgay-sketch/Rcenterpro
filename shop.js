(()=>{
const ready=window.supabase&&!SUPABASE_URL.includes('YOUR-');
const sb=ready?window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY):null;
let shift=null,entries=[];
window.sb=sb;
const when=d=>new Date(d).toLocaleString('en-GB',{dateStyle:'short',timeStyle:'short'});
const day=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const sum=(a,k)=>a.reduce((t,x)=>t+Number(x[k]),0);
const row=(title,sub,amount,extra='',tone='')=>`<div class="item"><div><b>${title}</b><small>${sub}</small></div><div class="end"><strong class="${tone}">${amount}</strong>${extra}</div></div>`;
window.q=q;window.all=all;
async function q(req){const{data,error}=await req;if(error){toast('هەڵە: '+error.message);throw error}return data}
// Supabase لە هەر داواکارییەکدا تا ١٠٠٠ ڕیز دەگەڕێنێتەوە
async function all(make){let out=[];for(let i=0;;i+=1000){const d=await q(make().range(i,i+999));out=out.concat(d);if(d.length<1000)return out}}

async function loadShift(){
  shift=(await q(sb.from('cash_shifts').select('*').is('closed_at',null).limit(1)))[0]||null;
  entries=shift?await all(()=>sb.from('shift_entries').select('*').eq('shift_id',shift.id).order('created_at')):[];
  $('openForm').hidden=!!shift;$('activeBox').hidden=!shift;
  if(shift){
    $('shiftInfo').textContent=`${shift.staff_name} — ${shift.period} — ${when(shift.opened_at)}`;
    $('shiftTotal').textContent=money(sum(entries,'profit'));
    $('entryList').innerHTML=entries.slice().reverse().map(e=>row(esc(e.item),esc(e.brand||when(e.created_at)),money(e.profit),`<button class="text-btn" data-del="${e.id}">سڕینەوە</button>`)).join('')||'هێشتا قازانجێک تۆمار نەکراوە.';
  }
  const recent=await q(sb.from('shift_entries').select('item').order('created_at',{ascending:false}).limit(300));
  const count={};recent.forEach(e=>count[e.item]=(count[e.item]||0)+1);
  $('shortcuts').innerHTML=Object.keys(count).sort((a,b)=>count[b]-count[a]).slice(0,12).map(n=>`<button type="button" class="secondary-btn" data-item="${esc(n)}">${esc(n)}</button>`).join('');
}
async function loadCash(){
  const m=await all(()=>sb.from('cash_moves').select('*').order('created_at',{ascending:false}));
  $('cashNet').textContent=money(sum(m.filter(x=>x.direction==='in'),'amount')-sum(m.filter(x=>x.direction==='out'),'amount'));
  $('cashList').innerHTML=m.slice(0,100).map(x=>row(esc(x.note||(x.direction==='in'?'خستنە ناو':'دەرهێنان')),esc(x.staff_name)+' · '+when(x.created_at),(x.direction==='in'?'+ ':'− ')+money(x.amount),'',x.direction)).join('')||'هیچ جوڵەیەک نییە.';
}
async function report(){
  const a=$('from').value,b=$('to').value;if(!a||!b||a>b){toast('بەروارەکان دروست نین');return}
  const start=new Date(a+'T00:00').toISOString(),end=new Date(b+'T23:59:59.999').toISOString();
  const e=await all(()=>sb.from('shift_entries').select('*').gte('created_at',start).lte('created_at',end).order('created_at'));
  const s=await all(()=>sb.from('cash_shifts').select('*').gte('opened_at',start).lte('opened_at',end).order('opened_at',{ascending:false}));
  $('profitTotal').textContent=money(sum(e,'profit'));
  $('shiftList').innerHTML=s.map(x=>row(esc(x.staff_name+' · '+x.period),when(x.opened_at)+(x.note?' · '+esc(x.note):''),money(sum(e.filter(y=>y.shift_id===x.id),'profit')),`<small>${x.closed_at?'قاسە: '+money(x.closing_cash):'کراوەیە'}</small>`)).join('')||'لەم ماوەیەدا هیچ شەفتێک نییە.';
}
function range(kind){const n=new Date(),f=new Date(n);if(kind==='week')f.setDate(n.getDate()-(n.getDay()+1)%7);else f.setDate(1);$('from').value=day(f);$('to').value=day(n);report()}

// دوگمە دوو جار کار ناکات تا داواکارییەکە تەواو دەبێت
function submit(id,fn){$(id).onsubmit=async e=>{e.preventDefault();if(!sb){toast('سەرەتا config.js پڕ بکەرەوە');return}const btn=e.submitter;if(btn)btn.disabled=true;try{await fn(e.target)}finally{if(btn)btn.disabled=false}}}

submit('loginForm',async()=>{await q(sb.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value}));await start()});
submit('openForm',async f=>{await q(sb.from('cash_shifts').insert({staff_name:$('staff').value,period:$('period').value,opening_cash:Number($('openCash').value)||0,opened_by:(await sb.auth.getUser()).data.user.id}));f.reset();await loadShift()});
submit('entryForm',async f=>{await q(sb.from('shift_entries').insert({shift_id:shift.id,item:$('item').value.trim(),brand:$('brand').value.trim()||null,profit:Number($('profit').value)}));f.reset();await loadShift()});
submit('closeForm',async f=>{if(!confirm('شەفتەکە دابخرێت؟'))return;await q(sb.from('cash_shifts').update({closing_cash:Number($('counted').value),note:$('note').value.trim(),closed_at:new Date().toISOString(),closed_by:(await sb.auth.getUser()).data.user.id}).eq('id',shift.id));f.reset();await loadShift();toast('شەفتەکە داخرا')});
submit('cashForm',async f=>{await q(sb.from('cash_moves').insert({direction:$('dir').value,amount:Number($('amount').value),staff_name:$('cashStaff').value,note:$('cashNote').value.trim()}));f.reset();await loadCash()});
$('shortcuts').onclick=e=>{const n=e.target.dataset.item;if(n){$('item').value=n;$('profit').focus()}};
$('entryList').onclick=async e=>{const id=e.target.dataset.del;if(id&&confirm('بسڕدرێتەوە؟')){await q(sb.from('shift_entries').delete().eq('id',id));await loadShift()}};
$('weekBtn').onclick=()=>sb&&range('week');$('monthBtn').onclick=()=>sb&&range('month');$('rangeBtn').onclick=()=>sb&&report();
document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>{if($('loginForm').hidden){if(b.dataset.view==='shift')loadShift();if(b.dataset.view==='cashbox')loadCash();if(b.dataset.view==='reports')range('month');if(['dashboard','products','sales','customers','reports'].includes(b.dataset.view))loadStore()}}));

async function start(){
  if(!sb)return;
  if(!(await sb.auth.getSession()).data.session)return;
  $('loginForm').hidden=true;document.body.classList.remove('locked');
  await loadShift();await loadCash();await loadStore();
}
document.querySelector('.nav-item[data-view="shift"]').click();
start();
})();
