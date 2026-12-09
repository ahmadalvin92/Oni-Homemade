import { NextResponse, type NextRequest } from "next/server";
import { requireUser } from "@/lib/auth-server";
import { buildOrdersWorkbookBuffer } from "@/lib/excel";
import { getJakartaTodayIso } from "@/lib/format";
import { fetchFilteredOrders, getRequestSearchParams } from "@/lib/orders-server";
import type { OrderWithItems } from "@/types/database";

export async function GET(request: NextRequest) {
  const auth = await requireUser(["SUPER_ADMIN", "ADMIN"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { orders } = await fetchFilteredOrders(
      getRequestSearchParams(request),
      auth.user.role
    );
    const buffer = buildOrdersWorkbookBuffer(orders as OrderWithItems[]);
    const filename = `Oni-Homemade-Pesanan-${getJakartaTodayIso()}.xlsx`;

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("GET /api/orders/export error:", err);
    return NextResponse.json(
      { error: "Gagal mengekspor data pesanan ke Excel." },
      { status: 500 }
    );
  }
}
