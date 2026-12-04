"""Publish the public source evidence belonging to each terminal Bait address."""
from hashlib import sha256


def detail_assets(source, body, common):
    groups = {}
    places = {}
    for route in source['routes']:
        address = route.get('address')
        if (not isinstance(address, str) or not address or set(address) - set('wxyz')
                or not isinstance(route.get('path'), str)):
            # The native historical fold also omits a route with no spatial identity.
            continue
        focus = address[:-2]
        if focus not in groups:
            packet = {'version': 1, 'focus': focus, 'generation': source.get('updated_at'),
                      'files': [], 'places': {}}
            groups[focus] = (packet, {})
        packet, files = groups[focus]
        if address in packet['places'] or route['path'] in places:
            raise ValueError('duplicate Bait identity in address evidence')
        rows = []
        packet['places'][address] = {'path': route['path'], 'events': rows}
        places[route['path']] = packet, files, rows

    for event in source['encounters']:
        # Unassigned encounters remain in the canonical feed. A Bait receipt
        # can attest only to an encounter whose public path belongs to it.
        place = places.get(event.get('path'))
        if place is None:
            continue
        packet, files, rows = place
        capture = event.get('source_file')
        if capture not in files:
            files[capture] = len(files)
            packet['files'].append(capture)
        rows.append([event.get('t'), event.get('method'), event.get('status'),
                     files[capture], event.get('source_index')])

    assets = {}
    for focus, (packet, _) in groups.items():
        key = sha256(focus.encode('ascii')).hexdigest()
        if key in assets:
            raise ValueError('address evidence filename collision')
        assets[key] = packet
    return assets
