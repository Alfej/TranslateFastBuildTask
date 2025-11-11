import tl = require('azure-pipelines-task-lib');
import { AuthService } from './services/AuthService';
import { FileProcessorFactory } from './factories/FileProcessorFactory';
import { FileTranslationResult } from './types/FinalTranslation';
import * as fs from 'fs';
import * as path from 'path';
import axios from 'axios';
import { LanguageHelper } from './helper/language';

/**
 * Recursively get all files with specified extensions from a folder and its subfolders
 */
function getAllFilesRecursively(folderPath: string, extensions: string[]): string[] {
    let results: string[] = [];

    try {
        if (!fs.existsSync(folderPath)) {
            throw new Error(`Folder not found: ${folderPath}`);
        }

        const items = fs.readdirSync(folderPath);

        for (const item of items) {
            const fullPath = path.join(folderPath, item);
            const stats = fs.statSync(fullPath);

            if (stats.isDirectory()) {
                // Recursively search subdirectories
                const subFiles = getAllFilesRecursively(fullPath, extensions);
                results = results.concat(subFiles);
            } else if (stats.isFile()) {
                // Check if file has one of the target extensions
                if (extensions.some(ext => item.toLowerCase().endsWith(ext.toLowerCase()))) {
                    results.push(fullPath);
                }
            }
        }

        return results;
    } catch (error: any) {
        throw new Error(`Error reading folder: ${error.message}`);
    }
}

/**
 * Get files changed in the pull request
 */
async function getChangedFilesInPR(extensions: string[]): Promise<string[]> {
    try {
        const sourceDirectory = tl.getVariable('Build.SourcesDirectory');
        const prSourceBranch = tl.getVariable('System.PullRequest.SourceBranch');
        const prTargetBranch = tl.getVariable('System.PullRequest.TargetBranch');

        console.log(`Source Branch: ${prSourceBranch}`);
        console.log(`Target Branch: ${prTargetBranch}`);

        // For now, we'll scan the entire source directory
        // You can enhance this to use git diff to get only changed files
        if (!sourceDirectory) {
            throw new Error('Build.SourcesDirectory is not set');
        }

        return getAllFilesRecursively(sourceDirectory, extensions);
    } catch (error: any) {
        throw new Error(`Error getting PR files: ${error.message}`);
    }
}

/**
 * Build the full folder path based on Azure DevOps variables
 */
function buildFolderPath(relativeFolderPath?: string): string {
    const sourceDirectory = tl.getVariable('Build.SourcesDirectory');
    if (!sourceDirectory) {
        throw new Error('Build.SourcesDirectory is not set');
    }

    let fullPath: string;

    if (relativeFolderPath) {
        // Build path: (Build.SourcesDirectory)/path-to-relative-folder
        // Don't include branch name - sourceDirectory already points to checked out code
        fullPath = path.join(sourceDirectory, relativeFolderPath);
    } else {
        // No relative path provided, use entire source directory
        fullPath = sourceDirectory;
    }

    return fullPath;
}

/**
 * Translate a single file and save to its original location with language suffix
 */
async function translateSingleFile(
    filePath: string,
    targetLanguageCode: string,
    accessToken: string,
    targetLanguage: string
): Promise<FileTranslationResult> {
    const fileName = path.basename(filePath);
    const fileDirectory = path.dirname(filePath);
    
    try {
        console.log(`\n${'='.repeat(70)}`);
        console.log(`Processing: ${filePath}`);
        console.log('='.repeat(70));

        // Validate file exists
        if (!fs.existsSync(filePath)) {
            throw new Error(`File not found: ${filePath}`);
        }

        const fileProcessor = FileProcessorFactory.createProcessor(filePath, accessToken);

        // Upload file
        console.log('  [1/4] Uploading file...');
        const uploadResult = await fileProcessor.uploadFile(filePath);
        
        if (!uploadResult.success || !uploadResult.referenceId) {
            throw new Error(`File upload failed: ${uploadResult.message || 'Unknown error'}`);
        }

        console.log(`  ✓ File uploaded. Reference ID: ${uploadResult.referenceId}`);

        // Translate file
        console.log('  [2/4] Translating file...');
        const translateResult = await fileProcessor.translateFile(
            uploadResult.referenceId,
            targetLanguageCode
        );

        if (!translateResult.success) {
            throw new Error(`Translation failed: ${translateResult.message || 'Unknown error'}`);
        }

        console.log(`  ✓ Translation completed. Total texts: ${translateResult.totalTexts || 0}`);

        // Update file with translations
        console.log('  [3/4] Updating file with translations...');
        const updateResult = await fileProcessor.updateFile(
            uploadResult.referenceId,
            uploadResult.fileName || fileName,
            targetLanguageCode,
            translateResult.translationJson
        );

        if (!updateResult.success) {
            throw new Error(`File update failed: ${updateResult.message || 'Unknown error'}`);
        }

        console.log(`  ✓ File updated successfully!`);
        console.log(`     - Updated Pages: ${updateResult.updatedPages || 0}`);
        console.log(`     - Updated Visuals: ${updateResult.updatedVisualCount || 0}`);

        // Download the translated file to the same directory
        let outputFilePath: string | undefined;
        if (updateResult.downloadUrl) {
            console.log('  [4/4] Downloading translated file...');
            
            try {
                // Generate output filename with language suffix in the same directory
                const originalFileName = path.basename(filePath, path.extname(filePath));
                const fileExtension = path.extname(filePath);
                const outputFileName = `${originalFileName}_${targetLanguage}${fileExtension}`;
                outputFilePath = path.join(fileDirectory, outputFileName);

                // Download file
                const response = await axios.get(updateResult.downloadUrl, {
                    responseType: 'arraybuffer',
                    timeout: 300000 // 5 minutes timeout
                });

                // Save file in the same directory as original
                fs.writeFileSync(outputFilePath, response.data);
                console.log(`  ✓ Translated file saved to: ${outputFilePath}`);
            } catch (downloadError: any) {
                console.warn(`  ⚠ Failed to download file: ${downloadError.message}`);
                console.log(`  Download URL: ${updateResult.downloadUrl}`);
            }
        }

        return {
            filePath,
            fileName,
            success: true,
            downloadUrl: updateResult.downloadUrl,
            outputPath: outputFilePath
        };

    } catch (error: any) {
        console.error(`  ✗ Failed to translate ${fileName}: ${error.message}`);
        return {
            filePath,
            fileName,
            success: false,
            error: error.message
        };
    }
}

async function run() {
    try {
        // Get input parameters
        const relativeFolderPath: string | undefined = tl.getInput('relativeFolderPath', false);
        const targetLanguage: string | undefined = tl.getInput('TargetLanguage', true);
        const email: string | undefined = tl.getInput('Email', true);
        const password: string | undefined = tl.getInput('Password', true);
        const fileExtensions: string | undefined = '.pbix,.msapp';
        
        let targetLanguageCode: string = '';

        // Validate inputs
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

        // Get language code
        targetLanguageCode = LanguageHelper.getLanguageCode(targetLanguage);
        if (!targetLanguageCode) {
            console.log(`Target language code not found for language: ${targetLanguage}`);
            tl.setResult(tl.TaskResult.Failed, `Unsupported target language: ${targetLanguage}`);
            return;
        }

        console.log('='.repeat(70));
        console.log('TranslateFast Build Task - Folder Translation');
        console.log('='.repeat(70));
        console.log(`Target Language: ${targetLanguage} (${targetLanguageCode})`);
        console.log(`File Extensions: ${fileExtensions}`);

        // Get Azure DevOps variables
        const sourceDirectory = tl.getVariable('Build.SourcesDirectory');
        const sourceBranch = tl.getVariable('System.PullRequest.SourceBranch');
        const buildReason = tl.getVariable('Build.Reason');
        
        console.log(`Build Reason: ${buildReason}`);
        console.log(`Source Directory: ${sourceDirectory}`);
        console.log(`Source Branch: ${sourceBranch || 'N/A'}`);

        if (relativeFolderPath) {
            console.log(`Relative Folder Path: ${relativeFolderPath}`);
        } else {
            console.log(`Relative Folder Path: Not provided (scanning entire repository)`);
        }

        // Build full folder path
        const fullFolderPath = buildFolderPath(relativeFolderPath);
        console.log(`Full Folder Path: ${fullFolderPath}`);
        console.log('='.repeat(70));

        // Get files to translate (recursively)
        const extensions = fileExtensions.split(',').map(ext => ext.trim());
        let filesToTranslate: string[] = [];

        if (relativeFolderPath) {
            // Scan specific folder recursively
            console.log(`\nScanning folder recursively for files...`);
            filesToTranslate = getAllFilesRecursively(fullFolderPath, extensions);
        } else {
            // Scan entire source directory or PR files
            if (buildReason === 'PullRequest') {
                console.log(`\nScanning all files in pull request...`);
                filesToTranslate = await getChangedFilesInPR(extensions);
            } else {
                console.log(`\nScanning entire source directory recursively...`);
                filesToTranslate = getAllFilesRecursively(fullFolderPath, extensions);
            }
        }

        if (filesToTranslate.length === 0) {
            console.log(`\n⚠ No files found with extensions ${extensions.join(', ')}`);
            tl.setResult(tl.TaskResult.Succeeded, 'No files to translate');
            return;
        }

        console.log(`\nFound ${filesToTranslate.length} file(s) to translate:`);
        filesToTranslate.forEach((file, index) => {
            const relativePath = path.relative(sourceDirectory || '', file);
            console.log(`  ${index + 1}. ${relativePath}`);
        });
        console.log('');

        // Step 1: Authenticate
        console.log('Authenticating user...');
        const authService = new AuthService();
        const authResult = await authService.login(email, password);
        
        if (!authResult.success || !authResult.accessToken) {
            tl.setResult(tl.TaskResult.Failed, `Authentication failed: ${authResult.error || 'Unknown error'}`);
            return;
        }

        console.log(`✓ Authentication successful. Welcome ${authResult.firstName} ${authResult.lastName}\n`);

        // Step 2: Translate each file
        const results: FileTranslationResult[] = [];
        let successCount = 0;
        let failCount = 0;

        for (let i = 0; i < filesToTranslate.length; i++) {
            const file = filesToTranslate[i];
            console.log(`\n[${i + 1}/${filesToTranslate.length}] Starting translation...`);
            
            const result = await translateSingleFile(
                file,
                targetLanguageCode,
                authResult.accessToken,
                targetLanguage
            );

            results.push(result);
            
            if (result.success) {
                successCount++;
            } else {
                failCount++;
            }

            // Add delay between files to avoid rate limiting
            if (i < filesToTranslate.length - 1) {
                console.log('\nWaiting 2 seconds before next file...');
                await new Promise(resolve => setTimeout(resolve, 2000));
            }
        }

        // Summary
        console.log('\n' + '='.repeat(70));
        console.log('TRANSLATION SUMMARY');
        console.log('='.repeat(70));
        console.log(`Total Files: ${filesToTranslate.length}`);
        console.log(`✓ Successful: ${successCount}`);
        console.log(`✗ Failed: ${failCount}`);
        console.log('='.repeat(70));

        // Detailed results
        console.log('\nDetailed Results:');
        results.forEach((result, index) => {
            const status = result.success ? '✓' : '✗';
            const relativePath = path.relative(sourceDirectory || '', result.filePath);
            console.log(`  ${status} ${relativePath}`);
            if (!result.success && result.error) {
                console.log(`     Error: ${result.error}`);
            } else if (result.success && result.outputPath) {
                const relativeOutputPath = path.relative(sourceDirectory || '', result.outputPath);
                console.log(`     Output: ${relativeOutputPath}`);
            }
        });
        console.log('='.repeat(70));

        // Set output variables
        tl.setVariable('TranslatedFilesCount', successCount.toString());
        tl.setVariable('FailedFilesCount', failCount.toString());

        // Get list of successful translations
        const successfulFiles = results
            .filter(r => r.success && r.outputPath)
            .map(r => r.outputPath)
            .join(';');
        
        if (successfulFiles) {
            tl.setVariable('TranslatedFilePaths', successfulFiles);
        }

        // List of failed files
        const failedFiles = results
            .filter(r => !r.success)
            .map(r => r.filePath)
            .join(';');
        
        if (failedFiles) {
            tl.setVariable('FailedFilePaths', failedFiles);
        }

        // Commit translated files back to the branch
        if (successCount > 0) {
            console.log('\n' + '='.repeat(70));
            console.log('COMMITTING TRANSLATED FILES TO BRANCH');
            console.log('='.repeat(70));
            
            try {
                const execSync = require('child_process').execSync;
                const workingDirectory = sourceDirectory || process.cwd();
                
                // Get System Access Token
                let systemAccessToken = tl.getVariable('System.AccessToken') 
                    || process.env.SYSTEM_ACCESSTOKEN 
                    || process.env.System_AccessToken;
                
                if (!systemAccessToken) {
                    console.warn('  ⚠ System.AccessToken not available. Cannot push changes.');
                    console.log('  Please ensure the pipeline YAML has:');
                    console.log('    - checkout: self');
                    console.log('      persistCredentials: true');
                    console.log('    - task: YourTask@0');
                    console.log('      env:');
                    console.log('        SYSTEM_ACCESSTOKEN: $(System.AccessToken)');
                    console.log('  Translated files are saved locally but not committed.');
                    tl.setResult(tl.TaskResult.SucceededWithIssues, 
                        `Successfully translated ${successCount} file(s) but could not commit to branch`);
                    return;
                }
                
                // Configure git user (required for commits)
                execSync('git config user.email "azure-pipelines@azuredevops.com"', { cwd: workingDirectory });
                execSync('git config user.name "Azure Pipelines"', { cwd: workingDirectory });
                
                // Add all translated files
                results.forEach(result => {
                    if (result.success && result.outputPath) {
                        const relativePath = path.relative(workingDirectory, result.outputPath);
                        console.log(`  Adding: ${relativePath}`);
                        execSync(`git add "${relativePath}"`, { cwd: workingDirectory });
                    }
                });
                
                // Check if there are changes to commit
                try {
                    execSync('git diff --cached --quiet', { cwd: workingDirectory });
                    console.log('  No changes to commit (files may already exist)');
                    tl.setResult(tl.TaskResult.Succeeded, 
                        `Successfully translated ${successCount} file(s) - no new changes to commit`);
                    return;
                } catch {
                    // There are changes, continue with commit
                }
                
                // Commit the changes
                const commitMessage = `Add translated files to ${targetLanguage} [skip ci]`;
                execSync(`git commit -m "${commitMessage}"`, { cwd: workingDirectory });
                console.log('  ✓ Files committed successfully');
                
                // Push changes
                const sourceBranchRef = tl.getVariable('System.PullRequest.SourceBranch');
                
                if (sourceBranchRef) {
                    const branchName = sourceBranchRef.replace('refs/heads/', '').replace('refs/remotes/', '');
                    console.log(`  Pushing to branch: ${branchName}`);
                    
                    try {
                        // Method 1: Use extraheader (most reliable for Azure DevOps)
                        const base64Token = Buffer.from(`:${systemAccessToken}`).toString('base64');
                        execSync(`git -c http.extraheader="Authorization: Basic ${base64Token}" push origin HEAD:refs/heads/${branchName}`, { 
                            cwd: workingDirectory,
                            stdio: 'inherit'
                        });
                        
                        console.log('  ✓ Changes pushed successfully');
                    } catch (pushError: any) {
                        console.error(`  ✗ Push failed: ${pushError.message}`);
                        
                        // Method 2: Try using authenticated URL
                        try {
                            console.log('  Retrying with authenticated URL...');
                            
                            // Get repository details
                            const collectionUri = tl.getVariable('System.CollectionUri');
                            const teamProject = tl.getVariable('System.TeamProject');
                            const repoName = tl.getVariable('Build.Repository.Name');
                            
                            if (collectionUri && teamProject && repoName) {
                                // Remove trailing slash from collection URI
                                const baseUri = collectionUri.replace(/\/$/, '');
                                
                                // Construct proper Azure DevOps Git URL with encoding
                                const encodedProject = encodeURIComponent(teamProject);
                                const encodedRepo = encodeURIComponent(repoName);
                                const authenticatedUrl = `${baseUri}${encodedProject}/_git/${encodedRepo}`;
                                
                                // Create URL with embedded credentials
                                const urlWithAuth = authenticatedUrl.replace('https://', `https://${systemAccessToken}@`);
                                
                                console.log(`  Using URL: ${authenticatedUrl}`);
                                
                                // Add remote with authentication
                                try {
                                    execSync('git remote remove azure-push 2>&1', { cwd: workingDirectory, stdio: 'pipe' });
                                } catch {
                                    // Remote doesn't exist, that's fine
                                }
                                
                                execSync(`git remote add azure-push "${urlWithAuth}"`, { cwd: workingDirectory });
                                execSync(`git push azure-push HEAD:refs/heads/${branchName}`, { 
                                    cwd: workingDirectory,
                                    stdio: 'inherit'
                                });
                                
                                // Clean up
                                execSync('git remote remove azure-push', { cwd: workingDirectory });
                                
                                console.log('  ✓ Changes pushed successfully (alternative method)');
                            } else {
                                throw new Error('Missing Azure DevOps variables (System.CollectionUri, System.TeamProject, or Build.Repository.Name)');
                            }
                        } catch (retryError: any) {
                            console.error(`  ✗ Alternative push failed: ${retryError.message}`);
                            console.log('  Translated files are committed locally but not pushed.');
                            console.log('  Manual push may be required.');
                            console.log(`  Branch: ${branchName}`);
                            console.log('  Please check:');
                            console.log('    1. Build service has "Contribute" permission on the repository');
                            console.log('    2. Branch policies allow build service to push');
                            console.log('    3. System.AccessToken is properly configured');
                            
                            tl.setResult(tl.TaskResult.SucceededWithIssues, 
                                `Successfully translated ${successCount} file(s) but could not push to branch`);
                            return;
                        }
                    }
                } else {
                    console.warn('  ⚠ Not in a pull request context, skipping push');
                }
                
            } catch (gitError: any) {
                console.error(`  ✗ Git operation failed: ${gitError.message}`);
                console.log('  Translated files are saved locally but not committed.');
                tl.setResult(tl.TaskResult.SucceededWithIssues, 
                    `Successfully translated ${successCount} file(s) but git operation failed`);
                return;
            }
        }

        // Set final task result
        if (failCount > 0 && successCount === 0) {
            tl.setResult(tl.TaskResult.Failed, `All ${failCount} file(s) failed to translate`);
        } else if (failCount > 0) {
            tl.setResult(tl.TaskResult.SucceededWithIssues, 
                `Translation completed with ${failCount} failure(s) and ${successCount} success(es)`);
        } else {
            tl.setResult(tl.TaskResult.Succeeded, 
                `Successfully translated and committed ${successCount} file(s)`);
        }

    } catch (err: any) {
        const errorMessage = err?.message || 'An unknown error occurred';
        console.error('Task failed with error:', errorMessage);
        tl.setResult(tl.TaskResult.Failed, errorMessage);
    }
}

run();