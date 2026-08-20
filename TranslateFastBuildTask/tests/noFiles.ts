import { runScenario } from './_testUtils';

runScenario({
    inputs: {
        targetLanguage: 'Hindi',
        email: 'user@example.com',
        password: 'password'
    },
    files: ['notes.txt', 'nested/image.png']
});
