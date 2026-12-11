import { supabase } from './supabase';

export interface CostItem {
  category: 'store_fee' | 'infra' | 'tax' | 'other';
  label: string;
  amount: number;
}

export interface Transfer {
  id: string;
  partner: string;
  amount: number;
  currency: string;
  transferredAt: string;
  bankReceiptUrl: string | null;
  donationReceiptUrl: string | null;
  reports: { title: string; body: string | null; mediaUrls: string[]; verifiedBy: string | null }[];
}

export interface MonthReport {
  month: string; // YYYY-MM-01
  currency: string;
  adRevenue: number;
  subsRevenue: number;
  storeFees: number;
  infraCosts: number;
  taxes: number;
  otherCosts: number;
  netProfit: number;
  donation: number;
  developer: number;
  transferred: number;
  notes: string | null;
  items: CostItem[];
  transfers: Transfer[];
}

const n = (v: unknown) => Number(v ?? 0);

/** Yayınlanmış aylık şeffaflık raporları (herkese açık). Sunucu yoksa boş liste. */
export async function loadReports(): Promise<MonthReport[] | null> {
  if (!supabase) return null;
  const [months, items, transfers, reports] = await Promise.all([
    supabase.from('transparency_months').select('*').order('month', { ascending: false }).limit(24),
    supabase.from('revenue_cost_items').select('month, category, label, amount'),
    supabase.from('transparency_transfers').select('*'),
    supabase.from('impact_reports').select('transfer_id, title, body, media_urls, verified_by').order('published_at'),
  ]);
  if (months.error) throw new Error(months.error.message);
  return (months.data ?? []).map((m) => ({
    month: m.month, currency: m.currency,
    adRevenue: n(m.ad_revenue), subsRevenue: n(m.subs_revenue), storeFees: n(m.store_fees), infraCosts: n(m.infra_costs),
    taxes: n(m.taxes), otherCosts: n(m.other_costs), netProfit: n(m.net_profit), donation: n(m.donation_amount),
    developer: n(m.developer_amount), transferred: n(m.transferred_amount), notes: m.notes,
    items: (items.data ?? []).filter((i) => i.month === m.month).map((i) => ({ category: i.category, label: i.label, amount: n(i.amount) })),
    transfers: (transfers.data ?? []).filter((t) => t.month === m.month).map((t) => ({
      id: t.id, partner: t.partner, amount: n(t.amount), currency: t.currency, transferredAt: t.transferred_at,
      bankReceiptUrl: t.bank_receipt_url, donationReceiptUrl: t.donation_receipt_url,
      reports: (reports.data ?? []).filter((r) => r.transfer_id === t.id)
        .map((r) => ({ title: r.title, body: r.body, mediaUrls: r.media_urls ?? [], verifiedBy: r.verified_by })),
    })),
  }));
}

export function formatMoney(v: number, currency = 'TRY'): string {
  try {
    return new Intl.NumberFormat('tr-TR', { style: 'currency', currency, maximumFractionDigits: 2 }).format(v);
  } catch {
    return `${v.toFixed(2)} ${currency}`;
  }
}

export function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number);
  const names = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  return `${names[m - 1]} ${y}`;
}
