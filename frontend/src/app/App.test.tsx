import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { App } from './App';

const open = (path = '/') => {
  render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
  return userEvent.setup();
};

const signInAs = async (role: 'Admin' | 'Operations' | 'Concierge') => {
  const user = open();
  await user.click(screen.getByRole('button', { name: role }));
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
  await screen.findByRole('heading', { name: 'Arriving today' }, { timeout: 3000 });
  return user;
};

describe('signing in', () => {
  it('sends signed-out visitors to the sign-in page', () => {
    open('/payments');
    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  });

  it('explains what is missing and moves to the first problem', async () => {
    const user = open();
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(screen.getByLabelText('Email')).toHaveFocus();
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(/work email/);
    expect(screen.getByLabelText('Password')).toBeInvalid();
  });

  it('rejects unknown accounts without saying which part was wrong', async () => {
    const user = open();
    await user.type(screen.getByLabelText('Email'), 'nobody@solmare.example');
    await user.type(screen.getByLabelText('Password'), 'long-enough');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('don’t match');
  });
});

describe('menu', () => {
  it('shows administration to admins', async () => {
    const user = await signInAs('Admin');
    await user.click(screen.getByRole('button', { name: 'Menu' }));
    const menu = screen.getByRole('dialog', { name: 'Menu' });
    await user.click(within(menu).getByRole('button', { name: 'Administration' }));
    expect(within(menu).getByRole('link', { name: 'Audit log' })).toBeInTheDocument();
  });

  it('hides finance, administration and new trips from concierge staff', async () => {
    const user = await signInAs('Concierge');
    await user.click(screen.getByRole('button', { name: 'Menu' }));
    const menu = screen.getByRole('dialog', { name: 'Menu' });
    expect(within(menu).queryByRole('button', { name: 'Finance' })).toBeNull();
    expect(within(menu).queryByRole('button', { name: 'Administration' })).toBeNull();
    await user.click(within(menu).getByRole('button', { name: 'Trips' }));
    expect(within(menu).getByRole('link', { name: 'All trips' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'New trip' })).toBeNull();
  });
});

describe('dashboard', () => {
  it('updates the pending count when a task is ticked', async () => {
    const user = await signInAs('Operations');
    expect(screen.getByText('5 of 5 still to do.')).toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: /Turnaround inspection/ }));
    expect(screen.getByText('4 of 5 still to do.')).toBeInTheDocument();
  });
});
