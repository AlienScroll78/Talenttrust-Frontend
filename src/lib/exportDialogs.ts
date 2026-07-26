/**
 * exportDialogs.ts
 *
 * Client-side CSV / JSON export utilities for the dialogs view.
 * Mirrors the pattern used by exportContracts.ts and exportMilestones.ts.
 *
 * No server round-trip — all serialisation and download happens in the browser.
 */

import type { DialogItem } from '@/components/dialogs/DialogsView';

// ---------------------------------------------------------------------------
// CSV helpers
// ---------------------------------------------------------------------------

/**
 * Safely escape a single cell value for CSV:
 *  - Wrap in double-quotes when the value contains a comma, double-quote,
 *    newline (LF), or carriage return (CR).
 *  - Escape embedded double-quotes by doubling them ("").
 *  - null / undefined become an empty string.
 */
export function csvEscape(value: unknown): string {
  const str = value == null ? '' : String(value);
  if (
    str.includes('"') ||
    str.includes(',') ||
    str.includes('\n') ||
    str.includes('\r')
  ) {
    return '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

/**
 * Serialise a list of `DialogItem` records to a CSV string.
 *
 * Columns: id, title, type, status, createdAt
 *
 * Returns an empty-body CSV (header row only) when `dialogs` is empty so
 * the consumer always receives a valid, importable file.
 */
export function dialogsToCsv(dialogs: DialogItem[]): string {
  const headers = ['id', 'title', 'type', 'status', 'createdAt'];
  const lines = [headers.map(csvEscape).join(',')];

  for (const d of dialogs) {
    lines.push(
      [d.id, d.title, d.type, d.status, d.createdAt]
        .map(csvEscape)
        .join(','),
    );
  }

  return lines.join('\n');
}

/**
 * Serialise a list of `DialogItem` records to a pretty-printed JSON string.
 */
export function dialogsToJson(dialogs: DialogItem[]): string {
  return JSON.stringify(dialogs, null, 2);
}

// ---------------------------------------------------------------------------
// Download trigger
// ---------------------------------------------------------------------------

/**
 * Create a temporary anchor element, trigger a browser download for the given
 * `content` blob, then remove the anchor from the DOM.
 *
 * @param content   - The text content of the file.
 * @param filename  - Suggested filename presented to the browser's Save dialog.
 * @param mimeType  - MIME type of the content (e.g. `'text/csv;charset=utf-8;'`).
 */
export function triggerDownload(
  content: string,
  filename: string,
  mimeType: string,
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

// ---------------------------------------------------------------------------
// High-level download helpers
// ---------------------------------------------------------------------------

/**
 * Download the provided dialogs as a `dialogs.csv` file.
 * Respects any upstream filter — pass only the currently-visible items.
 */
export function downloadDialogsCsv(
  dialogs: DialogItem[],
  filename = 'dialogs.csv',
): void {
  triggerDownload(dialogsToCsv(dialogs), filename, 'text/csv;charset=utf-8;');
}

/**
 * Download the provided dialogs as a `dialogs.json` file.
 * Respects any upstream filter — pass only the currently-visible items.
 */
export function downloadDialogsJson(
  dialogs: DialogItem[],
  filename = 'dialogs.json',
): void {
  triggerDownload(
    dialogsToJson(dialogs),
    filename,
    'application/json;charset=utf-8;',
  );
}
