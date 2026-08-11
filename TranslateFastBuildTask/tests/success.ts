import ma = require('azure-pipelines-task-lib/mock-answer');
import tmrm = require('azure-pipelines-task-lib/mock-run');
import path = require('path');

let taskPath = path.join(__dirname, '..', 'index.js');
let tmr: tmrm.TaskMockRunner = new tmrm.TaskMockRunner(taskPath);

// Set valid input for success scenario
tmr.setInput('TargetLanguage', 'Hindi');
tmr.setInput('Email', 'alfejm@maqsoftware.com');
tmr.setInput('Password', 'Alfej@136');
process.env['BUILD_SOURCESDIRECTORY'] = 'C:\\Users\\AlfejMansuriMAQSoftw\\OneDrive - MAQ Software\\Desktop\\TranslateFastBuildTask\\TranslateFastBuildTask\\testFiles';
process.env['BUILD_REASON'] = 'Manual';
process.env['SYSTEM_PULLREQUEST_SOURCEBRANCH'] = 'refs/heads/SourceBranch';
process.env['SYSTEM_PULLREQUEST_TARGETBRANCH'] = 'refs/heads/main';

tmr.run();
