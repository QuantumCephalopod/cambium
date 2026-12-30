"""Reconcile each emitted address receipt with the existing public encounter source."""
from collections import defaultdict
from hashlib import sha256
from pathlib import Path
import json
import sys

from address_evidence import detail_assets


def published(opening):
    source = json.loads(Path(__file__).with_name('projection.json').read_bytes())
    directory = opening.with_name(opening.name.replace('-opening.json', '-detail'))
    by_path = defaultdict(list)
    for event in source['encounters']:
        by_path[event['path']].append((event['t'], event.get('method'), event.get('status'),
                                       event.get('source_file'), event.get('source_index')))
    paths = {r['path']: r['address'] for r in source['routes']}
    seen = set()
    rows = 0
    # Growth and receipts share transport, while owning distinct schemas.
    for attachment in directory.glob('[0-9a-f]*.json'):
        packet = json.loads(attachment.read_bytes())
        assert packet['version'] == 1 and packet['generation'] == source.get('updated_at')
        focus = packet['focus']
        assert attachment.name == sha256(focus.encode('ascii')).hexdigest() + '.json'
        for address, place in packet['places'].items():
            path = place['path']
            assert address[:-2] == focus and paths[path] == address and path not in seen
            seen.add(path)
            actual = [(t, method, status, packet['files'][file], index)
                      for t, method, status, file, index in place['events']]
            assert actual == by_path[path], path
            rows += len(actual)
    assert seen == paths.keys()
    assert rows == sum(len(by_path[path]) for path in paths)


def arbitrary_depth():
    focus = 'wxyz' * 257
    source = {'routes': [{'path': '/a', 'address': focus + 'ww'},
                         {'path': '/b', 'address': focus + 'wx'},
                         {'path': '/legacy', 'address': 'y'},
                         {'path': '/unaddressed'}, {'path': '/invalid', 'address': 'other'}],
              'encounters': [{'path': '/a', 'bait_address': 'w', 'source_index': 0},
                             {'path': '/unaddressed'}, {'path': '/orphan'}]}
    packets = detail_assets(source, None, None)
    assert len(packets) == 2 and all(len(k) == 64 for k in packets)
    packet = packets[sha256(focus.encode('ascii')).hexdigest()]
    assert set(packet['places']) == {focus + 'ww', focus + 'wx'}
    assert packet['places'][focus + 'ww']['events'] == [[None, None, None, 0, 0]]
    assert packets[sha256(b'').hexdigest()]['places'] == {'y': {'path': '/legacy', 'events': []}}
    for duplicate in [{'path': '/duplicate', 'address': focus + 'ww'},
                      {'path': '/a', 'address': 'z'}]:
        try:
            detail_assets({**source, 'routes': [*source['routes'], duplicate]}, None, None)
        except ValueError as exc:
            assert 'duplicate' in str(exc)
        else:
            raise AssertionError('duplicate evidence identity was accepted')


if __name__ == '__main__':
    arbitrary_depth()
    published(Path(sys.argv[1]))
