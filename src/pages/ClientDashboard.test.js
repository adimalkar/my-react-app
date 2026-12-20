import { render, screen } from '@testing-library/react';
import ClientDashboard from './ClientDashboard';

describe('ClientDashboard', () => {
  test('renders trimmed clientId when provided', () => {
    render(<ClientDashboard clientId="  acme  " />);

    expect(
      screen.getByRole('heading', { name: /Client Dashboard \(acme\.yourdomain\.com\)/i })
    ).toBeInTheDocument();
    expect(screen.getByText('acme')).toBeInTheDocument();
  });

  test('falls back to unknown when clientId is missing or blank', () => {
    const { rerender } = render(<ClientDashboard />);
    expect(
      screen.getByRole('heading', { name: /Client Dashboard \(unknown\.yourdomain\.com\)/i })
    ).toBeInTheDocument();
    expect(screen.getByText('unknown')).toBeInTheDocument();

    rerender(<ClientDashboard clientId="   " />);
    expect(
      screen.getByRole('heading', { name: /Client Dashboard \(unknown\.yourdomain\.com\)/i })
    ).toBeInTheDocument();
    expect(screen.getByText('unknown')).toBeInTheDocument();
  });
});
