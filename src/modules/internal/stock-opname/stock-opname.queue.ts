export const STOCK_OPNAME_QUEUE = 'stock-opname-recheck';
export const RECHECK_OPNAME_JOB = 'recheck-opname-header';

export interface RecheckOpnameJobPayload {
  opnameHeaderId: string;
  userId?: number | null;
}