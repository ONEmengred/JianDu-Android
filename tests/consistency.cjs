'use strict';
// Keeps the version, publication catalogs and native/web allowed sources in sync.
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const read=file=>fs.readFileSync(file,'utf8');
const gradle=read('app/build.gradle');
const versionCode=Number(/versionCode\s+(\d+)/.exec(gradle)[1]);
const versionName=/'([0-9]+\.[0-9]+\.[0-9]+)'/.exec(/(?:^|\n)\s*versionName\s+('[^']+')/.exec(gradle)[1])[1];
const appInfo=read('app/src/main/java/cn/jiandu/reader/AppInfo.java');
assert.equal(Number(/VERSION_CODE\s*=\s*(\d+)/.exec(appInfo)[1]),versionCode,'AppInfo.VERSION_CODE');
assert.equal(/VERSION_NAME\s*=\s*"([^"]+)"/.exec(appInfo)[1],versionName,'AppInfo.VERSION_NAME');
assert.match(appInfo,/UA_PREFIX\s*=\s*"JianDu\/"\s*\+\s*VERSION_NAME/);
assert.match(appInfo,/USER_AGENT\s*=\s*UA_PREFIX\s*\+\s*" \(Android; offline reader\)"/);
assert.equal(JSON.parse(read('package.json')).version,versionName,'package.json version');
assert.doesNotMatch(read('app/src/main/java/cn/jiandu/reader/NasaClient.java'),/JianDu\/\d/);
assert.doesNotMatch(read('app/src/main/java/cn/jiandu/reader/EbookClient.java'),/JianDu\/\d/);
assert.doesNotMatch(read('app/src/main/java/cn/jiandu/reader/ReaderActivity.java'),/JianDu\/\d/);
const app=read('web/app.js');
assert.doesNotMatch(app,/试用版\s+\d+\.\d+\.\d+/,'about version must come from the Android User-Agent');
assert.match(app,/navigator\.userAgent\.match\(\/JianDu\\\/\(\[0-9\.\]\+\)\/\)/);
const readme=read('README.md');
assert.ok(readme.includes(`当前版本 **${versionName}**（\`versionCode\` ${versionCode}）`),'README current version');
assert.ok(read('CHANGELOG.md').includes(`## ${versionName} `),'CHANGELOG heading');
assert.ok(read('CHANGELOG.md').includes(`\`versionCode\` ${versionCode}`),'CHANGELOG versionCode');

// NASA-style feed sources: same ids, order and feed hosts in Java and web/nasa.js.
const nasaJava=read('app/src/main/java/cn/jiandu/reader/NasaClient.java');
const feedConst=/static final String FEED = "([^"]+)"/.exec(nasaJava)[1];
const javaFeeds=[...nasaJava.matchAll(/feeds\.put\("([a-z]+)",\s*(?:"([^"]+)"|(FEED))\)/g)].map(m=>({id:m[1],url:m[2]||feedConst}));
const ctx={};ctx.window=ctx;vm.createContext(ctx);
vm.runInContext(read('web/nasa.js')+';globalThis.__nasa=Nasa;',ctx);
const jsSources=Array.from(ctx.__nasa.sources,s=>({id:s.id,name:s.name,path:s.path}));
assert.deepEqual(jsSources.map(s=>s.id),javaFeeds.map(f=>f.id),'feed source ids/order');
const expectedHosts={nasa:'www.nasa.gov',owid:'ourworldindata.org',mit:'news.mit.edu',jstor:'daily.jstor.org',loc:'blogs.loc.gov',teachers:'blogs.loc.gov'};
for(const feed of javaFeeds){
  const url=new URL(feed.url);
  assert.equal(url.protocol,'https:',`${feed.id} feed uses https`);
  assert.equal(url.hostname,expectedHosts[feed.id],`${feed.id} feed host`);
}
for(const site of jsSources){
  const feed=javaFeeds.find(f=>f.id===site.id);
  assert.ok(feed,'feed for '+site.id);
  // Publication slugs never overlap between feeds on the same host.
  const other=javaFeeds.filter(f=>f.id!==site.id&&new URL(f.url).hostname===new URL(feed.url).hostname);
  for(const o of other)assert.notEqual(new URL(o.url).pathname,new URL(feed.url).pathname);
  assert.equal(site.path instanceof RegExp||Object.prototype.toString.call(site.path)==='[object RegExp]',true);
  // A feed URL must never be accepted as an article permalink.
  assert.equal(ctx.__nasa.permalink(feed.url),'',`${feed.id} feed URL must not be an article URL`);
}

// Ebooks: same publication ids/directories and per-issue file names in Java and web/ebooks.js.
const ebookCtx={window:{}};vm.createContext(ebookCtx);
vm.runInContext(read('web/ebooks.js')+';globalThis.__ebooks=window.Ebooks;',ebookCtx);
const ebooks=ebookCtx.__ebooks;
const ebookJava=read('app/src/main/java/cn/jiandu/reader/EbookClient.java');
assert.match(ebookJava,/awesome-english-ebooks\/contents\//);
assert.match(ebookJava,/raw\.githubusercontent\.com\/hehonghui\/awesome-english-ebooks\/master\//);
const javaFilePatterns=ebookJava.slice(ebookJava.indexOf('FILE_PATHS'),ebookJava.indexOf('};',ebookJava.indexOf('FILE_PATHS'))+2);
const javaPatternTexts=[...javaFilePatterns.matchAll(/Pattern\.compile\("([^"]+)"\)/g)].map(m=>m[1].replace(/\\\\/g,'\\'));
const catalogLine=ebookJava.slice(ebookJava.indexOf('CATALOG_PATH'),ebookJava.indexOf('private static final Pattern[] FILE_PATHS'));
assert.equal(ebooks.publications.length,javaPatternTexts.length,'publication count');
for(const pub of ebooks.publications){
  assert.ok(catalogLine.includes(`?${pub.dir.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}`)||ebookJava.includes(pub.dir),`${pub.dir} in CATALOG_PATH`);
  const date='2024.01.06',dir=pub.id==='economist'?`te_${date}`:date;
  const match=javaPatternTexts.map(p=>new RegExp(p)).find(re=>re.test(`${pub.dir}/${dir}/${pub.file(date,'epub')}`));
  assert.ok(match,`Java file pattern accepts ${pub.dir} epub ${pub.file(date,'epub')}`);
  const pdf=`${pub.dir}/${dir}/${pub.file(date,'pdf')}`;
  const pdfAccepted=javaPatternTexts.some(p=>new RegExp(p).test(pdf));
  assert.equal(pdfAccepted,pub.formats.includes('pdf'),`${pub.dir} pdf accepted matches web formats`);
  assert.equal(ebooks.issueMeta(pub,dir)?.date,date);
  assert.equal(ebooks.issueMeta(pub,'2024/01/06'),null);
  assert.equal(ebooks.issueMeta(pub,'not-an-issue'),null);
}
assert.equal(ebooks.fileMeta(ebooks.publications[0],'te_2024.01.06','TheEconomist.2024.01.06.epub',12).path,'01_economist/te_2024.01.06/TheEconomist.2024.01.06.epub');
assert.equal(ebooks.fileMeta(ebooks.publications[0],'te_2024.01.06','TheEconomist.2024.01.06.epub.bak',12),null);

// Release workflow: tests are not gated by version changes, and releases never overwrite assets.
const workflow=read('.github/workflows/release.yml');
assert.match(workflow,/^  pull_request:/m,'release workflow runs tests for pull requests');
assert.match(workflow,/^  test:\n(?:    .*\n)*?    steps:/m,'dedicated test job');
assert.match(workflow,/^  build-and-release:\n    needs: test\n    if: github\.event_name != 'pull_request'/m,'publish job depends on test and skips pull requests');
assert.ok(workflow.indexOf('name: Run web and protocol tests')<workflow.indexOf('name: Decide whether to build and release'),'web tests run before the version gate');
assert.doesNotMatch(workflow,/allow_existing|--clobber/,'existing release assets are never overwritten');
assert.match(workflow,/gh release upload "\$TAG" "\$apk"/,'upload has no clobber flag');
assert.match(workflow,/sha256sum/,'uploaded assets are verified by digest');
assert.match(read('tools/package-source.py'),/\.github\/workflows\/release\.yml/,'workflow is in the source package');
// Supply chain: every third-party action is pinned to a full commit SHA with a version comment.
for(const m of workflow.matchAll(/^\s*uses:\s*([^\s#]+)(?:\s+(.*))?$/gm)){
  const ref=m[1];
  assert.match(ref,/^[^@]+@[0-9a-f]{40}$/,`action ${ref} pinned to a commit SHA`);
}
assert.match(workflow,/actions\/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7/,'checkout pinned');
assert.match(workflow,/actions\/setup-java@d1374f8ac74474200d16ef8ecee22c7ae7a51880 # v6/,'setup-java pinned');
assert.match(workflow,/gradle\/actions\/setup-gradle@e8fca55a592a1b6a1217db26eec54c8faaf5aceb # v6/,'setup-gradle pinned');
const wrapper=read('gradle/wrapper/gradle-wrapper.properties');
assert.match(wrapper,/gradle-8\.9-bin\.zip/,'wrapper uses Gradle 8.9');
assert.match(wrapper,/^distributionSha256Sum=d725d707bfabd4dfdc958c624003b3c80accc03f7037b5122c4b1d0ef15cecab$/m,'wrapper checksum pinned to official Gradle 8.9 SHA-256');
const dependabot=read('.github/dependabot.yml');
assert.match(dependabot,/package-ecosystem: npm/,'dependabot watches npm');
assert.match(dependabot,/package-ecosystem: gradle/,'dependabot watches gradle');
assert.match(dependabot,/package-ecosystem: github-actions/,'dependabot watches github-actions');
assert.equal((dependabot.match(/interval: weekly/g)||[]).length,3,'dependabot weekly for all three ecosystems');
const pkgMeta=JSON.parse(read('package.json'));
assert.equal(pkgMeta.packageManager,'pnpm@11.28.5','packageManager matches the workflow pnpm version');
assert.ok(pkgMeta.engines&&pkgMeta.engines.node,'package.json declares Node engines');
assert.match(workflow,/corepack prepare pnpm@11\.28\.5 --activate/,'workflow pnpm version matches packageManager');

// WebView 92 baseline: CSS must not rely on features introduced after Chromium 92.
const css=read('web/styles.css');
for(const [feature,re] of [[':has()',/:has\(/],['text-wrap',/text-wrap:/],['accent-color',/accent-color:/]]){
  assert.doesNotMatch(css,re,`CSS ${feature} exceeds the Android System WebView 92 baseline`);
}
assert.match(css,/\.article\.hasManage \.story \.art\{display:none\}/,'manage icon fallback class');
assert.match(app,/class="article\$\{manage\?' hasManage':''\}"/,'article() sets hasManage with its manage button');
assert.equal(Number(/MIN_WEBVIEW_MAJOR\s*=\s*(\d+)/.exec(appInfo)[1]),92,'AppInfo.MIN_WEBVIEW_MAJOR');
assert.match(read('app/src/main/java/cn/jiandu/reader/ReaderActivity.java'),/boolean showUnsupportedWebView\(/,'legacy WebView fallback');
const manifest=read('app/src/main/AndroidManifest.xml');
assert.match(manifest,/android:allowBackup="false"/,'local-only backup policy');
assert.match(manifest,/android:dataExtractionRules="@xml\/data_extraction_rules"/,'Android 12+ extraction rules');
const extractionRules=read('app/src/main/res/xml/data_extraction_rules.xml');
for(const section of ['cloud-backup','device-transfer']){
  const body=new RegExp(`<${section}>([\\s\\S]*?)</${section}>`).exec(extractionRules);
  assert.ok(body,`${section} rules present`);
  for(const domain of ['root','file','database','sharedpref','external']){
    assert.match(body[1],new RegExp(`<exclude domain="${domain}" path="\\." />`),`${section} excludes ${domain}`);
  }
}

// Split reader: the splitter is loaded before app.js, both views share the single reader, and the CSP keeps blob-only images.
const index=read('web/index.html');
assert.ok(index.indexOf('src="splitter.js"')>0&&index.indexOf('src="splitter.js"')<index.indexOf('src="app.js"'),'splitter.js loads before app.js');
assert.match(index,/<main id="reader" hidden>/,'single-article reading view');
const csp=/http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(index);
assert.ok(csp,'content security policy present');
assert.match(csp[1],/default-src 'self'/,'CSP default-src self');
assert.match(csp[1],/connect-src 'self'/,'CSP connect-src self');
assert.match(csp[1],/img-src 'self' data: blob:/,'CSP allows local blob images only');
assert.match(csp[1],/object-src 'none'/,'CSP blocks plugins');
const sourceList=read('tools/package-source.py');
for(const file of ['web/splitter.js','web/backup.js','tests/split.cjs','tests/backup.cjs','tools/split_ebook.py','tools/split_ebook_README.md','.github/dependabot.yml']){
  assert.ok(sourceList.includes(`'${file}'`),`${file} is in the source package`);
}
assert.ok(index.indexOf('src="backup.js"')>0&&index.indexOf('src="backup.js"')<index.indexOf('src="app.js"'),'backup.js loads before app.js');

// Every test script has to run from `npm test`; a new test file cannot be silently skipped.
const pkg=JSON.parse(read('package.json'));
const testCmd=pkg.scripts.test.split('&&').map(s=>s.trim());
assert.ok(testCmd.every(c=>c.startsWith('node tests/')),'test script only runs node tests');
const listed=new Set(testCmd.map(c=>c.replace(/^node /,'')));
const testFiles=fs.readdirSync('tests').filter(f=>f.endsWith('.cjs')).map(f=>`tests/${f}`).sort();
assert.deepEqual([...listed].sort(),testFiles,'package.json test script covers every tests/*.cjs');
console.log(`PASS consistency: ${versionName} (${versionCode}), ${javaFeeds.length} feed sources, ${ebooks.publications.length} ebook publications, WebView 92 CSS baseline`);
