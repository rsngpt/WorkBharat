# ProGuard Configuration for WorkBharat Android APK
# Optimizes, shrinks, and obfuscates code for direct server distribution.

# Enable optimization
-optimizationpasses 5
-allowaccessmodification

# Keep Hermes-specific classes
-keep class com.facebook.hermes.unicode.** { *; }
-keep class com.facebook.jni.** { *; }

# React Native & OkHttp defaults
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod

-keep class com.facebook.react.bridge.Systrace { *; }
-keep class com.facebook.react.devsupport.JSCHeapCapture { *; }

# Keep native methods and classes referenced by native code
-keepclasseswithmembers class * {
    native <methods>;
}

-keepclassmembers class * extends java.lang.Enum {
    public static **[] values();
    public static ** valueOf(java.lang.String);
}

# Jackson / JSON serializers mapping stability
-dontwarn com.fasterxml.jackson.**
-dontwarn javax.annotation.**

# OkHttp & Okio removals
-dontwarn okhttp3.**
-dontwarn okio.**
-dontwarn javax.annotation.Nullable
-dontwarn javax.annotation.ParametersAreNonnullByDefault

# Strip log messages from production builds
-assumenosideeffects class android.util.Log {
    public static boolean isLoggable(java.lang.String, int);
    public static int v(...);
    public static int d(...);
}
