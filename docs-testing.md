# Real-Android test attempts (sandbox: 1 CPU, 2 GB RAM, no /dev/kvm)
| attempt | result |
|---|---|
| Android emulator 37.3.10, x86_64 image android-30, `-no-accel -no-window -gpu swiftshader_indirect` | FATAL "AVD requires 2 CPU cores" (1 available) |
| same, with an LD_PRELOAD shim reporting 2 cores | ERROR "x86_64 emulation currently requires hardware acceleration! KVM requires a CPU that supports vmx or svm" |
| arm64-v8a image android-30 google_apis (matches the APK ABI) | FATAL "Avd's CPU Architecture 'arm64' is not supported by the QEMU2 emulator on x86_64 host" |
| Gradle release build with lint on | OOM-killed by the kernel (java, 1.36 GB RSS); fixed by disabling lint, 1 worker, in-process Kotlin |
| Yoga (the layout engine React Native uses on Android) in Node: row-reverse under LTR | pass (test/direction.test.mjs) |
