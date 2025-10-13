import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/database/client';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { user_identifier } = body;

    // Create a new chat session
    const result = await query(
      `INSERT INTO chat_sessions (user_identifier, started_at, last_activity_at)
       VALUES ($1, NOW(), NOW())
       RETURNING id, user_identifier, started_at`,
      [user_identifier || 'anonymous']
    );

    return NextResponse.json(result.rows[0]);
  } catch (error) {
    console.error('Error creating chat session:', error);
    return NextResponse.json(
      { error: 'Failed to create chat session' },
      { status: 500 }
    );
  }
}
