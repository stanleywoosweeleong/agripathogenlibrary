"""Offline test: a retried citation is checked with its own quote, not another quote that shares its label and URL.
Run: python3 tests/citation-retry-test.py"""
import importlib.util, pathlib, sys
spec = importlib.util.spec_from_file_location('ac', pathlib.Path(__file__).parent.parent / 'scripts' / 'audit-citations.py')
ac = importlib.util.module_from_spec(spec); spec.loader.exec_module(ac)
items = [('rec source', 'https://example.org/p', 'quote that is on the page'),
         ('rec source', 'https://example.org/p', 'quote that is NOT on the page')]
calls = []
def fake(item):
    calls.append(item[2])
    return ('OK' if 'NOT' not in item[2] else 'NOT-FOUND'), item[0], item[1]
results = [('OK', 'rec source', 'https://example.org/p'), ('UNREACHABLE (URLError)', 'rec source', 'https://example.org/p')]
ac.retry_unreachable(items, results, check=fake, pause=0)
ok = calls == ['quote that is NOT on the page'] and results[1][0] == 'NOT-FOUND'
print('PASS' if ok else 'FAIL', 'retry checks the failed item\'s own quote', calls, results[1][0])
sys.exit(0 if ok else 1)
