const API=window.APP_CONFIG.API_URL;let token=sessionStorage.getItem('bbm_token')||'',me=null,page='overview',cache={};
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
async function api(action,data={}){if(!API||API.includes('PASTE_'))throw Error('URL Apps Script belum diatur pada config.js');const r=await fetch(API,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action,token,data})});const j=await r.json();if(!j.ok)throw Error(j.error||'Permintaan gagal');return j.data??j;}
async function fileToBase64(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=()=>reject(new Error('Foto kendaraan gagal dibaca.'));reader.readAsDataURL(file)});}
function getGpsPosition(){return new Promise((resolve,reject)=>{
  if(!navigator.geolocation){reject(new Error('Browser tidak mendukung GPS/lokasi.'));return;}
  navigator.geolocation.getCurrentPosition(position=>resolve({
    latitude:position.coords.latitude,longitude:position.coords.longitude,accuracy:position.coords.accuracy
  }),error=>{
    const messages={1:'Izin lokasi ditolak. Aktifkan izin lokasi untuk situs ini.',2:'Lokasi tidak tersedia. Aktifkan GPS/lokasi perangkat lalu coba lagi.',3:'Waktu mencari lokasi habis. Coba lagi di area dengan sinyal GPS lebih baik.'};
    reject(new Error(messages[error.code]||'Gagal mengambil lokasi GPS.'));
  },{enableHighAccuracy:true,timeout:20000,maximumAge:0});
});}
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2800)}
function showAuth(msg=''){ $('#authView').classList.remove('hidden');$('#appView').classList.add('hidden');$('#customerView').classList.add('hidden');$('#authMessage').textContent=msg;}
function showApp(){ $('#authView').classList.add('hidden');if(me.role==='CUSTOMER'){ $('#appView').classList.add('hidden');$('#customerView').classList.remove('hidden');loadCustomerPortal();return;}$('#customerView').classList.add('hidden');$('#appView').classList.remove('hidden');$('#profileName').textContent=me.fullName;$('#profileRole').textContent=me.role.replace('_',' ');$('#avatar').textContent=(me.fullName||'A')[0].toUpperCase();$('#todayLabel').textContent=new Intl.DateTimeFormat('id-ID',{dateStyle:'full'}).format(new Date());navigate('overview');}
$('#loginForm').addEventListener('submit',async e=>{e.preventDefault();try{const f=new FormData(e.target);const r=await api('login',{username:f.get('username'),password:f.get('password')});token=r.token;me=r.user;sessionStorage.setItem('bbm_token',token);showApp();}catch(x){showAuth(x.message)}});
async function loadSignupCategories(){try{const d=await api('publicConfig');$('#signupCategory').innerHTML=(d.vehicleCategories||[]).map(x=>`<option value="${esc(x.name)}">${esc(x.name)} (${esc(x.liters)} L)</option>`).join('');}catch(e){$('#authMessage').textContent=e.message;}}
$('#showRegister').onclick=()=>{ $('#loginForm').classList.add('hidden');$('#resetForm').classList.add('hidden');$('#registerForm').classList.remove('hidden');loadSignupCategories();};
$('#showReset').onclick=()=>{ $('#loginForm').classList.add('hidden');$('#resetForm').classList.remove('hidden');};
$$('.backLogin').forEach(b=>b.onclick=()=>{$$('#authView form').forEach(f=>f.classList.add('hidden'));$('#loginForm').classList.remove('hidden')});
$('#registerForm').onsubmit=async e=>{
  e.preventDefault();
  $('#signupGpsStatus').textContent='Mengambil koordinat GPS...';
  try{
    const f=Object.fromEntries(new FormData(e.target)),photo=f.photo;delete f.photo;
    f.gps=await getGpsPosition();
    if(photo&&photo.size){if(photo.size>1024*1024)throw new Error('Foto maksimal 1 MB.');f.photoData={mimeType:photo.type,base64:await fileToBase64(photo)};}
    const r=await api('register',f);e.target.reset();$('#authView form').forEach(x=>x.classList.add('hidden'));$('#loginForm').classList.remove('hidden');showAuth(r.message);
  }catch(x){$('#authMessage').textContent=x.message||'Gagal membaca data. Coba lagi.';$('#signupGpsStatus').textContent='Lokasi GPS diperlukan saat mendaftar.'}
};
$('#resetForm').onsubmit=async e=>{e.preventDefault();try{const r=await api('resetPassword',Object.fromEntries(new FormData(e.target)));showAuth(r.message)}catch(x){showAuth(x.message)}};
async function logout(){try{await api('logout')}catch(e){}token='';me=null;sessionStorage.removeItem('bbm_token');showAuth();}
$('#logoutBtn').onclick=logout;$('#customerLogoutBtn').onclick=logout;
$('#themeToggle').onclick=()=>document.body.classList.toggle('light');$('#menuToggle').onclick=()=>$('#sidebar').classList.toggle('open');
$('#nav').onclick=e=>{const b=e.target.closest('[data-page]');if(b)navigate(b.dataset.page)};
function navigate(p){page=p;$('#sidebar').classList.remove('open');$$('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.page===p));const names={overview:'Dashboard',queue:'Data Antrian',vehicles:'Master Kendaraan',users:'Pengguna & Hak Akses',settings:'Pengaturan',reports:'Laporan',audit:'Audit Aktivitas'};$('#pageTitle').textContent=names[p];render();}
async function render(){const root=$('#pageContent');root.innerHTML='<div class="skeleton"></div>';try{if(page==='overview')await dashboard(root);else if(page==='queue')await queuePage(root);else if(page==='vehicles')await masterPage(root,'vehicles');else if(page==='users')await masterPage(root,'users');else if(page==='settings')await settingsPage(root);else if(page==='reports')await reportsPage(root);else if(page==='audit')await auditPage(root);}catch(e){root.innerHTML=`<div class="panel">Gagal memuat data: ${esc(e.message)} <button class="btn secondary small" onclick="render()">Coba lagi</button></div>`;}}
function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function stat(label,value,note){return `<div class="stat"><div class="label">${label}</div><strong>${value??0}</strong><small>${note||'Data tersinkron'}</small></div>`}
function locationLink(lat,lng,accuracy){const latitude=Number(lat),longitude=Number(lng);if(!Number.isFinite(latitude)||!Number.isFinite(longitude))return '-';const coords=`${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;return `<a href="https://www.google.com/maps?q=${latitude},${longitude}" target="_blank" rel="noopener noreferrer">${coords} ±${esc(accuracy)} m ↗</a>`;}
function downloadTicket(q){
  const rows=[['Nama',q.ownerName],['Nomor Polisi',q.plate],['Tanggal',q.date],['Jenis BBM',q.fuelType],['Jenis Kendaraan',q.category],['Kuota',`${q.reservedLiters} liter`],['Estimasi',q.estimatedAt]];
  if(window.jspdf?.jsPDF){
    const doc=new window.jspdf.jsPDF({unit:'mm',format:[100,155]});
    doc.setFillColor(8,26,46);doc.rect(0,0,100,155,'F');doc.setTextColor(110,235,215);doc.setFontSize(10);doc.text('SPBU PERTAMINA 24331116',50,15,{align:'center'});
    doc.setTextColor(245,249,255);doc.setFontSize(13);doc.text('TIKET ANTREAN BBM',50,25,{align:'center'});doc.setDrawColor(75,212,194);doc.line(12,31,88,31);
    doc.setFontSize(28);doc.setTextColor(110,235,215);doc.text(String(q.ticketNo),50,52,{align:'center'});
    rows.forEach((item,index)=>{doc.setFontSize(9);doc.setTextColor(145,169,197);doc.text(item[0],14,67+index*10);doc.setTextColor(245,249,255);doc.text(String(item[1]||'-'),86,67+index*10,{align:'right'});});
    doc.save('Tiket-'+q.ticketNo+'.pdf');return;
  }
  const win=window.open('','_blank');if(!win){toast('Izinkan pop-up untuk mencetak tiket.');return;}
  win.document.write(`<html><head><title>Tiket ${esc(q.ticketNo)}</title><style>body{font:16px Arial;padding:30px;text-align:center}dl{display:grid;grid-template-columns:1fr 1fr;text-align:left;gap:10px}</style></head><body><h2>SPBU PERTAMINA 24331116</h2><h3>TIKET ANTREAN BBM</h3><h1>${esc(q.ticketNo)}</h1><dl>${rows.map(x=>`<dt>${esc(x[0])}</dt><dd>${esc(x[1])}</dd>`).join('')}</dl><script>window.print()<\/script></body></html>`);win.document.close();
}
async function loadCustomerPortal(){
  const form=$('#customerQueueForm'), submit=$('#customerQueueSubmit');
  try{
    const d=await api('customerQueueOptions');
    $('#customerVehicleSummary').innerHTML=`<b>${esc(d.vehicle.ownerName)}</b><div class="muted">${esc(d.vehicle.plate)} · ${esc(d.vehicle.category)} · jatah ${esc(d.vehicle.liters)} liter</div>`;
    $('#customerDate').innerHTML=d.dates.length?d.dates.map(x=>`<option value="${esc(x.date)}">${esc(x.date)} · sisa ${esc(x.remainingLiters)} L</option>`).join(''):'<option value="">Tidak ada tanggal tersedia</option>';
    $('#customerFuelType').innerHTML=(d.fuelTypes||[]).map(x=>`<option>${esc(x)}</option>`).join('');
    $('#customerQuotaInfo').textContent=d.dates.length?'Kuota kendaraan akan dipotong otomatis. GPS aktif dan lokasi di wilayah Bangka Belitung diwajibkan saat mengambil nomor.':'Kuota atau jadwal pelayanan penuh untuk tanggal yang tersedia.';
    submit.disabled=!d.dates.length||!d.fuelTypes.length;
    $('#customerReservations').innerHTML=table(d.reservations,['ticketNo','date','fuelType','reservedLiters','status']);
    $('#customerDate').onchange=()=>{const selected=d.dates.find(x=>x.date===$('#customerDate').value);$('#customerQuotaInfo').textContent=selected?`Sisa kuota tanggal ini ${selected.remainingLiters} L; kendaraan memakai ${selected.vehicleLiters} L.`:'';};
  }catch(e){$('#customerMessage').textContent=e.message;submit.disabled=true;}
  form.onsubmit=async e=>{
    e.preventDefault();submit.disabled=true;submit.textContent='Memeriksa GPS...';$('#customerMessage').textContent='';
    try{
      const request=Object.fromEntries(new FormData(form));request.gps=await getGpsPosition();
      submit.textContent='Memproses antrean...';
      const q=await api('customerQueueCreate',request);
      $('#customerTicketResult').classList.remove('hidden');
      $('#customerTicketResult').innerHTML=`<div class="ticket-top"><small>NOMOR ANTREAN ANDA</small><strong>${esc(q.ticketNo)}</strong><span>${esc(q.date)} · Estimasi ${esc(q.estimatedAt)}</span></div><div class="ticket-meta"><span>Kendaraan</span><b>${esc(q.plate)}</b><span>Jenis BBM</span><b>${esc(q.fuelType)}</b><span>Kuota digunakan</span><b>${esc(q.reservedLiters)} liter</b></div><button id="customerDownloadTicket" class="btn primary wide">Unduh tiket PDF</button><a class="btn secondary wide" href="display.html">Lihat display antrean</a>`;
      $('#customerDownloadTicket').onclick=()=>downloadTicket(q);
      await loadCustomerPortal();
    }catch(x){$('#customerMessage').textContent=x.message;submit.disabled=false;}
    finally{submit.textContent='Ambil nomor antrean';}
  };
}
async function dashboard(root){const d=await api('dashboard');root.innerHTML=`<div class="grid">${stat('Antrean hari ini',d.total,'Total registrasi')}${stat('Menunggu / diproses',d.waiting,'Perlu tindak lanjut')}${stat('Selesai dilayani',d.completed,'Transaksi selesai')}${stat('Kendaraan terdaftar',d.vehicles,'Master kendaraan aktif')}</div><div class="panel"><div class="panel-head"><div><h3>Antrean terbaru hari ini</h3><p class="sub">Status operasional dari database Google Sheets</p></div><button class="btn secondary small" onclick="navigate('queue')">Lihat semua →</button></div>${table(d.recent,['ticketNo','plate','ownerName','fuelType','estimatedAt','status'])}</div>`;}
function table(items,cols){if(!items?.length)return '<div class="empty">Belum ada data untuk ditampilkan.</div>';const label={ticketNo:'Nomor',plate:'Nopol',ownerName:'Nama',fuelType:'BBM',estimatedAt:'Estimasi',status:'Status',phone:'Telepon',category:'Kategori',date:'Tanggal',username:'Username',email:'Email',role:'Hak akses',identityNo:'NIK / STNK',reservedLiters:'Kuota (L)',registrationLocation:'Lokasi daftar',queueLocation:'Lokasi antre',createdAt:'Dibuat',action:'Aktivitas',actorName:'Pelaku',entity:'Modul',detail:'Detail'};const cell=(x,c)=>c==='status'?`<span class="pill ${esc(x[c])}">${esc(x[c])}</span>`:c==='registrationLocation'?locationLink(x.registrationLat,x.registrationLng,x.registrationAccuracy):c==='queueLocation'?locationLink(x.queueLat,x.queueLng,x.queueAccuracy):esc(x[c]);return `<div class="table-wrap"><table><thead><tr>${cols.map(c=>`<th>${label[c]||c}</th>`).join('')}</tr></thead><tbody>${items.map(x=>`<tr>${cols.map(c=>`<td>${cell(x,c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;}
async function queuePage(root){const d=await api('list',{entity:'queue',page:1,pageSize:100});root.innerHTML=`<div class="panel"><div class="panel-head"><div><h3>Manajemen antrean</h3><p class="sub">${d.total} data antrean tersimpan</p></div><button class="btn primary small" onclick="openQueueForm()">＋ Buat antrean</button></div><div class="toolbar"><input id="queueSearch" placeholder="Cari nomor / nopol / nama"><select id="queueFilter"><option value="">Semua status</option>${['WAITING','CALLED','SERVING','COMPLETED','CANCELLED'].map(s=>`<option>${s}</option>`).join('')}</select></div><div id="queueTable">${table(d.items,['ticketNo','date','plate','ownerName','fuelType','reservedLiters','queueLocation','estimatedAt','status'])}</div></div>`;$('#queueSearch').oninput=$('#queueFilter').onchange=()=>{const q=$('#queueSearch').value.toLowerCase(),s=$('#queueFilter').value;$('#queueTable').innerHTML=table(d.items.filter(x=>(!s||x.status===s)&&JSON.stringify(x).toLowerCase().includes(q)),['ticketNo','date','plate','ownerName','fuelType','reservedLiters','queueLocation','estimatedAt','status'])};}
async function masterPage(root,entity){const d=await api('list',{entity,page:1,pageSize:100});const isV=entity==='vehicles',cols=isV?['ownerName','identityNo','phone','plate','category','registrationLocation']:['username','email','fullName','role'];root.innerHTML=`<div class="panel"><div class="panel-head"><div><h3>${isV?'Data pemilik & kendaraan':'Daftar pengguna'}</h3><p class="sub">${d.total} data</p></div><button class="btn primary small" onclick="openMasterForm('${entity}')">＋ Tambah data</button></div><div class="toolbar"><input id="masterSearch" placeholder="Cari data..."></div><div id="masterTable">${table(d.items,cols)}</div></div>`;$('#masterSearch').oninput=()=>$('#masterTable').innerHTML=table(d.items.filter(x=>JSON.stringify(x).toLowerCase().includes($('#masterSearch').value.toLowerCase())),cols);}
function modal(title,body,submit){$('#modalRoot').innerHTML=`<div class="modal-backdrop" onclick="if(event.target===this)closeModal()"><div class="modal"><h3>${title}</h3>${body}<div class="modal-actions"><button class="btn secondary" onclick="closeModal()">Batal</button><button class="btn primary" id="modalSave">Simpan</button></div></div></div>`;$('#modalSave').onclick=submit;}
function closeModal(){$('#modalRoot').innerHTML=''}
window.openMasterForm=async entity=>{
  try{
    const isV=entity==='vehicles',config=isV?await api('publicConfig'):null;
    const fields=isV?[['ownerName','Nama pemilik'],['identityNo','NIK / STNK'],['phone','Nomor telepon'],['email','Email'],['plate','Nomor polisi (BN...)'],['category','Jenis kendaraan']]:[['fullName','Nama lengkap'],['email','Email'],['username','Username'],['password','Password awal (min. 10 karakter)'],['role','Hak akses']];
    modal(isV?'Tambah kendaraan':'Tambah pengguna',`<form id="masterForm" class="field-grid">${fields.map(([k,l])=>`<div class="field"><label>${l}</label>${k==='role'?'<select name="role"><option>STAFF</option><option>MANAGER</option><option>ADMIN</option><option>VIEWER</option></select>':k==='category'?`<select name="category" required>${(config.vehicleCategories||[]).map(x=>`<option value="${esc(x.name)}">${esc(x.name)} · ${esc(x.liters)} L</option>`).join('')}</select>`:`<input name="${k}" ${['ownerName','identityNo','phone','plate','username','password','fullName'].includes(k)?'required':''} ${k==='password'?'type="password" minlength="10"':''} ${k==='email'?'type="email"':''}>`}</div>`).join('')}</form>`,async()=>{
      try{const record=Object.fromEntries(new FormData($('#masterForm')));await api('create',{entity,record});closeModal();toast('Data berhasil disimpan');render()}catch(e){toast(e.message)}
    });
  }catch(e){toast(e.message);}
};
window.openQueueForm=async()=>{const v=await api('list',{entity:'vehicles',page:1,pageSize:100});modal('Buat nomor antrean',`<form id="qForm" class="field-grid"><div class="field"><label>Nomor polisi</label><select name="plate" required>${v.items.map(x=>`<option>${esc(x.plate)}</option>`).join('')}</select></div><div class="field"><label>Tanggal pelayanan</label><input name="date" type="date" min="${new Date().toISOString().slice(0,10)}" max="${new Date(Date.now()+2*86400000).toISOString().slice(0,10)}" required></div><div class="field"><label>Jenis BBM</label><select name="fuelType"><option>Pertalite</option><option>Pertamax</option><option>Solar</option><option>Dexlite</option></select></div></form>`,async()=>{try{const r=await api('queueCreate',Object.fromEntries(new FormData($('#qForm'))));closeModal();toast('Nomor antrean: '+r.ticketNo);render()}catch(e){toast(e.message)}})};
function categorySettingRow(category={name:'',liters:''}){return `<div class="category-setting-row"><input class="category-name" aria-label="Nama jenis kendaraan" placeholder="Nama jenis kendaraan" value="${esc(category.name)}"><input class="category-liters" aria-label="Kuota liter per kendaraan" type="number" min="0.1" step="0.1" placeholder="Liter" value="${esc(category.liters)}"><button type="button" class="btn danger small remove-category">Hapus</button></div>`;}
async function settingsPage(root){
  const d=await api('publicConfig');
  const bounds=d.queueGpsBounds||{minLat:-3.85,maxLat:-1.45,minLng:105.05,maxLng:108.85};
  root.innerHTML=`<div class="panel"><div class="panel-head"><div><h3>Konfigurasi pelayanan</h3><p class="sub">Kuota BBM harian dibagi otomatis sesuai liter per jenis kendaraan.</p></div></div><form id="settingsForm" class="field-grid">
    <div class="field"><label>Kuota total BBM harian (liter)</label><input name="dailyQuotaLiters" type="number" min="0.1" step="0.1" required value="${esc(d.dailyQuotaLiters||1000)}"></div>
    <div class="field"><label>Durasi antar kendaraan (menit)</label><input name="intervalMinutes" type="number" min="1" required value="${esc(d.intervalMinutes)}"></div>
    <div class="field"><label>Awal pelayanan</label><input name="serviceStart" type="time" value="${esc(d.serviceStart)}"></div>
    <div class="field"><label>Akhir pelayanan</label><input name="serviceEnd" type="time" value="${esc(d.serviceEnd)}"></div>
    <div class="field"><label>Awalan nopol diizinkan</label><input name="allowedPlatePrefix" value="${esc(d.allowedPlatePrefix)}"></div>
    <div class="field"><label>Hari pelayanan (0 Minggu – 6 Sabtu)</label><input name="serviceDays" value="${esc(Array.isArray(d.serviceDays)?d.serviceDays.join(','):d.serviceDays)}"></div>
    <div class="field full"><label>Kuota per jenis kendaraan (liter per antrean)</label><div id="categorySettingRows">${(d.vehicleCategories||[]).map(categorySettingRow).join('')}</div><button type="button" id="addCategory" class="btn secondary small">＋ Tambah jenis kendaraan</button></div>
    <div class="field full"><span class="muted">Batas wilayah GPS untuk mengambil antrean (lintang/bujur)</span><div class="field-grid">
      <div class="field"><label>Lintang minimum (LS bernilai negatif)</label><input name="gpsMinLat" type="number" step="0.00001" value="${esc(bounds.minLat)}" required></div>
      <div class="field"><label>Lintang maksimum</label><input name="gpsMaxLat" type="number" step="0.00001" value="${esc(bounds.maxLat)}" required></div>
      <div class="field"><label>Bujur minimum</label><input name="gpsMinLng" type="number" step="0.00001" value="${esc(bounds.minLng)}" required></div>
      <div class="field"><label>Bujur maksimum</label><input name="gpsMaxLng" type="number" step="0.00001" value="${esc(bounds.maxLng)}" required></div>
    </div><small class="muted">Pelanggan wajib mengizinkan GPS dan berada di dalam batas ini saat mengambil antrean.</small></div>
    <div class="field full"><label>URL gambar iklan</label><input name="adImageUrl" value="${esc(d.adImageUrl||'')}"></div>
    <div class="field full"><label>URL logo perusahaan</label><input name="companyLogoUrl" value="${esc(d.companyLogoUrl||'')}"></div>
    <div class="field full"><button class="btn primary">Simpan pengaturan</button></div></form></div>`;
  const categoryRows=$('#categorySettingRows');
  $('#addCategory').onclick=()=>categoryRows.insertAdjacentHTML('beforeend',categorySettingRow());
  categoryRows.onclick=e=>{if(e.target.closest('.remove-category'))e.target.closest('.category-setting-row').remove();};
  $('#settingsForm').onsubmit=async e=>{
    e.preventDefault();const f=Object.fromEntries(new FormData(e.target));
    f.dailyQuotaLiters=Number(f.dailyQuotaLiters);f.intervalMinutes=Number(f.intervalMinutes);
    f.serviceDays=f.serviceDays.split(',').map(Number).filter(n=>n>=0&&n<=6);
    f.vehicleCategories=[...categoryRows.querySelectorAll('.category-setting-row')].map(row=>({name:row.querySelector('.category-name').value.trim(),liters:Number(row.querySelector('.category-liters').value)}));
    f.queueGpsBounds={minLat:Number(f.gpsMinLat),maxLat:Number(f.gpsMaxLat),minLng:Number(f.gpsMinLng),maxLng:Number(f.gpsMaxLng)};
    delete f.gpsMinLat;delete f.gpsMaxLat;delete f.gpsMinLng;delete f.gpsMaxLng;
    try{await api('saveSettings',{settings:f});toast('Pengaturan kuota disimpan');await settingsPage(root);}catch(x){toast(x.message);}
  };
}
async function reportsPage(root){root.innerHTML=`<div class="panel"><div class="panel-head"><div><h3>Laporan pengisian BBM</h3><p class="sub">Rekap berdasarkan rentang tanggal</p></div></div><div class="toolbar"><input id="fromDate" type="date"><input id="toDate" type="date"><button class="btn primary small" id="runReport">Tampilkan laporan</button><button class="btn secondary small" id="exportReport">Ekspor CSV</button></div><div id="reportResult" class="empty">Pilih tanggal untuk menampilkan laporan.</div></div>`;const run=async()=>{const d=await api('report',{from:$('#fromDate').value,to:$('#toDate').value});$('#reportResult').innerHTML=`<div class="grid">${stat('Total antrean',d.total)}${stat('Selesai',d.completed)}${stat('Dibatalkan',d.cancelled)}${stat('Tingkat selesai',d.completionRate+'%')}</div><div class="split"><div class="panel"><h3>Antrean per kategori</h3><div class="bar-list">${Object.entries(d.byCategory).map(([k,v])=>`<div class="bar-row"><span>${esc(k)}</span><div class="bar-track"><div class="bar-fill" style="width:${d.total?v/d.total*100:0}%"></div></div><b>${v}</b></div>`).join('')||'Belum ada data'}</div></div><div class="panel"><h3>Rincian transaksi</h3>${table(d.records,['date','ticketNo','plate','fuelType','status'])}</div></div>`};$('#runReport').onclick=run;$('#exportReport').onclick=async()=>{try{const d=await api('exportCsv',{from:$('#fromDate').value,to:$('#toDate').value});const blob=new Blob([d.data],{type:'text/csv;charset=utf-8'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='laporan-antrian.csv';a.click();URL.revokeObjectURL(a.href)}catch(e){toast(e.message)}};}
async function auditPage(root){const d=await api('audit');root.innerHTML=`<div class="panel"><div class="panel-head"><div><h3>Audit trail</h3><p class="sub">Aktivitas pengguna dan perubahan data</p></div></div>${table(d,['createdAt','actorName','action','entity','detail'])}</div>`;}
(async()=>{if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});if(token){try{me=await api('me');showApp()}catch(e){sessionStorage.removeItem('bbm_token');token='';showAuth()}}else{showAuth();if(location.hash==='#register')$('#showRegister').click()}})();
