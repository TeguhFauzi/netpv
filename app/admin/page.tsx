import prisma from '@/lib/prisma';
import { Users, Package, FileText, Ticket } from 'lucide-react';
import { getDictionary } from '@/lib/i18n';

export default async function AdminDashboard() {
  const dict = await getDictionary();
  const t = dict.admin.dashboard;

  const [
    userCount,
    packageCount,
    activeSubscriptions,
    openTickets
  ] = await Promise.all([
    prisma.user.count({ where: { role: 'CUSTOMER' } }),
    prisma.package.count(),
    prisma.subscription.count({ where: { status: 'ACTIVE' } }),
    prisma.ticket.count({ where: { status: 'OPEN' } }),
  ]);

  const stats = [
    { label: t.total_customers, value: userCount, icon: Users, color: 'var(--primary)' },
    { label: t.packages, value: packageCount, icon: Package, color: 'var(--success)' },
    { label: t.active_subs, value: activeSubscriptions, icon: FileText, color: 'var(--warning)' },
    { label: t.open_tickets, value: openTickets, icon: Ticket, color: 'var(--danger)' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.5rem' }}>
        {stats.map((stat, i) => {
          const Icon = stat.icon;
          return (
            <div key={i} className="card" style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <div style={{ 
                backgroundColor: `${stat.color}20`, 
                color: stat.color, 
                padding: '1rem', 
                borderRadius: 'var(--radius-lg)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <Icon size={24} />
              </div>
              <div>
                <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.875rem', fontWeight: 500 }}>
                  {stat.label}
                </p>
                <p style={{ margin: 0, fontSize: '1.5rem', fontWeight: 700 }}>
                  {stat.value}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0, marginBottom: '1rem' }}>{t.welcome_title}</h3>
        <p className="text-muted" style={{ margin: 0 }}>
          {t.welcome_desc}
        </p>
      </div>
    </div>
  );
}
