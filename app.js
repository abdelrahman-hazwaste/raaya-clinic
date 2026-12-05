'use strict';
const KEY='raaya-db-v1';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const money=n=>(Math.round(n*100)/100).toLocaleString('ar-EG')+' ';
let db=load();
function load(){try{const x=JSON.parse(localStorage.getItem(KEY));if(x&&x.patients)return x}catch(e){}
 return {clinic:{name:'عيادة الدكتور عاصم',doctor:'',phone:'',address:'',currency:'ر.س'},patients:[],appts:[],queue:{date:today(),last:0,items:[]},invoices:[]}}
function save(){localStorage.setItem(KEY,JSON.stringify(db))}
function q(){if(db.queue.date!==today()){db.queue={date:today(),last:0,items:[]};save()}return db.queue}
const cur=()=>db.clinic.currency||'';
const pat=id=>db.patients.find(p=>p.id===id);
const pname=id=>(pat(id)||{name:'(محذوف)'}).name;
const paidOf=i=>i.pays.reduce((a,p)=>a+p.amt,0);
let tab='home',stack=[];
const TABS=[['home','🏠','الرئيسية'],['patients','👥','المرضى'],['appts','📅','المواعيد'],['queue','🔢','الدور'],['bills','💰','الحسابات'],['more','⚙️','المزيد']];
function nav(t){tab=t;stack=[];render()}
function render(){
 $('#tabs').innerHTML=TABS.map(t=>`<button class="${t[0]===tab?'on':''}" onclick="nav('${t[0]}')"><span>${t[1]}</span>${t[2]}</button>`).join('');
 $('#back').classList.toggle('hide',!stack.length);
 const top=stack[stack.length-1];
 if(top){$('#title').textContent=top.title||'';$('#view').innerHTML=top.fn();return}
 $('#title').textContent=db.clinic.name;
 $('#view').innerHTML=({home,patients,appts,queueV,bills,more})[tab==='queue'?'queueV':tab]();
}
$('#back').onclick=()=>{stack.pop();render()};
function push(title,fn){stack.push({title,fn});render();scrollTo(0,0)}
function sheet(html){$('#sheet').innerHTML='<div class="in">'+html+'</div>';$('#sheet').classList.remove('hide')}
function closeSheet(){$('#sheet').classList.add('hide');render()}
const val=id=>document.getElementById(id).value.trim();

// ---------- home
function home(){
 const t=today(),a=db.appts.filter(x=>x.date===t&&x.status==='منتظر').sort((x,y)=>x.time.localeCompare(y.time));
 const w=q().items.filter(x=>!x.done).length;
 const debt=db.invoices.reduce((s,i)=>s+i.amount-paidOf(i),0);
 return `<div class="grid"><div class="stat"><b>${db.patients.length}</b>مريض</div><div class="stat"><b>${a.length}</b>مواعيد اليوم</div><div class="stat"><b>${w}</b>في الانتظار</div><div class="stat"><b>${money(debt)}</b>مستحق ${cur()}</div></div>
 <h2>مواعيد اليوم</h2>${a.map(x=>`<div class="card item" onclick="openPatient('${x.pid}')"><div class="row"><b>${esc(pname(x.pid))}</b><span class="tag">${x.time}</span></div><div class="sub">${esc(x.reason)}</div></div>`).join('')||'<div class="card sub">لا مواعيد اليوم.</div>'}
 <div class="row"><button class="btn" onclick="patientForm()">+ مريض جديد</button><button class="btn alt" onclick="apptForm()">+ موعد</button><button class="btn alt" onclick="addQueue()">+ دور</button></div>`}

// ---------- patients
let search='';
function patients(){
 const l=db.patients.filter(p=>!search||p.name.includes(search)||(p.phone||'').includes(search)).sort((a,b)=>a.name.localeCompare(b.name,'ar'));
 return `<input placeholder="ابحث بالاسم أو الجوال" value="${esc(search)}" oninput="search=this.value;renderList()" id="s">
 <div id="plist">${plist(l)}</div><button class="btn fab" onclick="patientForm()">+ مريض</button>`}
function plist(l){return l.map(p=>`<div class="card item" onclick="openPatient('${p.id}')"><div class="row"><b>${esc(p.name)}</b><span class="sub">${p.visits.length} زيارة</span></div><div class="sub">${esc(p.phone||'')} ${p.age?'· '+esc(p.age)+' سنة':''}</div></div>`).join('')||'<div class="card sub">لا يوجد مرضى بعد. اضغط + مريض.</div>'}
function renderList(){const l=db.patients.filter(p=>!search||p.name.includes(search)||(p.phone||'').includes(search));$('#plist').innerHTML=plist(l)}
function patientForm(id){const p=id?pat(id):{};
 sheet(`<h2>${id?'تعديل بيانات المريض':'مريض جديد'}</h2>
 <label>الاسم</label><input id="f_name" value="${esc(p.name)}"><label>الجوال</label><input id="f_phone" type="tel" value="${esc(p.phone)}">
 <div class="grid"><div><label>العمر</label><input id="f_age" type="number" value="${esc(p.age)}"></div><div><label>الجنس</label><select id="f_g"><option>ذكر</option><option ${p.g==='أنثى'?'selected':''}>أنثى</option></select></div></div>
 <label>حساسية أدوية</label><input id="f_all" value="${esc(p.allergy)}"><label>أمراض مزمنة</label><input id="f_chr" value="${esc(p.chronic)}"><label>ملاحظات</label><textarea id="f_note">${esc(p.note)}</textarea>
 <div class="row"><button class="btn" onclick="savePatient('${id||''}')">حفظ</button><button class="btn alt" onclick="closeSheet()">إلغاء</button></div>`)}
function savePatient(id){const name=val('f_name');if(!name){alert('اكتب اسم المريض');return}
 const d={name,phone:val('f_phone'),age:val('f_age'),g:val('f_g'),allergy:val('f_all'),chronic:val('f_chr'),note:val('f_note')};
 if(id)Object.assign(pat(id),d);else db.patients.push({id:uid(),visits:[],...d});save();closeSheet()}
function openPatient(id){push(pname(id),()=>patientView(id))}
function patientView(id){const p=pat(id);if(!p)return'';
 const inv=db.invoices.filter(i=>i.pid===id),debt=inv.reduce((s,i)=>s+i.amount-paidOf(i),0);
 return `<div class="card"><div class="row"><b>${esc(p.name)}</b><button class="btn sm alt" onclick="patientForm('${id}')">تعديل</button></div>
 <div class="sub">${esc(p.phone||'')} · ${esc(p.g)} ${p.age?'· '+esc(p.age)+' سنة':''}</div>
 ${p.allergy?`<div class="warn">⚠️ حساسية: ${esc(p.allergy)}</div>`:''}${p.chronic?`<div class="sub">أمراض مزمنة: ${esc(p.chronic)}</div>`:''}${p.note?`<div class="sub">${esc(p.note)}</div>`:''}</div>
 <div class="row"><button class="btn" onclick="visitForm('${id}')">+ زيارة / كشف</button><button class="btn alt" onclick="apptForm('${id}')">+ موعد</button><button class="btn alt" onclick="invForm('${id}')">+ فاتورة</button></div>
 <h2>الزيارات السابقة</h2>${p.visits.slice().reverse().map(v=>`<div class="card item" onclick="push('زيارة ${v.date}',()=>visitView('${id}','${v.id}'))"><div class="row"><b>${esc(v.dx||v.cc||'زيارة')}</b><span class="tag">${v.date}</span></div><div class="sub">${esc(v.cc)}</div></div>`).join('')||'<div class="card sub">لا زيارات مسجلة.</div>'}
 <h2>الحساب</h2><div class="card"><div class="row"><span>المتبقي على المريض</span><b>${money(debt)}${cur()}</b></div></div>
 ${inv.map(i=>invCard(i)).join('')}
 <button class="btn red" style="margin-top:14px" onclick="delPatient('${id}')">حذف المريض</button>`}
function delPatient(id){if(!confirm('حذف المريض وكل زياراته وفواتيره؟ لا يمكن التراجع.'))return;db.patients=db.patients.filter(p=>p.id!==id);db.appts=db.appts.filter(a=>a.pid!==id);db.invoices=db.invoices.filter(i=>i.pid!==id);save();stack.pop();render()}
let rxRows=[];
function visitForm0(pid,vid){const v=vid?pat(pid).visits.find(x=>x.id===vid):{};rxRows=(v.rx||[]).map(x=>({...x}));if(!rxRows.length)rxRows=[{drug:'',dose:''}];
 sheet(`<h2>${vid?'تعديل الزيارة':'زيارة جديدة'} - ${esc(pname(pid))}</h2>
 <label>التاريخ</label><input type="date" id="v_date" value="${v.date||today()}"><label>الشكوى</label><textarea id="v_cc">${esc(v.cc)}</textarea>
 <label>الفحص والعلامات الحيوية</label><textarea id="v_ex">${esc(v.ex)}</textarea><label>التشخيص</label><input id="v_dx" value="${esc(v.dx)}">
 <label>الوصفة الطبية</label><div id="rxrows"></div><button class="btn alt sm" onclick="rxRows.push({drug:'',dose:''});drawRx()">+ دواء</button>
 <label style="display:block;margin-top:10px">طلبات تحاليل / أشعة</label><textarea id="v_lab">${esc(v.lab)}</textarea>
 <label>نتائج وملاحظات المتابعة</label><textarea id="v_res">${esc(v.res)}</textarea>
 <div class="row"><button class="btn" onclick="saveVisit('${pid}','${vid||''}')">حفظ</button><button class="btn alt" onclick="closeSheet()">إلغاء</button></div>`);drawRx()}
function drawRx(){$('#rxrows').innerHTML=rxRows.map((r,i)=>`<div class="grid"><input list="drugs" placeholder="الدواء" value="${esc(r.drug)}" oninput="rxRows[${i}].drug=this.value"><input placeholder="الجرعة (مثال: حبة كل 8 ساعات 5 أيام)" value="${esc(r.dose)}" oninput="rxRows[${i}].dose=this.value"></div>`).join('')}
function saveVisit(pid,vid){const p=pat(pid);const d={date:val('v_date'),cc:val('v_cc'),ex:val('v_ex'),dx:val('v_dx'),lab:val('v_lab'),res:val('v_res'),rx:rxRows.filter(r=>r.drug.trim())};
 if(vid)Object.assign(p.visits.find(x=>x.id===vid),d);else p.visits.push({id:uid(),...d});save();$('#sheet').classList.add('hide');render()}
function visitView(pid,vid){const p=pat(pid),v=p.visits.find(x=>x.id===vid);if(!v)return'';
 return `<div class="card"><b>${esc(p.name)}</b> <span class="tag">${v.date}</span>
 ${[['الشكوى',v.cc],['الفحص',v.ex],['التشخيص',v.dx],['طلبات التحاليل والأشعة',v.lab],['النتائج والمتابعة',v.res]].filter(x=>x[1]).map(x=>`<h2>${x[0]}</h2><div>${esc(x[1]).replace(/\n/g,'<br>')}</div>`).join('')}
 ${v.rx.length?`<h2>الوصفة</h2>${v.rx.map((r,i)=>`<div>${i+1}. <b>${esc(r.drug)}</b> - ${esc(r.dose)}</div>`).join('')}`:''}</div>
 <div class="row"><button class="btn" onclick="printRx('${pid}','${vid}')">🖨 طباعة الوصفة</button><button class="btn alt" onclick="visitForm('${pid}','${vid}')">تعديل</button><button class="btn red" onclick="delVisit('${pid}','${vid}')">حذف</button></div>`}
function delVisit(pid,vid){if(!confirm('حذف هذه الزيارة؟'))return;const p=pat(pid);p.visits=p.visits.filter(x=>x.id!==vid);save();stack.pop();render()}
function printRx(pid,vid){const p=pat(pid),v=p.visits.find(x=>x.id===vid),c=db.clinic;
 sheet(`<div class="rx rxwrap"><div style="text-align:center;border-bottom:2px solid #0f766e;padding-bottom:8px"><h2 style="margin:0">${esc(c.name)}</h2><div>${esc(c.doctor)}</div><div class="sub">${esc(c.address)} ${esc(c.phone)}</div></div>
 <p>المريض: <b>${esc(p.name)}</b> ${p.age?'· العمر: '+esc(p.age):''} · التاريخ: ${v.date}</p>${p.allergy?`<p>حساسية: ${esc(p.allergy)}</p>`:''}${v.dx?`<p>التشخيص: ${esc(v.dx)}</p>`:''}
 <h3>℞</h3>${v.rx.map((r,i)=>`<p>${i+1}. <b>${esc(r.drug)}</b><br>${esc(r.dose)}</p>`).join('')}${v.lab?`<h3>مطلوب</h3><p>${esc(v.lab).replace(/\n/g,'<br>')}</p>`:''}
 <p style="margin-top:50px">التوقيع: ____________</p></div>
 <div class="row noprint" style="margin-top:12px"><button class="btn" onclick="print()">طباعة / حفظ PDF</button><button class="btn alt" onclick="closeSheet()">إغلاق</button></div>`)}

// ---------- appointments
function appts(){const t=today();
 const l=db.appts.slice().sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
 const up=l.filter(a=>a.date>=t),past=l.filter(a=>a.date<t).reverse().slice(0,15);
 const c=a=>`<div class="card"><div class="row"><b class="item" onclick="openPatient('${a.pid}')">${esc(pname(a.pid))}</b><span class="tag ${a.status==='ملغي'?'d':a.status==='تم'?'':'o'}">${a.status}</span></div>
 <div class="sub">${a.date===t?'اليوم':a.date} · ${a.time} · ${esc(a.reason)}</div>
 ${a.status==='منتظر'?`<div class="row" style="margin-top:6px"><button class="btn sm alt" onclick="setAppt('${a.id}','تم')">تم</button><button class="btn sm red" onclick="setAppt('${a.id}','ملغي')">إلغاء</button><button class="btn sm alt" onclick="addQueue('${a.pid}')">إلى الدور</button></div>`:''}</div>`;
 return `<h2>القادمة</h2>${up.map(c).join('')||'<div class="card sub">لا مواعيد قادمة.</div>'}<h2>السابقة</h2>${past.map(c).join('')||'<div class="card sub">-</div>'}<button class="btn fab" onclick="apptForm()">+ موعد</button>`}
function setAppt(id,s){db.appts.find(a=>a.id===id).status=s;save();render()}
function apptForm(pid){if(!db.patients.length){alert('أضف مريضاً أولاً');return}
 sheet(`<h2>موعد جديد</h2><label>المريض</label><select id="a_p">${db.patients.map(p=>`<option value="${p.id}" ${p.id===pid?'selected':''}>${esc(p.name)}</option>`).join('')}</select>
 <div class="grid"><div><label>التاريخ</label><input type="date" id="a_d" value="${today()}"></div><div><label>الوقت</label><input type="time" id="a_t" value="10:00"></div></div>
 <label>السبب</label><input id="a_r" placeholder="كشف / متابعة"><div class="row"><button class="btn" onclick="saveAppt()">حفظ</button><button class="btn alt" onclick="closeSheet()">إلغاء</button></div>`)}
function saveAppt(){db.appts.push({id:uid(),pid:val('a_p'),date:val('a_d'),time:val('a_t')||'00:00',reason:val('a_r')||'كشف',status:'منتظر'});save();closeSheet()}

// ---------- queue
function queueV(){const Q=q(),w=Q.items.filter(x=>!x.done),now=Q.items.find(x=>x.now);
 return `<div class="card"><div class="sub" style="text-align:center">الدور الحالي</div><div class="big">${now?now.n:'-'}</div><div style="text-align:center" class="sub">${now?esc(pname(now.pid)):''}</div>
 <div class="row" style="margin-top:8px"><button class="btn" onclick="callNext()">استدعاء التالي (${w.filter(x=>!x.now).length} ينتظر)</button><button class="btn alt" onclick="addQueue()">+ دور</button></div></div>
 ${Q.items.slice().reverse().map(x=>`<div class="card"><div class="row"><span><span class="tag">${x.n}</span> <b class="item" onclick="openPatient('${x.pid}')">${esc(pname(x.pid))}</b></span><span class="sub">${x.done?'انتهى':x.now?'داخل العيادة':'ينتظر'}</span></div></div>`).join('')}`}
function addQueue(pid){if(!db.patients.length){alert('أضف مريضاً أولاً');return}
 if(pid){doQueue(pid);return}
 sheet(`<h2>إضافة إلى الدور</h2><select id="q_p">${db.patients.map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select><div class="row"><button class="btn" onclick="doQueue(val('q_p'))">إضافة</button><button class="btn alt" onclick="closeSheet()">إلغاء</button></div>`)}
function doQueue(pid){const Q=q();Q.last++;Q.items.push({n:Q.last,pid,done:false,now:false});save();$('#sheet').classList.add('hide');tab='queue';stack=[];render()}
function callNext(){const Q=q();Q.items.forEach(x=>{if(x.now){x.now=false;x.done=true}});const n=Q.items.find(x=>!x.done);if(n)n.now=true;save();render()}

// ---------- billing
function invCard(i){const paid=paidOf(i),rest=i.amount-paid;
 return `<div class="card"><div class="row"><b>${esc(i.desc)}</b><span class="tag ${rest>0?'o':''}">${rest>0?'متبقي '+money(rest):'مدفوعة'}</span></div>
 <div class="sub">${esc(pname(i.pid))} · ${i.date} · الإجمالي ${money(i.amount)}${cur()} · المدفوع ${money(paid)}</div>
 <div class="row" style="margin-top:6px">${rest>0?`<button class="btn sm" onclick="payForm('${i.id}')">+ دفعة</button>`:''}<button class="btn sm red" onclick="delInv('${i.id}')">حذف</button></div></div>`}
function bills(){const l=db.invoices.slice().reverse();
 return `${l.map(invCard).join('')||'<div class="card sub">لا فواتير بعد.</div>'}<button class="btn fab" onclick="invForm()">+ فاتورة</button>`}
function invForm(pid){if(!db.patients.length){alert('أضف مريضاً أولاً');return}
 sheet(`<h2>فاتورة جديدة</h2><label>المريض</label><select id="i_p">${db.patients.map(p=>`<option value="${p.id}" ${p.id===pid?'selected':''}>${esc(p.name)}</option>`).join('')}</select>
 <label>البيان</label><input id="i_d" value="كشف"><label>المبلغ (${cur()})</label><input id="i_a" type="number" inputmode="decimal"><label>المدفوع الآن</label><input id="i_x" type="number" inputmode="decimal" value="0">
 <div class="row"><button class="btn" onclick="saveInv()">حفظ</button><button class="btn alt" onclick="closeSheet()">إلغاء</button></div>`)}
function saveInv(){const a=parseFloat(val('i_a'));if(!(a>0)){alert('اكتب المبلغ');return}const x=Math.min(a,parseFloat(val('i_x'))||0);
 db.invoices.push({id:uid(),pid:val('i_p'),desc:val('i_d')||'كشف',date:today(),amount:a,pays:x>0?[{amt:x,date:today()}]:[]});save();closeSheet()}
function payForm(id){const i=db.invoices.find(x=>x.id===id);sheet(`<h2>دفعة جديدة</h2><div class="sub">المتبقي ${money(i.amount-paidOf(i))}</div><input id="p_a" type="number" inputmode="decimal" value="${i.amount-paidOf(i)}"><div class="row"><button class="btn" onclick="savePay('${id}')">حفظ</button><button class="btn alt" onclick="closeSheet()">إلغاء</button></div>`)}
function savePay(id){const i=db.invoices.find(x=>x.id===id);const a=Math.min(parseFloat(val('p_a'))||0,i.amount-paidOf(i));if(a>0){i.pays.push({amt:a,date:today()});save()}closeSheet()}
function delInv(id){if(!confirm('حذف الفاتورة؟'))return;db.invoices=db.invoices.filter(i=>i.id!==id);save();render()}

// ---------- more: reports, settings, backup
function more(){const t=today(),m=t.slice(0,7);
 const rep=pre=>{const inv=db.invoices.filter(i=>i.date.startsWith(pre));const coll=db.invoices.reduce((s,i)=>s+i.pays.filter(p=>p.date.startsWith(pre)).reduce((a,p)=>a+p.amt,0),0);
  return {n:db.appts.filter(a=>a.date.startsWith(pre)&&a.status==='تم').length,v:db.patients.reduce((s,p)=>s+p.visits.filter(v=>v.date.startsWith(pre)).length,0),b:inv.reduce((s,i)=>s+i.amount,0),c:coll}};
 const R=(l,r)=>`<div class="card"><b>${l}</b><div class="sub">زيارات: ${r.v} · مواعيد منفذة: ${r.n}</div><div class="sub">المفوتر: ${money(r.b)}${cur()} · المحصّل: ${money(r.c)}${cur()}</div></div>`;
 const c=db.clinic;
 return `<h2>التقارير</h2>${R('اليوم',rep(t))}${R('هذا الشهر',rep(m))}
 <h2>بيانات العيادة (تظهر في الوصفة)</h2><div class="card"><label>اسم العيادة</label><input id="c_n" value="${esc(c.name)}"><label>اسم الطبيب</label><input id="c_d" value="${esc(c.doctor)}"><label>الجوال</label><input id="c_p" value="${esc(c.phone)}"><label>العنوان</label><input id="c_a" value="${esc(c.address)}"><label>العملة</label><input id="c_c" value="${esc(c.currency)}"><button class="btn" onclick="saveClinic()">حفظ</button></div>
 <h2>النسخ الاحتياطي</h2><div class="warn">⚠️ البيانات محفوظة داخل هذا الجوال فقط. لو حذفت الموقع أو غيّرت الجوال تضيع. خذ نسخة بشكل دوري. لا تدخل بيانات مرضى حقيقيين قبل ترتيب النسخ والخصوصية.</div>
 <div class="card"><button class="btn" onclick="exportDb()">📤 تصدير نسخة (ملف)</button> <button class="btn alt" onclick="document.getElementById('imp').click()">📥 استرجاع من ملف</button><input id="imp" type="file" accept=".json" class="hide" onchange="importDb(this)">
 <div class="sub" style="margin-top:8px">آخر نسخة: ${db.lastBackup||'لم تؤخذ بعد'}</div></div>
 <div class="card"><button class="btn alt" onclick="demo()">تحميل بيانات تجريبية وهمية</button> <button class="btn red" onclick="wipe()">مسح كل البيانات</button></div>
 <div class="sub" style="text-align:center">عيادة الدكتور عاصم · نسخة تجريبية · ليست بديلاً عن نظام طبي معتمد</div>`}
function saveClinic(){Object.assign(db.clinic,{name:val('c_n')||'العيادة',doctor:val('c_d'),phone:val('c_p'),address:val('c_a'),currency:val('c_c')});save();render();alert('تم الحفظ')}
function exportDb(){db.lastBackup=new Date().toLocaleString('ar-EG');save();const b=new Blob([JSON.stringify(db)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='raaya-backup-'+today()+'.json';document.body.appendChild(a);a.click();a.remove();render()}
function importDb(el){const f=el.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{try{const x=JSON.parse(r.result);if(!x.patients)throw 0;if(!confirm('سيتم استبدال البيانات الحالية. متأكد؟'))return;db=x;save();render()}catch(e){alert('الملف غير صالح')}};r.readAsText(f)}
function wipe(){if(confirm('مسح كل البيانات نهائياً؟')&&confirm('تأكيد أخير: لا يمكن التراجع.')){localStorage.removeItem(KEY);db=load();render()}}
function demo(){if(db.patients.length&&!confirm('ستضاف بيانات وهمية فوق الموجودة. متأكد؟'))return;const t=today();
 const a={id:uid(),name:'مريض تجريبي (وهمي) 1',phone:'0500000001',age:'35',g:'ذكر',allergy:'بنسلين',chronic:'ضغط',note:'',visits:[{id:uid(),date:t,cc:'صداع منذ يومين',ex:'ضغط 130/85',dx:'صداع توتري',lab:'صورة دم كاملة',res:'',fu:addDays(today(),2),fuNote:'نتيجة التحليل',rx:[{drug:'باراسيتامول 500 مجم',dose:'حبة كل 8 ساعات عند اللزوم'}]}]};
 const b={id:uid(),name:'مريضة تجريبية (وهمية) 2',phone:'0500000002',age:'28',g:'أنثى',allergy:'',chronic:'',note:'',visits:[]};
 db.patients.push(a,b);db.appts.push({id:uid(),pid:a.id,date:t,time:'10:30',reason:'متابعة',status:'منتظر'},{id:uid(),pid:b.id,date:t,time:'11:15',reason:'كشف',status:'منتظر'});
 db.invoices.push({id:uid(),pid:a.id,desc:'كشف',date:t,amount:150,pays:[{amt:100,date:t}]});q().last=0;save();render()}
// ===== v2 additions (Egypt) =====
db.expenses=db.expenses||[];if(db.clinic.name==='عيادتي الخاصة'||db.clinic.name==='رعاية'){db.clinic.name='عيادة الدكتور عاصم';save()}
const DEF_TPL='مرحباً {الاسم}، تذكير بموعدك في {العيادة} يوم {التاريخ} الساعة {الوقت}. لو مش هتقدر تحضر من فضلك بلغنا. شكراً.';
const DEF_FU='مرحباً {الاسم}، موعد المتابعة مع {العيادة} بتاريخ {التاريخ}. لحجز الموعد رد على الرسالة دي. سلامتك.';
function waNum(p){let d=(p||'').replace(/[^\d]/g,'');if(!d)return'';if(d.startsWith('00'))d=d.slice(2);else if(d.startsWith('0'))d=(db.clinic.cc||'20')+d.slice(1);return d}
function waLink(p,t){const n=waNum(p);return n?'https://wa.me/'+n+'?text='+encodeURIComponent(t):''}
function dAr(d){try{return new Date(d+'T12:00:00').toLocaleDateString('ar-EG',{weekday:'long',day:'numeric',month:'long'})}catch(e){return d}}
function tAr(t){const[h,m]=(t||'00:00').split(':').map(Number);return (h%12||12).toLocaleString('ar-EG')+':'+String(m).padStart(2,'0').replace(/\d/g,x=>Number(x).toLocaleString('ar-EG'))+(h<12?' ص':' م')}
function fill(tpl,o){return tpl.replace(/\{(.+?)\}/g,(_,k)=>o[k]??'')}
function openWa(link){if(!link){alert('رقم جوال المريض ناقص أو غير صحيح');return false}window.open(link,'_blank');return true}
function remind(aid){const a=db.appts.find(x=>x.id===aid),p=pat(a.pid);
 const t=fill(db.clinic.tpl||DEF_TPL,{'الاسم':p.name,'العيادة':db.clinic.name,'التاريخ':dAr(a.date),'الوقت':tAr(a.time)});
 if(openWa(waLink(p.phone,t))){a.reminded=Date.now();save();setTimeout(render,300)}}
function addDays(d,n){const x=new Date(d+'T12:00:00');x.setDate(x.getDate()+n);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')}
function fuList(){const t=today(),l=[];db.patients.forEach(p=>p.visits.forEach(v=>{if(v.fu&&!v.fuDone&&v.fu<=addDays(t,3))l.push({p,v})}));return l.sort((a,b)=>a.v.fu.localeCompare(b.v.fu))}
function fuCard({p,v}){const t=today(),late=v.fu<t;
 return `<div class="card"><div class="row"><b class="item" onclick="openPatient('${p.id}')">${esc(p.name)}</b><span class="tag ${late?'o':''}">${late?'متأخرة ':''}${v.fu}</span></div><div class="sub">${esc(v.dx||v.cc||'')} ${v.fuNote?'· '+esc(v.fuNote):''}</div>
 <div class="row" style="margin-top:6px"><button class="btn sm" onclick="fuWa('${p.id}','${v.id}')">📲 واتساب</button><button class="btn sm alt" onclick="apptForm('${p.id}')">حجز</button><button class="btn sm alt" onclick="fuDone('${p.id}','${v.id}')">تمت</button></div></div>`}
function fuWa(pid,vid){const p=pat(pid),v=p.visits.find(x=>x.id===vid);openWa(waLink(p.phone,fill(db.clinic.fuTpl||DEF_FU,{'الاسم':p.name,'العيادة':db.clinic.name,'التاريخ':dAr(v.fu)})))}
function fuDone(pid,vid){pat(pid).visits.find(x=>x.id===vid).fuDone=true;save();render()}
function home(){
 const t=today(),a=db.appts.filter(x=>x.date===t&&x.status==='منتظر').sort((x,y)=>x.time.localeCompare(y.time));
 const w=q().items.filter(x=>!x.done).length;
 const debt=db.invoices.reduce((s,i)=>s+i.amount-paidOf(i),0);
 const tm=addDays(t,1),rem=db.appts.filter(x=>x.date===tm&&x.status==='منتظر'&&!x.reminded);
 const fu=fuList();
 const oldBk=db.patients.length&&(!db.lastBackupTs||Date.now()-db.lastBackupTs>7*864e5);
 return `${oldBk?'<div class="warn">💾 لم تأخذ نسخة احتياطية منذ أكثر من أسبوع. <a href="#" onclick="nav(\'more\');return false">خذ نسخة الآن</a></div>':''}
 <div class="grid"><div class="stat"><b>${db.patients.length}</b>مريض</div><div class="stat"><b>${a.length}</b>مواعيد اليوم</div><div class="stat"><b>${w}</b>في الانتظار</div><div class="stat"><b>${money(debt)}</b>مستحق ${cur()}</div></div>
 ${visitStats()}
 ${rem.length?`<h2>📲 ذكّر مرضى بكرة (${rem.length})</h2>${rem.map(x=>`<div class="card"><div class="row"><b>${esc(pname(x.pid))}</b><span class="tag">${tAr(x.time)}</span></div><button class="btn sm" style="margin-top:6px" onclick="remind('${x.id}')">إرسال تذكير واتساب</button></div>`).join('')}`:''}
 ${fu.length?`<h2>🔁 متابعات مطلوبة (${fu.length})</h2>${fu.map(fuCard).join('')}`:''}
 <h2>مواعيد اليوم</h2>${a.map(x=>`<div class="card item" onclick="openPatient('${x.pid}')"><div class="row"><b>${esc(pname(x.pid))}</b><span class="tag">${tAr(x.time)}</span></div><div class="sub">${esc(x.reason)}</div></div>`).join('')||'<div class="card sub">لا مواعيد اليوم.</div>'}
 <div class="row"><button class="btn" onclick="patientForm()">+ مريض جديد</button><button class="btn alt" onclick="apptForm()">+ موعد</button><button class="btn alt" onclick="addQueue()">+ دور</button></div>`}
function appts(){const t=today();
 const l=db.appts.slice().sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
 const up=l.filter(a=>a.date>=t),past=l.filter(a=>a.date<t).reverse().slice(0,15);
 const c=a=>`<div class="card"><div class="row"><b class="item" onclick="openPatient('${a.pid}')">${esc(pname(a.pid))}</b><span class="tag ${a.status==='ملغي'?'d':a.status==='تم'?'':'o'}">${a.status}</span></div>
 <div class="sub">${a.date===t?'اليوم':dAr(a.date)} · ${tAr(a.time)} · ${esc(a.reason)}</div>
 ${a.status==='منتظر'?`<div class="row" style="margin-top:6px;flex-wrap:wrap"><button class="btn sm" onclick="remind('${a.id}')">📲 ${a.reminded?'تذكير مرة أخرى':'تذكير واتساب'}</button><button class="btn sm alt" onclick="setAppt('${a.id}','تم')">تم</button><button class="btn sm red" onclick="setAppt('${a.id}','ملغي')">إلغاء</button><button class="btn sm alt" onclick="addQueue('${a.pid}')">للدور</button></div>${a.reminded?'<div class="sub">✓ أُرسل تذكير</div>':''}`:''}</div>`;
 return `<h2>القادمة</h2>${up.map(c).join('')||'<div class="card sub">لا مواعيد قادمة.</div>'}<h2>السابقة</h2>${past.map(c).join('')||'<div class="card sub">-</div>'}<button class="btn fab" onclick="apptForm()">+ موعد</button>`}

let statMode='d';
function vcount(a,b){return db.patients.reduce((n,p)=>n+p.visits.filter(v=>v.date>=a&&v.date<=b).length,0)}
function wkStart(d){const x=new Date(d+'T12:00:00');return addDays(d,-((x.getDay()+1)%7))}
function visitStats(){const t=today(),ws=wkStart(t),ms=t.slice(0,7)+'-01';
 const tot={d:vcount(t,t),w:vcount(ws,addDays(ws,6)),m:vcount(ms,t.slice(0,7)+'-31')};
 let bars=[];
 if(statMode==='d')for(let i=6;i>=0;i--){const d=addDays(t,-i);bars.push([new Date(d+'T12:00:00').toLocaleDateString('ar-EG',{weekday:'short'}),vcount(d,d)])}
 else if(statMode==='w')for(let i=5;i>=0;i--){const a=addDays(ws,-7*i);bars.push([new Date(a+'T12:00:00').toLocaleDateString('ar-EG',{day:'numeric',month:'numeric'}),vcount(a,addDays(a,6))])}
 else for(let i=5;i>=0;i--){const x=new Date(t+'T12:00:00');x.setDate(1);x.setMonth(x.getMonth()-i);const k=x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0');bars.push([x.toLocaleDateString('ar-EG',{month:'short'}),vcount(k+'-01',k+'-31')])}
 const mx=Math.max(1,...bars.map(b=>b[1]));
 const lbl={d:'اليوم',w:'هذا الأسبوع (من السبت)',m:'هذا الشهر'}[statMode];
 return `<div class="card"><b>📊 الزيارات</b>
 <div class="seg" style="margin-top:8px"><button class="${statMode==='d'?'on':''}" onclick="statMode='d';render()">يومي</button><button class="${statMode==='w'?'on':''}" onclick="statMode='w';render()">أسبوعي</button><button class="${statMode==='m'?'on':''}" onclick="statMode='m';render()">شهري</button></div>
 <div class="row"><span class="sub">${lbl}</span><b style="font-size:26px;color:var(--g)">${tot[statMode].toLocaleString('ar-EG')}</b></div>
 <div class="sub">اليوم ${tot.d.toLocaleString('ar-EG')} · الأسبوع ${tot.w.toLocaleString('ar-EG')} · الشهر ${tot.m.toLocaleString('ar-EG')}</div>
 <div style="display:flex;align-items:flex-end;gap:6px;height:90px;margin-top:10px">${bars.map(b=>`<div style="flex:1;text-align:center;font-size:11px"><div style="font-size:11px">${b[1]||''}</div><div style="background:var(--g);border-radius:4px 4px 0 0;height:${Math.max(3,b[1]/mx*56)}px"></div><div style="color:var(--m)">${b[0]}</div></div>`).join('')}</div></div>`}
function allDrugs(){const s=new Set();db.patients.forEach(p=>p.visits.forEach(v=>v.rx.forEach(r=>s.add(r.drug))));return[...s]}
const _vf=visitForm0;
function visitForm(pid,vid){_vf(pid,vid);const v=vid?pat(pid).visits.find(x=>x.id===vid):{};
 const el=document.getElementById('v_res');el.insertAdjacentHTML('afterend',`<label>موعد المتابعة (اختياري، يظهر تنبيه قبلها بـ 3 أيام)</label><input type="date" id="v_fu" value="${v.fu||''}"><input id="v_fun" placeholder="سبب المتابعة (مثال: نتيجة التحليل)" value="${esc(v.fuNote||'')}">
 <datalist id="drugs">${allDrugs().map(d=>`<option value="${esc(d)}">`).join('')}</datalist>`);
}
function saveVisit(pid,vid){const p=pat(pid);const d={date:val('v_date'),cc:val('v_cc'),ex:val('v_ex'),dx:val('v_dx'),lab:val('v_lab'),res:val('v_res'),fu:val('v_fu'),fuNote:val('v_fun'),rx:rxRows.filter(r=>r.drug.trim())};
 if(vid){const x=p.visits.find(x=>x.id===vid);if(x.fu!==d.fu)x.fuDone=false;Object.assign(x,d)}else p.visits.push({id:uid(),...d});save();$('#sheet').classList.add('hide');render()}
function visitView(pid,vid){const p=pat(pid),v=p.visits.find(x=>x.id===vid);if(!v)return'';
 return `<div class="card"><b>${esc(p.name)}</b> <span class="tag">${v.date}</span>
 ${[['الشكوى',v.cc],['الفحص',v.ex],['التشخيص',v.dx],['طلبات التحاليل والأشعة',v.lab],['النتائج والمتابعة',v.res],['موعد المتابعة',v.fu?dAr(v.fu)+(v.fuNote?' - '+v.fuNote:''):'']].filter(x=>x[1]).map(x=>`<h2>${x[0]}</h2><div>${esc(x[1]).replace(/\n/g,'<br>')}</div>`).join('')}
 ${v.rx.length?`<h2>الوصفة</h2>${v.rx.map((r,i)=>`<div>${i+1}. <b>${esc(r.drug)}</b> - ${esc(r.dose)}</div>`).join('')}`:''}</div>
 <div class="row" style="flex-wrap:wrap"><button class="btn" onclick="printRx('${pid}','${vid}')">🖨 طباعة الوصفة</button><button class="btn alt" onclick="rxWa('${pid}','${vid}')">📲 أرسلها واتساب</button><button class="btn alt" onclick="visitForm('${pid}','${vid}')">تعديل</button><button class="btn red" onclick="delVisit('${pid}','${vid}')">حذف</button></div>`}
function rxText(p,v){const c=db.clinic;return [c.name+(c.doctor?' - '+c.doctor:''),'المريض: '+p.name+(p.age?' ('+p.age+' سنة)':''),'التاريخ: '+dAr(v.date),v.dx?'التشخيص: '+v.dx:'','','الأدوية:',...v.rx.map((r,i)=>(i+1)+'. '+r.drug+' - '+r.dose),v.lab?'\nمطلوب: '+v.lab:'',v.fu?'\nموعد المتابعة: '+dAr(v.fu):'','\nسلامتك'].filter(x=>x!==undefined).join('\n')}
function rxWa(pid,vid){const p=pat(pid),v=p.visits.find(x=>x.id===vid);openWa(waLink(p.phone,rxText(p,v)))}
function printRx(pid,vid){const p=pat(pid),v=p.visits.find(x=>x.id===vid),c=db.clinic;
 sheet(`<div class="rx rxwrap" style="min-height:420px"><div style="text-align:center;border-bottom:3px double #0f766e;padding-bottom:8px"><h2 style="margin:0;font-size:22px">${esc(c.name)}</h2><div><b>${esc(c.doctor)}</b></div><div class="sub">${esc(c.spec||'')}</div><div class="sub">${esc(c.address)} ${c.phone?'· ت: '+esc(c.phone):''}</div></div>
 <div class="row" style="margin-top:10px"><span>الاسم: <b>${esc(p.name)}</b></span><span>${p.age?'السن: '+esc(p.age):''}</span><span>${dAr(v.date)}</span></div>${p.allergy?`<p style="color:#c2410c">حساسية: ${esc(p.allergy)}</p>`:''}${v.dx?`<p>التشخيص: <b>${esc(v.dx)}</b></p>`:''}
 <h3 style="margin:14px 0 4px">℞</h3>${v.rx.map((r,i)=>`<p style="margin:6px 0"><b>${i+1}. ${esc(r.drug)}</b><br><span style="margin-right:18px">${esc(r.dose)}</span></p>`).join('')}${v.lab?`<h3>المطلوب</h3><p>${esc(v.lab).replace(/\n/g,'<br>')}</p>`:''}${v.fu?`<p>موعد المراجعة: <b>${dAr(v.fu)}</b></p>`:''}
 <p style="margin-top:50px">التوقيع والختم: ____________</p></div>
 <div class="row noprint" style="margin-top:12px"><button class="btn" onclick="print()">طباعة / حفظ PDF</button><button class="btn alt" onclick="closeSheet()">إغلاق</button></div>`)}
// accounts
let billTab='inv';
function invCard(i){const paid=paidOf(i),rest=i.amount-paid;
 return `<div class="card"><div class="row"><b>${esc(i.desc)}</b><span class="tag ${rest>0?'o':''}">${rest>0?'متبقي '+money(rest):'مدفوعة'}</span></div>
 <div class="sub">${esc(pname(i.pid))} · ${i.date} · الإجمالي ${money(i.amount)}${cur()} · المدفوع ${money(paid)}</div>
 <div class="row" style="margin-top:6px;flex-wrap:wrap">${rest>0?`<button class="btn sm" onclick="payForm('${i.id}')">+ دفعة</button>`:''}<button class="btn sm alt" onclick="receipt('${i.id}')">🧾 إيصال</button>${rest>0?`<button class="btn sm alt" onclick="debtWa('${i.id}')">📲 تذكير بالمتبقي</button>`:''}<button class="btn sm red" onclick="delInv('${i.id}')">حذف</button></div></div>`}
function debtWa(id){const i=db.invoices.find(x=>x.id===id),p=pat(i.pid);openWa(waLink(p.phone,`مرحباً ${p.name}، المتبقي لدى ${db.clinic.name} مبلغ ${i.amount-paidOf(i)} ${cur()}. شكراً لتعاونك.`))}
function receipt(id){const i=db.invoices.find(x=>x.id===id),c=db.clinic;
 sheet(`<div class="rx rxwrap"><div style="text-align:center;border-bottom:2px solid #0f766e;padding-bottom:6px"><h2 style="margin:0">${esc(c.name)}</h2><div class="sub">${esc(c.address)} ${esc(c.phone)}</div><b>إيصال استلام</b></div>
 <p>المريض: <b>${esc(pname(i.pid))}</b><br>التاريخ: ${dAr(i.date)}<br>البيان: ${esc(i.desc)}</p>
 <p>الإجمالي: <b>${money(i.amount)}${cur()}</b><br>المدفوع: <b>${money(paidOf(i))}${cur()}</b><br>المتبقي: <b>${money(i.amount-paidOf(i))}${cur()}</b></p><p style="margin-top:30px">التوقيع: ________</p></div>
 <div class="row noprint" style="margin-top:12px"><button class="btn" onclick="print()">طباعة / حفظ PDF</button><button class="btn alt" onclick="closeSheet()">إغلاق</button></div>`)}
function bills(){
 const seg=`<div class="seg"><button class="${billTab==='inv'?'on':''}" onclick="billTab='inv';render()">الفواتير</button><button class="${billTab==='exp'?'on':''}" onclick="billTab='exp';render()">المصروفات</button></div>`;
 if(billTab==='exp'){const l=db.expenses.slice().reverse();
  return seg+(l.map(e=>`<div class="card"><div class="row"><b>${esc(e.desc)}</b><b>${money(e.amt)}${cur()}</b></div><div class="sub">${e.date}</div><button class="btn sm red" onclick="delExp('${e.id}')">حذف</button></div>`).join('')||'<div class="card sub">لا مصروفات مسجلة.</div>')+'<button class="btn fab" onclick="expForm()">+ مصروف</button>'}
 const l=db.invoices.slice().reverse();
 return seg+(l.map(invCard).join('')||'<div class="card sub">لا فواتير بعد.</div>')+'<button class="btn fab" onclick="invForm()">+ فاتورة</button>'}
function expForm(){sheet(`<h2>مصروف جديد</h2><label>البيان</label><input id="e_d" placeholder="إيجار / مستلزمات / رواتب"><label>المبلغ</label><input id="e_a" type="number" inputmode="decimal"><div class="row"><button class="btn" onclick="saveExp()">حفظ</button><button class="btn alt" onclick="closeSheet()">إلغاء</button></div>`)}
function saveExp(){const a=parseFloat(val('e_a'));if(!(a>0)){alert('اكتب المبلغ');return}db.expenses.push({id:uid(),date:today(),desc:val('e_d')||'مصروف',amt:a});save();closeSheet()}
function delExp(id){if(!confirm('حذف المصروف؟'))return;db.expenses=db.expenses.filter(e=>e.id!==id);save();render()}
// csv + lock
function dl(name,text,type){const b=new Blob([text],{type}),a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();a.remove()}
const csvc=s=>'"'+String(s??'').replace(/"/g,'""')+'"';
function exportCsv(k){let rows;if(k==='p')rows=[['الاسم','الجوال','العمر','الجنس','حساسية','أمراض مزمنة','عدد الزيارات'],...db.patients.map(p=>[p.name,p.phone,p.age,p.g,p.allergy,p.chronic,p.visits.length])];
 else if(k==='i')rows=[['التاريخ','المريض','البيان','الإجمالي','المدفوع','المتبقي'],...db.invoices.map(i=>[i.date,pname(i.pid),i.desc,i.amount,paidOf(i),i.amount-paidOf(i)])];
 else rows=[['التاريخ','البيان','المبلغ'],...db.expenses.map(e=>[e.date,e.desc,e.amt])];
 dl('raaya-'+k+'-'+today()+'.csv','\ufeff'+rows.map(r=>r.map(csvc).join(',')).join('\n'),'text/csv')}
function parseCsv(t){return t.replace(/^\ufeff/,'').split(/\r?\n/).filter(x=>x.trim()).map(l=>{const o=[];let c='',q=false;for(const ch of l){if(ch==='"')q=!q;else if((ch===','||ch===';')&&!q){o.push(c);c=''}else c+=ch}o.push(c);return o.map(x=>x.trim())})}
function importCsv(el){const f=el.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{const rows=parseCsv(r.result);if(rows.length&&/اسم|name/i.test(rows[0][0]))rows.shift();
 let n=0;rows.forEach(x=>{if(x[0]){db.patients.push({id:uid(),visits:[],name:x[0],phone:x[1]||'',age:x[2]||'',g:x[3]==='أنثى'?'أنثى':'ذكر',allergy:x[4]||'',chronic:x[5]||'',note:''});n++}});save();render();alert('تم استيراد '+n+' مريض')};r.readAsText(f)}
function exportDb(){db.lastBackup=new Date().toLocaleString('ar-EG');db.lastBackupTs=Date.now();save();dl('raaya-backup-'+today()+'.json',JSON.stringify(db),'application/json');render()}
function setPin(){const p=prompt('اكتب رقماً سرياً من 4 أرقام أو أكثر (اتركه فارغاً لإلغاء القفل)');if(p===null)return;if(p&&!/^\d{4,}$/.test(p)){alert('أرقام فقط، 4 على الأقل');return}db.pin=p?btoa('rq'+p):'';save();render();alert(p?'تم تفعيل القفل':'تم إلغاء القفل')}
let unlocked=!db.pin;
function lockScreen(){$('#title').textContent='عيادة الدكتور عاصم';$('#tabs').innerHTML='';$('#back').classList.add('hide');$('#view').innerHTML=`<div class="card" style="margin-top:60px;text-align:center"><h2>🔒 أدخل الرقم السري</h2><input id="pin" type="password" inputmode="numeric" style="text-align:center"><button class="btn" onclick="tryPin()">فتح</button></div>`}
function tryPin(){if(btoa('rq'+val('pin'))===db.pin){unlocked=true;render()}else{alert('رقم خاطئ');$('#pin').value=''}}
const _render=render;render=function(){if(!unlocked){lockScreen();return}_render()};
function more(){const t=today(),m=t.slice(0,7);
 const rep=pre=>{const inv=db.invoices.filter(i=>i.date.startsWith(pre));const coll=db.invoices.reduce((s,i)=>s+i.pays.filter(p=>p.date.startsWith(pre)).reduce((a,p)=>a+p.amt,0),0);const ex=db.expenses.filter(e=>e.date.startsWith(pre)).reduce((s,e)=>s+e.amt,0);
  return {n:db.appts.filter(a=>a.date.startsWith(pre)&&a.status==='تم').length,v:db.patients.reduce((s,p)=>s+p.visits.filter(v=>v.date.startsWith(pre)).length,0),b:inv.reduce((s,i)=>s+i.amount,0),c:coll,e:ex}};
 const R=(l,r)=>`<div class="card"><b>${l}</b><div class="sub">زيارات: ${r.v} · مواعيد منفذة: ${r.n}</div><div class="sub">المفوتر: ${money(r.b)}${cur()} · المحصّل: ${money(r.c)}${cur()}</div><div class="sub">المصروفات: ${money(r.e)}${cur()} · <b>الصافي (محصّل - مصروفات): ${money(r.c-r.e)}${cur()}</b></div></div>`;
 const c=db.clinic;
 return `<h2>التقارير</h2>${R('اليوم',rep(t))}${R('هذا الشهر',rep(m))}
 <h2>بيانات العيادة (تظهر في الوصفة)</h2><div class="card"><label>اسم العيادة</label><input id="c_n" value="${esc(c.name)}"><label>اسم الطبيب</label><input id="c_d" value="${esc(c.doctor)}"><label>التخصص</label><input id="c_s" value="${esc(c.spec||'')}"><label>الجوال</label><input id="c_p" value="${esc(c.phone)}"><label>العنوان</label><input id="c_a" value="${esc(c.address)}"><label>العملة</label><input id="c_c" value="${esc(c.currency)}"><label>مفتاح الدولة لرقم الواتساب (مصر 20)</label><input id="c_k" value="${esc(c.cc||'20')}">
 <label>نص رسالة تذكير الموعد ({الاسم} {العيادة} {التاريخ} {الوقت})</label><textarea id="c_t">${esc(c.tpl||DEF_TPL)}</textarea><label>نص رسالة المتابعة ({الاسم} {العيادة} {التاريخ})</label><textarea id="c_f">${esc(c.fuTpl||DEF_FU)}</textarea><button class="btn" onclick="saveClinic()">حفظ</button></div>
 <h2>النسخ الاحتياطي والتصدير</h2><div class="warn">⚠️ البيانات محفوظة داخل هذا الجوال فقط. لو مسحت بيانات المتصفح أو غيّرت الجوال تضيع. خذ نسخة كل أسبوع وأرسلها لنفسك. لا تدخل بيانات مرضى حقيقيين قبل ترتيب النسخ والخصوصية.</div>
 <div class="card"><button class="btn" onclick="exportDb()">📤 نسخة احتياطية كاملة</button> <button class="btn alt" onclick="document.getElementById('imp').click()">📥 استرجاع نسخة</button><input id="imp" type="file" accept=".json" class="hide" onchange="importDb(this)">
 <div class="sub" style="margin:8px 0">آخر نسخة: ${db.lastBackup||'لم تؤخذ بعد'}</div>
 <button class="btn alt sm" onclick="exportCsv('p')">المرضى (Excel)</button> <button class="btn alt sm" onclick="exportCsv('i')">الفواتير (Excel)</button> <button class="btn alt sm" onclick="exportCsv('e')">المصروفات (Excel)</button>
 <div style="margin-top:10px"><button class="btn alt sm" onclick="document.getElementById('impc').click()">📥 استيراد مرضى من ملف CSV</button><input id="impc" type="file" accept=".csv,.txt" class="hide" onchange="importCsv(this)"><div class="sub">الأعمدة بالترتيب: الاسم، الجوال، العمر، الجنس، حساسية، أمراض مزمنة</div></div></div>
 <h2>الخصوصية</h2><div class="card"><button class="btn alt" onclick="setPin()">🔒 ${db.pin?'تغيير / إلغاء القفل':'تفعيل قفل برقم سري'}</button><div class="sub" style="margin-top:6px">قفل بسيط لفتح التطبيق فقط، لا يشفّر البيانات.</div></div>
 <div class="card"><button class="btn alt" onclick="demo()">تحميل بيانات تجريبية وهمية</button> <button class="btn red" onclick="wipe()">مسح كل البيانات</button></div>
 <div class="sub" style="text-align:center">عيادة الدكتور عاصم · نسخة تجريبية 2 · ليست بديلاً عن نظام طبي معتمد</div>`}
function saveClinic(){Object.assign(db.clinic,{name:val('c_n')||'العيادة',doctor:val('c_d'),spec:val('c_s'),phone:val('c_p'),address:val('c_a'),currency:val('c_c'),cc:val('c_k')||'20',tpl:val('c_t'),fuTpl:val('c_f')});save();render();alert('تم الحفظ')}

if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js');
{const h=location.hash.slice(1);if(TABS.some(t=>t[0]===h))tab=h}
render();
if(location.hash==='#p0'&&db.patients[0])openPatient(db.patients[0].id);
if(location.hash==='#v0'&&db.patients[0])push('x',()=>visitView(db.patients[0].id,db.patients[0].visits[0].id));
