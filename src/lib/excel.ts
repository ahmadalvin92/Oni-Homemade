import * as XLSX from "xlsx";
import { getDeliveryStatusLabel, getPaymentStatusLabel } from "./constants.ts";
import { formatDateId } from "./format.ts";
import type { OrderWithItems } from "../types/database.ts";

export function buildOrdersWorkbookBuffer(orders: OrderWithItems[]): Buffer {
  const summaryRows = orders.map((order, idx) => {
    const itemsSummary = (order.order_items ?? [])
      .map((item) => `${item.quantity}x ${item.description}`)
      .join("; ");

    return {
      No: idx + 1,
      "No. Invoice": order.invoice_number,
      "Tgl Order": formatDateId(order.order_date),
      "Tgl Pengiriman": formatDateId(order.delivery_date),
      "Nama Pemesan": order.customer_name,
      "No. HP Pemesan": order.customer_phone,
      "Nama Penerima": order.recipient_name || "-",
      "No. HP Penerima": order.recipient_phone || "-",
      "Alamat Pengiriman": order.delivery_address,
      "Area Kirim": order.delivery_area || "-",
      "Detail Pesanan": itemsSummary || "-",
      "Subtotal (Rp)": Number(order.subtotal) || 0,
      "Ongkir (Rp)": Number(order.delivery_fee) || 0,
      "Total Tagihan (Rp)": Number(order.total_amount) || 0,
      "DP 50% (Rp)": Math.round((Number(order.total_amount) || 0) * 0.5),
      "Status Bayar": getPaymentStatusLabel(order.payment_status),
      "Status Kirim": getDeliveryStatusLabel(order.delivery_status),
      Catatan: order.notes || "-",
    };
  });

  const detailRows = orders.flatMap((order) =>
    (order.order_items ?? []).map((item) => ({
      "No. Invoice": order.invoice_number,
      "Tgl Pengiriman": formatDateId(order.delivery_date),
      "Nama Pemesan": order.customer_name,
      "Deskripsi Item": item.description,
      Qty: item.quantity,
      "Harga Satuan (Rp)": Number(item.unit_price) || 0,
      "Jumlah (Rp)": Number(item.line_total) || 0,
    }))
  );

  const wb = XLSX.utils.book_new();

  const summarySheet = XLSX.utils.json_to_sheet(
    summaryRows.length > 0
      ? summaryRows
      : [
          {
            No: "",
            "No. Invoice": "Belum ada data pesanan sesuai filter",
          },
        ]
  );

  summarySheet["!cols"] = [
    { wch: 5 },
    { wch: 22 },
    { wch: 14 },
    { wch: 16 },
    { wch: 22 },
    { wch: 16 },
    { wch: 20 },
    { wch: 16 },
    { wch: 36 },
    { wch: 16 },
    { wch: 42 },
    { wch: 16 },
    { wch: 14 },
    { wch: 18 },
    { wch: 16 },
    { wch: 15 },
    { wch: 15 },
    { wch: 24 },
  ];

  // Format currency columns (L=11, M=12, N=13, O=14)
  if (summaryRows.length > 0 && summarySheet["!ref"]) {
    const range = XLSX.utils.decode_range(summarySheet["!ref"]);
    for (let row = 1; row <= range.e.r; row++) {
      for (const col of [11, 12, 13, 14]) {
        const cellAddr = XLSX.utils.encode_cell({ r: row, c: col });
        if (summarySheet[cellAddr]) {
          summarySheet[cellAddr].z = "#,##0";
        }
      }
    }
  }

  XLSX.utils.book_append_sheet(wb, summarySheet, "Database Pesanan");

  const detailSheet = XLSX.utils.json_to_sheet(
    detailRows.length > 0
      ? detailRows
      : [
          {
            "No. Invoice": "Belum ada item pesanan",
          },
        ]
  );

  detailSheet["!cols"] = [
    { wch: 22 },
    { wch: 16 },
    { wch: 22 },
    { wch: 40 },
    { wch: 8 },
    { wch: 18 },
    { wch: 18 },
  ];

  if (detailRows.length > 0 && detailSheet["!ref"]) {
    const range = XLSX.utils.decode_range(detailSheet["!ref"]);
    for (let row = 1; row <= range.e.r; row++) {
      for (const col of [5, 6]) {
        const cellAddr = XLSX.utils.encode_cell({ r: row, c: col });
        if (detailSheet[cellAddr]) {
          detailSheet[cellAddr].z = "#,##0";
        }
      }
    }
  }

  XLSX.utils.book_append_sheet(wb, detailSheet, "Detail Item");

  const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
  return Buffer.from(buffer);
}
