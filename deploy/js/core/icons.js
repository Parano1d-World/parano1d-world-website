const P = {
  Home: '<path d="M3.5 10.5 12 3.8l8.5 6.7"/><path d="M5.8 9v10.2h12.4V9"/><path d="M10 19.2v-5.4h4v5.4"/>',
  Wallet: '<path d="M4 7.5h14.5a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5H5.5A1.5 1.5 0 0 1 4 18z"/><path d="M4 7.5 15.5 4.3a1 1 0 0 1 1.3 1V7.5"/><path d="M16.2 13.5h.01"/>',
  Send: '<path d="M7 17 17 7"/><path d="M8.5 7H17v8.5"/>',
  Receive: '<path d="M17 7 7 17"/><path d="M15.5 17H7V8.5"/>',
  Stores: '<path d="M4 9.5 5.5 4h13L20 9.5"/><path d="M4 9.5h16v1.2a2.6 2.6 0 0 1-4 2.2 2.6 2.6 0 0 1-4 0 2.6 2.6 0 0 1-4 0 2.6 2.6 0 0 1-4-2.2z"/><path d="M5.5 13.5V20h13v-6.5"/><path d="M10 20v-4h4v4"/>',
  Market: '<path d="M4 8h16l-1.5 11a1.5 1.5 0 0 1-1.5 1.3H7a1.5 1.5 0 0 1-1.5-1.3z"/><path d="M8.5 8V6.5a3.5 3.5 0 0 1 7 0V8"/><path d="m10 14 1.5 1.5L14.5 12"/>',
  Shop: '<path d="M8 4 4 6.5 2.5 11l3 1.2V20h13v-7.8l3-1.2L20 6.5 16 4c-.6 1.8-2.2 3-4 3s-3.4-1.2-4-3z"/>',
  Gift: '<rect x="3.5" y="9" width="17" height="11" rx="2"/><path d="M2.5 9h19M12 9v11M12 9c-1.5-3-5.5-3.5-5.5-1S12 9 12 9s5.5-1.5 5.5-1S13.5 6 12 9"/>',
  Charge: '<rect x="3.5" y="6" width="17" height="12" rx="2.5"/><path d="M3.5 10h17"/><path d="M7.5 14.5h3"/>',
  Assets: '<ellipse cx="9.5" cy="7" rx="5.5" ry="2.5"/><path d="M4 7v4.5c0 1.4 2.5 2.5 5.5 2.5S15 12.9 15 11.5V7"/><path d="M9 16.8c.2 1.3 2.6 2.4 5.5 2.4 3 0 5.5-1.1 5.5-2.5V12c0-1.2-1.8-2.2-4.3-2.4"/>',
  Activity: '<path d="M4 6h10"/><path d="M4 12h7"/><path d="M4 18h6"/><circle cx="17" cy="15" r="4"/><path d="M17 13.2V15l1.2 1"/>',
  Contacts: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19.5c.6-3.3 2.8-5 5.5-5s4.9 1.7 5.5 5"/><path d="M15.5 5.6a3 3 0 0 1 0 5.8"/><path d="M17.4 14.8c1.7.6 2.8 2.2 3.1 4.7"/>',
  Swap: '<path d="M6 4v3"/><rect x="4.5" y="7" width="3" height="7" rx=".6"/><path d="M6 14v6"/><path d="M12 3v5"/><rect x="10.5" y="8" width="3" height="5" rx=".6"/><path d="M12 13v4"/><path d="M18 6v4"/><rect x="16.5" y="10" width="3" height="6" rx=".6"/><path d="M18 16v4"/>',
  Receipts: '<path d="M6 3.5h12v17l-2.5-1.6-2 1.6-1.5-1.2-1.5 1.2-2-1.6L6 20.5z"/><path d="m9 11.2 2 2 4-4.2"/>',
  Collections: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
  NFTs: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="m3.5 16 4.6-4.6a1.2 1.2 0 0 1 1.7 0L15 16.6"/><path d="m13.2 14.8 1.6-1.6a1.2 1.2 0 0 1 1.7 0l4 4"/><path d="M16 7.5v3M14.5 9h3"/>',
  Explorer: '<path d="M12 3 19.5 7.3v9.4L12 21l-7.5-4.3V7.3z"/><path d="M4.5 7.3 12 11.6l7.5-4.3"/><path d="M12 11.6V21"/>',
  Mining: '<path d="M14.531 12.469 6.619 20.38a1 1 0 1 1-3-3l7.912-7.912"/><path d="M15.686 4.314A12.5 12.5 0 0 0 5.461 2.958 1 1 0 0 0 5.58 4.71a22 22 0 0 1 6.318 3.393"/><path d="M17.7 3.7a1 1 0 0 0-1.4 0l-4.6 4.6a1 1 0 0 0 0 1.4l2.6 2.6a1 1 0 0 0 1.4 0l4.6-4.6a1 1 0 0 0 0-1.4z"/><path d="M19.686 8.314a12.501 12.501 0 0 1 1.356 10.225 1 1 0 0 1-1.751-.119 22 22 0 0 0-3.393-6.319"/><g transform="matrix(-1 0 0 1 24 0)"><path d="M14.531 12.469 6.619 20.38a1 1 0 1 1-3-3l7.912-7.912"/><path d="M15.686 4.314A12.5 12.5 0 0 0 5.461 2.958 1 1 0 0 0 5.58 4.71a22 22 0 0 1 6.318 3.393"/><path d="M17.7 3.7a1 1 0 0 0-1.4 0l-4.6 4.6a1 1 0 0 0 0 1.4l2.6 2.6a1 1 0 0 0 1.4 0l4.6-4.6a1 1 0 0 0 0-1.4z"/><path d="M19.686 8.314a12.501 12.501 0 0 1 1.356 10.225 1 1 0 0 1-1.751-.119 22 22 0 0 0-3.393-6.319"/></g>',
  Chat: '<path d="M4 5.5h16v10.5H9.5L5 19.5V16H4z"/><path d="M8 9.5h8M8 12.5h5"/>',
  Ecosystem: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17"/><path d="M12 3.5c2.4 2.4 3.5 5.2 3.5 8.5s-1.1 6.1-3.5 8.5c-2.4-2.4-3.5-5.2-3.5-8.5S9.6 5.9 12 3.5z"/>',
  Settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/>',
  Security: '<path d="M12 3 5 6v5.5c0 4.6 3 8.3 7 9.5 4-1.2 7-4.9 7-9.5V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
  Network: '<circle cx="12" cy="5.5" r="2.2"/><circle cx="5.5" cy="17.5" r="2.2"/><circle cx="18.5" cy="17.5" r="2.2"/><path d="M10.9 7.4 6.6 15.6M13.1 7.4l4.3 8.2M7.7 17.5h8.6"/>',
  More: '<circle cx="5.5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18.5" cy="12" r="1.3"/>',
  Trade: '<path d="M7 4v16M4 17l3 3 3-3"/><path d="M17 20V4M14 7l3-3 3 3"/>',
  Docs: '<path d="M5 4.5h9.5L19 9v10.5H5z"/><path d="M14.5 4.5V9H19"/><path d="M8.5 13h7M8.5 16h5"/>',
  Play: '<path d="M8 5.5v13l10.5-6.5z"/>',
  Lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/><path d="M12 14.5v2.5"/>',
  Key: '<circle cx="8" cy="15" r="3.8"/><path d="m10.8 12.2 8.2-8.2"/><path d="m16 7 2.5 2.5"/><path d="m14 9 2 2"/>',
  Pin: '<rect x="4" y="6" width="16" height="12" rx="2"/><path d="M8 12h.01M12 12h.01M16 12h.01"/>',
  Download: '<path d="M12 4v11"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M5 19.5h14"/>',
  Eye: '<path d="M2.8 12S6 5.8 12 5.8 21.2 12 21.2 12 18 18.2 12 18.2 2.8 12 2.8 12z"/><circle cx="12" cy="12" r="2.8"/>',
  EyeOff: '<path d="M3 3l18 18"/><path d="M10.6 6A9.6 9.6 0 0 1 12 5.8c6 0 9.2 6.2 9.2 6.2a16 16 0 0 1-2.9 3.7M6.4 7.6A15.5 15.5 0 0 0 2.8 12S6 18.2 12 18.2a9 9 0 0 0 4.1-1"/><path d="M9.9 10a2.8 2.8 0 0 0 4 4"/>',
  Palette: '<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.3 0 1.8-1 1.4-2l-.5-1.1c-.5-1.1.3-2.4 1.5-2.4H17a3.5 3.5 0 0 0 3.5-3.5c0-4.4-3.8-8-8.5-8z"/><circle cx="8" cy="11" r="1"/><circle cx="11.5" cy="7.8" r="1"/><circle cx="15.5" cy="9" r="1"/>',
  Info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5"/><path d="M12 7.8h.01"/>',
  Bell: '<path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 2h-14z"/><path d="M10.2 20.5a2 2 0 0 0 3.6 0"/>',
  Shield: '<path d="M12 3 5 6v5.5c0 4.6 3 8.3 7 9.5 4-1.2 7-4.9 7-9.5V6z"/>',
  Help: '<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.8"/><path d="M12 16.8h.01"/>',
  Mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="m4 7 8 6 8-6"/>',
  Doc: '<path d="M6 3.5h8.5L18.5 7.5v13H6z"/><path d="M14.5 3.5v4h4"/><path d="M9 12h6.5M9 15.5h5"/>',
  Pulse: '<path d="M3 12h4l2.5-6 4.5 12 2.5-6h4.5"/>',
  Cpu: '<rect x="6.5" y="6.5" width="11" height="11" rx="1.5"/><rect x="9.5" y="9.5" width="5" height="5" rx=".6"/><path d="M9.5 3.5v3M14.5 3.5v3M9.5 17.5v3M14.5 17.5v3M3.5 9.5h3M3.5 14.5h3M17.5 9.5h3M17.5 14.5h3"/>',
  Image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="9.5" r="1.6"/><path d="m4 17.5 5-5 4 4 2.5-2.5 4.5 4.5"/>',
  Trash: '<path d="M4.5 7h15"/><path d="M9.5 7V4.5h5V7"/><path d="M6.5 7l1 13h9l1-13"/>',
  Block: '<circle cx="12" cy="12" r="8.5"/><path d="m6 6 12 12"/>',
  Link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.2 1.2"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.2-1.2"/>',
  Sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2M5.5 5.5l1.4 1.4M17.1 17.1l1.4 1.4M5.5 18.5l1.4-1.4M17.1 6.9l1.4-1.4"/>',
  Moon: '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>',
  Plus: '<path d="M12 5v14M5 12h14"/>',
  Monitor: '<rect x="3.5" y="4.5" width="17" height="11.5" rx="1.5"/><path d="M8.5 20h7M12 16v4"/>',
  Grid: '<path d="M4 4h4v4H4zM10 4h4v4h-4zM16 4h4v4h-4zM4 10h4v4H4zM16 10h4v4h-4zM4 16h4v4H4zM10 16h4v4h-4zM16 16h4v4h-4z"/>',
  Gamepad: '<rect x="3" y="7.5" width="18" height="10" rx="5"/><path d="M8 10.5v4M6 12.5h4"/><path d="M15.5 11.5h.01M17.5 13.5h.01"/>',
  Plug: '<path d="M9 3.5v4M15 3.5v4"/><path d="M7 7.5h10v3.5a5 5 0 0 1-10 0z"/><path d="M12 16v4.5"/>',
  Paranoid: '<path d="M12 3 5 6v5.5c0 4.6 3 8.3 7 9.5 4-1.2 7-4.9 7-9.5V6z"/><circle cx="12" cy="11" r="2.2"/><path d="M12 13.2v3"/>',
};
P.Markets = P.Swap;
P.Learn = '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 21H20v-3"/>';
P.About = '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5"/><path d="M12 8h.01"/>';
P.Downloads = '<path d="M12 4v11"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M5 19.5h14"/>';
P.Film = '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>';
P.Roadmap = '<path d="M5 21V4"/><path d="M5 4h12l-2.5 3.5L17 11H5"/>';
P.Person = '<circle cx="12" cy="8" r="3.6"/><path d="M4.8 20c.8-4 3.6-6.2 7.2-6.2s6.4 2.2 7.2 6.2"/>';
P.Laptop = '<rect x="5" y="5.5" width="14" height="9.5" rx="1.2"/><path d="M2.8 18.5h18.4l-1.2-3.5H4z"/>';
P.Phone = '<rect x="7" y="3" width="10" height="18" rx="2.2"/><path d="M11 17.6h2"/>';
P.Globe = '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17"/><path d="M12 3.5c2.4 2.4 3.6 5.2 3.6 8.5s-1.2 6.1-3.6 8.5c-2.4-2.4-3.6-5.2-3.6-8.5s1.2-6.1 3.6-8.5z"/>';
P.Business = '<path d="M4 20.5V6.5l7-3v17"/><path d="M11 9.5h9v11"/><path d="M2.5 20.5h19"/><path d="M7 9h1M7 12.5h1M7 16h1M14.5 13h1.5M14.5 16.5h1.5"/>';
P.Staking = '<rect x="5" y="10.5" width="14" height="9.5" rx="2.2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/><path d="M12 13.8v2.4"/>';
P.Social = '<path d="M4 6.5h11v7.5H8.5L5 17v-3H4z"/><path d="M15 9.5h5v7.5h-1v3l-3.5-3H10.5v-2"/>';
P.Grip = '<path d="M5 8h14M5 12h14M5 16h14"/>';
export const svgIcon = key => P[key] ? `<svg class="ui-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[key]}</svg>` : '';
export const ICON_KEYS = Object.freeze(Object.keys(P));
