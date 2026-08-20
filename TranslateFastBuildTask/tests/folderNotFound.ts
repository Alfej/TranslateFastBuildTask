import { runScenario } from './_testUtils';

runScenario({
    inputs: {
        targetLanguage: 'Hindi',
        email: 'user@example.com',
        password: 'password',
        relativeFolderPath: 'missing-folder'
    },
    files: ['report.pbix']
});
