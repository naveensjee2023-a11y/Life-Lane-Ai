/* ============================================================
   LifeLane AI — application shell, state & interactions
   Prototype only. All GPS, signals and hospital data are simulated.
   ============================================================ */
(function () {
  'use strict';

  const $ = (s, c) => (c || document).querySelector(s);
  const $$ = (s, c) => Array.prototype.slice.call((c || document).querySelectorAll(s));
  const icon = LLUI.icon;

  /* ---------------- storage & state ---------------- */
  const store = {
    get(k, d) { try { const v = localStorage.getItem('ll_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('ll_' + k, JSON.stringify(v)); } catch (e) {} },
    del(k) { try { localStorage.removeItem('ll_' + k); } catch (e) {} }
  };

  const MODULES = {
    ambulance: { label: 'Ambulance Dashboard', href: 'ambulance.html', icon: 'ambulance' },
    start: { label: 'Start Emergency', href: 'start-emergency.html', icon: 'siren' },
    route: { label: 'AI Route & Traffic', href: 'route.html', icon: 'route' },
    traffic: { label: 'Traffic Control', href: 'traffic.html', icon: 'traffic' },
    hospital: { label: 'Hospital Command', href: 'hospital.html', icon: 'hospital' },
    notifications: { label: 'Notification Center', href: 'notifications.html', icon: 'bell' },
    timeline: { label: 'Emergency Timeline', href: 'timeline.html', icon: 'activity' },
    doctor: { label: 'Doctor Console', href: 'doctor.html', icon: 'stethoscope' },
    nurse: { label: 'Nurse Station', href: 'nurse.html', icon: 'nurse' },
    admin: { label: 'Admin Overview', href: 'admin.html', icon: 'dashboard' },
    resources: { label: 'Resource Management', href: 'resources.html', icon: 'layers' },
    history: { label: 'Emergency History', href: 'history.html', icon: 'file' },
    analytics: { label: 'AI Analytics', href: 'analytics.html', icon: 'sparkles' }
  };

  const NAV_GROUPS = [
    { label: 'Field Operations', items: ['ambulance', 'start', 'route'] },
    { label: 'Command & Coordination', items: ['traffic', 'hospital', 'notifications', 'timeline'] },
    { label: 'Clinical Response', items: ['doctor', 'nurse'] },
    { label: 'System Management', items: ['admin', 'resources', 'history', 'analytics'] }
  ];

  const ROLE_MODULES = {
    ambulance: ['ambulance', 'start', 'route', 'timeline', 'notifications'],
    traffic: ['traffic', 'route', 'timeline', 'notifications'],
    hospital: ['hospital', 'resources', 'history', 'timeline', 'notifications'],
    doctor: ['doctor', 'hospital', 'timeline', 'notifications'],
    nurse: ['nurse', 'hospital', 'timeline', 'notifications'],
    admin: ['ambulance', 'start', 'route', 'traffic', 'hospital', 'notifications', 'timeline', 'doctor', 'nurse', 'admin', 'resources', 'history', 'analytics']
  };

  const ROLE_META = {
    ambulance: { name: 'Suresh M.', title: 'Ambulance Driver', unit: 'AMB-104 · Unit 12', short: 'SM' },
    traffic: { name: 'Insp. Ramesh K.', title: 'Traffic Control Officer', unit: 'Chennai Traffic HQ', short: 'RK' },
    hospital: { name: 'Dr. Meera N.', title: 'Hospital Administrator', unit: 'Apollo Hospital', short: 'MN' },
    doctor: { name: 'Dr. Arjun', title: 'Cardiologist', unit: 'Apollo · Cardiology', short: 'DA' },
    nurse: { name: 'Priya S.', title: 'Emergency Nurse', unit: 'ER · Cardiac Bay 2', short: 'PS' },
    admin: { name: 'Naveen K.', title: 'System Administrator', unit: 'LifeLane Command', short: 'NK' }
  };

  const ALL_MODULES = Object.keys(MODULES);

  function defaultTrip() {
    const p = LL_DATA.patient;
    return {
      active: true, paused: false, completed: false,
      patient: {
        name: p.name, age: p.age, gender: p.gender, blood: p.blood,
        emergency: p.emergency, priority: p.priority, symptoms: p.symptoms, notes: p.notes
      },
      hospital: 'Apollo Hospital',
      etaSeconds: 840
    };
  }

  let trip = store.get('trip', null) || defaultTrip();
  if (!trip.patient) trip.patient = defaultTrip().patient;
  function saveTrip() { store.set('trip', trip); }

  function getRole() {
    const stored = store.get('role', null);
    if (stored && ROLE_META[stored]) return stored;
    const bodyRole = document.body.dataset.role;
    return ROLE_META[bodyRole] ? bodyRole : 'admin';
  }

  function setText(selector, value) {
    $$(selector).forEach(function (el) { el.textContent = value; });
  }

  /* ---------------- toasts & modals ---------------- */
  function ensureStack() {
    let el = $('#toastStack');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toastStack';
      el.className = 'toast-stack';
      document.body.appendChild(el);
    }
    return el;
  }

  function toast(title, msg, tone) {
    const stack = ensureStack();
    const t = tone || 'info';
    const el = document.createElement('div');
    el.className = 'toast ' + t;
    const ic = t === 'success' ? 'checkCircle' : (t === 'danger' || t === 'warn') ? 'alert' : 'info';
    el.innerHTML =
      '<div class="toast-ico">' + icon(ic) + '</div>' +
      '<div class="toast-body"><strong>' + title + '</strong>' + (msg ? '<span>' + msg + '</span>' : '') + '</div>' +
      '<button class="toast-close" aria-label="Dismiss">' + icon('x') + '</button>';
    el.querySelector('.toast-close').addEventListener('click', function () { el.remove(); });
    stack.appendChild(el);
    setTimeout(function () {
      el.classList.add('out');
      setTimeout(function () { el.remove(); }, 240);
    }, 4500);
  }

  let modalEsc = null;
  function closeModal() {
    const root = $('#modalRoot');
    if (root) root.innerHTML = '';
    if (modalEsc) { document.removeEventListener('keydown', modalEsc); modalEsc = null; }
  }

  function openModal(opts) {
    closeModal();
    let root = $('#modalRoot');
    if (!root) {
      root = document.createElement('div');
      root.id = 'modalRoot';
      document.body.appendChild(root);
    }
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    const tone = opts.tone || 'blue';
    let actions = '';
    (opts.actions || []).forEach(function (a, i) {
      actions += '<button class="btn ' + (a.className || 'btn-outline') + '" data-mact="' + i + '">' +
        (a.icon ? icon(a.icon) : '') + (a.label || 'OK') + '</button>';
    });
    wrap.innerHTML =
      '<div class="modal" role="dialog" aria-modal="true">' +
        '<div class="modal-hd">' +
          (opts.icon ? '<div class="modal-ico ' + (tone === 'blue' ? '' : tone) + '">' + icon(opts.icon) + '</div>' : '') +
          '<div style="min-width:0;flex:1"><div class="modal-title">' + (opts.title || '') + '</div>' +
          (opts.sub ? '<div class="modal-sub">' + opts.sub + '</div>' : '') + '</div>' +
          '<button class="modal-x" data-mclose aria-label="Close">' + icon('x') + '</button>' +
        '</div>' +
        (opts.body ? '<div class="modal-body">' + opts.body + '</div>' : '') +
        (actions ? '<div class="modal-actions">' + actions + '</div>' : '') +
      '</div>';
    root.appendChild(wrap);

    wrap.addEventListener('click', function (e) {
      if (e.target === wrap || e.target.closest('[data-mclose]')) closeModal();
    });
    (opts.actions || []).forEach(function (a, i) {
      const btn = wrap.querySelector('[data-mact="' + i + '"]');
      if (!btn) return;
      btn.addEventListener('click', function () {
        if (a.onClick) a.onClick();
        if (a.close !== false) closeModal();
      });
    });
    modalEsc = function (e) { if (e.key === 'Escape') closeModal(); };
    document.addEventListener('keydown', modalEsc);
    return wrap;
  }

  /* ---------------- shell ---------------- */
  function unreadIds() {
    const saved = store.get('read_notifs', null);
    if (saved) return saved;
    return LL_DATA.notifications.filter(function (n) { return n.read; }).map(function (n) { return n.id; });
  }
  function unreadCount() {
    return LL_DATA.notifications.filter(function (n) { return unreadIds().indexOf(n.id) === -1; }).length;
  }
  function updateUnreadBadges() {
    const n = unreadCount();
    $$('[data-unread]').forEach(function (el) {
      el.textContent = n;
      el.style.display = n ? '' : 'none';
    });
    $$('[data-notif-nav-badge]').forEach(function (el) {
      if (n) { el.textContent = n; el.style.display = ''; } else { el.style.display = 'none'; }
    });
  }

  function navHTML(role, page) {
    const showAll = !!store.get('show_all', false);
    const allowed = showAll ? ALL_MODULES : (ROLE_MODULES[role] || ALL_MODULES);
    let html = '';
    NAV_GROUPS.forEach(function (g) {
      const items = g.items.filter(function (k) { return allowed.indexOf(k) !== -1; });
      if (!items.length) return;
      html += '<div class="nav-label">' + g.label + '</div>';
      items.forEach(function (k) {
        const m = MODULES[k];
        const active = k === page ? ' active' : '';
        const badge = k === 'notifications' && unreadCount() > 0
          ? '<span class="nav-badge" data-notif-nav-badge>' + unreadCount() + '</span>' : '';
        html += '<a class="nav-item' + active + '" href="' + m.href + '" title="' + m.label + '">' +
          icon(m.icon) + '<span class="nav-text">' + m.label + '</span>' + badge + '</a>';
      });
    });
    return html;
  }

  function sidebarHTML(role, page) {
    const meta = ROLE_META[role];
    const showAll = !!store.get('show_all', false);
    return '<div class="brand">' +
        '<div class="brand-mark">' + icon('activity') + '</div>' +
        '<div class="brand-text"><strong>LifeLane <em>AI</em></strong><small>Emergency Response Grid</small></div>' +
      '</div>' +
      '<div class="sidebar-role">' +
        '<span class="dot pulse"></span>' +
        '<div><small>Signed in as</small><strong>' + meta.title + '</strong></div>' +
        '<button class="role-swap" data-action="switch-role" title="Switch role">' + icon('refresh') + '</button>' +
      '</div>' +
      '<nav class="nav">' + navHTML(role, page) + '</nav>' +
      '<div class="sidebar-foot">' +
        '<div class="sys-pill"><span class="dot pulse"></span> All systems operational</div>' +
        '<button class="side-link" data-action="toggle-all" style="width:100%;justify-content:flex-start;padding:9px 6px;margin-top:2px">' +
          icon('layers') + '<span>' + (showAll ? 'Hide extra modules' : 'Show all modules') + '</span></button>' +
        '<div class="side-foot-links">' +
          '<button class="side-link" data-action="reset-demo">' + icon('refresh') + '<span>Reset demo</span></button>' +
          '<a class="side-link" href="index.html" data-action="logout">' + icon('logout') + '<span>Sign out</span></a>' +
        '</div>' +
      '</div>';
  }

  function topbarHTML(role, page) {
    const meta = ROLE_META[role];
    const m = MODULES[page];
    const crumb = m ? m.label : 'Overview';
    const active = trip.active && !trip.completed;
    return '<button class="icon-btn menu-btn" data-action="toggle-nav" aria-label="Open navigation">' + icon('menu') + '</button>' +
      '<div class="crumb"><span class="crumb-root">LifeLane AI</span><span class="sep">/</span><span class="crumb-current">' + crumb + '</span></div>' +
      '<div class="topbar-right">' +
        '<div class="global-search" title="Global search (prototype)">' + icon('search') + '<input id="globalSearch" placeholder="Search units, hospitals, IDs…" aria-label="Global search"></div>' +
        (active ? '<a class="active-trip-pill" href="ambulance.html"><span class="dot pulse"></span><span>1 Active Emergency</span></a>' : '') +
        '<div class="topbar-clock"><strong data-clock>--:--:--</strong><span data-date>—</span></div>' +
        '<a class="icon-btn" href="notifications.html" aria-label="Notifications">' + icon('bell') +
          '<span class="bell-count" data-unread style="' + (unreadCount() ? '' : 'display:none') + '">' + unreadCount() + '</span></a>' +
        '<button class="avatar" data-action="switch-role" title="' + meta.name + ' · ' + meta.title + '">' + meta.short + '</button>' +
      '</div>';
  }

  function injectShell() {
    const page = document.body.dataset.page;
    const role = getRole();
    const sidebar = $('#sidebar');
    const topbar = $('#topbar');
    if (sidebar) sidebar.innerHTML = sidebarHTML(role, page);
    if (topbar) topbar.innerHTML = topbarHTML(role, page);
  }

  function refreshSidebar() {
    const page = document.body.dataset.page;
    const sidebar = $('#sidebar');
    if (sidebar) sidebar.innerHTML = sidebarHTML(getRole(), page);
  }

  function initClock() {
    function tick() {
      const d = new Date();
      const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const date = d.toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' });
      $$('[data-clock]').forEach(function (el) { el.textContent = time; });
      $$('[data-date]').forEach(function (el) { el.textContent = date; });
    }
    tick();
    setInterval(tick, 1000);
  }

  /* ---------------- countdowns ---------------- */
  let countdowns = [];
  function fmtClock(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(s / 60);
    return String(m).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }
  function initCountdowns() {
    countdowns = [];
    $$('[data-eta]').forEach(function (el) {
      const secs = parseInt(el.dataset.eta, 10);
      if (isNaN(secs)) return;
      const c = { el: el, remaining: secs * 1000, paused: false };
      el.textContent = fmtClock(c.remaining);
      countdowns.push(c);
    });
    setInterval(function () {
      countdowns.forEach(function (c) {
        if (c.paused) return;
        if (c.remaining > 0) c.remaining = Math.max(0, c.remaining - 1000);
        c.el.textContent = c.remaining === 0 ? (c.el.dataset.zeroText || '00:00') : fmtClock(c.remaining);
      });
    }, 1000);
    if (document.body.dataset.page === 'ambulance' && trip.paused) setCountdownPaused(true);
  }
  function setCountdownPaused(paused) {
    countdowns.forEach(function (c) { c.paused = paused; });
  }

  /* ---------------- role modal ---------------- */
  function openRoleModal() {
    const current = getRole();
    let body = '<div class="modal-list">';
    LL_DATA.roles.forEach(function (r) {
      body += '<button class="modal-opt" data-action="choose-role" data-role="' + r.id + '" data-home="' + r.home + '">' +
        '<span class="ico-holder">' + icon(r.icon) + '</span>' +
        '<span><strong>' + r.label + (r.id === current ? ' · current' : '') + '</strong><span>' + r.email + '</span></span>' +
        '<span class="end">' + icon('chevronRight') + '</span></button>';
    });
    body += '</div>';
    body += '<div class="divider"></div>' +
      '<div class="note blue">' + icon('info') + 'Switching roles changes the navigation and default workspace. All demo data is shared.</div>';
    openModal({
      icon: 'shield',
      tone: 'blue',
      title: 'Switch demo role',
      sub: 'Explore LifeLane AI from each stakeholder perspective.',
      body: body,
      actions: [{ label: 'Cancel', className: 'btn-outline' }]
    });
  }

  function openChangeHospital() {
    const hospitals = [
      { name: 'Apollo Hospital', meta: 'Greams Road · 18.4 km · READY 92%', eta: '14 min' },
      { name: 'MIOT International', meta: 'Manapakkam · 22.1 km · READY 86%', eta: '18 min' },
      { name: 'Kauvery Hospital', meta: 'Alwarpet · 20.6 km · READY 95%', eta: '16 min' },
      { name: 'Fortis Malar', meta: 'Adyar · 24.8 km · BUSY 64%', eta: '21 min' }
    ];
    let body = '<div class="modal-list">';
    hospitals.forEach(function (h) {
      body += '<button class="modal-opt" data-action="pick-hospital" data-name="' + h.name + '">' +
        '<span class="ico-holder">' + icon('hospital') + '</span>' +
        '<span><strong>' + h.name + '</strong><span>' + h.meta + '</span></span>' +
        '<span class="end" style="font-size:10px;font-weight:700;color:#2563eb">' + h.eta + '</span></button>';
    });
    body += '</div><div class="mt-16 note amber">' + icon('alert') + 'Route, ETA and traffic clearances will be recalculated after changing destination.</div>';
    openModal({
      icon: 'hospital',
      tone: 'blue',
      title: 'Change destination hospital',
      sub: 'AI will re-route AMB-104 and notify the receiving facility.',
      body: body,
      actions: [{ label: 'Cancel', className: 'btn-outline' }]
    });
  }

  function endTripFlow() {
    openModal({
      icon: 'alert',
      tone: 'red',
      title: 'End this emergency trip?',
      sub: 'This will close EMG-2026-1042 and hand the patient record to the hospital.',
      body: '<div class="note red">' + icon('siren') + 'Live tracking, signal priority and hospital countdown timers will stop immediately.</div>',
      actions: [
        { label: 'Keep trip active', className: 'btn-outline' },
        {
          label: 'End trip', className: 'btn-danger', icon: 'check',
          onClick: function () {
            trip.completed = true;
            trip.active = false;
            saveTrip();
            toast('Emergency completed', 'Patient handed over at Apollo Hospital. Trip summary saved to history.', 'success');
            setTimeout(function () { location.href = 'timeline.html'; }, 900);
          }
        }
      ]
    });
  }

  function completeTrip(message) {
    trip.completed = true;
    trip.active = false;
    saveTrip();
    toast('Emergency completed', message || 'Patient handed over. Emergency record updated.', 'success');
  }

  /* ---------------- page helpers ---------------- */
  function hydratePatient() {
    const p = trip.patient;
    setText('[data-pt-name]', p.name);
    setText('[data-pt-meta]', p.age + ' yrs · ' + p.gender + ' · ' + p.blood + ' · ' + p.emergency);
    setText('[data-pt-age]', p.age + ' yrs');
    setText('[data-pt-gender]', p.gender);
    setText('[data-pt-blood]', p.blood);
    setText('[data-pt-emergency]', p.emergency);
    setText('[data-pt-priority]', p.priority);
    setText('[data-hospital]', trip.hospital);
  }

  function applyTripUI() {
    hydratePatient();
    const hero = $('.emergency-hero');
    if (!hero) return;
    const live = $('[data-hero-live]');
    if (trip.completed) {
      hero.classList.add('is-complete');
      hero.classList.remove('is-paused');
      if (live) live.innerHTML = '<span class="dot"></span> Emergency completed';
      const eta = $('[data-hero-eta]');
      if (eta) { eta.removeAttribute('data-eta'); eta.textContent = 'ARRIVED'; }
      setText('[data-trip-status]', 'PATIENT HANDED OVER');
      $$('[data-active-only]').forEach(function (el) { el.classList.add('hide'); });
      $$('[data-complete-only]').forEach(function (el) { el.classList.remove('hide'); });
    } else if (trip.paused) {
      hero.classList.add('is-paused');
      if (live) live.innerHTML = '<span class="dot"></span> Tracking paused';
      setText('[data-trip-status]', 'TRACKING PAUSED');
      const btn = $('[data-action="pause-tracking"]');
      if (btn) btn.innerHTML = icon('play') + '<span>Resume Tracking</span>';
    }
  }

  function initStartPage() {
    const form = $('#startEmergencyForm');
    if (!form) return;
    let severity = 'critical';
    $$('.sev-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        severity = btn.dataset.sev;
        $$('.sev-btn').forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        setText('[data-summary-severity]', severity.charAt(0).toUpperCase() + severity.slice(1));
        setText('[data-summary-eta]', severity === 'critical' ? '14 min' : severity === 'high' ? '16 min' : '18 min');
      });
    });
    const nameInput = form.querySelector('[name="name"]');
    if (nameInput) nameInput.addEventListener('input', function () { setText('[data-summary-name]', nameInput.value || '—'); });
    const hospitalSel = form.querySelector('[name="hospital"]');
    if (hospitalSel) hospitalSel.addEventListener('change', function () { setText('[data-summary-hospital]', hospitalSel.value); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      const fd = new FormData(form);
      const name = (fd.get('name') || '').toString().trim();
      if (!name) { toast('Patient name required', 'Enter the patient name before starting the trip.', 'warn'); return; }
      const pr = { critical: 'Critical', high: 'High', medium: 'Medium', low: 'Low' }[severity];
      trip = {
        active: true, paused: false, completed: false,
        patient: {
          name: name, age: fd.get('age') || 45, gender: fd.get('gender') || 'Male',
          blood: fd.get('blood') || 'O+', emergency: fd.get('type') || 'Heart Attack',
          priority: pr, symptoms: fd.get('symptoms') || LL_DATA.patient.symptoms,
          notes: fd.get('notes') || LL_DATA.patient.notes
        },
        hospital: fd.get('hospital') || 'Apollo Hospital',
        etaSeconds: 840
      };
      saveTrip();
      const btn = form.querySelector('[type="submit"]');
      if (btn) { btn.disabled = true; btn.innerHTML = icon('refresh') + '<span>Initializing emergency trip…</span>'; }
      toast('Emergency trip started', 'Traffic control and ' + trip.hospital + ' notified. GPS tracking active.', 'success');
      setTimeout(function () { location.href = 'ambulance.html'; }, 1100);
    });
  }

  function initRoutePage() {
    const btn = $('[data-action="simulate-clearance"]');
    if (!btn) return;
    btn.addEventListener('click', function () {
      $$('.junction-card').forEach(function (card) {
        if (card.classList.contains('active')) return;
        card.classList.remove('preparing', 'normal');
        card.classList.add('active');
        const badge = card.querySelector('[data-clearance-badge]');
        if (badge) { badge.className = 'badge badge-ok'; badge.textContent = 'CLEARANCE ACTIVE'; }
        const sig = card.querySelector('[data-signal-badge]');
        if (sig) { sig.className = 'badge badge-ok'; sig.textContent = 'GREEN'; }
        const light = card.querySelector('.signal-light');
        if (light) {
          $$('i', light).forEach(function (l, idx) {
            l.className = idx === 2 ? 'g on' : idx === 1 ? 'a' : 'r';
          });
        }
        const eta = card.querySelector('[data-clearance-eta]');
        if (eta) eta.textContent = 'Cleared';
      });
      btn.disabled = true;
      btn.innerHTML = icon('checkCircle') + '<span>All junctions cleared</span>';
      toast('Clearance simulated', 'Priority corridors confirmed for all remaining junctions.', 'success');
    });
  }

  function initTrafficPage() {
    const panel = $('[data-signal-panel]');
    if (!panel) return;
    function apply(active, notify) {
      const big = panel.querySelector('.signal-light.big');
      if (big) {
        $$('i', big).forEach(function (l) { l.className = ''; });
        const lamps = $$('i', big);
        if (active) lamps[2].className = 'g on';
        else lamps[0].className = 'r on';
      }
      setText('[data-signal-action]', active ? 'PRIORITY SIGNAL ACTIVATED' : 'PRIORITY CANCELLED');
      setText('[data-signal-state]', active ? 'GREEN' : 'RED');
      setText('[data-priority-action]', active ? 'PRIORITY ACTIVE' : 'STANDARD MODE');
      const badge = $('[data-priority-badge]');
      if (badge) {
        badge.className = 'badge ' + (active ? 'badge-ok' : 'badge-medium');
        badge.textContent = active ? 'PRIORITY ACTIVE' : 'CANCELLED';
      }
      const mapSig = document.querySelector('.city-map [data-signal="j1"]');
      if (mapSig) {
        const lamps = $$('.m-signal-lamp', mapSig);
        lamps.forEach(function (l) { l.setAttribute('class', 'm-signal-lamp'); });
        if (lamps.length >= 3) {
          if (active) lamps[2].classList.add('on-green');
          else lamps[0].classList.add('on-red');
        }
      }
      if (notify) {
        if (active) toast('Priority signal activated', 'Anna Nagar Signal is GREEN for AMB-104. Surrounding traffic holding.', 'success');
        else toast('Priority cancelled', 'Anna Nagar Signal returned to adaptive control.', 'warn');
      }
    }
    panel.dataset.bound = '1';
    apply(true, false);
    $('[data-action="activate-priority"]') && $('[data-action="activate-priority"]').addEventListener('click', function () { apply(true, true); });
    $('[data-action="cancel-priority"]') && $('[data-action="cancel-priority"]').addEventListener('click', function () { apply(false, true); });
  }

  function initNursePage() {
    const items = $$('.check-item[data-check]');
    if (!items.length) return;
    function update() {
      const done = items.filter(function (i) { return i.classList.contains('done'); }).length;
      const pct = Math.round((done / items.length) * 100);
      setText('[data-prep-count]', done + ' of ' + items.length + ' complete');
      setText('[data-prep-pct]', pct + '%');
      const bar = $('[data-prep-bar]');
      if (bar) bar.style.width = pct + '%';
    }
    items.forEach(function (item) {
      item.addEventListener('click', function () {
        item.classList.toggle('done');
        update();
      });
    });
    update();

    const arrive = $('[data-action="patient-arrived"]');
    if (!arrive) return;
    arrive.addEventListener('click', function () {
      const done = items.filter(function (i) { return i.classList.contains('done'); }).length;
      const incomplete = done < items.length;
      openModal({
        icon: incomplete ? 'alert' : 'checkCircle',
        tone: incomplete ? 'amber' : 'green',
        title: incomplete ? 'Preparation checklist incomplete' : 'Confirm patient arrival',
        sub: incomplete ? (items.length - done) + ' preparation item(s) are still pending.' : 'All preparation items are complete.',
        body: '<div class="note ' + (incomplete ? 'amber' : 'green') + '">' + icon(incomplete ? 'alert' : 'checkCircle') +
          (incomplete ? 'The ER team can still receive the patient, but pending items will be logged as exceptions.' : 'Ready to hand over Ravi Kumar to the ER team. This will close the emergency trip.') + '</div>',
        actions: [
          { label: 'Keep preparing', className: 'btn-outline' },
          {
            label: incomplete ? 'Receive patient anyway' : 'Patient arrived', className: 'btn-success', icon: 'check',
            onClick: function () {
              completeTrip('Ravi Kumar handed over to ER · Cardiac Bay 2.');
              setTimeout(function () { location.href = 'timeline.html'; }, 800);
            }
          }
        ]
      });
    });
  }

  function initTimelinePage() {
    const tl = $('.timeline');
    if (!tl) return;
    if (trip.completed) {
      $$('.tl-item.current').forEach(function (el) { el.classList.remove('current'); el.classList.add('done'); });
      tl.classList.add('complete');
      const live = $('[data-timeline-live]');
      if (live) live.innerHTML = '<span class="dot" style="background:#16a34a"></span> Emergency completed';
      const banner = $('[data-timeline-banner]');
      if (banner) {
        banner.className = 'note green';
        banner.innerHTML = icon('checkCircle') + 'Emergency completed. Patient handed over to the ER team at Apollo Hospital. Total trip time: 25 minutes.';
      }
      const btn = $('[data-action="mark-arrived"]');
      if (btn) {
        btn.disabled = true;
        btn.innerHTML = icon('checkCircle') + '<span>Patient arrived</span>';
      }
      setText('[data-arrival-time]', '10:27');
    }
    const mark = $('[data-action="mark-arrived"]');
    if (mark && !mark.disabled) {
      mark.addEventListener('click', function () {
        openModal({
          icon: 'checkCircle', tone: 'green', title: 'Mark patient as arrived?',
          sub: 'This closes the emergency trip and completes the timeline.',
          body: '<div class="note green">' + icon('checkCircle') + 'The hospital has confirmed handover at Cardiac Bay 2. This action is logged in the emergency record.</div>',
          actions: [
            { label: 'Cancel', className: 'btn-outline' },
            { label: 'Confirm arrival', className: 'btn-success', icon: 'check', onClick: function () {
              completeTrip('Patient arrival logged. Emergency completed.');
              setTimeout(function () { location.reload(); }, 700);
            } }
          ]
        });
      });
    }
  }

  function initResourcesPage() {
    $$('.resource-status').forEach(function (group) {
      $$('.seg-btn', group).forEach(function (btn) {
        btn.addEventListener('click', function () {
          $$('.seg-btn', group).forEach(function (b) { b.classList.remove('active'); });
          btn.classList.add('active');
        });
      });
    });
    $$('[data-step]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const target = document.getElementById(btn.dataset.stepTarget);
        if (!target) return;
        let val = parseInt(target.textContent, 10) || 0;
        val = Math.max(0, val + (btn.dataset.step === 'up' ? 1 : -1));
        target.textContent = val;
      });
    });
  }

  function initHospitalPage() {
    const btn = $('[data-action="confirm-preparations"]');
    if (!btn) return;
    btn.addEventListener('click', function () {
      $$('.prep-step').forEach(function (step) { step.classList.add('done'); });
      $$('[data-ready-pct]').forEach(function (el) { el.textContent = '100%'; });
      const bar = $('[data-ready-bar]');
      if (bar) bar.style.width = '100%';
      const ring = $('.ring-bar');
      if (ring) ring.style.strokeDashoffset = '0';
      setText('[data-ready-label]', 'HOSPITAL READY — 100%');
      btn.disabled = true;
      btn.innerHTML = icon('checkCircle') + '<span>All preparations confirmed</span>';
      toast('Hospital fully prepared', 'All readiness checks confirmed. ER team standing by for AMB-104.', 'success');
    });
  }

  function initDoctorPage() {
    const accept = $('[data-action="accept-emergency"]');
    if (accept) {
      accept.addEventListener('click', function () {
        accept.className = 'btn btn-success';
        accept.innerHTML = icon('checkCircle') + '<span>Emergency Accepted</span>';
        accept.disabled = true;
        setText('[data-doc-status]', 'ACCEPTED');
        const badge = $('[data-doc-status]');
        if (badge) badge.className = 'badge badge-ok';
        toast('Emergency accepted', 'Dr. Arjun is now assigned to Ravi Kumar · Cardiac Bay 2.', 'success');
      });
    }
    const ready = $('[data-action="mark-ready"]');
    if (ready) {
      ready.addEventListener('click', function () {
        ready.className = 'btn btn-success';
        ready.innerHTML = icon('checkCircle') + '<span>Team Ready</span>';
        ready.disabled = true;
        toast('Team marked ready', 'Cardiac cath team and ER bay confirmed ready.', 'success');
      });
    }
    const view = $('[data-action="view-patient"]');
    if (view) {
      view.addEventListener('click', function () {
        const p = trip.patient;
        openModal({
          icon: 'file', title: p.name + ' · ' + p.age + ' / ' + p.gender,
          sub: p.emergency + ' · ' + p.blood + ' · Priority ' + p.priority,
          body:
            '<div class="grid g-2" style="gap:10px">' +
              '<div class="note blue">' + icon('heart') + 'BP ' + LL_DATA.patient.vitals.bp + '</div>' +
              '<div class="note blue">' + icon('activity') + 'HR ' + LL_DATA.patient.vitals.hr + '</div>' +
              '<div class="note blue">' + icon('wind') + 'SpO₂ ' + LL_DATA.patient.vitals.spo2 + '</div>' +
              '<div class="note blue">' + icon('timer') + 'Temp ' + LL_DATA.patient.vitals.temp + '</div>' +
            '</div>' +
            '<div class="divider"></div>' +
            '<strong style="font-size:11px;color:#0f172a">Symptoms</strong>' +
            '<p style="margin-top:4px">' + p.symptoms + '</p>' +
            '<strong style="font-size:11px;color:#0f172a;display:block;margin-top:12px">Patient notes</strong>' +
            '<p style="margin-top:4px">' + p.notes + '</p>',
          actions: [
            { label: 'Close', className: 'btn-outline' },
            { label: 'Contact ambulance', className: 'btn-primary', icon: 'phone', onClick: function () {
              toast('Radio channel open', 'Connected to AMB-104 · Driver Suresh M.', 'success');
            } }
          ]
        });
      });
    }
  }

  /* ---------------- global interactions ---------------- */
  function closeNav() {
    const sidebar = $('#sidebar');
    const scrim = $('#sidebarScrim');
    if (sidebar) sidebar.classList.remove('open');
    if (scrim) scrim.classList.remove('show');
  }

  function bindGlobal() {
    const scrim = $('#sidebarScrim');
    if (scrim) scrim.addEventListener('click', closeNav);

    document.addEventListener('click', function (e) {
      const target = e.target.closest('[data-action]');
      if (target) {
        const action = target.dataset.action;
        switch (action) {
          case 'toggle-nav': {
            const sidebar = $('#sidebar');
            const s = $('#sidebarScrim');
            if (sidebar) sidebar.classList.toggle('open');
            if (s) s.classList.toggle('show');
            break;
          }
          case 'switch-role': openRoleModal(); break;
          case 'choose-role': {
            const role = target.dataset.role;
            if (ROLE_META[role]) {
              store.set('role', role);
              closeModal();
              location.href = target.dataset.home || MODULES[role].href;
            }
            break;
          }
          case 'toggle-all': {
            const next = !store.get('show_all', false);
            store.set('show_all', next);
            refreshSidebar();
            toast(next ? 'All modules shown' : 'Role modules restored', next ? 'Demo navigation now exposes every screen.' : 'Navigation filtered to your signed-in role.', 'info');
            break;
          }
          case 'reset-demo': {
            ['trip', 'read_notifs', 'show_all'].forEach(function (k) { store.del(k); });
            toast('Demo reset', 'Emergency, notifications and navigation restored to defaults.', 'success');
            setTimeout(function () { location.reload(); }, 700);
            break;
          }
          case 'logout': {
            store.del('role');
            break;
          }
          case 'pause-tracking': {
            const hero = $('.emergency-hero');
            trip.paused = !trip.paused;
            saveTrip();
            setCountdownPaused(trip.paused);
            if (hero) hero.classList.toggle('is-paused', trip.paused);
            const live = $('[data-hero-live]');
            if (live) live.innerHTML = '<span class="dot"></span> ' + (trip.paused ? 'Tracking paused' : 'Active emergency');
            setText('[data-trip-status]', trip.paused ? 'TRACKING PAUSED' : 'ACTIVE EMERGENCY');
            target.innerHTML = icon(trip.paused ? 'play' : 'pause') + '<span>' + (trip.paused ? 'Resume Tracking' : 'Pause Tracking') + '</span>';
            toast(trip.paused ? 'Tracking paused' : 'Tracking resumed', trip.paused ? 'GPS updates and ETA countdown are on hold.' : 'Live GPS and ETA countdown restored.', trip.paused ? 'warn' : 'success');
            break;
          }
          case 'change-hospital': openChangeHospital(); break;
          case 'pick-hospital': {
            const name = target.dataset.name;
            trip.hospital = name;
            saveTrip();
            setText('[data-hospital]', name);
            closeModal();
            toast('Destination updated', 'Route recalculated. ' + name + ' has been notified with patient details.', 'success');
            break;
          }
          case 'send-alert': {
            toast('Emergency alert broadcast', '4 hospitals, 3 junctions and 12 nearby units notified for AMB-104.', 'success');
            break;
          }
          case 'end-trip': endTripFlow(); break;
          case 'contact-ambulance': {
            toast('Radio channel open', 'Connected to AMB-104 · Driver Suresh M.', 'success');
            break;
          }
          case 'simulate-clearance': break;
          case 'patient-arrived': break;
          case 'mark-arrived': break;
          case 'confirm-preparations': break;
          case 'accept-emergency': break;
          case 'mark-ready': break;
          case 'view-patient': break;
          case 'save-resources': {
            toast('Resources updated', 'Availability changes synced to LifeLane command center.', 'success');
            break;
          }
          default: break;
        }
      }

      const check = e.target.closest('.check-item');
      if (check && check.dataset.check !== undefined) {
        /* handled per page */
      }

      const navLink = e.target.closest('.nav-item');
      if (navLink) closeNav();
    }, true);

    function closeOnScrim() {
      const scrim = $('#sidebarScrim');
      if (scrim) scrim.addEventListener('click', closeNav);
    }
    closeOnScrim();

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeNav();
    });

    const search = $('#globalSearch');
    if (search) {
      search.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          toast('Search is simulated', 'Try modules, IDs or hospital names — navigation is manual in this prototype.', 'info');
        }
      });
    }
  }

  /* ---------------- boot ---------------- */
  document.addEventListener('DOMContentLoaded', function () {
    const page = document.body.dataset.page;
    if (page === 'login') return;

    injectShell();
    initClock();
    initCountdowns();
    applyTripUI();

    const maps = $$('[data-map]');
    maps.forEach(function (el) {
      const variant = el.dataset.map;
      el.insertAdjacentHTML('afterbegin', LLUI.cityMapSVG({
        fleet: variant === 'traffic' || el.hasAttribute('data-fleet'),
        signals: variant === 'traffic'
      }));
    });

    if (page === 'start') initStartPage();
    if (page === 'route') initRoutePage();
    if (page === 'traffic') initTrafficPage();
    if (page === 'nurse') initNursePage();
    if (page === 'timeline') initTimelinePage();
    if (page === 'resources') initResourcesPage();
    if (page === 'hospital') initHospitalPage();
    if (page === 'doctor') initDoctorPage();

    bindGlobal();
    updateUnreadBadges();
  });

  window.LLApp = {
    icon: icon,
    toast: toast,
    openModal: openModal,
    closeModal: closeModal,
    store: store,
    trip: function () { return trip; },
    saveTrip: saveTrip,
    updateUnreadBadges: updateUnreadBadges,
    unreadIds: unreadIds,
    unreadCount: unreadCount,
    refreshSidebar: refreshSidebar,
    fmtClock: fmtClock
  };
})();
