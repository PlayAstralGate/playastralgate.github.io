// ---- where the game file lives ----
// On GitHub Pages this works itself out: the newest release of the same repository.
// Hosting somewhere else? Put the full link to the setup file between the quotes.
const DOWNLOAD = "";
const FILE = "Astral-Gate-Setup.exe", ZIP = "Astral-Gate-Windows.zip";

function gameLink() {
  if (DOWNLOAD) return DOWNLOAD;
  const m = location.hostname.match(/^([a-z0-9-]+)\.github\.io$/i);
  if (!m) return "";
  const repo = location.pathname.split("/")[1];
  const name = repo && !repo.includes(".") ? repo : `${m[1]}.github.io`;
  return `https://github.com/${m[1]}/${name}/releases/latest/download/${FILE}`;
}
const link = gameLink();
for (const a of document.querySelectorAll("[data-get]")) if (link) a.href = link;
for (const a of document.querySelectorAll("[data-zip]")) if (link.endsWith(FILE)) a.href = link.slice(0, -FILE.length) + ZIP; else a.remove();
if (!link && document.querySelector("[data-get]")) document.getElementById("note").textContent += " The button starts working once the site is on its public address.";

const $ = id => document.getElementById(id), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
addEventListener("scroll", () => $("top").classList.toggle("on", scrollY > 60), { passive: true });
$("top").classList.toggle("on", scrollY > 60);

// ---- the moving altar behind the title ----
if (calm) $("loop").remove(); else $("loop").play().catch(() => $("loop").remove());

// ---- the 1.4 entrance plays only while it is on screen ----
if (calm) $("enter").controls = true;
else new IntersectionObserver(([e]) => e.isIntersecting ? $("enter").play().catch(() => { $("enter").controls = true; }) : $("enter").pause(), { threshold: .3 }).observe($("enter"));

// ---- the summon film ----
$("play").onclick = () => { $("film").classList.add("live"); $("pull").controls = true; $("pull").play(); $("pull").focus(); };
$("pull").onended = () => { $("film").classList.remove("live"); $("pull").controls = false; $("pull").load(); };

// ---- odds: name, chance, seconds until the name appears, colour (numbers from the game's own tables) ----
const ODDS = [["8★ Hourless", "0.04%", 39, "#ffffff"], ["7★ Celestial", "0.08%", 39, "#ffd98a"], ["6★ Mythic", "0.30%", 41, "#ff6f7d"], ["5★ Legendary", "1.40%", 31, "#f0b84e"], ["Special Grade weapon", "1.40%", 26, "#ff5a48"], ["4★+ Ascendant", "2.20%", 24, "#ff9bd0"], ["4★ Epic", "12.00%", 20, "#c08cff"], ["3★+ Relic weapon", "8.00%", 14, "#7fe0d0"], ["3★ Rare weapon", "74.58%", 11, "#8fb4ff"]];
$("rows").innerHTML = `<li class="cap"><span>Rarity</span><span>Length of the scene</span><em>Chance</em></li>` + ODDS.map(([n, p, s, c]) => `<li style="--c:${c};--w:${s / 41 * 100}"><b>${n}</b><i>${s} s</i><em>${p}</em></li>`).join("");

// ---- heroes ----
const HEROES = [
  ["yexuan", "夜璇", "Yexuan", "5★", "Star-Severing Blade", "The night does not end. I only decide where it is cut.", "#e6c4ff"],
  ["wuming", "无名", "Wuming", "8★", "The Man in the Painting", "He finished every road but mine.", "#ffffff"],
  ["rishi", "日蚀", "Rishi", "7★", "He Who Ate the Sun", "It was warm. I would do it again.", "#fff0b0"],
  ["jiuying", "九婴", "Jiuying", "6★", "Ninefold Viper", "Eight of me already like you. The ninth is hungry.", "#d8ff90"],
  ["yaochi", "瑶池", "Yaochi", "6★", "Empress of the Jade Pool", "Rise. No, higher. No. That is still too low.", "#ffe8fa"],
  ["fengge", "凤歌", "Fengge", "5★", "The Phoenix That Would Not Burn", "I have died nine times. I was disappointed each time.", "#ffd470"],
  ["huanglong", "黄龙", "Huanglong", "5★", "The Buried Dragon", "They built a city on my back. I have been very patient.", "#ffec90"],
  ["mingyue", "冥月", "Mingyue", "5★", "Queen of the Under-Moon", "Everyone kneels here. Some of them do it standing up.", "#d8d8ff"],
  ["suixue", "岁雪", "Suixue", "5★ at Christmas", "Last Snow of the Year", "I know who was good this year. I was only ever curious about the others.", "#ffe8e4"],
  ["zhuying", "烛影", "Zhuying", "5★", "Keeper of the Last Lantern", "One flame is enough, if someone stands beside it.", "#ffc668"],
  ["canglang", "沧浪", "Canglang", "4★+", "Captain of the Drowned Fleet", "My crew is still down there. They say hello.", "#a0f0ff"],
  ["luosha", "罗刹", "Luosha", "4★+", "Masked Rakshasa", "I left the mask on for your sake.", "#ff9a8a"]
];
$("pic").innerHTML = HEROES.map(h => `<img data-src="img/h_${h[0]}.jpg" alt="">`).join("");
$("pick").innerHTML = HEROES.map((h, i) => `<button type="button" aria-pressed="false" data-i="${i}" aria-label="${h[2]}"><img src="img/p_${h[0]}.jpg" alt="" loading="lazy"></button>`).join("");
function show(i) {
  const [, cn, name, stars, title, line, tint] = HEROES[i], im = $("pic").children;
  if (!im[i].src) im[i].src = im[i].dataset.src;
  [...im].forEach((m, k) => m.classList.toggle("on", k === i));
  [...$("pick").children].forEach((b, k) => b.setAttribute("aria-pressed", k === i));
  $("who").style.setProperty("--h", tint);
  $("who").innerHTML = `<div class="cn" lang="zh">${cn}</div><h3>${name}</h3><p class="ti">${stars}, ${title}</p><p class="li">“${line}”</p>`;
}
$("pick").onclick = e => { const b = e.target.closest("button"); if (b) show(+b.dataset.i); };
show(0);

// ---- battle pictures ----
const SHOTS = [["s_dial", "The Star Dial. Your three heroes stand on a twelve-hour clock and choose which hour to strike."], ["s_cut", "Moran lands on the enemy’s hour and cuts the attack before it happens."], ["s_star", "Every hero has an ultimate scene of their own. Yexuan cuts the sky in half."], ["s_moon", "Mingyue drops the moon."], ["s_eclipse", "Rishi eats the sun."], ["s_viper", "Jiuying brings the rest of the family."]];
$("shots").innerHTML = SHOTS.map(([f, t]) => `<figure><img src="img/${f}.jpg" alt="" loading="lazy"><figcaption>${t}</figcaption></figure>`).join("");

// ---- festivals: [first day, day after the last, id], from the game's own calendar ----
const NAMES = {"year": ["New Year’s Bell", "元旦"], "cny": ["Chinese New Year", "春节"], "lamp": ["Lantern Festival", "元宵"], "vale": ["Valentine’s Day", "情人节"], "clov": ["St. Patrick’s Day", "圣帕特里克"], "rain": ["Qingming", "清明"], "egg": ["Easter", "复活节"], "boat": ["Dragon Boat Festival", "端午"], "sun": ["Midsummer", "夏至"], "qixi": ["Qixi, the Magpie Bridge", "七夕"], "soul": ["Hungry Ghost Festival", "中元"], "moon": ["Mid-Autumn", "中秋"], "high": ["Double Ninth", "重阳"], "ween": ["Halloween", "万圣夜"], "feast": ["Thanksgiving", "感恩节"], "long": ["Winter Solstice", "冬至"], "xmas": ["Christmas", "圣诞"]};
const DAYS = [["2026-12-18","2027-01-06","xmas"],["2026-12-30","2027-01-10","year"],["2027-02-02","2027-02-18","cny"],["2027-02-10","2027-02-18","vale"],["2027-02-19","2027-02-25","lamp"],["2027-03-13","2027-03-22","clov"],["2027-03-21","2027-04-02","egg"],["2027-04-02","2027-04-11","rain"],["2027-06-06","2027-06-17","boat"],["2027-06-19","2027-06-29","sun"],["2027-08-05","2027-08-13","qixi"],["2027-08-14","2027-08-24","soul"],["2027-09-11","2027-09-25","moon"],["2027-10-06","2027-10-14","high"],["2027-10-21","2027-11-05","ween"],["2027-11-22","2027-12-02","feast"],["2027-12-16","2027-12-25","long"],["2027-12-18","2028-01-06","xmas"],["2027-12-30","2028-01-10","year"],["2028-01-22","2028-02-07","cny"],["2028-02-08","2028-02-14","lamp"],["2028-02-10","2028-02-18","vale"],["2028-03-13","2028-03-22","clov"],["2028-04-01","2028-04-10","rain"],["2028-04-09","2028-04-21","egg"],["2028-05-25","2028-06-05","boat"],["2028-06-19","2028-06-29","sun"],["2028-08-23","2028-08-31","qixi"],["2028-09-01","2028-09-11","soul"],["2028-09-29","2028-10-13","moon"],["2028-10-21","2028-11-05","ween"],["2028-10-24","2028-11-01","high"],["2028-11-20","2028-11-30","feast"],["2028-12-15","2028-12-24","long"],["2028-12-18","2029-01-06","xmas"],["2028-12-30","2029-01-10","year"],["2029-02-09","2029-02-25","cny"],["2029-02-10","2029-02-18","vale"],["2029-02-26","2029-03-04","lamp"],["2029-03-13","2029-03-22","clov"],["2029-03-25","2029-04-06","egg"],["2029-04-01","2029-04-10","rain"],["2029-06-13","2029-06-24","boat"],["2029-06-19","2029-06-29","sun"],["2029-08-13","2029-08-21","qixi"],["2029-08-22","2029-09-01","soul"],["2029-09-18","2029-10-02","moon"],["2029-10-14","2029-10-22","high"],["2029-10-21","2029-11-05","ween"],["2029-11-19","2029-11-29","feast"],["2029-12-15","2029-12-24","long"],["2029-12-18","2030-01-06","xmas"],["2029-12-30","2030-01-10","year"],["2030-01-30","2030-02-15","cny"],["2030-02-10","2030-02-18","vale"],["2030-02-16","2030-02-22","lamp"],["2030-03-13","2030-03-22","clov"],["2030-04-02","2030-04-11","rain"],["2030-04-14","2030-04-26","egg"],["2030-06-02","2030-06-13","boat"],["2030-06-19","2030-06-29","sun"],["2030-08-02","2030-08-10","qixi"],["2030-08-11","2030-08-21","soul"],["2030-09-08","2030-09-22","moon"],["2030-10-03","2030-10-11","high"],["2030-10-21","2030-11-05","ween"],["2030-11-25","2030-12-05","feast"],["2030-12-16","2030-12-25","long"],["2030-12-18","2031-01-06","xmas"],["2030-12-30","2031-01-10","year"],["2031-01-19","2031-02-04","cny"],["2031-02-05","2031-02-11","lamp"],["2031-02-10","2031-02-18","vale"],["2031-03-13","2031-03-22","clov"],["2031-04-02","2031-04-11","rain"],["2031-04-06","2031-04-18","egg"],["2031-06-19","2031-06-29","sun"],["2031-06-21","2031-07-02","boat"],["2031-08-21","2031-08-29","qixi"],["2031-08-30","2031-09-09","soul"],["2031-09-27","2031-10-11","moon"],["2031-10-21","2031-11-05","ween"],["2031-10-22","2031-10-30","high"],["2031-11-24","2031-12-04","feast"],["2031-12-16","2031-12-25","long"],["2031-12-18","2032-01-06","xmas"],["2031-12-30","2032-01-10","year"],["2032-02-07","2032-02-23","cny"],["2032-02-10","2032-02-18","vale"],["2032-02-24","2032-03-01","lamp"],["2032-03-13","2032-03-22","clov"],["2032-03-21","2032-04-02","egg"],["2032-04-01","2032-04-10","rain"],["2032-06-09","2032-06-20","boat"],["2032-06-19","2032-06-29","sun"],["2032-08-09","2032-08-17","qixi"],["2032-08-18","2032-08-28","soul"],["2032-09-15","2032-09-29","moon"],["2032-10-10","2032-10-18","high"],["2032-10-21","2032-11-05","ween"],["2032-11-22","2032-12-02","feast"],["2032-12-15","2032-12-24","long"],["2032-12-18","2033-01-06","xmas"]];
const day = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const text = d => d.toLocaleDateString("en-GB", { day: "numeric", month: "long" });
const now = new Date();
$("fest").innerHTML = DAYS.filter(d => day(d[1]) > now).slice(0, 6).map(([a, z, id]) => {
  const on = day(a) <= now, last = day(z); last.setDate(last.getDate() - 1);
  return `<li class="${on ? "now" : ""}"><img src="img/c_${id}.jpg" alt="" loading="lazy"><span class="cn" lang="zh">${NAMES[id][1]}</span><h3>${NAMES[id][0]}</h3><p>${on ? `On now, until ${text(last)}` : `From ${text(day(a))}`}</p></li>`;
}).join("");
