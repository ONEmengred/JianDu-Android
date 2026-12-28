#!/usr/bin/env python3
"""Create a source archive of the current project from a fixed file list."""
import argparse
import io
from pathlib import Path
from string import ascii_lowercase
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
FILES = (
    '.gitattributes', '.gitignore', '.github/workflows/release.yml', '.github/dependabot.yml',
    'README.md', 'build.gradle', 'settings.gradle', 'gradle.properties',
    'package.json', 'pnpm-lock.yaml', 'pnpm-workspace.yaml', 'app/build.gradle',
    'gradlew', 'gradlew.bat', 'gradle/wrapper/gradle-wrapper.jar', 'gradle/wrapper/gradle-wrapper.properties',
    'app/src/main/AndroidManifest.xml',
    'app/src/main/java/cn/jiandu/reader/AppInfo.java',
    'app/src/main/java/cn/jiandu/reader/ReaderActivity.java',
    'app/src/main/java/cn/jiandu/reader/NasaClient.java',
    'app/src/main/java/cn/jiandu/reader/EbookClient.java',
    'app/src/main/java/cn/jiandu/reader/TranslationChannel.java',
    'app/src/main/res/drawable/ic_book.xml', 'app/src/main/res/xml/data_extraction_rules.xml',
    'app/src/main/res/values/styles.xml',
    'app/src/main/res/values/strings.xml', 'app/src/main/res/values-v27/styles.xml',
    'web/index.html', 'web/fixture.html', 'web/styles.css', 'web/app.js', 'web/backup.js',
    'web/bilingual.js', 'web/study.js', 'web/translation.js', 'web/difficulty.js', 'web/intake.js', 'web/pdfsplit.js',
    'web/wordtest.js', 'web/wordbank.js', 'web/catalog-snapshot.js',
    'web/discovery.js', 'web/nasa.js', 'web/dictionary.js', 'web/importer.js',
    'web/ebooks.js', 'web/splitter.js', 'web/stories.js', 'web/icon.svg', 'web/paper.svg', 'web/river.svg', 'web/stars.svg',
    'web/lex/LICENSE-ECDICT.txt', 'web/lex/LICENSE-npm.txt', 'web/lex/info.js',
    *(f'web/lex/{letter}.js' for letter in ascii_lowercase),
    'web/tiers/README.md', 'web/tiers/info.js',
    *(f'web/tiers/{letter}.js' for letter in ascii_lowercase),
    'web/vendor/LICENSE-fflate.txt', 'web/vendor/LICENSE-pdfjs-dist.txt',
    'web/vendor/pdf.js', 'web/vendor/worker.js', 'web/vendor/zip.js',
    'app/src/androidTest/java/cn/jiandu/reader/ReaderActivityTest.java',
    'tests/fixtures.py', 'tests/imports.cjs', 'tests/reader.cjs', 'tests/discovery.cjs',
    'tests/study.cjs', 'tests/notes.cjs', 'tests/storage.cjs', 'tests/ebooks.cjs', 'tests/split.cjs', 'tests/bilingual.cjs', 'tests/sources.cjs',
    'tests/backup.cjs', 'tests/consistency.cjs', 'tests/difficulty.cjs', 'tests/intake.cjs', 'tests/pdfsplit.cjs', 'tests/wordtest.cjs',
    'tests/epubcompat.cjs', 'tests/ui051.cjs', 'tests/translation.cjs',
    'tests/fixtures/difficulty.json',
    'tests/NasaClientTest.java', 'tests/EbookClientTest.java', 'tests/imports/gbk.txt', 'tests/imports/sample.txt',
    'tests/imports/sample.docx', 'tests/imports/sample.pptx', 'tests/imports/sample.pdf',
    'tests/imports/scan.pdf', 'tools/dictionary.py', 'tools/vendor.cjs',
    'tools/split_ebook.py', 'tools/split_ebook_README.md', 'tools/build_tiers.py', 'tools/build_wordtest.py', 'tools/build_catalog_snapshot.py',
    'tools/package-source.py',
)


def package(target: Path) -> None:
    if len(set(FILES)) != len(FILES):
        raise ValueError('Duplicate entry in source list')
    output = io.BytesIO()
    with ZipFile(output, 'w') as archive:
        for name in sorted(FILES):
            path = ROOT / name
            if path.resolve(strict=True) != path or not path.is_file() or not path.is_relative_to(ROOT):
                raise ValueError(f'Expected a regular project file: {name}')
            # Stable timestamps and permissions, independent of the local checkout.
            info = ZipInfo('JianDu/' + name)
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, path.read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)
    with ZipFile(output) as archive:
        if archive.testzip() is not None or archive.namelist() != ['JianDu/' + f for f in sorted(FILES)]:
            raise ValueError('Source archive failed verification')
    target.parent.mkdir(parents=True, exist_ok=True)
    with target.open('xb') as dest:
        dest.write(output.getbuffer())
    print(f'{target}: {len(FILES)} files, {target.stat().st_size} bytes')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('target', type=Path, help='New ZIP path. Existing files are never replaced.')
    package(parser.parse_args().target)
