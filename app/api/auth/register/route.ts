import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, email, phone, address, password, packageId } = body;

    // Validate
    if (!name || !email || !password || !phone || !address) {
      return NextResponse.json({ error: 'Semua field wajib diisi' }, { status: 400 });
    }

    // Check if user exists
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [
          { email },
          { phone }
        ]
      }
    });

    if (existingUser) {
      return NextResponse.json({ error: 'Email atau Nomor HP sudah terdaftar' }, { status: 400 });
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 10);

    // Create user and subscription in a transaction
    const user = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const newUser = await tx.user.create({
        data: {
          name,
          email,
          phone,
          address,
          passwordHash,
          role: 'CUSTOMER',
          status: 'ACTIVE',
        }
      });

      if (packageId) {
        const selectedPackage = await tx.package.findUnique({
          where: { id: packageId }
        });

        if (selectedPackage) {
          const subscription = await tx.subscription.create({
            data: {
              userId: newUser.id,
              packageId: selectedPackage.id,
              status: 'ACTIVE',
            }
          });
          
          const now = new Date();
          const period = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
          const dueDate = new Date(now);
          dueDate.setDate(dueDate.getDate() + 7);
          
          await tx.invoice.create({
            data: {
              subscriptionId: subscription.id,
              period,
              amount: selectedPackage.price,
              dueDate,
              status: 'UNPAID'
            }
          });
        }
      }

      return newUser;
    });

    return NextResponse.json({
      message: 'Registrasi berhasil',
      user: {
        id: user.id,
        name: user.name,
        email: user.email
      }
    }, { status: 201 });

  } catch (error) {
    console.error('Registration Error:', error);
    void error;
    return NextResponse.json({ error: 'Terjadi kesalahan pada server. Coba lagi nanti.' }, { status: 500 });
  }
}
