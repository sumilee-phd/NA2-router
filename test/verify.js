// 라우터 연습기 대조 시험: node test/verify.js
// 1) 과제마다 모범 답안(전체 명령·약어)을 시험 방식으로 실행해 채점이 통과하는지, 두 답안의 최종 상태가 같은지
// 2) 일부러 틀린 답안이 불합격으로 채점되는지
// 3) 시험 방식: 협회 실기 연습 프로그램에서 확인한 입력별 결과(2026-11-15, CDP는 2026-12-07)와 같은지
// 4) Packet Tracer 방식: Router-PT(IOS 12.2)에서 확인한 문구와 같은지
'use strict';
const path = require('path');
const E = require(path.join(__dirname, '..', 'js', 'engine.js'));
const T = require(path.join(__dirname, '..', 'js', 'tasks.js'));

let pass = 0, fail = 0;
function ok(cond, name) { if (cond) pass++; else { fail++; console.log('  실패: ' + name); } }
function run(st, lines) { const outs = []; lines.forEach(l => { E.exec(st, l).forEach(o => outs.push(o)); }); return outs; }
function texts(outs) { return outs.map(o => o.text); }
function hasErr(outs) { return outs.some(o => o.cls === 'err'); }
function fresh(task) { return E.create({ hostname: task.router, setup: task.setup }); }
function stateSig(st) { return JSON.stringify({ cfg: st.cfg, s: st.startup, m: st.mode, sh: st.shows.slice().sort(), e: st.everPriv }); }

console.log('1. 모범 답안(시험 방식)');
T.TASKS.forEach(task => {
  const a = fresh(task), b = fresh(task);
  const oa = run(a, task.steps.map(s => s.f)), ob = run(b, task.steps.map(s => s.s));
  ok(!hasErr(oa), task.id + ' 전체 명령 오류 없음 ' + JSON.stringify(texts(oa).filter(Boolean).slice(-3)));
  ok(!hasErr(ob), task.id + ' 약어 오류 없음 ' + JSON.stringify(texts(ob).filter(Boolean).slice(-3)));
  ok(T.grade(task, a).pass, task.id + ' 전체 명령 채점 통과');
  ok(T.grade(task, b).pass, task.id + ' 약어 채점 통과');
  ok(stateSig(a) === stateSig(b), task.id + ' 두 답안 최종 상태 같음');
  ok(a.mode === 'priv' && !a.pending, task.id + ' 끝난 뒤 특권 모드');
});

console.log('2. 틀린 답안');
(function () {
  let t = T.byId('if-fa0'), st = fresh(t);
  run(st, ['en', 'conf t', 'int fa0/0', 'ip add 192.168.50.1 255.255.255.0', 'end', 'copy r s', '']);
  ok(!T.grade(t, st).pass, 'no shutdown 빠뜨림 → 불합격');
  st = fresh(t);
  run(st, ['en', 'conf t', 'int fa0/0', 'ip add 192.168.50.1 255.255.255.0', 'no sh', 'end']);
  const g = T.grade(t, st);
  ok(!g.pass && g.items[0].run && !g.items[0].saved, '저장 안 함 → 실행 설정만 맞고 불합격');
  t = T.byId('sec-add'); st = fresh(t);
  run(st, ['en', 'conf t', 'int fa0/0', 'ip add 192.168.61.1 255.255.255.0', 'end', 'copy r s', '']);
  ok(!T.grade(t, st).pass && st.cfg.ifs['FastEthernet0/0'].ip === '192.168.61.1', 'secondary 빠뜨림 → 첫 주소 덮어씀');
  t = T.byId('route-24'); st = fresh(t);
  run(st, ['en', 'conf t', 'ip route 192.168.70.0 255.255.255.0 10.10.10.2', 'ip route 0.0.0.0 0.0.0.0 10.10.10.2', 'end', 'copy r s', '']);
  ok(!T.grade(t, st).pass, '기본 경로 함께 입력 → 불합격');
  t = T.byId('pw-vty'); st = fresh(t);
  run(st, ['en', 'conf t', 'line vty 0 4', 'password icqa', 'login', 'end', 'copy r s', '']);
  ok(!T.grade(t, st).pass, '비밀번호 소문자 → 불합격');
  t = T.byId('show-route'); st = fresh(t);
  run(st, ['en', 'sh ip ro']);
  ok(!T.grade(t, st).pass, 'show 후 저장 안 함 → 불합격');
  t = T.byId('if-fa0'); st = fresh(t);
  run(st, ['en', 'conf t', 'int fa0/0', 'ip add 192.168.50.1 255.255.255.0', 'no sh', 'end', 'copy r s', 'abc']);
  ok(!st.startup, '파일 이름 물음에 다른 이름 → 저장 안 됨');
  t = T.byId('if-fa0'); st = fresh(t);
  run(st, ['en', 'conf t', 'int fa0/0', 'ip add 192.168.50.1 255.255.255.0', 'no sh', 'end', 'wr']);
  ok(!T.grade(t, st).pass, 'wr로 저장 시도 → 저장 안 됨(시험 프로그램은 write 거부)');
  t = T.byId('basic-en'); st = fresh(t);
  run(st, ['copy r s']);
  ok(!T.grade(t, st).pass, '사용자 모드에서 바로 저장 시도 → 불합격');
  t = T.byId('etc-cdp'); st = fresh(t);
  run(st, ['en', 'conf t', 'int fa0/0', 'no cdp enable', 'end', 'copy r s', '']);
  ok(!T.grade(t, st).pass, '인터페이스 모드에서 no cdp enable → 불합격');
  st = fresh(t);
  run(st, ['en', 'conf t', 'no cdp run', 'cdp run', 'end', 'copy r s', '']);
  ok(!T.grade(t, st).pass, 'no cdp run 뒤 cdp run → 불합격');
  st = fresh(t);
  run(st, ['en', 'conf t', 'no cdp run', 'end']);
  const gc = T.grade(t, st);
  ok(!gc.pass && gc.items[0].run && !gc.items[0].saved, 'no cdp run 뒤 저장 안 함 → 실행 설정만 맞고 불합격');
})();

console.log('3. 시험 방식(협회 연습 프로그램 확인 결과)');
(function () {
  // [입력 줄들, 마지막 입력의 기대 출력(포함 여부) 또는 판정 함수]
  const C = [
    [['e'], '% Ambiguous command: "e"'],
    [['xyz'], '% Unrecognized command'],
    [['en', 'xyz'], '% Unrecognized command'],
    [['en', 'conf t', 'en'], '% Ambiguous command: "en"'],
    [['en', 'conf t', 'end'], '%SYS-5-CONFIG_I: Configured from console by console'],
    [['en', 'wr'], '% Unrecognized command'],
    [['en', 'write memory'], '% Unrecognized command'],
    [['en', 'copy r s', ''], 'Building configuration...[OK]'],
    [['en', 'copy run start', ''], 'Building configuration...[OK]'],
    [['en', 'copy ru st', ''], 'Building configuration...[OK]'],
    [['en', 'copy r s', 'abc'], '%Error copying nvram:abc (Invalid argument)'],
    [['en', 'copy r'], '% Incomplete command.'],
    [['en', 'co r s'], '% Ambiguous command: "co"'],
    [['en', 'conf t', 'int g0/0'], "% Invalid input detected at '^' marker."],
    [['en', 'conf t', 'int e0/0'], "% Invalid input detected at '^' marker."],
    [['en', 'conf t', 'int s0/0/0'], "% Invalid input detected at '^' marker."],
    [['en', 'conf t', 'int fa0/9'], '%Invalid interface type and number'],
    [['interface ?'], '% Unrecognized command'],
    [['en', 'conf t', 'int fa0/0', 'ip add 4.4.4.4/8'], "% Invalid input detected at '^' marker."],
    [['en', 'conf t', 'int fa0/0', 'ip add'], '% Incomplete command.'],
    [['en', 'conf t', 'int fa0/0', 'ip a 5.5.5.5 255.0.0.0'], "% Invalid input detected at '^' marker."],
    [['en', 'conf t', 'int fa0/0', 'd D2'], '% Ambiguous command: "d"'],
    [['en', 'conf t', 'ip rou 9.0.0.0'], '% Incomplete command.'],
    [['en', 'conf t', 'ip d 6.0.0.0'], '% Unrecognized command'],
    [['en', 'conf t', 'ip de 6.0.0.0'], '% Unrecognized command'],
    [['en', 'conf t', 'ip def 7.0.0.0'], '% Unrecognized command'],
    [['en', 'conf t', 'ip default 9.0.0.0'], '% Unrecognized command'],
    [['en', 'conf t', 'i fa0/0'], '% Ambiguous command: "i"'],
    [['en', 'conf t', 'ip dhcp pool T', 'def 1.1.1.1'], '% Unrecognized command'],
    [['en', 'conf t', 'ip dhcp pool T', 'default-router 1.1.1.1'], '% Unrecognized command'],
    [['en', 'conf t', 'ip dhcp pool T', 'n 2.0.0.0 255.0.0.0'], '% Ambiguous command: "n"'],
    [['en', 'conf t', 'int fa0/0', 'do sh ip ro'], '% Unrecognized command'],
    [['en', 'conf t', 'int fa0/0', 'sh ver'], "% Invalid input detected at '^' marker."],
    [['en', 'sh pro'], "% Invalid input detected at '^' marker."],
    [['en', 'sh h'], "% Invalid input detected at '^' marker."],
    [['en', 'sh s'], "% Invalid input detected at '^' marker."],
    [['en', 'sh i'], "% Invalid input detected at '^' marker."],
    [['en', 'sh ip int br'], "% Invalid input detected at '^' marker."],
    [['en', 'sh int fa0/0'], "% Invalid input detected at '^' marker."],
    [['en', 'conf t', 'snmp com ab ro'], '%SNMP-5-WARMSTART: SNMP agent on host Router is undergoing a warm start'],
    // CDP(2026-12-07)
    [['en', 'conf t', 'c run'], '% Ambiguous command: "c"'],
    [['en', 'conf t', 'cdp'], '% Incomplete command.'],
    [['en', 'conf t', 'no cdp'], '% Incomplete command.'],
    [['en', 'conf t', 'int fa0/0', 'cdp run'], '% Unrecognized command'],
    [['en', 'conf t', 'int fa0/0', 'no cdp enable'], "% Invalid input detected at '^' marker."],
    [['en', 'conf t', 'int fa0/0', 'no cdp run'], "% Invalid input detected at '^' marker."],
    [['en', 'conf t', 'int fa0/0', 'conf t'], '% Unrecognized command'],
    [['en', 'sh c'], "% Invalid input detected at '^' marker."],
    [['en', 'sh cd'], '    Sending CDP packets every 60 seconds']
  ];
  C.forEach(([lines, want]) => {
    const st = E.create({});
    const all = run(st, lines.slice(0, -1));
    const last = texts(E.exec(st, lines[lines.length - 1]));
    ok(last.indexOf(want) >= 0, lines.join(' / ') + ' → ' + want + ' (실제 ' + JSON.stringify(last) + ')');
    void all;
  });
  // 받는 약어: 오류 없이 실행되는지
  const A = [
    ['en', 'conf t', 'int f0/0'], ['en', 'conf t', 'int fa1/0'], ['en', 'conf t', 'int s2/0'],
    ['en', 'conf t', 'h R3'], ['en', 'conf t', 'ho R4'], ['en', 'conf t', 'hos R5'], ['en', 'conf t', 'in fa0/0'],
    ['en', 'conf t', 'l vty 0 4'], ['en', 'conf t', 'li vty 0 4'], ['en', 'conf t', 's com x1'], ['en', 'conf t', 'sn com x2'],
    ['en', 'conf t', 'ip r 5.0.0.0 255.0.0.0 1.1.1.9'], ['en', 'conf t', 'ip dh e 1.1.1.20'], ['en', 'conf t', 'ip dh ex 1.1.1.30'],
    ['en', 'conf t', 'ip dh p P4'], ['en', 'conf t', 'ip do lab2'], ['en', 'conf t', 'ip domain-n lab3'], ['en', 'conf t', 'ip default-n 11.0.0.0'],
    ['en', 'conf t', 'int fa0/0', 'ip ad 6.6.6.6 255.0.0.0'], ['en', 'conf t', 'int fa0/0', 'ip ad 6.6.6.6 255.0.0.0', 'ip ad 7.7.7.7 255.0.0.0 s'],
    ['en', 'conf t', 'int fa0/0', 'ip ad 6.6.6.6 255.0.0.0', 'ip ad 8.8.8.8 255.0.0.0 se'], ['en', 'conf t', 'int fa0/0', 'no s'],
    ['en', 'conf t', 'int fa0/0', 'de D1'], ['en', 'conf t', 'int fa0/0', 'desc D3'],
    ['en', 'conf t', 'line vty 0 4', 'p PW1'], ['en', 'conf t', 'line vty 0 4', 'pa PW2'], ['en', 'conf t', 'line con 0', 'lo'],
    ['en', 'conf t', 'ip dhcp pool T', 'd 8.8.8.8'], ['en', 'conf t', 'ip dhcp pool T', 'dn 8.8.8.8'], ['en', 'conf t', 'ip dhcp pool T', 'ne 3.0.0.0 255.0.0.0'],
    ['en', 'sh ip r'], ['en', 'sh ho'], ['en', 'sh us'], ['en', 'sh proc'], ['en', 'sh int'], ['en', 'sh r'], ['en', 'sh st'], ['en', 'sh u'], ['en', 'sh v'],
    ['en', 'conf t', 'int fa0/0', 'ip add 3.3.3.3 255.0.255.0'], ['en', 'conf t', 'ip route 10.1.0.0 255.0.0.0 1.1.1.2'],
    ['en', 'conf t', 'no cdp run'], ['en', 'conf t', 'cdp run'], ['en', 'conf t', 'cdp r'], ['en', 'conf t', 'no cd r'], ['en', 'conf t', 'no c run'], ['en', 'sh cdp']
  ];
  A.forEach(lines => {
    const st = E.create({});
    if (lines.indexOf('sh st') >= 0) run(st, ['en', 'copy r s', '']);
    const o = run(st, lines);
    ok(!hasErr(o), '받음: ' + lines.join(' / ') + ' ' + JSON.stringify(texts(o).filter(Boolean)));
  });
  // 저장 결과
  let st = E.create({});
  run(st, ['en', 'conf t', 'ip dhcp pool P2', 'ne 3.0.0.0 255.0.0.0', 'netw 4.0.0.0 255.0.0.0', 'dns 9.9.9.9', 'dns-server 7.7.7.7', 'end']);
  ok(st.cfg.pools.P2.nets.length === 2 && st.cfg.pools.P2.dns.join() === '7.7.7.7', 'DHCP network 두 줄 쌓임, dns-server는 마지막 값');
  st = E.create({});
  run(st, ['en', 'conf t', 'snmp com ab ro', 'snmp-server community cd', 'end']);
  ok(st.cfg.snmp.length === 1 && st.cfg.snmp[0].name === 'cd', 'SNMP 커뮤니티는 마지막 하나만');
  st = E.create({});
  run(st, ['en', 'conf t', 'line vty 0 4', 'pa PW2', 'no lo', 'line con 0', 'pas PW3', 'lo', 'end']);
  ok(st.cfg.lines['vty 0 4'].pw === 'PW2' && st.cfg.lines['vty 0 4'].login && st.cfg.lines['con 0'].login, 'pa=password, lo=login, no lo는 변화 없음');
  st = E.create({});
  run(st, ['en', 'conf t', 'int fa0/0', 'ip add 1.1.1.1 255.0.0.0', 'ip add 2.2.2.2 255.0.0.0 sec', 'end']);
  let rc = E.renderRun(st), i1 = rc.indexOf('interface FastEthernet0/0');
  ok(rc[i1 + 1] === ' ip address 2.2.2.2 255.0.0.0 secondary' && rc[i1 + 2] === ' ip address 1.1.1.1 255.0.0.0', 'running-config에서 secondary가 주 주소 앞');
  ok(rc.indexOf('version 15.1') >= 0 && rc.indexOf('Current configuration : 547 bytes') >= 0, 'running-config 머리(version 15.1, 547 bytes)');
  ok(rc.filter(t => /^interface /.test(t)).length === 4 && rc.indexOf(' clock rate 2000000') >= 0, '인터페이스 네 개, Serial clock rate 2000000');
  st = E.create({});
  run(st, ['en', 'conf t', 'int fa0/0']);
  const ns = texts(E.exec(st, 'no sh'));
  ok(ns.join('|') === '|%LINK-5-CHANGED: Interface FastEthernet0/0, changed state to up|', 'no shutdown 출력(LINEPROTO 줄 없음)');
  st = E.create({});
  run(st, ['en', 'conf']);
  ok(st.mode === 'priv' && !st.pending, 'conf만 입력 → 변화 없음');
  st = E.create({});
  run(st, ['en', 'conf t', 'int fa0/0']);
  E.ctrlZ(st);
  ok(st.mode === 'if', 'Ctrl+Z 동작 안 함');
  ok(E.complete(st, 'sh') === null, 'Tab 완성 안 함');
  st = E.create({});
  run(st, ['en', 'copy run start']);
  ok(texts(E.exec(st, '')).join('') === 'Building configuration...[OK]', 'copy run start도 저장(안내문상 사용 금지 안내 표시)');
  // CDP(2026-12-07): 메시지 없음, running-config의 ip classless 구역 다음·snmp-server 앞, 저장 설정에도 남음
  st = E.create({});
  run(st, ['en', 'conf t', 'snmp com ab ro']);
  ok(E.exec(st, 'no cdp run').length === 0 && st.cfg.cdpOff === true, 'no cdp run: 출력 없음');
  rc = E.renderRun(st);
  const iCl = rc.indexOf('ip classless'), iCdp = rc.indexOf('no cdp run');
  ok(rc[iCl + 1] === '!' && iCdp === iCl + 2 && rc[iCdp + 1] === '!' && rc.indexOf('snmp-server community ab RO') > iCdp, 'running-config: ip classless → ! → no cdp run → … → snmp-server');
  ok(texts(E.exec(st, 'int fa0/0')).length === 0 && texts(E.exec(st, 'no cdp enable')).length === 2 && st.mode === 'if' && !st.cfg.ifs['FastEthernet0/0'].cdpOff, '인터페이스 모드 no cdp enable 거부, 모드 그대로');
  const ce = E.exec(st, 'no cdp enable')[0].text;
  ok(ce.indexOf('^') === 'Router(config-if)#no '.length, '^ 위치는 cdp 아래');
  run(st, ['cdp run', 'no cdp run', 'conf t']);
  ok(st.mode === 'if' && st.cfg.cdpOff === true && !st.viaSub, '인터페이스 모드의 cdp run·no cdp run·conf t는 전역으로 넘어가지 않음');
  run(st, ['end', 'copy r s', '']);
  ok(st.startup && st.startup.cdpOff === true && texts(run(st, ['sh st'])).indexOf('no cdp run') >= 0, '저장 설정에 no cdp run');
  ok(texts(run(st, ['sh cdp'])).join('|') === '    Sending CDP packets every 60 seconds|    Sending a holdtime value of 180 seconds|    Sending CDPv2 advertisements is enabled', 'show cdp 세 줄(비활성화 뒤에도 같음)');
  run(st, ['conf t', 'cdp run']);
  ok(st.cfg.cdpOff === false && E.renderRun(st).indexOf('no cdp run') < 0, 'cdp run → no cdp run 줄 사라짐');
  ok(texts(E.help(st, 'c')).join() === 'cdp  config-register', '전역 설정 c? → cdp  config-register');
  ok(texts(E.help(st, 'cdp ')).join() === '  run', 'cdp ? → run');
  ok(texts(E.help(st, 'no cdp ')).join() === '% Unrecognized command', 'no cdp ? → Unrecognized');
  run(st, ['int fa0/0']);
  ok(texts(E.help(st, 'cdp ')).join() === '% Unrecognized command', '인터페이스 모드 cdp ? → Unrecognized');
  ok(texts(run(st, ['int s2/0'])).length === 0 && st.ctx === 'Serial2/0', '인터페이스 모드에서 다른 인터페이스로 이동');
})();

console.log('4. Packet Tracer 방식(Router-PT 확인 결과)');
(function () {
  function one(lines) { const st = E.create({ icqa: false }); return texts(run(st, lines)); }
  let o = one(['en', 'copy r s']);
  ok(o.indexOf('% Ambiguous command: "copy r s"') >= 0, 'copy r s 모호(scp: 겹침)');
  o = one(['en', 'copy run start', '']);
  ok(o.indexOf('[OK]') >= 0 && o.indexOf('Building configuration...') >= 0, 'copy run start 저장(두 줄)');
  o = one(['en', 'wr']);
  ok(o.join('|') === 'Building configuration...|[OK]', 'wr 저장');
  o = one(['en', 'conf t', 'en']);
  ok(o.indexOf('% Ambiguous command: "en"') >= 0, '설정 모드 en 모호');
  o = one(['en', 'sh pro', 'sh h']);
  ok(o.indexOf('% Ambiguous command: "sh pro"') >= 0 && o.indexOf('% Ambiguous command: "sh h"') >= 0, 'sh pro·sh h 모호(줄 전체 인용)');
  o = one(['en', 'conf t', 'ip rou 1.1.1.0 255.255.255.0']);
  ok(o.indexOf('% Incomplete command.') >= 0, 'ip route 미완성');
  o = one(['en', 'conf t', 'int fa0/9']);
  ok(o.indexOf('%Invalid interface type and number') >= 0, '없는 인터페이스');
  o = one(['en', 'conf t', 'int s2/0', 'ip add 10.0.0.1 255.0.255.0']);
  ok(o.indexOf('Bad mask 0xFF00FF00 for address 10.0.0.1') >= 0, '잘못된 마스크');
  o = one(['en', 'conf t', 'ip route 172.16.1.0 255.255.0.0 10.0.0.2']);
  ok(o.indexOf('%Inconsistent address and mask') >= 0, '네트워크·마스크 불일치');
  o = one(['en', 'conf t', 'int fa0/0', 'ip address 192.168.20.1 255.255.255.0 secondery']);
  const caret = o.find(t => t.indexOf('^') >= 0);
  ok(caret && caret.indexOf('^') === 'Router(config-if)#ip address 192.168.20.1 255.255.255.0 '.length, '^ 위치');
  o = one(['en', 'conf t', 'no ip domain-lookup', 'end', 'xyz']);
  ok(o.indexOf('Translating "xyz"') >= 0 && o.indexOf('% Unknown command or computer name, or unable to find computer address') >= 0, '이름 조회 문구');
  const st = E.create({ icqa: false });
  run(st, ['en', 'conf t', 'snmp-server community icqa ro', 'int fa0/0', 'description TO-X', 'ip add 192.168.10.1 255.255.255.0']);
  const rc = E.renderRun(st), i1 = rc.indexOf('interface FastEthernet0/0');
  ok(rc.indexOf('snmp-server community icqa RO') >= 0, 'RO 대문자');
  ok(rc[i1 + 1] === ' description TO-X' && rc[i1 + 2] === ' ip address 192.168.10.1 255.255.255.0', 'description이 ip address 앞');
  ok(rc.filter(t => /^interface /.test(t)).length === 6, 'Router-PT 인터페이스 여섯 개');
  const s2 = E.create({ icqa: false });
  run(s2, ['en', 'conf t', 'line vty 0 4']);
  ok(texts(E.exec(s2, 'lo')).indexOf('% Ambiguous command: "lo"') >= 0, 'line 모드 lo 모호');
  const s3 = E.create({ icqa: false });
  run(s3, ['en']);
  ok(E.complete(s3, 'conf') === 'configure ', 'Tab 완성');
  run(s3, ['conf t', 'int fa0/0', 'ip route 10.0.0.0 255.0.0.0 192.168.1.2']);
  ok(s3.mode === 'config' && s3.cfg.routes.length === 1, '인터페이스 모드에서 ip route → 전역 모드');
  E.ctrlZ(s3);
  ok(s3.mode === 'priv', 'Ctrl+Z → 특권 모드');
  // CDP: IOS 일반 동작(미실측). 전역 no cdp run, 인터페이스 no cdp enable
  const s5 = E.create({ icqa: false });
  o = texts(run(s5, ['en', 'conf t', 'no cdp run', 'int fa0/0', 'no cdp enable', 'end', 'show cdp']));
  const rc5 = E.renderRun(s5), i5 = rc5.indexOf('interface FastEthernet0/0');
  ok(s5.cfg.cdpOff && s5.cfg.ifs['FastEthernet0/0'].cdpOff && rc5.indexOf('no cdp run') > 0 && rc5.indexOf(' no cdp enable') > i5 && rc5.indexOf(' no cdp enable') < rc5.indexOf('interface FastEthernet1/0'), 'Packet Tracer 방식: no cdp run·no cdp enable 반영');
  ok(o.indexOf('% CDP is not enabled') >= 0, 'Packet Tracer 방식: 비활성화 뒤 show cdp');
  o = texts(run(s5, ['conf t', 'cdp run', 'int fa0/0', 'cdp enable', 'end', 'show cdp']));
  ok(!s5.cfg.cdpOff && !s5.cfg.ifs['FastEthernet0/0'].cdpOff && o.indexOf('Global CDP information:') >= 0, 'Packet Tracer 방식: cdp run·cdp enable로 복구');
  // 기본 경로(ip route 0.0.0.0 0.0.0.0)는 실제 IOS·Router-PT처럼 후보(S*)이자 Gateway of last resort
  const DEF = ['en', 'conf t', 'int s2/0', 'ip add 10.0.0.1 255.255.255.252', 'no sh', 'exit'];
  o = one(DEF.concat(['ip route 0.0.0.0 0.0.0.0 10.0.0.2', 'ip route 172.16.0.0 255.255.0.0 10.0.0.2', 'end', 'sh ip ro']));
  ok(o.indexOf('Gateway of last resort is 10.0.0.2 to network 0.0.0.0') >= 0, '기본 경로 → Gateway of last resort ' + JSON.stringify(o.filter(t => /Gateway/.test(t))));
  ok(o.indexOf('S*   0.0.0.0/0 [1/0] via 10.0.0.2') >= 0 && o.indexOf('S    172.16.0.0/16 [1/0] via 10.0.0.2') >= 0, '기본 경로만 S*');
  ok(o.indexOf('S*   0.0.0.0/0 [1/0] via 10.0.0.2') > o.indexOf('S    172.16.0.0/16 [1/0] via 10.0.0.2'), '기본 경로는 표 맨 아래(IOS 12.2)');
  o = one(DEF.concat(['ip route 0.0.0.0 0.0.0.0 Serial2/0', 'end', 'sh ip ro']));
  ok(o.indexOf('Gateway of last resort is 0.0.0.0 to network 0.0.0.0') >= 0 && o.indexOf('S*   0.0.0.0/0 is directly connected, Serial2/0') >= 0, '인터페이스 기본 경로 → 게이트웨이 0.0.0.0');
  const s4 = E.create({});
  o = texts(run(s4, DEF.concat(['ip route 0.0.0.0 0.0.0.0 10.0.0.2', 'end', 'sh ip ro'])));
  ok(o.indexOf('Gateway of last resort is not set') >= 0 && o.indexOf('S    0.0.0.0/0 [1/0] via 10.0.0.2') >= 0, '시험 방식은 미확인이라 기존 표시 유지');
  // Packet Tracer 방식 라우팅 표: 목적지 주소 순서, 클래스 경계보다 긴 서브넷은 「is subnetted」 머리 줄 아래 마스크 없이(실제 IOS 12.2, 2026-11-28)
  o = one(['en', 'conf t', 'int fa0/0', 'ip add 192.168.10.1 255.255.255.0', 'no sh', 'int s2/0', 'ip add 10.0.0.1 255.255.255.252', 'no sh', 'exit', 'ip route 172.16.0.0 255.255.0.0 10.0.0.2', 'end', 'sh ip ro']);
  const iSub = o.indexOf('     10.0.0.0/30 is subnetted, 1 subnets'), iC10 = o.indexOf('C       10.0.0.0 is directly connected, Serial2/0');
  const iS = o.indexOf('S    172.16.0.0/16 [1/0] via 10.0.0.2'), iC192 = o.indexOf('C    192.168.10.0/24 is directly connected, FastEthernet0/0');
  ok(iSub >= 0 && iC10 === iSub + 1 && iS > iC10 && iC192 > iS, 'Packet Tracer 방식: 주소 순서·subnetted 머리 줄 ' + JSON.stringify(o.filter(t => /^(C|S| {5})/.test(t))));
  o = one(['en', 'conf t', 'int fa0/0', 'ip add 192.168.10.1 255.255.255.192', 'no sh', 'int fa1/0', 'ip add 192.168.10.65 255.255.255.192', 'no sh', 'end', 'sh ip ro']);
  ok(o.indexOf('     192.168.10.0/26 is subnetted, 2 subnets') >= 0 && o.indexOf('C       192.168.10.64 is directly connected, FastEthernet1/0') >= 0, 'Packet Tracer 방식: /26 두 개');
  o = one(['en', 'conf t', 'int fa0/0', 'ip add 10.1.1.1 255.255.255.0', 'no sh', 'int s2/0', 'ip add 10.0.0.1 255.255.255.252', 'no sh', 'end', 'sh ip ro']);
  ok(o.indexOf('     10.0.0.0/8 is variably subnetted, 2 subnets, 2 masks') >= 0 && o.indexOf('C       10.0.0.0/30 is directly connected, Serial2/0') >= 0, 'Packet Tracer 방식: 마스크가 다르면 variably subnetted');
})();

console.log('5. 실전 세트 뽑기');
(function () {
  let good = true;
  for (let i = 0; i < 300; i++) {
    const s = T.pickExam();
    if (s[0].cat !== 'show' || s[1].cat === 'show' || s[2].cat === 'show' || s[1].cat === s[2].cat) good = false;
  }
  ok(good, 'show 1 + 서로 다른 설정 유형 2');
})();

console.log('\n통과 ' + pass + ' · 실패 ' + fail);
process.exit(fail ? 1 : 0);
