#!/usr/bin/env python3
"""Build the bundled catalog snapshot (web/catalog-snapshot.js) from the public
awesome-english-ebooks GitHub repository.

The snapshot mirrors the shape of the runtime cache stored by web/app.js:
  window.CATALOG_SNAPSHOT = {generatedAt, generatedAtText, pubs: {<id>: {dirs, issues}}}

Only one GitHub Tree API request is needed when the repository is reachable
(`git/trees/master?recursive=1`). If that request is rate-limited or the tree
is truncated, the script falls back to the Contents API for the four
publication directories and their newest issue. If neither works it exits
non-zero without touching web/catalog-snapshot.js, so a stale file is never
presented as fresh.

Set GITHUB_TOKEN (or GH_TOKEN) in the environment to lift the anonymous
60 requests/hour limit for this build-time call; the app itself never asks
users for a token.
"""
import argparse
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'web' / 'catalog-snapshot.js'
TREE_CACHE = ROOT / '.dsh' / 'catalog-tree.json'
REPO = 'hehonghui/awesome-english-ebooks'
UA = 'JianDu-snapshot-builder/1.0 (+https://github.com/ONEmengred/JianDu-Android)'
TREE_URL = 'https://api.github.com/repos/{repo}/git/trees/{branch}?recursive=1'
CONTENTS_URL = 'https://api.github.com/repos/{repo}/contents/{path}?ref=master'

PUBS = (
    {'id': 'economist', 'dir': '01_economist',
     'issue_re': re.compile(r'^te_(\d{4})\.(\d{2})\.(\d{2})$'),
     'file': lambda date, ext: f'TheEconomist.{date}.{ext}', 'formats': ('epub', 'pdf'),
     'java_re': re.compile(r'^01_economist/te_(\d{4}\.\d{2}\.\d{2})/TheEconomist\.\1\.(epub|pdf)$')},
    {'id': 'new_yorker', 'dir': '02_new_yorker',
     'issue_re': re.compile(r'^(\d{4})\.(\d{2})\.(\d{2})$'),
     'file': lambda date, ext: f'new_yorker.{date}.{ext}', 'formats': ('epub', 'pdf'),
     'java_re': re.compile(r'^02_new_yorker/(\d{4}\.\d{2}\.\d{2})/new_yorker\.\1\.(epub|pdf)$')},
    {'id': 'atlantic', 'dir': '04_atlantic',
     'issue_re': re.compile(r'^(\d{4})\.(\d{2})\.(\d{2})$'),
     'file': lambda date, ext: f'Atlantic_{date}.{ext}', 'formats': ('epub', 'pdf'),
     'java_re': re.compile(r'^04_atlantic/(\d{4}\.\d{2}\.\d{2})/Atlantic_\1\.(epub|pdf)$')},
    {'id': 'wired', 'dir': '05_wired',
     'issue_re': re.compile(r'^(\d{4})\.(\d{2})\.(\d{2})$'),
     'file': lambda date, ext: f'wired_{date}.{ext}', 'formats': ('epub',),
     'java_re': re.compile(r'^05_wired/(\d{4}\.\d{2}\.\d{2})/wired_\1\.epub$')},
)


class ApiError(Exception):
    def __init__(self, status, message, headers=None):
        super().__init__(f'GitHub API {status}: {message}')
        self.status = status
        self.headers = headers or {}


def _token():
    return os.environ.get('GITHUB_TOKEN') or os.environ.get('GH_TOKEN') or ''


def api_get(url):
    headers = {
        'User-Agent': UA,
        'Accept': 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
    }
    token = _token()
    if token:
        headers['Authorization'] = 'Bearer ' + token
    request = urllib.request.Request(url, headers=headers)
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            return json.loads(response.read().decode('utf-8'))
    except urllib.error.HTTPError as error:
        detail = ''
        try:
            detail = error.read().decode('utf-8', 'replace')[:300]
        except Exception:
            pass
        raise ApiError(error.code, detail, dict(error.headers or {})) from None
    except urllib.error.URLError as error:
        raise ApiError(0, str(error.reason)) from None


def issue_meta(pub, name):
    match = pub['issue_re'].match(name)
    if not match:
        return None
    return f'{match.group(1)}.{match.group(2)}.{match.group(3)}'


def utc_midnight_ms(date_text):
    """Date.parse("YYYY-MM-DDT00:00:00Z") equivalent, independent of the local timezone."""
    import calendar
    return int(calendar.timegm(time.strptime(date_text, '%Y-%m-%d')) * 1000)


def files_for(pub, dir_name, blobs):
    """blobs: {file_name: size}. Returns files in the publication's format order."""
    date = dir_name[3:] if dir_name.startswith('te_') else dir_name
    files = []
    for ext in pub['formats']:
        name = pub['file'](date, ext)
        if name in blobs:
            size = blobs[name]
            files.append({
                'ext': ext,
                'name': name,
                'path': f"{pub['dir']}/{dir_name}/{name}",
                'size': int(size) if isinstance(size, (int, float)) and size >= 0 else 0,
            })
    return files


def issue_entry(pub, dir_name, files):
    date = issue_meta(pub, dir_name)
    return {
        'pub': pub['id'],
        'dir': dir_name,
        'date': date,
        'time': utc_midnight_ms(date.replace('.', '-')),
        'files': files,
    }


def build_from_tree(tree, pubs_out):
    blobs_by_dir = {}
    for item in tree:
        if item.get('type') != 'blob':
            continue
        path = item.get('path') or ''
        parts = path.split('/')
        if len(parts) != 3:
            continue
        pub_dir, issue_dir, name = parts
        blobs_by_dir.setdefault((pub_dir, issue_dir), {})[name] = item.get('size', 0)
    for pub in PUBS:
        issue_dirs = sorted(
            {issue for (pub_dir, issue) in blobs_by_dir if pub_dir == pub['dir'] and issue_meta(pub, issue)},
            reverse=True)
        if not issue_dirs:
            raise RuntimeError(f"No issue directories found in tree for {pub['id']} ({pub['dir']})")
        latest = None
        latest_files = []
        for candidate in issue_dirs:
            files = files_for(pub, candidate, blobs_by_dir.get((pub['dir'], candidate), {}))
            if files:
                latest, latest_files = candidate, files
                break
        if latest is None:
            raise RuntimeError(f"No downloadable files found in tree for {pub['id']}")
        pubs_out[pub['id']] = {'dirs': issue_dirs, 'issues': {latest: issue_entry(pub, latest, latest_files)}}


def build_from_contents(pubs_out):
    for pub in PUBS:
        rows = api_get(CONTENTS_URL.format(repo=REPO, path=pub['dir']))
        if not isinstance(rows, list):
            raise RuntimeError(f"Unexpected contents response for {pub['dir']}")
        issue_dirs = sorted(
            {row.get('name', '') for row in rows
             if isinstance(row, dict) and row.get('type') == 'dir' and issue_meta(pub, row.get('name', ''))},
            reverse=True)
        if not issue_dirs:
            raise RuntimeError(f"No issue directories found via contents for {pub['id']}")
        latest = None
        latest_files = []
        for candidate in issue_dirs:
            detail = api_get(CONTENTS_URL.format(repo=REPO, path=f"{pub['dir']}/{candidate}"))
            if not isinstance(detail, list):
                continue
            blobs = {row.get('name'): row.get('size', 0) for row in detail
                     if isinstance(row, dict) and row.get('type') == 'file'}
            files = files_for(pub, candidate, blobs)
            if files:
                latest, latest_files = candidate, files
                break
        if latest is None:
            raise RuntimeError(f"No downloadable files found via contents for {pub['id']}")
        pubs_out[pub['id']] = {'dirs': issue_dirs, 'issues': {latest: issue_entry(pub, latest, latest_files)}}


def validate(pubs_out):
    for pub in PUBS:
        entry = pubs_out.get(pub['id'])
        if not entry:
            raise RuntimeError(f"Missing publication {pub['id']}")
        if not entry['dirs']:
            raise RuntimeError(f"Empty dirs for {pub['id']}")
        if entry['dirs'] != sorted(entry['dirs'], reverse=True):
            raise RuntimeError(f"dirs not sorted newest-first for {pub['id']}")
        if len(entry['issues']) != 1:
            raise RuntimeError(f"Expected exactly the latest issue for {pub['id']}")
        for dir_name, issue in entry['issues'].items():
            if dir_name not in entry['dirs']:
                raise RuntimeError(f"Issue {dir_name} is not an issue dir for {pub['id']}")
            if not issue['files']:
                raise RuntimeError(f"No files for latest {pub['id']} issue")
            for item in issue['files']:
                if not pub['java_re'].match(item['path']):
                    raise RuntimeError(f"File path rejected by Java whitelist: {item['path']}")
                if not isinstance(item['size'], int):
                    raise RuntimeError(f"Non-integer size for {item['path']}")
            exts = [item['ext'] for item in issue['files']]
            if exts != sorted(exts, key=pub['formats'].index):
                raise RuntimeError(f"File order mismatch for {pub['id']}")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--output', type=Path, default=OUTPUT, help='snapshot JS path (default: web/catalog-snapshot.js)')
    args = parser.parse_args()

    pubs_out = {}
    source = None
    errors = []
    tree = None
    for branch in ('master', 'main'):
        try:
            data = api_get(TREE_URL.format(repo=REPO, branch=branch))
            if data.get('truncated'):
                errors.append(f'tree/{branch} truncated')
                continue
            tree = data.get('tree') or []
            source = f'git/trees/{branch}?recursive=1'
            break
        except ApiError as error:
            errors.append(f'tree/{branch}: {error}')
            if error.status not in (403, 404, 409, 429, 0):
                raise
    if tree is not None:
        try:
            build_from_tree(tree, pubs_out)
        except Exception as error:
            errors.append(f'tree parse: {error}')
            pubs_out = {}
            tree = None
    if not pubs_out:
        try:
            build_from_contents(pubs_out)
            source = 'contents API (per publication and newest issue)'
        except Exception as error:
            errors.append(f'contents: {error}')
            print('FAILED to build catalog snapshot; web/catalog-snapshot.js was not modified.', file=sys.stderr)
            for line in errors:
                print('  - ' + line, file=sys.stderr)
            return 1

    validate(pubs_out)
    now_ms = int(time.time() * 1000)
    snapshot = {
        'generatedAt': now_ms,
        'generatedAtText': time.strftime('%Y-%m-%d %H:%M', time.localtime(now_ms / 1000)),
        'pubs': pubs_out,
    }
    body = 'window.CATALOG_SNAPSHOT=' + json.dumps(snapshot, ensure_ascii=False, separators=(',', ':')) + ';\n'
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(body, encoding='utf-8')
    if tree is not None:
        TREE_CACHE.parent.mkdir(parents=True, exist_ok=True)
        TREE_CACHE.write_text(json.dumps(tree, ensure_ascii=False), encoding='utf-8')

    print(f'source: {source}')
    print(f'generatedAt: {now_ms} ({snapshot["generatedAtText"]})')
    print(f'wrote {args.output} ({len(body.encode("utf-8"))} bytes)')
    for pub in PUBS:
        entry = pubs_out[pub['id']]
        latest_dir = next(iter(entry['issues']))
        issue = entry['issues'][latest_dir]
        files = ', '.join(f"{f['name']} ({f['size']} B)" for f in issue['files'])
        print(f"  {pub['id']}: {len(entry['dirs'])} dirs, newest {latest_dir} -> {files}")
        if entry['dirs'][0] != latest_dir:
            print(f"  note: {pub['id']} newest dir {entry['dirs'][0]} has no downloadable files; "
                  f"snapshot issue is {latest_dir}")
    if errors:
        print('fallback notes:')
        for line in errors:
            print('  - ' + line)
    return 0


if __name__ == '__main__':
    sys.exit(main())
