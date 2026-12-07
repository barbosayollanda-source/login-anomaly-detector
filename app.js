(() => {
  const DEMO_EVENTS = [
    ["2026-12-07T06:15:00Z", "carla", "192.0.2.44", "success"],
    ["2026-12-07T07:02:00Z", "diego", "198.51.100.21", "success"],
    ["2026-12-07T07:55:00Z", "ana", "203.0.113.10", "success"],
    ["2026-12-07T08:12:00Z", "ana", "203.0.113.10", "failed"],
    ["2026-12-07T08:13:00Z", "ana", "203.0.113.10", "failed"],
    ["2026-12-07T08:15:00Z", "ana", "203.0.113.10", "failed"],
    ["2026-12-07T08:17:00Z", "ana", "203.0.113.10", "failed"],
    ["2026-12-07T08:18:00Z", "ana", "203.0.113.10", "failed"],
    ["2026-12-07T08:22:00Z", "ana", "203.0.113.10", "success"],
    ["2026-12-07T08:31:00Z", "diego", "198.51.100.21", "success"],
    ["2026-12-07T09:04:00Z", "carla", "192.0.2.44", "success"],
    ["2026-12-07T09:18:00Z", "elisa", "203.0.113.58", "success"],
    ["2026-12-07T09:41:00Z", "bruno", "198.51.100.8", "failed"],
    ["2026-12-07T09:42:00Z", "bruno", "198.51.100.9", "failed"],
    ["2026-12-07T09:44:00Z", "bruno", "198.51.100.10", "failed"],
    ["2026-12-07T09:51:00Z", "bruno", "198.51.100.8", "success"],
    ["2026-12-07T10:26:00Z", "diego", "198.51.100.21", "success"],
    ["2026-12-07T11:03:00Z", "elisa", "203.0.113.58", "success"],
    ["2026-12-07T12:17:00Z", "ana", "203.0.113.10", "success"],
    ["2026-12-07T13:02:00Z", "carla", "192.0.2.44", "success"],
    ["2026-12-07T14:38:00Z", "diego", "198.51.100.21", "failed"],
    ["2026-12-07T15:12:00Z", "diego", "198.51.100.21", "success"],
    ["2026-12-07T16:21:00Z", "elisa", "203.0.113.58", "success"],
    ["2026-12-07T18:06:00Z", "bruno", "198.51.100.8", "success"],
    ["2026-12-07T19:32:00Z", "carla", "192.0.2.44", "success"],
    ["2026-12-07T23:45:00Z", "carla", "192.0.2.44", "success"],
    ["2026-12-08T04:31:00Z", "elisa", "203.0.113.58", "success"],
  ].map(([timestamp, username, ip, status]) => ({ timestamp, username, ip, status }));

  const state = {
    events: DEMO_EVENTS,
    alerts: [],
    source: "login_events.csv",
    demo: true,
    filter: "all",
    query: "",
    visibleRows: 8,
    settings: { failureThreshold: 5, windowMinutes: 10, ipThreshold: 3 },
  };
  const $ = (selector) => document.querySelector(selector);
  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
  const initials = (name) => String(name).split(/[._\s-]+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join("") || "?";
  const timestamp = (value) => {
    const raw = String(value).trim();
    const normalized = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw) ? raw : `${raw.replace(" ", "T")}Z`;
    const date = new Date(normalized);
    return Number.isNaN(date.getTime()) ? null : date;
  };
  const formatTime = (value, full = false) => {
    const date = timestamp(value);
    if (!date) return "—";
    const opts = full ? { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" } : { hour: "2-digit", minute: "2-digit", timeZone: "UTC" };
    return new Intl.DateTimeFormat("pt-BR", opts).format(date).replace(" de ", " ");
  };
  const showToast = (message) => {
    const toast = $("#toast");
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(showToast.timeout);
    showToast.timeout = setTimeout(() => toast.classList.remove("show"), 3400);
  };

  function parseCsv(text) {
    const rows = [];
    let row = [], cell = "", quoted = false;
    const source = text.replace(/^\uFEFF/, "");
    for (let i = 0; i < source.length; i += 1) {
      const char = source[i], next = source[i + 1];
      if (char === '"' && quoted && next === '"') { cell += '"'; i += 1; }
      else if (char === '"') quoted = !quoted;
      else if (char === "," && !quoted) { row.push(cell); cell = ""; }
      else if ((char === "\n" || char === "\r") && !quoted) {
        if (char === "\r" && next === "\n") i += 1;
        row.push(cell); cell = "";
        if (row.some((part) => part.trim() !== "")) rows.push(row);
        row = [];
      } else cell += char;
    }
    if (quoted) throw new Error("O CSV tem uma aspa sem fechamento. Confira o arquivo e tente novamente.");
    row.push(cell);
    if (row.some((part) => part.trim() !== "")) rows.push(row);
    if (rows.length < 2) throw new Error("O CSV precisa ter um cabeçalho e pelo menos uma linha de eventos.");
    const headers = rows[0].map((header) => header.trim().toLowerCase());
    const required = ["timestamp", "username", "ip", "status"];
    const missing = required.filter((key) => !headers.includes(key));
    if (missing.length) throw new Error(`Colunas ausentes no CSV: ${missing.join(", ")}.`);
    const index = Object.fromEntries(required.map((key) => [key, headers.indexOf(key)]));
    const events = rows.slice(1).map((cells) => ({
      timestamp: (cells[index.timestamp] || "").trim(),
      username: (cells[index.username] || "").trim(),
      ip: (cells[index.ip] || "").trim(),
      status: (cells[index.status] || "").trim().toLowerCase(),
    })).filter((event) => timestamp(event.timestamp) && event.username && event.ip && ["success", "failed"].includes(event.status));
    if (!events.length) throw new Error("Nenhum evento válido. Use status success ou failed e datas reconhecidas.");
    return events.sort((a, b) => timestamp(a.timestamp) - timestamp(b.timestamp));
  }

  function analyze(events, settings) {
    const alerts = [];
    const failedByUser = new Map();
    for (const event of events) {
      if (event.status !== "failed") continue;
      const group = failedByUser.get(event.username) || [];
      group.push(event);
      failedByUser.set(event.username, group);
    }
    for (const [username, group] of failedByUser) {
      group.sort((a, b) => timestamp(a.timestamp) - timestamp(b.timestamp));
      let left = 0, thresholdCrossed = false;
      for (let right = 0; right < group.length; right += 1) {
        const current = timestamp(group[right].timestamp);
        while (current - timestamp(group[left].timestamp) > settings.windowMinutes * 60_000) left += 1;
        const count = right - left + 1;
        if (count >= settings.failureThreshold && !thresholdCrossed) {
          alerts.push({ type: "muitas_falhas", username, timestamp: group[right].timestamp, count, detail: `${count} falhas em até ${settings.windowMinutes} minutos` });
          thresholdCrossed = true;
        } else if (count < settings.failureThreshold) thresholdCrossed = false;
      }
      const distinctIps = new Set(group.map((event) => event.ip));
      if (distinctIps.size >= settings.ipThreshold) {
        const latest = group.reduce((a, b) => timestamp(a.timestamp) > timestamp(b.timestamp) ? a : b);
        alerts.push({ type: "varios_ips", username, timestamp: latest.timestamp, count: distinctIps.size, detail: `Falhas vindas de ${distinctIps.size} IPs distintos` });
      }
    }
    for (const event of events) {
      const hour = timestamp(event.timestamp).getUTCHours();
      if (hour < 8 || hour >= 21) alerts.push({ type: "horario_incomum", username: event.username, ip: event.ip, timestamp: event.timestamp, count: 1, detail: "Evento fora do intervalo 08:00–20:59 UTC" });
    }
    return alerts.sort((a, b) => timestamp(b.timestamp) - timestamp(a.timestamp));
  }

  function level(alert) { return alert.type === "muitas_falhas" ? "CRÍTICO" : alert.type === "varios_ips" ? "ELEVADO" : "MÉDIO"; }
  function alertTitle(alert) { return alert.type === "muitas_falhas" ? "Múltiplas falhas de login" : alert.type === "varios_ips" ? "Falhas de vários endereços IP" : "Acesso fora do horário"; }
  function alertSvg() { return '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3 18 17H2L10 3Z"/><path d="M10 7v4M10 14v.1"/></svg>'; }

  function renderMetrics() {
    const failures = state.events.filter((event) => event.status === "failed").length;
    const impacted = new Set(state.alerts.map((alert) => alert.username));
    const critical = state.alerts.filter((alert) => alert.type === "muitas_falhas").length;
    const elevated = state.alerts.filter((alert) => alert.type === "varios_ips").length;
    const failedRate = state.events.length ? Math.round((failures / state.events.length) * 100) : 0;
    $("#metric-events").textContent = state.events.length.toLocaleString("pt-BR");
    $("#metric-failures").textContent = failures.toLocaleString("pt-BR");
    $("#metric-failure-rate").textContent = `${failedRate}%`;
    $("#metric-alerts").textContent = state.alerts.length.toLocaleString("pt-BR");
    $("#metric-severity").textContent = critical ? `${critical} crítico${critical > 1 ? "s" : ""}` : elevated ? `${elevated} elevado${elevated > 1 ? "s" : ""}` : "Sem alertas críticos";
    $("#metric-accounts").textContent = impacted.size.toLocaleString("pt-BR");
    $("#nav-alert-count").textContent = state.alerts.length;
    $("#priority-count").textContent = state.alerts.length;
    $("#all-count").textContent = state.events.length;
    $("#failed-count").textContent = failures;
    $("#chart-total").textContent = state.events.length.toLocaleString("pt-BR");
    $("#source-filename").textContent = state.source;
    $("#source-text").firstChild.textContent = state.demo ? "Dados sintéticos de demonstração " : "Arquivo analisado localmente ";
  }

  function renderChart() {
    const hours = Array.from({ length: 24 }, () => ({ success: 0, failed: 0 }));
    for (const event of state.events) hours[timestamp(event.timestamp).getUTCHours()][event.status] += 1;
    const peak = Math.max(1, ...hours.map((hour) => hour.success + hour.failed));
    const topScale = Math.ceil(peak / 2) * 2 || 2;
    $("#chart-y3").textContent = topScale.toLocaleString("pt-BR");
    $("#chart-y2").textContent = Math.ceil(topScale * 2 / 3).toLocaleString("pt-BR");
    $("#chart-y1").textContent = Math.ceil(topScale / 3).toLocaleString("pt-BR");
    $("#bar-chart").innerHTML = hours.map((hour, index) => {
      const success = (hour.success / topScale) * 100, failed = (hour.failed / topScale) * 100;
      const total = hour.success + hour.failed;
      return `<div class="bar-group" data-tip="${String(index).padStart(2, "0")}:00 · ${total} eventos"><i class="bar success" style="height:${success}%"></i><i class="bar failed" style="height:${failed}%"></i></div>`;
    }).join("");
  }

  function renderPriorities() {
    const host = $("#priority-list");
    if (!state.alerts.length) {
      host.innerHTML = '<div class="no-alerts"><span>✓</span><b>Nenhuma anomalia encontrada</b><small>Os eventos não ultrapassam os limites definidos.</small></div>';
      return;
    }
    host.innerHTML = state.alerts.slice(0, 4).map((alert) => {
      const severity = level(alert), medium = severity === "MÉDIO";
      return `<div class="priority-item"><span class="priority-icon ${medium ? "medium" : ""}">${alertSvg()}</span><span class="priority-copy"><b>${escapeHtml(alertTitle(alert))}</b><small>${escapeHtml(alert.username)} · ${escapeHtml(alert.detail)}</small></span><span class="priority-meta"><span class="severity-pill ${medium ? "medium" : ""}">${severity}</span><span class="priority-time">${formatTime(alert.timestamp)}</span></span></div>`;
    }).join("");
  }

  function eventAnalysis(event) {
    const alerts = state.alerts.filter((alert) => alert.username === event.username && (alert.type !== "horario_incomum" || alert.timestamp === event.timestamp));
    if (!alerts.length) return '<span class="event-analysis"><i></i>Normal</span>';
    const types = [...new Set(alerts.map((alert) => alert.type))];
    const text = types.includes("muitas_falhas") ? "Pico de falhas" : types.includes("varios_ips") ? "Múltiplos IPs" : "Horário incomum";
    return `<span class="event-analysis flagged"><i></i>${text}</span>`;
  }

  function renderEvents() {
    const filtered = state.events.filter((event) => {
      const matchesFilter = state.filter === "all" || event.status === state.filter;
      const query = state.query.toLowerCase();
      return matchesFilter && (!query || `${event.username} ${event.ip} ${event.status}`.toLowerCase().includes(query));
    }).slice().sort((a, b) => timestamp(b.timestamp) - timestamp(a.timestamp));
    const rows = filtered.slice(0, state.visibleRows);
    $("#event-rows").innerHTML = rows.map((event) => {
      const failed = event.status === "failed";
      return `<tr><td><span class="event-status ${failed ? "failed" : ""}"><i></i>${failed ? "FALHA" : "SUCESSO"}</span></td><td><span class="user-cell"><span class="user-avatar">${escapeHtml(initials(event.username))}</span>${escapeHtml(event.username)}</span></td><td><span class="ip-cell">${escapeHtml(event.ip)}</span></td><td><span class="time-cell">${formatTime(event.timestamp, true)}</span></td><td>${eventAnalysis(event)}</td></tr>`;
    }).join("");
    $("#event-empty").hidden = rows.length !== 0;
    $("#event-range").textContent = filtered.length ? `Exibindo ${rows.length} de ${filtered.length} eventos` : "0 eventos";
    $("#show-more").hidden = filtered.length <= state.visibleRows;
  }

  function render() {
    state.alerts = analyze(state.events, state.settings);
    $("#rule-failure-value").textContent = state.settings.failureThreshold;
    $("#rule-window-value").textContent = state.settings.windowMinutes;
    $("#rule-ip-value").textContent = state.settings.ipThreshold;
    renderMetrics(); renderChart(); renderPriorities(); renderEvents();
  }

  function exportAlerts() {
    const columns = ["timestamp", "tipo", "usuario", "quantidade", "detalhe"];
    const quote = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
    const csv = [columns.join(","), ...state.alerts.map((alert) => [alert.timestamp, alert.type, alert.username, alert.count, alert.detail].map(quote).join(","))].join("\r\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    link.download = "alertas-login.csv"; link.click(); URL.revokeObjectURL(link.href);
    showToast("Relatório de alertas exportado.");
  }

  $("#import-trigger").addEventListener("click", () => $("#csv-file").click());
  $("#csv-file").addEventListener("change", async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const parsed = parseCsv(await file.text());
      state.events = parsed; state.source = file.name; state.demo = false; state.visibleRows = 8; state.filter = "all"; state.query = "";
      $("#event-search").value = "";
      $(".filter-tab.active")?.classList.remove("active");
      document.querySelector('[data-filter="all"]').classList.add("active");
      render(); showToast(`${parsed.length} eventos analisados localmente.`);
    } catch (error) { showToast(error.message || "Não foi possível ler este CSV."); }
    event.target.value = "";
  });
  $("#reset-demo").addEventListener("click", () => {
    state.events = DEMO_EVENTS; state.source = "login_events.csv"; state.demo = true; state.filter = "all"; state.query = ""; state.visibleRows = 8;
    $("#event-search").value = "";
    document.querySelectorAll(".filter-tab").forEach((tab) => tab.classList.toggle("active", tab.dataset.filter === "all"));
    $("#failure-threshold").value = state.settings.failureThreshold = 5;
    $("#window-minutes").value = state.settings.windowMinutes = 10;
    $("#ip-threshold").value = state.settings.ipThreshold = 3;
    render(); showToast("Demonstração restaurada com dados sintéticos.");
  });
  $("#event-search").addEventListener("input", (event) => { state.query = event.target.value.trim(); state.visibleRows = 8; renderEvents(); });
  document.querySelectorAll(".filter-tab").forEach((tab) => tab.addEventListener("click", () => {
    state.filter = tab.dataset.filter; state.visibleRows = 8;
    document.querySelectorAll(".filter-tab").forEach((item) => item.classList.toggle("active", item === tab));
    renderEvents();
  }));
  $("#show-more").addEventListener("click", () => { state.visibleRows += 8; renderEvents(); });
  $("#export-alerts").addEventListener("click", exportAlerts);
  $("#apply-rules").addEventListener("click", () => {
    const failureThreshold = Number($("#failure-threshold").value), windowMinutes = Number($("#window-minutes").value), ipThreshold = Number($("#ip-threshold").value);
    if (![failureThreshold, windowMinutes, ipThreshold].every((value) => Number.isInteger(value) && value > 0)) { showToast("Informe limites inteiros maiores que zero."); return; }
    state.settings = { failureThreshold, windowMinutes, ipThreshold };
    render(); showToast("Regras atualizadas e eventos reanalisados.");
  });
  render();
})();
