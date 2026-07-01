import { NextResponse, NextRequest } from 'next/server';
import { readConfig, callGetContact, cleanPhoneNumber } from '@/lib/getkontak';

export async function POST(request: NextRequest) {
  try {
    const { phoneNumber } = await request.json();
    
    // Read credentials from server configuration
    const config = readConfig();
    const token = config.token;
    const finalKey = config.finalKey;

    if (!phoneNumber) {
      return NextResponse.json({ success: false, error: 'Phone number is required.' }, { status: 400 });
    }
    if (!token || !finalKey) {
      return NextResponse.json({ 
        success: false, 
        error: 'Getcontact credentials are not configured. Please open the Admin Page to set them up.' 
      }, { status: 400 });
    }

    try {
      const detailUrl = 'https://pbssrv-centralevents.com/v2.8/number-detail';
      const searchUrl = 'https://pbssrv-centralevents.com/v2.8/search';

      // Execute parallel lookups for tags and profile
      const [detailResult, searchResult] = await Promise.allSettled([
        callGetContact(detailUrl, phoneNumber, 'profile', token, finalKey),
        callGetContact(searchUrl, phoneNumber, 'search', token, finalKey)
      ]);

      const data: any = {
        success: true,
        phoneNumber: cleanPhoneNumber(phoneNumber)
      };

      if (detailResult.status === 'fulfilled') {
        const detail = detailResult.value;
        const tags = detail.result && detail.result.tags 
          ? detail.result.tags.map((t: any) => t.tag)
          : [];
        data.tags = tags;
      } else {
        console.error('Tags fetch error:', detailResult.reason.message);
        data.tagsError = detailResult.reason.message;
      }

      if (searchResult.status === 'fulfilled') {
        const search = searchResult.value;
        data.profile = search.result && search.result.profile ? search.result.profile : null;
      } else {
        console.error('Profile fetch error:', searchResult.reason.message);
        data.profileError = searchResult.reason.message;
      }

      // Handle failure case if both endpoints failed
      if (detailResult.status === 'rejected' && searchResult.status === 'rejected') {
        return NextResponse.json({
          success: false,
          error: 'Failed to retrieve info. Check your token/key credentials or CAPTCHA status.',
        }, { status: 500 });
      }

      return NextResponse.json(data);
    } catch (error: any) {
      console.error('Search endpoint server error:', error.message);
      return NextResponse.json({ success: false, error: 'Server error processing lookup request.' }, { status: 500 });
    }
  } catch (error: any) {
    console.error('Error in search route handler:', error);
    return NextResponse.json({ success: false, error: 'Invalid search request payload.' }, { status: 400 });
  }
}
