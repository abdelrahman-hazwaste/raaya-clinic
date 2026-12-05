'use strict';
const KEY='raaya-db-v1';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const money=n=>(Math.round(n*100)/100).toLocaleString('ar-EG')+' ';
let db=load();
function load(){try{const x=JSON.parse(localStorage.getItem(KEY));if(x&&x.patients)return x}catch(e){}
 return {clinic:{name:'عيادتي الخاصة',doctor:'',phone:'',address:'',currency:'ر.س'},patients:[],appts:[],queue:{date:today(),last:0,items:[]},invoices:[]}}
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
function visitForm(pid,vid){const v=vid?pat(pid).visits.find(x=>x.id===vid):{};rxRows=(v.rx||[]).map(x=>({...x}));if(!rxRows.length)rxRows=[{drug:'',dose:''}];
 sheet(`<h2>${vid?'تعديل الزيارة':'زيارة جديدة'} - ${esc(pname(pid))}</h2>
 <label>التاريخ</label><input type="date" id="v_date" value="${v.date||today()}"><label>الشكوى</label><textarea id="v_cc">${esc(v.cc)}</textarea>
 <label>الفحص والعلامات الحيوية</label><textarea id="v_ex">${esc(v.ex)}</textarea><label>التشخيص</label><input id="v_dx" value="${esc(v.dx)}">
 <label>الوصفة الطبية</label><div id="rxrows"></div><button class="btn alt sm" onclick="rxRows.push({drug:'',dose:''});drawRx()">+ دواء</button>
 <label style="display:block;margin-top:10px">طلبات تحاليل / أشعة</label><textarea id="v_lab">${esc(v.lab)}</textarea>
 <label>نتائج وملاحظات المتابعة</label><textarea id="v_res">${esc(v.res)}</textarea>
 <div class="row"><button class="btn" onclick="saveVisit('${pid}','${vid||''}')">حفظ</button><button class="btn alt" onclick="closeSheet()">إلغاء</button></div>`);drawRx()}
function drawRx(){$('#rxrows').innerHTML=rxRows.map((r,i)=>`<div class="grid"><input placeholder="الدواء" value="${esc(r.drug)}" oninput="rxRows[${i}].drug=this.value"><input placeholder="الجرعة (مثال: حبة كل 8 ساعات 5 أيام)" value="${esc(r.dose)}" oninput="rxRows[${i}].dose=this.value"></div>`).join('')}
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
 <div class="sub" style="text-align:center">رعاية · نسخة تجريبية · ليست بديلاً عن نظام طبي معتمد</div>`}
function saveClinic(){Object.assign(db.clinic,{name:val('c_n')||'العيادة',doctor:val('c_d'),phone:val('c_p'),address:val('c_a'),currency:val('c_c')});save();render();alert('تم الحفظ')}
function exportDb(){db.lastBackup=new Date().toLocaleString('ar-EG');save();const b=new Blob([JSON.stringify(db)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='raaya-backup-'+today()+'.json';document.body.appendChild(a);a.click();a.remove();render()}
function importDb(el){const f=el.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{try{const x=JSON.parse(r.result);if(!x.patients)throw 0;if(!confirm('سيتم استبدال البيانات الحالية. متأكد؟'))return;db=x;save();render()}catch(e){alert('الملف غير صالح')}};r.readAsText(f)}
function wipe(){if(confirm('مسح كل البيانات نهائياً؟')&&confirm('تأكيد أخير: لا يمكن التراجع.')){localStorage.removeItem(KEY);db=load();render()}}
function demo(){if(db.patients.length&&!confirm('ستضاف بيانات وهمية فوق الموجودة. متأكد؟'))return;const t=today();
 const a={id:uid(),name:'مريض تجريبي (وهمي) 1',phone:'0500000001',age:'35',g:'ذكر',allergy:'بنسلين',chronic:'ضغط',note:'',visits:[{id:uid(),date:t,cc:'صداع منذ يومين',ex:'ضغط 130/85',dx:'صداع توتري',lab:'صورة دم كاملة',res:'',rx:[{drug:'باراسيتامول 500 مجم',dose:'حبة كل 8 ساعات عند اللزوم'}]}]};
 const b={id:uid(),name:'مريضة تجريبية (وهمية) 2',phone:'0500000002',age:'28',g:'أنثى',allergy:'',chronic:'',note:'',visits:[]};
 db.patients.push(a,b);db.appts.push({id:uid(),pid:a.id,date:t,time:'10:30',reason:'متابعة',status:'منتظر'},{id:uid(),pid:b.id,date:t,time:'11:15',reason:'كشف',status:'منتظر'});
 db.invoices.push({id:uid(),pid:a.id,desc:'كشف',date:t,amount:150,pays:[{amt:100,date:t}]});q().last=0;save();render()}
if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js');
{const h=location.hash.slice(1);if(TABS.some(t=>t[0]===h))tab=h}
render();
if(location.hash==='#p0'&&db.patients[0])openPatient(db.patients[0].id);
if(location.hash==='#v0'&&db.patients[0])push('x',()=>visitView(db.patients[0].id,db.patients[0].visits[0].id));
