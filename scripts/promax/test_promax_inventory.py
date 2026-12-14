import json
import pathlib
import sqlite3
import tempfile
import unittest
import zipfile
from promax_inventory import profile_index, catalog_diff, open_reference


class InventoryTest(unittest.TestCase):
    def test_profiles_are_inert(self):
        with tempfile.TemporaryDirectory() as tmp:
            dbpath = pathlib.Path(tmp) / 'fixture.db'
            with sqlite3.connect(dbpath) as db:
                db.execute('CREATE TABLE profiles(id INTEGER PRIMARY KEY, brand TEXT, name TEXT, init_seq TEXT, pids_json TEXT)')
                db.execute('INSERT INTO profiles VALUES(1,?,?,?,?)', ('Test', 'Car', 'UNVERIFIED COMMAND', '[{"formula":"UNVERIFIED"}]'))
            rows = profile_index(dbpath.read_bytes())
            self.assertEqual(rows, [{'sourceId': 1, 'brand': 'Test', 'name': 'Car', 'definitionCount': 1, 'hasInit': True, 'status': 'review-required'}])
            self.assertNotIn('UNVERIFIED', json.dumps(rows))

    def test_normalized_catalog_comparison(self):
        result = catalog_diff({'Hyundai': ['Elantra', 'New Model']}, [{'kind':'car','english':'HYUNDAI','models':['Elantra']}, {'kind':'motorcycle','english':'Hyundai','models':['New Model']}])
        self.assertEqual(result, {'baselinePairs':1,'candidatePairs':2,'matchingLabels':1,'unmatchedLabels':1})

    def test_ambiguous_archive_rejected(self):
        with tempfile.TemporaryDirectory() as tmp:
            p = pathlib.Path(tmp) / 'double.zip'
            with zipfile.ZipFile(p, 'w') as z:
                z.writestr('a.apk', b'a')
                z.writestr('b.apk', b'b')
            with self.assertRaises(ValueError):
                open_reference(p)


if __name__ == '__main__':
    unittest.main()
