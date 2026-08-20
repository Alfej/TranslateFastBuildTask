import { runScenario } from './_testUtils';

runScenario({
    inputs: {
        targetLanguage: 'Hindi',
        email: 'user@example.com',
        password: 'password'
    },
    buildReason: 'PullRequest',
    files: ['apps/sample.msapp'],
    apiMode: 'authFailure'
});
