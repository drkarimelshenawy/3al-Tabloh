import json
from pathlib import Path
import sqlite3
import subprocess
import tempfile
import unittest
from promax_obd_review import KNOWN, category, overlap_metadata, review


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

    def test_overlap_gate_reports_presence_not_values(self):
        rows = [
            {'CMD': '010C', 'HDR': 'HEADER VALUE', 'FR': 'PRIVATE FORMULA', 'MUL': 0},
            {'CMD': '010D', 'HDR': ' ', 'FR': None, 'MUL': ''},
            {'CMD': '222222', 'HDR': 'IGNORED'},
        ]
        result = overlap_metadata(rows, True)
        self.assertEqual(dict(result), {'rows': 2, 'rowsInProfilesWithInit': 2,
                                        'rowsWithHeaderField': 1, 'rowsWithFormulaField': 1,
                                        'rowsWithDecodingMetadata': 1})
        for word in ('HEADER VALUE', 'PRIVATE FORMULA', '222222', '010C'):
            self.assertNotIn(word, json.dumps(result))

    def test_known_labels_follow_production_allowlist(self):
        decoder = Path(__file__).resolve().parents[2] / 'diagnostics' / 'obd-pid-core.js'
        pid_names = subprocess.check_output(
            ['node', '-e', 'console.log(JSON.stringify(Object.keys(require(process.argv[1]).PIDS)))',
             str(decoder)], text=True
        )
        self.assertEqual(set(json.loads(pid_names)), KNOWN)

    def test_invalid_database(self):
        with self.assertRaises(sqlite3.DatabaseError):
            review(b'not a database')


if __name__ == '__main__':
    unittest.main()
