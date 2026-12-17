import { IdempiereRecord } from './idempiere-response.interface';

export interface IdempiereCategoryRecord extends IdempiereRecord {
  id: number;
  Value: string;
  Name: string;
  Description?: string | null;
  IsActive: boolean | string;
  Created: string;
  Updated: string;
}

export interface IdempiereProductRecord extends IdempiereRecord {
  id: number;
  Value: string;
  Name: string;
  Description?: string | null;
  M_Product_Category_ID?: {
    id: number;
    identifier?: string;
  } | null;
  SKU?: string | null;
  IsActive: boolean | string;
  Discontinued?: boolean | string;
  IsFlushout?: boolean | string;
  IsBOM?: boolean | string;
  IsVerified?: boolean | string;
  Group1?: { id: string; identifier?: string }| null;
  Group2?: { id: string; identifier?: string } | string | null;
  Group3?: { id: string; identifier?: string } | string | null;
  Group4?: { id: string; identifier?: string } | string | null;
  Group5?: { id: string; identifier?: string } | string | null;
  Created: string;
  Updated: string;
}