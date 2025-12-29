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

- Remember that FFMPEG is already installed on the boilerplate (Editur folder contains the boilerplate or say the websote) and FFMPEG is used in captions burning for autocaptions feature etc in boilerplate service deployed on railway app 

- for resource heavy work only use APIs and dont make load on our servers but the light work like caption burning etc can be easily done via it - while for faceless videos and long to short we were and will be using our own backed api endpoints deployed on aws via api.editur.ai - however we are considering to move to Google Cloud 

## BACKEND TESTING
AS A RUTHLESS SOFTWARE ENGINEER DEEPLY ANALYSE THE BACKEND FOLDER AND SEE IF I WANT TO RUN IT ON GOOGLE INSTEAD OF AWS WHAT WILL BE THE PROCESS AND WILL IT BE EASY?
ALSO TELL ME IF YOU CAN RECOMMEND ME SOME OTHER PROVIDERS 
FOR EVERYTHING GIVE ME SUGGESTIONS IN THE AREAS THAT I CAN IMPROVE AND WHERE CAN I DEPLOY OR WHICH PARTS SHOULD I RUN ON GPUs RATHER THAN CPUs AND IF RUN THAT ON GPUs WHAT WILL WE NEED TO CHANGE - WHAT WILL BE EASY AND WHAT WILL BE HARD 
TELL ME EVERYTHING

# Controlling Features
admin can choose to remove a functionality or GPU heavy feature (so that the process will cost less credits or give away that feature for free)


## Example - Cropping: 

for now system uses opencv/yolov8 along with ffmpeg so that for each frame it system will identify the face and crop the in the middle (9:16) but this is not only very resource consuming but also shaky for example each second the the person move head, and it reframe the video this seems very shaky and feels like the camera is moving every second, the quality is compromised so we can along with the currently implememted dynamic Cropping/alignment user can also select Static Crop give following options, controls:
- Introduce a feature/option alignment, user can select from dynamic Cropping and static alignment
- to tackle the cost and shakky feel further even in dynamic alignment, we will implement options to Analyse each frame after how much seconds or milliseconds e.g. user can select to see if we need re-alignment or re-frame after each 4 seconds
- default for each video will be the original FPS for example if we have a 30 FPS video the system will get each frame (30 frames per second) and analyse that, but that will cost too much credits (create a system for that too, the admin must be able to implement that credit cost and change it from admin panel)
Create a feasible plan for implementing this and give me out of the box solutions and suggestions
improve this page too as number of clips should be a counter not dropdown
Same for the minimum / maximum
(but make sure maximum is at least 15s ahead of the maximum)


## Example: Autocaptions
Enable user to select between Standard and High-Quality captions burning

For high-quality captions burning with rounded corners features, we have 2 options:

Solution A (still ASS, works for burn-in): draw your own rounded rectangle with ASS “drawing mode”

ASS supports vector drawing commands via \p (“draw text tag”). You can literally draw a rounded rectangle using Bezier curves and place it behind the text as a separate subtitle event/layer. This is widely used for typesetting effects and is the main ASS-native workaround. 

A Video.SE answer states the only way to get rounded corners is using the draw tag, and even provides a rounded-rectangle path example. 

How it’s implemented in practice (burning):

Measure the rendered text width/height (per line or per chunk).

Generate a rounded-rect path (Bezier) sized to that box + padding.

Emit two ASS events:

Event 1 (lower layer): \p1 ... drawing = rounded background

Event 2 (upper layer): actual text

Burn with FFmpeg’s subtitles filter (libass renderer). 

Caveat: If you distribute the .ass as soft subs, different players can render slightly differently. But if you’re burning with FFmpeg/libass, you control the renderer, so it’s consistent. 

Solution B (what many “Hermozi caption” apps really do): don’t depend on ASS styling at all

They use ASS/SRT only for timings, but render captions with a graphics engine (Skia/Cairo/CoreGraphics/Pillow) into overlays (transparent frames or per-caption PNGs) and composite them onto the video with FFmpeg overlay filters.

This is often the best route for “Hermozi style” because it needs:

rounded rectangles/pills

per-word highlighting synced to word timestamps

scale/“pop” animations

consistent layout/wrapping rules

ASS can approximate some of this, but it gets fragile fast (especially word-by-word pill backgrounds).

What I recommend for Editur (pragmatic)

If you want fast shipping and you already burn via FFmpeg/libass: implement rounded backgrounds using ASS \p drawing for the “phrase box” (one box per caption chunk), and keep word highlighting simpler initially. 

If you want true Hermozi-level quality (pills per word, smooth animations, perfect wrapping): implement a custom caption renderer (graphics → overlay) and treat ASS as timing interchange only.


So make sure to create a separate detailed document for rounded corners in export and make sure this flow:



The background color option should be disabled by default and all the options should only appear when the user enable it via toggle button

When user click on background color it show the user 2 options i.e. download the standard way (lower credits, compromised quality) or download High-Quality 2x credits or whatever the multiplier is set by the admin it should have true Hermozi-level quality (pills per word, smooth animations, perfect wrapping): implement a custom caption renderer (graphics → overlay) and treat ASS as timing interchange only.

Follow 
fg.md
 properly and register it properly so that we create plans accordingly

Also make sure the admin have the cost multiplier feaure properly implmented for everything especially for high-quality captions burning 

Also it will show the credits a video will consume (it will show before processing as per the features selected) and the credits it will increase/decrease as per the features selected implement the Credit consumption preview properly and make sure its minused from the the remaining credits once the video is processed


# Improve
Improve the app overall

Start one by one

First create a list of all core modules and features

Then 

THink how can we improve all the features and make them better

Start from database (how data is stored and retrieved / data flow and storage)

Then see the backend design 

Then lastly see the UX / fronend