/**
 * Converts a 0-based column index to Excel-style label (0 -> A, 1 -> B, ..., 26 -> AA)
 */
export function getColLabel(index: number): string {
  let label = '';
  let i = index;
  
  while (i >= 0) {
    label = String.fromCharCode((i % 26) + 65) + label;
    i = Math.floor(i / 26) - 1;
  }
  
  return label;
}

/**
 * Debounce function for search/input
 */
export function debounce<T extends (...args: any[]) => void>(func: T, wait: number): T {
  let timeout: number | undefined;
  return function(this: any, ...args: any[]) {
    const context = this;
    window.clearTimeout(timeout);
    timeout = window.setTimeout(() => func.apply(context, args), wait);
  } as T;
}

/**
 * Checks if a keyboard event key is a printable character for spreadsheet data entry.
 * Allows letters, numbers, and standard symbols.
 */
export function isPrintableChar(key: string): boolean {
  return key.length === 1 && /^[a-zA-Z0-9 !@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?`~]$/.test(key);
}