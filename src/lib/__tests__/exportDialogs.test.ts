/**
 * exportDialogs.test.ts
 *
 * Unit tests for src/lib/exportDialogs.ts
 * Covers: CSV escaping, JSON serialisation, filter-respect, empty state,
 * and the download trigger.
 */

import {
  csvEscape,
  dialogsToCsv,
  dialogsToJson,
  triggerDownload,
  downloadDialogsCsv,
  downloadDialogsJson,
} from '@/lib/exportDialogs';
import type { DialogItem } from '@/components/dialogs/DialogsView';

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const makeDialog = (overrides: Partial<DialogItem> = {}): DialogItem => ({
  id: 'dlg-001',
  title: 'Test Dialog',
  type: 'Confirm',
  status: 'Active',
  createdAt: '2024-01-15',
  ...overrides,
});

const sampleDialogs: DialogItem[] = [
  makeDialog({ id: 'dlg-001', title: 'Alpha Dialog', type: 'Confirm', status: 'Active', createdAt: '2024-01-01' }),
  makeDialog({ id: 'dlg-002', title: 'Beta Dialog', type: 'Form', status: 'Inactive', createdAt: '2024-02-01' }),
  makeDialog({ id: 'dlg-003', title: 'Gamma Dialog', type: 'Alert', status: 'Draft', createdAt: '2024-03-01' }),
];

// ---------------------------------------------------------------------------
// csvEscape
// ---------------------------------------------------------------------------

describe('csvEscape', () => {
  it('returns a plain string unchanged when no special characters', () => {
    expect(csvEscape('hello')).toBe('hello');
  });

  it('returns an empty string for null', () => {
    expect(csvEscape(null)).toBe('');
  });

  it('returns an empty string for undefined', () => {
    expect(csvEscape(undefined)).toBe('');
  });

  it('wraps a value containing a comma in double-quotes', () => {
    expect(csvEscape('foo,bar')).toBe('"foo,bar"');
  });

  it('doubles embedded double-quotes and wraps the cell', () => {
    expect(csvEscape('say "hello"')).toBe('"say ""hello"""');
  });

  it('wraps a value containing a newline (LF) in double-quotes', () => {
    expect(csvEscape('line1\nline2')).toBe('"line1\nline2"');
  });

  it('wraps a value containing a carriage-return (CR) in double-quotes', () => {
    expect(csvEscape('line1\rline2')).toBe('"line1\rline2"');
  });

  it('handles a value with both comma and double-quote', () => {
    const result = csvEscape('a,b"c');
    expect(result).toBe('"a,b""c"');
  });

  it('converts non-string primitives to strings before escaping', () => {
    expect(csvEscape(42)).toBe('42');
    expect(csvEscape(true)).toBe('true');
  });
});

// ---------------------------------------------------------------------------
// dialogsToCsv
// ---------------------------------------------------------------------------

describe('dialogsToCsv', () => {
  it('produces the correct header row', () => {
    const csv = dialogsToCsv([]);
    const header = csv.split('\n')[0];
    expect(header).toBe('id,title,type,status,createdAt');
  });

  it('returns only the header row when the array is empty (empty-state safety)', () => {
    const csv = dialogsToCsv([]);
    const lines = csv.split('\n');
    expect(lines).toHaveLength(1);
    expect(lines[0]).toBe('id,title,type,status,createdAt');
  });

  it('serialises a single dialog correctly', () => {
    const csv = dialogsToCsv([makeDialog()]);
    const lines = csv.split('\n');
    expect(lines).toHaveLength(2);
    expect(lines[1]).toBe('dlg-001,Test Dialog,Confirm,Active,2024-01-15');
  });

  it('serialises multiple dialogs with one row each', () => {
    const csv = dialogsToCsv(sampleDialogs);
    const lines = csv.split('\n');
    expect(lines).toHaveLength(4); // header + 3 rows
  });

  it('correctly escapes a title containing commas', () => {
    const d = makeDialog({ title: 'Hello, World' });
    const csv = dialogsToCsv([d]);
    expect(csv).toContain('"Hello, World"');
  });

  it('correctly escapes a title containing double-quotes', () => {
    const d = makeDialog({ title: 'The "Best" Dialog' });
    const csv = dialogsToCsv([d]);
    expect(csv).toContain('"The ""Best"" Dialog"');
  });

  it('correctly escapes a title containing a newline', () => {
    const d = makeDialog({ title: 'Line1\nLine2' });
    const csv = dialogsToCsv([d]);
    expect(csv).toContain('"Line1\nLine2"');
  });

  it('respects the caller-supplied (filtered) list — does NOT include items outside it', () => {
    // Simulate filter: only Active dialogs passed in
    const active = sampleDialogs.filter((d) => d.status === 'Active');
    const csv = dialogsToCsv(active);
    expect(csv).toContain('Alpha Dialog');
    expect(csv).not.toContain('Beta Dialog');
    expect(csv).not.toContain('Gamma Dialog');
  });

  it('each row has exactly 5 comma-separated fields when no escaping needed', () => {
    const csv = dialogsToCsv([makeDialog()]);
    const dataRow = csv.split('\n')[1];
    // Simple check: 4 commas → 5 fields
    const commas = (dataRow.match(/,/g) || []).length;
    expect(commas).toBe(4);
  });
});

// ---------------------------------------------------------------------------
// dialogsToJson
// ---------------------------------------------------------------------------

describe('dialogsToJson', () => {
  it('serialises an empty array to "[]"', () => {
    const json = dialogsToJson([]);
    expect(JSON.parse(json)).toEqual([]);
  });

  it('round-trips a single dialog without data loss', () => {
    const d = makeDialog();
    const json = dialogsToJson([d]);
    const parsed = JSON.parse(json);
    expect(parsed).toHaveLength(1);
    expect(parsed[0]).toEqual(d);
  });

  it('round-trips multiple dialogs', () => {
    const json = dialogsToJson(sampleDialogs);
    const parsed = JSON.parse(json);
    expect(parsed).toEqual(sampleDialogs);
  });

  it('preserves special characters in string fields', () => {
    const d = makeDialog({ title: 'Say "hello" & <run>' });
    const json = dialogsToJson([d]);
    const parsed = JSON.parse(json);
    expect(parsed[0].title).toBe('Say "hello" & <run>');
  });

  it('respects the caller-supplied (filtered) list', () => {
    const inactive = sampleDialogs.filter((d) => d.status === 'Inactive');
    const json = dialogsToJson(inactive);
    const parsed = JSON.parse(json);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].id).toBe('dlg-002');
  });

  it('produces valid JSON (no parse errors)', () => {
    expect(() => JSON.parse(dialogsToJson(sampleDialogs))).not.toThrow();
  });
});

// ---------------------------------------------------------------------------
// triggerDownload
// ---------------------------------------------------------------------------

describe('triggerDownload', () => {
  let createObjectURLMock: jest.Mock;
  let revokeObjectURLMock: jest.Mock;
  let appendedAnchors: HTMLAnchorElement[];
  let clickSpy: jest.Mock;

  beforeEach(() => {
    appendedAnchors = [];
    clickSpy = jest.fn();

    createObjectURLMock = jest.fn(() => 'blob:mock-url');
    revokeObjectURLMock = jest.fn();
    Object.defineProperty(window, 'URL', {
      writable: true,
      value: {
        createObjectURL: createObjectURLMock,
        revokeObjectURL: revokeObjectURLMock,
      },
    });

    // Intercept createElement('a') to inject clickSpy, then track real DOM ops
    const originalCreateElement = document.createElement.bind(document);
    jest.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      const el = originalCreateElement(tag);
      if (tag === 'a') {
        el.click = clickSpy;
        appendedAnchors.push(el as HTMLAnchorElement);
      }
      return el;
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('creates a Blob and obtains an object URL', () => {
    triggerDownload('content', 'file.csv', 'text/csv');
    expect(createObjectURLMock).toHaveBeenCalledTimes(1);
    const blob = createObjectURLMock.mock.calls[0][0];
    expect(blob).toBeInstanceOf(Blob);
  });

  it('sets the correct download filename on the anchor', () => {
    triggerDownload('data', 'output.csv', 'text/csv');
    expect(appendedAnchors[0].download).toBe('output.csv');
  });

  it('clicks the anchor to trigger the browser download', () => {
    triggerDownload('data', 'file.json', 'application/json');
    expect(clickSpy).toHaveBeenCalledTimes(1);
  });

  it('removes the anchor from the DOM after clicking', () => {
    // The anchor is actually appended and then removed from body —
    // verify it is NOT in the DOM after the call
    triggerDownload('data', 'file.csv', 'text/csv');
    expect(document.body.contains(appendedAnchors[0])).toBe(false);
  });

  it('revokes the object URL after the download is triggered', () => {
    triggerDownload('data', 'file.csv', 'text/csv');
    expect(revokeObjectURLMock).toHaveBeenCalledWith('blob:mock-url');
  });
});

// ---------------------------------------------------------------------------
// downloadDialogsCsv / downloadDialogsJson integration
// ---------------------------------------------------------------------------

describe('downloadDialogsCsv', () => {
  let createObjectURLMock: jest.Mock;
  let revokeObjectURLMock: jest.Mock;
  let appendedAnchors: HTMLAnchorElement[];
  let clickSpy: jest.Mock;

  beforeEach(() => {
    appendedAnchors = [];
    clickSpy = jest.fn();

    createObjectURLMock = jest.fn(() => 'blob:csv-url');
    revokeObjectURLMock = jest.fn();
    Object.defineProperty(window, 'URL', {
      writable: true,
      value: { createObjectURL: createObjectURLMock, revokeObjectURL: revokeObjectURLMock },
    });

    const orig = document.createElement.bind(document);
    jest.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      const el = orig(tag);
      if (tag === 'a') {
        el.click = clickSpy;
        appendedAnchors.push(el as HTMLAnchorElement);
      }
      return el;
    });
  });

  afterEach(() => jest.restoreAllMocks());

  it('triggers a download with the default filename "dialogs.csv"', () => {
    downloadDialogsCsv(sampleDialogs);
    expect(appendedAnchors[0].download).toBe('dialogs.csv');
  });

  it('accepts a custom filename', () => {
    downloadDialogsCsv(sampleDialogs, 'my-dialogs.csv');
    expect(appendedAnchors[0].download).toBe('my-dialogs.csv');
  });

  it('triggers download even for an empty list (header-only CSV)', () => {
    downloadDialogsCsv([]);
    expect(clickSpy).toHaveBeenCalledTimes(1);
  });
});

describe('downloadDialogsJson', () => {
  let createObjectURLMock: jest.Mock;
  let revokeObjectURLMock: jest.Mock;
  let appendedAnchors: HTMLAnchorElement[];
  let clickSpy: jest.Mock;

  beforeEach(() => {
    appendedAnchors = [];
    clickSpy = jest.fn();

    createObjectURLMock = jest.fn(() => 'blob:json-url');
    revokeObjectURLMock = jest.fn();
    Object.defineProperty(window, 'URL', {
      writable: true,
      value: { createObjectURL: createObjectURLMock, revokeObjectURL: revokeObjectURLMock },
    });

    const orig = document.createElement.bind(document);
    jest.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      const el = orig(tag);
      if (tag === 'a') {
        el.click = clickSpy;
        appendedAnchors.push(el as HTMLAnchorElement);
      }
      return el;
    });
  });

  afterEach(() => jest.restoreAllMocks());

  it('triggers a download with the default filename "dialogs.json"', () => {
    downloadDialogsJson(sampleDialogs);
    expect(appendedAnchors[0].download).toBe('dialogs.json');
  });

  it('accepts a custom filename', () => {
    downloadDialogsJson(sampleDialogs, 'export.json');
    expect(appendedAnchors[0].download).toBe('export.json');
  });
});
