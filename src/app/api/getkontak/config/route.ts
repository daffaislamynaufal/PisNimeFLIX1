import { NextResponse, NextRequest } from 'next/server';
import { readConfig, writeConfig, checkAuth } from '@/lib/getkontak';

export async function GET(request: NextRequest) {
  try {
    if (!checkAuth(request.cookies)) {
      return NextResponse.json({ success: false, error: 'Unauthorized. Please login first.' }, { status: 401 });
    }
    
    const config = readConfig();
    return NextResponse.json({
      success: true,
      token: config.token,
      finalKey: config.finalKey
    });
  } catch (error: any) {
    console.error('Error in config GET API:', error);
    return NextResponse.json({ success: false, error: 'Server error retrieving configuration.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!checkAuth(request.cookies)) {
      return NextResponse.json({ success: false, error: 'Unauthorized. Please login first.' }, { status: 401 });
    }
    
    const { token, finalKey } = await request.json();
    if (!token || !finalKey) {
      return NextResponse.json({ success: false, error: 'Token and Final Key are required.' }, { status: 400 });
    }

    const currentConfig = readConfig();
    const success = writeConfig({
      ...currentConfig,
      token: token.trim(),
      finalKey: finalKey.trim()
    });

    if (success) {
      return NextResponse.json({ success: true, message: 'Configuration saved successfully.' });
    } else {
      return NextResponse.json({ success: false, error: 'Failed to write configuration to file.' }, { status: 500 });
    }
  } catch (error: any) {
    console.error('Error in config POST API:', error);
    return NextResponse.json({ success: false, error: 'Server error saving configuration.' }, { status: 500 });
  }
}
