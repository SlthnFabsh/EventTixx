export type GateEvent = {
  id: string;
  title: string;
  slug: string;
  venueName: string;
  startAt: string;
  endAt: string | null;
  status: 'PUBLISHED' | 'ONGOING';
};

export type GateStats = {
  totalTickets: number;
  checkedIn: number;
  remaining: number;
};

export type ScanResultCode =
  | 'VALID'
  | 'ALREADY_USED'
  | 'INVALID'
  | 'WRONG_EVENT'
  | 'CANCELLED';

export type ScanResult = {
  result: ScanResultCode;
  ticketCode?: string;
  categoryName?: string;
  holderName?: string;
  usedAt?: string;
  previousOfficer?: string | null;
};

export type ScanTicketPayload = {
  eventId: string;
  qrToken: string;
  deviceInfo?: string;
};

export type ScanManualPayload = {
  eventId: string;
  ticketCode: string;
  deviceInfo?: string;
};
