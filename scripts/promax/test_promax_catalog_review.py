import unittest
from promax_catalog_review import compare, label


class CatalogReviewTest(unittest.TestCase):
    def test_sources_union_and_no_fitment(self):
        ref = {'makes': {'Hyundai': ['Elantra', 'ELANTRA', 'New'], 'Yamaha': ['MT-07']}}
        car = [{'en': 'HYUNDAI', 'models': [{'n': 'Elantra'}, {'n': 'Elantra'}]}]
        garage = [{'english': 'Yamaha', 'kind': 'motorcycle', 'models': ['MT 07']}]
        market = {'models': [{'make': 'Hyundai', 'model': 'Elantra'}]}
        out = compare(ref, car, garage, market)
        self.assertEqual(out['counts'], {'referenceUniqueLabels': 3, 'existingLabels': 2, 'unmatchedLabels': 1})
        self.assertEqual(out['baselineUniqueLabels'], 2)
        self.assertEqual(len(out['rows'][0]['matches']), 2)
        self.assertEqual(out['rows'][2]['matches'][0]['kind'], 'motorcycle')
        self.assertTrue(all(not r['autoMerge'] and not r['fitmentVerified'] for r in out['rows']))

    def test_alias_does_not_silently_merge(self):
        result = compare({'makes': {'VW': ['Golf']}, 'aliases': {'VW': 'Volkswagen'}},
                         [{'en': 'Volkswagen', 'models': [{'n': 'Golf'}]}], [], {'models': []})
        self.assertEqual(result['rows'][0]['status'], 'unmatched-label')
        self.assertEqual(result['aliases'][0]['status'], 'review-required')

    def test_invalid_labels_fail_closed(self):
        for value in (' ', '', None):
            with self.assertRaises(ValueError):
                label(value)

    def test_same_model_different_makes_not_equal(self):
        result = compare({'makes': {'A': ['X']}}, [{'en': 'B', 'models': [{'n': 'X'}]}], [], {'models': []})
        self.assertEqual(result['counts']['unmatchedLabels'], 1)


if __name__ == '__main__':
    unittest.main()
