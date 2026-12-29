// swift-tools-version: 6.0
import PackageDescription

let package = Package(
    name: "KomaFlowStudio",
    platforms: [
        .iOS(.v16),
        .macOS(.v14)
    ],
    products: [
        .library(name: "KomaFlowEngine", targets: ["KomaFlowEngine"])
    ],
    dependencies: [
        // Offline project & keyframe persistence
        .package(url: "https://github.com/groue/GRDB.swift.git", from: "7.0.0"),
        // Lightweight typed networking to server-side Gemini proxy
        .package(url: "https://github.com/Alamofire/Alamofire.git", from: "5.10.0")
    ],
    targets: [
        .target(
            name: "KomaFlowEngine",
            dependencies: [
                .product(name: "GRDB", package: "GRDB.swift"),
                .product(name: "Alamofire", package: "Alamofire")
            ],
            resources: [
                // Metal shaders for brush stamps, layer blend modes, and 3-way color grading
                .process("Shaders")
            ],
            linkerSettings: [
                .linkedFramework("Metal"),
                .linkedFramework("MetalKit"),
                .linkedFramework("CoreImage"),
                .linkedFramework("AVFoundation")
            ]
        ),
        .testTarget(
            name: "KomaFlowEngineTests",
            dependencies: ["KomaFlowEngine"]
        )
    ]
)
