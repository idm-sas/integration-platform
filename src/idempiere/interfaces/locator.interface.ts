import { IdempiereRecord } from './idempiere-response.interface';

export interface IdempiereLocatorRecord extends IdempiereRecord {
    id: number;
    Value: string;
    M_Warehouse_ID: {
        id: number;
        identifier: string;
    };
    X?: string;
    Y?: string;
    Z?: string;
    PriorityNo?: number;
    IsActive: boolean | string;
    IsDefault: boolean | string;
    Created: string;
    Updated: string;
}