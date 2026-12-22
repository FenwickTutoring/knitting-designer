// Puts everything into one web page that works by itself, with nothing to install and nothing sent anywhere.
const safe = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

export function makePage({ name, sections, checks, data, script }) {
  const words = sections.map((s) => `<section><h3>${safe(s.title)}</h3>${s.lines.map((l) => `<p${/^R(ound|ow)s? \d/.test(l) ? ' class="round"' : ''}>${safe(l)}</p>`).join('')}</section>`).join('');
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${safe(name)}</title>
<style>
body{margin:0;font:17px/1.5 Georgia,serif;color:#24231f;background:#f6f3ed}main{max-width:60rem;margin:auto;padding:1.5rem}h1{font-size:2rem;margin:0 0 .3rem}h2{margin:2.5rem 0 .5rem}h3{margin:1.6rem 0 .3rem}p{margin:.3rem 0}
#stage{height:min(76vh,46rem);background:#ece7df;border-radius:.6rem;overflow:hidden}body.photo #stage{position:fixed;inset:0;height:auto;border-radius:0}nav{margin:.7rem 0;display:flex;flex-wrap:wrap;gap:.5rem;align-items:center}button{font:inherit;padding:.4rem .9rem;border:1px solid #8b8576;border-radius:.4rem;background:#fff;cursor:pointer}
.checks{background:#fff;border:1px solid #d8d2c4;border-radius:.6rem;padding:.8rem 1.2rem}.checks li{margin:.2rem 0}.round{padding-left:1.9rem;text-indent:-1.9rem;break-inside:avoid}.round::before{content:"☐ "}
.page{margin:1.5rem 0;overflow-x:auto}.page svg{width:100%;min-width:46rem;background:#fff}.page text,.key text{font:9px sans-serif;text-anchor:middle}figcaption{font-weight:bold}.key{list-style:none;padding:0;display:flex;flex-wrap:wrap;gap:.4rem 1.2rem}.key svg{height:20px;vertical-align:middle}
@page chart{size:A4 landscape;margin:8mm}@media print{body{background:#fff;font-size:12pt}.screen{display:none}main{padding:0;max-width:none}.page{page:chart;break-before:page;margin:0;overflow:visible}.page svg{min-width:0;max-height:180mm}}
</style><main><h1>${safe(name)}</h1><div class="screen"><nav><button data-look="front">Front</button><button data-look="back">Back</button><button data-look="front" data-close>Front, close up</button><button data-look="back" data-close>Back, close up</button><button data-look="side">Side</button><label><input type="checkbox" id="person" checked> Show the mannequin</label><button onclick="print()">Print the pattern</button></nav><div id="stage"></div><p>Drag to turn it, scroll to zoom.</p></div>
<h2>What has been checked</h2><ul class="checks">${checks.map((c) => `<li>${safe(c)}</li>`).join('')}</ul><h2>Pattern</h2>${words}<h2>Chart</h2><div id="chart"></div></main>
<script type="application/json" id="data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script><script type="module">${script.replace(/<\/script/gi, '<\\/script')}</script></html>`;
}
