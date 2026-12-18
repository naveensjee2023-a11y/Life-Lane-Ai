/* ============================================================
   LifeLane AI — UI toolkit: icons, simulated map, chart helpers
   ============================================================ */
(function () {
  'use strict';

  const ICONS = {
    activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    ambulance: '<path d="M3 17V7a1 1 0 0 1 1-1h9v11"/><path d="M13 9h4l3 4v4h-2"/><circle cx="7" cy="18" r="2"/><circle cx="17.5" cy="18" r="2"/><path d="M8 10h4M10 8v4"/><path d="M3 18h2.5M9 18h6.5"/>',
    traffic: '<rect x="8" y="2" width="8" height="15" rx="3"/><circle cx="12" cy="6" r="1.3"/><circle cx="12" cy="9.5" r="1.3"/><circle cx="12" cy="13" r="1.3"/><path d="M12 17v3M9.5 21h5"/>',
    hospital: '<path d="M3 21V8l9-5 9 5v13"/><path d="M9 21v-6h6v6"/><path d="M12 8.5v4M10 10.5h4"/><path d="M3 21h18"/>',
    stethoscope: '<path d="M5 3v6a5 5 0 0 0 10 0V3"/><path d="M3 3h4M13 3h4"/><path d="M15 12v3a5 5 0 0 1-10 0v-.5"/><circle cx="18.5" cy="16" r="2.5"/>',
    nurse: '<circle cx="12" cy="7.5" r="3.5"/><path d="M5 21v-1a5.5 5.5 0 0 1 5.5-5.5h3A5.5 5.5 0 0 1 19 20v1"/><path d="M4.5 11.5h15l-1.5-2H6z"/>',
    shield: '<path d="M12 22s8-3.5 8-10V5l-8-3-8 3v7c0 6.5 8 10 8 10z"/><path d="m8.8 11.8 2.2 2.2 4.2-4.4"/>',
    dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.6"/><rect x="14" y="3" width="7" height="5" rx="1.6"/><rect x="14" y="12" width="7" height="9" rx="1.6"/><rect x="3" y="16" width="7" height="5" rx="1.6"/>',
    route: '<circle cx="6" cy="19" r="2.6"/><circle cx="18" cy="5" r="2.6"/><path d="M8.6 19H13a4 4 0 0 0 4-4V7.6"/><path d="m15 10 2-2.4 2 2.4"/>',
    bell: '<path d="M10.3 21a2 2 0 0 0 3.4 0"/><path d="M3.3 15.3A1 1 0 0 0 4 17h16a1 1 0 0 0 .7-1.7C19.4 14 18 12.5 18 8A6 6 0 0 0 6 8c0 4.5-1.4 6-2.7 7.3"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.4 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
    mapPin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
    navigation: '<path d="m3 11 18-9-9 18-2-7-7-2z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8.4 12.4 2.4 2.4 4.8-5"/>',
    alert: '<path d="m21.7 18-8-14a2 2 0 0 0-3.4 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    chevronRight: '<path d="m9 18 6-6-6-6"/>',
    chevronLeft: '<path d="m15 18-6-6 6-6"/>',
    chevronDown: '<path d="m6 9 6 6 6-6"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    pause: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
    play: '<path d="m6 3 14 9-14 9V3z"/>',
    send: '<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7z"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9"/><path d="M16 3.1a4 4 0 0 1 0 7.8"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>',
    bed: '<path d="M2 20v-9h18a2 2 0 0 1 2 2v7"/><path d="M2 16h20"/><path d="M6 11V7a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v4"/><path d="M2 20v-2"/>',
    wind: '<path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2"/><path d="M9.6 4.6A2 2 0 1 1 11 8H2"/><path d="M12.6 19.4A2 2 0 1 0 14 16H2"/>',
    droplet: '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5S12.5 5.5 12 3c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>',
    pill: '<path d="m10.5 20.5-7-7a4.95 4.95 0 0 1 7-7l7 7a4.95 4.95 0 0 1-7 7z"/><path d="m7 7 10 10"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h5"/>',
    sparkles: '<path d="m12 3 1.9 5.6L20 10l-6.1 1.4L12 17l-1.9-5.6L4 10l6.1-1.4L12 3z"/><path d="M19 16.5 19.7 18.8 22 19.5l-2.3.7L19 22.5l-.7-2.3L16 19.5l2.3-.7L19 16.5z"/>',
    arrowUpRight: '<path d="M7 17 17 7"/><path d="M7 7h10v10"/>',
    arrowDownRight: '<path d="m7 7 10 10"/><path d="M17 7v10H7"/>',
    arrowRight: '<path d="M4 12h16"/><path d="m14 6 6 6-6 6"/>',
    refresh: '<path d="M3 12a9 9 0 0 1 15.4-6.4L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15.4 6.4L3 16"/><path d="M3 21v-5h5"/>',
    gauge: '<path d="M12 14 16 10"/><path d="M3.3 19a10 10 0 1 1 17.4 0"/><circle cx="12" cy="14" r="1.4"/>',
    settings: '<path d="M4 6h8M16 6h4M4 12h3M11 12h9M4 18h9M17 18h3"/><circle cx="14" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="15" cy="18" r="2"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    crosshair: '<circle cx="12" cy="12" r="8"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
    zap: '<path d="M13 2 3 14h8l-1 8 10-12h-8l1-8z"/>',
    radio: '<circle cx="12" cy="12" r="2"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4"/><path d="M4.9 4.9a10 10 0 0 0 0 14.2M19.1 4.9a10 10 0 0 1 0 14.2"/>',
    siren: '<path d="M7 18v-5a5 5 0 0 1 10 0v5"/><path d="M4 21h16"/><path d="M2.5 12H1M23 12h-1.5M5.5 5.5 4 4M18.5 5.5 20 4"/>',
    timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 1.5"/><path d="M9 2h6"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
    filter: '<path d="M22 3H2l8 9.5V19l4 2v-8.5L22 3z"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.5 6.8-4M8.6 13.5l6.8 4"/>',
    printer: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
    external: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5"/>',
    heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1L12 21l7.7-7.6 1.1-1a5.5 5.5 0 0 0 0-7.8z"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="m16.2 7.8-2.1 6.3-6.3 2.1 2.1-6.3 6.3-2.1z"/>',
    layers: '<path d="m12 2 9 5-9 5-9-5 9-5z"/><path d="m3 12 9 5 9-5"/><path d="m3 17 9 5 9-5"/>',
    map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6z"/><path d="M9 3v15M15 6v15"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><rect x="14" y="14" width="7" height="7" rx="1.4"/>',
    monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
    lock: '<rect x="3" y="11" width="18" height="10" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
    key: '<circle cx="7.5" cy="15.5" r="3.5"/><path d="m10.4 12.6 8.6-8.6M16 3l4 4M14 5l4 4"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    more: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
    wifi: '<path d="M5 12.5a10 10 0 0 1 14 0"/><path d="M8.5 16a5.5 5.5 0 0 1 7 0"/><path d="M12 20h.01"/><path d="M2 9a15 15 0 0 1 20 0"/>',
    server: '<rect x="3" y="3" width="18" height="7" rx="2"/><rect x="3" y="14" width="18" height="7" rx="2"/><path d="M7 6.5h.01M7 17.5h.01"/>',
    syringe: '<path d="m18 2 4 4"/><path d="m17 7 3-3"/><path d="M19 9 15 5"/><path d="m12 8 4 4"/><path d="M5 13 11 19"/><path d="m14 10-8.5 8.5a2.1 2.1 0 0 1-3-3L11 7l3 3z"/>',
    building: '<path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"/><path d="M16 9h2a2 2 0 0 1 2 2v10"/><path d="M8 7h4M8 11h4M8 15h4"/><path d="M2 21h20"/>'
  };

  function icon(name, cls) {
    const p = ICONS[name] || ICONS.activity;
    return '<svg class="ico ' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
  }

  /* ------------------------------------------------------------
     Simulated city map
     ------------------------------------------------------------ */
  let mapUid = 0;
  function cityMapSVG(opts) {
    opts = opts || {};
    const H = [90, 150, 248, 362, 470, 540];
    const V = [40, 118, 238, 422, 612, 778, 880];
    const uid = 'm' + (mapUid++);
    let blocks = '';
    for (let i = 0; i < H.length - 1; i++) {
      for (let j = 0; j < V.length - 1; j++) {
        const x = V[j] + 11, y = H[i] + 9, w = V[j + 1] - V[j] - 22, h = H[i + 1] - H[i] - 18;
        if (w < 24 || h < 18) continue;
        const alt = (i + j) % 4 === 0 ? ' alt' : '';
        blocks += '<rect class="m-block' + alt + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="6"/>';
      }
    }
    blocks += '<rect class="m-block alt" x="60" y="18" width="160" height="54" rx="8"/>';
    blocks += '<rect class="m-block" x="640" y="22" width="170" height="50" rx="8"/>';
    blocks += '<rect class="m-park" x="468" y="98" width="122" height="44" rx="8"/>';
    blocks += '<circle cx="495" cy="120" r="6" fill="#b9dcbf"/><circle cx="520" cy="112" r="8" fill="#b0d8b8"/><circle cx="551" cy="121" r="6" fill="#b9dcbf"/>';
    blocks += '<text x="522" y="133" text-anchor="middle" class="m-block-label">CITY PARK</text>';
    blocks += '<ellipse class="m-water" cx="827" cy="307" rx="38" ry="45"/>';
    blocks += '<text x="827" y="310" text-anchor="middle" class="m-block-label">LAKE</text>';
    blocks += '<rect class="m-park" x="256" y="479" width="128" height="44" rx="8"/>';
    blocks += '<circle cx="282" cy="500" r="6" fill="#b9dcbf"/><circle cx="306" cy="492" r="8" fill="#b0d8b8"/><circle cx="334" cy="502" r="6" fill="#b9dcbf"/>';
    blocks += '<text x="320" y="514" text-anchor="middle" class="m-block-label">GREEN BELT</text>';

    let roads = '';
    H.forEach(function (y) {
      const d = 'M28 ' + y + 'H876';
      roads += '<path class="m-road" d="' + d + '"/><path class="m-road-inner" d="' + d + '"/><path class="m-road-line" d="' + d + '"/>';
    });
    V.forEach(function (x) {
      const d = 'M' + x + ' 70V548';
      roads += '<path class="m-road" d="' + d + '"/><path class="m-road-inner" d="' + d + '"/><path class="m-road-line" d="' + d + '"/>';
    });

    const congestion =
      '<path class="m-congest" d="M296 470H396"/>' +
      '<path class="m-congest" d="M466 362H560"/>' +
      '<path class="m-congest heavy" d="M778 186V246"/>' +
      '<text x="298" y="461" class="m-congest-label">SLOW · 1.2 KM</text>' +
      '<text x="468" y="353" class="m-congest-label">MODERATE</text>';

    const cleared =
      '<path class="m-cleared" d="M238 470V362H422V248H612"/>' +
      '<text x="248" y="430" transform="rotate(-90 248 430)" class="m-cleared-label">CLEARED</text>';

    const routeD = 'M118 470H238V362H422V248H612V150H762';
    const route =
      '<path class="m-route-casing" d="' + routeD + '"/>' +
      '<path class="m-route" d="' + routeD + '"/>' +
      '<path class="m-route-dash" d="' + routeD + '"/>';

    function junction(x, y, color, n, delay) {
      return '<circle class="m-junction-halo" cx="' + x + '" cy="' + y + '" r="15" stroke="' + color + '" style="animation-delay:' + (delay || 0) + 's"/>' +
        '<circle cx="' + x + '" cy="' + y + '" r="12" fill="#fff" stroke="' + color + '" stroke-width="3"/>' +
        '<text x="' + x + '" y="' + (y + 3.6) + '" text-anchor="middle" font-size="9.5" font-weight="800" fill="' + color + '">' + n + '</text>';
    }

    function signal(x, y, state, key) {
      function lamp(c, dy) {
        const on = (state === 'green' && c === 'g') || (state === 'amber' && c === 'a') || (state === 'red' && c === 'r');
        return '<circle class="m-signal-lamp ' + (on ? 'on-' + c : '') + '" cx="' + (x + 5) + '" cy="' + (y + dy) + '" r="2.1"/>';
      }
      return '<g data-signal="' + (key || '') + '">' +
        '<rect class="m-signal-body" x="' + x + '" y="' + y + '" width="10" height="22" rx="4"/>' +
        lamp('r', 5) + lamp('a', 11) + lamp('g', 17) + '</g>';
    }

    const junctions =
      junction(238, 470, '#16a34a', 1, 0) +
      junction(422, 362, '#d97706', 2, 0.5) +
      junction(612, 248, '#2563eb', 3, 1) +
      '<text x="238" y="501" text-anchor="middle" class="m-label">Anna Nagar Signal</text>' +
      '<text x="238" y="512" text-anchor="middle" class="m-label-muted">ETA 3 min · HEAVY</text>' +
      '<text x="422" y="334" text-anchor="middle" class="m-label">Koyambedu Junction</text>' +
      '<text x="422" y="345" text-anchor="middle" class="m-label-muted">ETA 7 min · MEDIUM</text>' +
      '<text x="612" y="281" text-anchor="middle" class="m-label">Vadapalani Signal</text>' +
      '<text x="612" y="292" text-anchor="middle" class="m-label-muted">ETA 11 min · LOW</text>' +
      signal(262, 451, 'green', 'j1') +
      signal(446, 373, 'amber', 'j2') +
      signal(636, 259, 'green', 'j3');

    let extraSignals = '';
    if (opts.signals) {
      extraSignals =
        signal(142, 343, 'green', 's2') +
        signal(636, 453, 'red', 's3') +
        signal(802, 343, 'green', 's4') +
        signal(398, 453, 'amber', 's5');
    }

    let fleet = '';
    if (opts.fleet) {
      fleet =
        '<g><circle cx="612" cy="470" r="9" fill="#1d4ed8" stroke="#fff" stroke-width="2.5"/><path d="M608 470h8M612 466v8" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/><rect x="622" y="462" width="58" height="16" rx="5" fill="#0b1626"/><text x="651" y="473" text-anchor="middle" font-size="7.5" font-weight="700" fill="#fff">AMB-112</text></g>' +
        '<g><circle cx="778" cy="248" r="9" fill="#1d4ed8" stroke="#fff" stroke-width="2.5"/><path d="M774 248h8M778 244v8" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/><rect x="788" y="240" width="58" height="16" rx="5" fill="#0b1626"/><text x="817" y="251" text-anchor="middle" font-size="7.5" font-weight="700" fill="#fff">AMB-098</text></g>' +
        '<g><circle cx="422" cy="150" r="9" fill="#1d4ed8" stroke="#fff" stroke-width="2.5"/><path d="M418 150h8M422 146v8" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/><rect x="355" y="140" width="58" height="16" rx="5" fill="#0b1626"/><text x="384" y="151" text-anchor="middle" font-size="7.5" font-weight="700" fill="#fff">AMB-121</text></g>';
    }

    const ambulance =
      '<g>' +
        '<circle class="m-amb-pulse" cx="118" cy="470" r="20"/>' +
        '<circle class="m-amb-pulse" cx="118" cy="470" r="20" style="animation-delay:.7s"/>' +
        '<circle cx="118" cy="470" r="14" fill="#fff" stroke="#e11d48" stroke-width="4"/>' +
        '<path d="M112 470h12M118 464v12" stroke="#e11d48" stroke-width="2.6" stroke-linecap="round"/>' +
        '<rect x="57" y="424" width="122" height="24" rx="7" fill="#0b1626"/>' +
        '<circle cx="69" cy="436" r="3" fill="#22c55e"/>' +
        '<text x="77" y="439" font-size="8.5" font-weight="700" fill="#fff">AMB-104 · 72 km/h</text>' +
        '<path d="M118 448l-4 6h8l-4 6" fill="none" stroke="#e11d48" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>' +
      '</g>';

    const hospitalMarker =
      '<g>' +
        '<rect x="686" y="100" width="152" height="32" rx="8" fill="#fff" stroke="#dbe4ef"/>' +
        '<rect x="694" y="106" width="14" height="14" rx="4" fill="#16a34a"/>' +
        '<path d="M698.5 109.5v7M695 113h7" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>' +
        '<text x="714" y="112" font-size="8.5" font-weight="700" fill="#0f172a">Apollo Hospital</text>' +
        '<text x="714" y="123" font-size="7.5" font-weight="600" fill="#16a34a">ER READY · 3 ICU FREE</text>' +
        '<rect x="747" y="134" width="30" height="30" rx="9" fill="#fff" stroke="#16a34a" stroke-width="2.5"/>' +
        '<path d="M756 149h12M762 143v12" stroke="#16a34a" stroke-width="3" stroke-linecap="round"/>' +
      '</g>';

    const startDot = '<circle cx="118" cy="470" r="3" fill="#fff" stroke="#e11d48" stroke-width="1.5"/>';

    return '<svg class="city-map" viewBox="0 0 900 560" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Simulated city map with ambulance route">' +
      '<defs>' +
        '<linearGradient id="' + uid + 'bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eff5fc"/><stop offset="1" stop-color="#e8f0fa"/></linearGradient>' +
        '<linearGradient id="routeGrad" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1d4ed8"/><stop offset=".55" stop-color="#2563eb"/><stop offset="1" stop-color="#0ea5e9"/></linearGradient>' +
        '<filter id="routeGlow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>' +
      '</defs>' +
      '<rect width="900" height="560" fill="url(#' + uid + 'bg)"/>' +
      blocks +
      '<path class="m-cleared" d="M238 470V362H422V248H612" style="opacity:.1"/>' +
      roads +
      congestion +
      cleared +
      route +
      junctions +
      extraSignals +
      fleet +
      startDot +
      ambulance +
      hospitalMarker +
      '</svg>';
  }

  /* ------------------------------------------------------------
     Charts
     ------------------------------------------------------------ */
  let chartUid = 0;
  function smoothPath(pts) {
    if (!pts.length) return '';
    let d = 'M' + pts[0][0] + ',' + pts[0][1];
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1], p1 = pts[i];
      const cx = (p0[0] + p1[0]) / 2;
      d += ' C' + cx + ',' + p0[1] + ' ' + cx + ',' + p1[1] + ' ' + p1[0] + ',' + p1[1];
    }
    return d;
  }

  function areaChart(cfg) {
    const w = 660, h = cfg.height || 220;
    const pad = { l: 34, r: 12, t: 16, b: 26 };
    const labels = cfg.labels;
    const series = cfg.series;
    const all = [];
    series.forEach(function (s) { s.data.forEach(function (v) { all.push(v); }); });
    const max = cfg.yMax || Math.max.apply(null, all) * 1.18;
    const min = cfg.yMin || 0;
    const x = function (i) { return pad.l + (i * (w - pad.l - pad.r)) / Math.max(1, labels.length - 1); };
    const y = function (v) { return pad.t + (h - pad.t - pad.b) * (1 - (v - min) / (max - min || 1)); };
    let grid = '';
    for (let i = 0; i <= 4; i++) {
      const yy = pad.t + ((h - pad.t - pad.b) * i) / 4;
      const val = max - ((max - min) * i) / 4;
      grid += '<line x1="' + pad.l + '" y1="' + yy + '" x2="' + (w - pad.r) + '" y2="' + yy + '" stroke="#eef2f8" stroke-width="1"/>';
      grid += '<text x="' + (pad.l - 7) + '" y="' + (yy + 3) + '" text-anchor="end" font-size="7.5" fill="#94a3b8" font-weight="600">' + (cfg.yFmt ? cfg.yFmt(val) : Math.round(val)) + '</text>';
    }
    let xl = '';
    labels.forEach(function (l, i) {
      xl += '<text x="' + x(i) + '" y="' + (h - 8) + '" text-anchor="middle" font-size="7.5" fill="#94a3b8" font-weight="600">' + l + '</text>';
    });
    let body = '';
    series.forEach(function (s) {
      const pts = s.data.map(function (v, i) { return [x(i), y(v)]; });
      const line = smoothPath(pts);
      const area = line + ' L' + x(labels.length - 1) + ' ' + y(min) + ' L' + x(0) + ' ' + y(min) + ' Z';
      const gid = 'ag' + (chartUid++);
      body += '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="' + s.color + '" stop-opacity=".22"/>' +
        '<stop offset="1" stop-color="' + s.color + '" stop-opacity="0"/></linearGradient></defs>' +
        '<path d="' + area + '" fill="url(#' + gid + ')"/>' +
        '<path d="' + line + '" fill="none" stroke="' + s.color + '" stroke-width="2.2" stroke-linecap="round"/>';
      const last = pts[pts.length - 1];
      body += '<circle cx="' + last[0] + '" cy="' + last[1] + '" r="3.2" fill="#fff" stroke="' + s.color + '" stroke-width="2"/>';
    });
    return '<svg viewBox="0 0 ' + w + ' ' + h + '">' + grid + body + xl + '</svg>';
  }

  function barChart(cfg) {
    const w = 660, h = cfg.height || 220;
    const pad = { l: 34, r: 14, t: 18, b: 28 };
    const labels = cfg.labels, data = cfg.data;
    const max = cfg.yMax || Math.max.apply(null, data) * 1.2;
    const slot = (w - pad.l - pad.r) / data.length;
    const bw = Math.min(34, slot * 0.5);
    const y = function (v) { return pad.t + (h - pad.t - pad.b) * (1 - v / max); };
    let grid = '';
    for (let i = 0; i <= 3; i++) {
      const yy = pad.t + ((h - pad.t - pad.b) * i) / 3;
      const val = max - (max * i) / 3;
      grid += '<line x1="' + pad.l + '" y1="' + yy + '" x2="' + (w - pad.r) + '" y2="' + yy + '" stroke="#eef2f8"/>';
      grid += '<text x="' + (pad.l - 7) + '" y="' + (yy + 3) + '" text-anchor="end" font-size="7.5" fill="#94a3b8" font-weight="600">' + (cfg.yFmt ? cfg.yFmt(val) : Math.round(val)) + '</text>';
    }
    let bars = '';
    data.forEach(function (v, i) {
      const cx = pad.l + slot * i + slot / 2;
      const yy = y(v);
      const gid = 'bg' + (chartUid++);
      bars += '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="' + (cfg.color || '#2563eb') + '"/><stop offset="1" stop-color="' + (cfg.color2 || '#93c5fd') + '"/></linearGradient></defs>' +
        '<rect x="' + (cx - bw / 2) + '" y="' + yy + '" width="' + bw + '" height="' + (h - pad.b - yy) + '" rx="5" fill="url(#' + gid + ')"/>' +
        '<text x="' + cx + '" y="' + (yy - 5) + '" text-anchor="middle" font-size="7.5" font-weight="700" fill="#526480">' + v + (cfg.suffix || '') + '</text>' +
        '<text x="' + cx + '" y="' + (h - 9) + '" text-anchor="middle" font-size="7.5" font-weight="600" fill="#94a3b8">' + labels[i] + '</text>';
    });
    return '<svg viewBox="0 0 ' + w + ' ' + h + '">' + grid + bars + '</svg>';
  }

  function sparkSVG(data, color) {
    const w = 160, h = 40, pad = 3;
    const max = Math.max.apply(null, data), min = Math.min.apply(null, data);
    const x = function (i) { return pad + (i * (w - pad * 2)) / (data.length - 1); };
    const y = function (v) { return h - pad - ((v - min) / (max - min || 1)) * (h - pad * 2); };
    const pts = data.map(function (v, i) { return [x(i), y(v)]; });
    const line = smoothPath(pts);
    const area = line + ' L' + x(data.length - 1) + ' ' + h + ' L' + x(0) + ' ' + h + ' Z';
    const gid = 'sp' + (chartUid++);
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none">' +
      '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + color + '" stop-opacity=".28"/><stop offset="1" stop-color="' + color + '" stop-opacity="0"/></linearGradient></defs>' +
      '<path d="' + area + '" fill="url(#' + gid + ')"/>' +
      '<path d="' + line + '" fill="none" stroke="' + color + '" stroke-width="1.8" stroke-linecap="round"/>' +
      '</svg>';
  }

  window.LLUI = {
    icon: icon,
    cityMapSVG: cityMapSVG,
    areaChart: areaChart,
    barChart: barChart,
    sparkSVG: sparkSVG
  };
})();
