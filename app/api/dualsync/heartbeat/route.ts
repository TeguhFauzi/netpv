import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';

// POST /api/dualsync/heartbeat - Update location/status
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { latitude, longitude, trackingType, ipAddress, ispName, city, region } = await request.json();

    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Create or update connection log - check if exists first
    const existingLog = await prisma.connectionLog.findFirst({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' }
    });

    let connectionLog;
    if (existingLog) {
      connectionLog = await prisma.connectionLog.update({
        where: { id: existingLog.id },
        data: {
          latitude: latitude || null,
          longitude: longitude || null,
          trackingType: trackingType || 'PROVIDER',
          ipAddress: ipAddress || null,
          ispName: ispName || null,
          city: city || null,
          region: region || null,
          isOnline: true,
          lastSeen: new Date()
        }
      });
    } else {
      connectionLog = await prisma.connectionLog.create({
        data: {
          userId: user.id,
          latitude: latitude || null,
          longitude: longitude || null,
          trackingType: trackingType || 'PROVIDER',
          ipAddress: ipAddress || null,
          ispName: ispName || null,
          city: city || null,
          region: region || null,
          isOnline: true,
          lastSeen: new Date()
        }
      });
    }

    return NextResponse.json(connectionLog);
  } catch (error) {
    console.error('Heartbeat error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// GET /api/dualsync/heartbeat - Get current status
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

    const connectionLog = await prisma.connectionLog.findFirst({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' }
    });

    return NextResponse.json(connectionLog);
  } catch (error) {
    console.error('Heartbeat GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}