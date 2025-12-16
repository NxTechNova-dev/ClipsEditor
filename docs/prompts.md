# RULES
- All features must work perfectly for admin as admin is the super user the system
- keep ux simple and intuitive
- OPEN THE BROWSER AND TEST EVERY FUNCTIONALITY 
- MAKE SURE THERE ARE NO HALF IMPLEMENTED CODE ANYWHERE 
- MAKE SURE EVERYTHING IS PERFECTLY IMPLMEMENTED COMPLETELY  
- DONT STOP UNTIL ALL FEATURES WORK PERFECTLY 
- Think hard, think deep, keep all context in mind 
- Editor page should have "Timeline" editor and will be a powerful capcut style editor 
- It will enable user to do all kind of editing using FFMPEG
- It will show all editing options like overlays, audio, video, trim, crop, aspect, ratio etc
- Pay special attention to the contrast of bg color and font color (dark font over bright bg and white over dark bg)
- implement advance audio ducking and video upscaling 
- When someone click export on export it should show the resolutions available to download the video

# TESTING
- open the browser 
- Create a list of tasks for QA & testing all features, Create tasks to Test them all one by one e.g.:
    Repurpose
    Long → Short
    Auto-Caption
    Social Resizing
    Create New
    AI Training
    Faceless
    Video Ad
    UGC Ad
    Edit & Enhance
    Editor
    Add Music
    Reduce Noise
    Library & Data

- If you need video you can test using any video from testing-assets folder

- Remember that since you are not allowed to upload a video you can do it from selecting video from media library that i already uploaded because you can only control browser and not popup that is a native feature and not something in browser, Otherwise you can also run a function via terminal when needed 

- Go ahead and test all these features and then give me a table that which features give expected results and which features doesn't give.

- Also i have uploaded some videos that you can find in the media library - make sure all features include "Add Video" from library so that you can process by selecting 

## important considerations
- FFMPEG is already installed and used in captions burning for autocaptions feature etc - make sure you are still using the old correct methods for auto-captioning and clipping after revamping the dashboard on 7th december and make sure we still have FFMPEG installed 

- for resource heavy work only use APIs and dont make load on our servers but the light work like caption burning etc can be easily done via it - while for faceless videos and long to short we were and will be using our own backed api endpoints deployed on aws via api.editur.ai - however we are considering to move to Google Cloud 

## BACKEND TESTING
AS A RUTHLESS SOFTWARE ENGINEER DEEPLY ANALYSE THE BACKEND FOLDER AND SEE IF I WANT TO RUN IT ON GOOGLE INSTEAD OF AWS WHAT WILL BE THE PROCESS AND WILL IT BE EASY?
ALSO TELL ME IF YOU CAN RECOMMEND ME SOME OTHER PROVIDERS 
FOR EVERYTHING GIVE ME SUGGESTIONS IN THE AREAS THAT I CAN IMPROVE AND WHERE CAN I DEPLOY OR WHICH PARTS SHOULD I RUN ON GPUs RATHER THAN CPUs AND IF RUN THAT ON GPUs WHAT WILL WE NEED TO CHANGE - WHAT WILL BE EASY AND WHAT WILL BE HARD 
TELL ME EVERYTHING

