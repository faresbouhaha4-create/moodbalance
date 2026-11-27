/**
 * Offline copy of backend/app/content/crisis_resources.json.
 *
 * The emergency screen must work without network: this copy is shown whenever the server
 * cannot be reached. A test checks that both files are identical, so a number can never be
 * changed in one place only. Numbers are never invented: an unknown country gets none.
 */
import type { CrisisCountry, CrisisResources, EmergencyNumber, HelpLine } from '@/api/types';

import data from './emergency.json';

interface CountryEntry {
  name: string;
  dial_code: string;
  emergency: EmergencyNumber[];
  suicide_prevention?: HelpLine[];
  listening_services?: HelpLine[];
  sources?: { title: string; url: string }[];
  verified_at?: string;
  note?: string;
}

const COUNTRIES = data.countries as Record<string, CountryEntry>;

export const EMERGENCY_DATA = data;

export function offlineCountries(): CrisisCountry[] {
  return Object.entries(COUNTRIES)
    .map(([code, c]) => ({ code, name: c.name, dial_code: c.dial_code, verified_at: c.verified_at ?? null }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Same shape as GET /safety/crisis-resources, computed from the embedded copy. */
export function offlineCrisisResources(country: string | null | undefined): CrisisResources {
  const entry = country ? COUNTRIES[country] : undefined;
  const emergency = entry ? [...entry.emergency].sort((a, b) => a.priority - b.priority) : [];
  const source = entry?.sources?.[0]?.url ?? null;
  return {
    disclaimer: data.disclaimer,
    call_notice: data.call_notice,
    no_phone_fallback: data.no_phone_fallback,
    emergency_services_notified_automatically: false,
    universal_guidance: data.universal_guidance,
    directories: data.directories,
    country: country ?? null,
    country_known: !!entry,
    country_name: entry?.name ?? null,
    emergency,
    medical_emergency: emergency.find((e) => e.medical) ?? null,
    suicide_prevention: entry?.suicide_prevention ?? [],
    listening_services: entry?.listening_services ?? [],
    sources: entry?.sources ?? [],
    note: entry?.note ?? null,
    verified_contacts: emergency.map((e) => ({ name: e.name, phone: e.phone, source_url: source })),
    verified_at: entry?.verified_at ?? null,
  };
}
