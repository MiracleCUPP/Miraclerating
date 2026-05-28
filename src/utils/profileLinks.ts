import { Player, Team } from '../types';

export const unknown = (value?: string | number | null): string => {
  if (value === undefined || value === null || value === '') return '?';
  return String(value);
};

export const slugify = (value: string): string =>
  value
    .trim()
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9а-яё]+/gi, '-')
    .replace(/^-+|-+$/g, '') || 'unknown';

export const sameName = (a?: string, b?: string): boolean =>
  Boolean(a && b && a.trim().toLowerCase() === b.trim().toLowerCase());

export const teamProfilePath = (team?: Partial<Team> | string): string => {
  const id = typeof team === 'string' ? team : (team?.id || team?.faceitTeamId || team?.name || 'unknown');
  return `/teams/${encodeURIComponent(slugify(String(id)))}`;
};

export const playerProfilePath = (player?: Partial<Player> | { id?: string; nickname?: string; name?: string } | string): string => {
  if (!player) return '/players/unknown';
  const id = typeof player === 'string'
    ? player
    : (player.id || ('nickname' in player ? player.nickname : undefined) || ('name' in player ? player.name : undefined) || 'unknown');
  return `/players/${encodeURIComponent(slugify(String(id)))}`;
};

export const countryFlag = (countryCode?: string): string => {
  if (!countryCode || countryCode.length !== 2) return '';
  const base = 127397;
  return countryCode
    .toUpperCase()
    .split('')
    .map((char) => String.fromCodePoint(base + char.charCodeAt(0)))
    .join('');
};
