import json
import tempfile
import unittest
from pathlib import Path
from promax_visual_matrix import capture_context


class CaptureContextTest(unittest.TestCase):
    def test_requires_exact_capture_hash_theme_viewport_and_known_state(self):
        with tempfile.TemporaryDirectory() as tmp:
            image = Path(tmp, 'stage.png')
            sidecar = image.with_suffix('.json')
            sha = 'a' * 64
            ctx = dict(schema='promax-browser-capture/1', imageSha256=sha,
                       theme='cm-app-carmate', viewport=[541, 902], language='ar',
                       display='dark-blue', map='off', weather='unavailable',
                       prayer='unavailable', media='idle', reading='gps-fixture')
            read = lambda: capture_context(image, sha, 'app-carmate', '541-902')
            self.assertEqual(read(), {'state': 'not-recorded'})
            sidecar.write_text(json.dumps(ctx))
            self.assertEqual(read()['state'], 'recorded')
            for key, invalid in [('imageSha256', 'b' * 64), ('theme', 'cm-light'),
                                 ('viewport', [810, 398]), ('weather', ['forecast'])]:
                sidecar.write_text(json.dumps({**ctx, key: invalid}))
                self.assertEqual(read(), {'state': 'invalid'})
            sidecar.write_bytes(b' ' * 4097)
            self.assertEqual(read(), {'state': 'invalid'})


if __name__ == '__main__':
    unittest.main()
