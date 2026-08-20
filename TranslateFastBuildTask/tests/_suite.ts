/// <reference types="mocha" />
import * as path from 'path';
import * as assert from 'assert';
import * as ttm from 'azure-pipelines-task-lib/mock-test';

interface TaskScenario {
    name: string;
    file: string;
    succeeds: boolean;
    stdoutIncludes: string[];
}

const scenarios: TaskScenario[] = [
    {
        name: 'fails when TargetLanguage is missing',
        file: 'missingTargetLanguage.js',
        succeeds: false,
        stdoutIncludes: ['Input required: TargetLanguage']
    },
    {
        name: 'fails when Email is missing',
        file: 'missingEmail.js',
        succeeds: false,
        stdoutIncludes: ['Input required: Email']
    },
    {
        name: 'fails when Password is missing',
        file: 'missingPassword.js',
        succeeds: false,
        stdoutIncludes: ['Input required: Password']
    },
    {
        name: 'fails for unsupported languages',
        file: 'unsupportedLanguage.js',
        succeeds: false,
        stdoutIncludes: ['Unsupported target language: Klingon']
    },
    {
        name: 'fails when Build.SourcesDirectory is missing',
        file: 'missingSourceDirectory.js',
        succeeds: false,
        stdoutIncludes: ['Build.SourcesDirectory is not set']
    },
    {
        name: 'fails when the relative folder is not found',
        file: 'folderNotFound.js',
        succeeds: false,
        stdoutIncludes: ['Error reading folder: Folder not found']
    },
    {
        name: 'succeeds when no translatable files are found',
        file: 'noFiles.js',
        succeeds: true,
        stdoutIncludes: ['No files to translate']
    },
    {
        name: 'fails when authentication fails',
        file: 'authFailure.js',
        succeeds: false,
        stdoutIncludes: ['Authentication failed: invalid credentials']
    },
    {
        name: 'fails when upload fails',
        file: 'uploadFailure.js',
        succeeds: false,
        stdoutIncludes: ['All 1 file(s) failed to translate', 'File upload failed: upload rejected']
    },
    {
        name: 'fails when translation fails',
        file: 'translateFailure.js',
        succeeds: false,
        stdoutIncludes: ['All 1 file(s) failed to translate', 'Translation failed: translation rejected']
    },
    {
        name: 'fails when update fails',
        file: 'updateFailure.js',
        succeeds: false,
        stdoutIncludes: ['All 1 file(s) failed to translate', 'File update failed: update rejected']
    },
    {
        name: 'continues when download fails after a successful update',
        file: 'downloadFailure.js',
        succeeds: true,
        stdoutIncludes: ['Failed to download file: download rejected', 'Successfully translated 1 file(s) but could not commit to branch']
    },
    {
        name: 'uses pull-request scanning path',
        file: 'pullRequestScan.js',
        succeeds: false,
        stdoutIncludes: ['Scanning all files in pull request', 'Source Branch: refs/heads/feature/translations']
    },
    {
        name: 'translates a file and exits before branch commit without a token',
        file: 'success.js',
        succeeds: true,
        stdoutIncludes: ['Successful: 1', 'Successfully translated 1 file(s) but could not commit to branch']
    },
    {
        name: 'runs real task code against the checked-in testFiles directory',
        file: 'actualTestFiles.js',
        succeeds: true,
        stdoutIncludes: ['Power BI Assignment - Session 2.pbix', 'Processing PowerBI file', 'Successfully translated']
    }
];

const liveScenarios: TaskScenario[] = [
    {
        name: 'runs actual code and real HTTP APIs against testFiles',
        file: 'actualLiveTestFiles.js',
        succeeds: true,
        stdoutIncludes: ['Attempting to log in user', 'Power BI Assignment - Session 2.pbix', 'Processing PowerBI file']
    }
];

describe('TranslateFast build task', function () {
    scenarios.forEach(scenario => {
        it(scenario.name, async function () {
            this.timeout(60000);

            const testPath = path.join(__dirname, scenario.file);
            const runner: ttm.MockTestRunner = new ttm.MockTestRunner(testPath);

            await runner.runAsync();

            assert.equal(runner.succeeded, scenario.succeeds, runner.stdout + runner.stderr);
            const output = runner.stdout + runner.stderr;
            scenario.stdoutIncludes.forEach(expected => {
                assert.equal(
                    output.includes(expected),
                    true,
                    `Expected stdout to include "${expected}".\nstdout:\n${runner.stdout}\nstderr:\n${runner.stderr}`
                );
            });
        });
    });

    if (process.env['TF_TEST_LIVE_API'] === 'true') {
        liveScenarios.forEach(scenario => {
            it(scenario.name, async function () {
                this.timeout(30 * 60 * 1000);

                const testPath = path.join(__dirname, scenario.file);
                const runner: ttm.MockTestRunner = new ttm.MockTestRunner(testPath);

                await runner.runAsync();

                assert.equal(runner.succeeded, scenario.succeeds, runner.stdout + runner.stderr);
                const output = runner.stdout + runner.stderr;
                scenario.stdoutIncludes.forEach(expected => {
                    assert.equal(
                        output.includes(expected),
                        true,
                        `Expected stdout to include "${expected}".\nstdout:\n${runner.stdout}\nstderr:\n${runner.stderr}`
                    );
                });
            });
        });
    }
});
