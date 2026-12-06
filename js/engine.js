/* 라우터 명령 연습기 엔진
 * IOS 형식 명령을 해석해 가상 라우터 설정을 바꾸고 출력 줄을 돌려준다.
 * 해석 기준은 두 가지다.
 *  - 시험 방식(icqa: true, 기본값): 협회 실기 연습 프로그램에 명령을 넣어 본 결과(2026-11-15, CDP는
 *    2026-12-07)에 맞춘 동작. 실제 IOS보다 키워드가 적고, 모르는 명령은 「% Unrecognized command」로 답한다.
 *  - Packet Tracer 방식(icqa: false): Cisco Packet Tracer 9.0.0 Router-PT(IOS 12.2)의 「?」 출력과
 *    오류 문구를 옮긴 동작(2026-11-15 실측). 「미실측」 표시 목록은 IOS 일반 목록으로 채웠다.
 * 브라우저(window.RouterEngine)와 Node(require) 양쪽에서 쓴다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.RouterEngine = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- Packet Tracer 방식 키워드 ---------- */
  var KW = {
    user: ['connect', 'disable', 'disconnect', 'enable', 'exit', 'logout', 'ping', 'resume', 'show', 'ssh', 'telnet', 'terminal', 'traceroute'],
    priv: ['auto', 'clear', 'clock', 'configure', 'connect', 'copy', 'debug', 'delete', 'dir', 'disable', 'disconnect', 'enable', 'erase', 'exit', 'logout', 'mkdir', 'more', 'no', 'ping', 'reload', 'resume', 'rmdir', 'send', 'setup', 'show', 'ssh', 'telnet', 'terminal', 'traceroute', 'undebug', 'write'],
    show: ['aaa', 'access-lists', 'arp', 'cdp', 'class-map', 'clock', 'controllers', 'crypto', 'debugging', 'dhcp', 'file', 'flash:', 'flow', 'frame-relay', 'history', 'hosts', 'interfaces', 'ip', 'line', 'lldp', 'logging', 'login', 'ntp', 'policy-map', 'pppoe', 'privilege', 'processes', 'protocols', 'queue', 'queueing', 'running-config', 'sessions', 'snmp', 'ssh', 'standby', 'startup-config', 'tcp', 'tech-support', 'terminal', 'users', 'version'],
    showUser: ['arp', 'cdp', 'class-map', 'clock', 'controllers', 'crypto', 'flash:', 'frame-relay', 'history', 'hosts', 'interfaces', 'ip', 'lldp', 'policy-map', 'pppoe', 'privilege', 'protocols', 'queue', 'queueing', 'sessions', 'ssh', 'tcp', 'terminal', 'users', 'version'],
    showIp: ['access-lists', 'arp', 'bgp', 'cache', 'dhcp', 'eigrp', 'flow', 'interface', 'nat', 'nbar', 'ospf', 'protocols', 'rip', 'route', 'ssh'], // 미실측
    configure: ['memory', 'network', 'terminal'],
    copySrc: ['flash:', 'ftp:', 'running-config', 'scp:', 'startup-config', 'tftp:'], // 원본 미실측
    copyDst: ['flash:', 'ftp:', 'scp:', 'startup-config', 'tftp:'],
    copyDstFromStartup: ['flash:', 'ftp:', 'running-config', 'scp:', 'tftp:'],
    write: ['erase', 'memory', 'network', 'terminal'],
    config: ['aaa', 'access-list', 'banner', 'bba-group', 'boot', 'cdp', 'class-map', 'clock', 'config-register', 'crypto', 'default', 'do', 'enable', 'end', 'exit', 'hostname', 'interface', 'ip', 'key', 'line', 'lldp', 'logging', 'no', 'ntp', 'policy-map', 'priority-list', 'privilege', 'queue-list', 'router', 'service', 'snmp-server', 'tacacs-server', 'username'],
    configIp: ['access-list', 'cef', 'default-network', 'dhcp', 'domain', 'domain-lookup', 'domain-name', 'flow-export', 'forward-protocol', 'ftp', 'host', 'name-server', 'nat', 'route', 'scp', 'ssh', 'tcp'],
    ipDhcp: ['excluded-address', 'pool', 'relay'], // 미실측
    ifTypes: ['Dialer', 'Ethernet', 'FastEthernet', 'GigabitEthernet', 'Loopback', 'Serial', 'Virtual-Template'],
    line: ['aux', 'console', 'tty', 'vty'],
    snmp: ['community', 'contact', 'enable', 'host', 'location', 'trap-source'], // 미실측
    enable: ['password', 'secret'],
    iface: ['arp', 'bandwidth', 'cdp', 'clock', 'crypto', 'custom-queue', 'delay', 'description', 'duplex', 'end', 'exit', 'fair-queue', 'hold-queue', 'ip', 'lldp', 'mac-address', 'mtu', 'no', 'pppoe', 'pppoe-client', 'priority-group', 'service-policy', 'shutdown'],
    ifaceIp: ['access-group', 'address', 'authentication', 'flow', 'hello-interval', 'helper-address', 'inspect', 'ips', 'mtu', 'nat', 'ospf', 'proxy-arp', 'split-horizon', 'summary-address', 'virtual-reassembly'],
    lineCmd: ['access-class', 'accounting', 'databits', 'end', 'exec-timeout', 'exit', 'flowcontrol', 'history', 'ipv6', 'logging', 'login', 'motd-banner', 'no', 'parity', 'password', 'privilege', 'session-limit', 'speed', 'stopbits', 'transport'],
    dhcp: ['default-router', 'dns-server', 'domain-name', 'end', 'exit', 'network', 'no', 'option'],
    minLen: {}
  };

  /* ---------- 시험 방식 키워드(연습 프로그램에서 확인한 약어 동작을 만족하는 최소 목록) ---------- */
  var KQ = {
    user: KW.user,
    priv: KW.priv.filter(function (x) { return x !== 'write'; }),
    show: ['cdp', 'clock', 'history', 'hosts', 'interfaces', 'ip', 'processes', 'protocols', 'running-config', 'sessions', 'startup-config', 'users', 'version'],
    showUser: ['cdp', 'clock', 'history', 'hosts', 'interfaces', 'ip', 'processes', 'protocols', 'sessions', 'users', 'version'],
    showIp: ['route'],
    configure: ['memory', 'network', 'terminal'],
    copySrc: ['flash:', 'ftp:', 'running-config', 'startup-config', 'tftp:'],
    copyDst: ['flash:', 'ftp:', 'startup-config', 'tftp:'],
    copyDstFromStartup: ['flash:', 'ftp:', 'running-config', 'tftp:'],
    write: [],
    config: ['cdp', 'config-register', 'enable', 'end', 'exit', 'hostname', 'interface', 'ip', 'line', 'no', 'snmp-server'],
    configIp: ['default-network', 'dhcp', 'domain-name', 'route'],
    ipDhcp: ['excluded-address', 'pool'],
    ifTypes: ['FastEthernet', 'Serial'],
    line: ['aux', 'console', 'vty'],
    snmp: ['community'],
    enable: ['password', 'secret'],
    iface: ['bandwidth', 'clock', 'description', 'duplex', 'end', 'exit', 'ip', 'no', 'shutdown'],
    ifaceIp: ['access-group', 'address'],
    lineCmd: ['end', 'exit', 'login', 'no', 'password'],
    dhcp: ['dns-server', 'end', 'exit', 'network', 'no', 'option'],
    minLen: { 'default-network': 9 }
  };

  var IF_PT = ['FastEthernet0/0', 'FastEthernet1/0', 'Serial2/0', 'Serial3/0', 'FastEthernet4/0', 'FastEthernet5/0'];
  var IF_ICQA = ['FastEthernet0/0', 'FastEthernet1/0', 'Serial2/0', 'Serial3/0'];

  /* ---------- 주소 계산 ---------- */
  var IPRE = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
  function ip2n(s) {
    var m = IPRE.exec(s);
    if (!m) return null;
    var a = [+m[1], +m[2], +m[3], +m[4]];
    for (var i = 0; i < 4; i++) if (a[i] > 255) return null;
    return ((a[0] * 16777216) + (a[1] << 16) + (a[2] << 8) + a[3]) >>> 0;
  }
  function n2ip(n) { return [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.'); }
  function maskValid(n) { var inv = (~n) >>> 0; return ((inv + 1) & inv) === 0; }
  function prefixLen(n) { var c = 0; for (var i = 31; i >= 0; i--) { if ((n >>> i) & 1) c++; else break; } return c; }
  function hex8(n) { return ('00000000' + n.toString(16).toUpperCase()).slice(-8); }
  function netOf(ip, mask) { return (ip2n(ip) & ip2n(mask)) >>> 0; }
  function sameNet(ipA, maskA, ipB) { return netOf(ipA, maskA) === ((ip2n(ipB) & ip2n(maskA)) >>> 0); }

  /* ---------- 설정과 상태 ---------- */
  function newConfig(hostname, icqa) {
    var names = icqa ? IF_ICQA : IF_PT, ifs = {};
    names.forEach(function (n) {
      ifs[n] = { ip: null, mask: null, sec: [], shut: true, desc: null, bw: null, clock: icqa && n.indexOf('Serial') === 0 ? 2000000 : null, cdpOff: false };
    });
    return {
      hostname: hostname || 'Router',
      ifOrder: names.slice(),
      ifs: ifs,
      routes: [],
      defnets: [],
      pools: {},
      excluded: [],
      lines: { 'con 0': { pw: null, login: false }, 'aux 0': { pw: null, login: false }, 'vty 0 4': { pw: null, login: true } },
      snmp: [],
      domain: null,
      domainLookup: true,
      enableSecret: null,
      enablePassword: null,
      cdpOff: false
    };
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  var H = {
    setIf: function (cfg, name, ip, mask, up) { var f = cfg.ifs[name]; f.ip = ip; f.mask = mask; f.shut = !up; },
    addRoute: function (cfg, net, mask, hop) { cfg.routes.push({ net: net, mask: mask, hop: hop }); }
  };

  function create(opts) {
    opts = opts || {};
    var icqa = opts.icqa !== false;
    var cfg = newConfig(opts.hostname, icqa);
    if (typeof opts.setup === 'function') opts.setup(cfg, H);
    return { cfg: cfg, startup: null, mode: 'user', ctx: null, pending: null, shows: [], history: [], flags: {}, everPriv: false, icqa: icqa };
  }
  function K(st) { return st.icqa ? KQ : KW; }

  function prompt(st) {
    if (st.pending) return st.pending.q;
    var h = st.cfg.hostname;
    switch (st.mode) {
      case 'priv': return h + '#';
      case 'config': return h + '(config)#';
      case 'if': return h + '(config-if)#';
      case 'line': return h + '(config-line)#';
      case 'dhcp': return h + '(dhcp-config)#';
      default: return h + '>';
    }
  }

  function signature(st) {
    return JSON.stringify({ m: st.mode, c: st.ctx, cfg: st.cfg, s: st.startup, sh: st.shows.slice().sort(), p: st.pending ? st.pending.type : null, e: st.everPriv });
  }

  /* ---------- 출력 줄 ---------- */
  function O(text) { return { text: text, cls: 'out' }; }
  function ERR(text) { return { text: text, cls: 'err' }; }
  function SYS(text) { return { text: text, cls: 'sys' }; }
  function NOTE(text) { return { text: text, cls: 'note' }; }

  /* ---------- 해석기 ---------- */
  function PErr(kind, pos, msg, tok) { this.kind = kind; this.pos = pos || 0; this.msg = msg || ''; this.tok = tok || ''; }

  function tokenize(line) {
    var toks = [], re = /\S+/g, m;
    while ((m = re.exec(line))) toks.push({ t: m[0], pos: m.index });
    return toks;
  }

  function matchKw(tok, list, minLen) {
    var t = tok.toLowerCase(), i, cands = [];
    for (i = 0; i < list.length; i++) if (list[i].toLowerCase() === t) return { ok: list[i] };
    for (i = 0; i < list.length; i++) {
      var w = list[i];
      if (w.toLowerCase().indexOf(t) === 0 && (!minLen || !minLen[w] || t.length >= minLen[w])) cands.push(w);
    }
    if (cands.length === 1) return { ok: cands[0] };
    if (cands.length > 1) return { amb: cands };
    return {};
  }

  function P(line, st) { this.line = line; this.toks = tokenize(line); this.i = 0; this.icqa = st.icqa; this.minLen = K(st).minLen; }
  P.prototype.done = function () { return this.i >= this.toks.length; };
  P.prototype.cur = function () { return this.toks[this.i]; };
  P.prototype.fail = function (r, tok, idx, opts) {
    if (this.icqa) {
      if (idx === 0) return new PErr(r.amb ? 'ambiguous' : 'unrec', tok.pos, '', tok.t);
      if (opts && opts.unrec) return new PErr('unrec', tok.pos);
      return new PErr('invalid', tok.pos);
    }
    if (r.amb) return new PErr('ambiguous', tok.pos, '', tok.t);
    return new PErr('invalid', tok.pos);
  };
  P.prototype.kw = function (list, opts) {
    if (this.done()) throw new PErr('incomplete');
    var idx = this.i, tok = this.cur(), r = matchKw(tok.t, list, this.minLen);
    if (r.ok) { this.i++; return r.ok; }
    throw this.fail(r, tok, idx, opts);
  };
  P.prototype.optKw = function (list) {
    if (this.done()) return null;
    var idx = this.i, tok = this.cur(), r = matchKw(tok.t, list, this.minLen);
    if (r.ok) { this.i++; return r.ok; }
    if (r.amb) throw this.fail(r, tok, idx);
    return null;
  };
  P.prototype.ip = function () {
    if (this.done()) throw new PErr('incomplete');
    var tok = this.cur(), n = ip2n(tok.t);
    if (n === null) throw new PErr('invalid', tok.pos);
    this.i++;
    return n2ip(n);
  };
  P.prototype.word = function () {
    if (this.done()) throw new PErr('incomplete');
    return this.toks[this.i++].t;
  };
  P.prototype.num = function (min, max) {
    if (this.done()) throw new PErr('incomplete');
    var tok = this.cur();
    if (!/^\d+$/.test(tok.t) || +tok.t < min || +tok.t > max) throw new PErr('invalid', tok.pos);
    this.i++;
    return +tok.t;
  };
  P.prototype.rest = function () {
    if (this.done()) throw new PErr('incomplete');
    var p = this.cur().pos;
    this.i = this.toks.length;
    return this.line.slice(p).replace(/\s+$/, '');
  };
  P.prototype.end = function () { if (!this.done()) throw new PErr('invalid', this.cur().pos); };

  function iface(st, p) {
    if (p.done()) throw new PErr('incomplete');
    var tok = p.cur();
    var m = /^([A-Za-z-]+)([\d\/]*)$/.exec(tok.t);
    if (!m) throw new PErr('invalid', tok.pos);
    var r = matchKw(m[1], K(st).ifTypes);
    if (r.amb) throw new PErr(st.icqa ? 'invalid' : 'ambiguous', tok.pos, '', tok.t);
    if (!r.ok) throw new PErr('invalid', tok.pos);
    p.i++;
    var num = m[2], numPos = tok.pos;
    if (!num) {
      if (p.done()) throw new PErr('incomplete');
      var t2 = p.cur();
      num = t2.t; numPos = t2.pos;
      if (!/^\d+(\/\d+)*$/.test(num)) throw new PErr('invalid', numPos);
      p.i++;
    }
    if (st.icqa && !/^\d+\/\d+$/.test(num)) throw new PErr('invalid', tok.pos);
    var name = r.ok + num;
    if (!st.cfg.ifs[name]) throw new PErr('msg', 0, '%Invalid interface type and number');
    return name;
  }

  function unsupported(out, what) {
    out.push(NOTE('(연습기 안내) 「' + what + '」 명령은 이 연습기에서 다루지 않습니다. 실기 라우터 출제 명령만 지원합니다.'));
  }
  function noteOnce(st, out, key, text) {
    if (st.flags[key]) return;
    st.flags[key] = true;
    out.push(NOTE(text));
  }

  /* ---------- 실행 ---------- */
  function exec(st, raw) {
    var out = [];
    var line = String(raw).replace(/\s+$/, '');
    if (st.pending) { handlePending(st, line, out); return out; }
    if (line.trim() === '') return out;
    st.history.push(line);
    if (st.history.length > 60) st.history.shift();
    var pr = prompt(st);
    try {
      dispatch(st, line, out);
    } catch (e) {
      if (!(e instanceof PErr)) throw e;
      renderErr(st, pr, line, e, out);
    }
    return out;
  }

  function renderErr(st, pr, line, e, out) {
    if (e.kind === 'invalid') {
      out.push(ERR(new Array(pr.length + e.pos + 1).join(' ') + '^'));
      out.push(ERR("% Invalid input detected at '^' marker."));
      if (!st.icqa) out.push(O(''));
    } else if (e.kind === 'ambiguous') {
      out.push(ERR('% Ambiguous command: "' + (st.icqa ? e.tok : line.trim()) + '"'));
    } else if (e.kind === 'incomplete') {
      out.push(ERR('% Incomplete command.'));
    } else if (e.kind === 'unrec') {
      out.push(ERR('% Unrecognized command'));
    } else {
      out.push(ERR(e.msg));
    }
  }

  function inConfig(st) { return st.mode === 'config' || st.mode === 'if' || st.mode === 'line' || st.mode === 'dhcp'; }
  function ctrlZ(st) {
    var out = [];
    if (st.icqa) return out;
    if (st.pending) { st.pending = null; return out; }
    if (inConfig(st)) endConfig(st, out);
    return out;
  }

  function dispatch(st, line, out) {
    switch (st.mode) {
      case 'user': return cmdUser(st, new P(line, st), out);
      case 'priv': return cmdPriv(st, new P(line, st), out);
      case 'config': return cmdConfig(st, new P(line, st), out);
      default: return cmdSub(st, line, out);
    }
  }

  // 하위 설정 모드에서 모르는 명령은 전역 설정 모드에서 다시 해석한다
  function cmdSub(st, line, out) {
    try {
      if (st.mode === 'if') return cmdIf(st, new P(line, st), out);
      if (st.mode === 'line') return cmdLine(st, new P(line, st), out);
      return cmdDhcp(st, new P(line, st), out);
    } catch (e) {
      if (!(e instanceof PErr) || (e.kind !== 'invalid' && e.kind !== 'unrec')) throw e;
      var trial = clone({ st: st, out: out });
      trial.st.mode = 'config';
      trial.st.ctx = null;
      trial.st.viaSub = true;
      try {
        cmdConfig(trial.st, new P(line, trial.st), trial.out);
      } catch (e2) {
        if (e2 instanceof PErr) throw e;
        throw e2;
      }
      delete trial.st.viaSub;
      for (var k in trial.st) if (Object.prototype.hasOwnProperty.call(trial.st, k)) st[k] = trial.st[k];
      out.length = 0;
      Array.prototype.push.apply(out, trial.out);
    }
  }

  function firstKw(st, p, list, out) {
    var tok = p.cur(), r = matchKw(tok.t, list);
    if (r.amb) throw new PErr('ambiguous', tok.pos, '', tok.t);
    if (r.ok) { p.i++; return r.ok; }
    if (st.icqa) { out.push(ERR('% Unrecognized command')); return null; }
    if (p.toks.length === 1) {
      out.push(O('Translating "' + tok.t + '"' + (st.cfg.domainLookup ? '...domain server (255.255.255.255)' : '')));
      out.push(ERR('% Unknown command or computer name, or unable to find computer address'));
      out.push(O(''));
      return null;
    }
    throw new PErr('invalid', tok.pos);
  }

  function conLines(st, out) {
    out.push(O(''));
    out.push(O(st.cfg.hostname + ' con0 is now available'));
    out.push(O(''));
    out.push(O('Press RETURN to get started.'));
  }

  function cmdUser(st, p, out) {
    var k = firstKw(st, p, K(st).user, out);
    if (!k) return;
    switch (k) {
      case 'enable': p.end(); st.mode = 'priv'; st.everPriv = true; return;
      case 'disable': p.end(); return;
      case 'exit': case 'logout': p.end(); conLines(st, out); return;
      case 'show': return doShow(st, p, out, false);
      default: unsupported(out, k);
    }
  }

  function enterConfig(st, out) {
    st.mode = 'config';
    st.ctx = null;
    out.push(O('Enter configuration commands, one per line.  End with CNTL/Z.'));
  }

  function save(st, out) {
    if (st.icqa) out.push(O('Building configuration...[OK]'));
    else { out.push(O('Building configuration...')); out.push(O('[OK]')); }
    st.startup = clone(st.cfg);
  }

  function cmdPriv(st, p, out) {
    var k = firstKw(st, p, K(st).priv, out);
    if (!k) return;
    switch (k) {
      case 'configure': {
        var w = p.optKw(K(st).configure);
        p.end();
        if (!w) {
          if (!st.icqa) st.pending = { type: 'conf', q: 'Configuring from terminal, memory, or network [terminal]? ' };
          return;
        }
        if (w === 'terminal') return enterConfig(st, out);
        return unsupported(out, 'configure ' + w);
      }
      case 'copy': {
        var srcTok = p.done() ? '' : p.cur().t;
        var src = p.kw(K(st).copySrc);
        var dstTok = p.done() ? '' : p.cur().t;
        var dst = p.kw(src === 'startup-config' ? K(st).copyDstFromStartup : K(st).copyDst);
        p.end();
        if (src === 'running-config' && dst === 'startup-config') {
          var a = srcTok.toLowerCase(), b = dstTok.toLowerCase();
          if (st.icqa && !((a === 'running-config' && b === 'startup-config') || (a === 'r' && b === 's'))) {
            noteOnce(st, out, 'copyForm', '(연습기 안내) 협회 안내문은 저장 명령을 copy running-config startup-config 또는 copy r s 두 가지만 허용합니다. 다른 줄임말은 쓰지 마십시오.');
          }
          st.pending = { type: 'copy', dst: 'startup-config', q: 'Destination filename [startup-config]? ' };
          return;
        }
        if (src === 'startup-config' && dst === 'running-config') {
          st.pending = { type: 'copy', dst: 'running-config', q: 'Destination filename [running-config]? ' };
          return;
        }
        return unsupported(out, 'copy ' + src + ' ' + dst);
      }
      case 'write': {
        var w2 = p.optKw(K(st).write);
        p.end();
        if (!w2 || w2 === 'memory') return save(st, out);
        if (w2 === 'terminal') { renderRun(st).forEach(function (t) { out.push(O(t)); }); return; }
        return unsupported(out, 'write ' + w2);
      }
      case 'show': return doShow(st, p, out, true);
      case 'disable': p.end(); st.mode = 'user'; return;
      case 'enable': p.end(); return;
      case 'exit': case 'logout': p.end(); st.mode = 'user'; conLines(st, out); return;
      default: unsupported(out, k);
    }
  }

  function handlePending(st, line, out) {
    var pd = st.pending, v = line.trim();
    st.pending = null;
    if (pd.type === 'copy') {
      if (v === '' || v === pd.dst) {
        if (pd.dst === 'startup-config') return save(st, out);
        if (!st.startup) { out.push(ERR('%Error opening nvram:startup-config (No such file or directory)')); return; }
        st.cfg = clone(st.startup);
        out.push(O('copied startup-config to running-config'));
        return;
      }
      if (st.icqa) out.push(ERR('%Error copying nvram:' + v + ' (Invalid argument)'));
      else out.push(NOTE('(연습기 안내) 파일 이름 물음에서는 아무것도 입력하지 않고 Enter만 누릅니다. 저장되지 않았습니다.'));
      return;
    }
    if (pd.type === 'conf') {
      if (v === '' || 'terminal'.indexOf(v.toLowerCase()) === 0) return enterConfig(st, out);
      out.push(ERR('?Must be "terminal", "memory" or "network"'));
    }
  }

  function endConfig(st, out) {
    st.mode = 'priv';
    st.ctx = null;
    out.push(SYS('%SYS-5-CONFIG_I: Configured from console by console'));
    if (st.icqa) out.push(O(''));
  }

  // no 뒤에 올 수 있는 전역 키워드. 시험 방식에서는 c run이 모호하고 no c run은 통과한다(2026-12-07 확인)
  function noKw(st) {
    var skip = ['no', 'do', 'end', 'exit'].concat(st.icqa ? ['config-register'] : []);
    return K(st).config.filter(function (x) { return skip.indexOf(x) < 0; });
  }

  // 장비 전체의 CDP: cdp run / no cdp run. 받아도 메시지가 없다
  function cfgCdp(st, p, on) {
    p.kw(['run']); p.end();
    st.cfg.cdpOff = !on;
  }

  function cmdConfig(st, p, out) {
    var k = p.kw(K(st).config), cfg = st.cfg;
    // 시험 방식: 하위 설정 모드에서 입력한 cdp·config-register는 전역 명령으로 넘어가지 않는다(2026-12-07 확인)
    if (st.icqa && st.viaSub && (k === 'cdp' || k === 'config-register' || (k === 'no' && !p.done() && matchKw(p.cur().t, noKw(st)).ok === 'cdp'))) throw new PErr('unrec');
    switch (k) {
      case 'hostname': { var h = p.word(); p.end(); cfg.hostname = h; return; }
      case 'interface': {
        if (!st.icqa && !p.done() && /^r[a-z]*$/i.test(p.cur().t) && matchKw(p.cur().t, ['range']).ok) return unsupported(out, 'interface range');
        var n = iface(st, p); p.end();
        st.mode = 'if'; st.ctx = n;
        return;
      }
      case 'ip': return cfgIp(st, p, out);
      case 'line': return cfgLine(st, p, out);
      case 'snmp-server': {
        var s = p.kw(K(st).snmp);
        if (s !== 'community') return unsupported(out, 'snmp-server ' + s);
        var name = p.word();
        var mode = p.optKw(['RO', 'RW']) || 'RO';
        if (!p.done()) p.num(1, 99);
        p.end();
        var first = cfg.snmp.length === 0;
        if (st.icqa) cfg.snmp = [];
        else cfg.snmp = cfg.snmp.filter(function (c) { return c.name !== name; });
        cfg.snmp.push({ name: name, mode: mode });
        if (first) out.push(SYS('%SNMP-5-WARMSTART: SNMP agent on host ' + cfg.hostname + ' is undergoing a warm start'));
        return;
      }
      case 'enable': {
        var e = p.kw(K(st).enable);
        var v = p.rest().replace(/^[057]\s+/, '');
        if (e === 'secret') cfg.enableSecret = v; else cfg.enablePassword = v;
        return;
      }
      case 'cdp': return cfgCdp(st, p, true);
      case 'no': return cfgNo(st, p, out);
      case 'do': {
        var keepMode = st.mode, keepCtx = st.ctx;
        st.mode = 'priv';
        try { cmdPriv(st, p, out); } finally { st.mode = keepMode; st.ctx = keepCtx; }
        return;
      }
      case 'end': case 'exit': p.end(); return endConfig(st, out);
      default: unsupported(out, k);
    }
  }

  function cfgIp(st, p, out) {
    var k = p.kw(K(st).configIp, { unrec: true }), cfg = st.cfg;
    switch (k) {
      case 'route': {
        var net = p.ip(), mask = p.ip();
        if (p.done()) throw new PErr('incomplete');
        var hop = ip2n(p.cur().t) !== null ? p.ip() : iface(st, p);
        if (!p.done()) p.num(1, 255);
        p.end();
        var nM = ip2n(mask);
        if (!st.icqa && (!maskValid(nM) || ((ip2n(net) & nM) >>> 0) !== ip2n(net))) throw new PErr('msg', 0, '%Inconsistent address and mask');
        if (!cfg.routes.some(function (r) { return r.net === net && r.mask === mask && r.hop === hop; })) cfg.routes.push({ net: net, mask: mask, hop: hop });
        return;
      }
      case 'default-network': {
        var dn = p.ip(); p.end();
        if (cfg.defnets.indexOf(dn) < 0) cfg.defnets.push(dn);
        return;
      }
      case 'dhcp': {
        var d = p.kw(K(st).ipDhcp);
        if (d === 'excluded-address') {
          var lo = p.ip(), hi = p.done() ? lo : p.ip();
          p.end();
          if (!cfg.excluded.some(function (x) { return x.lo === lo && x.hi === hi; })) cfg.excluded.push({ lo: lo, hi: hi });
          return;
        }
        if (d === 'pool') {
          var pn = p.word(); p.end();
          if (!cfg.pools[pn]) cfg.pools[pn] = { nets: [], gw: [], dns: [], domain: null };
          st.mode = 'dhcp'; st.ctx = pn;
          return;
        }
        return unsupported(out, 'ip dhcp ' + d);
      }
      case 'domain-name': { var dname = p.word(); p.end(); cfg.domain = dname; return; }
      case 'domain-lookup': p.end(); cfg.domainLookup = true; return;
      case 'domain': {
        var dk = p.kw(['list', 'lookup', 'name']);
        if (dk === 'name') { var dn2 = p.word(); p.end(); cfg.domain = dn2; return; }
        if (dk === 'lookup') { p.end(); cfg.domainLookup = true; return; }
        return unsupported(out, 'ip domain ' + dk);
      }
      default: unsupported(out, 'ip ' + k);
    }
  }

  function cfgLine(st, p, out) {
    var k = p.kw(K(st).line), key;
    if (k === 'console') { p.num(0, 0); key = 'con 0'; }
    else if (k === 'aux') { p.num(0, 0); key = 'aux 0'; }
    else if (k === 'vty') { var a = p.num(0, 15); var b = p.done() ? a : p.num(a, 15); key = 'vty ' + a + ' ' + b; }
    else return unsupported(out, 'line ' + k);
    p.end();
    if (!st.cfg.lines[key]) st.cfg.lines[key] = { pw: null, login: k === 'vty' };
    st.mode = 'line'; st.ctx = key;
  }

  function cfgNo(st, p, out) {
    var cfg = st.cfg;
    var k = p.kw(noKw(st));
    switch (k) {
      case 'cdp': return cfgCdp(st, p, false);
      case 'ip': {
        var s = p.kw(K(st).configIp, { unrec: true });
        if (s === 'route') {
          var net = p.ip(), mask = p.ip(), hop = null;
          if (!p.done()) hop = ip2n(p.cur().t) !== null ? p.ip() : iface(st, p);
          p.end();
          cfg.routes = cfg.routes.filter(function (r) { return !(r.net === net && r.mask === mask && (!hop || r.hop === hop)); });
          return;
        }
        if (s === 'default-network') { var dn = p.ip(); p.end(); cfg.defnets = cfg.defnets.filter(function (x) { return x !== dn; }); return; }
        if (s === 'domain-lookup') { p.end(); cfg.domainLookup = false; return; }
        if (s === 'domain-name') { if (!p.done()) p.word(); p.end(); cfg.domain = null; return; }
        if (s === 'dhcp') {
          var d = p.kw(K(st).ipDhcp);
          if (d === 'pool') { var pn = p.word(); p.end(); delete cfg.pools[pn]; return; }
          if (d === 'excluded-address') {
            var lo = p.ip(), hi = p.done() ? lo : p.ip(); p.end();
            cfg.excluded = cfg.excluded.filter(function (x) { return !(x.lo === lo && x.hi === hi); });
            return;
          }
        }
        return unsupported(out, 'no ip ' + s);
      }
      case 'hostname': p.end(); cfg.hostname = 'Router'; return;
      case 'snmp-server': {
        var c = p.kw(K(st).snmp);
        if (c !== 'community') return unsupported(out, 'no snmp-server ' + c);
        var name = p.word(); p.end();
        cfg.snmp = cfg.snmp.filter(function (x) { return x.name !== name; });
        return;
      }
      case 'enable': {
        var e = p.kw(K(st).enable); p.end();
        if (e === 'secret') cfg.enableSecret = null; else cfg.enablePassword = null;
        return;
      }
      default: unsupported(out, 'no ' + k);
    }
  }

  function ifKw(st) {
    var list = K(st).iface;
    if (st.ctx.indexOf('Serial') !== 0) list = list.filter(function (x) { return x !== 'clock'; });
    return list;
  }

  function setShut(st, out, shut) {
    var f = st.cfg.ifs[st.ctx], n = st.ctx;
    if (f.shut === shut) return;
    f.shut = shut;
    out.push(SYS(''));
    out.push(SYS('%LINK-5-CHANGED: Interface ' + n + ', changed state to ' + (shut ? 'administratively down' : 'up')));
    if (st.icqa) { out.push(SYS('')); return; }
    out.push(SYS('%LINEPROTO-5-UPDOWN: Line protocol on Interface ' + n + ', changed state to ' + (shut ? 'down' : 'up')));
  }

  function setAddress(st, out, ip, mask, secondary) {
    var cfg = st.cfg, f = cfg.ifs[st.ctx];
    if (!st.icqa) {
      var nM = ip2n(mask);
      if (!maskValid(nM)) throw new PErr('msg', 0, 'Bad mask 0x' + hex8(nM) + ' for address ' + ip);
      var len = prefixLen(nM);
      var net = netOf(ip, mask), bc = (net | ((~nM) >>> 0)) >>> 0, n = ip2n(ip);
      if (len < 31 && (n === net || n === bc)) throw new PErr('msg', 0, 'Bad mask /' + len + ' for address ' + ip);
      for (var name in cfg.ifs) {
        if (name === st.ctx) continue;
        var o = cfg.ifs[name];
        var addrs = (o.ip ? [{ ip: o.ip, mask: o.mask }] : []).concat(o.sec);
        for (var i = 0; i < addrs.length; i++) {
          if (sameNet(addrs[i].ip, addrs[i].mask, ip) || sameNet(ip, mask, addrs[i].ip)) throw new PErr('msg', 0, '% ' + n2ip(net) + ' overlaps with ' + name);
        }
      }
    }
    if (secondary) {
      if (!f.ip) { out.push(NOTE('(연습기 안내) 주 주소를 먼저 지정해야 secondary 주소를 추가할 수 있습니다.')); return; }
      if (f.ip === ip) return;
      if (!f.sec.some(function (s) { return s.ip === ip; })) f.sec.push({ ip: ip, mask: mask });
      if (!st.icqa) noteOnce(st, out, 'secondaryPT', '(연습기 안내) Packet Tracer의 Router-PT(IOS 12.2)는 secondary를 받지 않습니다. 시험 프로그램과 실제 IOS 15는 받습니다.');
      return;
    }
    f.sec = f.sec.filter(function (s) { return s.ip !== ip; });
    f.ip = ip; f.mask = mask;
  }

  function cmdIf(st, p, out) {
    var k = p.kw(ifKw(st)), f = st.cfg.ifs[st.ctx];
    switch (k) {
      case 'ip': {
        var s = p.kw(K(st).ifaceIp);
        if (s !== 'address') return unsupported(out, 'ip ' + s);
        if (!st.icqa && p.optKw(['dhcp'])) return unsupported(out, 'ip address dhcp');
        var ip = p.ip(), mask = p.ip(), sec = p.optKw(['secondary']);
        p.end();
        return setAddress(st, out, ip, mask, !!sec);
      }
      case 'shutdown': p.end(); return setShut(st, out, true);
      case 'description': f.desc = p.rest(); return;
      case 'bandwidth': f.bw = p.num(1, 10000000); p.end(); return;
      case 'clock': p.kw(['rate']); f.clock = p.num(300, 8000000); p.end(); return;
      case 'cdp': p.kw(['enable']); p.end(); f.cdpOff = false; return;
      case 'no': {
        var n2 = p.kw(ifKw(st).filter(function (x) { return x !== 'end' && x !== 'exit' && x !== 'no'; }));
        if (n2 === 'shutdown') { p.end(); return setShut(st, out, false); }
        if (n2 === 'description') { if (!p.done()) p.rest(); f.desc = null; return; }
        if (n2 === 'ip') {
          var s2 = p.kw(K(st).ifaceIp);
          if (s2 !== 'address') return unsupported(out, 'no ip ' + s2);
          if (p.done()) { f.ip = null; f.mask = null; f.sec = []; return; }
          var ip2 = p.ip(); p.ip(); var sec2 = p.optKw(['secondary']); p.end();
          if (sec2) f.sec = f.sec.filter(function (x) { return x.ip !== ip2; });
          else if (f.ip === ip2) { f.ip = null; f.mask = null; f.sec = []; }
          return;
        }
        if (n2 === 'bandwidth') { if (!p.done()) p.rest(); f.bw = null; return; }
        if (n2 === 'cdp') { p.kw(['enable']); p.end(); f.cdpOff = true; return; }
        return unsupported(out, 'no ' + n2);
      }
      case 'exit': p.end(); st.mode = 'config'; st.ctx = null; return;
      case 'end': p.end(); return endConfig(st, out);
      default: unsupported(out, k);
    }
  }

  function cmdLine(st, p, out) {
    var k = p.kw(K(st).lineCmd), L = st.cfg.lines[st.ctx];
    switch (k) {
      case 'password': L.pw = p.rest().replace(/^[07]\s+/, ''); return;
      case 'login': p.optKw(['local']); p.end(); L.login = true; return;
      case 'no': {
        var n = p.kw(K(st).lineCmd.filter(function (x) { return x !== 'end' && x !== 'exit' && x !== 'no'; }));
        if (n === 'login') { p.end(); if (!st.icqa) L.login = false; return; }
        if (n === 'password') { if (!p.done()) p.rest(); L.pw = null; return; }
        return unsupported(out, 'no ' + n);
      }
      case 'exit': p.end(); st.mode = 'config'; st.ctx = null; return;
      case 'end': p.end(); return endConfig(st, out);
      default: unsupported(out, k);
    }
  }

  function cmdDhcp(st, p, out) {
    var k = p.kw(K(st).dhcp), pool = st.cfg.pools[st.ctx];
    switch (k) {
      case 'network': {
        var ip = p.ip(), mask;
        if (!st.icqa && !p.done() && /^\/\d+$/.test(p.cur().t)) {
          var len = +p.word().slice(1);
          if (len > 32) throw new PErr('invalid', 0);
          mask = n2ip(len === 0 ? 0 : ((0xFFFFFFFF << (32 - len)) >>> 0));
        } else mask = p.ip();
        p.end();
        var nM = ip2n(mask);
        if (!st.icqa && !maskValid(nM)) throw new PErr('msg', 0, 'Bad mask 0x' + hex8(nM) + ' for address ' + ip);
        var net = st.icqa ? ip : n2ip(netOf(ip, mask));
        if (st.icqa) { if (!pool.nets.some(function (x) { return x.net === net && x.mask === mask; })) pool.nets.push({ net: net, mask: mask }); }
        else pool.nets = [{ net: net, mask: mask }];
        return;
      }
      case 'default-router': { var g = [p.ip()]; while (!p.done()) g.push(p.ip()); pool.gw = g; return; }
      case 'dns-server': { var d = [p.ip()]; while (!p.done()) d.push(p.ip()); pool.dns = d; return; }
      case 'domain-name': pool.domain = p.word(); p.end(); return;
      case 'no': {
        var n = p.kw(K(st).dhcp.filter(function (x) { return x !== 'end' && x !== 'exit' && x !== 'no'; }));
        if (n === 'network') pool.nets = [];
        else if (n === 'default-router') pool.gw = [];
        else if (n === 'dns-server') pool.dns = [];
        else if (n === 'domain-name') pool.domain = null;
        else return unsupported(out, 'no ' + n);
        p.i = p.toks.length;
        return;
      }
      case 'exit': p.end(); st.mode = 'config'; st.ctx = null; return;
      case 'end': p.end(); return endConfig(st, out);
      default: unsupported(out, k);
    }
  }

  /* ---------- show ---------- */
  function record(st, key) { if (st.shows.indexOf(key) < 0) st.shows.push(key); }

  function doShow(st, p, out, priv) {
    var k = p.kw(priv ? K(st).show : K(st).showUser), cfg = st.cfg;
    function put(lines) { lines.forEach(function (t) { out.push(O(t)); }); }
    switch (k) {
      case 'running-config': p.end(); record(st, 'running-config'); return put(renderRun(st));
      case 'startup-config':
        p.end(); record(st, 'startup-config');
        if (!st.startup) { out.push(ERR('startup-config is not present')); return; }
        if (st.icqa) return put(renderRun(st, st.startup));
        var lines = renderRun(st, st.startup).slice(3);
        return put(['Using ' + lines.join('\n').length + ' bytes'].concat(lines));
      case 'ip': {
        var s = p.kw(K(st).showIp);
        if (s === 'route') { p.end(); record(st, 'ip route'); return put(renderRoute(cfg, st.icqa)); }
        if (s === 'interface') {
          if (p.optKw(['brief'])) { p.end(); record(st, 'ip interface brief'); return put(renderBrief(cfg)); }
          var one = p.done() ? null : iface(st, p); p.end(); record(st, 'ip interface');
          return put(renderInterfaces(cfg, one));
        }
        return unsupported(out, 'show ip ' + s);
      }
      case 'interfaces': {
        var n = null;
        if (!st.icqa && !p.done()) n = iface(st, p);
        p.end(); record(st, 'interfaces');
        return put(renderInterfaces(cfg, n));
      }
      case 'version': p.end(); record(st, 'version'); return put(renderVersion(st));
      case 'users': p.end(); record(st, 'users'); return put(renderUsers());
      case 'hosts': p.end(); record(st, 'hosts'); return put(renderHosts(st));
      case 'processes': p.optKw(['cpu', 'memory']); p.end(); record(st, 'processes'); return put(renderProcesses());
      case 'history': p.end(); return put(st.history.map(function (h) { return '  ' + h; }));
      case 'cdp': {
        if (!p.done()) return unsupported(out, 'show cdp ' + p.rest());
        var cdp = ['Sending CDP packets every 60 seconds', 'Sending a holdtime value of 180 seconds', 'Sending CDPv2 advertisements is enabled'];
        // 시험 방식: 머리 줄 없이 세 줄, no cdp run 뒤에도 같은 출력(2026-12-07 확인)
        if (st.icqa) return put(cdp.map(function (t) { return '    ' + t; }));
        // Packet Tracer 방식은 IOS 일반 출력(미실측)
        if (cfg.cdpOff) { out.push(ERR('% CDP is not enabled')); return; }
        return put(['Global CDP information:'].concat(cdp.map(function (t) { return '    ' + t; })));
      }
      default: unsupported(out, 'show ' + k);
    }
  }

  function addrLines(f) {
    var a = [];
    f.sec.forEach(function (s) { a.push(' ip address ' + s.ip + ' ' + s.mask + ' secondary'); });
    a.push(f.ip ? ' ip address ' + f.ip + ' ' + f.mask : ' no ip address');
    return a;
  }

  function fakeHash(s) {
    var h = 0, out = '', chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789./';
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    for (var j = 0; j < 22; j++) { h = (h * 1103515245 + 12345) >>> 0; out += chars[h % 64]; }
    return '$1$mERr$' + out;
  }

  // running-config 모양은 기준마다 실제 출력 순서를 따른다(시험 방식은 version 15.1·바이트 수 고정)
  function renderRun(st, cfgArg) {
    var cfg = cfgArg || st.cfg, icqa = st.icqa, L = [];
    L.push('!', icqa ? 'version 15.1' : 'version 12.2', 'no service timestamps log datetime msec', 'no service timestamps debug datetime msec', 'no service password-encryption', '!');
    L.push('hostname ' + cfg.hostname, '!');
    if (cfg.enableSecret) L.push('enable secret 5 ' + fakeHash(cfg.enableSecret));
    if (cfg.enablePassword) L.push('enable password ' + cfg.enablePassword);
    L.push('!');
    cfg.excluded.forEach(function (x) { L.push('ip dhcp excluded-address ' + x.lo + (x.hi !== x.lo ? ' ' + x.hi : '')); });
    Object.keys(cfg.pools).forEach(function (name) {
      var pl = cfg.pools[name];
      L.push('ip dhcp pool ' + name);
      pl.nets.forEach(function (n) { L.push(' network ' + n.net + ' ' + n.mask); });
      if (pl.gw.length) L.push(' default-router ' + pl.gw.join(' '));
      if (pl.dns.length) L.push(' dns-server ' + pl.dns.join(' '));
      if (pl.domain) L.push(' domain-name ' + pl.domain);
    });
    L.push('!');
    if (!icqa) L.push('ip cef', 'no ipv6 cef', '!');
    if (!cfg.domainLookup) L.push('no ip domain-lookup');
    if (cfg.domain) L.push('ip domain-name ' + cfg.domain);
    L.push('!');
    cfg.ifOrder.forEach(function (n) {
      var f = cfg.ifs[n];
      L.push('interface ' + n);
      if (f.desc) L.push(' description ' + f.desc);
      if (f.bw) L.push(' bandwidth ' + f.bw);
      Array.prototype.push.apply(L, addrLines(f));
      if (n === 'FastEthernet0/0' || n === 'FastEthernet1/0') L.push(' duplex auto', ' speed auto');
      if (f.clock) L.push(' clock rate ' + f.clock);
      if (f.shut) L.push(' shutdown');
      if (f.cdpOff) L.push(' no cdp enable'); // 줄 위치 미실측
      L.push('!');
    });
    L.push('ip classless');
    cfg.defnets.forEach(function (d) { L.push('ip default-network ' + d); });
    cfg.routes.forEach(function (r) { L.push('ip route ' + r.net + ' ' + r.mask + ' ' + r.hop); });
    L.push('!');
    if (!icqa) L.push('ip flow-export version 9', '!');
    // 시험 방식: ip classless 구역 다음, snmp-server 줄 앞(2026-12-07 확인). Packet Tracer 방식의 자리는 미실측
    if (cfg.cdpOff) L.push('no cdp run', '!');
    cfg.snmp.forEach(function (c) { L.push('snmp-server community ' + c.name + ' ' + c.mode); });
    if (cfg.snmp.length) L.push('!');
    ['con 0', 'aux 0'].concat(Object.keys(cfg.lines).filter(function (k) { return k.indexOf('vty') === 0; })).forEach(function (k) {
      var ln = cfg.lines[k] || { pw: null, login: false };
      L.push('line ' + k);
      if (ln.pw) L.push(' password ' + ln.pw);
      if (ln.login) L.push(' login');
      L.push('!');
    });
    L.push('end', '');
    var bytes = icqa ? 547 : L.join('\n').length;
    return ['Building configuration...', '', 'Current configuration : ' + bytes + ' bytes'].concat(L);
  }

  function connected(cfg) {
    var c = [];
    cfg.ifOrder.forEach(function (n) {
      var f = cfg.ifs[n];
      if (!f.ip || f.shut || !maskValid(ip2n(f.mask))) return;
      [{ ip: f.ip, mask: f.mask }].concat(f.sec).forEach(function (a) {
        c.push({ net: n2ip(netOf(a.ip, a.mask)), mask: a.mask, len: prefixLen(ip2n(a.mask)), ifn: n });
      });
    });
    return c;
  }

  // 기본 경로 후보(*)와 Gateway of last resort
  //  - 두 방식 공통: ip default-network로 지정한 네트워크로 가는 정적 경로
  //  - Packet Tracer 방식만: 0.0.0.0/0 정적 경로(실제 IOS·Router-PT와 같게 S*, 다음 홉이 게이트웨이,
  //    인터페이스로 지정하면 게이트웨이는 0.0.0.0). IOS 12.2처럼 표의 맨 아래에 둔다.
  //    0.0.0.0/0과 default-network 경로가 함께 있으면 0.0.0.0/0을 게이트웨이로 고른다(미실측).
  //  - 시험 방식은 협회 연습 프로그램이 정적 경로를 표에 어떻게 보이는지 확인하지 못해(2026-11-15 대조 기록
  //    「아직 확인하지 못한 것」) 기존 표시를 유지한다.
  function renderRoute(cfg, icqa) {
    var L = [
      'Codes: C - connected, S - static, I - IGRP, R - RIP, M - mobile, B - BGP',
      '       D - EIGRP, EX - EIGRP external, O - OSPF, IA - OSPF inter area',
      '       N1 - OSPF NSSA external type 1, N2 - OSPF NSSA external type 2',
      '       E1 - OSPF external type 1, E2 - OSPF external type 2, E - EGP',
      '       i - IS-IS, L1 - IS-IS level-1, L2 - IS-IS level-2, ia - IS-IS inter area',
      '       * - candidate default, U - per-user static route, o - ODR',
      '       P - periodic downloaded static route',
      ''
    ];
    var conn = connected(cfg);
    var stat = cfg.routes.filter(function (r) {
      if (cfg.ifs[r.hop]) return !cfg.ifs[r.hop].shut && !!cfg.ifs[r.hop].ip;
      return conn.some(function (c) { return sameNet(c.net, c.mask, r.hop); });
    });
    function isDef(r) { return !icqa && r.net === '0.0.0.0' && r.mask === '0.0.0.0'; }
    function isCand(r) { return cfg.defnets.indexOf(r.net) >= 0 || isDef(r); }
    if (!icqa) stat = stat.filter(function (r) { return !isDef(r); }).concat(stat.filter(isDef));
    var gw = null;
    stat.forEach(function (r) { if (cfg.defnets.indexOf(r.net) >= 0) gw = r; });
    stat.forEach(function (r) { if (isDef(r)) gw = r; });
    var gwHop = gw && (isDef(gw) && cfg.ifs[gw.hop] ? '0.0.0.0' : gw.hop);
    L.push(gw ? 'Gateway of last resort is ' + gwHop + ' to network ' + gw.net : 'Gateway of last resort is not set', '');
    if (icqa) {
      conn.forEach(function (c) { L.push('C    ' + c.net + '/' + c.len + ' is directly connected, ' + c.ifn); });
      stat.forEach(function (r) {
        var tag = isCand(r) ? 'S*   ' : 'S    ';
        L.push(tag + r.net + '/' + prefixLen(ip2n(r.mask)) + (cfg.ifs[r.hop] ? ' is directly connected, ' + r.hop : ' [1/0] via ' + r.hop));
      });
    } else {
      // Packet Tracer 방식(2026-11-28): 실제 IOS 12.2(Router-PT)처럼 목적지 주소 순서로 나열하고,
      // 클래스 경계보다 길게 나눈 네트워크는 「a.b.c.d/n is subnetted, N subnets」 머리 줄 아래에 마스크 없이 들여 쓴다.
      // 같은 주 네트워크에 마스크가 둘 이상이면 「is variably subnetted, N subnets, M masks」와 함께 마스크를 붙인다.
      // 기본 경로(0.0.0.0/0)는 기존처럼 표 맨 아래에 둔다.
      function padr(s, n) { s = String(s); while (s.length < n) s += ' '; return s; }
      function classLen(n) { var a = n >>> 24; return a < 128 ? 8 : (a < 192 ? 16 : 24); }
      var ents = [], defs = [];
      conn.forEach(function (c) { ents.push({ code: 'C', n: ip2n(c.net) >>> 0, len: c.len, tail: ' is directly connected, ' + c.ifn }); });
      stat.forEach(function (r) {
        var e = { code: isCand(r) ? 'S*' : 'S', n: ip2n(r.net) >>> 0, len: prefixLen(ip2n(r.mask)),
          tail: cfg.ifs[r.hop] ? ' is directly connected, ' + r.hop : ' [1/0] via ' + r.hop };
        (isDef(r) ? defs : ents).push(e);
      });
      ents.forEach(function (e) {
        var cl = classLen(e.n);
        e.maj = e.len > cl ? (e.n & ((0xFFFFFFFF << (32 - cl)) >>> 0)) >>> 0 : null;
        e.cl = cl;
      });
      ents.sort(function (a, b) { return (a.n - b.n) || (a.len - b.len); });
      var shown = {};
      ents.forEach(function (e) {
        if (e.maj === null) { L.push(padr(e.code, 5) + n2ip(e.n) + '/' + e.len + e.tail); return; }
        if (shown[e.maj]) return;
        shown[e.maj] = true;
        var sub = ents.filter(function (x) { return x.maj === e.maj; });
        var lens = [];
        sub.forEach(function (x) { if (lens.indexOf(x.len) < 0) lens.push(x.len); });
        if (lens.length === 1) L.push('     ' + n2ip(e.maj) + '/' + lens[0] + ' is subnetted, ' + sub.length + ' subnets');
        else L.push('     ' + n2ip(e.maj) + '/' + e.cl + ' is variably subnetted, ' + sub.length + ' subnets, ' + lens.length + ' masks');
        sub.forEach(function (x) { L.push(padr(x.code, 8) + n2ip(x.n) + (lens.length === 1 ? '' : '/' + x.len) + x.tail); });
      });
      defs.forEach(function (e) { L.push(padr(e.code, 5) + n2ip(e.n) + '/' + e.len + e.tail); });
    }
    L.push('');
    return L;
  }

  function renderBrief(cfg) {
    function pad(s, n) { s = String(s); while (s.length < n) s += ' '; return s; }
    var L = [pad('Interface', 23) + pad('IP-Address', 16) + 'OK? Method Status                Protocol'];
    cfg.ifOrder.forEach(function (n) {
      var f = cfg.ifs[n];
      L.push(pad(n, 23) + pad(f.ip || 'unassigned', 16) + (f.ip ? 'YES manual ' : 'YES unset  ') + (f.shut ? pad('administratively down', 22) + 'down' : pad('up', 22) + 'up'));
    });
    return L;
  }

  function renderInterfaces(cfg, only) {
    var L = [];
    cfg.ifOrder.forEach(function (n) {
      if (only && n !== only) return;
      var f = cfg.ifs[n], serial = n.indexOf('Serial') === 0;
      L.push(n + (f.shut ? ' is administratively down, line protocol is down (disabled)' : ' is up, line protocol is up (connected)'));
      L.push('  Hardware is ' + (serial ? 'HD64570' : 'Lance'));
      if (f.ip) L.push('  Internet address is ' + f.ip + '/' + prefixLen(ip2n(f.mask)));
      L.push('  MTU 1500 bytes, BW ' + (f.bw || (serial ? 1544 : 100000)) + ' Kbit, DLY ' + (serial ? '20000' : '100') + ' usec,');
      if (f.desc) L.push('  Description: ' + f.desc);
      L.push('  (연습용 단순 출력: 통계 줄 생략)');
    });
    return L;
  }

  function renderVersion(st) {
    return [
      '(연습용 단순 출력) 라우터 운영체제 정보',
      st.icqa ? 'IOS Software, Version 15.1' : 'IOS (tm) PT1000 Software, Version 12.2(28)',
      '',
      st.cfg.hostname + ' uptime is 0 minutes',
      '',
      st.cfg.ifOrder.length + ' interfaces, 255K bytes of non-volatile configuration memory.',
      '',
      'Configuration register is 0x2102',
      ''
    ];
  }

  function renderUsers() {
    return [
      '    Line       User       Host(s)              Idle       Location',
      '*  0 con 0                idle                 00:00:00',
      '',
      '  Interface    User               Mode         Idle     Peer Address',
      ''
    ];
  }

  function renderHosts(st) {
    var cfg = st.cfg, L = st.icqa ? ['', '', ''] : [];
    return L.concat([
      'Default Domain is ' + (cfg.domain || 'not set'),
      'Name/address lookup uses ' + (cfg.domainLookup ? 'domain service' : 'static mappings'),
      'Name servers are 255.255.255.255',
      '',
      'Codes: UN - unknown, EX - expired, OK - OK, ?? - revalidate',
      '       temp - temporary, perm - permanent',
      '       NA - Not Applicable None - Not defined',
      '',
      'Host                      Port  Flags      Age Type   Address(es)'
    ]);
  }

  function renderProcesses() {
    return [
      'CPU utilization for five seconds: 0%/0%; one minute: 0%; five minutes: 0%',
      ' PID QTy       PC Runtime (ms)    Invoked   uSecs     Stacks TTY Process',
      '   1 Csp 602F3AF0          0       1627       0  2600/3000   0 Load Meter',
      '   2 Lwe 60C5BE00          4        136      29  5572/6000   0 CEF Scanner',
      '   3 Lst 602D90F8       1676        837    2002  5740/6000   0 Check heaps',
      '(연습용 단순 출력: 일부 줄만 표시)',
      ''
    ];
  }

  /* ---------- 도움말(?)과 Tab 완성 ---------- */
  function helpMap(st) {
    var k = K(st), cfgNo = noKw(st);
    return {
      user: { '': k.user, 'show': k.showUser },
      priv: {
        '': k.priv, 'show': k.show, 'show ip': k.showIp, 'show ip interface': ['brief', '<cr>'],
        'copy': k.copySrc, 'copy running-config': k.copyDst, 'copy startup-config': k.copyDstFromStartup, 'configure': k.configure.concat(['<cr>'])
      },
      config: {
        '': k.config, 'ip': k.configIp, 'ip dhcp': k.ipDhcp, 'interface': k.ifTypes, 'line': k.line, 'snmp-server': k.snmp,
        'snmp-server community': ['WORD'], 'enable': k.enable, 'ip route': ['A.B.C.D'], 'ip default-network': ['A.B.C.D'],
        'hostname': ['WORD'], 'ip domain-name': ['WORD'], 'ip dhcp pool': ['WORD'], 'ip dhcp excluded-address': ['A.B.C.D'],
        'line vty': ['<0-15>'], 'line console': ['<0-0>'], 'no': cfgNo, 'no ip': k.configIp,
        // 연습 프로그램은 cdp ?에 run을 보여 주고 no cdp ?에는 「% Unrecognized command」로 답한다(false)
        'cdp': ['run'], 'no cdp': st.icqa ? false : ['run']
      },
      if: { '': k.iface, 'ip': k.ifaceIp, 'ip address': ['A.B.C.D'], 'no': k.iface, 'no ip': k.ifaceIp, 'description': ['LINE'], 'clock': ['rate'], 'cdp': ['enable'], 'no cdp': ['enable'] },
      line: { '': k.lineCmd, 'password': ['LINE'], 'login': ['<cr>'], 'no': k.lineCmd },
      // 연습 프로그램의 ? 목록에는 default-router가 보이지만 입력하면 거부된다
      dhcp: { '': st.icqa ? ['default-router', 'dns-server', 'exit', 'network', 'no', 'option'] : k.dhcp, 'network': ['A.B.C.D'], 'default-router': ['A.B.C.D'], 'dns-server': ['A.B.C.D'], 'no': k.dhcp }
    };
  }

  function isKwList(list) { return list.some(function (x) { return /^[a-z]/i.test(x) && x !== 'WORD' && x !== 'LINE'; }); }

  function resolve(st, text) {
    if (st.pending) return { error: 'none' };
    var map = helpMap(st)[st.mode], toks = tokenize(text), trailing = text === '' || /\s$/.test(text);
    var words = trailing ? toks : toks.slice(0, -1), partial = trailing ? '' : toks[toks.length - 1].t;
    var path = '', minLen = K(st).minLen;
    for (var i = 0; i < words.length; i++) {
      var list = map[path];
      if (list === false) return { error: 'invalid' };
      if (!list || !isKwList(list) || path === 'interface') return { error: 'deep' };
      var r = matchKw(words[i].t, list.filter(function (x) { return x !== '<cr>'; }), minLen);
      if (r.amb) return { error: 'ambiguous', tok: words[i].t };
      if (!r.ok) return { error: 'invalid' };
      path = path ? path + ' ' + r.ok : r.ok;
    }
    var cur = map[path];
    if (cur === false) return { error: 'invalid' };
    if (!cur) return { error: 'deep' };
    return { path: path, partial: partial, list: cur };
  }

  function help(st, text) {
    var r = resolve(st, text);
    if (r.error === 'ambiguous') return [ERR('% Ambiguous command: "' + (st.icqa ? r.tok : text.trim()) + '"')];
    if (r.error === 'invalid') return [ERR('% Unrecognized command')];
    if (r.error) return [NOTE('(연습기 안내) 이 위치의 도움말은 제공하지 않습니다.')];
    if (r.partial) {
      var m = r.list.filter(function (x) { return x.toLowerCase().indexOf(r.partial.toLowerCase()) === 0; });
      if (!m.length) return [ERR('% Unrecognized command')];
      return [O(m.join('  '))];
    }
    return r.list.map(function (x) { return O('  ' + x); });
  }

  // Tab 완성: 시험 프로그램에서는 되지 않으므로 Packet Tracer 방식에서만 쓴다
  function complete(st, text) {
    if (st.icqa || !text || /\s$/.test(text)) return null;
    var r = resolve(st, text);
    if (r.error || !r.partial || !isKwList(r.list)) return null;
    var m = matchKw(r.partial, r.list.filter(function (x) { return x !== '<cr>' && /^[a-z]/i.test(x) && x !== 'WORD' && x !== 'LINE'; }));
    if (!m.ok) return null;
    return text.slice(0, text.length - r.partial.length) + m.ok + ' ';
  }

  return {
    KW: KW, KQ: KQ, IF_PT: IF_PT, IF_ICQA: IF_ICQA, H: H,
    create: create, exec: exec, prompt: prompt, ctrlZ: ctrlZ, signature: signature,
    help: help, complete: complete, clone: clone,
    renderRun: function (st, cfg) { return renderRun(st, cfg); },
    util: { ip2n: ip2n, n2ip: n2ip, maskValid: maskValid, prefixLen: prefixLen, matchKw: matchKw }
  };
}));
