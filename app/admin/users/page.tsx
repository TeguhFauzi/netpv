import prisma from '@/lib/prisma';
import { updateUserStatus, updateUserRole } from './actions';
import { UserStatus, Role } from '@prisma/client';

export default async function UsersPage() {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: 'desc' }
  });

  return (
    <div className="flex-col gap-4">
      <div className="flex justify-between items-center mb-4">
        <h3 style={{ margin: 0 }}>User Management</h3>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden', overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '800px' }}>
          <thead style={{ backgroundColor: 'var(--bg-main)', borderBottom: '1px solid var(--border-color)' }}>
            <tr>
              <th style={{ padding: '1rem', fontWeight: 600, fontSize: '0.875rem' }}>Name</th>
              <th style={{ padding: '1rem', fontWeight: 600, fontSize: '0.875rem' }}>Contact</th>
              <th style={{ padding: '1rem', fontWeight: 600, fontSize: '0.875rem' }}>Joined Date</th>
              <th style={{ padding: '1rem', fontWeight: 600, fontSize: '0.875rem' }}>Role</th>
              <th style={{ padding: '1rem', fontWeight: 600, fontSize: '0.875rem', textAlign: 'right' }}>Status</th>
            </tr>
          </thead>
          <tbody>
            {users.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                  No users found.
                </td>
              </tr>
            ) : (
              users.map((user) => (
                <tr key={user.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '1rem' }}>
                    <div style={{ fontWeight: 500 }}>{user.name}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>ID: {user.id.slice(-6)}</div>
                  </td>
                  <td style={{ padding: '1rem' }}>
                    <div style={{ fontSize: '0.875rem' }}>{user.email}</div>
                    <div style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>{user.phone}</div>
                  </td>
                  <td style={{ padding: '1rem', fontSize: '0.875rem' }}>
                    {new Date(user.createdAt).toLocaleDateString()}
                  </td>
                  <td style={{ padding: '1rem' }}>
                    <form action={async (formData) => {
                      'use server';
                      const newRole = formData.get('role') as Role;
                      await updateUserRole(user.id, newRole);
                    }} style={{ display: 'flex', gap: '0.25rem', alignItems: 'center' }}>
                      <select 
                        name="role" 
                        defaultValue={user.role} 
                        style={{ padding: '0.25rem', fontSize: '0.875rem' }}
                      >
                        <option value="CUSTOMER">Customer</option>
                        <option value="ADMIN">Admin</option>
                      </select>
                      <button type="submit" className="btn btn-secondary" style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}>Save</button>
                    </form>
                  </td>
                  <td style={{ padding: '1rem', textAlign: 'right' }}>
                    <form action={async (formData) => {
                      'use server';
                      const newStatus = formData.get('status') as UserStatus;
                      await updateUserStatus(user.id, newStatus);
                    }} style={{ display: 'flex', gap: '0.25rem', alignItems: 'center', justifyContent: 'flex-end' }}>
                      <select 
                        name="status" 
                        defaultValue={user.status}
                        style={{ 
                          padding: '0.25rem', 
                          fontSize: '0.875rem',
                          backgroundColor: user.status === 'ACTIVE' ? '#d1fae5' : user.status === 'INACTIVE' ? '#f3f4f6' : '#fee2e2',
                          color: user.status === 'ACTIVE' ? '#065f46' : user.status === 'INACTIVE' ? '#374151' : '#991b1b',
                          border: 'none',
                          borderRadius: '9999px',
                          fontWeight: 600
                        }}
                      >
                        <option value="ACTIVE">Active</option>
                        <option value="INACTIVE">Inactive</option>
                        <option value="SUSPENDED">Suspended</option>
                      </select>
                      <button type="submit" className="btn btn-secondary" style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}>Save</button>
                    </form>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
