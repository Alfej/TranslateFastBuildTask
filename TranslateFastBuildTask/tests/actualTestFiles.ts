import path = require('path');
import { loadTestEnv, runScenario } from './_testUtils';

loadTestEnv();

runScenario({
    inputs: {
        targetLanguage: process.env['TF_TEST_TARGET_LANGUAGE'] || 'Hindi',
        email: process.env['TF_TEST_EMAIL'] || 'user@example.com',
        password: process.env['TF_TEST_PASSWORD'] || 'password'
    },
    sourceDirectory: process.env['TF_TEST_FILES_DIR'] || path.join(__dirname, '..', '..', 'testFiles')
});
