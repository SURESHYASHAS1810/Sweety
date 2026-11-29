import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import ReadingForm from './ReadingForm';

const meta = {
  today: '2026-11-28',
  min: 40,
  max: 600,
  slots: [
    { key: 'MORNING_FASTING', label: 'Morning (fasting)' },
    { key: 'AFTER_BREAKFAST', label: 'After breakfast' },
    { key: 'AFTER_LUNCH', label: 'After lunch' },
    { key: 'AFTER_DINNER', label: 'After dinner' },
  ],
};

function setup(props = {}) {
  const onSubmit = props.onSubmit ?? vi.fn().mockResolvedValue(undefined);
  const onCancel = vi.fn();
  const user = userEvent.setup();
  render(
    <ReadingForm
      meta={meta}
      initial={{ date: '2026-11-27', slot: 'AFTER_LUNCH' }}
      onSubmit={onSubmit}
      onCancel={onCancel}
      {...props}
    />
  );
  return { user, onSubmit, onCancel };
}

const valueInput = () => screen.getByLabelText(/glucose value/i);
const save = () => screen.getByRole('button', { name: /save reading/i });

describe('ReadingForm', () => {
  it('shows an error when the value is empty and does not submit', async () => {
    const { user, onSubmit } = setup();
    await user.click(save());
    expect(await screen.findByRole('alert')).toHaveTextContent('Please enter a glucose value.');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it.each(['39', '601', '100.5'])('rejects %s with the range message', async (value) => {
    const { user, onSubmit } = setup();
    await user.type(valueInput(), value);
    await user.click(save());
    expect(await screen.findByRole('alert')).toHaveTextContent('Value must be between 40 and 600 mg/dl.');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits clean values for a valid reading', async () => {
    const { user, onSubmit } = setup();
    await user.type(valueInput(), '112');
    await user.click(screen.getByLabelText('After breakfast'));
    await user.click(save());
    expect(onSubmit).toHaveBeenCalledWith({ value: 112, date: '2026-11-27', slot: 'AFTER_BREAKFAST' });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows the server message when saving fails (e.g. duplicate slot)', async () => {
    const message = 'You already have an After lunch reading for this date.';
    const onSubmit = vi.fn().mockRejectedValue(new Error(message));
    const { user } = setup({ onSubmit });
    await user.type(valueInput(), '130');
    await user.click(save());
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
  });

  it('shows a status chip while typing a valid value', async () => {
    const { user } = setup();
    await user.type(valueInput(), '65');
    expect(screen.getByText('Low')).toBeInTheDocument();
    await user.clear(valueInput());
    await user.type(valueInput(), '140');
    expect(screen.getByText('In range')).toBeInTheDocument();
  });

  it('calls onCancel', async () => {
    const { user, onCancel } = setup();
    await user.click(screen.getByRole('button', { name: /cancel/i }));
    expect(onCancel).toHaveBeenCalled();
  });
});
