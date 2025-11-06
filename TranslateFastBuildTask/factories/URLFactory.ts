import { FileType } from '../types/FileType';

export class URLFactory {
    private static readonly BASE_URL = 'https://translatefastbackend.azurewebsites.net/api';

    static getBaseUrl(): string {
        return this.BASE_URL;
    }

    static getLoginUrl(): string {
        return `${this.BASE_URL}/Authentication/login`;
    }

    static getUploadUrl(fileType: FileType): string {
        switch (fileType) {
            case FileType.PowerBI:
                return `${this.BASE_URL}/PowerBI/upload-pbix`;
            case FileType.PowerApps:
                return `${this.BASE_URL}/PowerApps/upload-msapp`;
            default:
                throw new Error(`Unsupported file type: ${fileType}`);
        }
    }

    static getTranslateUrl(fileType: FileType): string {
        switch (fileType) {
            case FileType.PowerBI:
                return `${this.BASE_URL}/PowerBI/translate-pbix`;
            case FileType.PowerApps:
                return `${this.BASE_URL}/PowerApps/translate-msapp`;
            default:
                throw new Error(`Unsupported file type: ${fileType}`);
        }
    }

    static getUpdateUrl(fileType: FileType): string {
        switch (fileType) {
            case FileType.PowerBI:
                return `${this.BASE_URL}/PowerBI/update-pbix`;
            case FileType.PowerApps:
                return `${this.BASE_URL}/PowerApps/update-msapp`;
            default:
                throw new Error(`Unsupported file type: ${fileType}`);
        }
    }
}