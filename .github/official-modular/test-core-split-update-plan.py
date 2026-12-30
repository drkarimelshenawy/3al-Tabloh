#!/usr/bin/env python3
import importlib.util,pathlib,unittest
s=importlib.util.spec_from_file_location("planner",pathlib.Path(__file__).with_name("plan-core-split-update.py"))
m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
def item(build=1030000,abi="",file="feature.apk"):return {"build":build,"abi":abi,"file":file}
class Core(unittest.TestCase):
    def test_only_previously_installed(self):
        self.assertEqual(m.plan(1020900,1030000,["receipt_ocr"],{"receipt_ocr":item()},"x86"),["feature.apk"])
    def test_core_without_splits(self):
        self.assertEqual(m.plan(1020900,1030000,[],{},"arm64-v8a"),[])
    def test_reject_old_split(self):
        with self.assertRaises(ValueError):m.plan(1020900,1030000,["receipt_ocr"],{"receipt_ocr":item(1020900)},"x86")
    def test_reject_missing_or_extra(self):
        for candidates in ({},{"receipt_ocr":item(),"tabloh_smart":item()}):
            with self.assertRaises(ValueError):m.plan(1020900,1030000,["receipt_ocr"],candidates,"x86")
    def test_wrong_abi(self):
        with self.assertRaises(ValueError):m.plan(1020900,1030000,["navigation"],{"navigation":item(abi="x86")},"arm64-v8a")
    def test_all_abis(self):
        for abi in m.exp.ABIS:self.assertEqual(len(m.plan(1020900,1030000,list(m.exp.LIMITS),{"receipt_ocr":item(),"tabloh_smart":item(),"navigation":item(abi=abi)},abi)),3)
    def test_core_version_must_increase(self):
        with self.assertRaises(ValueError):m.plan(1020900,1020900,[],{},"x86")
if __name__=="__main__":unittest.main()
