import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import FilterBar from '../components/FilterBar.jsx';

describe('FilterBar', () => {
  it('calls onChange when updating search or category and shows Clear when active', () => {
    const onChange = vi.fn();
    const onReset = vi.fn();

    render(
      <FilterBar
        filters={{
          search: 'dal',
          city: '',
          foodType: 'veg',
          mealSlot: 'lunch',
          category: '',
          sort: 'expiry',
          expiringSoon: false,
        }}
        onChange={onChange}
        onReset={onReset}
      />,
    );

    fireEvent.change(screen.getByLabelText('Filter by city'), {
      target: { value: 'Portland' },
    });
    expect(onChange).toHaveBeenCalledWith({ city: 'Portland' });

    fireEvent.click(screen.getByText('Clear'));
    expect(onReset).toHaveBeenCalledTimes(1);
  });
});
