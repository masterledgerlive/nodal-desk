/* LIVE STRIP — the slim live bar at the top of every nodal-desk page
   (David, 2026-11-29: Market / Chat toggle mirroring the Polymarket
   app, so nobody misses a call).
   MARKET half is polled CLIENT-SIDE from Polymarket's public Gamma
   API + Coinbase — the same data Polymarket itself shows, every ~5s.
   OUR half (Terry's calls, our lane's auto-buy ticket + tape) comes
   from livestrip.json: the fast copy on the nodal-livestrip Pages
   feed (republished by the house live daemon, ~60s cadence), with
   the same file on this site as fallback. No invented numbers: a
   field that has no source shows a dash, a stale feed says so. */
(function () {
  var mount = document.getElementById('livestrip');
  if (!mount) return;
  var FAST_JSON = 'https://masterledgerlive.github.io/nodal-livestrip/livestrip.json';
  var GAMMA = 'https://gamma-api.polymarket.com/events/slug/';
  var CB = 'https://api.exchange.coinbase.com/products/BTC-USD/ticker';

  var css = document.createElement('style');
  css.textContent = [
    '#livestrip{position:sticky;top:0;z-index:9999;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif}',
    '.ls-wrap{background:#0d1117;color:#e6edf3;border-bottom:2px solid #1f6feb;box-shadow:0 2px 10px rgba(0,0,0,.45)}',
    '.ls-bar{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;padding:6px 10px;font-size:13px}',
    '.ls-dot{color:#f85149;font-weight:700;animation:lsblink 1.6s infinite}',
    '@keyframes lsblink{0%,100%{opacity:1}50%{opacity:.25}}',
    '.ls-title{font-weight:700;letter-spacing:.3px}',
    '.ls-win{color:#8b949e;font-size:12px}',
    '.ls-tgt,.ls-cur{font-variant-numeric:tabular-nums}',
    '.ls-tgt b{color:#d29922}.ls-cur b{color:#e6edf3}',
    '.ls-up{color:#3fb950!important}.ls-dn{color:#f85149!important}',
    '.ls-cd{background:#1f6feb;color:#fff;border-radius:20px;padding:1px 9px;font-weight:700;font-variant-numeric:tabular-nums}',
    '.ls-bars{display:flex;height:10px;border-radius:5px;overflow:hidden;min-width:110px;flex:1 1 110px;max-width:260px}',
    '.ls-bars .u{background:#238636}.ls-bars .d{background:#da3633}',
    '.ls-pcts{font-size:12px;font-variant-numeric:tabular-nums;white-space:nowrap}',
    '.ls-tog{margin-left:auto;display:flex;gap:4px}',
    '.ls-tog button{background:#161b22;color:#8b949e;border:1px solid #30363d;border-radius:14px;padding:2px 12px;font-size:12px;cursor:pointer}',
    '.ls-tog button.on{background:#1f6feb;color:#fff;border-color:#1f6feb;font-weight:700}',
    '.ls-view{border-top:1px solid #21262d;padding:8px 10px;display:none}',
    '.ls-view.on{display:block}',
    '.ls-mkt{display:flex;flex-wrap:wrap;gap:10px 18px;align-items:flex-start}',
    '.ls-big{font-size:15px}.ls-big .p{font-size:20px;font-weight:700}',
    '.ls-barrow{display:flex;align-items:center;gap:8px;margin:3px 0;font-size:13px}',
    '.ls-barrow .tr{flex:1;height:14px;background:#21262d;border-radius:7px;overflow:hidden;min-width:130px}',
    '.ls-barrow .fl{height:100%}',
    '.ls-terry{font-size:12.5px;color:#c9d1d9;margin-top:4px}',
    '.ls-terry b.u{color:#3fb950}.ls-terry b.d{color:#f85149}',
    '.ls-pin{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:12.5px;color:#8b949e;padding-bottom:6px;border-bottom:1px dashed #30363d;margin-bottom:6px}',
    '.ls-pin b{color:#e6edf3}',
    '.ls-feed{max-height:320px;overflow-y:auto;display:flex;flex-direction:column;gap:6px}',
    '.ls-card{border:1px solid #30363d;border-left:4px solid #8b949e;border-radius:8px;padding:6px 9px;font-size:13px;background:#161b22}',
    '.ls-card .who{font-size:11px;color:#8b949e;letter-spacing:.4px}',
    '.ls-card.up{border-left-color:#3fb950}.ls-card.down{border-left-color:#f85149}',
    '.ls-card.pos{background:#0f2417;border-color:#238636;border-left:4px solid #3fb950}',
    '.ls-card.pos.down{background:#2a1215;border-color:#da3633;border-left-color:#f85149}',
    '.ls-card .val{font-variant-numeric:tabular-nums}',
    '.ls-join{font-size:12.5px;padding-top:6px}',
    '.ls-join a{color:#58a6ff;font-weight:700;text-decoration:none}',
    '.ls-stale{color:#d29922;font-weight:700}',
    'canvas.ls-chart{width:100%;height:72px;display:block;background:#0d1117;border:1px solid #21262d;border-radius:6px}'
  ].join('\n');
  document.head.appendChild(css);

  mount.innerHTML =
    '<div class="ls-wrap">' +
      '<div class="ls-bar">' +
        '<span class="ls-dot">● LIVE</span>' +
        '<span class="ls-title">BTC UP OR DOWN 5M</span>' +
        '<span class="ls-win" id="lsWin">—</span>' +
        '<span class="ls-tgt">Target <b id="lsTgt">—</b></span>' +
        '<span class="ls-cur">Current <b id="lsCur">—</b> <span id="lsDelta"></span></span>' +
        '<span class="ls-cd" id="lsCd">--:--</span>' +
        '<span class="ls-bars"><span class="u" id="lsBarU" style="width:50%"></span><span class="d" id="lsBarD" style="width:50%"></span></span>' +
        '<span class="ls-pcts"><span class="ls-up" id="lsPctU">Up —</span> · <span class="ls-dn" id="lsPctD">Down —</span></span>' +
        '<span class="ls-tog"><button id="lsBtnM" class="on">Market</button><button id="lsBtnC">Chat</button></span>' +
      '</div>' +
      '<div class="ls-view on" id="lsViewM">' +
        '<div class="ls-mkt">' +
          '<div style="flex:1 1 300px;min-width:260px"><canvas class="ls-chart" id="lsChart"></canvas>' +
          '<div class="ls-terry" id="lsTerry">TERRY — waiting for the house feed…</div></div>' +
          '<div style="flex:0 1 320px;min-width:230px">' +
            '<div class="ls-barrow"><span style="width:52px" class="ls-up">▲ Up</span><span class="tr"><span class="fl" id="lsBigU" style="display:block;background:#238636;width:50%"></span></span><b id="lsBigUPct">—</b></div>' +
            '<div class="ls-barrow"><span style="width:52px" class="ls-dn">▼ Down</span><span class="tr"><span class="fl" id="lsBigD" style="display:block;background:#da3633;width:50%"></span></span><b id="lsBigDPct">—</b></div>' +
            '<div class="ls-terry" id="lsLaneLine">OUR LANE — no ticket yet this window</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="ls-view" id="lsViewC">' +
        '<div class="ls-pin"><span>Target <b id="lsPinT">—</b></span><span>Current <b id="lsPinC">—</b></span><span>Closes in <b id="lsPinCd">--:--</b></span><span id="lsPinWin"></span><span id="lsStale"></span></div>' +
        '<div class="ls-feed" id="lsFeed"><div class="ls-card">The call tape loads from the house feed — Terry\'s calls and our auto-buy tickets land here as they fire.</div></div>' +
        '<div class="ls-join">👋 Watching with us? This is the Nintendo Kid crew\'s live desk — <a href="engine.html">Join the team → the Engine page</a> (bring your Muse; our codes are on it).</div>' +
      '</div>' +
    '</div>';

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function money(v, dp) { return v == null || isNaN(v) ? '—' : '$' + Number(v).toLocaleString('en-US', { minimumFractionDigits: dp == null ? 2 : dp, maximumFractionDigits: dp == null ? 2 : dp }); }
  function cents(v) { return v == null ? '—' : Math.round(v * 100) + '¢'; }
  var etFmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric' });
  var etTime = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit', hour12: true });

  var S = {
    view: 'market',
    wstart: 0, spot: null, upP: null, dnP: null,
    feed: null,          // livestrip.json
    samples: [],         // [elapsed_s, px] live chart samples
    posPrice: null       // outcome price for an open position in a past window
  };

  $('lsBtnM').onclick = function () { setView('market'); };
  $('lsBtnC').onclick = function () { setView('chat'); };
  function setView(v) {
    S.view = v;
    $('lsBtnM').className = v === 'market' ? 'on' : '';
    $('lsBtnC').className = v === 'chat' ? 'on' : '';
    $('lsViewM').className = 'ls-view' + (v === 'market' ? ' on' : '');
    $('lsViewC').className = 'ls-view' + (v === 'chat' ? ' on' : '');
    if (v === 'market') drawChart();
  }

  function curWindow() { var n = Math.floor(Date.now() / 1000); return n - (n % 300); }

  function winLabel(ws) {
    var a = new Date(ws * 1000), b = new Date((ws + 300) * 1000);
    var day = etFmt.format(a).toUpperCase();
    function t(d) { return etTime.format(d).replace(/\s/g, ''); }
    return day + ', ' + t(a) + '–' + t(b) + ' ET';
  }

  function tickCountdown() {
    var now = Date.now() / 1000, end = S.wstart + 300;
    var left = Math.max(0, Math.floor(end - now));
    var s = Math.floor(left / 60) + ':' + ('0' + (left % 60)).slice(-2);
    $('lsCd').textContent = s; $('lsPinCd').textContent = s;
  }
  setInterval(tickCountdown, 1000);

  /* ---------- market polls (client-side, ~5s) ---------- */
  function pollMarket() {
    var ws = curWindow();
    if (ws !== S.wstart) { S.wstart = ws; S.samples = []; S.posPrice = null; }
    fetch(GAMMA + 'btc-updown-5m-' + ws, { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (ev) {
        var m = (ev.markets || [])[0]; if (!m) return;
        var pr = JSON.parse(m.outcomePrices || '[]');
        if (pr.length === 2) { S.upP = parseFloat(pr[0]); S.dnP = parseFloat(pr[1]); renderMarket(); }
        if (m.question) $('lsWin').textContent = winLabel(ws);
      }).catch(function () {});
    fetch(CB, { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var px = parseFloat(j.price); if (!px) return;
        S.spot = px;
        var el = Math.floor(Date.now() / 1000) - S.wstart;
        if (!S.samples.length || S.samples[S.samples.length - 1][0] !== el)
          S.samples.push([el, px]);
        renderMarket();
      }).catch(function () {});
  }

  function ptb() { return S.feed && S.feed.window ? S.feed.window.ptb : null; }

  function renderMarket() {
    var t = ptb();
    if (t) { $('lsTgt').textContent = money(t); $('lsPinT').textContent = money(t); }
    if (S.spot) {
      $('lsCur').textContent = money(S.spot); $('lsPinC').textContent = money(S.spot);
      var d = $('lsDelta');
      if (t) {
        var diff = S.spot - t;
        d.textContent = (diff >= 0 ? '+' : '−') + money(Math.abs(diff)).slice(0);
        d.className = diff >= 0 ? 'ls-up' : 'ls-dn';
      }
    }
    if (S.upP != null && S.dnP != null) {
      var u = Math.round(S.upP * 1000) / 10, dn = Math.round(S.dnP * 1000) / 10;
      $('lsPctU').textContent = 'Up ' + u + '%'; $('lsPctD').textContent = 'Down ' + dn + '%';
      $('lsBarU').style.width = u + '%'; $('lsBarD').style.width = dn + '%';
      $('lsBigU').style.width = u + '%'; $('lsBigD').style.width = dn + '%';
      $('lsBigUPct').textContent = u + '%'; $('lsBigDPct').textContent = dn + '%';
    }
    drawChart();
    renderPositionValues();
  }

  function drawChart() {
    var cv = $('lsChart'); if (!cv || S.view !== 'market') return;
    var dpr = window.devicePixelRatio || 1;
    var W = cv.clientWidth, H = cv.clientHeight;
    if (!W) return;
    if (cv.width !== W * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
    var ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var pts = [];
    if (S.feed && S.feed.window && S.feed.window.path)
      pts = S.feed.window.path.slice();
    S.samples.forEach(function (s) { pts.push(s); });
    pts = pts.filter(function (p) { return p[1]; }).sort(function (a, b) { return a[0] - b[0]; });
    var t = ptb();
    if (!pts.length && !t) return;
    var vals = pts.map(function (p) { return p[1]; });
    if (t) vals.push(t);
    if (S.spot) vals.push(S.spot);
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    var pad = Math.max((hi - lo) * 0.25, 4); lo -= pad; hi += pad;
    function X(el) { return (el / 300) * (W - 8) + 4; }
    function Y(v) { return H - 6 - ((v - lo) / (hi - lo)) * (H - 12); }
    if (t) {
      ctx.strokeStyle = '#d29922'; ctx.setLineDash([5, 4]); ctx.beginPath();
      ctx.moveTo(0, Y(t)); ctx.lineTo(W, Y(t)); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#d29922'; ctx.font = '10px sans-serif';
      ctx.fillText('TARGET ' + money(t, 0), 6, Y(t) - 4);
    }
    if (pts.length > 1) {
      ctx.strokeStyle = (S.spot && t) ? (S.spot >= t ? '#3fb950' : '#f85149') : '#58a6ff';
      ctx.lineWidth = 1.6; ctx.beginPath();
      pts.forEach(function (p, i) { i ? ctx.lineTo(X(p[0]), Y(p[1])) : ctx.moveTo(X(p[0]), Y(p[1])); });
      ctx.stroke(); ctx.lineWidth = 1;
    }
  }

  /* ---------- house feed (livestrip.json, ~15s) ---------- */
  function pollFeed() {
    fetch(FAST_JSON + '?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .catch(function () { return fetch('livestrip.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); }); })
      .then(function (j) { S.feed = j; renderFeed(); pollPositionPrice(); })
      .catch(function () {});
  }

  function pollPositionPrice() {
    var pos = S.feed && S.feed.lane ? S.feed.lane.position : null;
    if (!pos || !pos.window) return;
    var ws = Math.floor(Date.parse(pos.window) / 1000);
    if (ws === S.wstart) { S.posPrice = pos.side === 'up' ? S.upP : S.dnP; renderPositionValues(); return; }
    fetch(GAMMA + 'btc-updown-5m-' + ws, { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (ev) {
        var m = (ev.markets || [])[0]; if (!m) return;
        var pr = JSON.parse(m.outcomePrices || '[]');
        if (pr.length === 2) { S.posPrice = parseFloat(pos.side === 'up' ? pr[0] : pr[1]); renderPositionValues(); }
      }).catch(function () {});
  }

  function sideB(side, pct) {
    if (!side) return '—';
    var cls = side === 'up' ? 'u' : 'd';
    return '<b class="' + cls + '">' + esc(String(side).toUpperCase()) + '</b>' + (pct != null ? ' ' + pct + '%' : '');
  }

  function renderFeed() {
    var F = S.feed; if (!F) return;
    var built = F.built_at ? Date.parse(F.built_at) / 1000 : 0;
    var stale = !built || (Date.now() / 1000 - built > 180);
    $('lsStale').innerHTML = stale ? '<span class="ls-stale">HOUSE FEED STALE</span> (last ' + esc(F.built_et || '—') + ')' : '';
    $('lsPinWin').textContent = F.window ? F.window.label_et : '';
    var T = F.terry || {}, L = F.lane || {};
    var lean = T.lean || {}, fc = T.first_call, lk = T.lock;
    $('lsTerry').innerHTML = 'TERRY — LEAN ' + sideB(lean.side, lean.probability) +
      ' · FIRST CALL ' + (fc ? sideB(fc.side, fc.probability) + ' @ ' + cents(fc.ask) : '—') +
      ' · LOCK ' + (lk ? sideB(lk.side, lk.probability) : '—') +
      (T.last_window && T.last_window.result_side ? ' · last window settled ' + esc(String(T.last_window.result_side).toUpperCase()) : '');
    var cur = L.current;
    $('lsLaneLine').innerHTML = cur && cur.status === 'PLAYED'
      ? 'OUR LANE — 🎟️ AUTO-BUY <b>' + esc(String(cur.side || '').toUpperCase()) + '</b> @ ' + cents(cur.entry_price) + ' · ' + money(cur.stake) + (cur.result ? ' · ' + esc(cur.result) + (cur.profit != null ? ' ' + (cur.profit >= 0 ? '+' : '') + cur.profit : '') : ' · riding to settlement')
      : 'OUR LANE — ' + (L.record ? 'record ' + (L.record.w || 0) + 'W–' + (L.record.l || 0) + 'L · pot ' + money(L.pot) + ' · ' : '') + 'no ticket yet this window';

    var h = '';
    var pos = L.position;
    if (pos) {
      h += '<div class="ls-card pos ' + esc(pos.side || '') + '" id="lsPosCard">' +
        '<span class="who">🎟️ OUR AUTO-BUY TICKET · ' + esc(pos.window_et || '') + (pos.status === 'PENDING_FILL' ? ' · FILL PENDING' : ' · LIVE') + '</span><br>' +
        '<b>' + esc(String(pos.side || '').toUpperCase()) + '</b> @ ' + cents(pos.entry_price) +
        ' · cost ' + money(pos.stake) + ' · ' + (pos.shares ? pos.shares + ' shares' : '') + '<br>' +
        '<span class="val">Current value <b id="lsPosVal">…</b> <span id="lsPosPnl"></span></span></div>';
    }
    (F.tape || []).forEach(function (e) {
      var icon = e.kind === 'first_call' ? '📣' : e.kind === 'lock' || e.kind === 'last_lock' ? '🔒' : e.kind === 'result' ? '🏁' : '🎟️';
      h += '<div class="ls-card ' + esc(e.side || '') + '"><span class="who">' + icon + ' ' + esc(e.who || '') + (e.t_et ? ' · ' + esc(e.t_et) : '') + '</span><br>' + esc(e.text || '') + '</div>';
    });
    if (!h) h = '<div class="ls-card">Quiet so far this window — the tape fills as Terry calls and our lane fires.</div>';
    $('lsFeed').innerHTML = h;
    renderMarket();
  }

  function renderPositionValues() {
    var el = $('lsPosVal'); if (!el || !S.feed || !S.feed.lane) return;
    var pos = S.feed.lane.position; if (!pos || !pos.shares) return;
    var px = S.posPrice;
    if (px == null) {
      var ws = Math.floor(Date.parse(pos.window) / 1000);
      if (ws === S.wstart) px = pos.side === 'up' ? S.upP : S.dnP;
    }
    if (px == null) return;
    var val = pos.shares * px;
    el.textContent = money(val);
    var pnl = val - (pos.stake || 0);
    var p = $('lsPosPnl');
    p.textContent = '(' + (pnl >= 0 ? '+' : '−') + money(Math.abs(pnl)).slice(0) + ')';
    p.className = pnl >= 0 ? 'ls-up' : 'ls-dn';
  }

  pollMarket(); pollFeed();
  setInterval(pollMarket, 5000);
  setInterval(pollFeed, 15000);
  setInterval(function () { if (S.view === 'market') drawChart(); }, 5000);
})();
