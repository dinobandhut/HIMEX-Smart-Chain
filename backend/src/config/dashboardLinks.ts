import { query } from '../db/pool';

export const DASHBOARD_LINK_CATEGORIES = [
  'official',
  'explorer',
  'social',
  'docs',
  'community',
  'other',
] as const;

export type DashboardLinkCategory = (typeof DASHBOARD_LINK_CATEGORIES)[number];

export interface DashboardLinkRecord {
  id: string;
  label: string;
  url: string;
  note: string;
  category: DashboardLinkCategory;
  createdBy: string;
  createdAt: string;
}

export function isValidDashboardUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return false;
  if (trimmed.startsWith('ipfs://')) {
    return /^ipfs:\/\/[a-zA-Z0-9._\-/]+$/.test(trimmed);
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function buildDashboardLinkAddMessage(params: {
  chainId: number;
  label: string;
  url: string;
  category: string;
  issuedAt: number;
}): string {
  return [
    'HIMEX Smart Chain Dashboard URL Add',
    `Chain ID: ${params.chainId}`,
    `Label: ${params.label}`,
    `URL: ${params.url}`,
    `Category: ${params.category}`,
    `Issued At: ${params.issuedAt}`,
  ].join('\n');
}

export function buildDashboardLinkDeleteMessage(params: {
  chainId: number;
  id: string;
  issuedAt: number;
}): string {
  return [
    'HIMEX Smart Chain Dashboard URL Remove',
    `Chain ID: ${params.chainId}`,
    `Link ID: ${params.id}`,
    `Issued At: ${params.issuedAt}`,
  ].join('\n');
}

let tableEnsured = false;

export async function ensureDashboardLinksTable(): Promise<void> {
  if (tableEnsured) return;
  await query(`
    CREATE TABLE IF NOT EXISTS dashboard_links (
      id BIGSERIAL PRIMARY KEY,
      label VARCHAR(80) NOT NULL,
      url TEXT NOT NULL,
      note VARCHAR(200) NOT NULL DEFAULT '',
      category VARCHAR(32) NOT NULL DEFAULT 'official',
      created_by VARCHAR(42) NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  tableEnsured = true;
}

export async function listDashboardLinks(): Promise<DashboardLinkRecord[]> {
  await ensureDashboardLinksTable();
  const res = await query<{
    id: string;
    label: string;
    url: string;
    note: string;
    category: string;
    created_by: string;
    created_at: string;
  }>(
    `SELECT id::text, label, url, note, category, created_by, created_at::text
     FROM dashboard_links
     ORDER BY created_at ASC, id ASC`
  );
  return res.rows.map((r) => ({
    id: r.id,
    label: r.label,
    url: r.url,
    note: r.note,
    category: (DASHBOARD_LINK_CATEGORIES.includes(r.category as DashboardLinkCategory)
      ? r.category
      : 'other') as DashboardLinkCategory,
    createdBy: r.created_by,
    createdAt: r.created_at,
  }));
}
