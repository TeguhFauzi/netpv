'use server';

import prisma from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { UserStatus, Role } from '@prisma/client';

export async function updateUserStatus(userId: string, newStatus: UserStatus) {
  await prisma.user.update({
    where: { id: userId },
    data: { status: newStatus }
  });
  revalidatePath('/admin/users');
}

export async function updateUserRole(userId: string, newRole: Role) {
  await prisma.user.update({
    where: { id: userId },
    data: { role: newRole }
  });
  revalidatePath('/admin/users');
}
