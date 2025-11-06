import { IFileProcessor } from '../interfaces/IFileProcessor';
import { PowerBIFileProcessor } from '../processors/PowerBIFileProcessor';
import { PowerAppsFileProcessor } from '../processors/PowerAppsFileProcessor';
import { FileType } from '../types/FileType';
import * as path from 'path';

export class FileProcessorFactory {
    /**
     * Create appropriate file processor based on file type
     * @param fileType - Type of file (PowerBI or PowerApps)
     * @param accessToken - Authentication token
     * @returns File processor instance
     */
    static createProcessor(filePath: string, accessToken: string): IFileProcessor {
        const fileExtension = path.extname(filePath).toLowerCase();
        const fileType = fileExtension === '.pbix' ? FileType.PowerBI : FileType.PowerApps;

        console.log(`Processing ${fileType} file...`);
        switch (fileType) {
            case FileType.PowerBI:
                return new PowerBIFileProcessor(accessToken);
            case FileType.PowerApps:
                return new PowerAppsFileProcessor(accessToken);
            default:
                throw new Error(`Unsupported file type: ${fileType}`);
        }
    }
}