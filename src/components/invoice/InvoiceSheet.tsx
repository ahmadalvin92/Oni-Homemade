import React from "react";
import { BRAND } from "@/lib/constants";
import { formatDateId, formatInvoiceRupiah } from "@/lib/format";
import type { OrderWithItems } from "@/types/database";

export interface InvoiceSheetOptions {
  showOrderMeta?: boolean;
  paymentTerms?: string;
  bankInfo?: string;
}

export function InvoiceSheet({
  order,
  options = {},
  sheetRef,
  id,
}: {
  order: OrderWithItems;
  options?: InvoiceSheetOptions;
  sheetRef?: React.Ref<HTMLDivElement>;
  id?: string;
}) {
  const {
    showOrderMeta = false,
    paymentTerms = BRAND.defaultPaymentTerms,
    bankInfo = BRAND.defaultBankInfo,
  } = options;

  const hasDeliveryFee = Number(order.delivery_fee) > 0;
  const deliveryAreaText = order.delivery_area?.trim()
    ? `(To ${order.delivery_area.trim()})`
    : "";

  return (
    <div
      id={id}
      ref={sheetRef}
      style={{
        width: "900px",
        backgroundColor: "#FFFFFF",
        color: "#111111",
        padding: "48px 56px 52px 56px",
        fontFamily: "var(--font-invoice), 'Open Sans', Arial, sans-serif",
      }}
    >
      {/* Header Row: INVOICE on Left, ONI Homemade on Right */}
      <div
        style={{
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "space-between",
          paddingBottom: "14px",
        }}
      >
        <div
          style={{
            fontSize: "26px",
            fontWeight: 800,
            letterSpacing: "0.02em",
            lineHeight: 1,
            color: "#0A0A0A",
            paddingBottom: "4px",
          }}
        >
          INVOICE
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            lineHeight: 1,
            fontFamily: "var(--font-brand), 'Cormorant Garamond', Georgia, serif",
          }}
        >
          <span
            style={{
              fontSize: "52px",
              fontWeight: 300,
              letterSpacing: "-0.02em",
              lineHeight: 0.84,
              color: "#1A1A1A",
            }}
          >
            ONI
          </span>
          <span
            style={{
              fontSize: "15px",
              fontWeight: 400,
              letterSpacing: "0.08em",
              marginTop: "2px",
              color: "#222222",
            }}
          >
            Homemade
          </span>
        </div>
      </div>

      {/* Horizontal Divider Line */}
      <div
        style={{
          height: "2px",
          backgroundColor: "#111111",
          width: "100%",
          marginBottom: showOrderMeta ? "18px" : "30px",
        }}
      />

      {/* Optional Customer / Order Meta (hidden by default to match reference image 100%) */}
      {showOrderMeta && (
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: "24px",
            marginBottom: "20px",
            fontSize: "12.5px",
            lineHeight: 1.5,
            color: "#222222",
          }}
        >
          <div>
            <div>
              <strong>Kepada:</strong> {order.customer_name} (
              {order.customer_phone})
            </div>
            {order.recipient_name && (
              <div>
                <strong>Penerima:</strong> {order.recipient_name}
                {order.recipient_phone ? ` (${order.recipient_phone})` : ""}
              </div>
            )}
            <div>
              <strong>Alamat:</strong> {order.delivery_address}
            </div>
          </div>
          <div style={{ textAlign: "right", whiteSpace: "nowrap" }}>
            <div>
              <strong>No. Invoice:</strong> {order.invoice_number}
            </div>
            <div>
              <strong>Tgl Order:</strong> {formatDateId(order.order_date)}
            </div>
            <div>
              <strong>Tgl Kirim:</strong> {formatDateId(order.delivery_date)}
            </div>
          </div>
        </div>
      )}

      {/* Main Invoice Table */}
      <table
        style={{
          width: "100%",
          borderCollapse: "collapse",
          tableLayout: "fixed",
          border: "2px solid #111111",
          fontSize: "15px",
          color: "#111111",
        }}
      >
        <colgroup>
          <col style={{ width: "47%" }} />
          <col style={{ width: "14%" }} />
          <col style={{ width: "20%" }} />
          <col style={{ width: "19%" }} />
        </colgroup>
        <thead>
          <tr style={{ backgroundColor: "#161616", color: "#FFFFFF" }}>
            <th
              style={{
                border: "2px solid #111111",
                padding: "13px 16px",
                textAlign: "center",
                fontWeight: 700,
                fontSize: "15px",
              }}
            >
              Description
            </th>
            <th
              style={{
                border: "2px solid #111111",
                padding: "13px 12px",
                textAlign: "center",
                fontWeight: 700,
                fontSize: "15px",
              }}
            >
              Quantity
            </th>
            <th
              style={{
                border: "2px solid #111111",
                padding: "13px 12px",
                textAlign: "center",
                fontWeight: 700,
                fontSize: "15px",
              }}
            >
              Price per Item
            </th>
            <th
              style={{
                border: "2px solid #111111",
                padding: "13px 12px",
                textAlign: "center",
                fontWeight: 700,
                fontSize: "15px",
              }}
            >
              Amount
            </th>
          </tr>
        </thead>

        <tbody>
          {order.order_items.map((item) => (
            <tr key={item.id}>
              <td
                style={{
                  border: "2px solid #111111",
                  padding: "22px 24px",
                  textAlign: "center",
                  verticalAlign: "middle",
                  lineHeight: 1.45,
                  fontWeight: 400,
                }}
              >
                {item.description}
              </td>
              <td
                style={{
                  border: "2px solid #111111",
                  padding: "22px 12px",
                  textAlign: "center",
                  verticalAlign: "middle",
                }}
              >
                {item.quantity}
              </td>
              <td
                style={{
                  border: "2px solid #111111",
                  padding: "22px 12px",
                  textAlign: "center",
                  verticalAlign: "middle",
                  whiteSpace: "nowrap",
                }}
              >
                {formatInvoiceRupiah(item.unit_price)}
              </td>
              <td
                style={{
                  border: "2px solid #111111",
                  padding: "22px 12px",
                  textAlign: "center",
                  verticalAlign: "middle",
                  whiteSpace: "nowrap",
                }}
              >
                {formatInvoiceRupiah(item.line_total)}
              </td>
            </tr>
          ))}

          {hasDeliveryFee && (
            <tr>
              <td
                style={{
                  border: "2px solid #111111",
                  padding: "22px 24px",
                  textAlign: "center",
                  verticalAlign: "middle",
                  lineHeight: 1.45,
                }}
              >
                <div>Delivery Fee</div>
                {deliveryAreaText && <div>{deliveryAreaText}</div>}
              </td>
              <td
                style={{
                  border: "2px solid #111111",
                  padding: "22px 12px",
                  textAlign: "center",
                  verticalAlign: "middle",
                }}
              >
                -
              </td>
              <td
                style={{
                  border: "2px solid #111111",
                  padding: "22px 12px",
                  textAlign: "center",
                  verticalAlign: "middle",
                  whiteSpace: "nowrap",
                }}
              >
                {formatInvoiceRupiah(order.delivery_fee)}
              </td>
              <td
                style={{
                  border: "2px solid #111111",
                  padding: "22px 12px",
                  textAlign: "center",
                  verticalAlign: "middle",
                  whiteSpace: "nowrap",
                }}
              >
                {formatInvoiceRupiah(order.delivery_fee)}
              </td>
            </tr>
          )}

          {/* TOTAL Row */}
          <tr>
            <td
              style={{
                border: "2px solid #111111",
                padding: "22px 24px",
                textAlign: "center",
                verticalAlign: "middle",
                fontWeight: 700,
                letterSpacing: "0.02em",
              }}
            >
              TOTAL
            </td>
            <td
              style={{
                border: "2px solid #111111",
                padding: "22px 12px",
              }}
            />
            <td
              style={{
                border: "2px solid #111111",
                padding: "22px 12px",
              }}
            />
            <td
              style={{
                border: "2px solid #111111",
                padding: "22px 12px",
                textAlign: "center",
                verticalAlign: "middle",
                whiteSpace: "nowrap",
                fontWeight: 600,
              }}
            >
              {formatInvoiceRupiah(order.total_amount)}
            </td>
          </tr>
        </tbody>
      </table>

      {/* Footer: Payment Terms & Bank on Left, Cursive "Thank You" on Right */}
      <div
        style={{
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "space-between",
          marginTop: "46px",
          gap: "24px",
        }}
      >
        <div style={{ maxWidth: "560px", lineHeight: 1.55 }}>
          <p
            style={{
              margin: 0,
              fontSize: "15.5px",
              fontWeight: 700,
              fontStyle: "italic",
              color: "#111111",
            }}
          >
            {paymentTerms}
          </p>
          <p
            style={{
              margin: "4px 0 0 0",
              fontSize: "15.5px",
              fontWeight: 700,
              color: "#111111",
            }}
          >
            {bankInfo}
          </p>
        </div>

        <div
          style={{
            fontFamily: "var(--font-script), 'Great Vibes', cursive",
            fontSize: "64px",
            lineHeight: 0.95,
            color: "#111111",
            whiteSpace: "nowrap",
            paddingRight: "6px",
          }}
        >
          Thank You
        </div>
      </div>
    </div>
  );
}
