import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';

const ffmpeg = process.env.FFMPEG || 'ffmpeg';
const candidates = process.argv.includes('--candidate');
// Rejected windows may only be exported to the ignored diagnostic directory (--candidate).
const run = (args) => {
  const result = spawnSync(ffmpeg, ['-hide_banner', '-nostdin', ...args], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    windowsHide: true,
  });
  if (result.error || result.status !== 0)
    throw result.error || new Error(result.stderr);
  return result.stderr + result.stdout;
};
const hash = (path) =>
  createHash('sha256').update(readFileSync(path)).digest('hex');
const version = run(['-version']).split('\n')[0];
const median = (values) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
function moments(path) {
  const text = run([
    '-i',
    path,
    '-af',
    'ebur128=metadata=1,ametadata=print:key=lavfi.r128.M',
    '-f',
    'null',
    '-',
  ]);
  const values = [];
  for (const match of text.matchAll(
    /pts_time:([\d.]+)[\s\S]*?lavfi\.r128\.M=(-?[\d.]+)/g,
  )) {
    const time = Number(match[1]),
      loudness = Number(match[2]);
    if (time >= 0.3 && loudness > -100) values.push({ time, loudness });
  }
  if (!values.length) throw new Error('No loudness frames decoded');
  return values;
}
function select(values, seconds, limit) {
  let best;
  let candidate;
  let smallestSpread = Infinity;
  // EBU momentary windows are 400 ms, updated every 100 ms.
  for (
    let start = 0;
    start + seconds <= values.at(-1).time + 0.1;
    start += 0.1
  ) {
    const selected = values
      .filter((v) => v.time >= start + 0.3 && v.time <= start + seconds - 0.1)
      .map((v) => v.loudness);
    const center = median(selected),
      maximum = Math.max(...selected);
    smallestSpread = Math.min(smallestSpread, maximum - center);
    const mean = selected.reduce((a, b) => a + b, 0) / selected.length;
    const variance =
      selected.reduce((sum, v) => sum + (v - mean) ** 2, 0) / selected.length;
    const result = {
      start: +start.toFixed(1),
      seconds,
      median: center,
      maximum,
      variance,
    };
    if (!candidate || variance < candidate.variance) candidate = result;
    if (maximum <= center + limit && (!best || variance < best.variance))
      best = result;
  }
  if (!best && !candidates)
    throw new Error(
      `No continuous segment meets the ${limit} LU transient limit: minimum spread ${smallestSpread} LU`,
    );
  return {
    ...(best ?? candidate),
    accepted: Boolean(best),
    smallestSpread,
    limit,
  };
}
function loudness(path, prefix = []) {
  const text = run([
    ...prefix,
    '-i',
    path,
    '-af',
    'loudnorm=I=-23:TP=-4.5:LRA=11:print_format=json',
    '-f',
    'null',
    '-',
  ]);
  return JSON.parse(text.match(/\{\s*"input_i"[\s\S]*?\}/)[0]);
}
const specs = [
  {
    id: '1019',
    file: 'rain-a.m4a',
    seconds: 100,
    page: 'summer-rain-on-terrace-s1019.html',
    title: 'Summer Rain on Terrace',
    clean: 'highpass=f=40,highshelf=f=8000:g=-3',
    // A momentary peak 6 LU above the median is an event (thunder, a knock, a voice) in rain.
    transient: 6,
  },
  {
    id: '2565',
    file: 'sea-a.m4a',
    seconds: 120,
    page: 'sea-of-the-beach-of-dellec-2-s2565.html',
    title: 'Sea of the Beach of Dellec #2',
    clean: 'highpass=f=40',
    // Q18: in surf the crashes are the sound itself and sit about 10 LU above the lulls, so the
    // event limit for the sea is 12 LU; the quietest-varying 120 s window is still chosen.
    transient: 12,
  },
];
mkdirSync('public/audio', { recursive: true });
mkdirSync('assets-src', { recursive: true });
const records = [];
for (const spec of specs) {
  const input = `assets-src/${spec.id}.flac`;
  const bytes = readFileSync(input);
  if (bytes.subarray(0, 4).toString() !== 'fLaC')
    throw new Error(`${input} is not FLAC`);
  const selected = select(moments(input), spec.seconds, spec.transient);
  const output = `${selected.accepted ? 'public/audio' : 'assets-src'}/${spec.file}`;
  const trim = [
    '-ss',
    String(selected.start),
    '-t',
    String(spec.seconds),
    '-i',
    input,
  ];
  const measuredText = run([
    ...trim,
    '-af',
    `${spec.clean},loudnorm=I=-23:TP=-4.5:LRA=11:print_format=json`,
    '-f',
    'null',
    '-',
  ]);
  const measured = JSON.parse(
    measuredText.match(/\{\s*"input_i"[\s\S]*?\}/)[0],
  );
  const norm = `loudnorm=I=-23:TP=-4.5:LRA=11:measured_I=${measured.input_i}:measured_TP=${measured.input_tp}:measured_LRA=${measured.input_lra}:measured_thresh=${measured.input_thresh}:offset=${measured.target_offset}:linear=true`;
  const filters = `${spec.clean},${norm},afade=t=in:d=0.05,afade=t=out:st=${spec.seconds - 0.05}:d=0.05`;
  run([
    '-y',
    ...trim,
    '-af',
    filters,
    '-ar',
    '48000',
    '-ac',
    '2',
    '-c:a',
    'aac',
    '-profile:a',
    'aac_low',
    '-b:a',
    '128k',
    '-movflags',
    '+faststart',
    output,
  ]);
  const after = loudness(output),
    before = loudness(input),
    size = statSync(output).size;
  if (
    Math.abs(Number(after.input_i) + 23) > 0.5 ||
    Number(after.input_tp) > -3 ||
    size > 2400000
  )
    throw new Error(`Output outside specification: ${JSON.stringify(after)}`);
  const record = {
    ...spec,
    output,
    sourceUrl: `https://bigsoundbank.com/UPLOAD/flac/${spec.id}.flac`,
    pageUrl: `https://bigsoundbank.com/${spec.page}`,
    author: 'Joseph SARDIN',
    license: 'CC0 1.0',
    originalSha256: hash(input),
    selected,
    filters,
    before,
    measured,
    after,
    outputSha256: hash(output),
    bytes: size,
    ffmpeg: version,
    processedAt: new Date().toISOString(),
  };
  records.push(record);
  process.stdout.write(
    `${spec.file}: ${after.input_i} LUFS, ${after.input_tp} dBTP, ${size} bytes\n`,
  );
}
writeFileSync('assets-src/processing.json', JSON.stringify(records, null, 2));
const lines = [
  '# 自然声素材许可与处理记录',
  '',
  `处理工具：${version}`,
  '',
  '原文件由任务指定页面下载；两个页面均标注 CC0。原文件和完整机器记录保留在不提交的 assets-src/。',
];
for (const r of records)
  lines.push(
    '',
    `## ${r.file}`,
    '',
    `- 内容：${r.title}`,
    `- 状态：${r.selected.accepted ? '选段与编码指标通过，已放入 public/audio/' : '选段未通过，仅保留 assets-src/ 候选，不进入产品；见 Q18'}。`,
    `- 作者：${r.author}`,
    `- 来源页：[${r.title}](${r.pageUrl})`,
    `- 许可：[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)；来源页于 ${r.processedAt.slice(0, 10)} 核对。`,
    `- 原文件：${r.id}.flac；[直接下载](${r.sourceUrl})`,
    `- 原文件 SHA-256：${r.originalSha256}`,
    `- 截取：${r.selected.start}–${(r.selected.start + r.seconds).toFixed(1)} 秒，共 ${r.seconds} 秒。`,
    `- 选段 400 ms 瞬时响度：中位数 ${r.selected.median} LUFS，最大 ${r.selected.maximum} LUFS，差 ${(r.selected.maximum - r.selected.median).toFixed(3)} LU（${r.selected.accepted ? '通过' : '未通过'} ≤ ${r.selected.limit}）。100 ms 步进搜索；${r.selected.accepted ? '合格窗口中方差最小' : `没有合格窗口，全片最小峰中差 ${r.selected.smallestSpread.toFixed(3)} LU；这里只保留全片最小方差候选`}。`,
    `- 处理：${r.clean}；两遍 loudnorm 至 −23 LUFS、编码前真峰值目标 −4.5 dBTP（为 AAC 留余量，输出验收 ≤ −3 dBTP）；首尾各 50 ms 淡入淡出。`,
    '- 编码：AAC-LC，48 kHz，立体声，128 kbps。',
    `- 原文件积分响度 / 真峰值：${r.before.input_i} LUFS / ${r.before.input_tp} dBTP。`,
    `- 清理后归一化前：${r.measured.input_i} LUFS / ${r.measured.input_tp} dBTP。`,
    `- 输出积分响度 / 真峰值：${r.after.input_i} LUFS / ${r.after.input_tp} dBTP。`,
    `- 输出大小：${r.bytes} 字节。`,
    `- 输出 SHA-256：${r.outputSha256}`,
    `- 复现：设置 FFMPEG 为本机 ffmpeg 路径，执行 node scripts/process-audio.mjs${r.selected.accepted ? '' : ' --candidate'}。默认遇到未达标选段即报错；候选模式仅写入忽略目录。`,
  );
// Entries for files this script does not produce (the sleep recordings) live below the marker and are kept.
const marker = '<!-- 以下条目不由本脚本生成，重新处理时保留 -->';
let kept = '';
try {
  const existing = readFileSync('public/audio/LICENSES.md', 'utf8');
  const at = existing.indexOf(marker);
  if (at >= 0) kept = '\n' + existing.slice(at);
} catch {
  /* First run: nothing to keep. */
}
writeFileSync(
  'public/audio/LICENSES.md',
  lines.join('\n') + '\n' + (kept ? kept.replace(/\n*$/, '\n') : ''),
);
