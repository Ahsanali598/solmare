/** Money is kept in whole cents, because decimals such as 0.1 are not exact in JavaScript. */
export const euros = (cents: number) =>
  (cents / 100).toLocaleString('en-IE', { style: 'currency', currency: 'EUR' });

/** Reads "1250" or "1250.50" as cents. Anything else is null. */
export const parseEuros = (text: string) => {
  const match = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(text.trim());
  return match ? Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0')) : null;
};

export const inputEuros = (cents: number) => (cents / 100).toFixed(2);
