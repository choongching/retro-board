const KEY = 'retro.profile.v1';

export type Profile = { id: string; name: string; color: string };

export function loadProfile(): Profile | null {
  const raw = localStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as Profile) : null;
}

export function saveProfile(p: { name: string; color: string }): Profile {
  const existing = loadProfile();
  const profile: Profile = {
    id: existing?.id ?? crypto.randomUUID(),
    name: p.name,
    color: p.color,
  };
  localStorage.setItem(KEY, JSON.stringify(profile));
  return profile;
}
