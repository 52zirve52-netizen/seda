import {
  AttendanceStatus,
  BilgeBtLessonTopic,
  Classroom,
  ClassroomAppState,
  ParentNotification,
  SelfCheckMood,
  Student,
} from '../types';
import { BILGEBT_CURRICULUM, RUBRIC_LEVEL_META } from '../data/bilgebtCurriculum';

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatAttendanceLabel(status: AttendanceStatus): string {
  switch (status) {
    case 'present':
      return 'Katıldı';
    case 'late':
      return 'Geç Katıldı';
    case 'excused':
      return 'İzinli / Raporlu';
    case 'absent':
      return 'Katılmadı';
  }
}

export function formatSelfCheckLabel(mood: SelfCheckMood): string {
  switch (mood) {
    case 'understood':
      return 'Konuyu Tam Anladım';
    case 'partial':
      return 'Kısmen Anladım';
    case 'needs_help':
      return 'Tekrar / Destek İstiyorum';
  }
}

export function buildWhatsAppMessage(
  student: Student,
  classroom: Classroom,
  topic: BilgeBtLessonTopic,
  notif: ParentNotification,
  portalUrl: string
): string {
  const avg = notif.averageRubric.toFixed(1);
  return [
    `Sayın ${student.parentName},`,
    `${classroom.name} sınıfı öğrencimiz ${student.fullName} için ${notif.date} tarihli Bilişim Teknolojileri ve Yazılım dersi özeti:`,
    `• Yoklama: ${formatAttendanceLabel(notif.attendanceStatus)} (${notif.lessonHour})`,
    `• BilgeBT / TYMM Konusu: ${topic.title} (${topic.tymmCode})`,
    `• Ders Sonu Gözlem Ortalaması: ${avg} / 4.0`,
    `• Öğrenci Öz-Değerlendirmesi: ${formatSelfCheckLabel(notif.selfCheck)}`,
    notif.teacherNote ? `• Öğretmen Notu: ${notif.teacherNote}` : '',
    `• Evde Veli Katılım Görevi: ${notif.parentHomeTask}`,
    `Veli Portalı Erişim Kodunuz: ${student.accessCode}`,
    `Geri bildirim vermek ve onaylamak için: ${portalUrl}?veli=${encodeURIComponent(student.accessCode)}`,
    `— Seda Öğretmen (BilgeTYMM)`,
  ]
    .filter(Boolean)
    .join('\n');
}

function triggerHtmlDownload(filename: string, htmlContent: string): void {
  const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadParentReportHtml(
  student: Student,
  classroom: Classroom,
  topic: BilgeBtLessonTopic,
  notif: ParentNotification
): void {
  const conceptLabel = RUBRIC_LEVEL_META[notif.conceptScore].label;
  const practiceLabel = RUBRIC_LEVEL_META[notif.practiceScore].label;
  const ethicsLabel = RUBRIC_LEVEL_META[notif.ethicsCollabScore].label;

  const html = `<!doctype html>
<html lang="tr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(student.fullName)} — TYMM Ders Sonu Veli Bilgilendirme Karnesi</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #f8fafc; color: #0f172a; margin: 0; padding: 32px 16px; }
    .card { max-width: 760px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 32px; }
    .meta { font-size: 13px; color: #475569; margin-bottom: 12px; }
    h1 { font-size: 24px; margin: 0 0 6px; color: #0f172a; }
    h2 { font-size: 16px; margin: 24px 0 10px; color: #1e293b; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-top: 12px; }
    .box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; }
    .box-label { font-size: 12px; color: #64748b; }
    .box-val { font-size: 16px; font-weight: 600; margin-top: 4px; color: #0f172a; }
    .note { background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 8px; padding: 14px; margin-top: 12px; font-size: 14px; line-height: 1.6; }
    .footer { margin-top: 28px; font-size: 12px; color: #64748b; display: flex; justify-content: space-between; border-top: 1px solid #e2e8f0; padding-top: 14px; }
    @media print { body { background: #fff; padding: 0; } .card { border: none; } }
  </style>
</head>
<body>
  <div class="card">
    <div class="meta">BilgeTYMM · Türkiye Yüzyılı Maarif Modeli · ${escapeHtml(classroom.name)} · ${escapeHtml(notif.date)}</div>
    <h1>${escapeHtml(student.fullName)} (${escapeHtml(student.schoolNumber)})</h1>
    <div class="meta">Veli: ${escapeHtml(student.parentName)} (${escapeHtml(student.parentRelation)}) · Veli Erişim Kodu: <strong>${escapeHtml(student.accessCode)}</strong></div>

    <h2>İşlenen BilgeBT / TYMM Ders İçeriği</h2>
    <p style="font-size:15px; margin:8px 0;"><strong>${escapeHtml(topic.title)}</strong> (${escapeHtml(topic.tymmCode)})</p>
    <p style="font-size:14px; color:#475569; margin:0;">${escapeHtml(topic.tymmOutcome)}</p>

    <h2>Yoklama ve TYMM Dereceli Gözlem Ölçeği</h2>
    <div class="grid">
      <div class="box">
        <div class="box-label">Yoklama Durumu</div>
        <div class="box-val">${escapeHtml(formatAttendanceLabel(notif.attendanceStatus))}</div>
      </div>
      <div class="box">
        <div class="box-label">Kavramsal Anlama</div>
        <div class="box-val">${notif.conceptScore}/4 · ${escapeHtml(conceptLabel)}</div>
      </div>
      <div class="box">
        <div class="box-label">Uygulama &amp; Kodlama</div>
        <div class="box-val">${notif.practiceScore}/4 · ${escapeHtml(practiceLabel)}</div>
      </div>
      <div class="box">
        <div class="box-label">Etik &amp; İşbirliği</div>
        <div class="box-val">${notif.ethicsCollabScore}/4 · ${escapeHtml(ethicsLabel)}</div>
      </div>
      <div class="box">
        <div class="box-label">Öğrenci Öz-Değerlendirmesi</div>
        <div class="box-val">${escapeHtml(formatSelfCheckLabel(notif.selfCheck))}</div>
      </div>
      <div class="box">
        <div class="box-label">Kazanılan Rozetler</div>
        <div class="box-val" style="font-size:13px;">${notif.badges.length ? escapeHtml(notif.badges.join(', ')) : 'Katılım'}</div>
      </div>
    </div>

    <h2>Öğretmen Geri Bildirimi</h2>
    <div class="note">${escapeHtml(notif.teacherNote || 'Derse katılım ve öğrenme süreci olumlu ilerlemektedir.')}</div>

    <h2>Veliyi Sürece Katan Ev Etkinliği</h2>
    <div class="note" style="background:#f0fdf4; border-color:#bbf7d0;">${escapeHtml(notif.parentHomeTask)}</div>

    <div class="footer">
      <span>Seda Öğretmen · Bilişim Teknolojileri ve Yazılım</span>
      <span>Kaynak Müfredat: bilgebt.com · TYMM</span>
    </div>
  </div>
</body>
</html>`;

  const safeName = student.fullName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  triggerHtmlDownload(`veli-raporu-${safeName}-${notif.date}.html`, html);
}

export function downloadStandaloneAppHtml(state: ClassroomAppState): void {
  const embeddedState = JSON.stringify(state).replace(/</g, '\\u003c');
  const embeddedCurriculum = JSON.stringify(BILGEBT_CURRICULUM).replace(/</g, '\\u003c');

  const standaloneHtml = `<!doctype html>
<html lang="tr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>BilgeTYMM — Tek Dosya HTML Sınıf, Yoklama ve Veli Katılım Uygulaması</title>
  <style>
    :root { --bg:#f8fafc; --card:#ffffff; --border:#e2e8f0; --text:#0f172a; --muted:#475569; --accent:#1d4ed8; --accent-hover:#1e40af; }
    * { box-sizing: border-box; }
    body { margin:0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background:var(--bg); color:var(--text); }
    header { background:#fff; border-bottom:1px solid var(--border); padding:14px 24px; display:flex; align-items:center; justify-content:space-between; gap:16px; flex-wrap:wrap; }
    .brand { font-weight:700; font-size:18px; letter-spacing:-0.02em; }
    nav { display:flex; gap:18px; flex-wrap:wrap; }
    nav button { background:none; border:none; font-size:14px; font-weight:500; color:var(--muted); cursor:pointer; padding:6px 2px; border-bottom:2px solid transparent; }
    nav button.active { color:var(--accent); border-bottom-color:var(--accent); }
    .btn { background:var(--accent); color:#fff; border:none; border-radius:8px; padding:9px 16px; font-size:13px; font-weight:600; cursor:pointer; }
    .btn:hover { background:var(--accent-hover); }
    .btn-ghost { background:#fff; color:var(--text); border:1px solid var(--border); }
    .btn-ghost:hover { background:#f1f5f9; }
    .container { max-width:1180px; margin:24px auto; padding:0 16px; }
    .card { background:var(--card); border:1px solid var(--border); border-radius:12px; padding:22px; margin-bottom:20px; }
    .grid { display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:14px; }
    table { width:100%; border-collapse:collapse; font-size:14px; }
    th, td { text-align:left; padding:10px 12px; border-bottom:1px solid var(--border); }
    th { font-size:12px; color:var(--muted); font-weight:600; }
    input, select, textarea { width:100%; padding:9px 12px; border:1px solid var(--border); border-radius:8px; font-size:14px; font-family:inherit; }
    .status-group { display:flex; gap:6px; flex-wrap:wrap; }
    .status-btn { padding:6px 10px; border-radius:6px; border:1px solid var(--border); background:#fff; cursor:pointer; font-size:12px; font-weight:500; }
    .status-btn.active-present { background:#ecfdf5; border-color:#6ee7b7; color:#047857; }
    .status-btn.active-late { background:#fffbeb; border-color:#fcd34d; color:#b45309; }
    .status-btn.active-excused { background:#eff6ff; border-color:#93c5fd; color:#1d4ed8; }
    .status-btn.active-absent { background:#fef2f2; border-color:#fca5a5; color:#b91c1c; }
    .hidden { display:none !important; }
    .meta-line { font-size:13px; color:var(--muted); }
    .login-wrap { max-width:440px; margin:64px auto; }
  </style>
</head>
<body>
  <div id="authView" class="container login-wrap">
    <div class="card">
      <div class="meta-line">BilgeBT · TYMM Çevrimdışı HTML Sürümü</div>
      <h1 style="margin:6px 0 12px; font-size:22px;">BilgeTYMM Öğretmen Girişi</h1>
      <p id="authSubtitle" class="meta-line" style="margin-bottom:16px;"></p>
      <div style="margin-bottom:12px;">
        <label style="display:block; font-size:13px; font-weight:600; margin-bottom:4px;">Kullanıcı Adı</label>
        <input id="loginUser" value="Seda_DRKY" />
      </div>
      <div style="margin-bottom:16px;">
        <label style="display:block; font-size:13px; font-weight:600; margin-bottom:4px;">Şifre</label>
        <input id="loginPass" type="password" placeholder="Şifrenizi girin" />
      </div>
      <button id="loginSubmit" class="btn" style="width:100%;">Giriş Yap</button>
      <p id="authError" style="color:#dc2626; font-size:13px; margin-top:10px;"></p>
    </div>
  </div>

  <div id="appView" class="hidden">
    <header>
      <div class="brand">BilgeTYMM</div>
      <nav id="mainNav">
        <button data-tab="attendance" class="active">Yoklama</button>
        <button data-tab="curriculum">BilgeBT Müfredatı</button>
        <button data-tab="feedback">Ders Sonu Feedback</button>
        <button data-tab="parents">Veli Bilgilendirme</button>
      </nav>
      <button id="logoutBtn" class="btn btn-ghost">Çıkış Yap</button>
    </header>

    <div class="container">
      <div class="card">
        <div class="grid">
          <div>
            <label style="font-size:12px; font-weight:600; color:var(--muted);">Sınıf Seçimi</label>
            <select id="classSelect"></select>
          </div>
          <div>
            <label style="font-size:12px; font-weight:600; color:var(--muted);">Tarih</label>
            <input id="dateInput" type="date" />
          </div>
          <div>
            <label style="font-size:12px; font-weight:600; color:var(--muted);">BilgeBT / TYMM Konusu</label>
            <select id="topicSelect"></select>
          </div>
        </div>
      </div>

      <section id="tab-attendance" class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px; flex-wrap:wrap; gap:10px;">
          <div>
            <h2 style="margin:0; font-size:18px;">Günlük Ders Yoklaması</h2>
            <div id="attendanceStats" class="meta-line"></div>
          </div>
          <button id="markAllPresentBtn" class="btn btn-ghost">Tümünü Katıldı İşaretle</button>
        </div>
        <table>
          <thead>
            <tr><th>No</th><th>Öğrenci</th><th>Veli</th><th>Yoklama Durumu</th></tr>
          </thead>
          <tbody id="attendanceBody"></tbody>
        </table>
      </section>

      <section id="tab-curriculum" class="card hidden">
        <h2 style="margin-top:0; font-size:18px;">BilgeBT (bilgebt.com) TYMM Ders İçeriği</h2>
        <div id="curriculumDetail"></div>
      </section>

      <section id="tab-feedback" class="card hidden">
        <h2 style="margin-top:0; font-size:18px;">Ders Sonu Öğrenci Feedback &amp; TYMM Gözlem Ölçeği</h2>
        <div style="margin-bottom:14px;">
          <label style="font-size:12px; font-weight:600; color:var(--muted);">Öğrenci Seçin</label>
          <select id="feedbackStudentSelect"></select>
        </div>
        <div class="grid" style="margin-bottom:12px;">
          <div>
            <label style="font-size:12px; font-weight:600;">Kavramsal Anlama (1-4)</label>
            <select id="fbConcept"><option value="4">4 · İleri Düzey</option><option value="3" selected>3 · Yetkin</option><option value="2">2 · Gelişmekte</option><option value="1">1 · Başlangıç</option></select>
          </div>
          <div>
            <label style="font-size:12px; font-weight:600;">Uygulama &amp; Kodlama (1-4)</label>
            <select id="fbPractice"><option value="4">4 · İleri Düzey</option><option value="3" selected>3 · Yetkin</option><option value="2">2 · Gelişmekte</option><option value="1">1 · Başlangıç</option></select>
          </div>
          <div>
            <label style="font-size:12px; font-weight:600;">Etik &amp; İşbirliği (1-4)</label>
            <select id="fbEthics"><option value="4">4 · İleri Düzey</option><option value="3" selected>3 · Yetkin</option><option value="2">2 · Gelişmekte</option><option value="1">1 · Başlangıç</option></select>
          </div>
          <div>
            <label style="font-size:12px; font-weight:600;">Öğrenci Öz-Değerlendirmesi</label>
            <select id="fbSelf"><option value="understood">Konuyu Tam Anladım</option><option value="partial">Kısmen Anladım</option><option value="needs_help">Destek İstiyorum</option></select>
          </div>
        </div>
        <div style="margin-bottom:12px;">
          <label style="font-size:12px; font-weight:600;">Öğretmen Notu</label>
          <textarea id="fbNote" rows="3" placeholder="Öğrencinin ders içi performansı ve öneriler..."></textarea>
        </div>
        <button id="saveFeedbackBtn" class="btn">Feedback Kaydet</button>
        <span id="fbSavedMsg" class="meta-line" style="margin-left:10px;"></span>
      </section>

      <section id="tab-parents" class="card hidden">
        <h2 style="margin-top:0; font-size:18px;">Veli Bilgilendirme Mesaj Oluşturucu</h2>
        <p class="meta-line">Her öğrenci için WhatsApp / SMS uyumlu veli bilgilendirme özetini tek tıkla kopyalayın.</p>
        <div id="parentDispatchList"></div>
      </section>
    </div>
  </div>

  <script>
    const STORAGE_KEY = 'bilgetymm_standalone_v1';
    const AUTH_HASH_KEY = 'bilgetymm_standalone_auth_v1';
    const CURRICULUM = ${embeddedCurriculum};
    const INITIAL_STATE = ${embeddedState};

    let state = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null') || INITIAL_STATE;
    let activeClassId = state.classes[0]?.id || '';
    let activeDate = new Date().toISOString().slice(0, 10);
    let activeTopicId = CURRICULUM[0].id;

    function esc(str) {
      return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    async function sha256Hex(text) {
      const data = new TextEncoder().encode(text);
      const digest = await crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
    }

    function saveState() {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }

    function getAuthRecord() {
      try { return JSON.parse(localStorage.getItem(AUTH_HASH_KEY) || 'null'); } catch { return null; }
    }

    function refreshAuthSubtitle() {
      const rec = getAuthRecord();
      document.getElementById('authSubtitle').textContent = rec
        ? 'Kayıtlı öğretmen hesabınızla oturum açın.'
        : 'İlk kullanımda kullanıcı adı (Seda_DRKY) ve belirleyeceğiniz şifre tarayıcınızda SHA-256 özeti ile tanımlanır.';
    }

    document.getElementById('loginSubmit').addEventListener('click', async () => {
      const u = document.getElementById('loginUser').value.trim();
      const p = document.getElementById('loginPass').value;
      const err = document.getElementById('authError');
      err.textContent = '';
      if (u !== 'Seda_DRKY') { err.textContent = 'Kullanıcı adı Seda_DRKY olmalıdır.'; return; }
      if (!p || p.length < 6) { err.textContent = 'Şifre en az 6 karakter olmalıdır.'; return; }
      const hash = await sha256Hex(u + ':' + p);
      const existing = getAuthRecord();
      if (!existing) {
        localStorage.setItem(AUTH_HASH_KEY, JSON.stringify({ username: u, hash }));
      } else if (existing.hash !== hash) {
        err.textContent = 'Şifre hatalı.';
        return;
      }
      document.getElementById('authView').classList.add('hidden');
      document.getElementById('appView').classList.remove('hidden');
      renderAll();
    });

    document.getElementById('logoutBtn').addEventListener('click', () => {
      document.getElementById('appView').classList.add('hidden');
      document.getElementById('authView').classList.remove('hidden');
      document.getElementById('loginPass').value = '';
      refreshAuthSubtitle();
    });

    function getCurrentSession() {
      const id = 'ses-' + activeClassId + '-' + activeDate;
      let ses = state.sessions.find(s => s.id === id);
      if (!ses) {
        ses = { id, classId: activeClassId, date: activeDate, lessonHour: '1-2. Ders', topicId: activeTopicId, attendance: {}, feedbacks: {}, quizResponses: { correctCount:0, totalParticipants:0, selectedSummary:'' }, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
        state.sessions.unshift(ses);
        saveState();
      }
      return ses;
    }

    function renderAll() {
      const classSel = document.getElementById('classSelect');
      classSel.innerHTML = state.classes.map(c => '<option value="' + esc(c.id) + '">' + esc(c.name) + ' (' + esc(c.grade) + '. Sınıf)</option>').join('');
      classSel.value = activeClassId;

      document.getElementById('dateInput').value = activeDate;
      const cls = state.classes.find(c => c.id === activeClassId) || state.classes[0];
      const filteredTopics = CURRICULUM.filter(t => t.grade === cls.grade);
      if (!filteredTopics.some(t => t.id === activeTopicId)) activeTopicId = filteredTopics[0].id;
      const topicSel = document.getElementById('topicSelect');
      topicSel.innerHTML = filteredTopics.map(t => '<option value="' + esc(t.id) + '">' + esc(t.weekRange) + ' · ' + esc(t.title) + '</option>').join('');
      topicSel.value = activeTopicId;

      renderAttendance();
      renderCurriculum();
      renderFeedbackForm();
      renderParents();
    }

    function renderAttendance() {
      const cls = state.classes.find(c => c.id === activeClassId);
      const ses = getCurrentSession();
      const body = document.getElementById('attendanceBody');
      const labels = { present:'Katıldı', late:'Geç', excused:'İzinli', absent:'Yok' };
      let presentCount = 0;
      body.innerHTML = cls.students.map(st => {
        const cur = (ses.attendance[st.id] && ses.attendance[st.id].status) || 'present';
        if (cur === 'present' || cur === 'late') presentCount++;
        return '<tr><td>' + esc(st.schoolNumber) + '</td><td><strong>' + esc(st.fullName) + '</strong></td><td>' + esc(st.parentName) + '</td><td><div class="status-group">' +
          ['present','late','excused','absent'].map(k => '<button class="status-btn ' + (cur===k?'active-'+k:'') + '" onclick="setAtt(\\'' + esc(st.id) + '\\',\\'' + k + '\\')">' + labels[k] + '</button>').join('') +
          '</div></td></tr>';
      }).join('');
      document.getElementById('attendanceStats').textContent = 'Mevcut: ' + presentCount + ' / ' + cls.students.length + ' öğrenci';
    }

    window.setAtt = function(studentId, status) {
      const ses = getCurrentSession();
      ses.attendance[studentId] = { status, updatedAt: new Date().toISOString() };
      saveState();
      renderAttendance();
      renderParents();
    };

    document.getElementById('markAllPresentBtn').addEventListener('click', () => {
      const cls = state.classes.find(c => c.id === activeClassId);
      const ses = getCurrentSession();
      cls.students.forEach(s => { ses.attendance[s.id] = { status: 'present', updatedAt: new Date().toISOString() }; });
      saveState();
      renderAttendance();
    });

    function renderCurriculum() {
      const topic = CURRICULUM.find(t => t.id === activeTopicId) || CURRICULUM[0];
      document.getElementById('curriculumDetail').innerHTML =
        '<p class="meta-line">' + esc(topic.themeTitle) + ' · ' + esc(topic.tymmCode) + '</p>' +
        '<h3 style="margin:6px 0;">' + esc(topic.title) + '</h3>' +
        '<p>' + esc(topic.tymmOutcome) + '</p>' +
        '<p><strong>Veli Ev Etkinliği:</strong> ' + esc(topic.parentHomeTask) + '</p>' +
        '<p><a href="https://bilgebt.com/" target="_blank" rel="noopener noreferrer">BilgeBT Kaynaklarına Git (bilgebt.com)</a></p>';
    }

    function renderFeedbackForm() {
      const cls = state.classes.find(c => c.id === activeClassId);
      const sel = document.getElementById('feedbackStudentSelect');
      sel.innerHTML = cls.students.map(s => '<option value="' + esc(s.id) + '">' + esc(s.schoolNumber) + ' · ' + esc(s.fullName) + '</option>').join('');
    }

    document.getElementById('saveFeedbackBtn').addEventListener('click', () => {
      const studentId = document.getElementById('feedbackStudentSelect').value;
      const ses = getCurrentSession();
      ses.feedbacks[studentId] = {
        studentId,
        conceptScore: Number(document.getElementById('fbConcept').value),
        practiceScore: Number(document.getElementById('fbPractice').value),
        ethicsCollabScore: Number(document.getElementById('fbEthics').value),
        selfCheck: document.getElementById('fbSelf').value,
        badges: [],
        teacherNote: document.getElementById('fbNote').value,
        parentTip: '',
        updatedAt: new Date().toISOString()
      };
      saveState();
      document.getElementById('fbSavedMsg').textContent = 'Kaydedildi.';
      renderParents();
    });

    function renderParents() {
      const cls = state.classes.find(c => c.id === activeClassId);
      const ses = getCurrentSession();
      const topic = CURRICULUM.find(t => t.id === activeTopicId) || CURRICULUM[0];
      const box = document.getElementById('parentDispatchList');
      box.innerHTML = cls.students.map(s => {
        const fb = ses.feedbacks[s.id];
        const att = (ses.attendance[s.id] && ses.attendance[s.id].status) || 'present';
        const msg = 'Sayın ' + s.parentName + ', ' + cls.name + ' sınıfı öğrencimiz ' + s.fullName + ' için ' + activeDate + ' tarihli Bilişim Teknolojileri dersi özeti:\\n• Yoklama: ' + att + '\\n• Konu: ' + topic.title + ' (' + topic.tymmCode + ')\\n• Öğretmen Notu: ' + (fb ? fb.teacherNote : 'Derse katılım sağladı.') + '\\n• Ev Etkinliği: ' + topic.parentHomeTask;
        return '<div style="border:1px solid var(--border); border-radius:8px; padding:14px; margin-bottom:10px;">' +
          '<strong>' + esc(s.fullName) + '</strong> — Veli: ' + esc(s.parentName) + ' (' + esc(s.accessCode) + ')<br>' +
          '<textarea rows="3" readonly style="margin-top:8px; font-size:12px;">' + esc(msg) + '</textarea></div>';
      }).join('');
    }

    document.getElementById('classSelect').addEventListener('change', (e) => { activeClassId = e.target.value; renderAll(); });
    document.getElementById('dateInput').addEventListener('change', (e) => { activeDate = e.target.value; renderAll(); });
    document.getElementById('topicSelect').addEventListener('change', (e) => { activeTopicId = e.target.value; renderAll(); });

    document.querySelectorAll('#mainNav button').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#mainNav button').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const tab = btn.dataset.tab;
        ['attendance','curriculum','feedback','parents'].forEach(t => {
          document.getElementById('tab-' + t).classList.toggle('hidden', t !== tab);
        });
      });
    });

    refreshAuthSubtitle();
  </script>
</body>
</html>`;

  triggerHtmlDownload('BilgeTYMM_Seda_DRKY_Tek_Dosya.html', standaloneHtml);
}
