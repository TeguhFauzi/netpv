'use server';

import prisma from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

export async function createPackage(formData: FormData) {
  const name = formData.get('name') as string;
  const speedMbps = parseInt(formData.get('speedMbps') as string, 10);
  const price = parseFloat(formData.get('price') as string);
  const description = formData.get('description') as string;
  const isActive = formData.get('isActive') === 'on';

  if (!name || isNaN(speedMbps) || isNaN(price)) {
    throw new Error('Invalid input data');
  }

  await prisma.package.create({
    data: {
      name,
      speedMbps,
      price,
      description,
      isActive,
    },
  });

  revalidatePath('/admin/packages');
  redirect('/admin/packages');
}

export async function updatePackage(id: string, formData: FormData) {
  const name = formData.get('name') as string;
  const speedMbps = parseInt(formData.get('speedMbps') as string, 10);
  const price = parseFloat(formData.get('price') as string);
  const description = formData.get('description') as string;
  const isActive = formData.get('isActive') === 'on';

  if (!name || isNaN(speedMbps) || isNaN(price)) {
    throw new Error('Invalid input data');
  }

  await prisma.package.update({
    where: { id },
    data: {
      name,
      speedMbps,
      price,
      description,
      isActive,
    },
  });

  revalidatePath('/admin/packages');
  redirect('/admin/packages');
}

export async function deletePackage(id: string) {
  await prisma.package.delete({
    where: { id },
  });
  revalidatePath('/admin/packages');
}

export async function togglePackageStatus(id: string, currentStatus: boolean) {
  await prisma.package.update({
    where: { id },
    data: { isActive: !currentStatus }
  });
  revalidatePath('/admin/packages');
}
