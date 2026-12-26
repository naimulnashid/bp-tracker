import java.io.File
import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.kotlin.serialization)
    alias(libs.plugins.ksp)
}

val localProperties = Properties().apply {
    val file = rootProject.file("local.properties")
    if (file.exists()) file.inputStream().use { load(it) }
}

fun localProp(key: String): String = localProperties.getProperty(key)?.trim().orEmpty()

val signingProps: Properties? = run {
    val path = localProp("SIGNING_PROPERTIES_FILE")
    val file = if (path.isNotEmpty()) File(path) else null
    if (file != null && file.exists()) {
        Properties().apply { file.inputStream().use { load(it) } }
    } else {
        null
    }
}

val appVersionName = "3.0.0"
val appSlug = "bp-tracker"

base {
    archivesName.set("$appSlug-$appVersionName")
}

abstract class RenameReleaseApkTask : DefaultTask() {
    @get:InputDirectory
    abstract val apkDir: DirectoryProperty

    @get:Input
    abstract val sourceName: Property<String>

    @get:Input
    abstract val targetName: Property<String>

    @TaskAction
    fun rename() {
        val dir = apkDir.get().asFile
        val src = File(dir, sourceName.get())
        val dst = File(dir, targetName.get())
        if (src.exists()) {
            if (dst.exists()) dst.delete()
            if (!src.renameTo(dst)) {
                src.copyTo(dst, overwrite = true)
                src.delete()
            }
        }
        val metadata = File(dir, "output-metadata.json")
        if (metadata.exists()) {
            val updated = metadata.readText().replace(sourceName.get(), targetName.get())
            metadata.writeText(updated)
        }
    }
}

// release signs in to the database named in local.properties:
// bp-tracker-<version>.apk, never published. offline is the one the public gets:
// bp-tracker-offline-<version>.apk.
for ((buildType, targetSlug) in mapOf("release" to appSlug, "offline" to "$appSlug-offline")) {
    val taskSuffix = buildType.replaceFirstChar { it.uppercase() }
    val renameApk = tasks.register<RenameReleaseApkTask>("rename${taskSuffix}Apk") {
        apkDir.set(layout.buildDirectory.dir("outputs/apk/$buildType"))
        sourceName.set("$appSlug-$appVersionName-$buildType.apk")
        targetName.set("$targetSlug-$appVersionName.apk")
    }
    tasks.matching { it.name == "assemble$taskSuffix" }.configureEach {
        finalizedBy(renameApk)
    }
}

android {
    namespace = "com.bptracker.app"
    compileSdk = 37

    defaultConfig {
        applicationId = "com.bptracker.app"
        minSdk = 26
        targetSdk = 37
        versionCode = 7
        versionName = appVersionName

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"

        buildConfigField("String", "SUPABASE_URL", "\"${localProp("SUPABASE_URL")}\"")
        buildConfigField("String", "SUPABASE_PUBLISHABLE_KEY", "\"${localProp("SUPABASE_PUBLISHABLE_KEY")}\"")
    }

    signingConfigs {
        if (signingProps != null) {
            create("release") {
                storeFile = File(signingProps.getProperty("storeFile"))
                storePassword = signingProps.getProperty("storePassword")
                keyAlias = signingProps.getProperty("keyAlias")
                keyPassword = signingProps.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        debug {
            isMinifyEnabled = false
        }
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro",
            )
            if (signingProps != null) {
                signingConfig = signingConfigs.getByName("release")
            }
        }
        create("offline") {
            initWith(getByName("release"))
            matchingFallbacks += "release"
            // Must never carry anybody's database address, whatever
            // local.properties holds.
            buildConfigField("String", "SUPABASE_URL", "\"\"")
            buildConfigField("String", "SUPABASE_PUBLISHABLE_KEY", "\"\"")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
        isCoreLibraryDesugaringEnabled = true
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    packaging {
        resources.excludes += "/META-INF/{AL2.0,LGPL2.1}"
    }

    sourceSets.getByName("androidTest").assets.srcDir("$projectDir/schemas")
}

kotlin {
    compilerOptions {
        jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17)
    }
}

ksp {
    arg("room.schemaLocation", "$projectDir/schemas")
    arg("room.generateKotlin", "true")
}

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.core.splashscreen)

    implementation(libs.androidx.lifecycle.runtime.ktx)
    implementation(libs.androidx.lifecycle.runtime.compose)
    implementation(libs.androidx.lifecycle.viewmodel.compose)
    implementation(libs.androidx.lifecycle.process)

    implementation(libs.androidx.activity.compose)

    implementation(platform(libs.androidx.compose.bom))
    implementation(libs.androidx.compose.ui)
    implementation(libs.androidx.compose.ui.graphics)
    implementation(libs.androidx.compose.ui.tooling.preview)
    implementation(libs.androidx.compose.foundation)
    implementation(libs.androidx.compose.animation)
    implementation(libs.androidx.compose.material3)
    implementation(libs.androidx.compose.material.icons.extended)
    debugImplementation(libs.androidx.compose.ui.tooling)

    implementation(libs.androidx.navigation.compose)

    implementation(libs.androidx.room.runtime)
    implementation(libs.androidx.room.ktx)
    ksp(libs.androidx.room.compiler)

    implementation(libs.androidx.work.runtime.ktx)
    implementation(libs.androidx.datastore.preferences)

    implementation(libs.kotlinx.coroutines.android)
    implementation(libs.kotlinx.serialization.json)

    implementation(platform(libs.supabase.bom))
    implementation(libs.supabase.auth)

    implementation(libs.ktor.client.core)
    implementation(libs.ktor.client.okhttp)
    implementation(libs.ktor.client.content.negotiation)
    implementation(libs.ktor.serialization.kotlinx.json)

    implementation(libs.uuid.creator)
    coreLibraryDesugaring(libs.desugar.jdk.libs)

    testImplementation(libs.junit)
    testImplementation(libs.kotlinx.coroutines.test)
    testImplementation(libs.ktor.client.mock)

    androidTestImplementation(libs.androidx.junit)
    androidTestImplementation(libs.androidx.espresso.core)
    androidTestImplementation(libs.androidx.room.testing)
    androidTestImplementation(libs.kotlinx.coroutines.test)
    androidTestImplementation(platform(libs.androidx.compose.bom))
    androidTestImplementation(libs.androidx.compose.ui.test.junit4)
    debugImplementation(libs.androidx.compose.ui.test.manifest)
}
