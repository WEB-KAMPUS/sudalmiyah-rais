"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import MobileBottomNav from "@/components/MobileBottomNav";
import {
  GraduationCap,
  Calendar,
  CheckCircle2,
  AlertCircle,
  FileText,
  Loader2,
  Projector,
  Presentation,
  MessageSquare,
  Clock,
  Phone,
  ShieldCheck,
  ExternalLink,
  Info,
  Users,
  BookOpen,
  Download,
  Building2,
  Layers,
  MapPin,
  Wallet,
} from "lucide-react";
import { FacilityBooking } from "@/lib/types";

export default function LayananPage() {
  const [formData, setFormData] = useState({
    applicantName: "",
    organization: "",
    applicantPhone: "",
    nim: "",
    mosqueName: "Masjid Hj. Sudalmiyah Rais",
    facilityName: "Ruang Shalat Utama / Hall Masjid",
    eventTitle: "",
    eventDate: "",
    startTime: "08:00",
    endTime: "12:00",
    letterUrl: "",
    notes: "",
  });

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [autoWaNotified, setAutoWaNotified] = useState(false);
  const [waPopupBlocked, setWaPopupBlocked] = useState(false);
  const [submittedData, setSubmittedData] = useState<{
    applicantName: string;
    organization: string;
    applicantPhone: string;
    nim: string;
    mosqueName?: string;
    facilityName: string;
    eventTitle: string;
    eventDate: string;
    startTime: string;
    endTime: string;
    letterUrl?: string;
    notes?: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bookings, setBookings] = useState<FacilityBooking[]>([]);
  const [filterStatus, setFilterStatus] = useState<"ALL" | "APPROVED" | "PENDING">("ALL");

  const PAK_DODI_WA_NUMBER = "628122684688";

  const buildPakDodiWaUrl = (data: {
    applicantName: string;
    organization: string;
    applicantPhone: string;
    nim: string;
    mosqueName?: string;
    facilityName: string;
    eventTitle: string;
    eventDate: string;
    startTime: string;
    endTime: string;
    letterUrl?: string;
  }) => {
    const text =
      `Assalamu'alaikum Pak Dodi (LPPIK / Penanggung Jawab Masjid Kampus UMS), saya menginformasikan pengajuan peminjaman ruang/fasilitas di Portal Resmi Masjid Kampus UMS:\n\n` +
      `• Nama Peminjam: ${data.applicantName}\n` +
      `• NIM: ${data.nim.toUpperCase()}\n` +
      `• No. WhatsApp Peminjam: ${data.applicantPhone}\n` +
      `• Lembaga / Ortom / UKM: ${data.organization}\n` +
      `• Pilihan Masjid: ${data.mosqueName || "Masjid Hj. Sudalmiyah Rais"}\n` +
      `• Ruang / Fasilitas / Barang: ${data.facilityName}\n` +
      `• Nama Agenda: ${data.eventTitle}\n` +
      `• Tanggal & Jam: ${data.eventDate} (${data.startTime} - ${data.endTime} WIB)\n` +
      (data.letterUrl ? `• Tautan Surat: ${data.letterUrl}\n` : "") +
      `\nMohon izin dan konfirmasinya, Pak. Terima kasih. Jazakallahu khair.`;
    return `https://wa.me/${PAK_DODI_WA_NUMBER}?text=${encodeURIComponent(text)}`;
  };

  const fetchBookings = async () => {
    try {
      const res = await fetch("/api/bookings");
      const json = await res.json();
      if (json.bookings) setBookings(json.bookings);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchBookings();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const payloadSnapshot = { ...formData };
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payloadSnapshot),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal mengajukan permohonan.");

      const serverNotified = Boolean(json.autoWaNotified);
      setAutoWaNotified(serverNotified);
      setSubmittedData(payloadSnapshot);
      setSuccess(
        serverNotified
          ? "Permohonan peminjaman berhasil diajukan dan notifikasi otomatis telah dikirimkan ke WhatsApp Pak Dodi."
          : "Permohonan peminjaman ruang & fasilitas berhasil diajukan. Silakan lanjutkan pengiriman notifikasi ke WhatsApp Pak Dodi agar peminjaman tercatat oleh beliau."
      );

      if (!serverNotified && typeof window !== "undefined") {
        const waWindow = window.open(
          buildPakDodiWaUrl(payloadSnapshot),
          "_blank",
          "noopener,noreferrer"
        );
        setWaPopupBlocked(!waWindow);
      } else {
        setWaPopupBlocked(false);
      }

      fetchBookings();
      setFormData({
        applicantName: "",
        organization: "",
        applicantPhone: "",
        nim: "",
        mosqueName: "Masjid Hj. Sudalmiyah Rais",
        facilityName: "Ruang Shalat Utama / Hall Masjid",
        eventTitle: "",
        eventDate: "",
        startTime: "08:00",
        endTime: "12:00",
        letterUrl: "",
        notes: "",
      });
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Terjadi kesalahan.");
      }
    } finally {
      setLoading(false);
    }
  };

  const filteredBookings = bookings.filter((b) => {
    if (filterStatus === "ALL") return true;
    return b.status === filterStatus;
  });

  const approvedCount = bookings.filter((b) => b.status === "APPROVED").length;
  const pendingCount = bookings.filter((b) => b.status === "PENDING").length;

  const getBookingIcon = (facilityName: string) => {
    const lower = facilityName.toLowerCase();
    if (lower.includes("ruang") || lower.includes("hall") || lower.includes("serambi")) {
      return <Building2 className="w-4 h-4 text-[#003B73]" />;
    }
    if (lower.includes("paket")) {
      return <Layers className="w-4 h-4 text-[#003B73]" />;
    }
    if (lower.includes("layar") || lower.includes("papan") || lower.includes("screen")) {
      return <Presentation className="w-4 h-4 text-[#B58A1E]" />;
    }
    return <Projector className="w-4 h-4 text-[#003B73]" />;
  };

  const formatDateDisplay = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-stone-900 flex flex-col font-sans">
      <Navbar />

      <main className="flex-1 w-full">
        {/* Header Banner - Peminjaman Ruang Masjid & Fasilitas */}
        <section className="bg-white border-b border-stone-200/90 py-10 sm:py-14 text-center relative overflow-hidden">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            <h1 className="text-3xl sm:text-5xl font-extrabold text-stone-900 tracking-tight font-serif leading-tight">
              Peminjaman Ruang Masjid &amp; <span className="text-[#003B73]">Fasilitas</span>
            </h1>
            <p className="text-xs sm:text-sm md:text-base text-stone-600 mt-3.5 leading-relaxed max-w-3xl mx-auto">
              Layanan permohonan peminjaman ruang ibadah, hall serbaguna, serambi, serta inventaris resmi (proyektor &amp; layar) di seluruh jaringan 6 masjid kampus UMS. Fasilitas ini diperuntukkan bagi Ortom (IMM, HW, Tapak Suci), HMP, UKM, fakultas, dan segenap sivitas akademika UMS untuk menyelenggarakan kajian, syiar Islam, rapat koordinasi, pelatihan kader, serta pembinaan keumatan.
            </p>
          </div>
        </section>

        {/* Quick Nav Cards: Layanan Masjid */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-6 sm:-mt-8 relative z-20">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Link
              href="/layanan/keuangan"
              className="bg-white p-4 sm:p-5 rounded-2xl border border-stone-200/90 shadow-sm hover:shadow-md hover:border-[#003B73] transition-all flex items-center gap-4 group"
            >
              <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <Wallet className="w-6 h-6" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-stone-900 group-hover:text-[#003B73] transition-colors truncate font-serif">
                    Laporan Keuangan
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800">
                    Baru
                  </span>
                </div>
                <p className="text-xs text-stone-500 line-clamp-1 mt-0.5">
                  Tabel infaq masuk &amp; keluar masjid
                </p>
              </div>
            </Link>

            <Link
              href="/layanan/khutbah"
              className="bg-white p-4 sm:p-5 rounded-2xl border border-stone-200/90 shadow-sm hover:shadow-md hover:border-[#003B73] transition-all flex items-center gap-4 group"
            >
              <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[#B58A1E] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <BookOpen className="w-6 h-6" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-bold text-stone-900 group-hover:text-[#003B73] transition-colors truncate font-serif">
                  Naskah Khutbah Jum&apos;at
                </h3>
                <p className="text-xs text-stone-500 line-clamp-1 mt-0.5">
                  Suara Muhammadiyah &amp; Takmir UMS
                </p>
              </div>
            </Link>

            <a
              href="#form-peminjaman"
              className="bg-white p-4 sm:p-5 rounded-2xl border border-stone-200/90 shadow-sm hover:shadow-md hover:border-[#003B73] transition-all flex items-center gap-4 group"
            >
              <div className="w-12 h-12 rounded-xl bg-[#003B73]/10 border border-[#003B73]/20 text-[#003B73] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <Building2 className="w-6 h-6" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-bold text-stone-900 group-hover:text-[#003B73] transition-colors truncate font-serif">
                  Pinjam Ruang &amp; Fasilitas
                </h3>
                <p className="text-xs text-stone-500 line-clamp-1 mt-0.5">
                  Ruang 6 masjid kampus, hall, &amp; alat
                </p>
              </div>
            </a>

            <Link
              href="/layanan/unduhan"
              className="bg-white p-4 sm:p-5 rounded-2xl border border-stone-200/90 shadow-sm hover:shadow-md hover:border-[#003B73] transition-all flex items-center gap-4 group"
            >
              <div className="w-12 h-12 rounded-xl bg-stone-100 border border-stone-200 text-stone-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <Download className="w-6 h-6" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-bold text-stone-900 group-hover:text-[#003B73] transition-colors truncate font-serif">
                  Pusat Berkas &amp; Unduhan
                </h3>
                <p className="text-xs text-stone-500 line-clamp-1 mt-0.5">
                  Template surat izin, SK, &amp; dokumen
                </p>
              </div>
            </Link>
          </div>
        </section>

        {/* Section 1: Balanced Grid (Form on Left, Guidelines & Narahubung on Right) */}
        <section id="form-peminjaman" className="py-10 sm:py-12 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            {/* Form Column (Left: 7 Cols) */}
            <div className="lg:col-span-7 flex flex-col justify-between">
              <div className="p-6 sm:p-8 rounded-3xl bg-white border border-stone-200 shadow-md h-full flex flex-col justify-between">
                <div>
                  <div className="mb-5">
                    <h2 className="text-xl font-bold text-stone-900 flex items-center gap-2 font-serif">
                      <FileText className="w-5 h-5 text-[#B58A1E]" />
                      <span>Formulir Permohonan Peminjaman Ruang Masjid &amp; Fasilitas</span>
                    </h2>
                    <p className="text-xs text-stone-500 mt-1">
                      Silakan isi data lengkap penanggung jawab acara dan tentukan masjid serta ruang/fasilitas yang dibutuhkan.
                    </p>
                  </div>

                  {success && (
                    <div className="mb-6 p-5 sm:p-6 bg-emerald-50 border border-emerald-200 rounded-3xl space-y-3.5 text-xs sm:text-sm text-emerald-900 shadow-sm animate-in fade-in">
                      <div className="flex items-start gap-3">
                        <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                        <div className="space-y-1">
                          <h4 className="font-bold text-sm sm:text-base text-emerald-950">
                            Permohonan Peminjaman Berhasil Diajukan!
                          </h4>
                          <p className="text-xs sm:text-sm text-emerald-800 leading-relaxed">
                            {autoWaNotified
                              ? "Data permohonan Anda telah tercatat di sistem dan notifikasi WhatsApp otomatis telah dikirim ke Pak Dodi (+62 812-2684-688). Jika perlu konfirmasi lanjutan, hubungi Pak Dodi atau Takmir melalui tombol di bawah ini:"
                              : waPopupBlocked
                              ? "Data permohonan Anda telah tercatat di sistem. Browser memblokir pembukaan otomatis WhatsApp; silakan klik tombol Kirim Notifikasi ke Pak Dodi di bawah ini agar beliau langsung menerima rincian peminjaman Anda:"
                              : "Data permohonan Anda telah tercatat di sistem dan pesan WhatsApp notifikasi ke Pak Dodi (+62 812-2684-688) telah dibuka. Jika halaman WhatsApp belum muncul, klik tombol di bawah ini:"}
                          </p>
                        </div>
                      </div>

                      {submittedData && (
                        <div className="pt-2 flex flex-col gap-2.5">
                          <a
                            href={buildPakDodiWaUrl(submittedData)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-full bg-[#003B73] hover:bg-[#002855] text-white font-bold text-xs shadow-md transition-all active:scale-95 cursor-pointer"
                          >
                            <MessageSquare className="w-4 h-4" />
                            <span>Kirim Notifikasi Peminjaman ke Pak Dodi (+62 812-2684-688)</span>
                          </a>

                          <div className="flex flex-col sm:flex-row gap-2.5">
                            <a
                              href={`https://wa.me/6282181488897?text=${encodeURIComponent(
                                `Assalamu'alaikum Mas Aryawan (Takmir Masjid Kampus UMS), saya telah mengajukan permohonan peminjaman di Portal Resmi Masjid Kampus UMS:\n\n` +
                                `• Nama Penanggung Jawab: ${submittedData.applicantName}\n` +
                                `• NIM: ${submittedData.nim}\n` +
                                `• Lembaga / Ortom / UKM: ${submittedData.organization}\n` +
                                `• Pilihan Masjid: ${submittedData.mosqueName || "Masjid Hj. Sudalmiyah Rais"}\n` +
                                `• Ruang / Fasilitas: ${submittedData.facilityName}\n` +
                                `• Nama Agenda: ${submittedData.eventTitle}\n` +
                                `• Tanggal: ${submittedData.eventDate} (${submittedData.startTime} - ${submittedData.endTime} WIB)\n\n` +
                                `Mohon untuk dapat ditinjau dan diverifikasi/di-ACC. Terima kasih. Jazakallahu khair.`
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs shadow-md transition-all active:scale-95 cursor-pointer"
                            >
                              <MessageSquare className="w-4 h-4" />
                              <span>Konfirmasi ke Takmir Sudalmiyah</span>
                            </a>

                            <a
                              href={`https://wa.me/6285848601435?text=${encodeURIComponent(
                                `Assalamu'alaikum Mas Faris (Takmir Masjid Kampus UMS), saya telah mengajukan permohonan peminjaman di Portal Resmi Masjid Kampus UMS:\n\n` +
                                `• Nama Penanggung Jawab: ${submittedData.applicantName}\n` +
                                `• NIM: ${submittedData.nim}\n` +
                                `• Lembaga / Ortom / UKM: ${submittedData.organization}\n` +
                                `• Pilihan Masjid: ${submittedData.mosqueName || "Masjid Fadhlurrahman"}\n` +
                                `• Ruang / Fasilitas: ${submittedData.facilityName}\n` +
                                `• Nama Agenda: ${submittedData.eventTitle}\n` +
                                `• Tanggal: ${submittedData.eventDate} (${submittedData.startTime} - ${submittedData.endTime} WIB)\n\n` +
                                `Mohon untuk dapat ditinjau dan diverifikasi/di-ACC. Terima kasih. Jazakallahu khair.`
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs shadow-md transition-all active:scale-95 cursor-pointer"
                            >
                              <MessageSquare className="w-4 h-4" />
                              <span>Konfirmasi ke Takmir Fadhlurrahman</span>
                            </a>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {error && (
                    <div className="mb-6 p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-center gap-3 text-xs sm:text-sm text-rose-800">
                      <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">
                          Nama Penanggung Jawab *
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="Contoh: Muhammad Ihsan"
                          value={formData.applicantName}
                          onChange={(e) => setFormData({ ...formData, applicantName: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-stone-300 text-stone-900 text-xs sm:text-sm focus:outline-none focus:border-[#003B73]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">
                          NIM Penanggung Jawab *
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="Contoh: L200210044"
                          value={formData.nim}
                          onChange={(e) => setFormData({ ...formData, nim: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-stone-300 text-stone-900 text-xs sm:text-sm uppercase focus:outline-none focus:border-[#003B73]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">
                          Organisasi / Lembaga *
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="Contoh: IMM Korkom UMS / HMP Informatika / UKM"
                          value={formData.organization}
                          onChange={(e) => setFormData({ ...formData, organization: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-stone-300 text-stone-900 text-xs sm:text-sm focus:outline-none focus:border-[#003B73]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">
                          Nomor WhatsApp Aktif *
                        </label>
                        <input
                          type="tel"
                          required
                          placeholder="081234567890 (Untuk konfirmasi takmir)"
                          value={formData.applicantPhone}
                          onChange={(e) => setFormData({ ...formData, applicantPhone: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-stone-300 text-stone-900 text-xs sm:text-sm focus:outline-none focus:border-[#003B73]"
                        />
                      </div>
                    </div>

                    {/* Pilihan Masjid Kampus & Pilihan Ruang / Fasilitas */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">
                          Pilihan Masjid Kampus *
                        </label>
                        <select
                          value={formData.mosqueName}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              mosqueName: e.target.value,
                            })
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-stone-300 text-stone-900 text-xs sm:text-sm focus:outline-none focus:border-[#003B73]"
                        >
                          <option value="Masjid Hj. Sudalmiyah Rais">Masjid Hj. Sudalmiyah Rais</option>
                          <option value="Masjid Fadhlurrahman">Masjid Fadhlurrahman</option>
                          <option value="Masjid KH. Mas Mansur">Masjid KH. Mas Mansur</option>
                          <option value="Masjid Ma'had Abu Bakar Ash-Shiddiq">Masjid Ma&apos;had Abu Bakar Ash-Shiddiq</option>
                          <option value="Masjid Munajat Pondok Shabran">Masjid Munajat Pondok Shabran</option>
                          <option value="Masjid Ar-Razi">Masjid Ar-Razi</option>
                        </select>
                        <p className="text-[11px] text-stone-500 mt-1">
                          Pilih masjid yang ingin digunakan (tersedia di seluruh 6 masjid kampus).
                        </p>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">
                          Ruang / Fasilitas yang Dipinjam *
                        </label>
                        <select
                          value={formData.facilityName}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              facilityName: e.target.value,
                            })
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-stone-300 text-stone-900 text-xs sm:text-sm focus:outline-none focus:border-[#003B73]"
                        >
                          <option value="Ruang Shalat Utama / Hall Masjid">
                            Ruang Shalat Utama / Hall Masjid
                          </option>
                          <option value="Serambi / Sayap Pembinaan Masjid">
                            Serambi / Sayap Pembinaan Masjid
                          </option>
                          <option value="Paket Ruang Masjid + Proyektor & Layar">
                            Paket Ruang Masjid + Proyektor &amp; Layar
                          </option>
                          <option value="Paket Proyektor (LCD) + Papan Layar (Screen)">
                            Paket Proyektor (LCD) + Papan Layar (Screen)
                          </option>
                          <option value="Proyektor (LCD Projector Masjid)">
                            Proyektor (LCD Projector Masjid)
                          </option>
                          <option value="Papan / Layar Proyektor (Tripod Screen)">
                            Papan / Layar Proyektor (Tripod Screen)
                          </option>
                        </select>
                        <p className="text-[11px] text-stone-500 mt-1">
                          Pilihan ruang ibadah, serambi, paket gabungan, atau inventaris alat.
                        </p>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        Nama Kegiatan / Agenda *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Contoh: Pelatihan Kepemimpinan Kader & Kajian Bulanan"
                        value={formData.eventTitle}
                        onChange={(e) => setFormData({ ...formData, eventTitle: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-stone-300 text-stone-900 text-xs sm:text-sm focus:outline-none focus:border-[#003B73]"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">
                          Tanggal Acara *
                        </label>
                        <input
                          type="date"
                          required
                          value={formData.eventDate}
                          onChange={(e) => setFormData({ ...formData, eventDate: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl bg-white border border-stone-300 text-stone-900 text-xs sm:text-sm focus:outline-none focus:border-[#003B73]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">
                          Jam Mulai *
                        </label>
                        <input
                          type="time"
                          required
                          value={formData.startTime}
                          onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl bg-white border border-stone-300 text-stone-900 text-xs sm:text-sm focus:outline-none focus:border-[#003B73]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">
                          Jam Selesai *
                        </label>
                        <input
                          type="time"
                          required
                          value={formData.endTime}
                          onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl bg-white border border-stone-300 text-stone-900 text-xs sm:text-sm focus:outline-none focus:border-[#003B73]"
                        />
                      </div>
                    </div>

                    {/* Tautan Surat Permohonan Resmi */}
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        Tautan Surat Permohonan Resmi (Google Drive / Dokumen)
                      </label>
                      <input
                        type="url"
                        placeholder="Contoh: https://drive.google.com/file/d/... (Pastikan akses dibuka untuk takmir)"
                        value={formData.letterUrl}
                        onChange={(e) => setFormData({ ...formData, letterUrl: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-stone-300 text-stone-900 text-xs sm:text-sm focus:outline-none focus:border-[#003B73]"
                      />
                      <p className="text-[11px] text-stone-500 mt-1">
                        Tautan surat tersimpan aman di sistem takmir dan tidak dipublikasikan ke pihak luar demi menjaga privasi antar lembaga.
                      </p>
                    </div>

                    <div className="pt-2">
                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full text-center px-6 py-3.5 rounded-full bg-[#003B73] hover:bg-[#002855] disabled:bg-stone-300 text-white font-bold text-sm shadow-md transition-colors cursor-pointer"
                      >
                        {loading ? "Mengirim Permohonan..." : "Kirim Permohonan Peminjaman Ruang & Fasilitas"}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </div>

            {/* Guidelines & Contact Column (Right: 5 Cols - Perfectly Balanced in Height) */}
            <div className="lg:col-span-5 flex flex-col justify-between space-y-5">
              {/* Alur Peminjaman Resmi Masjid Kampus UMS */}
              <div className="p-5 sm:p-6 rounded-3xl bg-[#FAF8F5] border border-stone-300/80 space-y-3 shadow-xs">
                <h3 className="text-sm sm:text-base font-bold text-stone-900 flex items-center gap-2 font-serif">
                  <Info className="w-4 h-4 text-[#003B73]" />
                  <span>Alur Peminjaman Ruang &amp; Fasilitas Masjid UMS</span>
                </h3>
                <div className="space-y-2.5 text-xs text-stone-700 leading-relaxed">
                  <div className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-[#003B73] text-white flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
                      1
                    </span>
                    <div>
                      <strong className="text-stone-900 block">Cek Ketersediaan Jadwal</strong>
                      <span className="text-stone-600">
                        Pastikan tanggal dan waktu belum terisi pada{" "}
                        <a href="#jadwal-terverifikasi" className="text-[#003B73] font-bold underline">
                          jadwal terverifikasi di bawah
                        </a>.
                      </span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-[#003B73] text-white flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
                      2
                    </span>
                    <div>
                      <strong className="text-stone-900 block">Isi Formulir &amp; Lampirkan Surat</strong>
                      <span className="text-stone-600">Pilih masjid, tentukan ruang/fasilitas, isi data penanggung jawab, dan lampirkan tautan surat resmi.</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-[#003B73] text-white flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
                      3
                    </span>
                    <div>
                      <strong className="text-stone-900 block">Notifikasi ke Pak Dodi &amp; Konfirmasi Takmir</strong>
                      <span className="text-stone-600">Setelah formulir dikirim, notifikasi peminjaman diarahkan langsung ke WhatsApp Pak Dodi (+62 812-2684-688) sebagai penanggung jawab tetap serta takmir untuk proses ACC.</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Ketentuan Peminjaman Ruang & Fasilitas */}
              <div className="p-5 sm:p-6 rounded-3xl bg-white border border-stone-200 space-y-2.5 shadow-sm">
                <h3 className="text-sm sm:text-base font-bold text-stone-900 flex items-center gap-2 font-serif">
                  <GraduationCap className="w-4 h-4 text-[#B58A1E]" />
                  <span>Ketentuan Peminjaman Ruang &amp; Fasilitas</span>
                </h3>
                <ul className="space-y-1.5 text-xs text-stone-600 leading-relaxed list-disc list-inside">
                  <li>
                    <strong>Ruang &amp; Fasilitas:</strong> Melayani peminjaman ruang ibadah utama, serambi pembinaan, serta inventaris resmi (proyektor &amp; layar) di seluruh 6 masjid kampus UMS.
                  </li>
                  <li>
                    <strong>Tanggung Jawab Bersama:</strong> Pemohon wajib menjaga keutuhan, kebersihan fasilitas, karpet ibadah, serta mengembalikan inventaris tepat waktu.
                  </li>
                  <li>
                    <strong>Keselarasan AIK:</strong> Seluruh agenda kegiatan wajib selaras dengan prinsip Al-Islam &amp; Kemuhammadiyahan serta norma persyarikatan.
                  </li>
                  <li>
                    <strong>Waktu Shalat Berjamaah:</strong> Seluruh aktivitas wajib dihentikan 15 menit sebelum adzan shalat fardhu untuk shalat berjamaah.
                  </li>
                  <li>
                    <strong>Kebersihan &amp; Kesucian:</strong> Menjaga kesucian ruang ibadah, kerapian serambi, serta kebersihan area wudhu dan toilet.
                  </li>
                  <li>
                    <strong>Batas Pengajuan:</strong> Surat dan formulir diajukan paling lambat 3 hari sebelum waktu pelaksanaan acara.
                  </li>
                </ul>
              </div>

              {/* Narahubung Takmir Card */}
              <div className="p-5 rounded-3xl bg-gradient-to-br from-[#002855] to-[#003B73] text-white space-y-3 shadow-md">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center text-white border border-white/20 shrink-0">
                    <Phone className="w-5 h-5 text-amber-300" />
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-white">Narahubung Takmir (Konfirmasi &amp; ACC)</h4>
                    <p className="text-xs text-stone-200">Layanan Peminjaman Ruang &amp; Fasilitas Masjid Kampus UMS</p>
                  </div>
                </div>
                <p className="text-[11px] text-stone-200 leading-relaxed">
                  Hubungi narahubung takmir setelah mengirim formulir untuk konfirmasi ketersediaan dan percepatan persetujuan (ACC):
                </p>
                <div className="space-y-2.5 pt-1">
                  {/* Kontak Utama Tetap: Pak Dodi (LPPIK / Pembina Masjid Kampus UMS) */}
                  <a
                    href="https://wa.me/628122684688"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 w-full p-2.5 sm:px-3 rounded-2xl bg-amber-500 hover:bg-amber-600 text-stone-950 font-bold text-xs shadow-sm transition-all hover:scale-[1.01] active:scale-95 cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 text-left">
                      <div className="w-7 h-7 rounded-xl bg-stone-950/15 flex items-center justify-center shrink-0">
                        <MessageSquare className="w-3.5 h-3.5 text-stone-950" />
                      </div>
                      <div>
                        <span className="block text-[10px] text-stone-900 font-semibold uppercase tracking-wider">Penanggung Jawab Tetap (LPPIK UMS)</span>
                        <span className="text-xs font-extrabold text-stone-950">Pak Dodi (+62 812-2684-688)</span>
                      </div>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-stone-950/15 text-stone-950 shrink-0 font-bold">Notifikasi WA</span>
                  </a>

                  {/* Kontak 1: Masjid Hj. Sudalmiyah Rais */}
                  <a
                    href="https://wa.me/6282181488897"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 w-full p-2.5 sm:px-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition-all hover:scale-[1.01] active:scale-95 cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 text-left">
                      <div className="w-7 h-7 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                        <MessageSquare className="w-3.5 h-3.5 text-white" />
                      </div>
                      <div>
                        <span className="block text-[10px] text-emerald-100 font-normal uppercase tracking-wider">Masjid Hj. Sudalmiyah Rais</span>
                        <span className="text-xs font-bold text-white">Aryawan (+62 821-8148-8897)</span>
                      </div>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/20 text-white shrink-0 font-semibold">Hubungi</span>
                  </a>

                  {/* Kontak 2: Masjid Fadhlurrahman */}
                  <a
                    href="https://wa.me/6285848601435"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 w-full p-2.5 sm:px-3 rounded-2xl bg-emerald-700/80 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition-all hover:scale-[1.01] active:scale-95 cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 text-left">
                      <div className="w-7 h-7 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                        <MessageSquare className="w-3.5 h-3.5 text-white" />
                      </div>
                      <div>
                        <span className="block text-[10px] text-emerald-100 font-normal uppercase tracking-wider">Masjid Fadhlurrahman</span>
                        <span className="text-xs font-bold text-white">Mas Faris (0858-4860-1435)</span>
                      </div>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/20 text-white shrink-0 font-semibold">Hubungi</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Jadwal Peminjaman Terverifikasi (Full-Width, Elegant & Zero-Waste Layout) */}
        <section id="jadwal-terverifikasi" className="pb-16 pt-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 border-t border-stone-200/80">
          <div className="space-y-6">
            {/* Section Header with Stats & Filter */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 text-[#B58A1E] text-xs font-bold uppercase tracking-wider mb-2 border border-amber-500/20">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Sinkronisasi Transparan &amp; Aman</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 font-serif">
                  Jadwal Peminjaman Ruang &amp; Fasilitas Terverifikasi
                </h2>
                <p className="text-xs sm:text-sm text-stone-600 mt-1 max-w-2xl">
                  Pantau ketersediaan ruang dan fasilitas 6 masjid kampus secara transparan dan aman tanpa mengekspos isi surat permohonan atau privasi kontak pemohon.
                </p>
              </div>

              {/* Status Filter Tabs */}
              <div className="flex items-center gap-2 bg-white p-1 rounded-2xl border border-stone-200 shadow-xs self-start md:self-auto">
                <button
                  type="button"
                  onClick={() => setFilterStatus("ALL")}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    filterStatus === "ALL"
                      ? "bg-[#003B73] text-white shadow-xs"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  Semua ({bookings.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterStatus("APPROVED")}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    filterStatus === "APPROVED"
                      ? "bg-emerald-700 text-white shadow-xs"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  Disetujui ({approvedCount})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterStatus("PENDING")}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    filterStatus === "PENDING"
                      ? "bg-amber-600 text-white shadow-xs"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  Menunggu ({pendingCount})
                </button>
              </div>
            </div>

            {/* Bookings Grid Cards */}
            {filteredBookings.length === 0 ? (
              <div className="p-12 text-center rounded-3xl bg-white border border-stone-200 text-stone-500 max-w-lg mx-auto shadow-xs">
                <Calendar className="w-12 h-12 text-stone-300 mx-auto mb-3" />
                <h4 className="text-sm font-bold text-stone-800">Belum Ada Jadwal Pada Kategori Ini</h4>
                <p className="text-xs text-stone-500 mt-1">
                  Seluruh tanggal masih terbuka untuk diajukan peminjaman ruang atau fasilitas masjid.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredBookings.map((b) => (
                  <div
                    key={b.id}
                    className="p-5 sm:p-6 rounded-3xl bg-white border border-stone-200 hover:border-[#003B73]/50 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4 group"
                  >
                    <div className="space-y-3">
                      {/* Card Header: Mosque + Facility Name + Status Badge */}
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="p-2 rounded-xl bg-stone-100 group-hover:bg-[#003B73]/10 transition-colors shrink-0">
                            {getBookingIcon(b.facilityName)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1 text-[11px] font-bold text-[#003B73]">
                              <MapPin className="w-3 h-3 text-[#B58A1E] shrink-0" />
                              <span className="truncate">{b.mosqueName || "Masjid Hj. Sudalmiyah Rais"}</span>
                            </div>
                            <span className="text-xs font-semibold text-stone-900 line-clamp-1">
                              {b.facilityName}
                            </span>
                          </div>
                        </div>
                        <span
                          className={`text-[10px] font-bold px-2.5 py-1 rounded-full shrink-0 uppercase tracking-wider ${
                            b.status === "APPROVED"
                              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                              : b.status === "REJECTED"
                              ? "bg-rose-50 text-rose-800 border border-rose-200"
                              : "bg-amber-50 text-amber-800 border border-amber-200"
                          }`}
                        >
                          {b.status === "APPROVED"
                            ? "Disetujui"
                            : b.status === "REJECTED"
                            ? "Ditolak"
                            : "Menunggu Review"}
                        </span>
                      </div>

                      {/* Event Title */}
                      <h4 className="text-sm sm:text-base font-bold text-stone-900 font-serif leading-snug line-clamp-2">
                        {b.eventTitle}
                      </h4>

                      {/* Organization / Applicant */}
                      <div className="flex items-center gap-2 text-xs text-stone-600 font-medium">
                        <Users className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                        <span className="line-clamp-1">{b.organization}</span>
                      </div>
                    </div>

                    {/* Card Footer: Date & Time Info */}
                    <div className="pt-3 border-t border-stone-100 flex items-center justify-between text-xs text-stone-500">
                      <div className="flex items-center gap-1.5 font-medium text-stone-700">
                        <Calendar className="w-3.5 h-3.5 text-[#B58A1E]" />
                        <span>{formatDateDisplay(b.eventDate)}</span>
                      </div>
                      <div className="flex items-center gap-1 text-[11px] font-mono text-stone-500">
                        <Clock className="w-3 h-3 text-stone-400" />
                        <span>{b.startTime} - {b.endTime} WIB</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>

      <Footer />
      <MobileBottomNav />
    </div>
  );
}
