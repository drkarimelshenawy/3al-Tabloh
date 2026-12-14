import unittest
from promax_catalog_review import compare, label


class CatalogReviewTest(unittest.TestCase):
    def test_sources_union_and_no_fitment(self):
        ref = {'makes': {'Hyundai': ['Elantra', 'ELANTRA', 'New'], 'Yamaha': ['MT-07']}}
        car = [{'en': 'HYUNDAI', 'models': [{'n': 'Elantra'}, {'n': 'Elantra'}]}]
        garage = [{'english': 'Yamaha', 'kind': 'motorcycle', 'models': ['MT 07']}]
        market = {'models': [{'make': 'Hyundai', 'model': 'Elantra'}]}
        out = compare(ref, car, garage, market)
        self.assertEqual(out['counts'], {'referenceUniqueLabels': 3, 'existingLabels': 2, 'unmatchedLabels': 1, 'carCatalogLabels': 1, 'nonCarOrMarketLabels': 1, 'possibleCarAliases': 0})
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


class TestEvidenceClasses(unittest.TestCase):
    def test_truck_or_market_label_never_counts_as_existing_car_catalog(self):
        report = compare({'makes':{'Test':['A','B','C']}},
                         [{'en':'Test','models':[{'n':'A'}]}],
                         [{'english':'Test','kind':'truck','models':['B']}],
                         {'models':[{'make':'Test','model':'C'}]})
        self.assertEqual(report['counts']['carCatalogLabels'],1)
        self.assertEqual(report['counts']['nonCarOrMarketLabels'],2)
        self.assertTrue(all(not row['fitmentVerified'] and not row['autoMerge'] for row in report['rows']))

    def test_alias_is_inert_and_conflicting_normalized_alias_is_excluded(self):
        car = [{'en':'Acme','models':[{'n':'M'}]}]
        src = {'makes':{'ACME Inc':['M']}, 'aliases':{'ACME Inc':'Acme'}}
        first = compare(src,car,[],{'models':[]})['rows'][0]
        self.assertEqual(first['scope'],'unmatched-label')
        self.assertEqual(first['aliasCandidates'],[{'source':'car-catalog','kind':'car'}])
        self.assertFalse(first['autoMerge'])
        src['aliases']['ACME-Inc']='Another'
        self.assertEqual(compare(src,car,[],{'models':[]})['rows'][0]['aliasCandidates'],[])
