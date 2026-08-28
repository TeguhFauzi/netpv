import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';

// POST /api/dualsync/join-couple - Join existing couple via pair code
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { pairCode } = await request.json();
    if (!pairCode) {
      return NextResponse.json({ error: 'Pair code required' }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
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

    // Find couple by pair code
    const couple = await prisma.couple.findUnique({
      where: { pairCode: pairCode.toUpperCase() }
    });

    if (!couple) {
      return NextResponse.json({ error: 'Invalid pair code' }, { status: 404 });
    }

    if (couple.status === 'PAIRED') {
      return NextResponse.json({ error: 'This couple is already full' }, { status: 400 });
    }

    // Count existing users
    const userCount = await prisma.coupleUser.count({
      where: { coupleId: couple.id }
    });

    if (userCount >= 2) {
      return NextResponse.json({ error: 'Couple is already full' }, { status: 400 });
    }

    // Link user as WIFE (second user)
    await prisma.coupleUser.create({
      data: {
        coupleId: couple.id,
        userId: user.id,
        role: 'WIFE'
      }
    });

    // Update couple status to PAIRED
    await prisma.couple.update({
      where: { id: couple.id },
      data: { status: 'PAIRED' }
    });

    return NextResponse.json({ success: true, coupleId: couple.id });
  } catch (error) {
    console.error('Join couple error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}