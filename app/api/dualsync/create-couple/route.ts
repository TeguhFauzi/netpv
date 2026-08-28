import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';
import { randomBytes } from 'node:crypto';

// POST /api/dualsync/create-couple - Create pair code for first user
export async function POST() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { accounts: true }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Check if user already has a couple
    const existingCoupleUser = await prisma.coupleUser.findFirst({
      where: { userId: user.id }
    });

    if (existingCoupleUser) {
      return NextResponse.json({ error: 'You already have a couple' }, { status: 400 });
    }

    // Generate unique 6-char pair code
    const pairCode = randomBytes(3).toString('hex').toUpperCase();

    // Create couple
    const couple = await prisma.couple.create({
      data: {
        pairCode,
        status: 'PENDING'
      }
    });

    // Link user as HUSBAND (first user)
    await prisma.coupleUser.create({
      data: {
        coupleId: couple.id,
        userId: user.id,
        role: 'HUSBAND'
      }
    });

    return NextResponse.json({ pairCode, coupleId: couple.id });
  } catch (error) {
    console.error('Create couple error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}