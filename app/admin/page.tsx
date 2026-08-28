import prisma from '@/lib/prisma';
import { Users, MessageCircle, MapPin, Ticket, Sparkles } from 'lucide-react';
import { getDictionary } from '@/lib/i18n';

export default async function AdminDashboard() {
  const dict = await getDictionary();
  const t = dict.admin.dashboard;

  const [
    totalCouples,
    totalMessages,
    activeConnections,
    openTickets
  ] = await Promise.all([
    prisma.couple.count(),
    prisma.message.count(),
    prisma.connectionLog.count({ where: { isOnline: true } }),
    prisma.ticket.count({ where: { status: 'OPEN' } }),
  ]);

  const stats = [
    { label: t.total_customers || 'Total Pasangan', value: totalCouples, icon: Users, color: 'from-rose-500 to-pink-500' },
    { label: t.packages || 'Total Pesan', value: totalMessages, icon: MessageCircle, color: 'from-emerald-500 to-teal-500' },
    { label: t.active_subs || 'Koneksi Aktif', value: activeConnections, icon: MapPin, color: 'from-amber-500 to-orange-500' },
    { label: t.open_tickets, value: openTickets, icon: Ticket, color: 'from-violet-500 to-purple-500' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.25rem' }}>
        {stats.map((stat, i) => {
          const Icon = stat.icon;
          return (
            <div key={i} className="card" style={{ 
              padding: '1.25rem', 
              backgroundColor: 'white',
              borderRadius: '1rem',
              border: '1px solid #f1f5f9',
              boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05), 0 2px 4px -2px rgba(0,0,0,0.05)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <div style={{ 
                  background: `linear-gradient(135deg, ${stat.color.split(' ')[0].replace('from-', '')}, ${stat.color.split(' ')[1].replace('to-', '')})`,
                  padding: '0.875rem', 
                  borderRadius: '0.75rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                }}>
                  <Icon size={20} color="white" />
                </div>
                <div>
                  <p style={{ margin: 0, color: '#64748b', fontSize: '0.8125rem', fontWeight: 500 }}>
                    {stat.label}
                  </p>
                  <p style={{ margin: 0, fontSize: '1.5rem', fontWeight: 700, color: '#1e293b' }}>
                    {stat.value}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="card" style={{ 
        padding: '1.5rem', 
        backgroundColor: 'white',
        borderRadius: '1rem',
        border: '1px solid #f1f5f9',
        boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
          <Sparkles size={18} color="#f43f5e" />
          <h3 style={{ marginTop: 0, marginBottom: 0, fontSize: '1.125rem', fontWeight: 600, color: '#1e293b' }}>{t.welcome_title}</h3>
        </div>
        <p className="text-muted" style={{ margin: 0, color: '#64748b', fontSize: '0.9375rem' }}>
          {t.welcome_desc}
        </p>
      </div>
    </div>
  );
}
