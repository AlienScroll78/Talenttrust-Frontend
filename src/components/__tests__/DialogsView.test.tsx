/**
 * DialogsView.test.tsx
 *
 * Component tests for src/components/dialogs/DialogsView.tsx
 * Covers: loading, error, empty, success states, filter-respect, and
 * CSV/JSON export button behaviour.
 */

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { DialogsView, DialogItem } from '../dialogs/DialogsView';
import * as exportDialogsLib from '@/lib/exportDialogs';

// ---------------------------------------------------------------------------
// Toast mock — avoids needing the full provider tree in unit tests
// ---------------------------------------------------------------------------

const mockShowSuccess = jest.fn();
const mockShowError = jest.fn();

jest.mock('@/components/toast/toast-provider', () => ({
  useToast: () => ({
    showSuccess: mockShowSuccess,
    showError: mockShowError,
  }),
}));

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const sampleDialogs: DialogItem[] = [
  { id: 'dlg-001', title: 'Alpha', type: 'Confirm', status: 'Active', createdAt: '2024-01-01' },
  { id: 'dlg-002', title: 'Beta', type: 'Form', status: 'Inactive', createdAt: '2024-02-01' },
  { id: 'dlg-003', title: 'Gamma', type: 'Alert', status: 'Draft', createdAt: '2024-03-01' },
  { id: 'dlg-004', title: 'Delta', type: 'Confirm', status: 'Active', createdAt: '2024-04-01' },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function renderDialogsView(props: Partial<React.ComponentProps<typeof DialogsView>> = {}) {
  return render(
    <DialogsView dialogs={sampleDialogs} {...props} />,
  );
}

// ---------------------------------------------------------------------------
// Loading state
// ---------------------------------------------------------------------------

describe('DialogsView — loading state', () => {
  it('shows the loading skeleton when isLoading=true', () => {
    render(<DialogsView dialogs={[]} isLoading />);
    expect(screen.getByTestId('dialogs-view-skeleton')).toBeInTheDocument();
  });

  it('does NOT show the skeleton when isLoading=false (default)', () => {
    renderDialogsView();
    expect(screen.queryByTestId('dialogs-view-skeleton')).not.toBeInTheDocument();
  });

  it('loading skeleton has aria-busy="true"', () => {
    render(<DialogsView dialogs={[]} isLoading />);
    expect(screen.getByTestId('dialogs-view-skeleton')).toHaveAttribute('aria-busy', 'true');
  });
});

// ---------------------------------------------------------------------------
// Error state
// ---------------------------------------------------------------------------

describe('DialogsView — error state', () => {
  it('renders the error message when error prop is provided', () => {
    render(<DialogsView dialogs={[]} error="Failed to load dialogs." />);
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('Failed to load dialogs.')).toBeInTheDocument();
  });

  it('error container has role="alert"', () => {
    render(<DialogsView dialogs={[]} error="Something went wrong" />);
    expect(screen.getByTestId('dialogs-error')).toHaveAttribute('role', 'alert');
  });

  it('does NOT show the list when in error state', () => {
    render(<DialogsView dialogs={sampleDialogs} error="Error!" />);
    expect(screen.queryByTestId('dialogs-list')).not.toBeInTheDocument();
  });

  it('does NOT show the skeleton when in error state', () => {
    render(<DialogsView dialogs={[]} error="oops" />);
    expect(screen.queryByTestId('dialogs-view-skeleton')).not.toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// Empty state
// ---------------------------------------------------------------------------

describe('DialogsView — empty state', () => {
  it('shows the empty state when dialogs array is empty and no filter is active', () => {
    render(<DialogsView dialogs={[]} />);
    expect(screen.getByTestId('dialogs-empty')).toBeInTheDocument();
    expect(screen.getByText('No dialogs found')).toBeInTheDocument();
  });

  it('shows a contextual message for the "All" filter when empty', () => {
    render(<DialogsView dialogs={[]} />);
    expect(screen.getByText('There are no dialogs to display.')).toBeInTheDocument();
  });

  it('shows a filter-specific message when the filtered list is empty', () => {
    // Only Active dialogs exist; filtering by Draft yields empty
    const activeOnly = sampleDialogs.filter((d) => d.status === 'Active');
    render(<DialogsView dialogs={activeOnly} />);

    fireEvent.click(screen.getByTestId('filter-draft'));
    expect(screen.getByTestId('dialogs-empty')).toBeInTheDocument();
    expect(screen.getByText(/No dialogs match the "Draft" filter/)).toBeInTheDocument();
  });

  it('export buttons are disabled in the empty state (all filter, no data)', () => {
    render(<DialogsView dialogs={[]} />);
    expect(screen.getByTestId('export-csv')).toBeDisabled();
    expect(screen.getByTestId('export-json')).toBeDisabled();
  });

  it('export buttons are disabled when the active filter yields an empty list', () => {
    const activeOnly = sampleDialogs.filter((d) => d.status === 'Active');
    render(<DialogsView dialogs={activeOnly} />);

    fireEvent.click(screen.getByTestId('filter-draft'));
    expect(screen.getByTestId('export-csv')).toBeDisabled();
    expect(screen.getByTestId('export-json')).toBeDisabled();
  });

  it('does NOT show the skeleton or error in the empty state', () => {
    render(<DialogsView dialogs={[]} />);
    expect(screen.queryByTestId('dialogs-view-skeleton')).not.toBeInTheDocument();
    expect(screen.queryByTestId('dialogs-error')).not.toBeInTheDocument();
  });

  it('announces zero results to assistive technology', () => {
    render(<DialogsView dialogs={[]} />);
    expect(screen.getByTestId('dialogs-result-count')).toHaveTextContent('No dialogs found.');
  });
});

// ---------------------------------------------------------------------------
// Success state (list renders correctly)
// ---------------------------------------------------------------------------

describe('DialogsView — success state', () => {
  it('renders the dialogs list when data is available', () => {
    renderDialogsView();
    expect(screen.getByTestId('dialogs-list')).toBeInTheDocument();
  });

  it('renders one list item per dialog', () => {
    renderDialogsView();
    expect(screen.getAllByRole('listitem')).toHaveLength(sampleDialogs.length);
  });

  it('renders each dialog title', () => {
    renderDialogsView();
    sampleDialogs.forEach((d) => {
      expect(screen.getByText(d.title)).toBeInTheDocument();
    });
  });

  it('does NOT show the empty state when dialogs exist', () => {
    renderDialogsView();
    expect(screen.queryByTestId('dialogs-empty')).not.toBeInTheDocument();
  });

  it('does NOT show error or skeleton in the success state', () => {
    renderDialogsView();
    expect(screen.queryByTestId('dialogs-view-skeleton')).not.toBeInTheDocument();
    expect(screen.queryByTestId('dialogs-error')).not.toBeInTheDocument();
  });

  it('export buttons are enabled when dialogs are visible', () => {
    renderDialogsView();
    expect(screen.getByTestId('export-csv')).not.toBeDisabled();
    expect(screen.getByTestId('export-json')).not.toBeDisabled();
  });

  it('announces result count to assistive technology', () => {
    renderDialogsView();
    expect(screen.getByTestId('dialogs-result-count')).toHaveTextContent(
      `Showing ${sampleDialogs.length} dialogs.`,
    );
  });

  it('announces singular "dialog" for a single result', () => {
    render(<DialogsView dialogs={[sampleDialogs[0]]} />);
    expect(screen.getByTestId('dialogs-result-count')).toHaveTextContent('Showing 1 dialog.');
  });
});

// ---------------------------------------------------------------------------
// Filter behaviour
// ---------------------------------------------------------------------------

describe('DialogsView — filter', () => {
  it('renders the All/Active/Inactive/Draft filter buttons', () => {
    renderDialogsView();
    expect(screen.getByTestId('filter-all')).toBeInTheDocument();
    expect(screen.getByTestId('filter-active')).toBeInTheDocument();
    expect(screen.getByTestId('filter-inactive')).toBeInTheDocument();
    expect(screen.getByTestId('filter-draft')).toBeInTheDocument();
  });

  it('"All" filter is pressed by default', () => {
    renderDialogsView();
    expect(screen.getByTestId('filter-all')).toHaveAttribute('aria-pressed', 'true');
  });

  it('filters to Active dialogs when the Active button is clicked', () => {
    renderDialogsView();
    fireEvent.click(screen.getByTestId('filter-active'));

    const items = screen.getAllByRole('listitem');
    const activeCount = sampleDialogs.filter((d) => d.status === 'Active').length;
    expect(items).toHaveLength(activeCount);
  });

  it('filters to Inactive dialogs correctly', () => {
    renderDialogsView();
    fireEvent.click(screen.getByTestId('filter-inactive'));

    const items = screen.getAllByRole('listitem');
    const inactiveCount = sampleDialogs.filter((d) => d.status === 'Inactive').length;
    expect(items).toHaveLength(inactiveCount);
  });

  it('filters to Draft dialogs correctly', () => {
    renderDialogsView();
    fireEvent.click(screen.getByTestId('filter-draft'));

    const items = screen.getAllByRole('listitem');
    const draftCount = sampleDialogs.filter((d) => d.status === 'Draft').length;
    expect(items).toHaveLength(draftCount);
  });

  it('resets to all dialogs when All is clicked after another filter', () => {
    renderDialogsView();
    fireEvent.click(screen.getByTestId('filter-active'));
    fireEvent.click(screen.getByTestId('filter-all'));

    expect(screen.getAllByRole('listitem')).toHaveLength(sampleDialogs.length);
  });

  it('marks the active filter button as aria-pressed="true"', () => {
    renderDialogsView();
    fireEvent.click(screen.getByTestId('filter-inactive'));

    expect(screen.getByTestId('filter-inactive')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('filter-all')).toHaveAttribute('aria-pressed', 'false');
  });
});

// ---------------------------------------------------------------------------
// Export — filter-respect
// ---------------------------------------------------------------------------

describe('DialogsView — export respects active filter', () => {
  let downloadCsvSpy: jest.SpyInstance;
  let downloadJsonSpy: jest.SpyInstance;

  beforeEach(() => {
    downloadCsvSpy = jest.spyOn(exportDialogsLib, 'downloadDialogsCsv').mockImplementation(() => {});
    downloadJsonSpy = jest.spyOn(exportDialogsLib, 'downloadDialogsJson').mockImplementation(() => {});
    mockShowSuccess.mockClear();
    mockShowError.mockClear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('CSV export passes ALL dialogs when the "All" filter is active', () => {
    renderDialogsView();
    fireEvent.click(screen.getByTestId('export-csv'));

    expect(downloadCsvSpy).toHaveBeenCalledTimes(1);
    const passedDialogs = downloadCsvSpy.mock.calls[0][0] as DialogItem[];
    expect(passedDialogs).toHaveLength(sampleDialogs.length);
  });

  it('CSV export passes only Active dialogs when the "Active" filter is applied', () => {
    renderDialogsView();
    fireEvent.click(screen.getByTestId('filter-active'));
    fireEvent.click(screen.getByTestId('export-csv'));

    expect(downloadCsvSpy).toHaveBeenCalledTimes(1);
    const passedDialogs = downloadCsvSpy.mock.calls[0][0] as DialogItem[];
    const expected = sampleDialogs.filter((d) => d.status === 'Active');
    expect(passedDialogs).toHaveLength(expected.length);
    passedDialogs.forEach((d) => expect(d.status).toBe('Active'));
  });

  it('JSON export passes only Inactive dialogs when the "Inactive" filter is applied', () => {
    renderDialogsView();
    fireEvent.click(screen.getByTestId('filter-inactive'));
    fireEvent.click(screen.getByTestId('export-json'));

    expect(downloadJsonSpy).toHaveBeenCalledTimes(1);
    const passedDialogs = downloadJsonSpy.mock.calls[0][0] as DialogItem[];
    passedDialogs.forEach((d) => expect(d.status).toBe('Inactive'));
  });

  it('shows a success toast after CSV export', () => {
    renderDialogsView();
    fireEvent.click(screen.getByTestId('export-csv'));

    expect(mockShowSuccess).toHaveBeenCalledWith(
      expect.objectContaining({ title: expect.stringContaining('CSV') }),
    );
  });

  it('shows a success toast after JSON export', () => {
    renderDialogsView();
    fireEvent.click(screen.getByTestId('export-json'));

    expect(mockShowSuccess).toHaveBeenCalledWith(
      expect.objectContaining({ title: expect.stringContaining('JSON') }),
    );
  });

  it('shows an error toast when the CSV export throws', () => {
    downloadCsvSpy.mockImplementation(() => { throw new Error('disk full'); });
    renderDialogsView();
    fireEvent.click(screen.getByTestId('export-csv'));

    expect(mockShowError).toHaveBeenCalledTimes(1);
    expect(mockShowSuccess).not.toHaveBeenCalled();
  });

  it('shows an error toast when the JSON export throws', () => {
    downloadJsonSpy.mockImplementation(() => { throw new Error('quota exceeded'); });
    renderDialogsView();
    fireEvent.click(screen.getByTestId('export-json'));

    expect(mockShowError).toHaveBeenCalledTimes(1);
    expect(mockShowSuccess).not.toHaveBeenCalled();
  });

  it('does NOT call the download function when the list is empty (buttons disabled)', () => {
    render(<DialogsView dialogs={[]} />);
    // Clicking the disabled button should not fire
    const csvBtn = screen.getByTestId('export-csv');
    fireEvent.click(csvBtn);

    // Disabled attribute prevents the onClick from firing
    expect(downloadCsvSpy).not.toHaveBeenCalled();
  });
});
