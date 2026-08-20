import { runScenario } from './_testUtils';

runScenario({
    inputs: {
        targetLanguage: 'Hindi',
        password: 'password'
    },
    files: ['report.pbix']
});
