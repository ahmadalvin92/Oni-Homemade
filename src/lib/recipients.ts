export interface OrderRecipient {
  name: string;
  phone: string;
  address?: string;
  note?: string;
}

function cleanSingleLine(val: string | undefined | null): string {
  return (val ?? "").replace(/[\r\n]+/g, " ").trim();
}

export function serializeRecipients(
  list: OrderRecipient[] | undefined | null
): { recipient_name: string | null; recipient_phone: string | null } {
  const cleaned = (list ?? [])
    .map((item) => ({
      name: cleanSingleLine(item.name),
      phone: cleanSingleLine(item.phone),
      address: cleanSingleLine(item.address),
      note: cleanSingleLine(item.note),
    }))
    .filter((item) => item.name || item.phone || item.address || item.note);

  if (cleaned.length === 0) {
    return { recipient_name: null, recipient_phone: null };
  }

  if (cleaned.length === 1 && !cleaned[0].address && !cleaned[0].note) {
    return {
      recipient_name: cleaned[0].name || null,
      recipient_phone: cleaned[0].phone || null,
    };
  }

  const nameLines = cleaned.map((item, idx) => {
    const parts = [`${idx + 1}. ${item.name || "Penerima"}`];
    if (item.address) parts.push(`Alamat: ${item.address}`);
    if (item.note) parts.push(`Ucapan: ${item.note}`);
    return parts.join(" | ");
  });

  const phoneLines = cleaned.map(
    (item, idx) => `${idx + 1}. ${item.phone || "-"}`
  );

  return {
    recipient_name: nameLines.join("\n"),
    recipient_phone: phoneLines.join("\n"),
  };
}

export function parseRecipients(
  recipientName?: string | null,
  recipientPhone?: string | null
): OrderRecipient[] {
  const rawNames = (recipientName ?? "").trim();
  const rawPhones = (recipientPhone ?? "").trim();

  if (!rawNames && !rawPhones) return [];

  const nameLines = rawNames ? rawNames.split(/\r?\n/).map((s) => s.trim()).filter(Boolean) : [];
  const phoneLines = rawPhones ? rawPhones.split(/\r?\n/).map((s) => s.trim()).filter(Boolean) : [];

  // Single legacy recipient (no numbered prefix and no pipe metadata)
  if (
    nameLines.length <= 1 &&
    phoneLines.length <= 1 &&
    !/^\d+\.\s+/.test(rawNames) &&
    !rawNames.includes(" | ")
  ) {
    return [
      {
        name: rawNames,
        phone: rawPhones === "-" ? "" : rawPhones,
      },
    ];
  }

  const count = Math.max(nameLines.length, phoneLines.length);
  const result: OrderRecipient[] = [];

  for (let i = 0; i < count; i++) {
    const rawNameLine = (nameLines[i] ?? "").replace(/^\d+\.\s*/, "").trim();
    const rawPhoneLine = (phoneLines[i] ?? "").replace(/^\d+\.\s*/, "").trim();

    const segments = rawNameLine.split(/\s*\|\s*/);
    const name = segments[0]?.trim() ?? "";
    let address = "";
    let note = "";

    for (let j = 1; j < segments.length; j++) {
      const seg = segments[j].trim();
      if (/^alamat\s*:/i.test(seg)) {
        address = seg.replace(/^alamat\s*:\s*/i, "").trim();
      } else if (/^ucapan\s*:/i.test(seg)) {
        note = seg.replace(/^ucapan\s*:\s*/i, "").trim();
      } else if (!note) {
        note = seg;
      }
    }

    const phone = rawPhoneLine === "-" ? "" : rawPhoneLine;
    if (name || phone || address || note) {
      result.push({
        name,
        phone,
        ...(address ? { address } : {}),
        ...(note ? { note } : {}),
      });
    }
  }

  return result;
}

export function formatRecipientsPlainText(recipients: OrderRecipient[]): string {
  if (recipients.length === 0) return "-";
  return recipients
    .map((r, idx) => {
      const prefix = recipients.length > 1 ? `${idx + 1}. ` : "";
      const phonePart = r.phone ? ` (${r.phone})` : "";
      const addrPart = r.address ? ` — ${r.address}` : "";
      const notePart = r.note ? ` [Ucapan: ${r.note}]` : "";
      return `${prefix}${r.name || "Penerima"}${phonePart}${addrPart}${notePart}`;
    })
    .join("\n");
}
