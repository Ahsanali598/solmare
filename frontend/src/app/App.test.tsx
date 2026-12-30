import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import type { Role } from '../api/types';
import { sampleUsers } from '../mocks/data';
import { App } from './App';

const open = (path = '/') => {
  render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
  return userEvent.setup();
};

const signInAs = async (role: 'Admin' | 'Operations' | 'Concierge') => {
  const user = open();
  await user.click(await screen.findByRole('button', { name: role }));
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
  await screen.findByRole('heading', { name: 'Arriving today' }, { timeout: 3000 });
  return user;
};

describe('signing in', () => {
  it('sends signed-out visitors to the sign-in page', async () => {
    open('/payments');
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeVisible();
  });

  it('explains what is missing and moves to the first problem', async () => {
    const user = open();
    await user.click(await screen.findByRole('button', { name: 'Sign in' }));
    expect(screen.getByLabelText('Email')).toHaveFocus();
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(/work email/);
    expect(screen.getByLabelText('Password')).toBeInvalid();
  });

  it('rejects unknown accounts without saying which part was wrong', async () => {
    const user = open();
    await user.type(await screen.findByLabelText('Email'), 'nobody@solmare.example');
    await user.type(screen.getByLabelText('Password'), 'long-enough');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('don’t match');
  });
});

describe('after signing in', () => {
  const signIn = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(await screen.findByRole('button', { name: 'Admin' }));
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
  };

  it('opens the page the person came for', async () => {
    const user = open('/fees');
    await signIn(user);
    expect(await screen.findByRole('heading', { name: 'Taxes and fees' }, { timeout: 3000 })).toBeVisible();
  });
});

describe('creating an account', () => {
  it('takes the details, checks the email with a code, then goes straight in', async () => {
    const user = open('/sign-in');
    await user.click(await screen.findByRole('link', { name: 'Create an account' }));
    await user.type(await screen.findByLabelText('Full name'), 'Nora Newcomer');
    await user.type(screen.getByLabelText('Email'), 'nora@people.example');
    await user.type(screen.getByLabelText('Password'), 'short');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Use at least 12 characters.')).toBeVisible();
    await user.type(screen.getByLabelText('Password'), ' but longer now');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByText('nora@people.example')).toBeVisible();
    expect(screen.getByRole('button', { name: /Send a new code in/ })).toBeDisabled();
    await user.type(screen.getByLabelText('Code'), '999999');
    await user.click(screen.getByRole('button', { name: 'Confirm and continue' }));
    expect(await screen.findByText(/This code is wrong/)).toBeVisible();
    await user.clear(screen.getByLabelText('Code'));
    await user.type(screen.getByLabelText('Code'), '123 456');
    await user.click(screen.getByRole('button', { name: 'Confirm and continue' }));
    expect(await screen.findByRole('navigation', { name: 'Quick links' })).toBeVisible();
  });

  it('keeps the details when someone goes back to correct them', async () => {
    const user = open('/sign-up');
    await user.type(await screen.findByLabelText('Full name'), 'Nora Newcomer');
    await user.type(screen.getByLabelText('Email'), 'nora@wrong.example');
    await user.type(screen.getByLabelText('Password'), 'a long enough password');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    await user.click(await screen.findByRole('button', { name: 'Change my details' }));
    expect(screen.getByLabelText('Full name')).toHaveValue('Nora Newcomer');
  });
});

describe('choosing a password', () => {
  it('asks for a long password twice, then sends people to sign in', async () => {
    window.location.hash = '#sample-token';
    const user = open('/set-password');
    await user.type(await screen.findByLabelText('New password'), 'too short');
    await user.click(screen.getByRole('button', { name: 'Save password' }));
    expect(screen.getByText('Use at least 12 characters.')).toBeVisible();
    await user.clear(screen.getByLabelText('New password'));
    await user.type(screen.getByLabelText('New password'), 'a long enough password');
    await user.type(screen.getByLabelText('Repeat the password'), 'a long enough password');
    await user.click(screen.getByRole('button', { name: 'Save password' }));
    expect(await screen.findByText(/Your password is saved/)).toBeVisible();
    window.location.hash = '';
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

describe('page access', () => {
  const visit = (role: Role, path: string) => {
    sessionStorage.setItem('solmare-sample-user', JSON.stringify(sampleUsers.find((u) => u.role === role)));
    return open(path);
  };
  const refused = () => screen.findByRole('heading', { name: 'Your role can’t open this page' }, { timeout: 5000 });

  it.each<[Role, string]>([
    ['CONCIERGE', '/trips/new'], ['CONCIERGE', '/villas/corte/edit'], ['CONCIERGE', '/payments'], ['CONCIERGE', '/fees'], ['CONCIERGE', '/admin/users'],
    // t2058 is assigned to a different concierge.
    ['CONCIERGE', '/trips/t2058/edit'],
    ['OPERATIONS', '/admin/audit'], ['OPERATIONS', '/admin/flags'],
  ])('%s cannot open %s', async (role, path) => {
    visit(role, path);
    expect(await refused()).toBeVisible();
  });

  it('lets a concierge edit a trip assigned to them', async () => {
    visit('CONCIERGE', '/trips/t2055/edit');
    expect(await screen.findByRole('heading', { name: 'Edit trip' }, { timeout: 5000 })).toBeVisible();
  });

  it('shows operations the fee rules without edit buttons', async () => {
    visit('OPERATIONS', '/fees');
    await screen.findByText('Tourist tax', {}, { timeout: 5000 });
    expect(screen.queryByRole('button', { name: /Edit|Add rule/ })).toBeNull();
  });

  it('shows a double booking beside the date field', async () => {
    const user = visit('ADMIN', '/trips/new?villa=oleandra');
    await user.selectOptions(await screen.findByLabelText('Lead guest', {}, { timeout: 5000 }), 'Jonas Rask');
    await user.selectOptions(screen.getByLabelText('Concierge'), 'Ines Corvara');
    const [start, end] = [screen.getByLabelText('Arrival date'), screen.getByLabelText('Departure date')];
    // Two days into the Beaumarchand stay.
    const iso = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('sv-SE'); };
    fireEvent.change(start, { target: { value: iso(2) } });
    fireEvent.change(end, { target: { value: iso(5) } });
    await user.click(screen.getByRole('button', { name: 'Create trip' }));
    expect(await screen.findByText(/already booked .*SM-2058/)).toBeInTheDocument();
    expect(start).toBeInvalid();
  });

  it('removes a feature from the menu when it is turned off', async () => {
    const user = visit('ADMIN', '/admin/flags');
    await user.click(await screen.findByRole('switch', { name: /Transfers and vehicles/ }, { timeout: 5000 }));
    await screen.findByText('Transfers and vehicles turned off');
    await user.click(screen.getByRole('button', { name: 'Menu' }));
    expect(within(screen.getByRole('dialog', { name: 'Menu' })).queryByRole('button', { name: 'Transport' })).toBeNull();
  });
});

it('moves between pages when the browser returns a promise from scrollTo', async () => {
  const scroll = vi.spyOn(window, 'scrollTo').mockImplementation((() => Promise.resolve()) as unknown as typeof window.scrollTo);
  sessionStorage.setItem('solmare-sample-user', JSON.stringify(sampleUsers[0]));
  const user = open('/');
  await user.click(await screen.findByRole('link', { name: 'Trips' }));
  expect(await screen.findByRole('heading', { name: 'Trips' }, { timeout: 5000 })).toBeVisible();
  scroll.mockRestore();
});
