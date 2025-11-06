import { UploadResult } from '../types/UploadResult';
import { TranslateResult } from '../types/TranslateResult';
import { UpdateResult } from '../types/UpdateResult';

export interface IFileProcessor {
    /**
     * Upload file to the server
     * @param filePath - Path to the file to upload
     * @returns Upload result with referenceId
     */
    uploadFile(filePath: string): Promise<UploadResult>;

    /**
     * Translate the uploaded file
     * @param referenceId - Reference ID from upload
     * @param targetLanguage - Target language code (e.g., 'hi' for Hindi)
     * @returns Translation result with translation JSON
     */
    translateFile(referenceId: string, targetLanguage: string): Promise<TranslateResult>;

    /**
     * Update file with translations
     * @param referenceId - Reference ID from upload
     * @param fileName - Original file name
     * @param language - Target language code
     * @param translationJson - Translation data
     * @returns Update result with download URL
     */
    updateFile(
        referenceId: string,
        fileName: string,
        language: string,
        translationJson: any
    ): Promise<UpdateResult>;

}