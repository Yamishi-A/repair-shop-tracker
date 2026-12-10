document.addEventListener("DOMContentLoaded", () => {
  let tickets = Storage.getTickets();
  let activeFilter = "ALL";
  let searchQuery = "";

  // DOM Elements
  const ticketsContainer = document.getElementById("ticketsContainer");
  const searchInput = document.getElementById("searchInput");
  const filterTabs = document.getElementById("filterTabs");
  const ticketModal = document.getElementById("ticketModal");
  const ticketForm = document.getElementById("ticketForm");
  const modalTitle = document.getElementById("modalTitle");

  // Helper: Calculate live elapsed seconds for a ticket
  function getTotalSeconds(ticket) {
    let total = ticket.secondsSpent || 0;
    if (ticket.timerStartedAt) {
      total += Math.floor((Date.now() - ticket.timerStartedAt) / 1000);
    }
    return total;
  }

  function formatDuration(totalSeconds) {
    const hrs = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
    return `${mins}m ${secs}s`;
  }

  function formatShortDuration(totalSeconds) {
    const hrs = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    return `${hrs}h ${mins}m`;
  }

  function escapeHTML(str) {
    const div = document.createElement("div");
    div.textContent = str || "";
    return div.innerHTML;
  }

  // Update Dashboard Stats
  function updateStats() {
    const activeCount = tickets.filter(t => t.status !== "Completed").length;
    const readyCount = tickets.filter(t => t.status === "Ready for Pickup").length;
    const totalSecs = tickets.reduce((sum, t) => sum + getTotalSeconds(t), 0);
    const totalMoney = tickets.reduce((sum, t) => sum + (parseFloat(t.amountEarned) || 0), 0);

    document.getElementById("statActive").textContent = activeCount;
    document.getElementById("statReady").textContent = readyCount;
    document.getElementById("statTime").textContent = formatShortDuration(totalSecs);
    document.getElementById("statRevenue").textContent = `€${totalMoney.toFixed(2)}`;
  }

  // Render Ticket Cards
  function renderTickets() {
    updateStats();

    const filtered = tickets
      .filter(ticket => {
        if (activeFilter !== "ALL" && ticket.status !== activeFilter) return false;
        if (!searchQuery) return true;
        const q = searchQuery.toLowerCase();
        return (
          String(ticket.ticketNumber).includes(q) ||
          ticket.customerName.toLowerCase().includes(q) ||
          ticket.customerPhone.toLowerCase().includes(q) ||
          ticket.deviceName.toLowerCase().includes(q) ||
          (ticket.deviceSerial || "").toLowerCase().includes(q) ||
          ticket.deviceIssue.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.createdAt - a.createdAt);

    if (filtered.length === 0) {
      ticketsContainer.innerHTML = `
        <div class="empty-state">
          <h3>No repair tickets found</h3>
          <p>Click "+ New Repair Ticket" to log a device or clear your search filters.</p>
        </div>
      `;
      return;
    }

    ticketsContainer.innerHTML = filtered
      .map(ticket => {
        const isRunning = Boolean(ticket.timerStartedAt);
        const elapsed = formatDuration(getTotalSeconds(ticket));
        const statusClass = `status-${ticket.status.split(" ")[0]}`;
        const money = Number(ticket.amountEarned || 0).toFixed(2);

        return `
          <article class="ticket-card" data-id="${ticket.id}">
            <div>
              <div class="ticket-top">
                <div>
                  <span class="ticket-number">#${ticket.ticketNumber} • ${new Date(ticket.createdAt).toLocaleDateString()}</span>
                  <h3 class="ticket-device">${escapeHTML(ticket.deviceName)}</h3>
                </div>
                <span class="status-pill ${statusClass}">${escapeHTML(ticket.status)}</span>
              </div>

              <div class="ticket-customer" style="margin-top: 0.7rem;">
                <strong>${escapeHTML(ticket.customerName)}</strong> • 📞 ${escapeHTML(ticket.customerPhone)}
                ${ticket.deviceSerial ? `<div style="font-size: 0.78rem; color: #94a3b8; margin-top: 2px;">ID/Info: ${escapeHTML(ticket.deviceSerial)}</div>` : ""}
              </div>

              <p class="ticket-issue" style="margin-top: 0.7rem;">
                <strong>Issue:</strong> ${escapeHTML(ticket.deviceIssue)}
              </p>

              ${ticket.techNotes ? `<p class="ticket-notes" style="margin-top: 0.5rem;">${escapeHTML(ticket.techNotes)}</p>` : ""}
            </div>

            <div>
              <div class="ticket-metrics">
                <span>⏱️ <strong class="live-time" data-id="${ticket.id}">${elapsed}</strong></span>
                <span class="money-tag">€${money}</span>
              </div>

              <div class="ticket-actions" style="margin-top: 0.75rem;">
                <button class="btn btn-sm ${isRunning ? "btn-timer-running" : "btn-secondary"}" data-action="toggle-timer" data-id="${ticket.id}">
                  ${isRunning ? "⏸ Pause Timer" : "▶ Start Timer"}
                </button>
                <button class="btn btn-sm btn-secondary" data-action="edit" data-id="${ticket.id}">Edit</button>
                <button class="btn btn-sm btn-secondary" data-action="print" data-id="${ticket.id}">Print</button>
                <button class="btn btn-sm btn-danger" data-action="delete" data-id="${ticket.id}">Delete</button>
              </div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  // Live tick every second for active timers
  setInterval(() => {
    const hasRunningTimer = tickets.some(t => t.timerStartedAt);
    if (!hasRunningTimer) return;

    tickets.forEach(ticket => {
      if (ticket.timerStartedAt) {
        const el = document.querySelector(`.live-time[data-id="${ticket.id}"]`);
        if (el) el.textContent = formatDuration(getTotalSeconds(ticket));
      }
    });
    updateStats();
  }, 1000);

  // Open Modal for New or Edit
  function openModal(ticket = null) {
    ticketForm.reset();
    if (ticket) {
      modalTitle.textContent = `Edit Ticket #${ticket.ticketNumber}`;
      document.getElementById("ticketId").value = ticket.id;
      document.getElementById("customerName").value = ticket.customerName;
      document.getElementById("customerPhone").value = ticket.customerPhone;
      document.getElementById("deviceName").value = ticket.deviceName;
      document.getElementById("deviceSerial").value = ticket.deviceSerial || "";
      document.getElementById("status").value = ticket.status;
      document.getElementById("amountEarned").value = ticket.amountEarned || 0;
      document.getElementById("deviceIssue").value = ticket.deviceIssue;
      document.getElementById("techNotes").value = ticket.techNotes || "";

      const totalSecs = getTotalSeconds(ticket);
      document.getElementById("manualHours").value = Math.floor(totalSecs / 3600);
      document.getElementById("manualMinutes").value = Math.floor((totalSecs % 3600) / 60);
    } else {
      modalTitle.textContent = "New Repair Ticket";
      document.getElementById("ticketId").value = "";
    }
    ticketModal.classList.remove("hidden");
  }

  function closeModal() {
    ticketModal.classList.add("hidden");
  }

  // Form Submit (Create / Update)
  ticketForm.addEventListener("submit", (e) => {
    e.preventDefault();

    const id = document.getElementById("ticketId").value;
    const hours = parseInt(document.getElementById("manualHours").value || "0", 10);
    const minutes = parseInt(document.getElementById("manualMinutes").value || "0", 10);
    const manualSeconds = hours * 3600 + minutes * 60;

    const payload = {
      customerName: document.getElementById("customerName").value.trim(),
      customerPhone: document.getElementById("customerPhone").value.trim(),
      deviceName: document.getElementById("deviceName").value.trim(),
      deviceSerial: document.getElementById("deviceSerial").value.trim(),
      status: document.getElementById("status").value,
      amountEarned: parseFloat(document.getElementById("amountEarned").value || "0"),
      deviceIssue: document.getElementById("deviceIssue").value.trim(),
      techNotes: document.getElementById("techNotes").value.trim()
    };

    if (id) {
      const idx = tickets.findIndex(t => t.id === id);
      if (idx !== -1) {
        const existing = tickets[idx];
        const remainingSecs = getTotalSeconds(existing) % 60;
        tickets[idx] = {
          ...existing,
          ...payload,
          secondsSpent: manualSeconds + remainingSecs,
          timerStartedAt: existing.timerStartedAt ? Date.now() : null
        };
      }
    } else {
      tickets.push({
        id: crypto.randomUUID(),
        ticketNumber: Storage.getNextTicketNumber(),
        createdAt: Date.now(),
        secondsSpent: manualSeconds,
        timerStartedAt: null,
        ...payload
      });
    }

    Storage.saveTickets(tickets);
    closeModal();
    renderTickets();
  });

  // Card Button Actions (Timer, Edit, Print, Delete)
  ticketsContainer.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;

    const action = btn.dataset.action;
    const id = btn.dataset.id;
    const ticket = tickets.find(t => t.id === id);
    if (!ticket) return;

    if (action === "toggle-timer") {
      if (ticket.timerStartedAt) {
        ticket.secondsSpent = getTotalSeconds(ticket);
        ticket.timerStartedAt = null;
      } else {
        ticket.timerStartedAt = Date.now();
      }
      Storage.saveTickets(tickets);
      renderTickets();
    } else if (action === "edit") {
      openModal(ticket);
    } else if (action === "print") {
      Printer.printTicket(ticket, formatShortDuration(getTotalSeconds(ticket)));
    } else if (action === "delete") {
      if (confirm(`Delete Ticket #${ticket.ticketNumber} (${ticket.deviceName})?`)) {
        tickets = tickets.filter(t => t.id !== id);
        Storage.saveTickets(tickets);
        renderTickets();
      }
    }
  });

  // Search & Status Filter Events
  searchInput.addEventListener("input", (e) => {
    searchQuery = e.target.value;
    renderTickets();
  });

  filterTabs.addEventListener("click", (e) => {
    const tab = e.target.closest(".tab");
    if (!tab) return;
    document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
    tab.classList.add("active");
    activeFilter = tab.dataset.status;
    renderTickets();
  });

  // Modal & Backup Controls
  document.getElementById("newTicketBtn").addEventListener("click", () => openModal());
  document.getElementById("closeModalBtn").addEventListener("click", closeModal);
  document.getElementById("cancelModalBtn").addEventListener("click", closeModal);
  document.getElementById("exportBtn").addEventListener("click", () => Storage.exportJSON());
  document.getElementById("importInput").addEventListener("change", (e) => {
    if (e.target.files[0]) {
      Storage.importJSON(e.target.files[0], () => {
        tickets = Storage.getTickets();
        renderTickets();
      });
      e.target.value = "";
    }
  });

  // Initial Render
  renderTickets();
});
