// Edge-safe helper (no next/headers or Node-only imports)
const DEFAULT_SUPER_ADMIN_EMAILS = [
  'mjsanchez@ucema.edu.ar',
  'sanchezmanuel397@gmail.com',
  'sanchezmanueldates@gmail.com',
];

export function getAllowedSuperAdminEmails(): string[] {
  const fromEnv = (process.env.SUPER_ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  return Array.from(new Set([...DEFAULT_SUPER_ADMIN_EMAILS, ...fromEnv]));
}

export function isSuperAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return getAllowedSuperAdminEmails().includes(email.trim().toLowerCase());
}
