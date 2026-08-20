import { runScenario } from './_testUtils';

runScenario({
    inputs: {
        targetLanguage: 'Klingon',
        email: 'user@example.com',
        password: 'password'
    },
    files: ['report.pbix']
});
