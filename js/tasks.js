/* 라우터 연습 과제
 * 출제 유형(show 확인 후 저장, 모드 전환, 인터페이스 주소·활성화, secondary, 정적 라우팅,
 * ip default-network, DHCP, 비밀번호, 기타)에 맞춰 새로 만든 과제다.
 * 약어는 협회 실기 연습 프로그램에서 받는 것만 쓴다(2026-11-15 확인, CDP는 2026-12-07 확인).
 * 주소·이름은 모두 연습용으로 새로 정했다. 기출 지문과 수치는 쓰지 않는다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.RouterTasks = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var EN = { f: 'enable', s: 'en', h: '특권 모드로 들어갑니다.' };
  var CT = { f: 'configure terminal', s: 'conf t', h: '전역 설정 모드로 들어갑니다.' };
  var END = { f: 'end', s: 'end', h: '설정 모드를 끝내고 특권 모드로 돌아갑니다.' };
  var CRS = { f: 'copy running-config startup-config', s: 'copy r s', h: '실행 중인 설정을 시작 설정(NVRAM)으로 저장합니다.' };
  var ENT = { f: '', s: '', h: '저장할 파일 이름을 묻는 줄에서 아무것도 입력하지 않고 Enter만 누릅니다.', enter: true };
  var SAVE = [END, CRS, ENT];
  var BASE = ['enable', 'configure terminal', 'end', 'copy running-config startup-config', ''];

  function sh(n) { return n.replace('FastEthernet', 'fa').replace('Serial', 's'); }
  function S(f, s, h) { return { f: f, s: s, h: h }; }

  /* ---------- 채점 항목 ---------- */
  function chkIf(n, ip, mask) { return { label: n + ' 주소 ' + ip + ' ' + mask, test: function (c) { return c.ifs[n].ip === ip && c.ifs[n].mask === mask; } }; }
  function chkUp(n) { return { label: n + ' 활성화(no shutdown)', test: function (c) { return !c.ifs[n].shut; } }; }
  function chkSec(n, ip, mask) { return { label: n + ' 두 번째 주소 ' + ip + ' ' + mask + ' secondary', test: function (c) { return c.ifs[n].sec.some(function (s) { return s.ip === ip && s.mask === mask; }); } }; }
  function chkRoute(net, mask, hop) { return { label: '정적 경로 ' + net + ' ' + mask + ' → ' + hop, test: function (c) { return c.routes.some(function (r) { return r.net === net && r.mask === mask && r.hop === hop; }); } }; }
  var chkNoDefault = { label: '기본 경로(ip route 0.0.0.0 0.0.0.0) 사용 안 함', test: function (c) { return !c.routes.some(function (r) { return r.net === '0.0.0.0'; }); } };
  function chkDefnet(net) { return { label: 'ip default-network ' + net, test: function (c) { return c.defnets.indexOf(net) >= 0; } }; }
  function chkPool(name, net, mask) { return { label: 'DHCP 풀 ' + name + ' 네트워크 ' + net + ' ' + mask, test: function (c) { var p = c.pools[name]; return !!p && p.nets.some(function (n) { return n.net === net && n.mask === mask; }); } }; }
  function chkGw(name, gw) { return { label: 'DHCP 풀 ' + name + ' 기본 게이트웨이 ' + gw, test: function (c) { var p = c.pools[name]; return !!p && p.gw.indexOf(gw) >= 0; } }; }
  function chkDns(name, d) { return { label: 'DHCP 풀 ' + name + ' DNS 서버 ' + d, test: function (c) { var p = c.pools[name]; return !!p && p.dns.indexOf(d) >= 0; } }; }
  function chkExcl(lo, hi) { return { label: '제외 주소 ' + lo + ' ~ ' + hi, test: function (c) { return c.excluded.some(function (x) { return x.lo === lo && x.hi === hi; }); } }; }
  function chkLinePw(key, pw) { return { label: 'line ' + key + ' 비밀번호 ' + pw + '(대소문자 구분)', test: function (c) { return !!c.lines[key] && c.lines[key].pw === pw; } }; }
  function chkLogin(key) { return { label: 'line ' + key + ' login', test: function (c) { return !!c.lines[key] && c.lines[key].login === true; } }; }
  function chkDesc(n, d) { return { label: n + ' 설명 ' + d, test: function (c) { return c.ifs[n].desc === d; } }; }
  function chkSnmp(name, mode) { return { label: 'SNMP 커뮤니티 ' + name + ' ' + mode, test: function (c) { return c.snmp.some(function (x) { return x.name === name && x.mode === mode; }); } }; }
  function chkDomain(d) { return { label: '도메인 이름 ' + d, test: function (c) { return c.domain === d; } }; }
  function chkHost(h) { return { label: '호스트 이름 ' + h, test: function (c) { return c.hostname === h; } }; }
  var chkCdpOff = { label: '장비 전체 CDP 비활성화(no cdp run)', test: function (c) { return c.cdpOff === true; } };
  function chkShow(key, cmd) { return { label: cmd + ' 실행', show: key }; }
  var chkPriv = { label: '관리자 모드(#) 전환', state: function (st) { return st.everPriv; } };

  // show 과제에서 쓸 기본 구성
  function lab(cfg, H) {
    H.setIf(cfg, 'FastEthernet0/0', '192.168.10.1', '255.255.255.0', true);
    H.setIf(cfg, 'Serial2/0', '10.1.1.1', '255.255.255.252', true);
    H.addRoute(cfg, '192.168.20.0', '255.255.255.0', '10.1.1.2');
  }

  var CATS = [
    { id: 'show', name: 'show 확인 후 저장', note: '16번 자리. 확인할 대상이 문제에 적혀 있습니다. show 뒤에 그 대상을 붙이고, 확인만 해도 마지막에 저장합니다.' },
    { id: 'basic', name: '모드 전환', note: '사용자 모드(Router>)에서 enable로 관리자 모드(Router#)로 들어갑니다. 설정 명령이 없어도 마지막 저장은 입력합니다.' },
    { id: 'iface', name: '인터페이스 주소·활성화', note: '지시문에 「활성화」가 있으면 no shutdown까지 입력합니다.' },
    { id: 'sec', name: '두 번째 주소(secondary)', note: '두 번째 주소에 secondary를 빠뜨리면 첫 번째 주소를 덮어씁니다.' },
    { id: 'route', name: '정적 라우팅', note: 'ip route 목적지 네트워크 마스크 다음 홉. 기본 경로(0.0.0.0)를 쓰지 말라는 지시가 붙습니다.' },
    { id: 'defnet', name: '기본 네트워크', note: 'ip default-network 뒤에 네트워크 주소만 씁니다. 마스크가 없습니다.' },
    { id: 'dhcp', name: 'DHCP 풀', note: 'ip dhcp pool 이름으로 들어가 network와 dns-server를 입력합니다. 협회 연습 프로그램은 default-router를 「% Unrecognized command」로 거부합니다(2026-11-15 확인).' },
    { id: 'pw', name: '비밀번호', note: 'line으로 들어가 password와 login을 입력합니다. 비밀번호는 지시대로 대문자로 씁니다.' },
    { id: 'etc', name: '기타 설정', note: '설명(description), SNMP 커뮤니티, 도메인 이름, 호스트 이름, CDP 비활성화' }
  ];

  var TASKS = [
    /* ----- show ----- */
    {
      id: 'show-route', cat: 'show', title: '라우팅 테이블 확인', router: 'Router1', setup: lab,
      q: 'Router1의 라우팅 테이블을 확인하는 명령을 실행한 뒤 설정을 저장하십시오.',
      steps: [EN, S('show ip route', 'sh ip ro', '라우팅 테이블을 확인합니다. show ip r은 rip와 겹쳐 모호한 명령입니다.'), CRS, ENT],
      checks: [chkShow('ip route', 'show ip route')]
    },
    {
      id: 'show-version', cat: 'show', title: '운영체제 버전 확인', router: 'Router2', setup: lab,
      q: 'Router2의 운영체제 버전과 하드웨어 정보를 확인하는 명령을 실행한 뒤 설정을 저장하십시오.',
      steps: [EN, S('show version', 'sh ver', '운영체제 버전과 메모리·인터페이스 수를 확인합니다.'), CRS, ENT],
      checks: [chkShow('version', 'show version')]
    },
    {
      id: 'show-users', cat: 'show', title: '접속 사용자 확인', router: 'Router3', setup: lab,
      q: 'Router3에 접속해 있는 사용자(라인) 정보를 확인하는 명령을 실행한 뒤 설정을 저장하십시오.',
      steps: [EN, S('show users', 'sh us', '현재 접속한 라인과 사용자를 확인합니다.'), CRS, ENT],
      checks: [chkShow('users', 'show users')]
    },
    {
      id: 'show-hosts', cat: 'show', title: '호스트 테이블 확인', router: 'Router1',
      setup: function (cfg, H) { lab(cfg, H); cfg.domain = 'lab.local'; },
      q: 'Router1의 기본 도메인과 호스트 이름 테이블을 확인하는 명령을 실행한 뒤 설정을 저장하십시오.',
      steps: [EN, S('show hosts', 'sh ho', '도메인 이름과 호스트 테이블을 확인합니다. sh h는 history와 겹쳐 모호한 명령입니다.'), CRS, ENT],
      checks: [chkShow('hosts', 'show hosts')]
    },
    {
      id: 'show-int', cat: 'show', title: '인터페이스 상태 확인', router: 'Router2', setup: lab,
      q: 'Router2의 인터페이스 상태를 확인하는 명령을 실행한 뒤 설정을 저장하십시오.',
      steps: [EN, S('show interfaces', 'sh int', '모든 인터페이스의 상태와 주소를 확인합니다. 시험 프로그램은 show interfaces 뒤에 인터페이스 이름을 붙이면 오류가 납니다.'), CRS, ENT],
      checks: [chkShow('interfaces', 'show interfaces')]
    },
    {
      id: 'show-proc', cat: 'show', title: '프로세스·CPU 확인', router: 'Router3', setup: lab,
      q: 'Router3의 CPU 사용률과 실행 중인 프로세스를 확인하는 명령을 실행한 뒤 설정을 저장하십시오.',
      steps: [EN, S('show processes', 'sh proc', 'CPU 사용률과 프로세스를 확인합니다. sh pro는 protocols와 겹쳐 모호한 명령입니다.'), CRS, ENT],
      checks: [chkShow('processes', 'show processes')]
    },

    /* ----- 모드 전환 ----- */
    {
      id: 'basic-en', cat: 'basic', title: '관리자 모드 전환 후 저장', router: 'Router2', setup: lab,
      q: 'Router2에서 사용자 모드(User Mode)를 관리자 모드(Privileged Mode)로 전환한 뒤 설정을 저장하십시오.',
      steps: [EN, CRS, ENT],
      checks: [chkPriv]
    },

    /* ----- 인터페이스 ----- */
    {
      id: 'if-fa0', cat: 'iface', title: 'FastEthernet0/0 주소·활성화', router: 'Router1',
      q: 'Router1의 FastEthernet0/0에 IP 주소 192.168.50.1, 서브넷 마스크 255.255.255.0을 설정하고 인터페이스를 활성화한 뒤 저장하십시오.',
      steps: [EN, CT, S('interface FastEthernet0/0', 'int fa0/0', 'FastEthernet0/0 설정 모드로 들어갑니다.'),
        S('ip address 192.168.50.1 255.255.255.0', 'ip add 192.168.50.1 255.255.255.0', 'IP 주소와 서브넷 마스크를 함께 입력합니다.'),
        S('no shutdown', 'no sh', '인터페이스를 활성화합니다.')].concat(SAVE),
      checks: [chkIf('FastEthernet0/0', '192.168.50.1', '255.255.255.0'), chkUp('FastEthernet0/0')]
    },
    {
      id: 'if-s2', cat: 'iface', title: 'Serial2/0 주소·활성화', router: 'Router2',
      q: 'Router2의 Serial2/0에 IP 주소 10.10.10.1, 서브넷 마스크 255.255.255.252를 설정하고 인터페이스를 활성화한 뒤 저장하십시오.',
      steps: [EN, CT, S('interface Serial2/0', 'int s2/0', 'Serial2/0 설정 모드로 들어갑니다.'),
        S('ip address 10.10.10.1 255.255.255.252', 'ip add 10.10.10.1 255.255.255.252', '/30 마스크는 255.255.255.252입니다.'),
        S('no shutdown', 'no sh', '인터페이스를 활성화합니다.')].concat(SAVE),
      checks: [chkIf('Serial2/0', '10.10.10.1', '255.255.255.252'), chkUp('Serial2/0')]
    },
    {
      id: 'if-fa1', cat: 'iface', title: 'FastEthernet1/0 주소·활성화', router: 'Router3',
      q: 'Router3의 FastEthernet1/0에 IP 주소 172.16.100.1/24를 설정하고 인터페이스를 활성화한 뒤 저장하십시오.',
      steps: [EN, CT, S('interface FastEthernet1/0', 'int fa1/0', 'FastEthernet1/0 설정 모드로 들어갑니다.'),
        S('ip address 172.16.100.1 255.255.255.0', 'ip add 172.16.100.1 255.255.255.0', '/24는 마스크 255.255.255.0으로 바꿔 입력합니다. 172.16.100.1/24처럼 접두어로 쓰면 오류가 납니다.'),
        S('no shutdown', 'no sh', '인터페이스를 활성화합니다.')].concat(SAVE),
      checks: [chkIf('FastEthernet1/0', '172.16.100.1', '255.255.255.0'), chkUp('FastEthernet1/0')]
    },

    /* ----- secondary ----- */
    {
      id: 'sec-add', cat: 'sec', title: '두 번째 주소 추가', router: 'Router1',
      setup: function (cfg, H) { H.setIf(cfg, 'FastEthernet0/0', '192.168.60.1', '255.255.255.0', true); },
      q: 'Router1의 FastEthernet0/0에는 192.168.60.1/24가 설정되어 있습니다. 이 주소를 유지한 채 두 번째 주소 192.168.61.1, 서브넷 마스크 255.255.255.0을 추가한 뒤 저장하십시오.',
      steps: [EN, CT, S('interface FastEthernet0/0', 'int fa0/0', 'FastEthernet0/0 설정 모드로 들어갑니다.'),
        S('ip address 192.168.61.1 255.255.255.0 secondary', 'ip add 192.168.61.1 255.255.255.0 sec', '끝에 secondary를 붙여야 첫 번째 주소가 남습니다.')].concat(SAVE),
      checks: [chkIf('FastEthernet0/0', '192.168.60.1', '255.255.255.0'), chkSec('FastEthernet0/0', '192.168.61.1', '255.255.255.0')]
    },
    {
      id: 'sec-both', cat: 'sec', title: '주 주소와 두 번째 주소', router: 'Router2',
      q: 'Router2의 FastEthernet1/0에 주 주소 10.20.1.1/24와 두 번째 주소 10.20.2.1/24를 설정하고 인터페이스를 활성화한 뒤 저장하십시오.',
      steps: [EN, CT, S('interface FastEthernet1/0', 'int fa1/0', 'FastEthernet1/0 설정 모드로 들어갑니다.'),
        S('ip address 10.20.1.1 255.255.255.0', 'ip add 10.20.1.1 255.255.255.0', '주 주소를 먼저 입력합니다.'),
        S('ip address 10.20.2.1 255.255.255.0 secondary', 'ip add 10.20.2.1 255.255.255.0 sec', '두 번째 주소는 끝에 secondary를 붙입니다.'),
        S('no shutdown', 'no sh', '인터페이스를 활성화합니다.')].concat(SAVE),
      checks: [chkIf('FastEthernet1/0', '10.20.1.1', '255.255.255.0'), chkSec('FastEthernet1/0', '10.20.2.1', '255.255.255.0'), chkUp('FastEthernet1/0')]
    },

    /* ----- 정적 라우팅 ----- */
    {
      id: 'route-24', cat: 'route', title: '정적 경로 /24', router: 'Router2',
      setup: function (cfg, H) { H.setIf(cfg, 'Serial2/0', '10.10.10.1', '255.255.255.252', true); },
      q: 'Router2에서 목적지 네트워크 192.168.70.0/24로 가는 정적 경로를 다음 홉 10.10.10.2로 설정한 뒤 저장하십시오. 기본 경로(0.0.0.0)를 쓰면 오답입니다.',
      steps: [EN, CT, S('ip route 192.168.70.0 255.255.255.0 10.10.10.2', 'ip route 192.168.70.0 255.255.255.0 10.10.10.2', '목적지 네트워크, 마스크, 다음 홉 순서입니다.')].concat(SAVE),
      checks: [chkRoute('192.168.70.0', '255.255.255.0', '10.10.10.2'), chkNoDefault]
    },
    {
      id: 'route-16', cat: 'route', title: '정적 경로 /16', router: 'Router1',
      setup: function (cfg, H) { H.setIf(cfg, 'FastEthernet0/0', '192.168.1.1', '255.255.255.0', true); },
      q: 'Router1에서 목적지 네트워크 172.30.0.0/16으로 가는 정적 경로를 다음 홉 192.168.1.254로 설정한 뒤 저장하십시오. 기본 경로(0.0.0.0)를 쓰면 오답입니다.',
      steps: [EN, CT, S('ip route 172.30.0.0 255.255.0.0 192.168.1.254', 'ip route 172.30.0.0 255.255.0.0 192.168.1.254', '/16 마스크는 255.255.0.0입니다.')].concat(SAVE),
      checks: [chkRoute('172.30.0.0', '255.255.0.0', '192.168.1.254'), chkNoDefault]
    },
    {
      id: 'route-8', cat: 'route', title: '정적 경로 /8', router: 'Router3',
      setup: function (cfg, H) { H.setIf(cfg, 'Serial2/0', '192.168.200.1', '255.255.255.252', true); },
      q: 'Router3에서 목적지 네트워크 10.0.0.0/8로 가는 정적 경로를 다음 홉 192.168.200.2로 설정한 뒤 저장하십시오. 기본 경로(0.0.0.0)를 쓰면 오답입니다.',
      steps: [EN, CT, S('ip route 10.0.0.0 255.0.0.0 192.168.200.2', 'ip route 10.0.0.0 255.0.0.0 192.168.200.2', '/8 마스크는 255.0.0.0입니다.')].concat(SAVE),
      checks: [chkRoute('10.0.0.0', '255.0.0.0', '192.168.200.2'), chkNoDefault]
    },

    /* ----- default-network ----- */
    {
      id: 'defnet-1', cat: 'defnet', title: '기본 네트워크 지정 1', router: 'Router1',
      q: 'Router1에서 210.100.50.0 네트워크를 기본 네트워크로 지정한 뒤 저장하십시오. ip route 0.0.0.0은 쓰지 않습니다.',
      steps: [EN, CT, S('ip default-network 210.100.50.0', 'ip default-network 210.100.50.0', '네트워크 주소만 쓰고 마스크는 쓰지 않습니다.')].concat(SAVE),
      checks: [chkDefnet('210.100.50.0'), chkNoDefault]
    },
    {
      id: 'defnet-2', cat: 'defnet', title: '기본 네트워크 지정 2', router: 'Router3',
      q: 'Router3에서 172.25.0.0 네트워크를 기본 네트워크로 지정한 뒤 저장하십시오. ip route 0.0.0.0은 쓰지 않습니다.',
      steps: [EN, CT, S('ip default-network 172.25.0.0', 'ip default-network 172.25.0.0', '네트워크 주소만 쓰고 마스크는 쓰지 않습니다.')].concat(SAVE),
      checks: [chkDefnet('172.25.0.0'), chkNoDefault]
    },

    /* ----- DHCP ----- */
    {
      id: 'dhcp-1', cat: 'dhcp', title: 'DHCP 풀 만들기', router: 'Router2',
      q: 'Router2에 DHCP 풀 LAN-A를 만들고 네트워크 192.168.30.0/24와 DNS 서버 168.126.63.1을 설정한 뒤 저장하십시오. 네트워크 주소와 브로드캐스트 주소는 이미 제외되어 있습니다.',
      steps: [EN, CT, S('ip dhcp pool LAN-A', 'ip dhcp pool LAN-A', 'DHCP 풀 설정 모드로 들어갑니다. 풀 이름은 대소문자를 그대로 씁니다.'),
        S('network 192.168.30.0 255.255.255.0', 'net 192.168.30.0 255.255.255.0', '나눠 줄 네트워크와 마스크를 입력합니다. n은 no와 겹칩니다.'),
        S('dns-server 168.126.63.1', 'dns 168.126.63.1', '클라이언트가 쓸 DNS 서버입니다.')].concat(SAVE),
      checks: [chkPool('LAN-A', '192.168.30.0', '255.255.255.0'), chkDns('LAN-A', '168.126.63.1')]
    },
    {
      id: 'dhcp-2', cat: 'dhcp', title: '제외 주소와 DHCP 풀', router: 'Router1',
      q: 'Router1에서 192.168.40.1부터 192.168.40.20까지를 DHCP 할당에서 제외하고, DHCP 풀 OFFICE를 만들어 네트워크 192.168.40.0/24를 설정한 뒤 저장하십시오.',
      steps: [EN, CT, S('ip dhcp excluded-address 192.168.40.1 192.168.40.20', 'ip dhcp ex 192.168.40.1 192.168.40.20', '제외 주소는 전역 설정 모드에서 시작·끝 주소로 입력합니다.'),
        S('ip dhcp pool OFFICE', 'ip dhcp pool OFFICE', 'DHCP 풀 설정 모드로 들어갑니다.'),
        S('network 192.168.40.0 255.255.255.0', 'net 192.168.40.0 255.255.255.0', '나눠 줄 네트워크와 마스크를 입력합니다.')].concat(SAVE),
      checks: [chkExcl('192.168.40.1', '192.168.40.20'), chkPool('OFFICE', '192.168.40.0', '255.255.255.0')]
    },

    /* ----- 비밀번호 ----- */
    {
      id: 'pw-vty', cat: 'pw', title: '원격 접속(vty) 비밀번호', router: 'Router3',
      q: 'Router3의 원격 접속 라인(vty 0~4)에 비밀번호 ICQA를 설정하고 로그인할 때 비밀번호를 확인하도록 한 뒤 저장하십시오.',
      steps: [EN, CT, S('line vty 0 4', 'line vty 0 4', 'vty 0번부터 4번 라인 설정 모드로 들어갑니다.'),
        S('password ICQA', 'pas ICQA', '비밀번호는 대문자 그대로 입력합니다. pa는 parity와 겹쳐 모호한 명령입니다.'),
        S('login', 'login', '접속할 때 비밀번호를 확인하게 합니다. lo는 logging과 겹칩니다.')].concat(SAVE),
      checks: [chkLinePw('vty 0 4', 'ICQA'), chkLogin('vty 0 4')]
    },
    {
      id: 'pw-con', cat: 'pw', title: '콘솔 비밀번호', router: 'Router2',
      q: 'Router2의 콘솔 라인(console 0)에 비밀번호 ICQA를 설정하고 로그인할 때 비밀번호를 확인하도록 한 뒤 저장하십시오.',
      steps: [EN, CT, S('line console 0', 'line con 0', '콘솔 0번 라인 설정 모드로 들어갑니다.'),
        S('password ICQA', 'pas ICQA', '비밀번호는 대문자 그대로 입력합니다.'),
        S('login', 'login', '접속할 때 비밀번호를 확인하게 합니다.')].concat(SAVE),
      checks: [chkLinePw('con 0', 'ICQA'), chkLogin('con 0')]
    },

    /* ----- 기타 ----- */
    {
      id: 'etc-desc', cat: 'etc', title: '인터페이스 설명', router: 'Router1',
      setup: function (cfg, H) { H.setIf(cfg, 'Serial2/0', '10.30.0.1', '255.255.255.252', true); },
      q: 'Router1의 Serial2/0에 설명 TO-BRANCH를 설정한 뒤 저장하십시오.',
      steps: [EN, CT, S('interface Serial2/0', 'int s2/0', 'Serial2/0 설정 모드로 들어갑니다.'),
        S('description TO-BRANCH', 'des TO-BRANCH', '설명 문구를 입력합니다. d는 delay·duplex와 겹칩니다.')].concat(SAVE),
      checks: [chkDesc('Serial2/0', 'TO-BRANCH')]
    },
    {
      id: 'etc-snmp', cat: 'etc', title: 'SNMP 커뮤니티', router: 'Router2',
      q: 'Router2에 읽기 전용(RO) SNMP 커뮤니티 netmon을 설정한 뒤 저장하십시오.',
      steps: [EN, CT, S('snmp-server community netmon ro', 'snmp com netmon ro', '커뮤니티 이름 뒤에 ro(읽기 전용) 또는 rw(읽기·쓰기)를 씁니다.')].concat(SAVE),
      checks: [chkSnmp('netmon', 'RO')]
    },
    {
      id: 'etc-domain', cat: 'etc', title: '도메인 이름', router: 'Router3',
      q: 'Router3의 기본 도메인 이름을 lab.local로 설정한 뒤 저장하십시오.',
      steps: [EN, CT, S('ip domain-name lab.local', 'ip domain-name lab.local', 'ip domain-name 뒤에 도메인 이름을 씁니다.')].concat(SAVE),
      checks: [chkDomain('lab.local')]
    },
    {
      id: 'etc-host', cat: 'etc', title: '호스트 이름', router: 'Router1',
      q: 'Router1의 호스트 이름을 BRANCH1로 바꾼 뒤 저장하십시오.',
      steps: [EN, CT, S('hostname BRANCH1', 'host BRANCH1', '입력하는 즉시 프롬프트 이름이 바뀝니다.')].concat(SAVE),
      checks: [chkHost('BRANCH1')]
    },
    {
      id: 'etc-cdp', cat: 'etc', title: 'CDP 비활성화', router: 'Router1',
      q: 'Router1에서 CDP(Cisco Discovery Protocol)를 비활성화한 뒤 저장하십시오.',
      steps: [EN, CT, S('no cdp run', 'no cdp run', '전역 설정 모드에서 입력합니다. 받아도 메시지가 나오지 않습니다. 다시 켜는 명령은 cdp run입니다.')].concat(SAVE),
      checks: [chkCdpOff]
    }
  ];

  TASKS.forEach(function (t) {
    t.keySteps = t.steps.filter(function (s) { return BASE.indexOf(s.f) < 0; });
  });

  function byId(id) { for (var i = 0; i < TASKS.length; i++) if (TASKS[i].id === id) return TASKS[i]; return null; }

  function grade(task, st) {
    var items = task.checks.map(function (ch) {
      if (ch.show || ch.state) {
        var ok = ch.show ? st.shows.indexOf(ch.show) >= 0 : !!ch.state(st);
        return { label: ch.label, run: ok, saved: ok };
      }
      return { label: ch.label, run: !!ch.test(st.cfg), saved: st.startup ? !!ch.test(st.startup) : false };
    });
    items.push({ label: '설정 저장(copy r s → Enter → [OK])', run: !!st.startup, saved: !!st.startup });
    return { items: items, pass: items.every(function (i) { return i.saved; }) };
  }

  // 실전 세트: show 1문항 + 서로 다른 유형의 설정 2문항
  function pickExam(rand) {
    rand = rand || Math.random;
    function pick(arr) { return arr[Math.floor(rand() * arr.length)]; }
    var show = pick(TASKS.filter(function (t) { return t.cat === 'show'; }));
    var cats = CATS.map(function (c) { return c.id; }).filter(function (c) { return c !== 'show'; });
    var c1 = pick(cats);
    var c2 = pick(cats.filter(function (c) { return c !== c1; }));
    var a = pick(TASKS.filter(function (t) { return t.cat === c1; }));
    var b = pick(TASKS.filter(function (t) { return t.cat === c2; }));
    return [show, a, b];
  }

  return { CATS: CATS, TASKS: TASKS, byId: byId, grade: grade, pickExam: pickExam, short: sh };
}));
