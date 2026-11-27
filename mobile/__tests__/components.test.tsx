import { fireEvent, render, screen } from '@testing-library/react-native';

import { ApiError } from '@/api/client';
import { ChipSelector, ErrorState, LevelPicker } from '@/components/ui';

describe('LevelPicker', () => {
  it('exposes an adjustable control to screen readers and supports increment/decrement', async () => {
    const onChange = jest.fn();
    await render(<LevelPicker label="Humeur" value={5} onChange={onChange} />);
    const control = screen.getByLabelText('Humeur');
    expect(control.props.accessibilityRole).toBe('adjustable');
    expect(control.props.accessibilityValue.text).toContain('5 sur 10');
    await fireEvent(control, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(onChange).toHaveBeenCalledWith(6);
    await fireEvent(control, 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
    expect(onChange).toHaveBeenCalledWith(4);
  });

  it('optional levels can be cleared', async () => {
    const onChange = jest.fn();
    await render(<LevelPicker label="Stress" value={3} onChange={onChange} optional />);
    await fireEvent.press(screen.getByLabelText('Effacer Stress'));
    expect(onChange).toHaveBeenCalledWith(null);
  });
});

describe('ChipSelector', () => {
  it('toggles options and adds custom values', async () => {
    const onChange = jest.fn();
    await render(<ChipSelector options={['Calme', 'Joie']} selected={['Calme']} onChange={onChange} allowCustom customPlaceholder="Ajouter…" />);
    await fireEvent.press(screen.getByLabelText('Joie'));
    expect(onChange).toHaveBeenCalledWith(['Calme', 'Joie']);
    await fireEvent.press(screen.getByLabelText('Calme'));
    expect(onChange).toHaveBeenCalledWith([]);
    await fireEvent.changeText(screen.getByLabelText('Ajouter…'), 'Agitation');
    await fireEvent.press(screen.getByLabelText('Ajouter'));
    expect(onChange).toHaveBeenCalledWith(['Calme', 'Agitation']);
  });
});

describe('ErrorState', () => {
  it('shows the API message and a retry action', async () => {
    const retry = jest.fn();
    await render(<ErrorState error={new ApiError(500, 'Un souci est survenu')} onRetry={retry} />);
    expect(screen.getByText('Un souci est survenu')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Réessayer'));
    expect(retry).toHaveBeenCalled();
  });
});
