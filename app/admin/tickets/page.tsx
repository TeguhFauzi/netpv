import prisma from '@/lib/prisma';
import CustomSelect from '@/app/components/CustomSelect';
import { TicketStatus } from '@prisma/client';
import { updateTicketStatus } from './actions';

export default async function TicketsPage() {
  const tickets = await prisma.ticket.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      user: true,
      assignee: true,
    }
  });

  const statusOptions = [
    { value: 'OPEN', label: 'Open', bgColor: '#fee2e2', color: '#991b1b' },
    { value: 'IN_PROGRESS', label: 'In Progress', bgColor: '#fef3c7', color: '#92400e' },
    { value: 'RESOLVED', label: 'Resolved', bgColor: '#d1fae5', color: '#065f46' },
    { value: 'CLOSED', label: 'Closed', bgColor: '#f3f4f6', color: '#374151' }
  ];

  return (
    <div className="flex-col gap-4">
      <div className="flex justify-between items-center mb-4">
        <h3 style={{ margin: 0 }}>Support Tickets</h3>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="overflow-x-auto" style={{ minHeight: '350px' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '900px' }}>
            <thead style={{ backgroundColor: 'var(--bg-main)', borderBottom: '1px solid var(--border-color)' }}>
              <tr>
                <th style={{ padding: '1rem', fontWeight: 600, fontSize: '0.875rem' }}>Ticket ID / Category</th>
                <th style={{ padding: '1rem', fontWeight: 600, fontSize: '0.875rem' }}>Customer</th>
                <th style={{ padding: '1rem', fontWeight: 600, fontSize: '0.875rem' }}>Description</th>
                <th style={{ padding: '1rem', fontWeight: 600, fontSize: '0.875rem' }}>Created At</th>
                <th style={{ padding: '1rem', fontWeight: 600, fontSize: '0.875rem', textAlign: 'right' }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {tickets.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                    No support tickets found.
                  </td>
                </tr>
              ) : (
                tickets.map((ticket) => (
                  <tr key={ticket.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                    <td style={{ padding: '1rem' }}>
                      <div style={{ fontWeight: 600 }}>{ticket.category.replace('_', ' ')}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>ID: {ticket.id.slice(-8)}</div>
                    </td>
                    <td style={{ padding: '1rem' }}>
                      <div style={{ fontWeight: 500 }}>{ticket.user?.name || 'Unknown'}</div>
                      <div style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>{ticket.user?.email}</div>
                    </td>
                    <td style={{ padding: '1rem' }}>
                      <p style={{ margin: 0, fontSize: '0.875rem', maxWidth: '300px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={ticket.description}>
                        {ticket.description}
                      </p>
                    </td>
                    <td style={{ padding: '1rem', fontSize: '0.875rem' }}>
                      {new Date(ticket.createdAt).toLocaleDateString()}
                    </td>
                    <td style={{ padding: '1rem', overflow: 'visible' }}>
                      <form action={async (formData) => {
                        'use server';
                        const newStatus = formData.get('status') as TicketStatus;
                        await updateTicketStatus(ticket.id, newStatus);
                      }} style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', justifyContent: 'flex-end' }}>
                        <CustomSelect name="status" defaultValue={ticket.status} options={statusOptions} />
                        <button type="submit" className="btn btn-secondary" style={{ padding: '0.375rem 0.75rem', fontSize: '0.75rem' }}>Save</button>
                      </form>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
