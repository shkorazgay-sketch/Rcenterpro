const $=id=>document.getElementById(id);
let db={products:[],customers:[],sales:[]};
async function loadStore(){
  const [p,c,s]=await Promise.all([
    all(()=>sb.from('products').select('*').order('created_at').order('id')),
    all(()=>sb.from('customers').select('*, customer_debts(amount)').order('created_at').order('id')),
    all(()=>sb.from('sales').select('*, sale_items(product_name,quantity), customers(name)').order('created_at').order('id'))]);
  db.products=p.map(x=>({id:x.id,name:x.name,code:x.sku||'',price:Number(x.sale_price),qty:x.quantity}));
  db.customers=c.map(x=>({id:x.id,name:x.name,phone:x.phone||'',debt:x.customer_debts.reduce((a,d)=>a+Number(d.amount),0)}));
  db.sales=s.map(x=>({product:x.sale_items[0]?.product_name||'',qty:x.sale_items[0]?.quantity||0,total:Number(x.total),customer:x.customers?.name||'',payment:x.payment_method,date:x.created_at}));
  renderAll();
}
// دوگمەکە ناچالاک دەبێت تا داواکارییەکە تەواو دەبێت
async function run(btn,fn){if(!window.sb||document.body.classList.contains('locked')){toast('سەرەتا بچۆ ژوورەوە');return}btn.disabled=true;try{await fn()}finally{btn.disabled=false}}
function money(n){return new Intl.NumberFormat('en-US').format(Number(n)||0)+' د.ع'}
function toast(msg){const el=$('toast');el.textContent=msg;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),2300)}
const titles={shift:'شەفت و قازانج',cashbox:'قاسە',dashboard:'داشبۆرد',products:'کاڵاکان و کۆگا',sales:'فرۆشتن (POS)',customers:'کڕیار و قەرز',partners:'هاوبەشەکان',reports:'ڕاپۆرتەکان',settings:'ڕێکخستن'};
function go(view){document.querySelectorAll('.view').forEach(x=>x.classList.remove('active'));$('view-'+view).classList.add('active');document.querySelectorAll('.nav-item').forEach(x=>x.classList.toggle('active',x.dataset.view===view));$('pageTitle').textContent=titles[view];document.body.dataset.page=view;document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x.dataset.tab===view));scrollTo(0,0);$('sidebar').classList.remove('open');if(view==='sales')updateSaleTotal()}
document.querySelectorAll('.nav-item').forEach(b=>b.addEventListener('click',()=>go(b.dataset.view)));
document.querySelectorAll('[data-goto]').forEach(b=>b.addEventListener('click',()=>go(b.dataset.goto)));
$('menuBtn').addEventListener('click',()=>$('sidebar').classList.toggle('open'));
$('today').textContent=new Intl.DateTimeFormat('ku',{dateStyle:'medium'}).format(new Date());
function renderAll(){renderDashboard();renderProducts();renderCustomers();renderSales();renderSelect();renderReports()}
function renderDashboard(){const today=new Date().toDateString();const total=db.sales.filter(s=>new Date(s.date).toDateString()===today).reduce((a,s)=>a+s.total,0);$('todaySales').textContent=money(total);$('productCount').textContent=db.products.length;$('debtTotal').textContent=money(db.customers.reduce((a,c)=>a+(c.debt||0),0));$('salesCount').textContent=db.sales.length;const recent=db.sales.slice(-5).reverse();$('recentSales').innerHTML=recent.length?recent.map(s=>`<div class="sale-row"><b>${esc(s.customer||'کڕیاری نەناسراو')}</b><span>${money(s.total)}</span></div>`).join(''):'هێشتا هیچ فرۆشتنێک تۆمار نەکراوە.'}
function renderProducts(){const q=($('productSearch')?.value||'').toLowerCase();const rows=db.products.filter(p=>(p.name+' '+p.code).toLowerCase().includes(q));$('productsBody').innerHTML=rows.map(p=>`<tr><td><b>${esc(p.name)}</b></td><td>${esc(p.code)}</td><td>${money(p.price)}</td><td>${p.qty}</td><td><span class="badge-stock ${p.qty<5?'badge-low':''}">${p.qty<5?'کەمە':'بەردەستە'}</span></td><td><button class="text-btn" data-delete-product="${p.id}">سڕینەوە</button></td></tr>`).join('');$('productsEmpty').style.display=rows.length?'none':'block';$('productTotal').textContent=`${db.products.length} کاڵا`;document.querySelectorAll('[data-delete-product]').forEach(b=>b.onclick=()=>{if(confirm('ئایا دڵنیایت لە سڕینەوەی ئەم کاڵایە؟')){run(b,async()=>{await q(sb.from('products').delete().eq('id',b.dataset.deleteProduct));await loadStore();toast('کاڵاکە سڕایەوە')})}})}
function renderCustomers(){$('customersBody').innerHTML=db.customers.map(c=>`<tr><td><b>${esc(c.name)}</b></td><td>${esc(c.phone||'—')}</td><td>${money(c.debt||0)}</td><td><button class="text-btn" data-pay="${c.id}">دانەوەی قەرز</button></td></tr>`).join('');$('customersEmpty').style.display=db.customers.length?'none':'block';document.querySelectorAll('[data-pay]').forEach(b=>b.onclick=()=>{const c=db.customers.find(x=>x.id===b.dataset.pay);const amount=Number(prompt('بڕی پارەی دراوە بنووسە:',c.debt||0));if(amount>0&&amount<=c.debt)run(b,async()=>{await q(sb.from('customer_debts').insert({customer_id:c.id,amount:-amount,note:'دانەوە'}));await loadStore();toast('قەرز نوێکرایەوە')});else if(amount)toast('بڕەکە دروست نییە')})}
function renderSelect(){const old=$('saleProduct').value;$('saleProduct').innerHTML=db.products.map(p=>`<option value="${p.id}">${esc(p.name)} — ${money(p.price)} (ماوە: ${p.qty})</option>`).join('');if(old)$('saleProduct').value=old;updateSaleTotal()}
function updateSaleTotal(){const p=db.products.find(x=>x.id===$('saleProduct').value);$('saleTotal').textContent=money(p?p.price*(Number($('saleQty').value)||0):0)}
function renderSales(){const html=db.sales.slice().reverse().map(s=>`<div class="sale-row"><span>${new Date(s.date).toLocaleString('ku')}</span><b>${esc(s.customer||'کڕیاری نەناسراو')}</b><strong>${money(s.total)}</strong></div>`).join('');$('salesHistory').innerHTML=html||'هێشتا هیچ فرۆشتنێک نییە.'}
function renderReports(){const total=db.sales.reduce((a,s)=>a+s.total,0);$('reportSales').textContent=money(total);$('reportProducts').textContent=db.products.length;$('lowStock').textContent=db.products.filter(p=>p.qty<5).length;$('reportSummary').textContent=db.sales.length?`ژمارەی مامەڵەکان: ${db.sales.length} — کۆی فرۆشتن: ${money(total)}`:'داتا دوای تۆمارکردنی فرۆشتن لێرە دەردەکەوێت.'}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
$('addProductBtn').onclick=()=>$('productDialog').showModal();
$('productForm').onsubmit=e=>{e.preventDefault();run($('saveProduct'),async()=>{await q(sb.from('products').insert({name:$('pName').value.trim(),sku:$('pCode').value.trim()||('RC-'+Date.now().toString().slice(-8)),sale_price:Number($('pPrice').value),quantity:Number($('pQty').value)}));$('productDialog').close();e.target.reset();await loadStore();toast('کاڵاکە زیادکرا')})};
$('addCustomerBtn').onclick=()=>$('customerDialog').showModal();
$('customerForm').onsubmit=e=>{e.preventDefault();run($('saveCustomer'),async()=>{await q(sb.from('customers').insert({name:$('cName').value.trim(),phone:$('cPhone').value.trim()}));$('customerDialog').close();e.target.reset();await loadStore();toast('کڕیارەکە زیادکرا')})};
$('saleProduct').onchange=updateSaleTotal;$('saleQty').oninput=updateSaleTotal;
$('completeSale').onclick=()=>run($('completeSale'),async()=>{await q(sb.rpc('make_sale',{p_product:$('saleProduct').value||null,p_qty:Number($('saleQty').value),p_customer:$('saleCustomer').value,p_payment:$('salePayment').value}));$('saleQty').value=1;$('saleCustomer').value='';await loadStore();toast('فرۆشتنەکە تۆمارکرا')});
$('productSearch').oninput=renderProducts;
$('shopName').value=localStorage.getItem('rc_shop')||'R-CENTER';
$('saveSettings').onclick=()=>{localStorage.setItem('rc_shop',$('shopName').value.trim()||'R-CENTER');toast('پاشەکەوت کرا')};
$('exportBtn').onclick=()=>{const rows=[['Date','Product','Quantity','Total IQD','Customer','Payment'],...db.sales.map(s=>[s.date,s.product,s.qty,s.total,s.customer,s.payment])];const csv='\uFEFF'+rows.map(r=>r.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download='rcenterpro-sales.csv';a.click();URL.revokeObjectURL(a.href)};
renderAll();
document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>document.querySelector(`.nav-item[data-view="${b.dataset.tab}"]`).click());
