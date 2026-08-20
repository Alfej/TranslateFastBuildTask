import { runScenario } from './_testUtils';

runScenario({
    inputs: {
        targetLanguage: 'Hindi',
        email: 'user@example.com'
    },
    files: ['report.pbix']
});
