import json
from pathlib import Path
import sqlite3
import tempfile
import unittest
from promax_obd_review import category, review


class ReviewTest(unittest.TestCase):
    def test_label_only(self):
        self.assertEqual(category({'CMD': '010C'}), 'known-standard-label')
        self.assertEqual(category({'CMD': '0100'}), 'other-standard-label')
        self.assertEqual(category({'CMD': '2201AB'}), 'other-service-review')
        self.assertEqual(category({'CMD': '010C00'}), 'other-service-review')
        self.assertEqual(category({'CMD': '01 0C'}), 'noncanonical')
        self.assertEqual(category(None), 'malformed')

    def test_aggregate_never_copies_instructions(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / 'fixture.db'
            with sqlite3.connect(path) as db:
                db.execute('CREATE TABLE profiles(init_seq TEXT,pids_json TEXT)')
                db.execute('INSERT INTO profiles VALUES(?,?)', ('SECRET INIT', json.dumps([{'CMD': '010C', 'FR': 'SECRET FORMULA'}, {'CMD': '2201AB'}])))
                db.execute('INSERT INTO profiles VALUES(?,?)', ('', '[]'))
            result = review(path.read_bytes())
        self.assertEqual(result['profiles'], 2)
        self.assertEqual(result['counts']['definitions'], 2)
        self.assertEqual(result['counts']['profilesWithKnownLabel'], 1)
        self.assertEqual(result['counts']['profilesWithOtherService'], 1)
        self.assertNotIn('SECRET', json.dumps(result))
        self.assertNotIn('2201AB', json.dumps(result))
        self.assertIn('zero commands approved', result['policy'])

    def test_invalid_database(self):
        with self.assertRaises(sqlite3.DatabaseError):
            review(b'not a database')


if __name__ == '__main__':
    unittest.main()
