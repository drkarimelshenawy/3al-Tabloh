"""No design assets in fixtures: solid synthetic pixels check score semantics."""
import unittest
from PIL import Image
from promax_visual_pair import measure


class TestVisualPair(unittest.TestCase):
    def setUp(self):
        self.ref = Image.new('RGB', (10, 10), (80, 91, 105))

    def test_identical_passes_numeric_check_not_visual_approval(self):
        result = measure(self.ref, self.ref.copy())
        self.assertEqual(result['similarityPercent'], 100)
        self.assertTrue(result['pixelGatePassed'])
        self.assertFalse(result['visualApproval'])

    def test_exact_gate_and_channel_tolerance(self):
        actual = self.ref.copy()
        actual.putpixel((0, 0), (88, 91, 105))
        for x in (1, 2):
            actual.putpixel((x, 0), (89, 91, 105))
        self.assertTrue(measure(self.ref, actual)['pixelGatePassed'])
        actual.putpixel((3, 0), (89, 91, 105))
        self.assertFalse(measure(self.ref, actual)['pixelGatePassed'])

    def test_no_resizing_or_transparent_comparisons(self):
        with self.assertRaisesRegex(ValueError, 'unaligned'):
            measure(self.ref, self.ref.resize((11, 10)))
        with self.assertRaisesRegex(ValueError, 'opaque'):
            measure(self.ref, self.ref.convert('RGBA'))

    def test_mask_union_cannot_hide_more_than_a_tenth(self):
        actual = Image.new('RGB', self.ref.size, 'black')
        mask = Image.new('L', self.ref.size, 255)
        for x in range(10):
            mask.putpixel((x, 0), 0)
        self.assertEqual(measure(self.ref, actual, mask)['compared'], 90)
        mask.putpixel((0, 1), 0)
        with self.assertRaisesRegex(ValueError, '10%'):
            measure(self.ref, actual, mask)
        mask.putpixel((0, 1), 128)
        with self.assertRaisesRegex(ValueError, 'binary'):
            measure(self.ref, actual, mask)


if __name__ == '__main__':
    unittest.main()
