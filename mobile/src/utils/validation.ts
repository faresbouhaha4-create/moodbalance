/** Client-side checks mirroring the backend rules (app/schemas/auth.py) for instant feedback. */

export function validateEmail(email: string): string | undefined {
  if (!email.trim()) return 'Indique ton adresse email.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return "Cette adresse email ne semble pas valide.";
  return undefined;
}

export function passwordIssues(pw: string): string | undefined {
  if (pw.length < 10) return 'Le mot de passe doit contenir au moins 10 caractères.';
  if (pw.toLowerCase() === pw || pw.toUpperCase() === pw || !/\d/.test(pw)) return 'Utilise des majuscules, des minuscules et au moins un chiffre.';
  return undefined;
}
