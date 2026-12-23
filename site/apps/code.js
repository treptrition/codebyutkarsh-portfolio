const FILES = {
  fitforge: {
    name: 'FitForgeTelemetry.kt',
    lang: 'Kotlin · Jetpack Compose',
    code: `// Epley 1RM estimation + least-squares strength velocity regression
<span class="cd-kw">data class</span> LiftPoint(<span class="cd-kw">val</span> day: Double, <span class="cd-kw">val</span> e1rm: Double)

<span class="cd-kw">fun</span> <span class="cd-fn">estimate1RM</span>(weight: Double, reps: Int): Double =
    <span class="cd-kw">if</span> (reps &lt;= <span class="cd-num">1</span>) weight <span class="cd-kw">else</span> weight * (<span class="cd-num">1.0</span> + reps / <span class="cd-num">30.0</span>)

<span class="cd-kw">fun</span> <span class="cd-fn">weeklyVelocity</span>(points: List&lt;LiftPoint&gt;): Double {
    <span class="cd-kw">if</span> (points.size &lt; <span class="cd-num">2</span>) <span class="cd-kw">return</span> <span class="cd-num">0.0</span>
    <span class="cd-kw">val</span> n = points.size.toDouble()
    <span class="cd-kw">val</span> sumX = points.sumOf { it.day }
    <span class="cd-kw">val</span> sumY = points.sumOf { it.e1rm }
    <span class="cd-kw">val</span> sumXY = points.sumOf { it.day * it.e1rm }
    <span class="cd-kw">val</span> sumX2 = points.sumOf { it.day * it.day }
    <span class="cd-kw">val</span> slopePerDay = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX)
    <span class="cd-kw">return</span> slopePerDay * <span class="cd-num">7.0</span> <span class="cd-cm">// negative/flat slope triggers adaptive deload</span>
}`,
  },
  arogyalens: {
    name: 'ArogyaLensPipeline.md',
    lang: 'SIH 2026 · On-device ML',
    code: `<span class="cd-cm"># ArogyaLens AI — Offline Rural Screening Architecture</span>

1. <span class="cd-fn">Capture &amp; Pre-check</span>
   CameraX frame -&gt; luminance/blur gate (prevents noisy predictions)
   Resize to <span class="cd-num">224×224</span> RGB tensor normalized to [-1, 1]

2. <span class="cd-fn">On-Device Inference</span>
   Quantized MobileNet classifier runs <span class="cd-num">100%</span> offline
   Zero cloud latency, zero internet requirement for rural clinics

3. <span class="cd-fn">Triage Output</span>
   Top-k confidence scores + plain-language next-step guidance
   Result: <span class="cd-num">1st Place</span> · JUIT SIH 2026 Internal Mid-Evaluation`,
  },
  tasknexus: {
    name: 'TaskNexusSchema.sql',
    lang: 'Collaboration · DBMS',
    code: `<span class="cd-kw">CREATE TABLE</span> teams (
  team_id   INT PRIMARY KEY,
  name      VARCHAR(<span class="cd-num">80</span>) NOT NULL,
  course    VARCHAR(<span class="cd-num">40</span>)
);

<span class="cd-kw">CREATE TABLE</span> tasks (
  task_id   INT PRIMARY KEY,
  team_id   INT REFERENCES teams(team_id),
  title     VARCHAR(<span class="cd-num">140</span>) NOT NULL,
  status    VARCHAR(<span class="cd-num">20</span>) DEFAULT <span class="cd-num">'todo'</span>,
  due_date  DATE,
  assignee  VARCHAR(<span class="cd-num">60</span>)
);`,
  },
  'codebyutkarsh-os': {
    name: 'projection-shader.glsl',
    lang: 'Three.js · Blender Cycles',
    code: `<span class="cd-cm">// Dual-viewpoint camera projection with grazing-angle depth slack</span>
<span class="cd-kw">float</span> <span class="cd-fn">slack</span>(vec3 n, vec3 cam, <span class="cd-kw">float</span> dist, <span class="cd-kw">float</span> per) {
  <span class="cd-kw">float</span> k = max(abs(dot(n, normalize(cam - vW))), <span class="cd-num">0.05</span>);
  <span class="cd-kw">return</span> clamp(uB0 + dist * per * sqrt(<span class="cd-num">1.0</span> - k * k) / k, uB0, <span class="cd-num">0.02</span>);
}

<span class="cd-cm">// Fade out baked bezel glow once the live OS iframe takes over</span>
<span class="cd-kw">if</span> (uLip &gt; <span class="cd-num">0.001</span>) {
  vec2 dd = abs(vW.xy - uScrC.xy) - uScrH;
  <span class="cd-kw">float</span> k = (<span class="cd-num">1.0</span> - smoothstep(<span class="cd-num">0.007</span>, <span class="cd-num">0.019</span>, max(dd.x, dd.y)));
  col *= <span class="cd-num">1.0</span> - uLip * <span class="cd-num">0.80</span> * k;
}`,
  },
};

export default {
  id: 'code',
  title: 'Architecture & Code Viewer',
  icon: 'code',
  size: [760, 460],
  minSize: [360, 260],
  single: true,
  mount(root, ctx) {
    root.innerHTML = `<div class="cd-side" id="cd-side"></div><div class="cd-main"><pre id="cd-pre"></pre></div>`;
    const side = root.querySelector('#cd-side');
    const pre = root.querySelector('#cd-pre');

    function show(key) {
      const f = FILES[key] || FILES.fitforge;
      side.querySelectorAll('.cd-file').forEach((b) => b.classList.toggle('on', b.dataset.k === key));
      pre.innerHTML = f.code;
      ctx.setStatus(`${f.name} · ${f.lang}`);
    }

    for (const [k, f] of Object.entries(FILES)) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cd-file';
      b.dataset.k = k;
      b.textContent = f.name;
      b.addEventListener('click', () => show(k));
      side.append(b);
    }
    show(ctx.args?.projectId && FILES[ctx.args.projectId] ? ctx.args.projectId : 'fitforge');
    return { onArgs: (a) => { if (a?.projectId && FILES[a.projectId]) show(a.projectId); } };
  },
};
