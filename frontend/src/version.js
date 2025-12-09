// Application version and build information
export const VERSION = '1.0.0';
export const BUILD_VERSION = 'v1.0.0-beta';
export const BUILD_DATE = '2025-11-27';
export const BUILD_NUMBER = '202511270001';

export const getVersionInfo = () => {
  return {
    version: VERSION,
    buildVersion: BUILD_VERSION,
    buildDate: BUILD_DATE,
    buildNumber: BUILD_NUMBER,
    fullVersion: `${BUILD_VERSION} (Build ${BUILD_NUMBER})`
  };
};

const versionExports = {
  VERSION,
  BUILD_VERSION,
  BUILD_DATE,
  BUILD_NUMBER,
  getVersionInfo
};

export default versionExports;
