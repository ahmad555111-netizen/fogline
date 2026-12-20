# Fogline for Android

The Fogline planner as an Android app, with live Bluetooth heart rate and Health Connect import.

## Get the APK (about 10 minutes, free)
1. Create a free account at github.com, then make a new **public** repository named `fogline`.
2. Upload everything in this folder, including the hidden `.github` folder. On the repository page use Add file > Upload files, and drag the folder contents in.
3. Open `config/healthfitness.config.json` and replace `YOUR-GITHUB-NAME` with your GitHub username. Health Connect needs that privacy page link.
4. Open the Actions tab and run "Build APK", or push a commit. It takes about 5 to 10 minutes.
5. Open the finished run, download the `fogline-apk` file at the bottom, and unzip it to get `app-debug.apk`.
6. Copy the APK to your phone and open it. Allow "install unknown apps" when asked.

## Using it
Open the app and tap **Watch**.
- **Find heart-rate sensor** lists chest straps and any watch in heart-rate broadcast mode.
- **Show all nearby devices** lists every Bluetooth device, so you can check whether your watch shows up.
- **Health Connect** reads steps, distance and heart rate that your watch app has synced there. It is not real time.

## If the build fails
Open the failed run in the Actions tab and copy the red error text. That text is what is needed to fix it.
