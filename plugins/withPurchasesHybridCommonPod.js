// react-native-purchases 12.x, PurchasesHybridCommon 21.3.0 ister; bu sürüm CocoaPods trunk'ta yok.
// Podfile'a RevenueCat'in kendi deposundaki podspec'i gösteren satırı ekler, böylece
// `expo prebuild --clean` sonrasında da `pod install` çalışır. react-native-purchases güncellenince
// sürümü buradan değiştir (node_modules/react-native-purchases/*.podspec içindeki PurchasesHybridCommon sürümü).
const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('@expo/config-plugins');

const VERSION = '21.3.0';
const LINE = `  pod 'PurchasesHybridCommon', :podspec => 'https://raw.githubusercontent.com/RevenueCat/purchases-hybrid-common/${VERSION}/PurchasesHybridCommon.podspec'`;

module.exports = function withPurchasesHybridCommonPod(config) {
  return withDangerousMod(config, [
    'ios',
    (cfg) => {
      const file = path.join(cfg.modRequest.platformProjectRoot, 'Podfile');
      let src = fs.readFileSync(file, 'utf8');
      if (!src.includes("pod 'PurchasesHybridCommon'")) {
        // Ana uygulama hedefinin ilk satırından hemen sonra
        src = src.replace(/^(target ['"][^'"]+['"] do\n)/m, `$1${LINE}\n`);
        fs.writeFileSync(file, src);
      }
      return cfg;
    },
  ]);
};
