import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';

async function getCurrentCoupleUser(email: string) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return { error: 'User not found', status: 404 as const };

  const coupleUser = await prisma.coupleUser.findFirst({
    where: { userId: user.id }
  });
  if (!coupleUser) return { error: 'No couple found', status: 404 as const };

  return { user, coupleUser };
}

// GET /api/dualsync/messages - Get chat history for the couple
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const ctx = await getCurrentCoupleUser(session.user.email);
    if ('error' in ctx) {
      return NextResponse.json({ error: ctx.error }, { status: ctx.status });
    }

    const { searchParams } = new URL(request.url);
    const since = searchParams.get('since');

    const messages = await prisma.message.findMany({
      where: {
        coupleId: ctx.coupleUser.coupleId,
        ...(since ? { createdAt: { gt: new Date(since) } } : {})
      },
      orderBy: { createdAt: 'asc' },
      take: 200,
      include: {
        sender: { select: { id: true, name: true } }
      }
    });

    return NextResponse.json(messages);
  } catch (error) {
    console.error('Messages GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST /api/dualsync/messages - Send a message
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const ctx = await getCurrentCoupleUser(session.user.email);
    if ('error' in ctx) {
      return NextResponse.json({ error: ctx.error }, { status: ctx.status });
    }

    const { content } = await request.json();
    if (!content || typeof content !== 'string' || !content.trim()) {
      return NextResponse.json({ error: 'Message content required' }, { status: 400 });
    }

    const message = await prisma.message.create({
      data: {
        coupleId: ctx.coupleUser.coupleId,
        senderId: ctx.user.id,
        content: content.trim().slice(0, 2000)
      },
      include: {
        sender: { select: { id: true, name: true } }
      }
    });

    return NextResponse.json(message);
  } catch (error) {
    console.error('Messages POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
