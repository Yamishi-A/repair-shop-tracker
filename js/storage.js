const STORAGE_KEY = "techbench_repair_tickets_v1";
const COUNTER_KEY = "techbench_ticket_counter_v1";

const Storage = {
  getTickets() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (err) {
      console.error("Failed to read tickets:", err);
      return [];
    }
  },

  saveTickets(tickets) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tickets));
  },

  getNextTicketNumber() {
    const current = parseInt(localStorage.getItem(COUNTER_KEY) || "1000", 10);
    const next = current + 1;
    localStorage.setItem(COUNTER_KEY, String(next));
    return next;
  },

  exportJSON() {
    const data = {
      exportedAt: new Date().toISOString(),
      counter: localStorage.getItem(COUNTER_KEY) || "1000",
      tickets: this.getTickets()
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const dateStamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `repair-shop-backup-${dateStamp}.json`;
    a.click();
    URL.revokeObjectURL(url);
  },

  importJSON(file, callback) {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target.result);
        if (!Array.isArray(parsed.tickets)) {
          alert("Invalid backup file format.");
          return;
        }
        this.saveTickets(parsed.tickets);
        if (parsed.counter) {
          localStorage.setItem(COUNTER_KEY, String(parsed.counter));
        }
        callback();
      } catch (err) {
        alert("Could not parse JSON backup file.");
      }
    };
    reader.readAsText(file);
  }
};
