"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  AtSign,
  Edit3,
  Image as ImageIcon,
  LayoutGrid,
  MessageCircle,
  Plus,
  Search,
  Sparkles,
  Table2,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { BRAND } from "@/lib/constants";
import { formatRupiah } from "@/lib/format";
import type { MenuItem, UserRole } from "@/types/database";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { ToastContainer, useToast } from "@/components/ui/Toast";

interface MenuFormState {
  name: string;
  invoice_label: string;
  category: string;
  variant: string;
  price: number;
  description: string;
  image_url: string;
  sort_order: number;
  is_active: boolean;
}

const EMPTY_MENU_FORM: MenuFormState = {
  name: "",
  invoice_label: "",
  category: "Lapis Legit Prunes",
  variant: "",
  price: 0,
  description: "",
  image_url: "",
  sort_order: 100,
  is_active: true,
};

const PRESET_MENU_PHOTOS = [
  { label: "Lapis Legit", url: "/images/menus/lapis-legit.jpg" },
  { label: "Macaroni", url: "/images/menus/macaroni-cheese.jpg" },
  { label: "Banana Cake", url: "/images/menus/banana-cheese.jpg" },
  { label: "Chicken Rosemary", url: "/images/menus/chicken-rosemary.jpg" },
  { label: "Kartu Ucapan", url: "/images/menus/kartu-ucapan.svg" },
];

async function resizeImageFileToDataUrl(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Format gambar tidak didukung."));
    el.src = dataUrl;
  });

  const targetSize = 480;
  const canvas = document.createElement("canvas");
  canvas.width = targetSize;
  canvas.height = targetSize;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas tidak tersedia.");

  // Center-crop to square
  const side = Math.min(img.width, img.height);
  const sx = Math.max(0, Math.floor((img.width - side) / 2));
  const sy = Math.max(0, Math.floor((img.height - side) / 2));

  ctx.drawImage(img, sx, sy, side, side, 0, 0, targetSize, targetSize);
  return canvas.toDataURL("image/jpeg", 0.82);
}

function sortMenusList(list: MenuItem[]): MenuItem[] {
  return [...list].sort(
    (a, b) => a.sort_order - b.sort_order || a.id - b.id
  );
}

function formatShortPrice(price: number): string {
  if (price >= 1000 && price % 1000 === 0) {
    return `${price / 1000}K`;
  }
  return formatRupiah(price);
}

export function MenusManager({
  initialMenus,
  userRole,
}: {
  initialMenus: MenuItem[];
  userRole: UserRole;
}) {
  const isSuperAdmin = userRole === "SUPER_ADMIN";
  const { toasts, showToast, dismiss } = useToast();

  const [menus, setMenus] = useState<MenuItem[]>(() =>
    sortMenusList(initialMenus)
  );
  const [viewMode, setViewMode] = useState<"catalog" | "table">("catalog");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "ACTIVE" | "INACTIVE"
  >("ALL");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingMenu, setEditingMenu] = useState<MenuItem | null>(null);
  const [form, setForm] = useState<MenuFormState>(EMPTY_MENU_FORM);
  const [saving, setSaving] = useState(false);
  const [reorderingId, setReorderingId] = useState<number | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<MenuItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const categories = useMemo(() => {
    const ordered: string[] = [];
    for (const m of menus) {
      const cat = m.category || "Menu Utama";
      if (!ordered.includes(cat)) ordered.push(cat);
    }
    return ["ALL", ...ordered];
  }, [menus]);

  const existingCategories = useMemo(
    () => categories.filter((c) => c !== "ALL"),
    [categories]
  );

  const filteredMenus = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortMenusList(menus).filter((m) => {
      if (categoryFilter !== "ALL" && m.category !== categoryFilter) {
        return false;
      }
      if (statusFilter === "ACTIVE" && !m.is_active) return false;
      if (statusFilter === "INACTIVE" && m.is_active) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.invoice_label.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        m.variant.toLowerCase().includes(q)
      );
    });
  }, [menus, search, categoryFilter, statusFilter]);

  const groupedByCategory = useMemo(() => {
    const map = new Map<string, MenuItem[]>();
    for (const item of filteredMenus) {
      const cat = item.category || "Menu Utama";
      const list = map.get(cat) ?? [];
      list.push(item);
      map.set(cat, list);
    }
    return Array.from(map.entries());
  }, [filteredMenus]);

  function openCreateModal(presetCategory?: string) {
    const maxSort = menus.reduce(
      (max, item) => Math.max(max, item.sort_order),
      0
    );
    setEditingMenu(null);
    setForm({
      ...EMPTY_MENU_FORM,
      category: presetCategory || existingCategories[0] || "Menu Utama",
      sort_order: maxSort + 10,
    });
    setModalOpen(true);
  }

  function openEditModal(menu: MenuItem) {
    setEditingMenu(menu);
    setForm({
      name: menu.name,
      invoice_label: menu.invoice_label,
      category: menu.category,
      variant: menu.variant,
      price: menu.price,
      description: menu.description,
      image_url: menu.image_url || "",
      sort_order: menu.sort_order,
      is_active: menu.is_active,
    });
    setModalOpen(true);
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const resized = await resizeImageFileToDataUrl(file);
      setForm((prev) => ({ ...prev, image_url: resized }));
      showToast("Foto menu siap disimpan.");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal memproses foto.",
        "error"
      );
    } finally {
      e.target.value = "";
    }
  }

  async function handleSaveMenu(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) {
      showToast("Nama menu wajib diisi.", "error");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...form,
        name: form.name.trim(),
        invoice_label: form.invoice_label.trim() || form.name.trim(),
        category: form.category.trim() || "Menu Utama",
        variant: form.variant.trim(),
        description: form.description.trim(),
        image_url: form.image_url.trim(),
        price: Math.max(0, Math.round(Number(form.price) || 0)),
        sort_order: Math.round(Number(form.sort_order) || 100),
      };

      const url = editingMenu ? `/api/menus/${editingMenu.id}` : "/api/menus";
      const method = editingMenu ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data?.error || "Gagal menyimpan menu.", "error");
        return;
      }

      if (editingMenu) {
        setMenus((prev) =>
          sortMenusList(
            prev.map((m) => (m.id === editingMenu.id ? data.menu : m))
          )
        );
        showToast("Menu berhasil diperbarui!");
      } else {
        setMenus((prev) => sortMenusList([...prev, data.menu]));
        showToast("Menu baru berhasil ditambahkan!");
      }

      setModalOpen(false);
    } catch {
      showToast("Gagal terhubung ke server.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(menu: MenuItem) {
    const nextActive = !menu.is_active;
    setMenus((prev) =>
      prev.map((m) => (m.id === menu.id ? { ...m, is_active: nextActive } : m))
    );

    try {
      const res = await fetch(`/api/menus/${menu.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: nextActive }),
      });
      if (!res.ok) {
        setMenus((prev) =>
          prev.map((m) =>
            m.id === menu.id ? { ...m, is_active: menu.is_active } : m
          )
        );
        showToast("Gagal mengubah status menu.", "error");
        return;
      }
      showToast(
        nextActive ? `${menu.name} diaktifkan.` : `${menu.name} dinonaktifkan.`
      );
    } catch {
      setMenus((prev) =>
        prev.map((m) =>
          m.id === menu.id ? { ...m, is_active: menu.is_active } : m
        )
      );
      showToast("Koneksi terputus.", "error");
    }
  }

  async function handleMoveItem(
    listInScope: MenuItem[],
    index: number,
    direction: "up" | "down"
  ) {
    const targetIdx = direction === "up" ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= listInScope.length) return;

    const current = listInScope[index];
    const swapWith = listInScope[targetIdx];

    let newCurrentOrder = swapWith.sort_order;
    let newSwapOrder = current.sort_order;
    if (newCurrentOrder === newSwapOrder) {
      newCurrentOrder = direction === "up" ? swapWith.sort_order - 1 : swapWith.sort_order + 1;
    }

    const previous = menus;
    setReorderingId(current.id);
    setMenus((prev) =>
      sortMenusList(
        prev.map((m) => {
          if (m.id === current.id) return { ...m, sort_order: newCurrentOrder };
          if (m.id === swapWith.id) return { ...m, sort_order: newSwapOrder };
          return m;
        })
      )
    );

    try {
      const [resA, resB] = await Promise.all([
        fetch(`/api/menus/${current.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sort_order: newCurrentOrder }),
        }),
        fetch(`/api/menus/${swapWith.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sort_order: newSwapOrder }),
        }),
      ]);

      if (!resA.ok || !resB.ok) {
        setMenus(previous);
        showToast("Gagal menyimpan urutan menu.", "error");
      }
    } catch {
      setMenus(previous);
      showToast("Koneksi terputus saat mengatur urutan.", "error");
    } finally {
      setReorderingId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/menus/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data?.error || "Gagal menghapus menu.", "error");
        return;
      }
      setMenus((prev) => prev.filter((m) => m.id !== deleteTarget.id));
      showToast(`Menu "${deleteTarget.name}" dihapus.`);
      setDeleteTarget(null);
    } catch {
      showToast("Terjadi kesalahan saat menghapus menu.", "error");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <ToastContainer toasts={toasts} onDismiss={dismiss} />

      {/* Header + Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-brand text-3xl font-semibold text-[#1F1A17]">
            Master Menu Oni Homemade
          </h1>
          <p className="mt-1 text-sm text-[#6B5F58]">
            Atur kategori, varian ukuran, harga, urutan menu, dan label otomatis untuk Invoice & Smart WA Parser.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-[#E5DED4] bg-white p-1 shadow-xs">
            <button
              type="button"
              onClick={() => setViewMode("catalog")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === "catalog"
                  ? "bg-[#7B1E26] text-white"
                  : "text-[#5C4E46] hover:bg-[#FAF8F5]"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Katalog Menu
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === "table"
                  ? "bg-[#7B1E26] text-white"
                  : "text-[#5C4E46] hover:bg-[#FAF8F5]"
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              Tabel Kelola
            </button>
          </div>

          <button
            type="button"
            onClick={() => openCreateModal()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#7B1E26] px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#5C151B]"
          >
            <Plus className="h-4 w-4" />
            Tambah Menu Baru
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-[#E5DED4] bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5 pb-3">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                categoryFilter === cat
                  ? "bg-[#7B1E26] text-white"
                  : "bg-[#FAF8F5] text-[#5C4E46] hover:bg-[#F0E8DC]"
              }`}
            >
              {cat === "ALL" ? "Semua Kategori" : cat}
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8C7E75]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama menu, kategori, label invoice, atau varian..."
              className="w-full rounded-xl border border-[#E5DED4] bg-[#FAF8F5] py-2 pr-3 pl-9 text-sm focus:border-[#7B1E26] focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "ALL" | "ACTIVE" | "INACTIVE")
            }
            className="rounded-xl border border-[#E5DED4] bg-[#FAF8F5] px-3 py-2 text-sm focus:border-[#7B1E26] focus:bg-white focus:outline-none"
          >
            <option value="ALL">Semua Status</option>
            <option value="ACTIVE">Hanya Menu Aktif</option>
            <option value="INACTIVE">Nonaktif</option>
          </select>
        </div>
      </div>

      {filteredMenus.length === 0 ? (
        <div className="rounded-2xl border border-[#E5DED4] bg-white px-6 py-12 text-center">
          <p className="text-base font-semibold text-[#1F1A17]">
            Belum ada menu yang sesuai filter
          </p>
          <p className="mt-1 text-sm text-[#6B5F58]">
            Klik &ldquo;Tambah Menu Baru&rdquo; untuk menambahkan item menu.
          </p>
        </div>
      ) : viewMode === "catalog" ? (
        /* Flyer-Inspired Katalog Menu View */
        <div className="rounded-3xl border-2 border-[#2F5229]/30 bg-white p-5 shadow-sm sm:p-8">
          {/* Flyer Header */}
          <div className="flex flex-col items-center border-b border-[#E5DED4] pb-6 text-center">
            <div className="flex w-full max-w-md items-center justify-center gap-3">
              <div className="h-[1px] flex-1 bg-[#2F5229]/40" />
              <Sparkles className="h-3.5 w-3.5 text-[#2F5229]" />
              <BrandLogo variant="medallion" size="md" />
              <Sparkles className="h-3.5 w-3.5 text-[#2F5229]" />
              <div className="h-[1px] flex-1 bg-[#2F5229]/40" />
            </div>
            <h2 className="mt-3 font-brand text-3xl font-bold tracking-wide text-[#7B1E26] uppercase sm:text-4xl">
              Oni Homemade Menu
            </h2>
            <p className="mt-1 text-xs font-medium text-[#6B5F58]">
              Tampilan katalog & pengaturan menu — klik Edit, atur urutan (↑/↓), atau nonaktifkan item langsung dari sini.
            </p>
          </div>

          {/* Grouped Category Cards */}
          <div className="mt-6 space-y-5">
            {groupedByCategory.map(([categoryName, categoryItems]) => {
              const primaryPhoto =
                categoryItems.find((item) => item.image_url)?.image_url || "";
              return (
                <div
                  key={categoryName}
                  className="rounded-[28px] border-2 border-[#2F5229]/70 bg-[#F5EFE4]/75 p-5 sm:px-7 sm:py-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2F5229]/20 pb-3">
                    <div className="flex items-center gap-3.5">
                      {primaryPhoto && (
                        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full border-2 border-[#2F5229] bg-white shadow-xs">
                          <img
                            src={primaryPhoto}
                            alt={categoryName}
                            className="h-full w-full scale-105 object-cover"
                          />
                        </div>
                      )}
                      <h3 className="font-brand text-2xl font-bold text-[#7B1E26] sm:text-[28px]">
                        {categoryName}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => openCreateModal(categoryName)}
                      className="inline-flex items-center gap-1 rounded-full border border-[#2F5229]/35 bg-white px-3 py-1 text-[11px] font-semibold text-[#2F5229] transition hover:bg-[#2F5229] hover:text-white"
                    >
                      <Plus className="h-3 w-3" />
                      Tambah di Kategori Ini
                    </button>
                  </div>

                  <div className="mt-3 divide-y divide-[#2F5229]/15">
                    {categoryItems.map((menu, idx) => (
                      <div
                        key={menu.id}
                        className={`flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between ${
                          !menu.is_active ? "opacity-55" : ""
                        }`}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          {menu.image_url && menu.image_url !== primaryPhoto && (
                            <img
                              src={menu.image_url}
                              alt={menu.name}
                              className="h-10 w-10 shrink-0 rounded-full border border-[#2F5229]/60 object-cover"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-[#1F1A17] sm:text-base">
                                {menu.name}
                              </span>
                              {menu.variant && (
                                <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium italic text-[#5C4E46] ring-1 ring-[#E5DED4]">
                                  ({menu.variant})
                                </span>
                              )}
                              {!menu.is_active && (
                                <span className="rounded-full bg-stone-200 px-2 py-0.5 text-[10px] font-bold text-stone-700">
                                  NONAKTIF
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-xs text-[#6B5F58]">
                              Label Invoice:{" "}
                              <span className="font-medium text-[#3D332D]">
                                {menu.invoice_label}
                              </span>
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                          <div className="text-left sm:text-right">
                            <span className="text-base font-extrabold text-[#7B1E26]">
                              {formatShortPrice(menu.price)}
                            </span>
                            <span className="ml-2 text-xs font-medium text-[#6B5F58]">
                              ({formatRupiah(menu.price)})
                            </span>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0 || reorderingId === menu.id}
                              onClick={() =>
                                handleMoveItem(categoryItems, idx, "up")
                              }
                              title="Geser ke atas"
                              className="rounded-lg border border-[#E5DED4] bg-white p-1.5 text-[#5C4E46] hover:bg-[#FAF8F5] disabled:opacity-35"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={
                                idx === categoryItems.length - 1 ||
                                reorderingId === menu.id
                              }
                              onClick={() =>
                                handleMoveItem(categoryItems, idx, "down")
                              }
                              title="Geser ke bawah"
                              className="rounded-lg border border-[#E5DED4] bg-white p-1.5 text-[#5C4E46] hover:bg-[#FAF8F5] disabled:opacity-35"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleToggleActive(menu)}
                              className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                                menu.is_active
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                  : "border-stone-200 bg-stone-100 text-stone-600 hover:bg-stone-200"
                              }`}
                            >
                              {menu.is_active ? "Aktif" : "Nonaktif"}
                            </button>

                            <button
                              type="button"
                              onClick={() => openEditModal(menu)}
                              title="Edit menu"
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E5DED4] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1F1A17] hover:bg-[#FAF8F5]"
                            >
                              <Edit3 className="h-3 w-3" />
                              Edit
                            </button>

                            {isSuperAdmin && (
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(menu)}
                                title="Hapus menu"
                                className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-600 hover:text-white"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Flyer Footer Note */}
          <div className="mt-6 flex flex-col items-center gap-2 border-t border-[#E5DED4] pt-5 text-center">
            <p className="text-xs font-semibold italic text-[#3D332D]">
              * Pre-Order Maksimal H-{BRAND.preOrderLeadDays} Pemesanan *
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4 text-xs font-semibold text-[#2F5229]">
              <span className="inline-flex items-center gap-1.5">
                <AtSign className="h-3.5 w-3.5" />
                {BRAND.instagram}
              </span>
              <span className="rounded-full bg-[#2F5229] px-4 py-1 font-brand text-sm text-white">
                Book now!
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MessageCircle className="h-3.5 w-3.5" />
                {BRAND.whatsapp}
              </span>
            </div>
          </div>
        </div>
      ) : (
        /* Tabel Kelola View */
        <div className="overflow-hidden rounded-2xl border border-[#E5DED4] bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E5DED4] bg-[#FAF8F5] text-[11px] font-bold tracking-wider text-[#6B5F58] uppercase">
                  <th className="px-4 py-3.5">Urutan</th>
                  <th className="px-4 py-3.5">Kategori</th>
                  <th className="px-4 py-3.5">Nama Menu & Varian</th>
                  <th className="px-4 py-3.5">Label di Invoice</th>
                  <th className="px-4 py-3.5">Harga</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EAE0]">
                {filteredMenus.map((menu, idx) => (
                  <tr key={menu.id} className="hover:bg-[#FAF8F5]/70">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0 || reorderingId === menu.id}
                          onClick={() => handleMoveItem(filteredMenus, idx, "up")}
                          className="rounded border border-[#E5DED4] p-1 text-[#5C4E46] hover:bg-[#FAF8F5] disabled:opacity-35"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={
                            idx === filteredMenus.length - 1 ||
                            reorderingId === menu.id
                          }
                          onClick={() =>
                            handleMoveItem(filteredMenus, idx, "down")
                          }
                          className="rounded border border-[#E5DED4] p-1 text-[#5C4E46] hover:bg-[#FAF8F5] disabled:opacity-35"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-[#7B1E26]">
                      {menu.category}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {menu.image_url ? (
                          <img
                            src={menu.image_url}
                            alt={menu.name}
                            className="h-10 w-10 shrink-0 rounded-full border border-[#2F5229]/50 object-cover"
                          />
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-dashed border-[#D6CBC0] bg-[#FAF8F5] text-[#9B8E85]">
                            <ImageIcon className="h-4 w-4" />
                          </div>
                        )}
                        <div>
                          <p className="font-semibold text-[#1F1A17]">{menu.name}</p>
                          {menu.variant && (
                            <p className="text-xs text-[#6B5F58]">{menu.variant}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#5C4E46]">
                      {menu.invoice_label}
                    </td>
                    <td className="px-4 py-3 font-bold text-[#1F1A17] whitespace-nowrap">
                      {formatRupiah(menu.price)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(menu)}
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                          menu.is_active
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border-stone-200 bg-stone-100 text-stone-600"
                        }`}
                      >
                        {menu.is_active ? "Aktif" : "Nonaktif"}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(menu)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E5DED4] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1F1A17] hover:bg-[#F5EFE4]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        {isSuperAdmin && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(menu)}
                            className="inline-flex items-center rounded-lg border border-red-200 bg-red-50/70 p-1.5 text-red-700 hover:bg-red-600 hover:text-white"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#E5DED4] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E5DED4] px-6 py-4">
              <h3 className="text-base font-bold text-[#1F1A17]">
                {editingMenu ? "Edit Menu" : "Tambah Menu Baru"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-[#6B5F58] hover:bg-[#FAF8F5]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleSaveMenu}
              className="max-h-[82vh] space-y-4 overflow-y-auto p-6"
            >
              {/* Photo Upload & Preset Picker */}
              <div className="rounded-2xl border border-[#E5DED4] bg-[#FAF8F5] p-3.5">
                <label className="mb-2 block text-xs font-semibold text-[#3D332D]">
                  Foto Menu
                </label>
                <div className="flex items-center gap-4">
                  {form.image_url ? (
                    <img
                      src={form.image_url}
                      alt="Preview"
                      className="h-16 w-16 shrink-0 rounded-full border-2 border-[#2F5229] object-cover shadow-xs"
                    />
                  ) : (
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-[#D6CBC0] bg-white text-[#9B8E85]">
                      <ImageIcon className="h-6 w-6" />
                    </div>
                  )}

                  <div className="flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#2F5229] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#233F1F]">
                        <Upload className="h-3.5 w-3.5" />
                        Upload Foto
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handlePhotoUpload}
                          className="hidden"
                        />
                      </label>
                      {form.image_url && (
                        <button
                          type="button"
                          onClick={() => setForm({ ...form, image_url: "" })}
                          className="rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                        >
                          Hapus Foto
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {PRESET_MENU_PHOTOS.map((preset) => (
                        <button
                          key={preset.url}
                          type="button"
                          onClick={() =>
                            setForm({ ...form, image_url: preset.url })
                          }
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold transition ${
                            form.image_url === preset.url
                              ? "border-[#7B1E26] bg-[#7B1E26] text-white"
                              : "border-[#E5DED4] bg-white text-[#5C4E46] hover:bg-[#F5EFE4]"
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#3D332D]">
                  Nama Menu <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="cth: Lapis Legit Prunes (20x20)"
                  className="w-full rounded-xl border border-[#E5DED4] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:border-[#7B1E26] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#3D332D]">
                  Label di Invoice
                </label>
                <input
                  type="text"
                  value={form.invoice_label}
                  onChange={(e) =>
                    setForm({ ...form, invoice_label: e.target.value })
                  }
                  placeholder="Teks yang tampil di kolom Description Invoice"
                  className="w-full rounded-xl border border-[#E5DED4] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:border-[#7B1E26] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#3D332D]">
                    Kategori (pilih atau ketik baru)
                  </label>
                  <input
                    type="text"
                    list="oni-menu-categories"
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value })
                    }
                    placeholder="cth: Lapis Legit Prunes"
                    className="w-full rounded-xl border border-[#E5DED4] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:border-[#7B1E26] focus:bg-white focus:outline-none"
                  />
                  <datalist id="oni-menu-categories">
                    {existingCategories.map((cat) => (
                      <option key={cat} value={cat} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#3D332D]">
                    Varian / Ukuran
                  </label>
                  <input
                    type="text"
                    value={form.variant}
                    onChange={(e) =>
                      setForm({ ...form, variant: e.target.value })
                    }
                    placeholder="cth: 20x20 / Large"
                    className="w-full rounded-xl border border-[#E5DED4] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:border-[#7B1E26] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#3D332D]">
                    Harga Satuan (Rp) <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    required
                    value={form.price}
                    onChange={(e) =>
                      setForm({ ...form, price: Number(e.target.value) || 0 })
                    }
                    className="w-full rounded-xl border border-[#E5DED4] bg-[#FAF8F5] px-3.5 py-2 text-sm font-semibold focus:border-[#7B1E26] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#3D332D]">
                    Urutan Tampil
                  </label>
                  <input
                    type="number"
                    value={form.sort_order}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        sort_order: Number(e.target.value) || 100,
                      })
                    }
                    className="w-full rounded-xl border border-[#E5DED4] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:border-[#7B1E26] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#3D332D]">
                  Deskripsi Singkat
                </label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  className="w-full rounded-xl border border-[#E5DED4] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:border-[#7B1E26] focus:bg-white focus:outline-none"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-[#1F1A17]">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) =>
                    setForm({ ...form, is_active: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#7B1E26]"
                />
                Menu Aktif (ditampilkan saat input pesanan)
              </label>

              <div className="flex justify-end gap-2.5 border-t border-[#E5DED4] pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-[#E5DED4] px-4 py-2 text-xs font-semibold text-[#5C4E46] hover:bg-[#FAF8F5]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#7B1E26] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5C151B] disabled:opacity-60"
                >
                  {saving ? "Menyimpan..." : "Simpan Menu"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Menu Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E5DED4] bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-[#1F1A17]">Hapus Menu?</h3>
            <p className="mt-2 text-sm text-[#5C4E46]">
              Menu <span className="font-semibold">{deleteTarget.name}</span>{" "}
              akan dihapus dari Master Menu. Pesanan lama yang sudah menggunakan menu ini tetap aman.
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-[#E5DED4] px-4 py-2 text-xs font-semibold text-[#5C4E46]"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                {deleting ? "Menghapus..." : "Ya, Hapus"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
