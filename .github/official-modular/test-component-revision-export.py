#!/usr/bin/env python3
"""Offline manifest-validation regression tests; not an APK or Android test."""
import importlib.util,pathlib,unittest
spec=importlib.util.spec_from_file_location("exporter",pathlib.Path(__file__).with_name("export-component-revision.py"))
exp=importlib.util.module_from_spec(spec);spec.loader.exec_module(exp)
def manifest(module="tabloh_smart",build=1030000,revision=1,package=exp.PACKAGE):
    return f'''A: package="{package}"\nA: android:versionCode(0x0101021b)=(type 0x10){hex(build)}\nA: split="{module}"\nA: android:isFeatureSplit(0x0101055b)=(type 0x12)0xffffffff\nA: android:revisionCode(0x010104d5)=(type 0x10){hex(revision)}\n'''
class Verify(unittest.TestCase):
    def test_all_three_modules(self):
        for module in exp.LIMITS:
            exp.verify_manifest(manifest(module),module,1030000,1)
    def test_wrong_build(self):
        with self.assertRaises(ValueError): exp.verify_manifest(manifest(build=1020900),"tabloh_smart",1030000,1)
    def test_wrong_split(self):
        with self.assertRaises(ValueError): exp.verify_manifest(manifest("receipt_ocr"),"tabloh_smart",1030000,1)
    def test_wrong_package(self):
        with self.assertRaises(ValueError): exp.verify_manifest(manifest(package="com.other"),"tabloh_smart",1030000,1)
    def test_ignored_manifest_revision(self):
        with self.assertRaises(ValueError): exp.verify_manifest(manifest(revision=0),"tabloh_smart",1030000,1)
    def test_debuggable(self):
        with self.assertRaises(ValueError): exp.verify_manifest(manifest()+"A: android:debuggable(0x0101000f)=(type 0x12)0xffffffff","tabloh_smart",1030000,1)
    def test_base_and_feature_cannot_be_interchanged(self):
        with self.assertRaises(ValueError): exp.verify_manifest(manifest(),None,1030000,0)
if __name__=="__main__": unittest.main()
