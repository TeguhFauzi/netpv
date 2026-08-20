'use server';

import prisma from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

export async function toggleCoverageStatus(id: string, currentStatus: boolean) {
  await prisma.coverageArea.update({
    where: { id },
    data: { isAvailable: !currentStatus },
  });
  revalidatePath('/admin/coverage');
}

export async function createCoverageArea(formData: FormData) {
  const city = formData.get('city') as string;
  const district = formData.get('district') as string;
  const isAvailable = formData.get('isAvailable') === 'on';
  const latitude = formData.get('latitude') ? parseFloat(formData.get('latitude') as string) : null;
  const longitude = formData.get('longitude') ? parseFloat(formData.get('longitude') as string) : null;
  const radius = formData.get('radius') ? parseInt(formData.get('radius') as string) : null;

  await prisma.coverageArea.create({
    data: {
      city,
      district,
      latitude,
      longitude,
      radius,
      isAvailable,
    },
  });

  revalidatePath('/admin/coverage');
  redirect('/admin/coverage');
}

export async function updateCoverageArea(id: string, formData: FormData) {
  const city = formData.get('city') as string;
  const district = formData.get('district') as string;
  const isAvailable = formData.get('isAvailable') === 'on';
  const latitude = formData.get('latitude') ? parseFloat(formData.get('latitude') as string) : null;
  const longitude = formData.get('longitude') ? parseFloat(formData.get('longitude') as string) : null;
  const radius = formData.get('radius') ? parseInt(formData.get('radius') as string) : null;

  await prisma.coverageArea.update({
    where: { id },
    data: {
      city,
      district,
      latitude,
      longitude,
      radius,
      isAvailable,
    },
  });

  revalidatePath('/admin/coverage');
  redirect('/admin/coverage');
}

export async function deleteCoverageArea(id: string) {
  await prisma.coverageArea.delete({
    where: { id },
  });
  revalidatePath('/admin/coverage');
}
