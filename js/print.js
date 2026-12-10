/* Printable customer receipt */
const Printer = {
  escape(s) { const d = document.createElement("div"); d.textContent = s ?? ""; return d.innerHTML; },
  printTicket(t, time) {
    const e = s => this.escape(s);
    document.getElementById("printArea").innerHTML = `
      <div class="rcpt">
        <h1>TechBench</h1><p class="sub">Computer Repair Service</p>
        <div class="rcpt-no">Ticket #${t.ticketNumber}</div>
        <table>
          <tr><th>Date</th><td>${new Date(t.createdAt).toLocaleString("en-GB")}</td></tr>
          <tr><th>Customer</th><td>${e(t.customerName)}<br>${e(t.customerPhone)}</td></tr>
          <tr><th>Device</th><td>${e(t.deviceName)}${t.deviceSerial ? `<br><small>${e(t.deviceSerial.replace(/(pin|pass(word)?)\s*[:=]?\s*\S+/gi, "$1: ****"))}</small>` : ""}</td></tr>
          <tr><th>Reported issue</th><td>${e(t.deviceIssue)}</td></tr>
          ${t.techNotes ? `<tr><th>Work done</th><td>${e(t.techNotes)}</td></tr>` : ""}
          <tr><th>Status</th><td>${e(t.status)}</td></tr>
          <tr><th>Bench time</th><td>${time}</td></tr>
          <tr class="total"><th>Total</th><td>€${t.amountEarned.toFixed(2)}</td></tr>
        </table>
        <p class="fine">Please keep this receipt. It is required to collect your device. Thank you for trusting us with it!</p>
        <div class="sig">Customer signature</div>
      </div>`;
    window.print();
  },
};
