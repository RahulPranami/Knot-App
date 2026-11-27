const { withAppBuildGradle, withProjectBuildGradle } = require('@expo/config-plugins');

const MARKER = '// [withShortCxxPath]';

const ROOT_SNIPPET = `
${MARKER} Shorten CMake staging paths on Windows to avoid 260-char MAX_PATH failures.
if (System.getProperty("os.name").toLowerCase().contains("windows")) {
  subprojects { subproject ->
    if (
      subproject.file("CMakeLists.txt").exists() ||
      subproject.file("src/main/cpp/CMakeLists.txt").exists() ||
      subproject.file("common/cpp/CMakeLists.txt").exists()
    ) {
      subproject.plugins.withId("com.android.library") {
        subproject.android {
          externalNativeBuild {
            cmake {
              buildStagingDirectory = file("C:/kx/\${subproject.name}")
            }
          }
        }
      }
    }
  }
}
`;

const APP_SNIPPET = `    ${MARKER}
    if (System.getProperty("os.name").toLowerCase().contains("windows")) {
        defaultConfig {
            externalNativeBuild {
                cmake {
                    arguments "-DCMAKE_OBJECT_PATH_MAX=240"
                }
            }
        }
        externalNativeBuild {
            cmake {
                buildStagingDirectory = file("C:/kx/app")
            }
        }
    }
`;

/**
 * Config plugin that moves Android CMake buildStagingDirectory to a short Windows path.
 */
module.exports = function withShortCxxPath(config) {
  config = withProjectBuildGradle(config, (modConfig) => {
    if (!modConfig.modResults.contents.includes(MARKER)) {
      modConfig.modResults.contents += ROOT_SNIPPET;
    }
    return modConfig;
  });

  config = withAppBuildGradle(config, (modConfig) => {
    if (!modConfig.modResults.contents.includes(MARKER)) {
      modConfig.modResults.contents = modConfig.modResults.contents.replace(
        /android\s*\{/,
        `android {\n${APP_SNIPPET}`,
      );
    }
    return modConfig;
  });

  return config;
};
