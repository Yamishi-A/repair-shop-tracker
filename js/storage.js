/* Storage: same keys and ticket shape as v1, so existing tickets and backups keep working. */
const STORAGE_KEY = "techbench_repair_tickets_v1";
const COUNTER_KEY = "techbench_ticket_counter_v1";

const Storage = {
  normalize(t, i = 0) {
    const n = v => Math.max(0, parseFloat(v) || 0);
    const str = v => String(v ?? "").trim();
    return {
      id: str(t.id) || (crypto.randomUUID ? crypto.randomUUID() : Date.now() + "-" + i),
      ticketNumber: parseInt(t.ticketNumber, 10) || 0,
      createdAt: Number(t.createdAt) || Date.parse(t.createdAt) || Date.now(),
      customerName: str(t.customerName), customerPhone: str(t.customerPhone),
      deviceName: str(t.deviceName), deviceSerial: str(t.deviceSerial),
      deviceIssue: str(t.deviceIssue), techNotes: str(t.techNotes),
      status: str(t.status) || "Diagnosing",
      priority: ["normal", "high", "urgent"].includes(t.priority) ? t.priority : "normal",
      amountEarned: n(t.amountEarned), partsCost: n(t.partsCost),
      secondsSpent: Math.floor(n(t.secondsSpent)),
      timerStartedAt: Number(t.timerStartedAt) || null,
    };
  },

  getTickets() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return this.ensureNumbers((raw ? JSON.parse(raw) : []).map((t, i) => this.normalize(t, i)));
    } catch (err) { console.error("Failed to read tickets:", err); return []; }
  },

  saveTickets(tickets) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(tickets)); return true; }
    catch (err) { alert("Could not save: browser storage is full or blocked. Export a backup now."); return false; }
  },

  ensureNumbers(list) {                       // give every ticket a unique number
    const seen = new Set(); let max = list.reduce((m, t) => Math.max(m, t.ticketNumber), 1000);
    [...list].sort((a, b) => a.createdAt - b.createdAt).forEach(t => {
      if (!t.ticketNumber || seen.has(t.ticketNumber)) t.ticketNumber = ++max;
      seen.add(t.ticketNumber);
    });
    const counter = parseInt(localStorage.getItem(COUNTER_KEY) || "1000", 10);
    if (max > counter) localStorage.setItem(COUNTER_KEY, String(max));
    return list;
  },

  getNextTicketNumber() {
    const next = parseInt(localStorage.getItem(COUNTER_KEY) || "1000", 10) + 1;
    localStorage.setItem(COUNTER_KEY, String(next));
    return next;
  },

  _download(name, text, type) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  _stamp: () => new Date().toISOString().slice(0, 10),

  exportJSON() {
    const data = { app: "techbench", exportedAt: new Date().toISOString(), counter: localStorage.getItem(COUNTER_KEY) || "1000", tickets: this.getTickets() };
    this._download(`repair-shop-backup-${this._stamp()}.json`, JSON.stringify(data, null, 2), "application/json");
  },

  exportCSV(tickets, secondsOf) {
    const esc = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const cols = ["Ticket", "Created", "Customer", "Phone", "Device", "Serial", "Status", "Priority", "Issue", "Notes", "Hours", "Charged", "Parts cost", "Profit"];
    const rows = tickets.map(t => [t.ticketNumber, new Date(t.createdAt).toISOString(), t.customerName, t.customerPhone, t.deviceName, t.deviceSerial,
      t.status, t.priority, t.deviceIssue, t.techNotes, (secondsOf(t) / 3600).toFixed(2), t.amountEarned.toFixed(2), t.partsCost.toFixed(2), (t.amountEarned - t.partsCost).toFixed(2)].map(esc).join(","));
    this._download(`techbench-tickets-${this._stamp()}.csv`, "\ufeff" + [cols.join(","), ...rows].join("\n"), "text/csv");
  },

  /* Merge: existing tickets stay, backup tickets are added when their id is new. */
  importJSON(file, callback) {
    const reader = new FileReader();
    reader.onerror = () => alert("Could not read that file.");
    reader.onload = e => {
      try {
        const parsed = JSON.parse(e.target.result);
        const arr = Array.isArray(parsed) ? parsed : parsed.tickets;
        if (!Array.isArray(arr)) return alert("This file doesn't look like a TechBench backup.");
        const current = this.getTickets(), have = new Set(current.map(t => t.id));
        const added = arr.map((t, i) => this.normalize(t, i)).filter(t => !have.has(t.id));
        if (!confirm(`Found ${arr.length} tickets, ${added.length} new.\n\nOK adds the new ones to your current tickets.`)) return;
        if (parsed.counter && parseInt(parsed.counter, 10) > parseInt(localStorage.getItem(COUNTER_KEY) || "1000", 10))
          localStorage.setItem(COUNTER_KEY, String(parsed.counter));
        this.saveTickets(this.ensureNumbers([...current, ...added]));
        callback(added.length);
      } catch (err) { alert("Could not parse that backup file."); }
    };
    reader.readAsText(file);
  },
};
