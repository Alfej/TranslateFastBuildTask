export interface UploadResult {
    success: boolean;
    referenceId?: string;
    fileName?: string;
    adlsPath?: string;
    message?: string;
}