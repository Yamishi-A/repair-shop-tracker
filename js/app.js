/* TechBench: app logic */
const STATUSES = [
  { name: "Diagnosing", c: "var(--s-diag)" }, { name: "Waiting for Parts", c: "var(--s-parts)" },
  { name: "In Progress", c: "var(--s-prog)" }, { name: "Ready for Pickup", c: "var(--s-ready)" },
  { name: "Completed", c: "var(--s-done)" },
];
const PRI = { urgent: 0, high: 1, normal: 2 };
const $ = id => document.getElementById(id);
const esc = s => Printer.escape(s);
const eur = n => "€" + n.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

document.addEventListener("DOMContentLoaded", () => {
  let tickets = Storage.getTickets(), filter = "ALL", query = "", sort = "newest", toastTimer, lastFocus;

  const secs = t => t.secondsSpent + (t.timerStartedAt ? Math.floor((Date.now() - t.timerStartedAt) / 1000) : 0);
  const clock = s => `${String(Math.floor(s / 3600)).padStart(2, "0")}:${String(Math.floor(s % 3600 / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  const short = s => `${Math.floor(s / 3600)}h ${Math.floor(s % 3600 / 60)}m`;
  const commit = () => { Storage.saveTickets(tickets); render(); };

  function toast(msg, undo) {
    const el = $("toast"); clearTimeout(toastTimer);
    el.innerHTML = `<span>${esc(msg)}</span>${undo ? "<button>Undo</button>" : ""}`;
    if (undo) el.querySelector("button").onclick = () => { undo(); el.classList.add("hidden"); };
    el.classList.remove("hidden"); toastTimer = setTimeout(() => el.classList.add("hidden"), 6000);
  }

  function ageOf(t) {
    const d = Math.floor((Date.now() - t.createdAt) / 864e5);
    return { text: d === 0 ? "Today" : d === 1 ? "1 day" : d + " days", old: t.status !== "Completed" && t.status !== "Ready for Pickup" && d >= 7 };
  }

  function visible() {
    const q = query.trim().toLowerCase();
    const by = {
      newest: (a, b) => b.createdAt - a.createdAt, oldest: (a, b) => a.createdAt - b.createdAt,
      priority: (a, b) => PRI[a.priority] - PRI[b.priority] || b.createdAt - a.createdAt,
      revenue: (a, b) => b.amountEarned - a.amountEarned,
    };
    return tickets.filter(t => (filter === "ALL" || t.status === filter) &&
      (!q || [t.ticketNumber, t.customerName, t.customerPhone, t.deviceName, t.deviceSerial, t.deviceIssue].join(" ").toLowerCase().includes(q))).sort(by[sort]);
  }

  function renderStats() {
    const total = tickets.reduce((s, t) => s + secs(t), 0);
    const rev = tickets.reduce((s, t) => s + t.amountEarned, 0), cost = tickets.reduce((s, t) => s + t.partsCost, 0);
    $("statActive").textContent = tickets.filter(t => !["Completed", "Ready for Pickup"].includes(t.status)).length;
    $("statReady").textContent = tickets.filter(t => t.status === "Ready for Pickup").length;
    $("statTime").textContent = short(total);
    $("statRevenue").textContent = eur(rev);
    $("statProfit").textContent = cost ? `${eur(rev - cost)} after parts` : "";
  }

  function renderTabs() {
    const n = s => s === "ALL" ? tickets.length : tickets.filter(t => t.status === s).length;
    $("filterTabs").innerHTML = [{ name: "ALL" }, ...STATUSES].map(s =>
      `<button class="tab ${filter === s.name ? "active" : ""}" data-status="${esc(s.name)}">${s.name === "ALL" ? "All" : esc(s.name)}<span class="n">${n(s.name)}</span></button>`).join("");
  }

  function card(t) {
    const st = STATUSES.find(s => s.name === t.status) || STATUSES[0], a = ageOf(t), next = STATUSES[STATUSES.indexOf(st) + 1], run = !!t.timerStartedAt;
    return `<article class="ticket ${run ? "running" : ""}" style="--sc:${st.c}" data-id="${t.id}">
      <div class="t-head"><span class="t-no">#${t.ticketNumber} · ${new Date(t.createdAt).toLocaleDateString("en-GB")}</span>
        <h3 class="t-device">${esc(t.deviceName)}</h3>
        <span class="t-cust">${esc(t.customerName)} · <a href="tel:${esc(t.customerPhone)}">${esc(t.customerPhone)}</a></span></div>
      <div class="chips"><span class="chip">${esc(t.status)}</span>
        ${t.priority !== "normal" ? `<span class="chip pri-${t.priority}">${t.priority === "urgent" ? "Urgent" : "High priority"}</span>` : ""}
        <span class="chip age ${a.old ? "old" : ""}">${a.old ? "Open " : ""}${a.text}</span></div>
      <p class="t-issue">${esc(t.deviceIssue)}</p>
      ${t.techNotes ? `<p class="t-notes">${esc(t.techNotes)}</p>` : ""}
      ${t.deviceSerial ? `<div class="t-serial">${esc(t.deviceSerial)}</div>` : ""}
      <div class="t-foot">
        <div class="t-money">${eur(t.amountEarned)}<small>${t.partsCost ? `${eur(t.amountEarned - t.partsCost)} profit` : "no parts cost"}</small></div>
        <button class="timer ${run ? "on" : ""}" data-act="timer" aria-label="${run ? "Pause" : "Start"} timer"><i></i><span class="live-time" data-id="${t.id}">${clock(secs(t))}</span></button>
      </div>
      <div class="t-actions">
        ${next ? `<button class="btn btn-sm btn-primary" data-act="advance">${next.name === "Completed" ? "Mark completed" : "→ " + esc(next.name)}</button>` : ""}
        <button class="btn btn-sm" data-act="print">Receipt</button>
        <button class="btn btn-sm" data-act="edit">Edit</button>
        <button class="btn btn-sm btn-danger" data-act="delete">Delete</button>
      </div></article>`;
  }

  function render() {
    renderStats(); renderTabs();
    const list = visible();
    $("ticketsContainer").innerHTML = list.length ? list.map(card).join("") :
      `<div class="empty"><strong>${tickets.length ? "No tickets match" : "No repairs yet"}</strong>${tickets.length ? "Try a different search or status." : "Press N or choose “New Ticket” to log the first device."}</div>`;
  }

  /* live timers: update text only, no re-render */
  setInterval(() => {
    if (!tickets.some(t => t.timerStartedAt)) return;
    tickets.forEach(t => { if (t.timerStartedAt) { const el = document.querySelector(`.live-time[data-id="${t.id}"]`); if (el) el.textContent = clock(secs(t)); } });
    renderStats();
  }, 1000);

  /* modal */
  function openModal(t) {
    lastFocus = document.activeElement; $("ticketForm").reset();
    $("modalTitle").textContent = t ? `Edit ticket #${t.ticketNumber}` : "New repair ticket";
    $("ticketId").value = t ? t.id : "";
    if (t) {
      ["customerName", "customerPhone", "deviceName", "deviceSerial", "status", "priority", "amountEarned", "partsCost", "deviceIssue", "techNotes"].forEach(k => $(k).value = t[k]);
      const s = secs(t); $("manualHours").value = Math.floor(s / 3600); $("manualMinutes").value = Math.floor(s % 3600 / 60);
    }
    $("ticketModal").classList.remove("hidden"); $("customerName").focus();
  }
  function closeModal() { $("ticketModal").classList.add("hidden"); if (lastFocus) lastFocus.focus(); }

  $("ticketForm").addEventListener("submit", e => {
    e.preventDefault();
    const id = $("ticketId").value, v = k => $(k).value;
    const manual = (parseInt(v("manualHours"), 10) || 0) * 3600 + Math.min(59, parseInt(v("manualMinutes"), 10) || 0) * 60;
    const data = {
      customerName: v("customerName").trim(), customerPhone: v("customerPhone").trim(), deviceName: v("deviceName").trim(),
      deviceSerial: v("deviceSerial").trim(), status: v("status"), priority: v("priority"),
      amountEarned: Math.max(0, parseFloat(v("amountEarned")) || 0), partsCost: Math.max(0, parseFloat(v("partsCost")) || 0),
      deviceIssue: v("deviceIssue").trim(), techNotes: v("techNotes").trim(),
    };
    if (id) {
      const t = tickets.find(x => x.id === id), s = secs(t);
      const changed = Math.abs(manual - Math.floor(s / 60) * 60) >= 60;   // only override time if the user edited it
      Object.assign(t, data);
      if (changed) { t.secondsSpent = manual; if (t.timerStartedAt) t.timerStartedAt = Date.now(); }
    } else {
      tickets.push({ ...Storage.normalize({ id: crypto.randomUUID(), createdAt: Date.now(), ...data, secondsSpent: manual }), ticketNumber: Storage.getNextTicketNumber() });
    }
    commit(); closeModal(); toast(id ? "Ticket saved" : "Ticket created");
  });

  /* events */
  $("status").innerHTML = STATUSES.map(s => `<option>${s.name}</option>`).join("");
  $("newTicketBtn").onclick = () => openModal();
  $("closeModalBtn").onclick = $("cancelModalBtn").onclick = closeModal;
  $("ticketModal").addEventListener("mousedown", e => { if (e.target.id === "ticketModal") closeModal(); });
  $("searchInput").addEventListener("input", e => { query = e.target.value; render(); });
  $("sortSelect").addEventListener("change", e => { sort = e.target.value; render(); });
  $("filterTabs").addEventListener("click", e => { const b = e.target.closest(".tab"); if (b) { filter = b.dataset.status; render(); } });

  $("ticketsContainer").addEventListener("click", e => {
    const btn = e.target.closest("[data-act]"); if (!btn) return;
    const t = tickets.find(x => x.id === btn.closest(".ticket").dataset.id), act = btn.dataset.act;
    if (act === "timer") {
      if (t.timerStartedAt) { t.secondsSpent = secs(t); t.timerStartedAt = null; } else t.timerStartedAt = Date.now();
      commit();
    }
    if (act === "edit") openModal(t);
    if (act === "print") Printer.printTicket(t, short(secs(t)));
    if (act === "advance") {
      const before = t.status; t.status = STATUSES[STATUSES.findIndex(s => s.name === t.status) + 1].name;
      if (t.status === "Completed" && t.timerStartedAt) { t.secondsSpent = secs(t); t.timerStartedAt = null; }
      commit(); toast(`#${t.ticketNumber} moved to ${t.status}`, () => { t.status = before; commit(); });
    }
    if (act === "delete") {
      const snap = [...tickets]; tickets = tickets.filter(x => x !== t); commit();
      toast(`Ticket #${t.ticketNumber} deleted`, () => { tickets = snap; commit(); });
    }
  });

  $("exportBtn").onclick = () => Storage.exportJSON();
  $("csvBtn").onclick = () => Storage.exportCSV(tickets, secs);
  $("importInput").addEventListener("change", e => {
    const f = e.target.files[0]; if (!f) return;
    Storage.importJSON(f, n => { tickets = Storage.getTickets(); render(); toast(`Imported ${n} tickets`); });
    e.target.value = "";
  });

  /* theme (dark by default, like v1) + shortcuts */
  const root = document.documentElement;
  root.dataset.theme = localStorage.getItem("techbench_theme") || "dark";
  $("themeBtn").onclick = () => { root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark"; localStorage.setItem("techbench_theme", root.dataset.theme); };
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") closeModal();
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || e.metaKey || e.ctrlKey || !$("ticketModal").classList.contains("hidden")) return;
    if (e.key === "n") { e.preventDefault(); openModal(); }
    if (e.key === "/") { e.preventDefault(); $("searchInput").focus(); }
  });
  window.addEventListener("beforeunload", () => Storage.saveTickets(tickets));

  render();
});
