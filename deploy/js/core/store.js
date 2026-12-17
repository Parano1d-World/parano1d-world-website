export const KEYS = Object.freeze({
  address: 'parano1d_companion_watch_address_v1',
  contacts: 'parano1d_public_contacts_v2',
  assetPrefs: 'parano1d_web_asset_layout_144',
  mining: 'parano1d_world_mining_settings_17',
  mask: 'parano1d_world_mask_v18',
  consent: 'parano1d_world_explorer_address_consent_v1',
  accounts: 'parano1d_world_accounts_v1',
  mainNick: 'parano1d_world_main_nickname_v1',
  mainIcon: 'parano1d_world_main_icon_v1',
  backupPending: 'parano1d_world_backup_pending_v1',
  theme: 'parano1d_world_theme_v1',
  themeMigrated: 'parano1d_world_theme_v2',
  claims: 'parano1d_world_explorer_claims_v1',
  paranoid: 'parano1d_world_paranoid_v1',
});
export function load(key, fallback, area = 'local') {
  try { const s = (area === 'session' ? sessionStorage : localStorage).getItem(key); return s === null ? fallback : JSON.parse(s); } catch { return fallback; }
}
export function loadRaw(key, area = 'local') { try { return (area === 'session' ? sessionStorage : localStorage).getItem(key); } catch { return null; } }
export function save(key, value, area = 'local') { try { (area === 'session' ? sessionStorage : localStorage).setItem(key, typeof value === 'string' ? value : JSON.stringify(value)); return true; } catch { return false; } }
export function remove(key, area = 'local') { try { (area === 'session' ? sessionStorage : localStorage).removeItem(key); } catch {} }
