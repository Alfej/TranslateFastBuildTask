export interface UpdateResult {
    success: boolean;
    referenceId?: string;
    fileName?: string;
    downloadUrl?: string;
    updatedPages?: number;
    updatedVisualCount?: number;
    message?: string;
}