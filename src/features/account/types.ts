export interface PasskeyItem {
  id: string;
  name: string;
  deviceType: string;
  backedUp: boolean;
  lastUsedAt: string | null;
  createdAt: string;
}

export interface AccountSecurityOverview {
  totpEnabled: boolean;
  totpEnabledAt: string | null;
  remainingRecoveryCodes: number;
  passkeys: PasskeyItem[];
  activeSessionCount: number;
}

export interface TotpSetupPayload {
  qrCodeDataUrl: string;
  manualSecret: string;
  issuer: string;
  accountName: string;
}

export interface MfaChallengeInfo {
  mfaRequired: true;
  methods: {
    totp: boolean;
    passkey: boolean;
  };
  userHint: {
    fullName: string;
    username: string;
  };
}
