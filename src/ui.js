import * as THREE from 'three';
import { VIEWS } from './core/director.js';
import { QUALITY } from './core/pipeline.js';
import { createGuide, GUIDE } from './guide.js';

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
  { until: 1861, text: '光绪二十六年（1900 年）八国联军入京，园中劫后残存的建筑和古树又遭土匪、溃兵拆抢砍伐。' },
  { until: 1859, text: '咸丰十年（1860 年）十月，英法联军劫掠圆明园，继而纵火，大火三日不灭。' },
  { until: 1794, text: '蒋友仁去世后水法机械渐次失修，逢皇帝临幸，才以人力提水蓄池、开闸喷放。' },
  { until: 1784, text: '乾隆五十一年（1786 年），描绘西洋楼的二十幅铜版画刻成 —— 今天复原西洋楼，主要就靠这套画。' },
  { until: 0, text: '乾隆四十八年（1783 年），远瀛观落成，西洋楼景区至此全部建成。' },
];

// 中轴景区（正大光明、九州清晏）另有一套：西洋楼那几句讲的是水法，挂不到这边
const ERAS_JZ = [
  { until: 1977, text: '今日 · 遗址公园。' },
  { until: 1901, text: '二十世纪：残存的砖石木料被陆续拆运一空。1929 年，三一八烈士公墓建在九州清晏岛上。' },
  { until: 1861, text: '光绪二十六年（1900 年）八国联军入京，园中劫后残存的建筑和古树又遭土匪、溃兵拆抢砍伐。' },
  { until: 1859, text: '咸丰十年（1860 年）十月，英法联军劫掠圆明园，继而纵火。正大光明殿和九州清晏的殿宇都毁于这场大火。' },
  { until: 1794, text: '嘉庆、道光、咸丰三朝，皇帝仍然每年大半时间住在园中。道光帝 1850 年在九州清晏的慎德堂去世，咸丰帝也出生在这座岛上。' },
  { until: 1784, text: '乾隆朝：正大光明殿是园中的正殿，朝会、庆典、赐宴，以及翰林大考、会试复试都在这里举行；殿后隔着寿山和前湖，就是寝宫九州清晏。' },
  { until: 0, text: '雍正三年（1725 年）起，圆明园成为皇帝长年居住、处理政务的地方，正大光明殿是它的正殿。' },
];

// 福海景区一套
const ERAS_FU = [
  { until: 1977, text: '今日 · 遗址公园。' },
  { until: 1901, text: '二十世纪：残存的砖石木料被陆续拆运。1980 年代起清理蓬岛瑶台、补砌三岛的驳岸；1998 年福海清淤时，整理补砌了方壶胜境的三座亭基。' },
  { until: 1861, text: '光绪二十六年（1900 年）八国联军入京，园中劫后残存的建筑和古树又遭土匪、溃兵拆抢砍伐。' },
  { until: 1859, text: '咸丰十年（1860 年）十月，英法联军劫掠圆明园，继而纵火。据同治年间的奏折，蓬岛瑶台的房子没有烧掉，殿内陈设却被抢掠一空。' },
  { until: 1794, text: '嘉庆、道光两朝，皇帝仍奉皇太后在福海观龙舟。道光三年（1823 年）五月，道光帝两次奉皇太后到蓬岛瑶台看竞渡。' },
  { until: 1784, text: '乾隆朝：每年端午，皇帝率王公大臣在福海西岸的望瀛洲看龙舟竞渡；乾隆诗里，九条龙舟"同向瑶台祝亿龄"。' },
  { until: 0, text: '雍正年间，福海中的三岛已经建成，旧名蓬莱洲；乾隆初年，湖的东北角又建起方壶胜境。' },
];

// "今日"那一句跟着镜头所在的一组走：石屏风是大水法的事，不该挂在别处的标题底下
const TODAY = {
  high: '今日 · 遗址公园。西洋楼是圆明园里留下石构件最多的一处，东西八百多米，残石大多仍在原地。',
  xf: '今日 · 遗址公园。线法山成了一座长满树的土丘，方河的池子还在，蓄着水。',
  far: '今日 · 遗址公园。谐奇趣的残石散在原地；黄花阵是 1987 至 1989 年在原址上重建的。',
  mid: '今日 · 遗址公园。方外观只剩几根石柱和门前的石桥，养雀笼一带成了堆放残石的场地。',
  jz1: '今日 · 遗址公园。正大光明殿的旧址是一片草地，殿后的寿山还在；南面出入贤良门的遗址上盖着考古保护棚。',
  jz2: '今日 · 遗址公园。九州清晏岛四面的水还在，岛上是树林，中路三座殿的台基清理了出来；奉三无私殿一带立着三一八烈士公墓的纪念碑。',
  west: '今日 · 遗址公园。楼前水池的石蚌壳和池沿还在；十二尊兽首 1860 年后流散，至今回归七尊。',
  jzcc: '今日 · 遗址公园。长春仙馆的岛上是一片草地，西面的河还有水，北、东、南三面的河道长满了芦苇。',
  jzqz: '今日 · 遗址公园。勤政亲贤一带是草地和树，殿宇一座不存；西南角压着一组现代平房。',
  jzhh: '今日 · 遗址公园。后湖和一圈岛屿的山形水系还在，岛上多是树林；坦坦荡荡的金鱼池发掘后做了展示，茹古涵今一带是一片空地。',
  fu: '今日 · 遗址公园。福海还是一湖水，可以划船；湖岸是成片的树林和环湖路，沿岸的殿宇一座不存。',
  fuhigh: '今日 · 遗址公园。福海还是一湖水，可以划船；湖岸是成片的树林和环湖路，沿岸的殿宇一座不存。',
  fupd: '今日 · 遗址公园。蓬岛瑶台三岛还在，中岛是一片空台地；东岛的六角亭、北岛的小院和两道曲桥是 1980 年代修的。',
  fufh: '今日 · 遗址公园。方壶胜境的三座亭基和临池石岸还在，湖湾里长满了荷，岸上的楼阁基址藏在树林里。',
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
    when: '乾隆四十八年 · 1783 年落成',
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
    then: '海晏堂以西的一座小楼，坐北朝南，上下两层各三间，重檐的中式庑殿顶，楼两侧各有一道弧形的石阶通到二层。门前一道弧形的水沟，沟上架石桥，桥栏两头外撇成卷。楼内安有两块刻阿拉伯文的石碑；相传乾隆的维吾尔族妃子容妃（"香妃"故事的原型）在这里做礼拜，不过方外观落成时（1759 年）她还没有入宫（1760 年），这一说只能存疑。',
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
    then: '大水法东面的一座圆形土山，同治年间的样式雷图上标作"转马台"：据说皇帝骑马沿盘道一圈圈绕上山顶，在山顶的八角西式亭里往东眺望方河对岸的线法画。山的前后各有一座西洋牌楼门 —— 西面的线法山门、东面的线法山东门，门前成行成列地栽着修剪成三层塔形的树。',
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
    then: '又叫线法墙。"线法"就是西洋的透视画法：方河东岸南北两边各砌五道"八"字形断墙，一道比一道靠后、靠里，墙上挂着画有西洋街市楼房的布景，从对岸望过去俨然一条伸向远山的街道 —— 一座露天的布景戏台。布景可以更换：据清末老太监的回忆，后来改画过新疆阿克苏的风光（"为香妃思乡而画"是附会）。布景两侧临河各有一座券门小楼。',
    now: '今天地面上什么都没有了，原址是树林和停车场。每边五道断墙照铜版画《湖东线法画》和 1934 年的测绘图（园方文章里另有"七道"一说）；两座券门小楼和尽头的远山照铜版画《湖东线法画》；每道墙多长、多高、斜多少是我推定的，墙上的房子是我照铜版画的意思画的，不是原画。',
  },
  // ---- 中轴景区 ----
  {
    name: '正大光明殿',
    at: [-1377, 12, 1150],
    fly: { pos: [-1397, 4.6, 1186], tgt: [-1377, 5, 1150] },
    when: '雍正三年 · 1725',
    then: '圆明园的正殿，皇帝在这里举行朝会、庆典、赐宴，翰林大考、会试复试也在这里考；殿内悬雍正帝手书"正大光明"匾。文献记它面阔七间、四面出廊、檐柱高一丈六尺（5.12 米），灰瓦卷棚歇山顶；殿前的月台长十二丈二尺、宽四丈二尺、高四尺，这几个数是照着做的。红柱、白台基、殿后寿山上的笋石和松，照的是《圆明园四十景图》。各间的宽窄、进深和台阶的位置是推定的；月台是乾隆中后期加建的，这里画的是有月台之后的样子。',
    now: '殿址今天是一片草地，地面上没有留下立着的东西，只有殿后的寿山还在。',
  },
  {
    name: '出入贤良门',
    at: [-1377, 9, 1232],
    fly: { pos: [-1394, 3.2, 1270], tgt: [-1377, 4, 1232] },
    when: '雍正三年 · 1725',
    then: '圆明园的二宫门，五间门殿，当中三间开门；两侧各一座朝房，门前一道弯成"几"字的月牙河，河上架石平桥，两岸是红栏杆 —— 这些照的是《四十景图》。门的尺寸、河的宽窄和走向、桥的座数（按一种说法做了三座）没有可靠的数字，是推定的。',
    now: '门址经过考古发掘，上面盖着保护棚；月牙河早已填平。',
  },
  {
    name: '九洲清晏殿',
    at: [-1368, 15, 952.5],
    fly: { pos: [-1402, 9, 908], tgt: [-1377, 5, 948] },
    when: '康熙末年至雍正初年',
    then: '岛上中路最北的一座，皇帝的寝宫，面朝后湖。文献记它七间、周围廊、北面出三间抱厦；抱厦前有码头，可以从这里登船。屋顶做成灰瓦卷棚歇山是照《四十景图》上的样子，开间和进深是推定的。',
    now: '殿的台基已经清理出来，地面上能看到条石边和柱础。',
  },
  {
    name: '奉三无私殿',
    at: [-1377, 11.5, 984.5],
    fly: { pos: [-1389, 12, 1016], tgt: [-1377, 4, 986] },
    when: '康熙末年至雍正初年',
    then: '中路当中的一座，七间，是举行家宴和宗亲宴的地方。它的前檐离圆明园殿的后檐十丈六尺（33.9 米），这个距离有记载，是照着摆的；院子宽约 26 米，取自同治年间的重修图。两边的游廊照《四十景图》，殿本身的尺寸是推定的。',
    now: '台基已清理出来。',
  },
  {
    name: '圆明园殿',
    at: [-1386, 8.5, 1030],
    fly: { pos: [-1393, 3, 1078], tgt: [-1377, 4, 1030] },
    when: '康熙四十八年赐园之后 · 1709—',
    then: '岛的正门，五间，面朝前湖，殿上悬康熙御书"圆明园"匾。五间有文献；做成歇山顶、当中三间开门、前后出廊都是推定的。',
    now: '台基已清理出来。隔着前湖南望，就是寿山和正大光明殿址。',
  },
  {
    name: '清晖阁',
    at: [-1459, 13, 953],
    fly: { pos: [-1492, 10, 922], tgt: [-1459, 6, 953] },
    when: '雍正年间',
    then: '岛西北角的一座两层楼，七间，对着后湖。文献说它是两层七间，《四十景图》上西北角也画着一座楼；它在岛上的准确位置、每层的高矮和屋顶样式是推定的。东西两路其余的院落只知道有哪几组（乐安和、怡情书史、天地一家春……），每一座房子的位置和大小都是按画面的疏密布的，不是按图复原。',
    now: '岛上东西两路今天都是树林。',
  },
  {
    name: '勤政殿',
    at: [-1274, 11, 1140],
    fly: { pos: [-1262, 4.2, 1171], tgt: [-1274, 4.5, 1141] },
    when: '雍正三年 · 1725',
    then: '勤政亲贤的正殿，皇帝驻园时日常办事的地方 —— 乾隆帝说自己每天在这里"披省章奏，召对臣工"。文献记它五楹，殿内悬雍正帝手书"勤政亲贤"匾，后檐悬"为君难"匾，宝座屏风上是乾隆帝手书的《无逸》；殿前一个近方形的回廊院，南面正中开垂花门，殿后靠墙叠着太湖石；殿东有书房，夏天在殿里召见，春秋两季在书房。这些照文献，书房做成东山墙外的一间耳房是推定的。殿前的三间抱厦取自一种记载（另一种说前后各接三间），开间宽窄和高矮是推定的。',
    now: '殿址今天压在一组办公平房下面；2004 年的考古探沟找到了它的基础。',
  },
  {
    name: '保合太和殿',
    at: [-1195, 12.5, 1112],
    fly: { pos: [-1181, 15, 1153], tgt: [-1197, 5, 1112] }, // 站在芳碧丛的屋顶上空：殿、抱厦、两道廊和后面的富春楼都在画里
    when: '雍正三年 · 1725（整组建成）',
    then: '勤政亲贤中路的正殿。圆明园管理处的资料说它面阔九间、前接三间抱厦，这里照这个做；《日下旧闻考》却记作"正殿三楹"，两说不合。殿前是芳碧丛，一座南向、四面围廊的五间敞厅，道光帝在诗注里说自己"长夏每于此阅折批章"；殿后是两层的富春楼，楼东北的小院叫竹林清响。各座的先后次序照文献，尺寸是推定的。',
    now: '这一带今天是草地和树，芳碧丛的假山和散落的柱础还在。',
  },
  {
    name: '长春仙馆',
    at: [-1522, 10, 1138],
    fly: { pos: [-1507, 7.5, 1160], tgt: [-1522, 4, 1138] },
    when: '不晚于雍正年间',
    then: '岛上东院的正殿。《日下旧闻考》："门三楹，正殿五楹，后殿为绿荫轩，正殿西廊后为丽景轩"，间数照这几句话做。乾隆帝做皇子时住在这里；即位后，逢节庆接皇太后来住，乾隆四十二年（1777 年）皇太后在这里去世。灰瓦卷棚、红柱白墙照《四十景图》；正殿、厢房、后殿的大小和间距是推定的。',
    now: '岛上今天是一片草地，殿宇无存。',
  },
  {
    name: '含碧堂',
    at: [-1568, 9, 1155],
    fly: { pos: [-1561, 5, 1184], tgt: [-1568, 4, 1152] },
    when: '乾隆后期以前（见于《日下旧闻考》）',
    then: '岛上西院的正堂，五楹。《日下旧闻考》说长春仙馆之西为含碧堂，堂后为林虚桂静，旁边是古香斋，林虚桂静东稍南为墨池云，后面是随安室 —— 房子的名字和先后照记载，每座的位置是照这几句话排的，大小是推定的。院里的方亭和南岸的红栏杆、湖石照《四十景图》。',
    now: '无存。',
  },
  // ---- 后湖九岛 ----
  {
    name: '上下天光',
    at: [-1470, 15, 744],
    fly: { pos: [-1450, 9, 802], tgt: [-1472, 5, 748] },
    when: '雍正初年',
    then: '湖北岸的临水楼阁。《日下旧闻考》："有楼上下各三楹，为上下天光，左右各有六方亭，后为平安院"；乾隆诗序说楼前一道曲桥"垂虹驾湖，蜿蜒百尺……中为广亭"。据端木泓的考证，楼下五间、楼上三间卷棚歇山敞宇，这里照此做；道光七年（1827 年）改称涵月楼。曲桥的走法、两座六角亭的位置照《四十景图》推定，楼后的土山和平安院的小屋是推定的。',
    now: '标识展示；2004 年是"恢复历史残貌"的试点景点之一。',
  },
  {
    name: '慈云普护',
    at: [-1385, 12, 725],
    fly: { pos: [-1376, 9, 792], tgt: [-1392, 5, 718] },
    when: '乾隆九年（1744）以前',
    then: '湖北岸正中。《日下旧闻考》："前殿南临后湖，三楹，为欢喜佛场；其北楼宇三楹……上奉观音大士，下祀关圣帝君；东偏为龙王殿，祀圆明园昭福龙王"。乾隆的词序说"有楼三层，刻漏钟表在焉"，旁边是道士庐，"渡桥即为上下天光"。佛、关帝、龙王供在一处，帝后园居时常来拈香。钟楼做成六角是百科里的一说，各座的大小是推定的。',
    now: '标识展示。',
  },
  {
    name: '碧桐书院',
    at: [-1276, 10, 695],
    fly: { pos: [-1257, 9, 726], tgt: [-1276, 4, 698] }, // 站在前面那道河的水面上空
    when: '雍正年间（时称梧桐院）',
    then: '"由五福堂渡河而北，山阜旋绕，内为碧桐书院，前宇三楹，正殿五楹，后照殿五楹，其西岩石上为云岑亭"；诗序说"前接平桥，环以带水，庭左右修梧数本"。雍正时叫梧桐院，是当时园中的几处书院之一。间数和前后次序照记载，院子的大小、云岑亭的样子和岛上的土山是推定的。',
    now: '标识展示，地形和植物没有恢复。',
  },
  {
    name: '天然图画',
    at: [-1285, 15, 815],
    fly: { pos: [-1320, 12, 862], tgt: [-1272, 5, 815] },
    when: '康熙年间（时称竹子院）',
    then: '"池西北方楼为天然图画，楼北为朗吟阁，又北为竹薖楼，东为五福堂五楹……"；诗序说"庭前修篁万竿与双桐相映"。康熙时叫竹子院，五福堂的匾是康熙御书；雍正即位前喜欢住在这里；乾隆二十九年（1764 年）起，五岁的颙琰（后来的嘉庆帝）赐居于此多年。岛南的池子和池中小岛道光年间填平了。楼阁的高矮、朗吟阁下的高台、竹林的范围是推定的。',
    now: '2000 年拆迁了岛上的民房，2004 年清挖水系；植物没有恢复。',
  },
  {
    name: '镂月开云',
    at: [-1224, 13, 960],
    fly: { pos: [-1205, 8, 1003], tgt: [-1224, 4, 960] },
    when: '康熙年间（时称牡丹台）',
    then: '岛上的正殿就是纪恩堂："殿以香楠为材，覆二色瓦，焕若金碧，前植牡丹数百本，后列古松"。康熙六十一年（1722 年）春，雍亲王请父亲康熙来园中赏牡丹，十二岁的弘历在这里觐见祖父，此后被带进宫中养育 —— 乾隆后来为此题了"纪恩堂"。屋顶做成蓝琉璃黄脊是照《四十景图》和"二色瓦"一语推定的；牡丹台上的花没有做。',
    now: '标识展示；2008 年从山东引种了九株百年牡丹。',
  },
  {
    name: '杏花春馆',
    at: [-1578, 12, 773],
    fly: { pos: [-1525, 26, 810], tgt: [-1592, 3, 762] }, // 越过东面的土山往下看谷里（"四面环山、中间为谷"）
    when: '康熙年间（时称菜圃）',
    then: '仿村野的一处："矮屋疏篱，东西参错，环植文杏"。《日下旧闻考》记有春雨轩、杏花村、涧壑余清、镜水斋、抑斋、翠微堂；景内一座重檐四方亭挂"杏花春馆"匾。乾隆二十年（1755 年）改建，去掉菜圃、开了水渠；乾隆常在春雨轩观天候、祈雨谢雨。岛四面环山、中间是谷 —— 房子的位置和四面的土山是照这句话推定的。',
    now: '2004 年"恢复历史残貌"的试点之一，春天有杏花。',
  },
  {
    name: '坦坦荡荡',
    at: [-1562, 9, 885],
    fly: { pos: [-1528, 17, 937], tgt: [-1562, 0, 885] },
    when: '康熙年间（时称金鱼池）',
    then: '"凿池为鱼乐国，池周舍下，锦鳞数千头"。2002 至 2004 年的发掘量出了金鱼池：总长东西 68.75 米、南北 44.8 米，北边两池各 31.76 × 16.94 米，南池 69.24 × 25.7 米，深 3 米，三池之间是五间的光风霁月敞厅。池子的尺寸照发掘报告；三个池子在外框里怎么摆、池南的坦坦荡荡殿和素心堂、东北的知鱼亭照记载推定。',
    now: '金鱼池的池帮做了展示，池北的碧澜桥已经复建。',
  },
  {
    name: '茹古涵今',
    at: [-1562, 14, 999],
    fly: { pos: [-1505, 16, 1002], tgt: [-1562, 4, 1000] }, // 九州清晏岛西面的河上
    when: '乾隆初年（韶景轩 1739 年建成）',
    then: '"茹古涵今，五楹，南向，其后方殿为韶景轩，四面各五楹……"；诗序说"缭以曲垣，缀以周廊，邃馆明窗，牙签万轴" —— 藏书读书的地方（另有记载说乾隆初年韶景轩是慧贤皇贵妃的住处）。韶景轩做成四面各五间的方殿照记载，院子的大小、廊子的走法是推定的。',
    now: '一片空地；2007 年植树时在隔水西岸的土山下挖出过砖石基址。',
  },
  // ---- 福海景区 ----
  {
    name: '蓬岛瑶台',
    at: [-716, 15, 432],
    fly: { pos: [-680, 17, 507], tgt: [-716, 5, 448] }, // 东南方的湖面上空
    when: '雍正年间（旧名蓬莱洲）',
    then: '福海中央的三座岛。《日下旧闻考》："门三楹，南向，正殿七楹。殿前东为畅襟楼，西为神洲三岛……东南度桥为东岛，有亭为瀛海仙山；西北度桥为北岛，正宇三楹"。乾隆说这里"仿李思训画意，为仙山楼阁之状" —— 仿传说中东海上的蓬莱仙岛。岛和岸之间不架桥，"往来祇藉舟相通"。端午节皇帝奉皇太后在福海看龙舟，龙舟"同向瑶台祝亿龄"。三座岛的轮廓照遗址量；正殿的绿琉璃顶、各座的位置和大小是推定的。',
    now: '据同治年间的奏折，1860 年岛上的房子没有被烧，只是陈设被抢光；后来何时毁掉，一说是同治九年（1870 年）失火，没找到档案原文。今天中岛是一片空台地；东岛的六角亭、北岛的小院、两道曲桥是 1980 年代修的，北岛那组是仿古建筑。',
  },
  {
    name: '方壶胜境',
    at: [-529, 22, 22],
    fly: { pos: [-518, 18, 150], tgt: [-528, 7, 45] }, // 湖湾南面的水上
    when: '乾隆初年（1740 年挂齐匾额）',
    then: '福海东北角湖湾北岸的一组琉璃瓦顶的楼阁，取传说中海上仙山"方壶"之名。前部三座重檐亭坐在白石高台上伸进水里，中间一座是迎薰亭；岸上两层的方壶胜境楼"上下各五楹"，楼上叫宜春殿，楼前立两座牌坊；再往北是哕鸾殿、琼华楼。整组十一座楼阁，是贮藏佛像的地方 —— 《地盘全图》上注着大小佛像两千二百多尊、佛塔三十二座。三座亭基照遗址量；岸上各座的位置、大小和琉璃的颜色照《四十景图》推定。',
    now: '三座亭基和北面的临池石岸还在，1998 年福海清淤时整理补砌过；湖湾里长满了荷，岸上是树林，"古建基址今多有残存"。湖湾南口今天是福海游船的一个码头。',
  },
  {
    name: '望瀛洲',
    at: [-973.5, 10, 318],
    fly: { pos: [-930, 11, 336], tgt: [-975, 4, 318] },
    when: '乾隆九年（1744）以前',
    then: '福海西岸临水的一座四方亭，属澡身浴德一景。乾隆每年端午率王公大臣在这里看福海上的龙舟竞渡（乾隆二十一年五月初一、初四、初五连看三天）；嘉庆多在南面的澄虚榭看；道光三年龙船上表演的节目有二十二种。亭的样子、大小是推定的。',
    now: '西岸今天是树林和环湖路。',
  },
  {
    name: '夹镜鸣琴',
    at: [-548, 12, 729],
    fly: { pos: [-562, 10, 688], tgt: [-546, 5, 732] },
    when: '乾隆九年（1744）以前',
    then: '福海南岸出水口上"架虹桥一道，上构杰阁"，取李白"两水夹明镜"的诗意；东边山上是广育宫。桥和阁的大小、阁的样子照《四十景图》推定。',
    now: '卫星影像上，出水口上今天是一座便桥。',
  },
];

/** 把 HTML 界面接到应用上。api 由 main.js 提供 */
/** 各处介绍卡飞去的机位：种树时让开它们（见 world/jz/plants.js），飞行测试也用（见 debug.js） */
export const SPOT_FLIGHTS = SPOTS.filter((s) => s.fly).map((s) => ({ name: s.name, ...s.fly }));
export const SPOT_CAMS = SPOT_FLIGHTS.map((s) => s.pos);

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
  const elRole = $('role');
  const elNote = $('note');
  let lastRole = '';
  let lastNoteZone = '';
  let pendingArrive = 0; // 点了机位按钮：等镜头飞到了，第一次到的话展开这一处的导览
  let gkey = 'east';
  let layoutTick = 0;
  let rectTick = 0;
  const blockRects = [];

  // ---------- 复原按钮与时间轴 ----------
  elCta.addEventListener('click', () => {
    elCta.classList.remove('pulse');
    guide.close(); // 看复原的过程：把导览卡收起来，免得挡住画面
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
  // 两个景区各一组机位，顶上两个页签切换（切过去就是那一片的第一个机位）
  const ZONES = [['xyl', '西洋楼', 'hero'], ['jz', '中轴', 'jz'], ['fu', '福海', 'pdyt']];
  const elTabs = document.createElement('div');
  elTabs.className = 'row tabs';
  const tabs = {};
  for (const [id, label, first] of ZONES) {
    const b = document.createElement('button');
    b.textContent = label;
    b.addEventListener('click', () => {
      if (api.zone() !== id) {
        pendingArrive = performance.now();
        api.goView(first);
      }
    });
    elTabs.appendChild(b);
    tabs[id] = b;
  }
  elViews.appendChild(elTabs);
  const viewButtons = [];
  for (const v of VIEWS) {
    const b = document.createElement('button');
    b.textContent = v.name;
    b.addEventListener('click', () => {
      pendingArrive = performance.now();
      api.goView(v.id);
    });
    elViews.appendChild(b);
    viewButtons.push([v.zone || 'xyl', b]);
  }
  let lastZone = '';
  const showZone = (z) => {
    if (z === lastZone) return;
    lastZone = z;
    for (const k of Object.keys(tabs)) tabs[k].classList.toggle('on', k === z);
    const place = document.querySelector('.place');
    if (place) place.textContent = z === 'jz' ? '圆明园 · 九州景区中轴' : z === 'fu' ? '圆明园 · 福海景区' : '圆明园 · 长春园西洋楼';
    for (const [vz, b] of viewButtons) b.style.display = vz === z ? '' : 'none';
  };
  showZone('xyl');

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
    el.addEventListener('click', () => showSpot(s));
    elSpots.appendChild(el);
    return { ...s, el, v: new THREE.Vector3(...s.at) };
  });
  function showSpot(s) {
    guide.close();
    openSpot = s;
    $('card-title').textContent = s.name;
    $('card-when').textContent = `建于 ${s.when}`;
    $('card-then').textContent = s.then;
    $('card-now').textContent = `今日：${s.now}`;
    elCard.classList.add('show');
    api.flyTo(s.fly.pos, s.fly.tgt);
  }
  const closeCard = () => {
    openSpot = null;
    elCard.classList.remove('show');
  };
  $('card-close').addEventListener('click', closeCard);

  // ---------- 导览 ----------
  const guide = createGuide({
    onSpot: (name) => {
      const s = spots.find((x) => x.name === name);
      if (s) showSpot(s);
    },
    onToggle: (open) => {
      document.body.classList.toggle('guide-open', open);
      if (open) {
        closeCard();
        layoutGuide();
      }
    },
  });
  // 桌面上导览卡放在标题下面、底栏上面（窄一点的屏幕上底栏会挡住左下角）
  const elGuide = $('guide');
  const elTitle = $('title');
  const elDock = $('dock');
  function layoutGuide() {
    if (window.innerWidth <= 760) {
      elGuide.style.top = '';
      elGuide.style.bottom = '';
      elGuide.style.width = '';
      return;
    }
    const t = elTitle.getBoundingClientRect();
    const d = elDock.getBoundingClientRect();
    const left = elGuide.getBoundingClientRect().left;
    elGuide.style.top = `${Math.round(t.bottom + 14)}px`;
    // 底栏左边留得出 330 像素以上：卡收窄一点，一直伸到底；否则照原宽，停在底栏上面
    const room = d.left - left - 16;
    if (room >= 330) {
      elGuide.style.width = `${Math.min(400, Math.floor(room))}px`;
      elGuide.style.bottom = '24px';
    } else {
      elGuide.style.width = '';
      elGuide.style.bottom = `${Math.round(window.innerHeight - d.top + 14)}px`;
    }
  }
  window.addEventListener('resize', layoutGuide);
  $('guide-btn').addEventListener('click', () => (guide.isOpen ? guide.close() : guide.open(gkey)));

  // ---------- 键盘 ----------
  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement) return;
    if (e.code === 'Space') {
      e.preventDefault();
      elCta.click();
    } else if (e.key === 'h' || e.key === 'H') document.body.classList.toggle('ui-off');
    else if (e.key === 'i' || e.key === 'I') guide.isOpen ? guide.close() : guide.open(gkey);
    else if (e.key === 'Escape') {
      closeCard();
      guide.close();
    }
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
      // 第一次打开：等片头褪掉，先讲一讲圆明园是什么
      setTimeout(() => guide.welcome(gkey), 1900);
    },
    setQualityLabel(id) {
      for (const k of Object.keys(qButtons)) qButtons[k].classList.toggle('on', k === id);
    },
    update(camera, width, height) {
      const p = api.progress();
      const playing = api.playing();
      showZone(api.zone());

      // 年代
      const y = yearOf(p);
      const reg = api.region();
      const zone = api.zone();
      const where = reg.startsWith('jz') ? reg : zone === 'fu' ? (api.high() ? 'fuhigh' : reg) : api.high() ? 'high' : reg;
      gkey = zone === 'jz' ? (api.high() ? 'jzhigh' : reg) : zone === 'fu' ? (api.high() ? 'fuhigh' : reg) : api.high() ? 'high' : reg;
      const role = (GUIDE[gkey] || {}).role || '';
      if (role !== lastRole) {
        lastRole = role;
        elRole.textContent = role;
      }
      guide.update(gkey, zone, api.target());
      if (pendingArrive && !api.flying() && performance.now() - pendingArrive > 500) {
        pendingArrive = 0;
        guide.arrive(gkey);
      }
      if (guide.isOpen && ++layoutTick % 20 === 0) layoutGuide();
      if (zone !== lastNoteZone) {
        lastNoteZone = zone;
        elNote.textContent = zone !== 'xyl' ? '依据《圆明园四十景图》、文献与遗址现状所作的艺术复原 · 色彩与细部含推测' : '依据乾隆朝西洋楼铜版画与遗址现状所作的艺术复原 · 色彩与细部含推测';
      }
      if (y !== lastYear || where !== lastWhere) {
        lastWhere = where;
        const eras = where.startsWith('jz') ? ERAS_JZ : where.startsWith('fu') ? ERAS_FU : ERAS;
        const era = eras.find((e) => y >= e.until) || eras[eras.length - 1];
        const text = era === eras[0] ? TODAY[where] || era.text : era.text;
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
      const heading = zone === 'fu'
        ? reg === 'fupd' && !api.high() ? (p < 0.5 ? '蓬岛瑶台遗址' : '蓬岛瑶台') : reg === 'fufh' && !api.high() ? (p < 0.5 ? '方壶胜境遗址' : '方壶胜境') : p < 0.5 ? '福海' : '福海 · 蓬岛瑶台 · 方壶胜境'
        : reg === 'jzhh' ? (p < 0.5 ? '后湖遗址' : '后湖 · 九州') : reg === 'jzcc' ? (p < 0.5 ? '长春仙馆遗址' : '长春仙馆') : reg === 'jzqz' ? (p < 0.5 ? '勤政亲贤遗址' : '勤政亲贤') : reg === 'jz1' ? (p < 0.5 ? '正大光明遗址' : '正大光明') : reg === 'jz2' ? (p < 0.5 ? '九州清晏遗址' : '九州清晏 · 前湖 · 后湖') : api.high() ? (p < 0.5 ? '西洋楼遗址' : '西洋楼 · 盛时全景') : reg === 'xf' ? (p < 0.5 ? '线法山遗址' : '线法山 · 方河 · 线法画') : reg === 'far' ? (p < 0.5 ? '谐奇趣遗址' : '谐奇趣 · 黄花阵') : reg === 'mid' ? (p < 0.5 ? '方外观遗址' : '方外观 · 五竹亭 · 养雀笼') : reg === 'west' ? (p < 0.5 ? '海晏堂遗址' : '海晏堂 · 十二生肖') : p < 0.5 ? '大水法遗址' : '大水法 · 远瀛观';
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
      // 近的先摆；和已经摆上的标签叠在一起的就先不显示（顺着中轴望过去，三座殿的标签会落在同一处）
      // 标题和打开着的导览卡也算"已经摆上的"：标签不压在说明文字上
      if (++rectTick % 30 === 1) {
        blockRects.length = 0;
        for (const e of [elTitle, guide.isOpen ? elGuide : null]) {
          if (!e) continue;
          const r = e.getBoundingClientRect();
          blockRects.push([r.left - 8, r.top - 8, r.right + 8, r.bottom + 8]);
        }
      }
      const placed = [];
      const order = spots.map((s) => [camera.position.distanceTo(s.v), s]).sort((a, b) => a[0] - b[0]);
      for (const [dist, s] of order) {
        tmp.copy(s.v).project(camera);
        const x = (tmp.x * 0.5 + 0.5) * width;
        const yy = (-tmp.y * 0.5 + 0.5) * height;
        let visible = tmp.z < 1 && tmp.z > -1 && x > 20 && x < width - 90 && yy > 70 && yy < height - 150 && playing === 0 && dist < 190;
        if (visible) {
          const w = 34 + s.name.length * 17;
          if (placed.some((r) => x < r[0] + r[2] && x + w > r[0] && Math.abs(yy - r[1]) < 26)) visible = false;
          else if (blockRects.some((r) => x < r[2] && x + w > r[0] && yy + 13 > r[1] && yy - 13 < r[3])) visible = false;
          else placed.push([x, yy, w]);
        }
        s.el.classList.toggle('hidden', !visible);
        if (visible) s.el.style.transform = `translate(${x.toFixed(1)}px, ${yy.toFixed(1)}px) translate(-5px, -50%)`;
      }
    },
  };
}
