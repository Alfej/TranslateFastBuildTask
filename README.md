for this project:
    Base URL: https://translatefastbackend.azurewebsites.net/api
    API: have following APIs
        -> Login (POST)-> Takes Email and Password  
                       -> Authenticates user and provide a Access toke, refresh token, First Name and lastName

        -> Forgate password (Post)-> Takes email  (Not that useful for this project)
                                  -> Provide a functionality of reset password
        
        -> /PowerBI/upload-pbix (Post)-> Takes a power BI file
                                      -> Provide a referenceId, adlsPath, fileName, message
        -> /PowerBI/translate-pbix (Post) -> Takes ReferenceID from above step, TargetLanguages (Language code not a full name ex "hi" for "Hindi" Ask Aman Anand for this mapping)
                                          -> provides message,referenceId, totalTexts, languages, excelJson

        -> /PowerBI/update-pbix -> takes ReferenceId, FileName, Language, TranslationJson
                                -> Provides message, referenceId, fileName, downloadUrl, updatedPages, updatedVisualCount

        -> /PowerApps/upload-msapp (Post)-> Takes a Power Apps file
                                      -> Provide a referenceId, adlsPath, fileName, message
        -> /PowerApps/translate-msapp (Post) -> Takes ReferenceID from above step, TargetLanguages (Language code not a full name ex "hi" for "Hindi" Ask Aman Anand for this mapping)
                                          -> provides message,referenceId, totalTexts, languages, excelJson

        -> /PowerApps/update-msapp -> takes ReferenceId, FileName, Language, TranslationJson
                                -> Provides message, referenceId, fileName, downloadUrl, updatedPages, updatedVisualCount


Idea for this Project:
    -> As all of the code needs to be written in TS, Index.TS file is a main file 
    -> refer this link https://learn.microsoft.com/en-us/azure/devops/extend/develop/add-build-task?view=azure-devops
    -> It reads the input variables and we have to process them. 
    -> thinking the below flow for it 
        Take file path, target language, Email of user, Password, Translation word dictionay (optional) -> Use Login API to authenticate user ->  Once logged in get the auth token and from the path read the file and use upload-pbix/ upload-msapp API to upload a file -> from the received information using translate-pbix/ translate-msapp transalate the file and create a word dict -> then from this information hit the last APIs to update-pbix/ update-msapp  to translate the file

    
To run this file in console do the following step
    -> go to the buildandreleasetask folder
    -> first to provide the inputs defined in the step write this $env:INPUT_{Name of variable in caps}="{value}" ex $env:INPUT_POWERBIFILE="C:\Users\AlfejMansuriMAQSoftw\Downloads\CDC PIlot Demo 2+1 years.pbix"
    -> run the following command to convert ts in js -> npx tsc
    -> now run the file - node index.js 