export interface UserMeta {
    userId: number;
    email: string;
    role: string;
    theme: string;
    language: string;
    storeId?: number;
}

export interface DtoAuthResponse {
    requiresTwoFactor: boolean;
    twoFactorPendingToken?: string;
}

export interface DtoTwoFactorSetupResponse {
    qrImageUrl: string;
    secret: string;
}

export interface DtoTwoFactorStatusResponse {
    enabled: boolean;
    recoveryCodesLeft: number;
}

export interface DtoRecoveryCodesResponse {
    recoveryCodes: string[];
}
