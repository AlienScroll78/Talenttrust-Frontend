'use client';

/**
 * DialogsView
 *
 * Renders the filterable list of dialog items and exposes accessible CSV / JSON
 * export controls.  The export always respects the currently-active status
 * filter so users download exactly what they see.
 *
 * Requires `<ToastProvider>` in the component tree (provided by the root layout).
 */

import React, { useMemo, useState } from 'react';
import { DialogsViewSkeleton } from '@/components/dialogs/DialogsViewSkeleton';
import { downloadDialogsCsv, downloadDialogsJson } from '@/lib/exportDialogs';
import { useToast } from '@/components/toast/toast-provider';

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export type DialogType = 'Confirm' | 'Form' | 'Alert' | 'Custom';
export type DialogStatus = 'Active' | 'Inactive' | 'Draft';
export type DialogStatusFilter = 'All' | DialogStatus;

/** A single dialog record displayed in the view. */
export interface DialogItem {
  id: string;
  title: string;
  type: DialogType;
  status: DialogStatus;
  createdAt: string;
}

export interface DialogsViewProps {
  /** Full list of dialog items (unfiltered). */
  dialogs: DialogItem[];
  /** When true the loading skeleton is shown instead of the list. */
  isLoading?: boolean;
  /** When provided the error state is shown with this message. */
  error?: string | null;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * DialogsView renders a filterable, exportable list of dialog items.
 *
 * States:
 *  - loading  → shows `<DialogsViewSkeleton>`
 *  - error    → shows an accessible error message
 *  - empty    → shows a contextual empty-state message
 *  - success  → shows the filtered list with export controls
 */
export function DialogsView({ dialogs, isLoading = false, error = null }: DialogsViewProps) {
  const { showSuccess, showError } = useToast();
  const [statusFilter, setStatusFilter] = useState<DialogStatusFilter>('All');

  // ── Filter ────────────────────────────────────────────────────────────────
  const filteredDialogs = useMemo(() => {
    if (statusFilter === 'All') return dialogs;
    return dialogs.filter((d) => d.status === statusFilter);
  }, [dialogs, statusFilter]);

  // ── Handlers ──────────────────────────────────────────────────────────────
  const handleExportCsv = () => {
    try {
      downloadDialogsCsv(filteredDialogs);
      showSuccess({ title: 'Dialogs exported as CSV.' });
    } catch {
      showError({ title: 'Failed to export dialogs as CSV.' });
    }
  };

  const handleExportJson = () => {
    try {
      downloadDialogsJson(filteredDialogs);
      showSuccess({ title: 'Dialogs exported as JSON.' });
    } catch {
      showError({ title: 'Failed to export dialogs as JSON.' });
    }
  };

  const handleFilterChange = (next: DialogStatusFilter) => {
    setStatusFilter(next);
  };

  // ── Render: loading ───────────────────────────────────────────────────────
  if (isLoading) {
    return <DialogsViewSkeleton />;
  }

  // ── Render: error ─────────────────────────────────────────────────────────
  if (error) {
    return (
      <div role="alert" data-testid="dialogs-error" className="p-4 text-red-700 bg-red-50 rounded">
        <p>{error}</p>
      </div>
    );
  }

  // ── Render: success / empty ───────────────────────────────────────────────
  return (
    <div data-testid="dialogs-view" className="flex flex-col gap-4 p-4">
      {/* Header row — filter controls + export buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Status filter */}
        <fieldset>
          <legend className="sr-only">Filter dialogs by status</legend>
          <div className="flex gap-2" role="group" aria-label="Filter dialogs by status">
            {(['All', 'Active', 'Inactive', 'Draft'] as DialogStatusFilter[]).map(
              (s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={statusFilter === s}
                  onClick={() => handleFilterChange(s)}
                  data-testid={`filter-${s.toLowerCase()}`}
                  className={[
                    'px-3 py-1 rounded text-sm font-medium border',
                    statusFilter === s
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50',
                  ].join(' ')}
                >
                  {s}
                </button>
              ),
            )}
          </div>
        </fieldset>

        {/* Export controls */}
        <div className="flex gap-2" role="group" aria-label="Export dialogs">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredDialogs.length === 0}
            aria-disabled={filteredDialogs.length === 0}
            data-testid="export-csv"
            className="px-3 py-1 text-sm font-medium rounded border border-gray-300 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Export CSV
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            disabled={filteredDialogs.length === 0}
            aria-disabled={filteredDialogs.length === 0}
            data-testid="export-json"
            className="px-3 py-1 text-sm font-medium rounded border border-gray-300 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Export JSON
          </button>
        </div>
      </div>

      {/* Result announcement for assistive technology */}
      <p
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
        data-testid="dialogs-result-count"
      >
        {filteredDialogs.length === 0
          ? 'No dialogs found.'
          : `Showing ${filteredDialogs.length} dialog${filteredDialogs.length !== 1 ? 's' : ''}.`}
      </p>

      {/* Empty state */}
      {filteredDialogs.length === 0 ? (
        <div data-testid="dialogs-empty" className="py-12 text-center text-gray-500">
          <p className="text-lg font-medium">No dialogs found</p>
          <p className="text-sm mt-1">
            {statusFilter === 'All'
              ? 'There are no dialogs to display.'
              : `No dialogs match the "${statusFilter}" filter.`}
          </p>
        </div>
      ) : (
        /* Dialog list */
        <ul data-testid="dialogs-list" className="flex flex-col gap-3">
          {filteredDialogs.map((dialog) => (
            <li
              key={dialog.id}
              data-testid={`dialog-item-${dialog.id}`}
              className="flex items-center justify-between rounded-lg border border-gray-200 p-4"
            >
              <div>
                <p className="font-medium text-gray-900">{dialog.title}</p>
                <p className="text-sm text-gray-500">
                  {dialog.type} · {dialog.status} · {dialog.createdAt}
                </p>
              </div>
              <span
                data-testid={`dialog-id-${dialog.id}`}
                className="text-xs text-gray-400 font-mono"
              >
                {dialog.id}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
