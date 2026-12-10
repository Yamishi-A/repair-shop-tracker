const Printer = {
  printTicket(ticket, formattedTime) {
    const printArea = document.getElementById("printArea");
    const createdDate = new Date(ticket.createdAt).toLocaleString();

    printArea.innerHTML = `
      <div style="max-width: 420px; border: 2px solid #000; padding: 16px;">
        <h2 style="margin-bottom: 4px;">TECHBENCH REPAIR RECEIPT</h2>
        <p style="margin-bottom: 12px; font-size: 12px;">Ticket #${ticket.ticketNumber} | ${createdDate}</p>
        <hr style="margin-bottom: 12px;" />
        <p><strong>Customer:</strong> ${this.escape(ticket.customerName)}</p>
        <p><strong>Phone:</strong> ${this.escape(ticket.customerPhone)}</p>
        <p><strong>Device:</strong> ${this.escape(ticket.deviceName)}</p>
        ${ticket.deviceSerial ? `<p><strong>Serial/Info:</strong> ${this.escape(ticket.deviceSerial)}</p>` : ""}
        <p><strong>Status:</strong> ${this.escape(ticket.status)}</p>
        <hr style="margin: 12px 0;" />
        <p><strong>Reported Issue:</strong><br/>${this.escape(ticket.deviceIssue)}</p>
        ${ticket.techNotes ? `<p style="margin-top: 8px;"><strong>Work Performed:</strong><br/>${this.escape(ticket.techNotes)}</p>` : ""}
        <hr style="margin: 12px 0;" />
        <p><strong>Bench Time:</strong> ${formattedTime}</p>
        <p style="font-size: 16px; margin-top: 4px;"><strong>Total Charge: €${Number(ticket.amountEarned || 0).toFixed(2)}</strong></p>
        <p style="margin-top: 16px; font-size: 11px;">Thank you for trusting us with your device!</p>
      </div>
    `;

    window.print();
  },

  escape(str) {
    const div = document.createElement("div");
    div.textContent = str || "";
    return div.innerHTML;
  }
};
