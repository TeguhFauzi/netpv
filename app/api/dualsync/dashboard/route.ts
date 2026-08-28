import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';

// GET /api/dualsync/dashboard - Get partner status
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Get couple for current user
    const coupleUser = await prisma.coupleUser.findFirst({
      where: { userId: user.id },
      include: { couple: true }
    });

    if (!coupleUser) {
      return NextResponse.json({ error: 'No couple found' }, { status: 404 });
    }

    // Get partner info
    const partnerCoupleUser = await prisma.coupleUser.findFirst({
      where: {
        coupleId: coupleUser.coupleId,
        userId: { not: user.id }
      },
      include: {
        user: {
          select: { id: true, name: true }
        }
      }
    });

    // Get partner's connection log
    let partnerStatus = null;
    if (partnerCoupleUser) {
      partnerStatus = await prisma.connectionLog.findFirst({
        where: { userId: partnerCoupleUser.userId },
        orderBy: { createdAt: 'desc' }
      });
      
      if (partnerStatus) {
        // If offline for more than 5 minutes, mark as offline
        const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
        if (partnerStatus.lastSeen && partnerStatus.lastSeen < fiveMinutesAgo) {
          partnerStatus = { ...partnerStatus, isOnline: false };
        }
      }
    }

    return NextResponse.json({
      partnerStatus,
      partner: partnerCoupleUser ? {
        id: partnerCoupleUser.user.id,
        name: partnerCoupleUser.user.name,
        role: partnerCoupleUser.role
      } : null,
      myRole: coupleUser.role,
      myUserId: user.id,
      myName: user.name,
      coupleId: coupleUser.coupleId
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}