import tmrm = require('azure-pipelines-task-lib/mock-run');
import path = require('path');
import fs = require('fs');
import os = require('os');

type ApiMode = 'success' | 'authFailure' | 'uploadFailure' | 'translateFailure' | 'updateFailure' | 'downloadFailure';

export interface ScenarioOptions {
    inputs?: {
        targetLanguage?: string;
        email?: string;
        password?: string;
        relativeFolderPath?: string;
    };
    sourceDirectory?: string;
    buildReason?: string;
    apiMode?: ApiMode;
    files?: string[];
    makeSourceDirectory?: boolean;
    mockHttp?: boolean;
}

function cleanEnvironment(): void {
    [
        'BUILD_SOURCESDIRECTORY',
        'BUILD_REASON',
        'SYSTEM_PULLREQUEST_SOURCEBRANCH',
        'SYSTEM_PULLREQUEST_TARGETBRANCH',
        'SYSTEM_ACCESSTOKEN',
        'System_AccessToken'
    ].forEach(key => delete process.env[key]);
}

function createSourceDirectory(files: string[] = []): string {
    const sourceDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'translatefast-task-'));

    files.forEach(file => {
        const filePath = path.join(sourceDirectory, file);
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
        fs.writeFileSync(filePath, `mock content for ${path.basename(filePath)}`);
    });

    return sourceDirectory;
}

function createAxiosDriver(mode: ApiMode) {
    return {
        async post(url: string) {
            if (url.includes('/Authentication/login')) {
                if (mode === 'authFailure') {
                    throw {
                        message: 'invalid credentials',
                        response: { data: { message: 'invalid credentials' } }
                    };
                }

                return {
                    data: {
                        accessToken: 'access-token',
                        refreshToken: 'refresh-token',
                        firstName: 'Test',
                        lastName: 'User'
                    }
                };
            }

            if (url.includes('/upload-')) {
                if (mode === 'uploadFailure') {
                    throw {
                        message: 'upload rejected',
                        response: { data: { message: 'upload rejected' } }
                    };
                }

                return {
                    data: {
                        referenceId: 'ref-file',
                        fileName: 'translated-source.pbix',
                        adlsPath: '/mock/path',
                        message: 'uploaded'
                    }
                };
            }

            if (url.includes('/translate-')) {
                if (mode === 'translateFailure') {
                    throw {
                        message: 'translation rejected',
                        response: { data: { message: 'translation rejected' } }
                    };
                }

                return {
                    data: {
                        referenceId: 'ref-file',
                        totalTexts: 2,
                        languages: ['hi'],
                        excelJson: JSON.stringify({ hello: 'namaste' }),
                        message: 'translated'
                    }
                };
            }

            if (url.includes('/update-')) {
                if (mode === 'updateFailure') {
                    throw {
                        message: 'update rejected',
                        response: { data: { message: 'update rejected' } }
                    };
                }

                return {
                    data: {
                        referenceId: 'ref-file',
                        fileName: 'translated-output.pbix',
                        downloadUrl: mode === 'downloadFailure' ? 'https://example.test/download.pbix' : undefined,
                        updatedPages: 1,
                        updatedVisualCount: 1,
                        message: 'updated'
                    }
                };
            }

            throw new Error(`Unexpected POST URL: ${url}`);
        },
        async get() {
            throw new Error('download rejected');
        }
    };
}

export function runScenario(options: ScenarioOptions = {}): void {
    cleanEnvironment();

    const taskPath = path.join(__dirname, '..', 'index.js');
    const tmr: tmrm.TaskMockRunner = new tmrm.TaskMockRunner(taskPath);

    if (options.inputs?.targetLanguage !== undefined) {
        tmr.setInput('TargetLanguage', options.inputs.targetLanguage);
    }
    if (options.inputs?.email !== undefined) {
        tmr.setInput('Email', options.inputs.email);
    }
    if (options.inputs?.password !== undefined) {
        tmr.setInput('Password', options.inputs.password);
    }
    if (options.inputs?.relativeFolderPath !== undefined) {
        tmr.setInput('relativeFolderPath', options.inputs.relativeFolderPath);
    }

    if (options.makeSourceDirectory !== false) {
        process.env['BUILD_SOURCESDIRECTORY'] = options.sourceDirectory || createSourceDirectory(options.files);
    }
    if (options.buildReason) {
        process.env['BUILD_REASON'] = options.buildReason;
    }
    process.env['SYSTEM_PULLREQUEST_SOURCEBRANCH'] = 'refs/heads/feature/translations';
    process.env['SYSTEM_PULLREQUEST_TARGETBRANCH'] = 'refs/heads/main';

    tmr.registerMock('azure-pipelines-task-lib', require('azure-pipelines-task-lib/mock-task'));
    if (options.mockHttp !== false) {
        tmr.registerMock('axios', createAxiosDriver(options.apiMode || 'success'));
    }

    const originalSetTimeout = global.setTimeout;
    (global as any).setTimeout = (callback: (...args: any[]) => void) => {
        callback();
        return 0 as any;
    };

    try {
        tmr.run();
    } finally {
        global.setTimeout = originalSetTimeout;
    }
}

export function loadTestEnv(filePath: string = path.join(__dirname, '.env')): void {
    if (!fs.existsSync(filePath)) {
        return;
    }

    const content = fs.readFileSync(filePath, 'utf8');
    content.split(/\r?\n/).forEach(line => {
        const trimmedLine = line.trim();

        if (!trimmedLine || trimmedLine.startsWith('#')) {
            return;
        }

        const separatorIndex = trimmedLine.indexOf('=');
        if (separatorIndex < 1) {
            return;
        }

        const key = trimmedLine.substring(0, separatorIndex).trim();
        let value = trimmedLine.substring(separatorIndex + 1).trim();

        if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
            value = value.substring(1, value.length - 1);
        }

        process.env[key] = value;
    });
}
