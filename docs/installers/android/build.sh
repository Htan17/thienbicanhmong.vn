#!/bin/sh
# Build APK không cần Android Studio (Ubuntu: aapt dalvik-exchange zipalign apksigner android-sdk-platform-23 + JDK).
# Dùng: KEYSTORE=/đường/dẫn/tkbc.jks KSPASS=mậtkhẩu ./build.sh
set -e
cd "$(dirname "$0")"
: "${KEYSTORE:?}" "${KSPASS:?}"
JAR=/usr/lib/android-sdk/platforms/android-23/android.jar
rm -rf out; mkdir -p out/classes
javac -nowarn --release 8 -encoding UTF-8 -cp "$JAR" -d out/classes src/vn/tkbc/app/*.java
dalvik-exchange --dex --min-sdk-version=26 --output=out/classes.dex out/classes
aapt package -f -M AndroidManifest.xml -S res -I "$JAR" -F out/unaligned.apk
(cd out && aapt add unaligned.apk classes.dex >/dev/null)
zipalign -f 4 out/unaligned.apk out/aligned.apk
apksigner sign --ks "$KEYSTORE" --ks-pass env:KSPASS --min-sdk-version 23 --out out/TKBC-1.0.1.apk out/aligned.apk
apksigner verify --print-certs out/TKBC-1.0.1.apk
