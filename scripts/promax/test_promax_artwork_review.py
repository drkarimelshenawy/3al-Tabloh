import io
import json
import unittest
import zipfile

from promax_artwork_review import review
from promax_inventory import digest


def container(byte=b'0'):
    body = b'WEBP' + byte * 8
    return b'RIFF' + len(body).to_bytes(4, 'little') + body


def bundle(row_patch=None, broken=False, scenery='road'):
    base, mask = container(), container(b'1')
    row = {'id': 'valid-car', 'base': digest(base), 'mask': digest(mask), 'license': ''}
    row.update(row_patch or {})
    memory = io.BytesIO()
    with zipfile.ZipFile(memory, 'w') as archive:
        archive.writestr('assets/vehicle-art/catalog.json', json.dumps({'vehicles': [row]}))
        archive.writestr('assets/vehicle-art/files/' + digest(base) + '.webp', mask if broken else base)
        archive.writestr('assets/vehicle-art/files/' + digest(mask) + '.webp', mask)
        archive.writestr('assets/launcher-scenery/' + scenery + '.webp', base)
    return zipfile.ZipFile(memory)


class ArtworkReviewTest(unittest.TestCase):
    def test_declared_license_is_not_permission(self):
        with bundle({'license': 'claimed'}) as archive:
            report = review(archive)
        self.assertTrue(report['vehicleArt'][0]['licenseDeclared'])
        self.assertTrue(report['vehicleArt'][0]['containerVerified'])
        self.assertFalse(report['vehicleArt'][0]['redistributionApproved'])
        self.assertFalse(report['scenery'][0]['redistributionApproved'])

    def test_mismatched_hash_never_passes(self):
        with bundle(broken=True) as archive:
            with self.assertRaisesRegex(ValueError, 'hash mismatch'):
                review(archive)

    def test_invalid_paths_and_references_are_rejected(self):
        with bundle(scenery='../untrusted') as archive:
            with self.assertRaisesRegex(ValueError, 'invalid scenery path'):
                review(archive)
        with bundle({'base': '../injected'}) as archive:
            with self.assertRaisesRegex(ValueError, 'invalid artwork object reference'):
                review(archive)
