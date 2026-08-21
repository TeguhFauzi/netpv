import prisma from '@/lib/prisma';
import { Invoice } from '@prisma/client';
import Link from 'next/link';
import { Eye } from 'lucide-react';

export default async function InvoicesPage() {
  const invoices = await prisma.invoice.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      subscription: {
        include: {
          user: true,
          package: true,
        }
      }
    }
  });

  return (
    <div className="flex-col gap-4">
      <div className="flex justify-between items-center mb-4">
        <h3 style={{ margin: 0 }}>Invoices</h3>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="overflow-x-auto">
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '800px' }}>
            <thead style={{ backgroundColor: 'var(--bg-main)', borderBottom: '1px solid var(--border-color)' }}>
              <tr>
                <th style={{ padding: '1rem', fontWeight: 600, fontSize: '0.875rem' }}>ID / User</th>
                <th style={{ padding: '1rem', fontWeight: 600, fontSize: '0.875rem' }}>Package</th>
                <th style={{ padding: '1rem', fontWeight: 600, fontSize: '0.875rem' }}>Period</th>
                <th style={{ padding: '1rem', fontWeight: 600, fontSize: '0.875rem' }}>Amount</th>
                <th style={{ padding: '1rem', fontWeight: 600, fontSize: '0.875rem' }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {invoices.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                    No invoices found.
                  </td>
                </tr>
              ) : (
                invoices.map((invoice) => (
                  <tr key={invoice.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                    <td style={{ padding: '1rem' }}>
                      <div style={{ fontWeight: 600 }}>{invoice.subscription.user.name}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{invoice.id}</div>
                    </td>
                    <td style={{ padding: '1rem' }}>{invoice.subscription.package.name}</td>
                    <td style={{ padding: '1rem' }}>{invoice.period}</td>
                    <td style={{ padding: '1rem', fontWeight: 500 }}>
                      Rp {invoice.amount.toLocaleString('id-ID')}
                    </td>
                    <td style={{ padding: '1rem' }}>
                      <span
                        style={{
                          backgroundColor: invoice.status === 'PAID' ? '#d1fae5' : invoice.status === 'OVERDUE' ? '#fee2e2' : '#fef3c7',
                          color: invoice.status === 'PAID' ? '#065f46' : invoice.status === 'OVERDUE' ? '#991b1b' : '#92400e',
                          padding: '0.25rem 0.75rem',
                          borderRadius: '9999px',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                        }}
                      >
                        {invoice.status}
                      </span>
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
