import hashlib
import runpy
import sqlite3
import tempfile
import unittest
from pathlib import Path

from shapely.geometry import box

TOOL = runpy.run_path(str(Path(__file__).resolve().parents[1] / "scripts/split-egypt-shortbread.py"))


class ShortbreadSubsetTests(unittest.TestCase):
    def test_subset_preserves_tile_bytes_and_tms_northing(self):
        with sqlite3.connect(":memory:") as source, tempfile.TemporaryDirectory() as folder:
            source.executescript("""
                CREATE TABLE metadata(name TEXT, value TEXT);
                INSERT INTO metadata VALUES ('json', '{"vector_layers":[]}');
                CREATE TABLE tiles(zoom_level, tile_column, tile_row, tile_data);
                INSERT INTO tiles VALUES (2,2,2,X'010203'),(2,2,1,X'0405'),(2,3,2,X'06');
            """)
            output = Path(folder) / "selected.mbtiles"
            info = TOOL["subset"](source, output, "Fixture area", box(29, 29, 32, 33), 0, 14, "a" * 64)
            with sqlite3.connect(output) as result:
                self.assertEqual(result.execute("SELECT * FROM tiles").fetchall(), [(2, 2, 2, b"\x01\x02\x03")])
                metadata = dict(result.execute("SELECT * FROM metadata"))
                self.assertEqual(metadata["format"], "pbf")
                self.assertEqual(metadata["minzoom"], "2")
                self.assertIn("OpenStreetMap", metadata["attribution"])
            self.assertEqual(info["sha256"], hashlib.sha256(output.read_bytes()).hexdigest())
            self.assertEqual(info["tiles"], 1)
            with self.assertRaises(FileExistsError):
                TOOL["subset"](source, output, "Fixture", box(29, 29, 32, 33), 0, 14, "a" * 64)
            self.assertEqual(info["sha256"], hashlib.sha256(output.read_bytes()).hexdigest())


if __name__ == "__main__":
    unittest.main()
