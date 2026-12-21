import { IdempiereRecord } from './idempiere-response.interface';

export interface IdempiereWarehouseRecord extends IdempiereRecord {
    id: number;
    Value: string;
    Name: string;
    AD_Org_ID: {
        id: number;
        identifier: string;
    };
    Description?: string;
    IsActive: boolean | string;
    IsInTransit?: boolean | string;
    IsDisallowNegativeInv?: boolean | string;
    Created: string;
    Updated: string;
}