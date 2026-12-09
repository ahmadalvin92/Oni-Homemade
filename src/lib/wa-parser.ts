import type { MenuItem } from "../types/database.ts";

export interface ParsedOrderItemMatch {
  menu_id: number | null;
  description: string;
  quantity: number;
  unit_price: number;
  rawLine: string;
  matchedMenuName?: string;
}

export interface ParsedWhatsAppOrder {
  customerName: string;
  customerPhone: string;
  recipientName: string;
  recipientPhone: string;
  deliveryDate: string;
  deliveryDateRaw: string;
  deliveryAddress: string;
  deliveryArea: string;
  orderItemsText: string;
  matchedItems: ParsedOrderItemMatch[];
  unmatchedLines: string[];
  warnings: string[];
}

const MONTH_MAP: Record<string, number> = {
  januari: 1,
  january: 1,
  jan: 1,
  februari: 2,
  february: 2,
  feb: 2,
  peb: 2,
  maret: 3,
  march: 3,
  mar: 3,
  april: 4,
  apr: 4,
  mei: 5,
  may: 5,
  juni: 6,
  june: 6,
  jun: 6,
  juli: 7,
  july: 7,
  jul: 7,
  agustus: 8,
  august: 8,
  agu: 8,
  ags: 8,
  aug: 8,
  september: 9,
  sep: 9,
  sept: 9,
  oktober: 10,
  october: 10,
  okt: 10,
  oct: 10,
  november: 11,
  nov: 11,
  nop: 11,
  desember: 12,
  december: 12,
  des: 12,
  dec: 12,
};

const KNOWN_AREAS = [
  "Pondok Indah",
  "Kemang",
  "Senopati",
  "Kebayoran Baru",
  "Kebayoran Lama",
  "Cilandak",
  "Cipete",
  "Bintaro",
  "BSD",
  "Serpong",
  "Alam Sutera",
  "Gading Serpong",
  "Menteng",
  "Kuningan",
  "Sudirman",
  "SCBD",
  "Setiabudi",
  "Tebet",
  "Kelapa Gading",
  "PIK",
  "Pantai Indah Kapuk",
  "Pluit",
  "Puri Indah",
  "Kebon Jeruk",
  "Cibubur",
  "Bekasi",
  "Depok",
  "Bogor",
  "Tangerang",
  "Jakarta Selatan",
  "Jakarta Pusat",
  "Jakarta Barat",
  "Jakarta Timur",
  "Jakarta Utara",
];

function stripMarkdown(value: string): string {
  return value.replace(/[*_`~]/g, "").trim();
}

function isTemplateNoiseLine(line: string): boolean {
  const lower = stripMarkdown(line).toLowerCase();
  if (!lower) return true;
  if (lower.startsWith("halo kak")) return true;
  if (lower.includes("ada kabar baik dari oni homemade")) return true;
  if (lower.includes("yuk, amankan jadwal")) return true;
  if (lower.includes("detail pesanan oni homemade")) return true;
  if (lower.includes("data penerima")) return true;
  if (lower.includes("terima kasih sudah memilih oni homemade")) return true;
  if (lower.includes("silakan kirim balik format")) return true;
  return false;
}

type FieldKey =
  | "customerName"
  | "customerPhone"
  | "orderItemsText"
  | "deliveryDateRaw"
  | "deliveryAddress"
  | "recipientName"
  | "recipientPhone";

const LABEL_MATCHERS: Array<{ key: FieldKey; regex: RegExp }> = [
  {
    key: "recipientName",
    regex: /^[*_\s]*(?:nama\s+penerima|penerima)[*_\s]*:\s*(.*)$/i,
  },
  {
    key: "recipientPhone",
    regex:
      /^[*_\s]*(?:no\.?\s*(?:hp|telp|telepon|wa)\s+penerima|nomor\s+(?:telepon|hp|wa)\s+penerima)[*_\s]*:\s*(.*)$/i,
  },
  {
    key: "customerName",
    regex:
      /^[*_\s]*(?:nama(?:\s+pemesan|\s+lengkap)?)[*_\s]*:\s*(.*)$/i,
  },
  {
    key: "customerPhone",
    regex:
      /^[*_\s]*(?:nomor\s+(?:telepon|hp|wa)|no\.?\s*(?:hp|telp|telepon|wa))[*_\s]*:\s*(.*)$/i,
  },
  {
    key: "orderItemsText",
    regex:
      /^[*_\s]*(?:jenis\s+pesanan|pesanan|detail\s+pesanan|order|menu)[*_\s]*:\s*(.*)$/i,
  },
  {
    key: "deliveryDateRaw",
    regex:
      /^[*_\s]*(?:tanggal\s+(?:pengiriman|kirim)|tgl\.?\s*(?:pengiriman|kirim))[*_\s]*:\s*(.*)$/i,
  },
  {
    key: "deliveryAddress",
    regex:
      /^[*_\s]*(?:alamat\s+(?:pengiriman|kirim)|alamat)[*_\s]*:\s*(.*)$/i,
  },
];

export function parseIndonesianDate(
  raw: string,
  referenceDate: Date = new Date()
): string {
  const cleaned = stripMarkdown(raw)
    .replace(
      /^(senin|selasa|rabu|kamis|jumat|jum'at|sabtu|minggu)\s*,?\s*/i,
      ""
    )
    .trim();

  if (!cleaned) return "";

  // ISO: YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = cleaned.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    }
  }

  // Numeric DMY: DD/MM/YYYY or DD-MM-YYYY or DD/MM/YY
  const dmyMatch = cleaned.match(/^(\d{1,2})[-/.](\d{1,2})(?:[-/.](\d{2,4}))?$/);
  if (dmyMatch) {
    const d = Number(dmyMatch[1]);
    const m = Number(dmyMatch[2]);
    let y = dmyMatch[3] ? Number(dmyMatch[3]) : referenceDate.getFullYear();
    if (y < 100) y += 2000;
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    }
  }

  // Textual Indonesian/English month: "24 Desember 2026" or "24 Des"
  const textMatch = cleaned.match(
    /(\d{1,2})\s+([a-zA-Z]+)(?:\s+(\d{2,4}))?/
  );
  if (textMatch) {
    const d = Number(textMatch[1]);
    const monthToken = textMatch[2].toLowerCase();
    const m = MONTH_MAP[monthToken];
    let y = textMatch[3] ? Number(textMatch[3]) : referenceDate.getFullYear();
    if (y < 100) y += 2000;
    if (m && d >= 1 && d <= 31) {
      return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    }
  }

  return "";
}

export function extractDeliveryAreaFromAddress(address: string): string {
  if (!address) return "";
  const lower = address.toLowerCase();

  for (const area of KNOWN_AREAS) {
    if (lower.includes(area.toLowerCase())) {
      return area;
    }
  }

  const kecMatch = address.match(
    /(?:kec\.?|kecamatan|kel\.?|kelurahan)\s+([a-zA-Z\s]{3,28})/i
  );
  if (kecMatch) {
    return kecMatch[1].split(/[,\n]/)[0].trim();
  }

  const parts = address
    .split(/[,\n]+/)
    .map((p) => p.trim())
    .filter((p) => p.length >= 3 && !/^\d+$/.test(p));

  if (parts.length >= 2) {
    const candidate = parts[parts.length - 1]
      .replace(/\b\d{5}\b/g, "")
      .trim();
    if (candidate.length >= 3 && candidate.length <= 35) {
      return candidate;
    }
  }

  return "";
}

function normalizeForMatch(text: string): string {
  return text
    .toLowerCase()
    .replace(/cheece/g, "cheese")
    .replace(/rosemarry/g, "rosemary")
    .replace(/chiken/g, "chicken")
    .replace(/makaroni/g, "macaroni")
    .replace(/prun\b/g, "prunes")
    .replace(/10\s*[x×*]\s*20/g, "10x20")
    .replace(/20\s*[x×*]\s*20/g, "20x20")
    .replace(/[()[\],.&/+-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractQuantityAndCleanLine(rawLine: string): {
  quantity: number;
  cleanedText: string;
} {
  let line = stripMarkdown(rawLine)
    .replace(/^[-•*▪▫●◦\s]+/, "")
    .trim();

  // Strip numbered list prefix like "1. " or "1) " ONLY when followed by text (not "2x ...")
  line = line.replace(/^\d+[.)]\s+(?=[a-zA-Z])/, "").trim();

  // Leading quantity: "2x ...", "2 pcs ...", "2 box ...", "2 ..."
  const leadingQty = line.match(
    /^(\d+)\s*(?:x|×|pcs?|box|kotak|loyang|porsi|pack)?\s+(.*)$/i
  );
  if (leadingQty) {
    const qty = Math.max(1, Number(leadingQty[1]));
    const rest = leadingQty[2].trim();
    // Avoid eating "1 whole chicken" or "2 whole chicken" when it is the variant itself!
    if (!/^whole\s+chicken/i.test(rest)) {
      return { quantity: qty, cleanedText: rest };
    }
  }

  // Trailing quantity: "... x2", "... (2x)", "... 2 pcs" (avoid matching dimensions like 10x20 or 20x20)
  const sanitizedForTrailing = line.replace(/\b\d+\s*[x×]\s*\d+\b/gi, "").trim();
  const trailingQty = sanitizedForTrailing.match(
    /^(.*?)\s*(?:\(?(\d+)\s*(?:x|×|pcs?|box|kotak|loyang|porsi|pack)\)?|[x×]\s*(\d+))$/i
  );
  if (trailingQty) {
    const qty = Math.max(1, Number(trailingQty[2] || trailingQty[3]));
    const strippedLine = line
      .replace(/\s*(?:\(?\d+\s*(?:x|×|pcs?|box|kotak|loyang|porsi|pack)\)?|[x×]\s*\d+)$/i, "")
      .trim();
    return { quantity: qty, cleanedText: strippedLine };
  }

  return { quantity: 1, cleanedText: line };
}

function scoreMenuMatch(lineText: string, menu: MenuItem): number {
  const normLine = normalizeForMatch(lineText);
  const normName = normalizeForMatch(menu.name);
  const normLabel = normalizeForMatch(menu.invoice_label);
  const normVariant = normalizeForMatch(menu.variant);
  const normCategory = normalizeForMatch(menu.category);

  if (!normLine) return 0;
  if (normLine === normName || normLine === normLabel) return 100;

  let score = 0;
  const lineTokens = new Set(normLine.split(" ").filter((t) => t.length >= 2));
  const targetTokens = Array.from(
    new Set(
      `${normName} ${normLabel} ${normCategory}`
        .split(" ")
        .filter((t) => t.length >= 2 && !["with", "and", "pc", "pcs"].includes(t))
    )
  );

  let hits = 0;
  for (const token of targetTokens) {
    if (lineTokens.has(token) || normLine.includes(token)) {
      hits += 1;
    }
  }

  if (hits === 0) return 0;
  score = Math.round((hits / targetTokens.length) * 70);

  // Bonus if variant matches strongly (10x20 vs 20x20, 1 whole vs 2 whole, large)
  if (normVariant) {
    if (normLine.includes(normVariant)) {
      score += 25;
    } else if (normVariant === "1 whole chicken") {
      if (/\b1\s*(?:pc\s+)?whole\b/.test(normLine)) score += 25;
      if (/\b2\s*(?:pcs?\s+)?whole\b/.test(normLine)) score -= 35;
    } else if (normVariant === "2 whole chicken") {
      if (/\b2\s*(?:pcs?\s+)?whole\b/.test(normLine)) score += 25;
      if (/\b1\s*(?:pc\s+)?whole\b/.test(normLine)) score -= 35;
    } else if (
      (normVariant === "10x20" && normLine.includes("20x20")) ||
      (normVariant === "20x20" && normLine.includes("10x20"))
    ) {
      score -= 35;
    }
  }

  // Disambiguate Original Lapis Legit vs Lapis Legit Prunes
  if (normName.includes("prunes") && !normLine.includes("prune")) {
    score -= 20;
  }
  if (normName.includes("original") && normLine.includes("prune")) {
    score -= 25;
  }

  return score;
}

export function matchOrderLinesToMenus(
  orderItemsText: string,
  menus: MenuItem[]
): {
  matchedItems: ParsedOrderItemMatch[];
  unmatchedLines: string[];
} {
  const activeMenus = menus.filter((m) => m.is_active);
  const searchPool = activeMenus.length > 0 ? activeMenus : menus;

  const rawLines = orderItemsText
    .split(/[\n;]+/)
    .flatMap((line) => {
      // Split comma-separated items only when multiple items look distinct
      const trimmed = line.trim();
      if (!trimmed) return [];
      if (trimmed.includes(",") && /\d+\s*(?:x|pcs|box|loyang)/i.test(trimmed)) {
        return trimmed.split(",").map((part) => part.trim());
      }
      return [trimmed];
    })
    .filter((line) => line.length > 0);

  const matchedItems: ParsedOrderItemMatch[] = [];
  const unmatchedLines: string[] = [];

  for (const rawLine of rawLines) {
    const { quantity, cleanedText } = extractQuantityAndCleanLine(rawLine);
    if (!cleanedText) continue;

    let bestMenu: MenuItem | null = null;
    let bestScore = 0;

    for (const menu of searchPool) {
      const score = scoreMenuMatch(cleanedText, menu);
      if (score > bestScore) {
        bestScore = score;
        bestMenu = menu;
      }
    }

    if (bestMenu && bestScore >= 42) {
      // Handle "2 pcs Whole Rosemary Chicken (with Garnish)" phrasing if user typed "2 pcs Whole Rosemary Chicken"
      matchedItems.push({
        menu_id: bestMenu.id,
        description: bestMenu.invoice_label || bestMenu.name,
        quantity,
        unit_price: Number(bestMenu.price) || 0,
        rawLine,
        matchedMenuName: bestMenu.name,
      });
    } else {
      matchedItems.push({
        menu_id: null,
        description: cleanedText,
        quantity,
        unit_price: 0,
        rawLine,
      });
      unmatchedLines.push(rawLine);
    }
  }

  return { matchedItems, unmatchedLines };
}

export function parseWhatsAppOrder(
  rawText: string,
  menus: MenuItem[] = [],
  referenceDate: Date = new Date()
): ParsedWhatsAppOrder {
  const lines = rawText.replace(/\r\n/g, "\n").split("\n");

  const collected: Record<FieldKey, string[]> = {
    customerName: [],
    customerPhone: [],
    orderItemsText: [],
    deliveryDateRaw: [],
    deliveryAddress: [],
    recipientName: [],
    recipientPhone: [],
  };

  let currentField: FieldKey | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      // Blank line resets multiline continuation if we hit template spacing
      continue;
    }

    let matchedLabel = false;
    for (const matcher of LABEL_MATCHERS) {
      const match = trimmed.match(matcher.regex);
      if (match) {
        matchedLabel = true;
        currentField = matcher.key;
        const inlineValue = stripMarkdown(match[1] ?? "");
        if (inlineValue) {
          // Prefer populated block over empty header block in repeated template
          if (collected[currentField].length === 0) {
            collected[currentField].push(inlineValue);
          } else {
            // If user filled the top block and left bottom blank, keep top; if top was blank, this fills it
            collected[currentField].push(inlineValue);
          }
        }
        break;
      }
    }

    if (matchedLabel) continue;

    if (isTemplateNoiseLine(trimmed)) {
      currentField = null;
      continue;
    }

    if (currentField) {
      collected[currentField].push(stripMarkdown(trimmed));
    }
  }

  const customerName = collected.customerName[0] ?? "";
  const customerPhone = collected.customerPhone[0] ?? "";
  const recipientName = collected.recipientName[0] ?? "";
  const recipientPhone = collected.recipientPhone[0] ?? "";
  const deliveryDateRaw = collected.deliveryDateRaw.join(" ").trim();
  const deliveryAddress = collected.deliveryAddress.join(", ").replace(/,\s*,/g, ",").trim();
  const orderItemsText = collected.orderItemsText.join("\n").trim();

  const deliveryDate = parseIndonesianDate(deliveryDateRaw, referenceDate);
  const deliveryArea = extractDeliveryAreaFromAddress(deliveryAddress);
  const { matchedItems, unmatchedLines } = matchOrderLinesToMenus(
    orderItemsText,
    menus
  );

  const warnings: string[] = [];
  if (!customerName) warnings.push("Nama pemesan belum terdeteksi.");
  if (!customerPhone) warnings.push("Nomor telepon pemesan belum terdeteksi.");
  if (deliveryDateRaw && !deliveryDate) {
    warnings.push(
      `Tanggal "${deliveryDateRaw}" belum bisa dikonversi otomatis, silakan pilih tanggal manual.`
    );
  }
  if (!deliveryDateRaw) {
    warnings.push("Tanggal pengiriman belum terdeteksi.");
  }
  if (unmatchedLines.length > 0) {
    warnings.push(
      `${unmatchedLines.length} baris item tidak cocok dengan Master Menu — harga diset Rp 0 agar bisa dilengkapi manual.`
    );
  }

  return {
    customerName,
    customerPhone,
    recipientName,
    recipientPhone,
    deliveryDate,
    deliveryDateRaw,
    deliveryAddress,
    deliveryArea,
    orderItemsText,
    matchedItems,
    unmatchedLines,
    warnings,
  };
}
