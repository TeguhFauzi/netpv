'use server';

import prisma from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { TicketStatus } from '@prisma/client';

export async function updateTicketStatus(id: string, newStatus: TicketStatus) {
  const data: { status: TicketStatus; resolvedAt: Date | null } = { status: newStatus, resolvedAt: null };
  
  if (newStatus === 'RESOLVED' || newStatus === 'CLOSED') {
    data.resolvedAt = new Date();
  } else {
    data.resolvedAt = null;
  }

  await prisma.ticket.update({
    where: { id },
    data,
  });
  
  revalidatePath('/admin/tickets');
}

export async function assignTicket(ticketId: string, assigneeId: string | null) {
  await prisma.ticket.update({
    where: { id: ticketId },
    data: { assignedTo: assigneeId },
  });
  
  revalidatePath('/admin/tickets');
}
