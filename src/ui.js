import * as THREE from 'three';
import { VIEWS } from './core/director.js';
import { QUALITY } from './core/pipeline.js';

// ---------- 年代 ----------
const CN = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
function cnNum(n) {
  if (n === 1) return '元';
  if (n < 10) return CN[n];
  if (n < 20) return `十${n % 10 ? CN[n % 10] : ''}`;
  return `${CN[Math.floor(n / 10)]}十${n % 10 ? CN[n % 10] : ''}`;
}

/** 复原进度 → 公元年。时间轴中点对应 1860 年（焚毁） */
export function yearOf(p) {
  return Math.round(p <= 0.5 ? 2026 - (p / 0.5) * (2026 - 1860) : 1860 - ((p - 0.5) / 0.5) * (1860 - 1783));
}

const REIGNS = [[1912, '民国'], [1909, '宣统'], [1875, '光绪'], [1862, '同治'], [1851, '咸丰'], [1821, '道光'], [1796, '嘉庆'], [1736, '乾隆']];
export function reignOf(y) {
  if (y >= 2026) return '今日';
  if (y >= 1949) return '公元';
  for (const [start, name] of REIGNS) if (y >= start) return `${name}${cnNum(y - start + 1)}年`;
  return '';
}

// 时间轴上的历史字幕（按年份自近而远）
const ERAS = [
  { until: 1977, text: '今日 · 遗址公园。1977 年，流散在外的五扇石屏风与两座方塔运回原位。' },
  { until: 1901, text: '二十世纪上半叶：劫后残存的石料、砖瓦被陆续拆运变卖，史称"石劫"。' },
  { until: 1861, text: '光绪二十六年（1900 年）八国联军入京，园中尚存的殿宇与古木再遭毁掠。' },
  { until: 1859, text: '咸丰十年（1860 年）十月，英法联军劫掠圆明园，继而纵火，大火三日不灭。' },
  { until: 1794, text: '蒋友仁去世后水法机械渐次失修，逢皇帝临幸，才以人力提水蓄池、开闸喷放。' },
  { until: 1784, text: '乾隆五十八年（1793 年），英国使臣马戛尔尼一行曾到此观赏水法。' },
  { until: 0, text: '乾隆四十八年（1783 年），远瀛观落成，西洋楼景区至此全部建成。' },
];

// "今日"那一句跟着镜头所在的一组走：石屏风是大水法的事，不该挂在别处的标题底下
const TODAY = {
  high: '今日 · 遗址公园。西洋楼是圆明园里留下石构件最多的一处，东西八百多米，残石大多仍在原地。',
  xf: '今日 · 遗址公园。线法山成了一座长满树的土丘，方河的池子还在，蓄着水。',
  far: '今日 · 遗址公园。谐奇趣的残石散在原地；黄花阵是 1987 至 1989 年在原址上重建的。',
  mid: '今日 · 遗址公园。方外观只剩几根石柱和门前的石桥，养雀笼一带成了堆放残石的场地。',
  west: '今日 · 遗址公园。楼前水池的石蚌壳和池沿还在；十二尊兽首 1860 年后流散，至今回归七尊。',
};

// ---------- 景点 ----------
const SPOTS = [
  {
    name: '大水法',
    at: [0, 9.6, -1],
    fly: { pos: [7.5, 3.4, 13], tgt: [0, 6.4, -1] },
    when: '乾隆二十四年 · 1759',
    then: '西洋楼最壮观的一组喷泉，由法国传教士蒋友仁设计。主体是一座石龛式建筑，形如门洞：龛内狮首吐水，跌落成七层水帘；前方菊花式水池中立一只铜梅花鹿，鹿角喷水八道，两侧十只铜犬口吐水柱直射鹿身，俗称"猎狗逐鹿"。',
    now: '今存石龛的两根巨墩与卷耳券顶、东侧一墩、两翼的涡卷石和三层条石基座。这组残石是圆明园遗址最广为人知的形象。',
  },
  {
    name: '远瀛观',
    at: [0, 17, -22],
    fly: { pos: [-10, 7.4, -4.2], tgt: [0, 10.6, -19] },
    when: '乾隆四十六至四十八年 · 1781–1783',
    then: '大水法北侧高台上的西洋钟楼式大殿，平面呈倒"凹"字形。中部三间拱券大门，上覆重檐琉璃瓦顶，檐间嵌钟；两翼顶上各立一座小钟楼。门窗镶嵌玻璃一千二百零六块。',
    now: '砖木荡然无存，仅余正门一带数根汉白玉石柱立在土台上。正门两侧的圆柱满刻下垂式葡萄纹，刻工极精。',
  },
  {
    name: '观水法',
    at: [0, 5.4, 57],
    fly: { pos: [-10, 3.4, 42], tgt: [0, 2.8, 56] },
    when: '乾隆二十四年 · 1759',
    then: '皇帝观赏喷泉的地方，坐南朝北，正对大水法。宝座之后立五扇石雕屏风，浮雕西洋军旗、甲胄、刀剑、枪炮；两侧是巴洛克式石门与汉白玉方塔。',
    now: '五扇石屏风与两座方塔清末被运往朗润园，1977 年运回原位，今天仍立在这里。',
  },
  {
    name: '喷水塔',
    at: [-24, 10.4, 23],
    fly: { pos: [-36, 6, 40], tgt: [-24, 5, 23] },
    when: '乾隆二十四年 · 1759',
    then: '大水法左右前方各有一座方形十三级喷水塔，塔顶喷出水柱，塔身四周八十八根铜管一齐喷水。据记载喷泉全开时"声闻里许"，近处说话须打手势。',
    now: '仅存最下面几层塔基。',
  },
  {
    name: '海晏堂',
    at: [-150, 17.5, 24.5],
    fly: { pos: [-214, 11, 30.5], tgt: [-158, 5.0, 24.5] },
    when: '乾隆二十四年 · 1759',
    then: '西洋楼里最大的一组建筑，取"河清海晏"之意。正楼坐东朝西，上下两层十一间，正门开在二层，门外左右两道石阶"八"字张开降到地面，扶手墙顶是一级级跌落的流水石槽；月台石壁上嵌一只大石蚌，蚌下叠石成山，水自蚌壳涌出，淌过叠石落入池中；池子呈菱形，池心立一只高脚大水盆。',
    now: '楼已无存。遗址上还能看到那只大石蚌、两排生肖坐过的石台、菱形的水池和池心的圆石座，四周是满地的雕花石件。这里楼前的平面就是照这些遗存量出来的。',
  },
  {
    name: '十二生肖',
    at: [-169, 5.2, 24.5],
    fly: { pos: [-199, 14, 24.5], tgt: [-172, 1.2, 24.5] },
    when: '乾隆二十四年 · 1759',
    then: '水池两侧的石台上"八"字排开十二尊兽首人身像，铜首石身，盘腿坐在各自的石座上，各主一个时辰：每到一个时辰，当值的那一尊口中喷水，射进池心的大水盆；正午十二尊一齐喷水 —— 这是一座水力钟。由郎世宁设计、蒋友仁主持水法。（这里把一昼夜压成了一分钟。）',
    now: '1860 年后兽首流散海外。牛、猴、虎、猪、马、鼠、兔七尊已先后回归，龙、蛇、羊、鸡、狗至今下落不明 —— 这五尊的样子是按同一路手法推想的。',
  },
  {
    name: '蓄水楼',
    at: [-95.7, 11.5, 24.5],
    fly: { pos: [-62, 14, -15.5], tgt: [-94, 4.5, 22.5] },
    when: '乾隆二十四年 · 1759',
    then: '海晏堂正楼以东、隔着一个小院的"工"字形高楼：两头各一座三间的方楼，顶上是水车房，中间一段平顶上砌着包锡的大水池"锡海"，长二十七米多、宽近六米，据记载可蓄水一百八十吨上下；水车房里的机械把水提上来，再经地下的铜管送往大水法等处的喷泉。外墙上的窗是画出来的假窗。东头一道"之"字形的大台阶正对着大水法这一院，楼北是有三个喷泉池的小花园。',
    now: '外包的砖石被拆走，锡海底下那段三合土夯成的长条土台还在，是西洋楼遗址上最高大的一座土台。这里蓄水楼的位置和锡海的长度就是照这座土台量的；两头方楼的大小、楼的高度是按铜版画推定的。',
  },
  {
    name: '方外观',
    at: [-246.7, 13.6, 6.5],
    fly: { pos: [-235, 6.6, 43.5], tgt: [-246.7, 5.6, 7.5] },
    when: '乾隆二十四年 · 1759',
    then: '海晏堂以西的一座小楼，坐北朝南，上下两层各三间，重檐的中式庑殿顶，楼两侧各有一道弧形的石阶通到二层。门前一道弧形的水沟，沟上架石桥，桥栏两头外撇成卷。据传乾隆的维吾尔族妃子容妃（即传说中的"香妃"）曾在这里做礼拜，楼内安过两块刻阿拉伯文的石碑。',
    now: '遗址上还立着八九根分节的方石柱，南北两排、每排四根，柱距四米多；东侧弧形台阶的墙基、门前的石桥和水沟也都清理出来了。这里楼的面阔、桥和水沟的位置是照这些遗存在卫星图上量的；楼高、进深和瓦的颜色是按铜版画推定的。',
  },
  {
    name: '五竹亭',
    at: [-246.7, 9.5, 57.5],
    fly: { pos: [-239, 8.5, 29], tgt: [-246.7, 3.2, 56.5] },
    when: '乾隆二十四年前后 · 约 1759（后移建至此）',
    then: '方外观正南、隔着水沟相对的一组竹亭：五座亭子一字排开，用曲廊连成一气，中间一座最小，两头两座最大并向北探出；亭、廊都用竹子做成花格，嵌彩色玻璃。亭前一座圆形小喷水池，左右各一块花瓣形的花池。',
    now: '竹木早已无存，遗址今天整个在树林底下，地面上只认得出亭前东边那块花池的一段池沿。亭子的样子照铜版画《竹亭北面》；确切位置、尺寸和颜色是我推定的。',
  },
  {
    name: '养雀笼',
    at: [-328, 11, 24.5],
    fly: { pos: [-297, 4.4, 27], tgt: [-327, 4.8, 24.5] },
    when: '乾隆二十四年 · 1759',
    then: '东西向甬路尽头的一座门楼，也是谐奇趣那一院和海晏堂这一院之间的过门，两面样子全然不同：东面是凹进去的西洋式石壁，正中拱门装铁花栅栏，两侧壁龛里各一座小喷泉；西面是中式的三间牌楼。门楼两翼是饲养孔雀等珍禽的笼舍，所以叫"养雀笼"。',
    now: '原址今天是露天堆放西洋楼石构件的场地，一排排码着雕花的汉白玉残件，门楼本身的基址已经认不出来。两面的样子照铜版画《养雀笼东面》《养雀笼西面》；位置是我按堆场正中、甬路尽头推定的，南侧那一翼笼舍画上看不到，是按对称补的。',
  },
  {
    name: '谐奇趣',
    at: [-364, 21, 62.5],
    fly: { pos: [-351, 12.5, 122.5], tgt: [-364, 7, 68.5] },
    when: '乾隆十六年 · 1751',
    then: '西洋楼里最早建成的一座，由郎世宁、蒋友仁等传教士设计。主楼坐北朝南、面湖而立：正中三间三层，两翼各两间两层；楼南左右两道弧形大台阶绕上二层，两翼各伸出一道弧形游廊，尽头各接一座八角楼 —— 相传是演奏蒙古、回部和西洋音乐的地方。楼前、楼后各有一座喷水池。',
    now: '今天是一片倒卧的石构件，楼北的圆池（外圈石沿和六角的池心）还在，楼南仍是一片水面。主楼的面阔、圆池和湖的位置是照这些遗存在卫星图上量的；样子照铜版画《谐奇趣南面》《谐奇趣北面》；层高、进深、八角楼离主楼多远、瓦的颜色（蓝瓦黄剪边）和湖岸的走向是我推定的，屋顶平台转角画上是人像，这里用石瓶代替。',
  },
  {
    name: '黄花阵',
    at: [-369.5, 10, -52.5],
    fly: { pos: [-369.5, 27, 15.5], tgt: [-369.5, 1, -45.5] },
    when: '乾隆十六年至二十四年间 · 1751–1759（1987–1989 年重建）',
    then: '又叫万花阵，仿欧洲园林迷宫而建：一圈圈一人来高的雕花砖墙围出曲折的夹道，正中圆台上立一座西式圆顶亭子。相传每年中秋之夜，皇帝坐在亭中，宫女们手持黄绸莲花灯在阵里寻路，先到亭前的有赏，所以叫"黄花阵"。阵南是花园门，门内一座小桥。',
    now: '今天立着的迷宫是 1987 至 1989 年在原基础上重建的，所以这一处"今日"和"盛时"差别不大。阵的四至、亭子的位置和阵墙的大格局（南北两头是东西向的长墙，当中围着亭子是几圈八角，两侧是南北向的折返墙）是照卫星图量的；每一段墙的确切位置没有逐段照描，走法和真迷宫不一样。花园门、四角的圆花架照铜版画《花园正面》《花园门北面》；花园门那道墙和小河的位置是我定的。',
  },
  {
    name: '线法山',
    at: [144, 22, 14.5],
    fly: { pos: [99.5, 7.6, 26.1], tgt: [144, 7.5, 13.1] },
    when: '乾隆二十四年前后 · 约 1759',
    then: '大水法东面的一座圆形土山，俗称"转马台"：相传皇帝骑马沿盘道一圈圈绕上山顶，在山顶的八角西式亭里往东眺望方河对岸的线法画。山的前后各有一座西洋牌楼门 —— 西面的线法山门、东面的线法山东门，门前成行成列地栽着修剪成三层塔形的树。',
    now: '今天土山还在，满山是树，亭子和两座门都已不存。山整个在树冠底下，卫星图上量不到：山心的位置（取两座门正中）、底径、山高（通常说约 8 米）、盘道绕几圈都是我推定的；两座门、山顶的亭子、山脚的矮墙和修剪树照铜版画《线法山门正面》《线法山正面》《线法山东门》。遗址态里两座门各留了一截残垛，是我的推测，没有核对到照片。',
  },
  {
    name: '方河',
    at: [296, 6, 14.5],
    fly: { pos: [222, 9, 23.1], tgt: [300, 1, 14.5] },
    when: '乾隆二十四年前后 · 约 1759',
    then: '线法山东门外一条东西向的长方形水池。它的用处是"拉开距离"：人在西岸、在线法山上，隔着这一百四十米的水面看对岸的线法画，布景的破绽就看不出来了。东岸正中一组半圆的踏步落进水里。',
    now: '方河今天还蓄着水。西头、东头和北岸的位置是在卫星图上量的：长约 141 米；南岸压在树影下，看得到的水面宽约 42 米，这里按 51 米摆（南岸是我推定的）。东岸的半圆踏步和两个抹角照铜版画《湖东线法画》；西岸的栏杆是我加的。今天河里有现代的喷泉，没有做。',
  },
  {
    name: '线法画',
    at: [410, 10, 14.5],
    fly: { pos: [262, 7.5, 14.5], tgt: [400, 3.5, 14.5] },
    when: '乾隆二十四年前后 · 约 1759',
    then: '又叫线法墙。"线法"就是西洋的透视画法：方河东岸砌了七道左右对称的"八"字形断墙，一道比一道靠后、靠里，墙上挂着画有西洋街市的油画布景，从对岸望过去俨然一条伸向远山的街道 —— 一座露天的布景戏台。相传画的是香妃家乡阿克苏的街景，布景可以随时更换。布景两侧临河各有一座券门小楼。',
    now: '今天地面上什么都没有了，原址是树林和停车场。"七道八字断墙、前后距离渐次增大"出自圆明园管理处的介绍（另有"五道"一说）；两座券门小楼和尽头的远山照铜版画《湖东线法画》；每道墙多长、多高、斜多少是我推定的，墙上的房子是我照铜版画的意思画的，不是原画。',
  },
];

/** 把 HTML 界面接到应用上。api 由 main.js 提供 */
export function createUI(api) {
  const $ = (id) => document.getElementById(id);
  const elYear = $('year');
  const elReign = $('reign');
  const elHeading = $('heading');
  const elCaption = $('caption');
  const elCta = $('cta');
  const elScrub = $('scrub');
  const elCard = $('card');
  let scrubbing = false;
  let lastYear = -1;
  let lastWhere = '';
  let lastCaption = '';
  let lastHeading = '';
  let lastCta = '';
  let openSpot = null;

  // ---------- 复原按钮与时间轴 ----------
  elCta.addEventListener('click', () => {
    elCta.classList.remove('pulse');
    api.toggle();
  });
  elScrub.addEventListener('pointerdown', () => {
    scrubbing = true;
  });
  window.addEventListener('pointerup', () => {
    scrubbing = false;
  });
  elScrub.addEventListener('input', () => {
    elCta.classList.remove('pulse');
    api.scrub(Number(elScrub.value) / 1000);
  });

  // ---------- 机位 ----------
  const elViews = $('views');
  for (const v of VIEWS) {
    const b = document.createElement('button');
    b.textContent = v.name;
    b.addEventListener('click', () => api.goView(v.id));
    elViews.appendChild(b);
  }

  // ---------- 画质 / 声音 / 全屏 ----------
  const elQuality = $('quality');
  const qButtons = {};
  for (const [id, label] of [['low', '流畅'], ['medium', '均衡'], ['high', '精细']]) {
    const b = document.createElement('button');
    b.textContent = label;
    b.title = `画质：${QUALITY[id].label}`;
    b.addEventListener('click', () => api.setQuality(id, true));
    elQuality.appendChild(b);
    qButtons[id] = b;
  }
  const elSound = $('btn-sound');
  elSound.addEventListener('click', () => {
    const on = api.toggleSound();
    elSound.textContent = on ? '声音 · 开' : '声音 · 关';
    elSound.classList.toggle('on', on);
  });
  $('btn-full').addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
  });

  // ---------- 景点标签 ----------
  const elSpots = $('spots');
  const spots = SPOTS.map((s) => {
    const el = document.createElement('button');
    el.className = 'spot hidden';
    el.innerHTML = `<i></i><span>${s.name}</span>`;
    el.addEventListener('click', () => {
      openSpot = s;
      $('card-title').textContent = s.name;
      $('card-when').textContent = `建于 ${s.when}`;
      $('card-then').textContent = s.then;
      $('card-now').textContent = `今日：${s.now}`;
      elCard.classList.add('show');
      api.flyTo(s.fly.pos, s.fly.tgt);
    });
    elSpots.appendChild(el);
    return { ...s, el, v: new THREE.Vector3(...s.at) };
  });
  const closeCard = () => {
    openSpot = null;
    elCard.classList.remove('show');
  };
  $('card-close').addEventListener('click', closeCard);

  // ---------- 键盘 ----------
  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement) return;
    if (e.code === 'Space') {
      e.preventDefault();
      elCta.click();
    } else if (e.key === 'h' || e.key === 'H') document.body.classList.toggle('ui-off');
    else if (e.key === 'Escape') closeCard();
  });

  const hint = $('hint');
  const hideHint = () => {
    hint.style.opacity = '0';
  };
  setTimeout(hideHint, 9000);
  window.addEventListener('pointerdown', hideHint, { once: true });

  const tmp = new THREE.Vector3();
  return {
    ready() {
      $('veil').classList.add('gone');
    },
    setQualityLabel(id) {
      for (const k of Object.keys(qButtons)) qButtons[k].classList.toggle('on', k === id);
    },
    update(camera, width, height) {
      const p = api.progress();
      const playing = api.playing();

      // 年代
      const y = yearOf(p);
      const reg = api.region();
      const where = api.high() ? 'high' : reg;
      if (y !== lastYear || where !== lastWhere) {
        lastWhere = where;
        const era = ERAS.find((e) => y >= e.until) || ERAS[ERAS.length - 1];
        const text = era === ERAS[0] ? TODAY[where] || era.text : era.text;
        if (text !== lastCaption) {
          lastCaption = text;
          elCaption.textContent = text;
        }
      }
      if (y !== lastYear) {
        lastYear = y;
        elYear.textContent = y;
        elReign.textContent = reignOf(y);
      }

      // 标题跟着镜头走：看着西院时是海晏堂
      const heading = api.high() ? (p < 0.5 ? '西洋楼遗址' : '西洋楼 · 盛时全景') : reg === 'xf' ? (p < 0.5 ? '线法山遗址' : '线法山 · 方河 · 线法画') : reg === 'far' ? (p < 0.5 ? '谐奇趣遗址' : '谐奇趣 · 黄花阵') : reg === 'mid' ? (p < 0.5 ? '方外观遗址' : '方外观 · 五竹亭 · 养雀笼') : reg === 'west' ? (p < 0.5 ? '海晏堂遗址' : '海晏堂 · 十二生肖') : p < 0.5 ? '大水法遗址' : '大水法 · 远瀛观';
      if (heading !== lastHeading) {
        lastHeading = heading;
        elHeading.textContent = heading;
      }

      // 按钮文字
      const cta = playing > 0 ? '时光倒流 · 一七八三' : playing < 0 ? '流年似水 · 二〇二六' : p < 0.5 ? '复原 · 重返乾隆盛世' : '回到今天';
      if (cta !== lastCta) {
        lastCta = cta;
        elCta.textContent = cta;
      }

      // 时间轴
      if (!scrubbing) elScrub.value = String(Math.round(p * 1000));
      elScrub.style.setProperty('--fill', `${(p * 100).toFixed(1)}%`);

      // 景点标签跟随三维位置
      for (const s of spots) {
        tmp.copy(s.v).project(camera);
        const x = (tmp.x * 0.5 + 0.5) * width;
        const yy = (-tmp.y * 0.5 + 0.5) * height;
        const visible = tmp.z < 1 && tmp.z > -1 && x > 20 && x < width - 90 && yy > 70 && yy < height - 150 && playing === 0 && camera.position.distanceTo(s.v) < 190;
        s.el.classList.toggle('hidden', !visible);
        if (visible) s.el.style.transform = `translate(${x.toFixed(1)}px, ${yy.toFixed(1)}px) translate(-5px, -50%)`;
      }
    },
  };
}
