import { isParanoid } from './theme.js?v=20261122b-v252-cd9f3263c-4c2e42335e';

const KEY = 'p1w_chat_online_v1', SETUP = 'p1w_chat_setup_v1';
const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k, v) => { try { localStorage.setItem(k, v); } catch {  } };
export const SETUP_NOTE = "Messages are delivered encrypted through chat.parano1d.org, which can't read them but sees which chat identities talk and when. You can turn online delivery off in Settings → Chat.";
export const SETUP_HINT = 'Set up chat: enter a display name and enable your identity, then add a contact below.';
export const chatSetUp = () => get(SETUP) === '1' || Object.keys(localStorage || {}).some(k => k.startsWith('p1w_dm_v1_'));
export const onlineDelivery = () => { const v = get(KEY); return v === 'on' ? true : v === 'off' ? false : !isParanoid(); };
export const setOnlineDelivery = on => set(KEY, on ? 'on' : 'off');
export function completeChatSetup() { set(SETUP, '1'); if (get(KEY) === null && !isParanoid()) set(KEY, 'on'); }
