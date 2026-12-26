// Keep single-decade links and saved views readable while supporting repeated decades.
export function decadeValues(value) {
  const values = Array.isArray(value) ? value : value === '' || value == null ? [] : [value];
  return [...new Set(values.map(Number).filter((year) => Number.isSafeInteger(year) && year >= 1000 && year <= 9990 && year % 10 === 0))]
    .sort((a, b) => b - a);
}

export function decadeSelection(value) {
  const values = decadeValues(value);
  return values.length > 1 ? values : values[0] ?? '';
}

export function decadeDescription(value) {
  return decadeValues(value).map((year) => `${year}s`).join(' or ');
}
