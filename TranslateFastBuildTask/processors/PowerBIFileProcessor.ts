import axios from 'axios';
import * as fs from 'fs';
import * as path from 'path';
import FormData = require('form-data');
import { IFileProcessor } from '../interfaces/IFileProcessor';
import { URLFactory } from '../factories/URLFactory';
import { FileType } from '../types/FileType';
import { UploadResult } from '../types/UploadResult';
import { TranslateResult } from '../types/TranslateResult';
import { UpdateResult } from '../types/UpdateResult';

export class PowerBIFileProcessor implements IFileProcessor {
    private accessToken: string;

    constructor(accessToken: string) {
        this.accessToken = accessToken;
    }

    private getHeaders() {
        return {
            'Authorization': `Bearer ${this.accessToken}`
        };
    }

    async uploadFile(filePath: string): Promise<UploadResult> {
        try {
            const uploadUrl = URLFactory.getUploadUrl(FileType.PowerBI);
            const fileName = path.basename(filePath);

            const formData = new FormData();
            formData.append('file', fs.createReadStream(filePath), fileName);

            const response = await axios.post(uploadUrl, formData, {
                headers: {
                    ...this.getHeaders(),
                    ...formData.getHeaders()
                },
                maxContentLength: Infinity,
                maxBodyLength: Infinity
            });

            if (response.data && response.data.referenceId) {
                return {
                    success: true,
                    referenceId: response.data.referenceId,
                    fileName: response.data.fileName || fileName,
                    adlsPath: response.data.adlsPath,
                    message: response.data.message
                };
            }

            return {
                success: false,
                message: 'Invalid response from upload API'
            };

        } catch (error: any) {
            console.error('Upload error:', error.message);
            return {
                success: false,
                message: error.response?.data?.message || error.message
            };
        }
    }

    async translateFile(referenceId: string, targetLanguage: string): Promise<TranslateResult> {
        try {
            const translateUrl = URLFactory.getTranslateUrl(FileType.PowerBI);
            console.log(`Translating file at URL: ${translateUrl} for ReferenceID: ${referenceId} to Language: ${targetLanguage}`);
            console.log(referenceId, targetLanguage, this.getHeaders());
            const formData = new FormData();
            formData.append('ReferenceId', referenceId);
            formData.append('TargetLanguages', targetLanguage);
            const response = await axios.post(
                translateUrl,
                formData,
                {
                    headers: {
                        ...this.getHeaders(),
                        ...formData.getHeaders()
                    }
                }
            );
            
            console.log('Translation response:', response.data);
            if (response.data) {
                return {
                    success: true,
                    referenceId: response.data.referenceId,
                    totalTexts: response.data.totalTexts,
                    languages: response.data.languages,
                    translationJson: response.data.excelJson,
                    message: response.data.message
                };
            }

            return {
                success: false,
                message: 'Invalid response from translate API'
            };

        } catch (error: any) {
            console.error('Translation error:', error.message);
            return {
                success: false,
                message: error.response?.data?.message || error.message
            };
        }
    }

    async updateFile(
        referenceId: string,
        fileName: string,
        language: string,
        translationJson: any
    ): Promise<UpdateResult> {
        try {
            const updateUrl = URLFactory.getUpdateUrl(FileType.PowerBI);
            const formData = new FormData();
            formData.append('ReferenceId', referenceId);
            formData.append('FileName', fileName.split('.')[0]);
            formData.append('Language', language);
            formData.append('TranslationJson', translationJson);
            console.log(`Updating file at URL: ${updateUrl} for file name: ${fileName} with ReferenceID: ${referenceId} and Language: ${language}`);
            const response = await axios.post(
                updateUrl,
                formData,
                {
                    headers: {
                        ...this.getHeaders(),
                        ...formData.getHeaders()
                    }
                }
            );
            console.log('Update response:', response.data);
            if (response.data) {
                return {
                    success: true,
                    referenceId: response.data.referenceId,
                    fileName: response.data.fileName,
                    downloadUrl: response.data.downloadUrl,
                    updatedPages: response.data.updatedPages,
                    updatedVisualCount: response.data.updatedVisualCount,
                    message: response.data.message
                };
            }

            return {
                success: false,
                message: 'Invalid response from update API'
            };

        } catch (error: any) {
            console.error('Update error:', error.message);
            return {
                success: false,
                message: error.response?.data?.message || error.message
            };
        }
    }

}