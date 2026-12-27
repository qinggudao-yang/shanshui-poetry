// The title names the subject more reliably than an incidental metaphor in a line.
// The scroll retains its subject, even when reflow moves it to the lower margin.
/** @param {string} title @param {string} verse */
function subject(title, verse) {
  if (/^(静夜思|枫桥夜泊|宿建德江|春江花月夜|泊秦淮|月夜忆舍弟|夜泊|旅夜书怀|问刘十九)/.test(title))
    return 'moon-boat';
  if (/^(登高|黄鹤楼|登岳阳楼|水调歌头|念奴娇|滕王阁|登鹳雀楼|望岳|登金陵|登幽州台|登楼)/.test(title))
    return 'high-tower';
  if (/^(蜀道难|江雪|白雪歌|逢雪|终南望余雪|绝句·两个黄鹂)|雪中|咏雪|寒江|大雪/.test(title)) return 'snow-crag';
  // Historical reflection looks back from a height. A campaign, garrison or
  // frontier hunt belongs at the pass, even under a garden-associated tune.
  if (/^(赤壁$|八阵图|叠?题乌江亭|书愤|过零丁洋|破阵子·四十年来家国|蒿里行)|怀古|览古|满江红/.test(title))
    return 'high-tower';
  if (/使至塞上|战城南|观猎|营州歌|雁门胡人歌|雁门太守行|从军行|塞下曲|出师西征|出塞|塞上听吹笛|河湟有感|逢病军人|闻官军|石壕吏|密州出猎|金错刀行|空碛无边/.test(title))
    return 'city-gate';
  if (/大漠|塞上|塞下秋|胡人|胡儿|战城|沙场|铁马|金戈|匈奴|征战|百战|战士|战死|战尘|战场|战骨|铁衣|铁骑|金甲|戍楼|戍旗|戍梁州|边声|边庭|边亭|胡虏|胡尘|胡笳|羽檄|王师|烽火|汉家营|干戈|愁兵|乱兵|收取关山|塞垣/.test(verse) ||
      /单于|将军/.test(verse.replace(/小单于|将军西第/g, '')))
    return 'city-gate';
  if (/^(女冠子|清明|江南春|青玉案|鹊踏枝|生查子|蝶恋花|玉楼春|浣溪沙|庭院|游园|元夕|临江仙·梦后)/.test(title))
    return 'garden-pavilion';
  if (/^(山居秋暝|过故人庄|饮酒|归园田居|鹿柴|寻隐者|竹枝词|辋川|田园|村居)|山庄|草堂/.test(title))
    return 'cottage-hill';
  if (/^(竹里馆|梅花|相思|江畔独步寻花|咏|题竹|墨梅|卜算子·咏梅|小池|爱莲|早梅|山园小梅)/.test(title))
    return 'shizhuzhai-sprig';
  if (
    /^(送|前出塞|后出塞|出塞|入塞|从军行|渭城曲|别|凉州词|塞下曲|塞上曲|燕歌行|关山月)|边塞|关山|行军|送别/.test(
      title,
    )
  )
    return 'city-gate';
  if (/登|望远|楼上|楼记|岳阳|高台/.test(title)) return 'high-tower';
  if (/舟|江月|月夜|渡|泊|夜归|夜雨|泛湖|江行|江村|渔|海上|江南曲/.test(title)) return 'moon-boat';
  if (/隐|山中|山家|溪居|庄|田家|访|山居|归山|山寺/.test(title)) return 'cottage-hill';
  if (/风雪|孤寒|积雪|千山雪|寒林|绝壁|栈道|冰封|雪满|雪深|冻云/.test(verse)) return 'snow-crag';
  if (/关塞|玉门关|边城|铁骑|征马|征人|胡马|孤城|古道|塞外|长亭/.test(verse)) return 'city-gate';
  if (/扁舟|渔火|孤帆|孤舟|船头|夜泊|江上|江水|泊船|江湖|江流|月落|水天|江南岸|客船|归帆/.test(verse))
    return 'moon-boat';
  if (/倚楼|登临|凭栏|凭阑|危楼|层楼|高楼|江楼|台榭|城楼/.test(verse)) return 'high-tower';
  if (/柴门|茅舍|茅屋|草屋|田园|村舍|空山|深山|山寺|山村|山路|斜径/.test(verse)) return 'cottage-hill';
  if (/帘|庭院|画楼|小桥|小轩|深院|香阁|秋千|西厢|垂杨|池塘|阑干|灯市|花园|栏杆|鸳鸯/.test(verse))
    return 'garden-pavilion';
  return 'shizhuzhai-sprig';
}

/** @param {PageNode} poem */
export function motifFor(poem, limit = 0) {
  const title = poem.n;
  const verse = poem.l === 2 ? '' : poem.k.map((c) => c.n).join('');
  const scene = poem.l === 2 ? 'cottage-hill' : subject(title, verse);
  const words = title + verse;
  const sprig = /竹|篁|笋|筠/.test(title)
    ? 'bamboo'
    : /梅|相思|寻花|梨花|桃花|杏花/.test(title)
      ? 'plum'
      : /荷|莲|芙蕖|芙蓉|池上|小池/.test(words)
        ? 'lotus'
        : /竹|篁|笋|筠|清风/.test(words)
          ? 'bamboo'
          : /梅|花|红豆|桃|樱|春色/.test(words)
            ? 'plum'
            : /石|岩|峰|山|志|剑|金|铁|士/.test(words)
              ? 'rock'
              : 'orchid';
  return {
    motif: limit > 0 || verse.length >= 140 || /^(琵琶行|长恨歌|长安古意)/.test(title) ? 'scroll-folio' : scene,
    scene,
    sprig,
    lamp: /问刘十九|黄州快哉亭|枫桥夜泊|元夕|元夜|灯漫挂|灯火|渔火|渔灯|夜泊|江船火|灯市/.test(words),
    rain: /黄州快哉亭|烟雨|夜雨|细雨|微雨|春雨|秋雨|雨丝|霖|潇潇雨/.test(words) && !/雪/.test(words),
    moon: /月光|明月|夜|月明|月落|月出|月白|月色|残月|新月/.test(words),
  };
}
