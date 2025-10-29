import { NextRequest, NextResponse } from 'next/server';

/**
 * Extension Authentication Endpoint
 * POST /api/extension/auth
 *
 * Validates extension API key
 */

// For now, use environment variable for API key
// In production, store API keys in database with expiration
const VALID_API_KEY = process.env.EXTENSION_API_KEY || 'dev-extension-key-12345';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { apiKey } = body;

    if (!apiKey) {
      return NextResponse.json(
        { success: false, error: 'API key is required' },
        { status: 400 }
      );
    }

    // Validate API key
    if (apiKey !== VALID_API_KEY) {
      return NextResponse.json(
        { success: false, error: 'Invalid API key' },
        { status: 401 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Authentication successful',
      data: {
        authenticated: true,
        permissions: ['read', 'write'],
      },
    });
  } catch (error) {
    console.error('[Extension Auth] Error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Authentication failed',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

/**
 * GET /api/extension/auth
 * Health check endpoint
 */
export async function GET() {
  return NextResponse.json({
    success: true,
    message: 'Extension API is running',
    version: '1.0.0',
  });
}
