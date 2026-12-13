export const fmtDate = (ts: number) => new Date(ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
export function seen(online: boolean, last: number | null) {
  if (online) return 'Active now';
  if (!last) return 'Not seen yet';
  const m = Math.floor((Date.now() - last) / 60000);
  if (m < 1) return 'Active now';
  if (m < 60) return `Seen ${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `Seen ${h} hr ago`;
  return `Seen ${fmtDate(last)}`;
}
export const prettyPhone = (ph: string) => (ph.startsWith('+91') ? `+91 ${ph.slice(3, 8)} ${ph.slice(8)}` : ph);

export function cleanPhoneInput(raw: string) {
  let d = raw.replace(/\D/g, '');
  if (d.length >= 12 && d.startsWith('91')) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return d.slice(0, 10);
}
