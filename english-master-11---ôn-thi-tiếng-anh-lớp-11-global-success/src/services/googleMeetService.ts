export interface GoogleMeetSpace {
  name: string;
  meetingUri: string;
  meetingCode: string;
  config?: {
    accessType?: string;
    entryPointAccess?: string;
  };
}

function handleMeetApiError(errData: unknown, status: number, fallbackMsg: string): Error {
  const errObj = errData as { error?: { message?: string } } | null;
  const apiMessage = String(errObj?.error?.message || '');
  if (status === 401 || apiMessage.toLowerCase().includes('invalid authentication credentials')) {
    return new Error(
      'Phiên kết nối Google Meet đã hết hạn. Vui lòng bấm "Kết nối Google Meet" để làm mới quyền truy cập.'
    );
  }
  if (status === 403 && apiMessage.toLowerCase().includes('meet')) {
    return new Error(
      'Google Meet API chưa được bật hoặc tài khoản chưa cấp quyền tạo phòng Meet. Bạn vẫn có thể dùng phòng Nghe Nói Hỏi Thăm trực tiếp ngay bên dưới!'
    );
  }
  return new Error(apiMessage || fallbackMsg);
}

export async function createGoogleMeetSpace(accessToken: string): Promise<GoogleMeetSpace> {
  const res = await fetch('https://meet.googleapis.com/v2/spaces', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({}),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw handleMeetApiError(err, res.status, 'Không thể tạo phòng Google Meet mới.');
  }

  const data = (await res.json()) as GoogleMeetSpace;
  return data;
}

export async function getGoogleMeetSpace(
  accessToken: string,
  spaceNameOrCode: string
): Promise<GoogleMeetSpace> {
  const normalized = spaceNameOrCode.startsWith('spaces/')
    ? spaceNameOrCode
    : `spaces/${spaceNameOrCode.trim()}`;

  const res = await fetch(`https://meet.googleapis.com/v2/${normalized}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw handleMeetApiError(err, res.status, 'Không thể đọc thông tin phòng Google Meet.');
  }

  return (await res.json()) as GoogleMeetSpace;
}
