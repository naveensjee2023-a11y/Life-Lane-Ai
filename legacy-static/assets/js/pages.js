/* ============================================================
   LifeLane AI — page-specific rendering (login, notifications,
   admin, history, charts)
   ============================================================ */
(function () {
  'use strict';

  const $ = (s, c) => (c || document).querySelector(s);
  const $$ = (s, c) => Array.prototype.slice.call((c || document).querySelectorAll(s));
  const icon = LLUI.icon;

  /* ---------------- login ---------------- */
  function initLogin() {
    const form = $('#loginForm');
    if (!form) return;
    const email = $('#loginEmail');
    const password = $('#loginPassword');
    const submit = $('#loginSubmit');
    let role = 'ambulance';

    function selectRole(id) {
      const found = LL_DATA.roles.find(function (r) { return r.id === id; });
      if (!found) return;
      role = id;
      $$('.role-opt').forEach(function (b) {
        b.classList.toggle('active', b.dataset.role === id);
      });
      if (email) email.value = found.email;
    }

    $$('.role-opt').forEach(function (btn) {
      btn.addEventListener('click', function () { selectRole(btn.dataset.role); });
    });
    selectRole('ambulance');

    const forgot = $('#forgotPassword');
    if (forgot) {
      forgot.addEventListener('click', function () {
        LLApp.toast('Reset link simulated', 'Password recovery is disabled in this academic prototype.', 'info');
      });
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!email.value.trim() || !password.value.trim()) {
        LLApp.toast('Missing credentials', 'Enter your email and password to continue.', 'warn');
        return;
      }
      const meta = LL_DATA.roles.find(function (r) { return r.id === role; });
      LLApp.store.set('role', role);
      LLApp.store.del('trip');
      LLApp.store.del('read_notifs');
      if (submit) {
        submit.disabled = true;
        submit.innerHTML = icon('refresh') + '<span>Verifying credentials…</span>';
      }
      setTimeout(function () { location.href = meta.home; }, 700);
    });

    const demo = $('#demoAdmin');
    if (demo) {
      demo.addEventListener('click', function () {
        LLApp.store.set('role', 'admin');
        LLApp.store.del('trip');
        LLApp.store.del('read_notifs');
        location.href = 'admin.html';
      });
    }
  }

  /* ---------------- notifications ---------------- */
  let notifFilter = 'all';

  function notifTone(type) {
    if (type === 'ambulance') return 'red';
    if (type === 'traffic') return 'green';
    if (type === 'hospital') return 'amber';
    if (type === 'doctor') return 'blue';
    if (type === 'nurse') return 'violet';
    if (type === 'icu') return 'green';
    return 'blue';
  }

  function notifBadgeClass(sev) {
    const s = (sev || '').toLowerCase();
    if (s === 'critical') return 'badge-critical';
    if (s === 'high') return 'badge-high';
    if (s === 'warning') return 'badge-warn';
    if (s === 'cleared' || s === 'ready' || s === 'complete') return 'badge-ok';
    return 'badge-info';
  }

  function matchesFilter(n, filter) {
    if (filter === 'all') return true;
    if (filter === 'unread') return LLApp.unreadIds().indexOf(n.id) === -1;
    if (filter === 'clinical') return ['doctor', 'nurse', 'icu'].indexOf(n.type) !== -1;
    return n.type === filter;
  }

  function renderNotifications() {
    const list = $('#notifList');
    if (!list) return;
    const read = LLApp.unreadIds();
    const shown = LL_DATA.notifications.filter(function (n) { return matchesFilter(n, notifFilter); });
    let html = '';
    let group = null;
    if (!shown.length) {
      html = '<div class="empty">' + icon('bell') + '<strong>No notifications in this view</strong><span>Try another filter to see system alerts.</span></div>';
    } else {
      shown.forEach(function (n) {
        if (n.group !== group) {
          group = n.group;
          html += '<div class="notif-day">' + group + '</div>';
        }
        const unread = read.indexOf(n.id) === -1;
        html += '<div class="notif' + (unread ? ' unread' : '') + '" data-type="' + n.type + '" data-id="' + n.id + '">' +
          '<div class="notif-ico ' + notifTone(n.type) + '">' + icon(n.icon) + '</div>' +
          '<div class="notif-body"><h4>' + n.title + (unread ? '<span class="notif-new"></span>' : '') + '</h4>' +
          '<p>' + n.body + '</p>' +
          '<div class="notif-meta"><time>' + n.time + '</time><span class="badge ' + notifBadgeClass(n.severity) + '">' + n.severity + '</span></div></div>' +
          '</div>';
      });
    }
    list.innerHTML = html;

    const countEl = $('[data-notif-count]');
    if (countEl) countEl.textContent = shown.length + ' alerts';
    const unread = LLApp.unreadCount();
    const unreadEl = $('[data-notif-unread]');
    if (unreadEl) unreadEl.textContent = unread + ' unread';
    const markAll = $('[data-action="mark-all-read"]');
    if (markAll) markAll.disabled = unread === 0;
    if (markAll && unread === 0) markAll.innerHTML = icon('checkCircle') + '<span>All caught up</span>';
    else if (markAll) markAll.innerHTML = icon('check') + '<span>Mark all read</span>';
    LLApp.updateUnreadBadges();
  }

  function bindNotifications() {
    const list = $('#notifList');
    if (!list) return;
    renderNotifications();

    $$('.filter-chip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        notifFilter = chip.dataset.filter;
        $$('.filter-chip').forEach(function (c) { c.classList.remove('active'); });
        chip.classList.add('active');
        renderNotifications();
      });
    });

    list.addEventListener('click', function (e) {
      const card = e.target.closest('.notif');
      if (!card) return;
      const id = card.dataset.id;
      const read = LLApp.unreadIds();
      if (read.indexOf(id) === -1) {
        read.push(id);
        LLApp.store.set('read_notifs', read);
        card.classList.remove('unread');
        const dot = card.querySelector('.notif-new');
        if (dot) dot.remove();
        renderNotifications();
      }
    });

    const markAll = $('[data-action="mark-all-read"]');
    if (markAll) {
      markAll.addEventListener('click', function () {
        LLApp.store.set('read_notifs', LL_DATA.notifications.map(function (n) { return n.id; }));
        renderNotifications();
        LLApp.toast('All notifications read', 'Your alert queue is clear.', 'success');
      });
    }
  }

  /* ---------------- admin ---------------- */
  function priorityBadge(p) {
    const map = {
      Critical: 'badge-critical', High: 'badge-high', Medium: 'badge-medium', Low: 'badge-low'
    };
    return '<span class="badge ' + (map[p] || 'badge-neutral') + '">' + p + '</span>';
  }

  function statusBadge(s) {
    const map = {
      'En route': 'badge-info', Arriving: 'badge-warn', Available: 'badge-ok', Busy: 'badge-high', Ready: 'badge-ok'
    };
    return '<span class="badge ' + (map[s] || 'badge-neutral') + '">' + s + '</span>';
  }

  function renderAdmin() {
    const amb = $('#liveAmbBody');
    if (amb) {
      amb.innerHTML = LL_DATA.liveAmbulances.map(function (a) {
        return '<tr>' +
          '<td><span class="cell-id">' + a.id + '</span><span class="cell-sub">' + a.crew + '</span></td>' +
          '<td><span class="cell-strong">' + a.patient + '</span></td>' +
          '<td>' + a.location + '</td>' +
          '<td>' + a.destination + '</td>' +
          '<td>' + (a.eta === '—' ? '<span class="muted">—</span>' : '<span class="cell-strong">' + a.eta + '</span>') + '</td>' +
          '<td>' + priorityBadge(a.priority) + '</td>' +
          '<td>' + statusBadge(a.status) + '</td>' +
          '<td><a class="btn btn-outline btn-sm" href="ambulance.html">Track ' + icon('chevronRight') + '</a></td>' +
          '</tr>';
      }).join('');
    }
    const hosp = $('#hospitalStatusBody');
    if (hosp) {
      hosp.innerHTML = LL_DATA.hospitalRows.map(function (h) {
        return '<tr>' +
          '<td><span class="cell-strong">' + h.name + '</span><span class="cell-sub">' + h.area + '</span></td>' +
          '<td><span class="cell-strong">' + h.icu + '</span><span class="cell-sub">of ' + h.icuTotal + '</span></td>' +
          '<td>' + h.doctors + '</td>' +
          '<td>' + h.nurses + '</td>' +
          '<td>' + h.vents + '</td>' +
          '<td>' + h.er + '</td>' +
          '<td style="min-width:130px"><div class="progress-meta" style="margin-bottom:4px"><span>Readiness</span><strong>' + h.readiness + '%</strong></div>' +
            '<div class="progress"><i style="width:' + h.readiness + '%"></i></div></td>' +
          '<td>' + statusBadge(h.status) + '</td>' +
          '</tr>';
      }).join('');
    }
  }

  /* ---------------- history ---------------- */
  const MONTHS = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
  const historyState = { q: '', type: 'all', hospital: 'all', status: 'all', from: '', to: '', page: 1, pageSize: 8 };

  function rowDate(row) {
    const m = row.start.match(/(\d{2})\s+([A-Z][a-z]{2})/);
    if (m) return new Date(2026, MONTHS[m[2]], parseInt(m[1], 10));
    return new Date(2026, 11, 3);
  }

  function filteredHistory() {
    return LL_DATA.history.filter(function (r) {
      const q = historyState.q.toLowerCase();
      if (q && (r.id + ' ' + r.patient + ' ' + r.ambulance + ' ' + r.type + ' ' + r.hospital).toLowerCase().indexOf(q) === -1) return false;
      if (historyState.type !== 'all' && r.type !== historyState.type) return false;
      if (historyState.hospital !== 'all' && r.hospital !== historyState.hospital) return false;
      if (historyState.status !== 'all' && r.status !== historyState.status) return false;
      if (historyState.from && rowDate(r) < new Date(historyState.from)) return false;
      if (historyState.to && rowDate(r) > new Date(historyState.to)) return false;
      return true;
    });
  }

  function histStatus(status) {
    if (status === 'Completed') return 'badge-ok';
    if (status === 'Active') return 'badge-critical';
    return 'badge-neutral';
  }

  function renderHistory() {
    const body = $('#historyBody');
    if (!body) return;
    const rows = filteredHistory();
    const pages = Math.max(1, Math.ceil(rows.length / historyState.pageSize));
    if (historyState.page > pages) historyState.page = pages;
    const start = (historyState.page - 1) * historyState.pageSize;
    const slice = rows.slice(start, start + historyState.pageSize);

    if (!slice.length) {
      body.innerHTML = '<tr><td colspan="10"><div class="empty">' + icon('file') + '<strong>No records match these filters</strong><span>Adjust the search or date range.</span></div></td></tr>';
    } else {
      body.innerHTML = slice.map(function (r) {
        return '<tr>' +
          '<td><span class="cell-id">' + r.id + '</span></td>' +
          '<td><span class="cell-strong">' + r.patient + '</span></td>' +
          '<td><span class="cell-id" style="font-size:10px">' + r.ambulance + '</span></td>' +
          '<td>' + r.type + '</td>' +
          '<td>' + r.hospital + '</td>' +
          '<td>' + r.start + '</td>' +
          '<td>' + r.arrival + '</td>' +
          '<td><span class="cell-strong">' + r.total + '</span></td>' +
          '<td>' + r.delay + '</td>' +
          '<td><span class="badge ' + histStatus(r.status) + '">' + r.status + '</span></td>' +
          '</tr>';
      }).join('');
    }

    const count = $('#historyCount');
    if (count) count.textContent = rows.length + ' records · page ' + historyState.page + ' of ' + pages;

    const pager = $('#historyPager');
    if (pager) {
      let html = '<button data-hpage="prev"' + (historyState.page === 1 ? ' disabled' : '') + '>' + icon('chevronLeft') + '</button>';
      for (let i = 1; i <= pages; i++) {
        html += '<button data-hpage="' + i + '" class="' + (i === historyState.page ? 'active' : '') + '">' + i + '</button>';
      }
      html += '<button data-hpage="next"' + (historyState.page === pages ? ' disabled' : '') + '>' + icon('chevronRight') + '</button>';
      pager.innerHTML = html;
      $$('[data-hpage]', pager).forEach(function (b) {
        b.addEventListener('click', function () {
          const v = b.dataset.hpage;
          if (v === 'prev') historyState.page = Math.max(1, historyState.page - 1);
          else if (v === 'next') historyState.page = Math.min(pages, historyState.page + 1);
          else historyState.page = parseInt(v, 10);
          renderHistory();
        });
      });
    }
  }

  function initHistory() {
    const body = $('#historyBody');
    if (!body) return;
    const q = $('#historySearch');
    const type = $('#historyType');
    const hospital = $('#historyHospital');
    const status = $('#historyStatus');
    const from = $('#historyFrom');
    const to = $('#historyTo');

    function update(reset) {
      if (q) historyState.q = q.value;
      if (type) historyState.type = type.value;
      if (hospital) historyState.hospital = hospital.value;
      if (status) historyState.status = status.value;
      if (from) historyState.from = from.value;
      if (to) historyState.to = to.value;
      if (reset) historyState.page = 1;
      renderHistory();
    }
    [q, type, hospital, status, from, to].forEach(function (el) {
      if (!el) return;
      el.addEventListener(el.tagName === 'INPUT' && el.type === 'search' ? 'input' : 'change', function () { update(true); });
    });

    const reset = $('#historyReset');
    if (reset) {
      reset.addEventListener('click', function () {
        if (q) q.value = '';
        if (type) type.value = 'all';
        if (hospital) hospital.value = 'all';
        if (status) status.value = 'all';
        if (from) from.value = '';
        if (to) to.value = '';
        update(true);
        LLApp.toast('Filters cleared', 'Showing all emergency records.', 'info');
      });
    }

    const exp = $('#exportHistory');
    if (exp) {
      exp.addEventListener('click', function () {
        const rows = filteredHistory();
        const head = ['Emergency ID', 'Patient', 'Ambulance', 'Type', 'Hospital', 'Start', 'Arrival', 'Total', 'Traffic Delay', 'Status'];
        const csv = [head.join(',')].concat(rows.map(function (r) {
          return [r.id, r.patient, r.ambulance, r.type, r.hospital, r.start, r.arrival, r.total, r.delay, r.status].join(',');
        })).join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'lifelane-emergency-history.csv';
        a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
        LLApp.toast('Export ready', rows.length + ' records downloaded as CSV.', 'success');
      });
    }

    renderHistory();
  }

  /* ---------------- charts ---------------- */
  function initCharts() {
    const A = LL_DATA.analytics;
    const charts = {
      'admin-volume': function () {
        return LLUI.areaChart({ labels: A.days, series: [{ data: A.volume, color: '#2563eb' }], height: 210, yFmt: function (v) { return Math.round(v); } });
      },
      'admin-response': function () {
        return LLUI.barChart({ labels: A.days, data: [10.2, 9.8, 9.4, 10.1, 9.1, 8.9, 8.7], height: 210, suffix: 'm', color: '#1d4ed8', color2: '#93c5fd', yFmt: function (v) { return Math.round(v) + 'm'; } });
      },
      'analytics-volume': function () {
        return LLUI.areaChart({ labels: A.days, series: [{ data: A.volume, color: '#2563eb' }], height: 210, yFmt: function (v) { return Math.round(v); } });
      },
      'analytics-eta': function () {
        return LLUI.areaChart({
          labels: A.days, height: 230,
          series: [{ data: A.etaAccuracy, color: '#16a34a' }],
          yMin: 80, yMax: 100, yFmt: function (v) { return Math.round(v) + '%'; }
        });
      },
      'analytics-travel': function () {
        return LLUI.barChart({ labels: A.days, data: A.travelTime, height: 210, suffix: 'm', color: '#2563eb', color2: '#93c5fd', yFmt: function (v) { return Math.round(v) + 'm'; } });
      },
      'analytics-clearance': function () {
        return LLUI.barChart({ labels: ['J1', 'J2', 'J3', 'J4', 'J5', 'J6'], data: [2.9, 2.4, 1.9, 2.6, 2.1, 1.7], height: 190, suffix: 'm', color: '#d97706', color2: '#fde68a', yFmt: function (v) { return v.toFixed(1) + 'm'; } });
      },
      'analytics-delay': function () {
        return LLUI.areaChart({ labels: A.days, series: [{ data: A.delayReduction, color: '#0d9488' }], height: 210, yFmt: function (v) { return Math.round(v) + '%'; } });
      },
      'analytics-improve': function () {
        return LLUI.areaChart({ labels: A.days, series: [{ data: A.improvement, color: '#7c3aed' }], height: 210, yFmt: function (v) { return Math.round(v) + '%'; } });
      },
      'analytics-prep': function () {
        return LLUI.barChart({ labels: A.days, data: A.prepTime, height: 210, suffix: 'm', color: '#e11d48', color2: '#fda4af', yFmt: function (v) { return Math.round(v) + 'm'; } });
      }
    };
    $$('[data-chart]').forEach(function (el) {
      const fn = charts[el.dataset.chart];
      if (fn) el.innerHTML = fn();
    });
    $$('[data-spark]').forEach(function (el) {
      const data = el.dataset.spark.split(',').map(Number).filter(function (n) { return !isNaN(n); });
      if (data.length) el.innerHTML = LLUI.sparkSVG(data, el.dataset.color || '#2563eb');
    });
  }

  /* ---------------- boot ---------------- */
  document.addEventListener('DOMContentLoaded', function () {
    const page = document.body.dataset.page;
    $$('[data-icon]').forEach(function (el) { el.innerHTML = icon(el.dataset.icon); });
    if (page === 'login') {
      initLogin();
      return;
    }

    if (page === 'notifications') bindNotifications();
    if (page === 'admin') renderAdmin();
    if (page === 'history') initHistory();
    if (page === 'admin' || page === 'analytics' || page === 'analytics-page') initCharts();

    const report = $('[data-action="export-report"]');
    if (report) {
      report.addEventListener('click', function () {
        LLApp.toast('Report generated', 'System performance report exported (simulated).', 'success');
      });
    }
  });
})();
