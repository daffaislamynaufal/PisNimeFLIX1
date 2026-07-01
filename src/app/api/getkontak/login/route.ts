import { NextResponse, NextRequest } from 'next/server';
import crypto from 'crypto';
import { readConfig, sessions } from '@/lib/getkontak';

export async function POST(request: NextRequest) {
  try {
    const { username, password } = await request.json();
    const config = readConfig();
    
    const correctUsername = config.adminUsername || 'admin';
    const correctPassword = config.adminPassword || 'admin123';

    if (username === correctUsername && password === correctPassword) {
      const sessionToken = crypto.randomBytes(32).toString('hex');
      
      // Cache session with 30 minutes expiry
      sessions.set(sessionToken, Date.now() + 30 * 60 * 1000);
      
      const response = NextResponse.json({ success: true, message: 'Logged in successfully.' });
      
      // Set HttpOnly session cookie
      response.cookies.set('admin_session', sessionToken, {
        httpOnly: true,
        path: '/',
        sameSite: 'lax',
        maxAge: 1800
      });
      
      return response;
    }

    return NextResponse.json(
      { success: false, error: 'Invalid username or password.' },
      { status: 401 }
    );
  } catch (error: any) {
    console.error('Error in login API:', error);
    return NextResponse.json({ success: false, error: 'Server error during login.' }, { status: 500 });
  }
}
