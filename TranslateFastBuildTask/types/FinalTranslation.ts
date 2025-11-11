export interface FileTranslationResult {
    filePath: string;
    fileName: string;
    success: boolean;
    error?: string;
    downloadUrl?: string;
    outputPath?: string;
}