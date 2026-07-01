import { NextResponse, NextRequest } from 'next/server';
import { sessions } from '@/lib/getkontak';

export async function POST(request: NextRequest) {
  try {
    const sessionToken = request.cookies.get('admin_session')?.value;
    if (sessionToken) {
      sessions.delete(sessionToken);
    }
    
    const response = NextResponse.json({ success: true, message: 'Logged out successfully.' });
    
    // Clear cookie
    response.cookies.set('admin_session', '', {
      httpOnly: true,
      path: '/',
      sameSite: 'lax',
      maxAge: 0
    });
    
    return response;
  } catch (error: any) {
    console.error('Error in logout API:', error);
    return NextResponse.json({ success: false, error: 'Server error during logout.' }, { status: 500 });
  }
}
