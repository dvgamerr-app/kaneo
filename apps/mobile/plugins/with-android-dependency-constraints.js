const { withAppBuildGradle } = require("expo/config-plugins");

const constraints = `
dependencies {
    constraints {
        implementation("com.google.guava:guava:33.8.0-android") {
            because("Glide AVIF integration requests a Guava release with security advisories")
        }
    }
}
`;

module.exports = function withAndroidDependencyConstraints(config) {
  return withAppBuildGradle(config, (cfg) => {
    if (!cfg.modResults.contents.includes(constraints))
      cfg.modResults.contents += constraints;
    return cfg;
  });
};
