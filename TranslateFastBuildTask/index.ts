import tl = require('azure-pipelines-task-lib');
import { AuthService } from './services/AuthService';
import { FileProcessorFactory } from './factories/FileProcessorFactory';
import { FileType } from './types/FileType';
import * as fs from 'fs';
import * as path from 'path';
import axios from 'axios';
import { LanguageHelper } from './helper/language';

async function run() {
    try {
        // Get input parameters
        const powerBIFilePath: string | undefined = tl.getInput('PowerBIFile', true);
        const targetLanguage: string | undefined = tl.getInput('TargetLanguage', true);
        const email: string | undefined = tl.getInput('Email', true);
        const password: string | undefined = tl.getInput('Password', true);
        let targetLanguageCode: string = '';

        // Validate inputs - this ensures TypeScript knows these are strings after this point
        if (!powerBIFilePath) {
            tl.setResult(tl.TaskResult.Failed, 'PowerBIFile parameter is required');
            return;
        }
        if (!targetLanguage) {
            tl.setResult(tl.TaskResult.Failed, 'TargetLanguage parameter is required');
            return;
        }
        if (!email) {
            tl.setResult(tl.TaskResult.Failed, 'Email parameter is required');
            return;
        }
        if (!password) {
            tl.setResult(tl.TaskResult.Failed, 'Password parameter is required');
            return;
        }

        // Validate file exists
        if (!fs.existsSync(powerBIFilePath)) {
            tl.setResult(tl.TaskResult.Failed, `File not found: ${powerBIFilePath}`);
            return;
        }
        
        if (!LanguageHelper.getLanguageCode(targetLanguage)) {
            console.log(`Target language code not found for language: ${targetLanguage}`);
            tl.setResult(tl.TaskResult.Failed, `Unsupported target language: ${targetLanguage}`);
            return;
        }
        else {
            targetLanguageCode = LanguageHelper.getLanguageCode(targetLanguage);
            console.log(`Target language code found`);
            console.log(`language entered: ${targetLanguage}, language code: ${targetLanguageCode}`);

        }
        
        console.log('Starting TranslateFast build task...');
        console.log(`Target Language: ${targetLanguageCode}`);
        console.log(`PowerBI File: ${powerBIFilePath}`);

        // Step 1: Authenticate
        console.log('Authenticating user...');
        const authService = new AuthService();
        const authResult = await authService.login(email, password);
        
        if (!authResult.success || !authResult.accessToken) {
            tl.setResult(tl.TaskResult.Failed, `Authentication failed: ${authResult.error || 'Unknown error'}`);
            return;
        }

        console.log(`Authentication successful. Welcome ${authResult.firstName} ${authResult.lastName}`);

        const fileProcessor = FileProcessorFactory.createProcessor(powerBIFilePath, authResult.accessToken);

        // Step 4: Upload file
        console.log('Uploading file...');
        const uploadResult = await fileProcessor.uploadFile(powerBIFilePath);
        
        if (!uploadResult.success || !uploadResult.referenceId) {
            tl.setResult(tl.TaskResult.Failed, `File upload failed: ${uploadResult.message || 'Unknown error'}`);
            return;
        }

        console.log(`File uploaded successfully. Reference ID: ${uploadResult.referenceId}`);

        // Step 5: Translate file
        console.log('Translating file...');
        const translateResult = await fileProcessor.translateFile(
            uploadResult.referenceId,
            targetLanguageCode
        );

        if (!translateResult.success) {
            tl.setResult(tl.TaskResult.Failed, `Translation failed: ${translateResult.message || 'Unknown error'}`);
            return;
        }

        console.log(`Translation completed. Total texts: ${translateResult.totalTexts || 0}`);

        // Step 7: Update file with translations
        console.log('Updating file with translations...');
        const updateResult = await fileProcessor.updateFile(
            uploadResult.referenceId,
            uploadResult.fileName || path.basename(powerBIFilePath),
            targetLanguageCode,
            translateResult.translationJson
        );

        if (!updateResult.success) {
            tl.setResult(tl.TaskResult.Failed, `File update failed: ${updateResult.message || 'Unknown error'}`);
            return;
        }

        console.log(`File updated successfully!`);
        console.log(`Updated Pages: ${updateResult.updatedPages || 0}`);
        console.log(`Updated Visuals: ${updateResult.updatedVisualCount || 0}`);
        console.log(`Download URL: ${updateResult.downloadUrl || 'N/A'}`);

        // Step 8: Download the translated file
        if (updateResult.downloadUrl) {
            console.log('Downloading translated file...');
            
            try {
                // Create output directory in the build artifacts staging directory
                const outputDir = path.join(tl.getVariable('Build.ArtifactStagingDirectory') || '.', 'TranslatedFiles');
                if (!fs.existsSync(outputDir)) {
                    fs.mkdirSync(outputDir, { recursive: true });
                }

                // Generate output filename with language suffix
                const originalFileName = path.basename(powerBIFilePath, path.extname(powerBIFilePath));
                const fileExtension = path.extname(powerBIFilePath);
                const outputFileName = `${originalFileName}_${targetLanguage}${fileExtension}`;
                const outputFilePath = path.join(outputDir, outputFileName);

                // Download file
                const response = await axios.get(updateResult.downloadUrl, {
                    responseType: 'arraybuffer'
                });

                // Save file
                fs.writeFileSync(outputFilePath, response.data);
                console.log(`Translated file saved to: ${outputFilePath}`);

                // Set output variables
                tl.setVariable('TranslatedFilePath', outputFilePath);
                tl.setVariable('TranslatedFileName', outputFileName);
                tl.setVariable('TranslatedFileUrl', updateResult.downloadUrl);
            } catch (downloadError: any) {
                console.warn(`Failed to download file: ${downloadError.message}`);
                console.log('The download URL is still available in TranslatedFileUrl variable');
            }
        }

        // Set reference ID output variable
        if (uploadResult.referenceId) {
            tl.setVariable('ReferenceId', uploadResult.referenceId);
        }

        tl.setResult(tl.TaskResult.Succeeded, 'Translation completed successfully');

    } catch (err: any) {
        const errorMessage = err?.message || 'An unknown error occurred';
        console.error('Task failed with error:', errorMessage);
        tl.setResult(tl.TaskResult.Failed, errorMessage);
    }
}

run();