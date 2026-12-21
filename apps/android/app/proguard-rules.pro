# Keep kotlinx.serialization models used for Supabase PostgREST and JSON backups
-keepattributes *Annotation*, InnerClasses
-dontnote kotlinx.serialization.AnnotationsKt

-keepclassmembers class kotlinx.serialization.json.** {
    *** Companion;
}
-keepclasseswithmembers class kotlinx.serialization.json.** {
    kotlinx.serialization.KSerializer serializer(...);
}

-keep,includedescriptorclasses class com.bptracker.app.**$$serializer { *; }
-keepclassmembers class com.bptracker.app.** {
    *** Companion;
}
-keepclasseswithmembers class com.bptracker.app.** {
    kotlinx.serialization.KSerializer serializer(...);
}

# Supabase Auth & Ktor
-dontwarn io.ktor.**
-dontwarn io.github.jan.supabase.**
-dontwarn org.slf4j.**
