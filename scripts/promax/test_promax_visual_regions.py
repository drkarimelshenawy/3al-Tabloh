import unittest

from PIL import Image

from promax_visual_matrix import region_diagnostics
from promax_visual_pair import measure


class VisualRegionTests(unittest.TestCase):
    def test_all_pixels_count_exactly_once_with_odd_dimensions(self):
        for size in ((11, 17), (19, 13)):
            reference = Image.new('RGB', size, (22, 33, 44))
            actual = reference.copy()
            actual.paste((180, 22, 70), (0, 0, 3, 4))
            actual.putpixel((size[0] - 1, size[1] - 1), (120, 200, 80))
            zones = region_diagnostics(reference, actual)
            full = measure(reference, actual)
            self.assertEqual(len(zones), 12)
            self.assertEqual(sum(z['compared'] for z in zones), full['compared'])
            self.assertEqual(sum(z['matched'] for z in zones), full['matched'])
            self.assertEqual(zones[-1]['mismatched'], 1)
            self.assertTrue(all('pixelGatePassed' not in z for z in zones))

    def test_unaligned_and_tiny_frames_are_rejected(self):
        self.assertRaises(ValueError, region_diagnostics, Image.new('RGB', (4, 5)),
                          Image.new('RGB', (5, 4)))
        tiny = Image.new('RGB', (3, 3))
        self.assertRaises(ValueError, region_diagnostics, tiny, tiny)
