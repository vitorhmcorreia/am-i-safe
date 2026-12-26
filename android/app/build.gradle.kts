import groovy.json.JsonSlurper
import java.util.Properties

plugins {
    id("com.android.application")
}

// One version for the website, the extension and the app: the one in package.json.
// Read through `providers`, so that Gradle's configuration cache notices a new version; a plain file read kept the old one.
@Suppress("UNCHECKED_CAST")
val packageJson = JsonSlurper().parseText(providers.fileContents(rootProject.layout.projectDirectory.file("../package.json")).asText.get()) as Map<String, Any>
val appVersion = packageJson["version"] as String
val (major, minor, patch) = appVersion.split(".").map(String::toInt)

// Lives outside the repository. Without it, release builds are simply left unsigned.
val signing = Properties().apply {
    val file = File(System.getenv("AMISAFE_SIGNING") ?: "${System.getProperty("user.home")}/.config/am-i-safe/signing.properties")
    if (file.exists()) file.inputStream().use(::load)
}

android {
    namespace = "io.github.vitorhmcorreia.amisafe"
    compileSdk = 36

    defaultConfig {
        applicationId = "io.github.vitorhmcorreia.amisafe"
        minSdk = 21
        targetSdk = 36
        versionCode = major * 10_000 + minor * 100 + patch
        versionName = appVersion
    }
    buildFeatures {
        buildConfig = true
    }
    androidResources {
        localeFilters += listOf("en", "pt")
    }
    signingConfigs {
        if (signing.isNotEmpty()) create("release") {
            storeFile = File(signing.getProperty("storeFile"))
            storePassword = signing.getProperty("storePassword")
            keyAlias = signing.getProperty("keyAlias")
            keyPassword = signing.getProperty("keyPassword")
            enableV1Signing = true // Android 5 and 6 only know this one
            enableV2Signing = true
            enableV3Signing = true
        }
    }
    buildTypes {
        debug {
            applicationIdSuffix = ".debug"
        }
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            signingConfig = signingConfigs.findByName("release")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    lint {
        warningsAsErrors = true
        abortOnError = true
        // Versions are raised deliberately, not because a newer one appeared overnight.
        disable += setOf("GradleDependency", "AndroidGradlePluginVersion", "NewerVersionAvailable", "OldTargetApi")
    }
}

val checkPage by tasks.registering {
    val page = layout.projectDirectory.file("src/main/assets/index.html").asFile
    doLast { check(page.exists()) { "The app's page is missing. Run `npm run build` in the repository root first." } }
}
tasks.named("preBuild") { dependsOn(checkPage) }
