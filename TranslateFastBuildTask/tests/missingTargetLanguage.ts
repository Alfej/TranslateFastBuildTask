import { runScenario } from './_testUtils';

runScenario({
    inputs: {
        email: 'user@example.com',
        password: 'password'
    },
    files: ['report.pbix']
});
