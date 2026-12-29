import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
    id("org.jetbrains.kotlin.plugin.serialization")
}

// Secrets and signing credentials are never committed to Git.
// Load local overrides from local.properties or CI environment variables.
val localProps = Properties().apply {
    val file = rootProject.file("local.properties")
    if (file.exists()) {
        file.inputStream().use { load(it) }
    }
}

fun secretValue(key: String, default: String = ""): String =
    System.getenv(key) ?: localProps.getProperty(key, default)

android {
    namespace = "com.komaflow.studio"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.komaflow.studio"
        minSdk = 26
        targetSdk = 35
        versionCode = (System.getenv("RELEASE_BUILD_NUMBER") ?: "120").toInt()
        versionName = System.getenv("RELEASE_VERSION_NAME") ?: "1.2.0"

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"

        // Only point the mobile client at your server-side Gemini proxy endpoint.
        // Never embed GEMINI_API_KEY directly inside the Android binary.
        buildConfigField(
            "String",
            "API_BASE_URL",
            "\"${secretValue("KOMAFLOW_API_BASE_URL", "https://api.komaflow.example")}\""
        )
        buildConfigField(
            "String",
            "RELEASE_CHANNEL",
            "\"${secretValue("KOMAFLOW_RELEASE_CHANNEL", "stable")}\""
        )

        ndk {
            abiFilters += listOf("arm64-v8a", "armeabi-v7a")
        }

        externalNativeBuild {
            cmake {
                cppFlags += listOf("-std=c++20", "-O3", "-DVK_USE_PLATFORM_ANDROID_KHR")
                arguments += listOf("-DANDROID_STL=c++_shared")
            }
        }
    }

    signingConfigs {
        create("release") {
            val keystorePath = secretValue("ANDROID_KEYSTORE_PATH")
            if (keystorePath.isNotEmpty()) {
                storeFile = file(keystorePath)
                storePassword = secretValue("ANDROID_KEYSTORE_PASSWORD")
                keyAlias = secretValue("ANDROID_KEY_ALIAS")
                keyPassword = secretValue("ANDROID_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            val hasKeystore = secretValue("ANDROID_KEYSTORE_PATH").isNotEmpty()
            if (hasKeystore) {
                signingConfig = signingConfigs.getByName("release")
            }
        }
        debug {
            applicationIdSuffix = ".debug"
            versionNameSuffix = "-debug"
        }
    }

    buildFeatures {
        compose = true
        buildConfig = true
        prefab = true
    }

    externalNativeBuild {
        cmake {
            path = file("src/main/cpp/CMakeLists.txt")
            version = "3.22.1"
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }
}

dependencies {
    // Jetpack Compose UI (Touch-first drawing studio)
    val composeBom = platform("androidx.compose:compose-bom:2025.02.00")
    implementation(composeBom)
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-graphics")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.activity:activity-compose:1.10.0")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.8.7")

    // GPU-Accelerated 2D Rendering & Color Grading (OpenGL ES 3.2 / Vulkan / AGSL)
    implementation("androidx.graphics:graphics-core:1.0.2")
    implementation("androidx.graphics:graphics-path:1.0.1")

    // Networking to your secure backend Gemini proxy (no client-side API key)
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
    implementation("org.jetbrains.kotlinx:kotlinx-serialization-json:1.8.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.10.1")

    // On-device persistence for projects, brushes, and offline keyframe caches
    implementation("androidx.datastore:datastore-preferences:1.1.2")
    implementation("androidx.room:room-runtime:2.6.1")
    implementation("androidx.room:room-ktx:2.6.1")

    // Video & GIF/APNG local export pipeline
    implementation("androidx.media3:media3-transformer:1.5.1")
    implementation("androidx.media3:media3-effect:1.5.1")
}
