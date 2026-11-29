import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { Modal } from '../components/Modal';

function ModalHarness() {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Open Dialog
      </button>
      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        title="Load Pallet"
        description="Assign pallet to a storage slot."
      >
        <label htmlFor="modal-sample-input">Pallet Number</label>
        <input id="modal-sample-input" type="text" />
      </Modal>
    </div>
  );
}

describe('Modal accessibility', () => {
  it('renders accessible dialog attributes, closes on Escape, and restores trigger focus', async () => {
    const user = userEvent.setup();
    render(<ModalHarness />);

    const trigger = screen.getByRole('button', { name: 'Open Dialog' });
    await user.click(trigger);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAccessibleName('Load Pallet');
    expect(dialog).toHaveAccessibleDescription('Assign pallet to a storage slot.');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('closes via Close dialog button', async () => {
    const user = userEvent.setup();
    render(<ModalHarness />);

    await user.click(screen.getByRole('button', { name: 'Open Dialog' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Close dialog' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('traps Tab focus inside the open dialog', async () => {
    const user = userEvent.setup();
    render(<ModalHarness />);

    await user.click(screen.getByRole('button', { name: 'Open Dialog' }));
    const closeBtn = screen.getByRole('button', { name: 'Close dialog' });
    const input = screen.getByLabelText('Pallet Number');

    await user.tab();
    expect(closeBtn).toHaveFocus();

    await user.tab();
    expect(input).toHaveFocus();

    await user.tab();
    expect(closeBtn).toHaveFocus();
  });
});
