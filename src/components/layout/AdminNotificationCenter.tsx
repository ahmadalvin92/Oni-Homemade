"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Bell,
  BellRing,
  CheckCheck,
  ExternalLink,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { formatDateId, formatDateTimeId, formatRupiah } from "@/lib/format";
import type { UserRole } from "@/types/database";

export interface NotificationOrderItem {
  id: number;
  invoice_number: string;
  customer_name: string;
  delivery_date: string;
  delivery_status: string;
  created_at: string;
  total_amount?: number;
  payment_status?: string;
}

const SEEN_ID_KEY = "oni_admin_last_seen_order_id";
const SOUND_PREF_KEY = "oni_admin_notif_sound";

function playChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, start: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.16, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration);
    };

    playTone(880, now, 0.16);
    playTone(1174.66, now + 0.14, 0.24);
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 800);
  } catch {
    // Ignore autoplay blocks gracefully
  }
}

export function useOrderNotifications(userRole: UserRole) {
  const [orders, setOrders] = useState<NotificationOrderItem[]>([]);
  const [seenId, setSeenId] = useState<number>(0);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [browserPerm, setBrowserPerm] = useState<NotificationPermission | "unsupported">("default");
  const [liveAlert, setLiveAlert] = useState<NotificationOrderItem | null>(null);

  const knownLatestIdRef = useRef<number | null>(null);
  const soundEnabledRef = useRef<boolean>(true);

  useEffect(() => {
    try {
      const savedSound = localStorage.getItem(SOUND_PREF_KEY);
      if (savedSound === "false") {
        setSoundEnabled(false);
        soundEnabledRef.current = false;
      }
      const savedSeen = Number(localStorage.getItem(SEEN_ID_KEY) || 0);
      if (Number.isFinite(savedSeen) && savedSeen > 0) {
        setSeenId(savedSeen);
      }
      if (typeof Notification !== "undefined") {
        setBrowserPerm(Notification.permission);
      } else {
        setBrowserPerm("unsupported");
      }
    } catch {
      // Ignore storage access error
    }
  }, []);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch("/api/orders/notifications", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json().catch(() => null);
      if (!data || !Array.isArray(data.orders)) return;

      const list = data.orders as NotificationOrderItem[];
      const latestId = Number(data.latestId) || 0;
      setOrders(list);

      // Initialize stored seenId on very first load without false alarm
      let currentSeen = Number(localStorage.getItem(SEEN_ID_KEY) || 0);
      if (!currentSeen && latestId > 0) {
        currentSeen = latestId;
        localStorage.setItem(SEEN_ID_KEY, String(latestId));
        setSeenId(latestId);
      }

      if (
        knownLatestIdRef.current !== null &&
        latestId > knownLatestIdRef.current &&
        list.length > 0
      ) {
        const newest = list[0];
        setLiveAlert(newest);

        if (soundEnabledRef.current) {
          playChime();
        }

        if (
          typeof Notification !== "undefined" &&
          Notification.permission === "granted"
        ) {
          try {
            new Notification(`Pesanan Baru Oni Homemade!`, {
              body: `${newest.customer_name} (${newest.invoice_number}) · Kirim ${formatDateId(newest.delivery_date)}`,
              icon: "/icon.svg",
            });
          } catch {
            // Ignore notification errors
          }
        }

        window.dispatchEvent(new CustomEvent("oni:new-order", { detail: newest }));
      }

      knownLatestIdRef.current = latestId;
    } catch {
      // Ignore transient network errors during background polling
    }
  }, []);

  useEffect(() => {
    fetchNotifications();

    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchNotifications();
      }
    }, 10000);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        fetchNotifications();
      }
    };

    window.addEventListener("focus", handleVisibilityOrFocus);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", handleVisibilityOrFocus);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
    };
  }, [fetchNotifications]);

  const unreadCount = orders.filter((o) => o.id > seenId).length;

  function markAllRead() {
    const latest = orders[0]?.id ?? seenId;
    setSeenId(latest);
    setLiveAlert(null);
    try {
      localStorage.setItem(SEEN_ID_KEY, String(latest));
    } catch {
      // Ignore
    }
  }

  function toggleSound() {
    const next = !soundEnabled;
    setSoundEnabled(next);
    soundEnabledRef.current = next;
    try {
      localStorage.setItem(SOUND_PREF_KEY, String(next));
    } catch {
      // Ignore
    }
    if (next) playChime();
  }

  async function requestBrowserNotification() {
    if (typeof Notification === "undefined") return;
    try {
      const perm = await Notification.requestPermission();
      setBrowserPerm(perm);
    } catch {
      // Ignore
    }
  }

  return {
    userRole,
    orders,
    seenId,
    unreadCount,
    soundEnabled,
    browserPerm,
    liveAlert,
    dismissLiveAlert: () => setLiveAlert(null),
    markAllRead,
    toggleSound,
    requestBrowserNotification,
  };
}

type NotificationState = ReturnType<typeof useOrderNotifications>;

export function NotificationBell({
  state,
  align = "left",
}: {
  state: NotificationState;
  align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const isStaff = state.userRole === "STAFF";

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`relative inline-flex items-center justify-center rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
          state.unreadCount > 0
            ? "border-[#7B1E26]/40 bg-[#7B1E26]/10 text-[#7B1E26]"
            : "border-[#E5DED4] bg-white text-[#5C4E46] hover:bg-[#FAF8F5]"
        }`}
        aria-label="Notifikasi pesanan baru"
        title="Notifikasi pesanan baru"
      >
        {state.unreadCount > 0 ? (
          <BellRing className="h-4 w-4 animate-pulse text-[#7B1E26]" />
        ) : (
          <Bell className="h-4 w-4" />
        )}
        {state.unreadCount > 0 && (
          <span className="ml-1 inline-flex min-w-[18px] items-center justify-center rounded-full bg-[#7B1E26] px-1 text-[10px] font-bold text-white">
            {state.unreadCount > 9 ? "9+" : state.unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setOpen(false)}
          />
          <div
            className={`fixed right-3 left-3 top-16 z-50 rounded-2xl border border-[#E5DED4] bg-white shadow-2xl sm:absolute sm:top-full sm:mt-2 sm:w-88 ${
              align === "right" ? "sm:right-0 sm:left-auto" : "sm:left-0 sm:right-auto"
            }`}
          >
            <div className="flex items-center justify-between border-b border-[#E5DED4] px-4 py-3">
              <div>
                <p className="text-xs font-bold text-[#1F1A17]">
                  Notifikasi Pesanan Masuk
                </p>
                <p className="text-[10px] font-medium text-emerald-700">
                  ● Pemantauan otomatis aktif
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={state.toggleSound}
                  title={state.soundEnabled ? "Matikan suara" : "Aktifkan suara"}
                  className="rounded-lg border border-[#E5DED4] p-1.5 text-[#5C4E46] hover:bg-[#FAF8F5]"
                >
                  {state.soundEnabled ? (
                    <Volume2 className="h-3.5 w-3.5 text-[#2F5229]" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5 text-[#8C7E75]" />
                  )}
                </button>
                {state.unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={state.markAllRead}
                    title="Tandai semua dibaca"
                    className="inline-flex items-center gap-1 rounded-lg bg-[#FAF8F5] px-2 py-1 text-[10px] font-semibold text-[#7B1E26] hover:bg-[#F5EFE4]"
                  >
                    <CheckCheck className="h-3 w-3" />
                    Dibaca
                  </button>
                )}
              </div>
            </div>

            {state.browserPerm === "default" && (
              <div className="border-b border-[#E5DED4] bg-amber-50/70 px-4 py-2 text-[11px] text-amber-900">
                <button
                  type="button"
                  onClick={state.requestBrowserNotification}
                  className="font-semibold underline hover:text-[#7B1E26]"
                >
                  Aktifkan Notifikasi Browser
                </button>{" "}
                agar muncul alert meski tab diminimize.
              </div>
            )}

            <div className="max-h-72 divide-y divide-[#F0EAE0] overflow-y-auto">
              {state.orders.length === 0 ? (
                <div className="px-4 py-6 text-center text-xs text-[#6B5F58]">
                  Belum ada pesanan masuk.
                </div>
              ) : (
                state.orders.slice(0, 8).map((item) => {
                  const isUnread = item.id > state.seenId;
                  const targetHref = isStaff
                    ? "/admin"
                    : `/admin/orders/${item.id}/invoice`;
                  return (
                    <Link
                      key={item.id}
                      href={targetHref}
                      onClick={() => {
                        state.markAllRead();
                        setOpen(false);
                      }}
                      className={`block px-4 py-2.5 transition hover:bg-[#FAF8F5] ${
                        isUnread ? "bg-[#7B1E26]/5" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold text-[#7B1E26]">
                          {item.invoice_number}
                        </span>
                        {isUnread ? (
                          <span className="rounded-full bg-[#7B1E26] px-1.5 py-0.5 text-[9px] font-bold text-white">
                            BARU
                          </span>
                        ) : (
                          <ExternalLink className="h-3 w-3 text-[#8C7E75]" />
                        )}
                      </div>
                      <p className="mt-0.5 text-xs font-semibold text-[#1F1A17]">
                        {item.customer_name}
                      </p>
                      <div className="mt-0.5 flex items-center justify-between text-[11px] text-[#6B5F58]">
                        <span>Kirim: {formatDateId(item.delivery_date)}</span>
                        {!isStaff && typeof item.total_amount === "number" && (
                          <span className="font-semibold text-[#1F1A17]">
                            {formatRupiah(item.total_amount)}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[10px] text-[#8C7E75]">
                        Masuk: {formatDateTimeId(item.created_at)}
                      </p>
                    </Link>
                  );
                })
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export function NewOrderFloatingBanner({
  state,
}: {
  state: NotificationState;
}) {
  if (!state.liveAlert) return null;
  const item = state.liveAlert;
  const isStaff = state.userRole === "STAFF";

  return (
    <div className="no-print fixed right-4 top-4 z-50 w-[calc(100vw-2rem)] max-w-sm rounded-2xl border-2 border-[#7B1E26] bg-white p-4 shadow-2xl sm:right-6 sm:top-6">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#7B1E26] text-white">
            <BellRing className="h-4 w-4 animate-bounce" />
          </span>
          <div>
            <p className="text-xs font-extrabold tracking-wide text-[#7B1E26] uppercase">
              Pesanan Baru Masuk!
            </p>
            <p className="font-mono text-[11px] font-bold text-[#5C4E46]">
              {item.invoice_number}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={state.dismissLiveAlert}
          className="rounded p-1 text-[#8C7E75] hover:bg-[#FAF8F5]"
          aria-label="Tutup notifikasi"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-2.5 rounded-xl bg-[#FAF8F5] px-3 py-2 text-xs">
        <p className="font-bold text-[#1F1A17]">{item.customer_name}</p>
        <p className="text-[#5C4E46]">
          Jadwal Kirim: {formatDateId(item.delivery_date, true)}
        </p>
        {!isStaff && typeof item.total_amount === "number" && (
          <p className="mt-0.5 font-bold text-[#7B1E26]">
            {formatRupiah(item.total_amount)}
          </p>
        )}
      </div>

      <div className="mt-3 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={state.markAllRead}
          className="rounded-lg border border-[#E5DED4] px-3 py-1.5 text-[11px] font-semibold text-[#5C4E46] hover:bg-[#FAF8F5]"
        >
          Tandai Dibaca
        </button>
        <Link
          href={isStaff ? "/admin" : `/admin/orders/${item.id}/invoice`}
          onClick={state.markAllRead}
          className="rounded-lg bg-[#7B1E26] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#5C151B]"
        >
          {isStaff ? "Lihat Jadwal" : "Buka Invoice"}
        </Link>
      </div>
    </div>
  );
}
