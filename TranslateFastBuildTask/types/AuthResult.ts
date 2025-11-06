export interface AuthResult {
    success: boolean;
    accessToken?: string;
    refreshToken?: string;
    firstName?: string;
    lastName?: string;
    error?: string;
}