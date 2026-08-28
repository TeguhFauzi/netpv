import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import bcrypt from 'bcryptjs';

export async function POST() {
  try {
    // Check if users already exist
    const existingUsers = await prisma.user.count();
    if (existingUsers > 0) {
      return NextResponse.json({ error: 'Users already exist', count: existingUsers }, { status: 400 });
    }

    const passwordHash = await bcrypt.hash('pdace30', 10);

    // Create couple
    const couple = await prisma.couple.create({
      data: {
        pairCode: 'DUAL01',
        status: 'PAIRED',
      },
    });

    // Create User 1: tfauzyy (husband)
    const user1 = await prisma.user.create({
      data: {
        email: 'tfauzyy@mail.com',
        name: 'tfauzyy',
        passwordHash,
        role: 'SUPERADMIN',
        coupleId: couple.id,
      },
    });

    await prisma.coupleUser.create({
      data: {
        coupleId: couple.id,
        userId: user1.id,
        role: 'HUSBAND',
      },
    });

    // Create User 2: amrhdla (wife)
    const user2 = await prisma.user.create({
      data: {
        email: 'amrhdla@mail.com',
        name: 'amrhdla',
        passwordHash,
        role: 'ADMIN',
        coupleId: couple.id,
      },
    });

    await prisma.coupleUser.create({
      data: {
        coupleId: couple.id,
        userId: user2.id,
        role: 'WIFE',
      },
    });

    return NextResponse.json({ 
      success: true,
      users: [
        { email: 'tfauzyy@mail.com', role: 'HUSBAND' },
        { email: 'amrhdla@mail.com', role: 'WIFE' }
      ],
      password: 'pdace30'
    });
  } catch (error) {
    console.error('Seed error:', error);
    return NextResponse.json({ error: 'Failed to seed' }, { status: 500 });
  }
}