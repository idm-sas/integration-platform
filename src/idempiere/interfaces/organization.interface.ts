import { IdempiereRecord } from './idempiere-response.interface';

/** AD_Org */
export interface IdempiereOrganizationRecord extends IdempiereRecord {
    id: number;
    AD_Org_ID: number;
    Value: string;
    Name?: string;
    Description?: string | null;
    IsActive: boolean;
    IsSummary: boolean;
    IsOrgTrxDim: boolean;
    Updated: string;
}