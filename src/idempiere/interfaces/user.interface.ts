import { IdempiereRecord } from './idempiere-response.interface';

/** AD_User */
export interface IdempiereUserRecord extends IdempiereRecord {
  Name: string;                 // nama login
  Value?: string;
  Description?: string | null;  // di data Anda berisi nama lengkap
  EMail?: string | null;
  Phone?: string | null;
  IsActive: boolean | string;
  Updated: string;
}

/** AD_User_Roles */
export interface IdempiereUserRoleRecord extends IdempiereRecord {
  AD_User_ID: { id: number };
  AD_Role_ID: { id: number; identifier?: string };
  AD_Client_ID?: { id: number };
  IsActive: boolean | string;
}

/** AD_Role_OrgAccess */
export interface IdempiereRoleOrgAccessRecord extends IdempiereRecord {
  AD_Role_ID: { id: number };
  AD_Org_ID: { id: number };
  IsActive: boolean | string;
}
