"""Crawlerbait owns projection acceptance and its explicit full-source witness."""
from bisect import bisect_right
from datetime import datetime, timezone
from pathlib import Path
from types import SimpleNamespace
import json
import re
import subprocess


def _local_module(body, member):
    path = body / member
    namespace = {'__file__': str(path), '__name__': 'crawlerbait_owned_validation'}
    exec(compile(path.read_bytes(), str(path), 'exec'), namespace)
    return namespace


def validate(data, body, common):
    # Ordinary discovery checks the existing public carrier, not all source history.
    # Full-source and independent runtime obligations run once through the witness.
    if not isinstance(data, dict) or data.get('source') != 'crawlerbait/x/state.json':
        raise ValueError('Crawlerbait projection source boundary changed')
    for key in ('routes', 'crawlers', 'encounters'):
        if not isinstance(data.get(key), list):
            raise ValueError(f'Crawlerbait projection {key} is not a population')
    return data


def _epoch(value):
    if not isinstance(value, str):
        return None
    try:
        dt = datetime.fromisoformat(value.replace('Z', '+00:00'))
        delta = dt.astimezone(timezone.utc)-datetime(1970,1,1,tzinfo=timezone.utc)
        return (delta.days*86400+delta.seconds)*1000+delta.microseconds//1000
    except (ValueError, OverflowError):
        return None


def _event_act(event):
    try:
        status = float(event.get('status') or 0)
    except (ValueError, TypeError):
        status = 0
    read = str(event.get('method') or '').upper() in ('GET','HEAD','OPTIONS')
    if not read and 0 < status < 300:
        return 1
    return 2 if not read or 400 <= status < 500 else 0


def _legacy_replay(data):
    # Older projections can have an unjoined event or a waypoint at an earlier
    # address. Preserve those display inputs without publishing capture rows.
    routes, crawlers = data['routes'], data['crawlers']
    places = {r['path']: i for i,r in enumerate(routes)}
    beings = {c['id']: i for i,c in enumerate(crawlers)}
    def fields(row, keys):
        return {k:row[k] for k in keys if k in row}
    return {'format':'crawlerbait-legacy-display-v1',
            **fields(data, ('source','summary','updated_at','raw_capture_start','raw_capture_end')),
            'routes':[fields(r,('path','address','href','first_seen','legacy_404_observations')) for r in routes],
            'crawlers':[fields(c,('id','kind','events','genome')) for c in crawlers],
            'records':[[e.get('t'), beings.get(e.get('crawler'),e.get('crawler')),
                        places.get(e.get('path'),e.get('path')), e.get('bait_address'),_event_act(e)]
                       for e in data['encounters']]}


def opening_projection(data, body, common):
    """Publish all-time renderer indexes; capture receipts belong to their Baits."""
    routes, crawlers = data['routes'], data['crawlers']
    def birth_key(r):
        t = _epoch(r.get('first_seen'))
        if r.get('legacy_404_observations', 0) > 0:
            return (0, 0)
        return (1, t) if t else (2, 0)
    routes = sorted(routes, key=birth_key)
    by_path = {r['path']: i for i, r in enumerate(routes)}
    by_id = {c['id']: i for i, c in enumerate(crawlers)}
    if len(by_path)!=len(routes) or len(by_id)!=len(crawlers):
        raise ValueError('Crawlerbait replay needs distinct public identities')
    if any(not isinstance(r.get('address'), str) or not re.fullmatch('[wxzy]+', r['address']) for r in routes):
        return _legacy_replay(data)
    if len({r['address'] for r in routes})!=len(routes):
        raise ValueError('Crawlerbait replay needs distinct final addresses')
    rows, visits = [[] for _ in crawlers], [[] for _ in routes]
    first = None
    for order, e in enumerate(data['encounters']):
        t, ri, bi = _epoch(e.get('t')), by_path.get(e.get('path')), by_id.get(e.get('crawler'))
        if t is None or ri is None or bi is None or routes[ri]['address'] != e.get('bait_address'):
            return _legacy_replay(data)
        first = t if first is None else min(t, first)
        act = _event_act(e)
        fed, probed = act==1, act==2
        rows[bi].append((t, order, ri, fed, probed))

    first = first or 0
    times, places, beings, sessions = [], [], [], []
    for bi, group in enumerate(rows):
        c = crawlers[bi]
        group.sort(key=lambda row: row[0])
        start = len(times)
        feeder = prober = None
        previous = None
        for t, order, ri, fed, probed in group:
            slot = len(times)
            elapsed = t-first
            second = (elapsed+500)//1000
            if previous is None or second-previous > 8*3600:
                sessions.append([second, bi, slot, slot+1])
            else:
                sessions[-1][3] = slot+1
            previous = second
            if fed and feeder is None:
                feeder = slot
            if probed and prober is None:
                prober = slot
            times.append(elapsed)
            places.append(ri)
            visits[ri].append((t, order, slot))
        beings.append([c['id'], c.get('kind'), c.get('genome'), c.get('events'), start, len(times), feeder, prober])
    sessions.sort(key=lambda row: row[0])
    ends = [being[5] for being in beings]
    reef_first = None
    for group in visits:
        group.sort()
        if len(group) < 2:
            continue
        founder = bisect_right(ends, group[0][2])
        for t, _, slot in group[1:]:
            if bisect_right(ends, slot) != founder:
                reef_first = t if reef_first is None else min(reef_first, t)
                break
    # Children of a prefix keep the birth ordinals of its original places.
    # A sole all-time occupant terminates the branch. Ordinals within a clock
    # tie are not an ordering claim; an entering walk resolves that tie locally.
    branches = {}
    todo = [('', list(range(len(routes))))]
    while todo:
        prefix, members = todo.pop()
        if prefix and len(members)==1:
            continue
        groups, digits = {}, []
        for ordinal in members:
            a = routes[ordinal]['address']
            if not isinstance(a,str) or len(prefix)>=len(a) or a[len(prefix)] not in 'wxzy':
                raise ValueError('Crawlerbait replay needs valid, prefix-free final addresses')
            digit = a[len(prefix)]
            digits.append(digit)
            groups.setdefault(digit, []).append(ordinal)
        branches[prefix] = ''.join(digits)
        todo.extend((prefix+gene, group) for gene, group in groups.items())
    return {
        'format': 'crawlerbait-index-v2',
        **{k: data[k] for k in ('source','summary','updated_at','raw_capture_start','raw_capture_end') if k in data},
        'origin': first, 'reefFirst': reef_first, 'places': [[r['path'], r['address'], r.get('first_seen'), r.get('legacy_404_observations')] for r in routes],
        'receipts': {i:r.get('href') for i,r in enumerate(routes) if r.get('href') != '/crawlerbait/bait'+r['path']+'/'},
        'beings': beings, 'elapsedMs': times, 'placeByEvent': places,
        'visits': [[slot for _,_,slot in group] for group in visits],
        'sessions': [[bi,start,end] for _,bi,start,end in sessions],
        'branches': branches,
    }


def validate_body(body, common):
    crawler = Path(body)
    manifest = json.loads((crawler / 'site.json').read_text(encoding='utf-8'))
    pathmembrane = SimpleNamespace(**_local_module(crawler, 'z/path_membrane.py'))
    count = 0
    def check(condition, why):
        nonlocal count
        count += 1
        if not condition:
            raise AssertionError(why)

    # Crawlerbait must be an actual independently re-enterable holon, not a loose site module.
    cindex=common['load_yaml'](crawler/'INDEX.yaml'); common['validate_index'](cindex)
    check({g:cindex[g]['noun'] for g in 'wxzy'}=={'w':'Baits','x':'Traces','y':'Membrane','z':'Tide'},'Crawlerbait local phenotype changed')
    common['validate_cambium'](common['load_yaml'](crawler/'_cambium.yaml'),'crawlerbait/_cambium.yaml')
    check((crawler/'RITUALS'/'crawlerbait'/'RITUAL.md').is_file(),'Crawlerbait local ritual receptor missing')
    for shell in ('_stomach','_feed','_root','_waste'):
        check((crawler/shell).is_dir(),f'Crawlerbait lifecycle shell missing {shell}')
    for gene in 'wxzy':
        check((crawler/gene).is_dir(),f'Crawlerbait realized child missing {gene}')
    forbidden_loose={'bait','projection.json','render.js','style.css','tide.py'}
    check(not ({p.name for p in crawler.iterdir()} & forbidden_loose),'Crawlerbait active tissue leaked into differentiated root')
    check(manifest['projection']=='y/projection.json' and manifest['renderer']=='y/render.js' and manifest['style']=='y/style.css','Crawlerbait site membrane does not point into Membrane tissue')
    check((crawler/'x'/'state.json').is_file(),'Crawlerbait derived trace state missing')
    check((crawler/'x'/'checkpoint.json').is_file(),'Crawlerbait trace checkpoint missing')
    check((crawler/'x'/'cursor.json').is_file(),'Crawlerbait capture cursor missing')
    check((crawler/'x'/'captures'/'manifest.json').is_file(),'Crawlerbait capture manifest missing')
    check((crawler/'y'/'policy.json').is_file(),'Crawlerbait membrane policy missing')
    crawler_style=(crawler/'y'/'style.css').read_text(encoding='utf-8')
    check('top:calc(var(--display-safe-top)' not in crawler_style and 'bottom:calc(var(--display-safe-bottom)' not in crawler_style,'Crawlerbait retained direct safe-area pixel authority instead of canonical UI fields')
    policy=json.loads((crawler/'y'/'policy.json').read_text(encoding='utf-8'))
    recognition=policy.get('recognition') or {}
    phenotype=policy.get('phenotype') or {}
    query_policy=policy.get('query') or {}
    check((crawler/'y'/'path-policy.json').is_file(),'Crawlerbait organism-local path policy missing')
    path_policy=json.loads((crawler/'y'/'path-policy.json').read_text(encoding='utf-8'))
    check(
        policy.get('version')==6
        and recognition.get('scheme')=='hmac-sha256'
        and recognition.get('domain')=='crawlerbait:clientIP:v1'
        and recognition.get('key_epoch')=='v1'
        and recognition.get('literal_client_ip_persisted') is False
        and recognition.get('network_pseudonym_persisted') is False
        and recognition.get('exact_user_agent_persisted') is False
        and recognition.get('public_identity')=='opaque artwork-local beingId',
        'Crawlerbait private-recognition policy drifted'
    )
    check(
        query_policy.get('captured') is False
        and query_policy.get('field')=='clientRequestQuery',
        'Crawlerbait query exclusion policy drifted'
    )
    check(
        phenotype.get('raw_provider_values_persisted') is False
        and phenotype.get('exact_event_join_claimed') is False,
        'Crawlerbait phenotype publication policy drifted'
    )
    check(
        path_policy.get('domain')=='crawlerbait:path:v1'
        and path_policy.get('raw_unoffered_path_persisted') is False
        and path_policy.get('crawlerbait_owned_public_paths_literal') is True
        and path_policy.get('offered_resolution')=='crawlerbait-owned-public-surface-v1'
        and path_policy.get('foreign_site_holon_paths_literal') is False
        and path_policy.get('host_public_artifact_traversed') is False,
        'Crawlerbait public path policy drifted'
    )
    check((crawler/'z'/'capture.py').is_file(),'Crawlerbait provider capture missing')
    check((crawler/'z'/'path_membrane.py').is_file(),'Crawlerbait organism-local path membrane missing')
    check((crawler/'z'/'migrate_owned_path_membrane.py').is_file(),'Crawlerbait organism-boundary migration enzyme missing')
    check((crawler/'z'/'tide.py').is_file(),'Crawlerbait local tide missing')
    check((crawler/'z'/'replay.py').is_file(),'Crawlerbait local replay missing')
    check(not (crawler/'z'/'provider_raw_once.py').exists(),'obsolete one-time provider-raw freezer still exists')
    check(not (crawler/'y'/'provider-raw-public.pem').exists(),'obsolete provider-raw encryption key still exists')
    check(not (crawler/'z'/'backfill.py').exists(),'Crawlerbait historical backfill remains active physiology')
    check((crawler/'y'/'public'/'crawlerbait'/'index.html').is_file(),'Crawlerbait membrane public reef missing')

    checkpoint=json.loads((crawler/'x'/'checkpoint.json').read_text(encoding='utf-8'))
    cursor=json.loads((crawler/'x'/'cursor.json').read_text(encoding='utf-8'))
    trace_state=json.loads((crawler/'x'/'state.json').read_text(encoding='utf-8'))
    checkpoint_end=checkpoint.get('last_complete_end')
    check(isinstance(checkpoint_end,str),'Crawlerbait legacy checkpoint has no explicit end')
    check(cursor.get('version')==2 and cursor.get('source')=='cloudflare:httpRequestsAdaptive','Crawlerbait cursor is not canonical raw-traffic generation 2')
    path_state=cursor.get('path_privacy') or {}
    legacy_path_migrated=path_state.get('domain')=='crawlerbait:path:v1'
    path_migrated=(
        legacy_path_migrated
        and path_state.get('offered_resolution')==pathmembrane.OFFERED_RESOLUTION
    )
    if legacy_path_migrated:
        check((checkpoint.get('privacy_migration') or {}).get('exact_user_agents_removed') is True,'Crawlerbait legacy checkpoint still carries readable User-Agent law')
        check(all('signatures' not in route for route in (checkpoint.get('routes') or {}).values()),'Crawlerbait legacy checkpoint still contains UA signature maps')
        check(all(pathmembrane.public_path_shape_valid(path) for path in (checkpoint.get('routes') or {})),'Crawlerbait legacy checkpoint contains an unmediated public path')

    legacy=sorted((crawler/'x'/'captures').glob('*.capture.json'))
    expected=checkpoint_end
    for capture in legacy:
        value=json.loads(capture.read_text(encoding='utf-8'))
        window=value.get('window') or {}
        provider=(value.get('provider_response') or {})
        zones=provider.get('data',{}).get('viewer',{}).get('zones',[])
        groups=value.get('groups') if value.get('version')==1 else (zones[0].get('groups') if len(zones)==1 else None)
        check(value.get('source')=='cloudflare:httpRequestsAdaptiveGroups' and isinstance(groups,list),f'invalid legacy 404 capture {capture.name}')
        check(window.get('start')==expected,f'Crawlerbait legacy 404 gap before {capture.name}')
        expected=window.get('end')
    check(cursor.get('legacy_404_last_capture_end')==expected,'legacy 404 cursor diverged from preserved captures')
    if legacy_path_migrated:
        check(not legacy,'privacy-migrated legacy checkpoint still depends on raw capture carriers')

    raw_captures=sorted((crawler/'x'/'captures').glob('*.traffic.json'))
    raw_expected=None
    identity_fingerprints=set()
    for capture in raw_captures:
        value=json.loads(capture.read_text(encoding='utf-8'))
        window=value.get('window') or {}
        zones=(value.get('published_response') or {}).get('data',{}).get('viewer',{}).get('zones',[])
        records=zones[0].get('records') if len(zones)==1 else None
        version=value.get('version')
        check(
            version in (4,5)
            and value.get('source')=='cloudflare:httpRequestsAdaptive'
            and value.get('semantic_filters')==[]
            and isinstance(records,list),
            f'invalid whole-traffic capture {capture.name}'
        )
        if version==4:
            transform=(value.get('publication_transform') or {}).get('clientIP') or {}
            check(
                transform.get('scheme')=='hmac-sha256'
                and transform.get('domain')=='crawlerbait:clientIP:v1'
                and transform.get('key_epoch')=='v1'
                and transform.get('published_field')=='clientIPIdentity'
                and transform.get('literal_persisted') is False
                and transform.get('equality_preserved_within_key_epoch') is True,
                f'invalid legacy clientIP identity transform in {capture.name}'
            )
            fingerprint=transform.get('key_fingerprint')
            check(isinstance(fingerprint,str) and len(fingerprint)==16,f'missing identity-key fingerprint in {capture.name}')
            identity_fingerprints.add(fingerprint)
            if 'clientIP' in (value.get('advertised_fields') or []):
                for record_index,record in enumerate(records):
                    check('clientIP' not in record,f'literal clientIP persisted in {capture.name} record {record_index}')
                    check('clientIPIdentity' in record,f'clientIPIdentity missing in legacy {capture.name} record {record_index}')
        else:
            transform=(value.get('publication_transform') or {}).get('beingId') or {}
            check(
                transform.get('network_pseudonym_persisted') is False
                and transform.get('exact_user_agent_persisted') is False
                and transform.get('literal_client_ip_persisted') is False,
                f'private recognition leaked by transform declaration in {capture.name}'
            )
            fingerprint=transform.get('key_fingerprint')
            if isinstance(fingerprint,str):
                check(len(fingerprint)==16,f'invalid identity-key fingerprint in {capture.name}')
                identity_fingerprints.add(fingerprint)
            historical=value.get('historical_migration') or {}
            check(
                'clientRequestQuery' in (value.get('never_captured_fields') or [])
                or historical.get('query_value_removed') is True,
                f'query exclusion/removal is not witnessed in {capture.name}'
            )
            expected_fields={'datetime','beingId','clientRequestPath','clientRequestHTTPMethodName','edgeResponseStatus'}
            for record_index,record in enumerate(records):
                check(set(record)==expected_fields,f'non-metabolized public fields remain in {capture.name} record {record_index}')
                check(isinstance(record.get('beingId'),str) and bool(record.get('beingId')),f'opaque beingId missing in {capture.name} record {record_index}')
                for forbidden in ('clientIP','clientIPIdentity','userAgent','clientRequestQuery'):
                    check(forbidden not in record,f'{forbidden} leaked in {capture.name} record {record_index}')
                if path_migrated:
                    check(pathmembrane.public_path_shape_valid(str(record.get('clientRequestPath') or '')),f'unmediated request path leaked in {capture.name} record {record_index}')
        if raw_expected is not None:
            check(window.get('start')==raw_expected,f'Crawlerbait raw traffic gap before {capture.name}')
        raw_expected=window.get('end')
    if raw_captures:
        check(len(identity_fingerprints)<=1,'multiple HMAC key fingerprints split one raw identity epoch')
        cursor_identity=cursor.get('identity') or {}
        cursor_fingerprint=cursor_identity.get('key_fingerprint') or (cursor_identity.get('clientIP') or {}).get('key_fingerprint')
        if identity_fingerprints:
            check(cursor_fingerprint in identity_fingerprints,'cursor identity key diverged from captured identity epoch')
        check(cursor.get('raw_last_capture_end')==raw_expected,'raw traffic cursor is not exactly covered by immutable captures')
        check(trace_state.get('version') in (5,6) and trace_state.get('raw_capture_end')==raw_expected,'derived whole-traffic state is stale')
        check((crawler/'y'/'public'/'crawlerbait'/'traffic.json').is_file(),'public metabolized traffic manifest missing')
    else:
        check(cursor.get('raw_last_capture_end') is None,'raw cursor advanced without any canonical traffic capture')
        check(trace_state.get('version') in (4,5,6),'transitional trace state has unknown generation')

    retained=crawler/'x'/'retained-bootstrap'
    if (retained/'seal.json').is_file():
        seal=json.loads((retained/'seal.json').read_text(encoding='utf-8'))
        check(seal.get('sealed') is True,'Crawlerbait retained-history archive is not sealed')
        check((retained/'provider-settings.json').is_file(),'Crawlerbait retained-history provider settings missing')
        if legacy_path_migrated:
            check(seal.get('raw_carriers_retired') is True,'Crawlerbait retained raw bootstrap carriers were not retired after privacy migration')
            check(not list(retained.glob('*.raw.json')),'Crawlerbait retained-bootstrap still contains readable raw files')
            check(seal.get('current_evidence')=='../checkpoint.json','Crawlerbait retained-bootstrap seal does not point at coalesced checkpoint evidence')
        else:
            files=seal.get('files')
            check(isinstance(files,list) and files,'Crawlerbait retained-history seal has no raw files')
            for name in files:
                raw=retained/name
                check(raw.is_file(),f'Crawlerbait retained-history raw file missing {name}')
                value=json.loads(raw.read_text(encoding='utf-8'))
                zones=(value.get('provider_response') or {}).get('data',{}).get('viewer',{}).get('zones',[])
                check(value.get('source')=='cloudflare:httpRequestsAdaptiveGroups' and len(zones)==1 and isinstance(zones[0].get('groups'),list),f'invalid retained raw provider payload {name}')
    bait_dirs=[p for p in (crawler/'w').iterdir() if p.is_dir()]
    check(bool(bait_dirs),'Crawlerbait bait-space has no addressed bait body')
    for locus in bait_dirs:
        check(len(locus.name)>1 and locus.name[0]=='w' and set(locus.name[1:])<=set('wxzy'),f'Crawlerbait bait-space carrier is not a raw tetrahedral address: {locus.name}')
        check({p.name for p in locus.iterdir()}=={'bait.json'},f'Crawlerbait bait-space locus {locus.name} contains non-bait tissue')

    return {'checks': count, 'traffic_captures': len(raw_captures)}


def detail_assets(data, body, common):
    assets = _local_module(body, 'y/address_evidence.py')['detail_assets'](data, body, common)
    opening = opening_projection(data, body, common)
    if opening.get('reefFirst') is not None:
        compiled = subprocess.run(
            ['node', str(body / 'y/growth-index.cjs')],
            input=json.dumps(opening, ensure_ascii=False, separators=(',', ':')).encode(),
            capture_output=True, check=True,
        )
        assets.update(json.loads(compiled.stdout))
    return assets
