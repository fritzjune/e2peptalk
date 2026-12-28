const peso = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });
export const formatPHP = (centavos: number) => peso.format(centavos / 100);
export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-PH', { dateStyle: 'medium', timeZone: 'Asia/Manila' });
/** Turns "Label: value" lines from the admin into pairs. */
export const parsePairs = (text: string, sep: string) =>
  text.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
    const i = l.indexOf(sep);
    return i < 0 ? [l, ''] as const : [l.slice(0, i).trim(), l.slice(i + 1).trim()] as const;
  });
