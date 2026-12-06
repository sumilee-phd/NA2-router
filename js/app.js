/* 라우터 명령 타자 연습: 화면 */
(function () {
  'use strict';
  var E = window.RouterEngine, T = window.RouterTasks;
  var KEY = 'na2_router_typing_v1';
  var EXAM_MIN = 20, POINT = 5.5;

  /* ---------- 저장 ---------- */
  function defaults() {
    return { v: 1, form: 'short', engine: 'icqa', typing: {}, guide: {}, tasks: {}, misses: {}, exams: [], view: 'type', task: 'if-fa0' };
  }
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (s && s.v === 1) { var d = defaults(); for (var k in d) if (!(k in s)) s[k] = d[k]; return s; }
    } catch (e) { /* 저장소를 못 쓰는 환경 */ }
    return defaults();
  }
  var store = load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* 무시 */ } }

  var app = document.getElementById('app');
  var tabs = document.getElementById('tabs');
  var cleanup = null;
  var drill = null;
  var exam = null;

  /* ---------- 도우미 ---------- */
  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      var v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    }
    (kids || []).forEach(function (c) {
      if (c == null || c === false) return;
      n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return n;
  }
  function cur() { return T.byId(store.task) || T.TASKS[0]; }
  function catName(id) { for (var i = 0; i < T.CATS.length; i++) if (T.CATS[i].id === id) return T.CATS[i].name; return id; }
  function catNote(id) { for (var i = 0; i < T.CATS.length; i++) if (T.CATS[i].id === id) return T.CATS[i].note; return ''; }
  function isIcqa() { return store.engine !== 'pt'; }
  function newSt(task) { return E.create({ hostname: task.router, setup: task.setup, icqa: isIcqa() }); }
  function modeName() { return isIcqa() ? '시험 프로그램 방식' : 'Packet Tracer 방식'; }
  function cmdOf(step) { return store.form === 'full' ? step.f : step.s; }
  function linesFor(task, form) {
    var st = newSt(task);
    return task.steps.map(function (s) {
      var p = E.prompt(st), cmd = form === 'full' ? s.f : s.s;
      E.exec(st, cmd);
      return { p: p, t: cmd, enter: !!s.enter, h: s.h };
    });
  }
  function nextTask(id) {
    var i = T.TASKS.findIndex(function (t) { return t.id === id; });
    return T.TASKS[(i + 1) % T.TASKS.length];
  }
  function addMiss(p, t) {
    var key = p + '\t' + t, m = store.misses[key] || { p: p, t: t, n: 0 };
    m.n++; m.at = Date.now();
    store.misses[key] = m;
    save();
  }
  function head(no, title, sub, right) {
    return el('div', { class: 'sec-head' }, [
      el('span', { class: 'no', text: no }), el('h2', { text: title }),
      sub ? el('span', { class: 'sub', text: sub }) : null,
      right ? el('div', { class: 'right' }, right) : null
    ]);
  }
  function qBox(task, label) {
    return el('div', { class: 'tagbox q' }, [
      el('span', { class: 'tag', text: label || '지시문' }),
      el('span', { class: 'meta', text: task.router + ' · ' + catName(task.cat) + ' · ' + task.title }),
      task.q
    ]);
  }
  function tipBox(title, text) {
    return el('div', { class: 'tagbox tip' }, [el('span', { class: 'tag', text: title }), text]);
  }
  function formSeg() {
    function b(v, label) {
      return el('button', {
        type: 'button', 'aria-pressed': store.form === v ? 'true' : 'false', text: label,
        onclick: function () { store.form = v; save(); render(); }
      });
    }
    return el('div', { class: 'seg', role: 'group', 'aria-label': '명령 형식' }, [b('short', '약어'), b('full', '전체 명령')]);
  }
  function flow(on) {
    var names = ['따라 치기', '프롬프트 읽기', '유형 과제', '실전 세트', '오답 노트'];
    return el('ol', { class: 'flow', 'aria-label': '연습 순서' }, names.map(function (n, i) {
      return el('li', { class: i === on ? 'on' : null, text: (i + 1) + ' ' + n });
    }));
  }
  function fmt(ms) {
    var s = Math.max(0, Math.ceil(ms / 1000));
    return ('0' + Math.floor(s / 60)).slice(-2) + ':' + ('0' + (s % 60)).slice(-2);
  }
  function dateStr(t) {
    var d = new Date(t);
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }

  /* ---------- 터미널 ---------- */
  function Term(o) {
    var out = el('div', { class: 'term-out', role: 'log', 'aria-live': 'polite' });
    var pr = el('span', { class: 'term-pr' });
    var inp = el('input', {
      class: 'term-in', type: 'text', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off',
      spellcheck: 'false', enterkeyhint: 'send', 'aria-label': '라우터 명령 입력'
    });
    var root = el('div', { class: 'term' }, [out, el('div', { class: 'term-row' }, [pr, inp])]);
    var hist = [], hi = 0, warned = false;
    root.addEventListener('mouseup', function () {
      if (!String(window.getSelection ? window.getSelection() : '')) inp.focus();
    });
    function setPrompt() { pr.textContent = o.getPrompt(); }
    function scroll() { out.scrollTop = out.scrollHeight; }
    function print(lines) {
      lines.forEach(function (l) {
        out.appendChild(el('div', { class: 'l ' + (l.cls || 'out'), text: l.text === '' ? ' ' : l.text }));
      });
      scroll();
    }
    function echo(text) {
      out.appendChild(el('div', { class: 'l echo' }, [el('span', { class: 'p', text: o.getPrompt() }), text]));
      scroll();
    }
    inp.addEventListener('keydown', function (e) {
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        var v = inp.value;
        echo(v);
        inp.value = '';
        if (v.trim()) hist.push(v);
        hi = hist.length;
        o.onSubmit(v);
        setPrompt();
      } else if (e.key === 'ArrowUp' && hist.length) {
        e.preventDefault(); hi = Math.max(0, hi - 1); inp.value = hist[hi];
      } else if (e.key === 'ArrowDown' && hist.length) {
        e.preventDefault(); hi = Math.min(hist.length, hi + 1); inp.value = hi < hist.length ? hist[hi] : '';
      } else if (e.key === 'Tab') {
        e.preventDefault();
        var r = o.onTab ? o.onTab(inp.value) : null;
        if (r) inp.value = r;
      } else if ((e.key === 'z' || e.key === 'Z') && e.ctrlKey) {
        e.preventDefault();
        echo(inp.value + '^Z');
        inp.value = '';
        if (o.onCtrlZ) o.onCtrlZ();
        setPrompt();
      }
    });
    inp.addEventListener('input', function () {
      var v = inp.value, i = v.indexOf('?');
      if (i >= 0 && o.onHelp) {
        var before = v.slice(0, i);
        echo(before + '?');
        print(o.onHelp(before));
        inp.value = before;
      }
      if (!warned && /[ㄱ-ㅎㅏ-ㅣ가-힣]/.test(inp.value)) {
        warned = true;
        print([{ text: '(연습기 안내) 한글이 입력되었습니다. 한/영 키로 영문 입력으로 바꾸십시오.', cls: 'note' }]);
      }
    });
    setPrompt();
    return { el: root, print: print, setPrompt: setPrompt, focus: function () { inp.focus({ preventScroll: true }); }, input: inp };
  }

  function engineTerm(getSt, intro) {
    var told = {};
    function tell(key, text) { if (told[key]) return; told[key] = true; t.print([{ text: text, cls: 'note' }]); }
    var t = Term({
      getPrompt: function () { return E.prompt(getSt()); },
      onSubmit: function (v) { t.print(E.exec(getSt(), v)); },
      onHelp: function (b) { return E.help(getSt(), b); },
      onTab: function (b) {
        if (getSt().icqa) { tell('tab', '(연습기 안내) 시험 프로그램에서는 Tab 자동 완성이 되지 않습니다. 명령을 끝까지 입력합니다.'); return null; }
        return E.complete(getSt(), b);
      },
      onCtrlZ: function () {
        if (getSt().icqa) { tell('ctrlz', '(연습기 안내) 시험 프로그램에서는 Ctrl+Z가 동작하지 않습니다. end를 입력합니다.'); return; }
        t.print(E.ctrlZ(getSt()));
      }
    });
    if (intro) t.print([{ text: intro, cls: 'note' }]);
    return t;
  }

  function termHelp() {
    if (isIcqa()) {
      return el('p', { class: 'term-help' }, [
        modeName() + ': ', el('kbd', { text: '?' }), ' 다음 키워드 목록 · ', el('kbd', { text: '↑' }), el('kbd', { text: '↓' }),
        ' 이전 명령 · ', el('kbd', { text: 'Tab' }), el('kbd', { text: 'Ctrl+Z' }), ' 시험 프로그램과 같이 동작하지 않음'
      ]);
    }
    return el('p', { class: 'term-help' }, [
      modeName() + ': ', el('kbd', { text: '?' }), ' 다음 키워드 목록 · ', el('kbd', { text: 'Tab' }), ' 자동 완성 · ',
      el('kbd', { text: '↑' }), el('kbd', { text: '↓' }), ' 이전 명령 · ', el('kbd', { text: 'Ctrl+Z' }), ' 특권 모드로'
    ]);
  }

  function engineSeg() {
    function b(v, label) {
      return el('button', {
        type: 'button', 'aria-pressed': store.engine === v ? 'true' : 'false', text: label,
        onclick: function () { store.engine = v; save(); render(); }
      });
    }
    return el('div', { class: 'engine-pick' }, [
      el('span', { class: 'engine-label', text: '명령 해석 기준' }),
      el('div', { class: 'seg', role: 'group', 'aria-label': '명령 해석 기준' }, [b('icqa', '시험 프로그램'), b('pt', 'Packet Tracer')])
    ]);
  }

  /* ---------- 과제 목록 ---------- */
  function markOf(task) {
    if (store.view === 'type') {
      var r = store.typing[task.id + ':' + store.form];
      return r ? r.cpm + '타' : '';
    }
    if (store.view === 'guide') return store.guide[task.id] ? '완료' : '';
    var t = store.tasks[task.id];
    return t ? (t.last ? '통과' : '다시') : '';
  }
  function pickTask(id) { store.task = id; drill = null; save(); render(); }
  function sideList() {
    var box = el('aside', { class: 'side', 'aria-label': '과제 목록' }, [el('h2', { text: '과제 ' + T.TASKS.length + '개' })]);
    T.CATS.forEach(function (c) {
      var g = el('div', { class: 'cat' }, [el('p', { class: 'cat-name', text: c.name })]);
      T.TASKS.filter(function (t) { return t.cat === c.id; }).forEach(function (t) {
        g.appendChild(el('button', {
          type: 'button', class: 'task', 'aria-current': t.id === store.task && !drill ? 'true' : 'false',
          onclick: function () { pickTask(t.id); }
        }, [el('span', { text: t.title }), el('span', { class: 'mark', text: markOf(t) })]));
      });
      box.appendChild(g);
    });
    return box;
  }
  function sideSelect() {
    var s = el('select', { class: 'side-select', 'aria-label': '과제 고르기', onchange: function () { pickTask(s.value); } });
    T.CATS.forEach(function (c) {
      var g = el('optgroup', { label: c.name });
      T.TASKS.filter(function (t) { return t.cat === c.id; }).forEach(function (t) {
        var m = markOf(t);
        g.appendChild(el('option', { value: t.id, text: t.title + (m ? ' (' + m + ')' : ''), selected: t.id === store.task }));
      });
      s.appendChild(g);
    });
    return s;
  }

  /* ---------- 1. 따라 치기 ---------- */
  function viewType(panel) {
    var task = cur();
    var lines = drill ? drill.lines : linesFor(task, store.form);
    panel.appendChild(head('1', '따라 치기', '화면의 명령을 그대로 입력합니다', drill ? null : [formSeg()]));
    panel.appendChild(flow(0));
    if (drill) {
      panel.appendChild(el('div', { class: 'tagbox q' }, [
        el('span', { class: 'tag', text: '오답 노트' }),
        '자주 틀린 줄 ' + lines.length + '개를 다시 입력합니다. 한 번에 맞힌 줄은 오답 노트 횟수가 하나씩 줄어듭니다. ',
        el('button', { type: 'button', class: 'btn small', text: '과제 목록으로', onclick: function () { drill = null; render(); } })
      ]));
    } else {
      panel.appendChild(qBox(task));
    }

    var idx = 0, typed = '', t0 = null, keys = 0, wrong = 0, badLines = 0, doneChars = 0, finished = false, firstTry = true;
    var lis = lines.map(function () { return el('li'); });
    var list = el('ol', { class: 'lines', 'aria-label': '입력할 명령' }, lis);
    var inp = el('input', {
      class: 'type-in', type: 'text', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false',
      enterkeyhint: 'next', placeholder: '여기에 입력하고 Enter', 'aria-label': '명령 입력'
    });
    var statBox = el('div', { class: 'stats', 'aria-live': 'off' });
    var resBox = el('div');
    var imeNote = el('p', { class: 'muted', hidden: true, text: '한글이 입력되고 있습니다. 한/영 키로 영문 입력으로 바꾸십시오.' });
    list.addEventListener('click', function () { inp.focus(); });

    function draw(i) {
      var li = lis[i], L = lines[i];
      li.innerHTML = '';
      li.className = i < idx ? 'done' : (i === idx && !finished ? 'cur' : '');
      li.appendChild(el('span', { class: 'pr', text: L.p }));
      var tg = el('span', { class: 'tg' });
      if (L.enter) {
        tg.appendChild(el('span', { class: 'enter', text: 'Enter' }));
        if (i === idx && typed) tg.appendChild(el('span', { class: 'c-bad', text: ' ' + typed }));
      } else if (i === idx && !finished) {
        var n = Math.max(L.t.length, typed.length);
        for (var k = 0; k < n; k++) {
          var cls = k < typed.length ? (typed[k] === L.t[k] ? 'c-ok' : 'c-bad') : 'c-todo';
          if (k === typed.length) cls += ' c-cur';
          var ch = k < L.t.length ? L.t[k] : typed[k];
          tg.appendChild(el('span', { class: cls, text: ch === ' ' && cls.indexOf('c-bad') === 0 ? '·' : ch }));
        }
        if (typed.length >= L.t.length) tg.appendChild(el('span', { class: 'c-cur', text: ' ' }));
      } else {
        tg.textContent = L.t;
      }
      li.appendChild(tg);
      if (i < idx) li.appendChild(el('span', { class: 'done-mark', text: '완료' }));
    }
    function stats() {
      var L = lines[idx], good = 0;
      if (L && !L.enter) for (var k = 0; k < typed.length && typed[k] === L.t[k]; k++) good++;
      var min = t0 ? (Date.now() - t0) / 60000 : 0;
      var cpm = min > 0.02 ? Math.round((doneChars + good) / min) : 0;
      var acc = keys ? Math.round((keys - wrong) / keys * 100) : 100;
      statBox.innerHTML = '';
      [['타수', cpm, '타/분'], ['정확도', acc, '%'], ['진행', Math.min(idx, lines.length) + '/' + lines.length, ''], ['틀린 줄', badLines, '']].forEach(function (x) {
        statBox.appendChild(el('span', null, [x[0] + ' ', el('b', { text: String(x[1]) }), x[2]]));
      });
      return { cpm: cpm, acc: acc };
    }
    function finish() {
      finished = true;
      clearInterval(timer);
      var r = stats();
      lis.forEach(function (_, i) { draw(i); });
      inp.disabled = true;
      if (!drill) {
        var key = task.id + ':' + store.form, prev = store.typing[key];
        store.typing[key] = {
          cpm: prev ? Math.max(prev.cpm, r.cpm) : r.cpm,
          acc: prev && prev.cpm > r.cpm ? prev.acc : r.acc,
          n: (prev ? prev.n : 0) + 1, at: Date.now()
        };
        save();
      }
      resBox.appendChild(el('div', { class: 'result' + (badLines ? ' bad' : '') }, [
        el('h3', { text: '완료 · 타수 ' + r.cpm + '타/분 · 정확도 ' + r.acc + '% · 틀린 줄 ' + badLines }),
        el('p', { class: 'muted', text: badLines ? '틀린 줄은 오답 노트에 쌓였습니다. 한 번 더 치거나 다음 단계로 넘어가십시오.' : '모든 줄을 한 번에 맞혔습니다. 다음은 프롬프트만 보고 명령을 떠올리는 단계입니다.' }),
        el('div', { class: 'btns' }, [
          el('button', { type: 'button', class: 'btn pri', text: '다시 치기', onclick: render }),
          drill ? null : el('button', { type: 'button', class: 'btn', text: '다음 과제', onclick: function () { pickTask(nextTask(task.id).id); } }),
          drill ? null : el('button', { type: 'button', class: 'btn', text: '2 프롬프트 읽기로', onclick: function () { go('guide'); } })
        ])
      ]));
      sideRefresh();
    }
    inp.addEventListener('input', function () {
      if (finished) return;
      var v = inp.value, L = lines[idx];
      imeNote.hidden = !/[ㄱ-ㅎㅏ-ㅣ가-힣]/.test(v);
      if (!t0) t0 = Date.now();
      if (v.length > typed.length) {
        for (var k = typed.length; k < v.length; k++) { keys++; if (L.enter || v[k] !== L.t[k]) wrong++; }
      }
      typed = v;
      draw(idx);
      stats();
    });
    inp.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return;
      e.preventDefault();
      if (finished) return;
      var L = lines[idx];
      if (!t0) t0 = Date.now();
      keys++;
      if (typed === L.t) {
        if (drill && firstTry) {
          var key = L.p + '\t' + L.t, m = store.misses[key];
          if (m) { m.n--; if (m.n <= 0) delete store.misses[key]; save(); }
        }
        doneChars += L.t.length + 1;
        idx++; typed = ''; inp.value = ''; firstTry = true;
        draw(idx - 1);
        if (idx >= lines.length) { stats(); finish(); return; }
        draw(idx);
        lis[idx].scrollIntoView({ block: 'nearest' });
      } else {
        wrong++;
        if (firstTry) { badLines++; addMiss(L.p, L.t); }
        firstTry = false;
        inp.classList.remove('shake'); void inp.offsetWidth; inp.classList.add('shake');
      }
      stats();
    });

    lis.forEach(function (_, i) { draw(i); });
    panel.appendChild(list);
    panel.appendChild(inp);
    panel.appendChild(imeNote);
    panel.appendChild(statBox);
    panel.appendChild(resBox);
    panel.appendChild(tipBox('입력 규칙', '대소문자와 띄어쓰기까지 화면과 같아야 합니다. Enter라고 적힌 줄에서는 아무것도 입력하지 않고 Enter만 누릅니다. 약어와 전체 명령 둘 다 손에 익혀 두십시오.'));
    if (!drill) panel.appendChild(tipBox('이 유형', catNote(task.cat)));
    stats();
    var timer = setInterval(function () { if (t0 && !finished) stats(); }, 500);
    cleanup = function () { clearInterval(timer); };
    inp.focus({ preventScroll: true });
  }

  /* ---------- 2. 프롬프트 읽기 ---------- */
  function viewGuide(panel) {
    var task = cur();
    var stE = newSt(task), sigs = [E.signature(stE)], prompts = [E.prompt(stE)];
    task.steps.forEach(function (s) { E.exec(stE, s.s); sigs.push(E.signature(stE)); prompts.push(E.prompt(stE)); });
    var st = newSt(task), step = 0, mistakes = 0, shown = {}, typedOk = [];

    panel.appendChild(head('2', '프롬프트 읽기', '프롬프트와 안내를 보고 다음 명령을 떠올립니다', [engineSeg()]));
    panel.appendChild(flow(1));
    panel.appendChild(qBox(task));
    var list = el('ol', { class: 'steps', 'aria-label': '단계' });
    var res = el('div');
    var term = Term({
      getPrompt: function () { return E.prompt(st); },
      onSubmit: submit,
      onHelp: function (b) { return E.help(st, b); },
      onTab: function (b) { return E.complete(st, b); },
      onCtrlZ: function () { term.print([{ text: '(연습기 안내) 이 단계에서는 Ctrl+Z 대신 안내된 명령을 입력합니다.', cls: 'note' }]); }
    });
    term.print([{ text: '(연습기 안내) 위 단계 안내를 보고 명령을 입력합니다. 약어와 전체 명령 모두 맞습니다.', cls: 'note' }]);

    function drawSteps() {
      list.innerHTML = '';
      task.steps.forEach(function (s, i) {
        var li;
        if (i < step) li = el('li', { class: 'done' }, [el('code', { text: s.enter ? '(Enter)' : typedOk[i] })]);
        else if (i === step) {
          li = el('li', { class: 'cur' }, [s.h, ' ',
            el('button', { type: 'button', class: 'btn small', text: shown[i] ? '답 가리기' : '답 보기', onclick: function () { shown[i] = !shown[i]; drawSteps(); } }),
            shown[i] ? el('span', { class: 'ans', text: s.enter ? 'Enter만 누름' : '약어 ' + s.s + '  ·  전체 ' + s.f }) : null]);
        } else li = el('li', { class: 'todo', text: '다음 단계' });
        list.appendChild(li);
      });
    }
    function submit(line) {
      if (step >= task.steps.length) { term.print([{ text: '(연습기 안내) 과제를 마쳤습니다. 처음부터를 누르면 다시 합니다.', cls: 'note' }]); return; }
      if (!line.trim() && !st.pending && !task.steps[step].enter) return;
      var sim = E.clone(st), out = E.exec(sim, line);
      var err = out.some(function (o) { return o.cls === 'err'; });
      if (!err && E.signature(sim) === sigs[step + 1]) {
        st = sim; term.print(out); typedOk[step] = line.trim(); step++;
        drawSteps();
        if (step === task.steps.length) done();
        return;
      }
      mistakes++;
      addMiss(prompts[step], cmdOf(task.steps[step]));
      if (err) term.print(out);
      else {
        term.print(out.map(function (o) { return { text: o.text, cls: 'sys' }; }));
        term.print([{ text: '(연습기 안내) 명령은 실행되지만 이 단계의 목표와 다릅니다. 안내를 다시 읽고 입력하십시오. 설정은 되돌렸습니다.', cls: 'note' }]);
      }
    }
    function done() {
      store.guide[task.id] = { at: Date.now(), mistakes: mistakes };
      save();
      res.appendChild(el('div', { class: 'result' + (mistakes ? ' bad' : '') }, [
        el('h3', { text: '단계 ' + task.steps.length + '개 완료 · 틀린 입력 ' + mistakes + '회' }),
        el('p', { class: 'muted', text: mistakes ? '틀린 단계는 오답 노트에 쌓였습니다.' : '안내만 보고 모든 단계를 맞혔습니다. 다음은 지시문만 보고 처음부터 입력하는 단계입니다.' }),
        el('div', { class: 'btns' }, [
          el('button', { type: 'button', class: 'btn pri', text: '3 유형 과제로', onclick: function () { go('task'); } }),
          el('button', { type: 'button', class: 'btn', text: '다음 과제', onclick: function () { pickTask(nextTask(task.id).id); } }),
          el('button', { type: 'button', class: 'btn', text: '처음부터', onclick: render })
        ])
      ]));
      sideRefresh();
    }
    drawSteps();
    panel.appendChild(list);
    panel.appendChild(term.el);
    panel.appendChild(termHelp());
    panel.appendChild(el('div', { class: 'btns' }, [el('button', { type: 'button', class: 'btn', text: '처음부터', onclick: render })]));
    panel.appendChild(res);
    term.focus();
  }

  /* ---------- 3. 유형 과제 ---------- */
  function gradeTable(g) {
    var tb = el('tbody');
    g.items.forEach(function (it) {
      tb.appendChild(el('tr', null, [
        el('td', { text: it.label }),
        el('td', { class: 'c' }, [el('span', { class: 'chip ' + (it.run ? 'ok' : 'no'), text: it.run ? '맞음' : '아님' })]),
        el('td', { class: 'c' }, [el('span', { class: 'chip ' + (it.saved ? 'ok' : 'no'), text: it.saved ? '맞음' : '아님' })])
      ]));
    });
    return el('div', { class: 'table-wrap' }, [el('table', { class: 'grid' }, [
      el('thead', null, [el('tr', null, [el('th', { text: '채점 항목' }), el('th', { text: '실행 중인 설정' }), el('th', { text: '저장된 설정' })])]), tb
    ])]);
  }
  function answerTable(task) {
    var tb = el('tbody');
    task.steps.forEach(function (s, i) {
      tb.appendChild(el('tr', null, [
        el('td', { class: 'c', text: String(i + 1) }),
        el('td', null, [el('code', { text: s.enter ? '(Enter)' : s.s })]),
        el('td', null, [el('code', { text: s.enter ? '(Enter)' : s.f })]),
        el('td', { text: s.h })
      ]));
    });
    return el('div', { class: 'table-wrap' }, [el('table', { class: 'grid' }, [
      el('thead', null, [el('tr', null, [el('th', { text: '단계' }), el('th', { text: '약어' }), el('th', { text: '전체 명령' }), el('th', { text: '설명' })])]), tb
    ])]);
  }
  function viewTask(panel) {
    var task = cur(), st = newSt(task);
    panel.appendChild(head('3', '유형 과제', '지시문만 보고 처음부터 저장까지 입력합니다', [engineSeg()]));
    panel.appendChild(flow(2));
    panel.appendChild(qBox(task, '문제'));
    var term = engineTerm(function () { return st; }, '(연습기 안내) ' + task.router + ' 콘솔입니다. 명령을 입력하고 Enter를 누릅니다.');
    var res = el('div'), ans = el('div', { hidden: true });
    ans.appendChild(answerTable(task));
    function grade() {
      var g = T.grade(task, st), prev = store.tasks[task.id] || { tries: 0, passes: 0 };
      store.tasks[task.id] = { tries: prev.tries + 1, passes: prev.passes + (g.pass ? 1 : 0), last: g.pass, at: Date.now() };
      if (!g.pass) {
        var lines = linesFor(task, store.form);
        task.keySteps.forEach(function (s) { var i = task.steps.indexOf(s); addMiss(lines[i].p, lines[i].t); });
      }
      save();
      res.innerHTML = '';
      res.appendChild(el('div', { class: 'result' + (g.pass ? '' : ' bad') }, [
        el('h3', { text: g.pass ? '통과 · ' + POINT + '점(수업용 채점)' : '아직 통과하지 못했습니다' }),
        el('p', { class: 'muted', text: g.pass ? '저장된 설정까지 모든 항목이 맞습니다.' : '「아님」인 항목을 고친 뒤 다시 저장하고 채점하십시오. 저장된 설정이 채점 기준입니다.' })
      ]));
      res.appendChild(gradeTable(g));
      sideRefresh();
    }
    panel.appendChild(term.el);
    panel.appendChild(termHelp());
    panel.appendChild(el('div', { class: 'btns' }, [
      el('button', { type: 'button', class: 'btn pri', text: '채점하기', onclick: grade }),
      el('button', { type: 'button', class: 'btn', text: '처음부터', onclick: render }),
      el('button', {
        type: 'button', class: 'btn', text: '모범 답안 보기',
        onclick: function (e) { ans.hidden = !ans.hidden; e.target.textContent = ans.hidden ? '모범 답안 보기' : '모범 답안 가리기'; }
      })
    ]));
    panel.appendChild(res);
    panel.appendChild(ans);
    panel.appendChild(tipBox('이 유형', catNote(task.cat)));
    term.focus();
  }

  /* ---------- 4. 실전 세트 ---------- */
  function startExam() {
    var tasks = T.pickExam();
    exam = { tasks: tasks, sts: tasks.map(newSt), terms: [], cur: 0, end: Date.now() + EXAM_MIN * 60000, result: null };
    exam.terms = tasks.map(function (t, i) {
      return engineTerm(function () { return exam.sts[i]; }, '(연습기 안내) ' + (16 + i) + '번 ' + t.router + ' 콘솔입니다.');
    });
    exam.timer = setInterval(tickExam, 500);
    render();
  }
  function submitExam() {
    if (!exam || exam.result) return;
    clearInterval(exam.timer);
    var res = exam.tasks.map(function (t, i) { return T.grade(t, exam.sts[i]); });
    var score = res.reduce(function (a, g) { return a + (g.pass ? POINT : 0); }, 0);
    exam.result = { res: res, score: score, used: EXAM_MIN * 60000 - Math.max(0, exam.end - Date.now()) };
    exam.tasks.forEach(function (t, i) {
      if (res[i].pass) return;
      var lines = linesFor(t, store.form);
      t.keySteps.forEach(function (s) { var k = t.steps.indexOf(s); addMiss(lines[k].p, lines[k].t); });
    });
    store.exams.unshift({ at: Date.now(), score: score, ids: exam.tasks.map(function (t) { return t.id; }), pass: res.map(function (g) { return g.pass; }), used: exam.result.used });
    store.exams = store.exams.slice(0, 20);
    save();
    if (store.view === 'exam') render();
  }
  function tickExam() {
    if (!exam || exam.result) return;
    var left = exam.end - Date.now();
    var tEl = document.getElementById('exam-timer');
    if (tEl) { tEl.textContent = fmt(left); tEl.className = 'timer' + (left < 3 * 60000 ? ' low' : ''); }
    if (left <= 0) submitExam();
  }
  function viewExam(panel) {
    panel.appendChild(head('4', '실전 세트', '3문항 · ' + EXAM_MIN + '분 · 16.5점', exam ? null : [engineSeg()]));
    panel.appendChild(flow(3));
    if (!exam) {
      panel.appendChild(tipBox('진행 방식', '16번은 show 확인 후 저장, 17·18번은 서로 다른 유형의 설정 문항입니다. 문항마다 라우터가 따로 있습니다. 20분 안에 세 문항 모두 저장까지 마치고 답안을 제출합니다. 문항당 ' + POINT + '점이며 채점은 이 연습기의 기준입니다.'));
      panel.appendChild(el('div', { class: 'btns' }, [el('button', { type: 'button', class: 'btn pri', text: '시작하기', onclick: startExam })]));
      panel.appendChild(examHistory());
      return;
    }
    if (exam.result) {
      var r = exam.result;
      panel.appendChild(el('div', { class: 'result' + (r.score === 3 * POINT ? '' : ' bad') }, [
        el('p', { class: 'score', text: r.score + ' / ' + (3 * POINT) + '점' }),
        el('p', { class: 'muted', text: '걸린 시간 ' + fmt(r.used) + ' · 통과하지 못한 문항의 주요 줄은 오답 노트에 쌓였습니다.' })
      ]));
      exam.tasks.forEach(function (t, i) {
        panel.appendChild(el('div', { class: 'tagbox q' }, [
          el('span', { class: 'tag', text: (16 + i) + '번 · ' + (r.res[i].pass ? POINT + '점' : '0점') }),
          el('span', { class: 'meta', text: t.router + ' · ' + catName(t.cat) }), t.q
        ]));
        panel.appendChild(gradeTable(r.res[i]));
      });
      var failed = exam.tasks.filter(function (t, i) { return !r.res[i].pass; });
      panel.appendChild(el('div', { class: 'btns' }, [
        el('button', { type: 'button', class: 'btn pri', text: '새 세트로 다시', onclick: function () { exam = null; startExam(); } }),
        failed.length ? el('button', { type: 'button', class: 'btn', text: '틀린 문항을 유형 과제로', onclick: function () { store.task = failed[0].id; exam = null; go('task'); } }) : null,
        el('button', { type: 'button', class: 'btn', text: '기록 보기', onclick: function () { exam = null; render(); } })
      ]));
      return;
    }
    var bar = el('div', { class: 'exam-bar' });
    exam.tasks.forEach(function (t, i) {
      bar.appendChild(el('button', {
        type: 'button', class: 'qtab', 'aria-current': exam.cur === i ? 'true' : 'false',
        text: (16 + i) + '번 · ' + t.router, onclick: function () { exam.cur = i; render(); }
      }));
    });
    bar.appendChild(el('span', { id: 'exam-timer', class: 'timer', 'aria-label': '남은 시간', text: fmt(exam.end - Date.now()) }));
    panel.appendChild(bar);
    var t = exam.tasks[exam.cur];
    panel.appendChild(el('div', { class: 'tagbox q' }, [el('span', { class: 'tag', text: (16 + exam.cur) + '번' }), el('span', { class: 'meta', text: t.router }), t.q]));
    panel.appendChild(exam.terms[exam.cur].el);
    panel.appendChild(termHelp());
    panel.appendChild(el('div', { class: 'btns' }, [
      el('button', {
        type: 'button', class: 'btn pri', text: '답안 제출',
        onclick: function () { if (window.confirm('세 문항의 답안을 제출할까요? 제출하면 고칠 수 없습니다.')) submitExam(); }
      }),
      exam.cur < 2 ? el('button', { type: 'button', class: 'btn', text: '다음 문항', onclick: function () { exam.cur++; render(); } }) : null
    ]));
    tickExam();
    exam.terms[exam.cur].focus();
  }
  function examHistory() {
    if (!store.exams.length) return el('div', { class: 'empty', text: '아직 실전 세트 기록이 없습니다.' });
    var tb = el('tbody');
    store.exams.slice(0, 10).forEach(function (x) {
      tb.appendChild(el('tr', null, [
        el('td', { text: dateStr(x.at) }),
        el('td', { class: 'c', text: x.score + '점' }),
        el('td', { text: x.ids.map(function (id, i) { var t = T.byId(id); return (16 + i) + '번 ' + (t ? t.title : id) + (x.pass[i] ? '' : '(틀림)'); }).join(' · ') }),
        el('td', { class: 'c', text: fmt(x.used) })
      ]));
    });
    return el('div', null, [el('h3', { text: '최근 기록' }), el('div', { class: 'table-wrap' }, [el('table', { class: 'grid' }, [
      el('thead', null, [el('tr', null, [el('th', { text: '날짜' }), el('th', { text: '점수' }), el('th', { text: '문항' }), el('th', { text: '시간' })])]), tb
    ])])]);
  }

  /* ---------- 5. 오답 노트 ---------- */
  function viewNotes(panel) {
    panel.appendChild(head('5', '오답 노트', '틀린 줄과 과제를 모아 다시 연습합니다'));
    panel.appendChild(flow(4));
    var misses = Object.keys(store.misses).map(function (k) { return store.misses[k]; })
      .sort(function (a, b) { return b.n - a.n || b.at - a.at; });
    panel.appendChild(el('h3', { text: '자주 틀린 줄' }));
    if (!misses.length) panel.appendChild(el('div', { class: 'empty', text: '아직 틀린 줄이 없습니다. 따라 치기와 과제에서 틀린 줄이 여기에 쌓입니다.' }));
    else {
      var tb = el('tbody');
      misses.slice(0, 30).forEach(function (m) {
        tb.appendChild(el('tr', null, [
          el('td', { class: 'c', text: m.n + '회' }),
          el('td', null, [el('code', { text: m.p })]),
          el('td', null, [el('code', { text: m.t === '' ? '(Enter)' : m.t })])
        ]));
      });
      panel.appendChild(el('div', { class: 'btns' }, [
        el('button', {
          type: 'button', class: 'btn pri', text: '많이 틀린 줄 ' + Math.min(12, misses.length) + '개 따라 치기',
          onclick: function () {
            drill = { lines: misses.slice(0, 12).map(function (m) { return { p: m.p, t: m.t, enter: m.t === '' }; }) };
            go('type');
          }
        })
      ]));
      panel.appendChild(el('div', { class: 'table-wrap' }, [el('table', { class: 'grid' }, [
        el('thead', null, [el('tr', null, [el('th', { text: '횟수' }), el('th', { text: '프롬프트' }), el('th', { text: '입력할 명령' })])]), tb
      ])]));
    }

    panel.appendChild(el('h3', { text: '다시 풀 과제' }));
    var again = T.TASKS.filter(function (t) { return store.tasks[t.id] && !store.tasks[t.id].last; });
    if (!again.length) panel.appendChild(el('div', { class: 'empty', text: '마지막 채점에서 통과하지 못한 과제가 없습니다.' }));
    else panel.appendChild(el('div', { class: 'btns' }, again.map(function (t) {
      return el('button', { type: 'button', class: 'btn', text: t.title + ' · ' + t.router, onclick: function () { store.task = t.id; go('task'); } });
    })));

    panel.appendChild(examHistory());

    var keys = Object.keys(store.typing);
    if (keys.length) {
      var tb2 = el('tbody');
      keys.sort().forEach(function (k) {
        var p = k.split(':'), t = T.byId(p[0]), r = store.typing[k];
        tb2.appendChild(el('tr', null, [
          el('td', { text: t ? t.title : p[0] }), el('td', { class: 'c', text: p[1] === 'full' ? '전체' : '약어' }),
          el('td', { class: 'c', text: r.cpm + '타/분' }), el('td', { class: 'c', text: r.acc + '%' }), el('td', { class: 'c', text: r.n + '회' })
        ]));
      });
      panel.appendChild(el('h3', { text: '따라 치기 최고 기록' }));
      panel.appendChild(el('div', { class: 'table-wrap' }, [el('table', { class: 'grid' }, [
        el('thead', null, [el('tr', null, [el('th', { text: '과제' }), el('th', { text: '형식' }), el('th', { text: '최고 타수' }), el('th', { text: '정확도' }), el('th', { text: '횟수' })])]), tb2
      ])]));
    }
    panel.appendChild(el('div', { class: 'btns' }, [el('button', {
      type: 'button', class: 'btn', text: '기록 모두 지우기',
      onclick: function () {
        if (!window.confirm('이 브라우저에 저장된 연습 기록을 모두 지울까요? 되돌릴 수 없습니다.')) return;
        var keepForm = store.form;
        store = defaults(); store.form = keepForm; store.view = 'notes';
        save(); render();
      }
    })]));
    panel.appendChild(el('p', { class: 'muted', text: '기록은 이 기기의 브라우저에만 저장됩니다. 다른 기기나 다른 브라우저에서는 보이지 않습니다.' }));
  }

  /* ---------- 명령 카드 ---------- */
  var CARDS = [
    {
      t: '공통 순서', pre: ['Router1>enable', 'Router1#configure terminal', 'Router1(config)#(설정 명령)', 'Router1(config)#end', 'Router1#copy running-config startup-config', 'Destination filename [startup-config]? (Enter)', 'Building configuration...[OK]'],
      notes: ['약어: en → conf t → … → end → copy r s → Enter', '저장 명령은 copy running-config startup-config 또는 copy r s 두 가지만 씁니다(협회 안내문). wr·write는 시험 프로그램에서 거부됩니다.', '[OK]가 보여야 저장된 것입니다. 잘못 입력했으면 맞는 명령을 다시 입력하고 저장합니다.']
    },
    {
      t: '16번 show 확인 후 저장', pre: ['Router1>en', 'Router1#show ip route', 'Router1#copy r s', 'Destination filename [startup-config]? (Enter)'],
      table: [['라우팅 테이블', 'show ip route', 'sh ip ro'], ['버전·하드웨어', 'show version', 'sh ver'], ['접속 사용자', 'show users', 'sh us'], ['호스트·도메인', 'show hosts', 'sh ho'], ['인터페이스 상태', 'show interfaces', 'sh int'], ['CPU·프로세스', 'show processes', 'sh proc']],
      notes: ['확인만 하는 문제도 마지막에 저장합니다.', '시험 프로그램에서 sh h · sh pro · sh s · sh i는 ^ 오류가 납니다.', 'show interfaces 뒤에 인터페이스 이름을 붙이면 시험 프로그램에서 오류가 납니다.']
    },
    {
      t: '모드 전환', pre: ['Router2>enable', 'Router2#copy r s', 'Destination filename [startup-config]? (Enter)'],
      notes: ['사용자 모드(>)에서 관리자 모드(#)로 들어가는 문제도 마지막에 저장합니다.']
    },
    {
      t: '인터페이스 주소·활성화', pre: ['Router1(config)#interface FastEthernet0/0', 'Router1(config-if)#ip address 192.168.50.1 255.255.255.0', 'Router1(config-if)#no shutdown'],
      notes: ['약어: int fa0/0 · ip add 주소 마스크 · no sh (ip a는 오류)', '지시문의 「활성화」 = no shutdown', '/24처럼 접두어로 주어지면 255.255.255.0으로 바꿔 입력합니다. 접두어 그대로 쓰면 오류가 납니다.', '시험 프로그램의 인터페이스는 FastEthernet0/0, FastEthernet1/0, Serial2/0, Serial3/0입니다(int s2/0).']
    },
    {
      t: '두 번째 주소(secondary)', pre: ['Router2(config-if)#ip address 10.20.1.1 255.255.255.0', 'Router2(config-if)#ip address 10.20.2.1 255.255.255.0 secondary'],
      notes: ['secondary를 빠뜨리면 첫 번째 주소를 덮어씁니다. sec로 줄여도 됩니다.', 'Packet Tracer의 Router-PT(IOS 12.2)는 secondary를 받지 않습니다. 시험 프로그램은 받습니다.']
    },
    {
      t: '정적 라우팅', pre: ['Router2(config)#ip route 192.168.70.0 255.255.255.0 10.10.10.2'],
      notes: ['순서: 목적지 네트워크 → 마스크 → 다음 홉', '「0.0.0.0 사용 금지」 지시가 있으면 기본 경로를 넣지 않습니다.', '시험 프로그램은 목적지·마스크가 맞지 않아도 오류를 내지 않습니다. 입력한 숫자를 직접 확인합니다.']
    },
    {
      t: '기본 네트워크', pre: ['Router1(config)#ip default-network 210.100.50.0'],
      notes: ['마스크 없이 네트워크 주소만 씁니다.', '시험 프로그램은 ip d·ip de·ip def·ip default를 「% Unrecognized command」로 거부합니다. default-network까지 씁니다.']
    },
    {
      t: 'DHCP 풀', pre: ['Router1(config)#ip dhcp excluded-address 192.168.40.1 192.168.40.20', 'Router1(config)#ip dhcp pool OFFICE', 'Router1(dhcp-config)#network 192.168.40.0 255.255.255.0', 'Router1(dhcp-config)#dns-server 168.126.63.1'],
      notes: ['제외 주소는 풀 안이 아니라 전역 설정 모드에서 입력합니다.', '풀 이름은 지시문의 대소문자 그대로 씁니다.', '협회 연습 프로그램은 default-router를 ? 목록에 보여 주지만 입력하면 「% Unrecognized command」로 거부합니다(2026-11-15 확인).', 'network를 다시 입력하면 시험 프로그램에서는 줄이 하나 더 생깁니다. 처음부터 맞게 입력합니다.']
    },
    {
      t: '비밀번호', pre: ['Router3(config)#line vty 0 4', 'Router3(config-line)#password ICQA', 'Router3(config-line)#login', 'Router3(config)#line console 0'],
      notes: ['비밀번호는 대소문자를 구분합니다. 지시대로 대문자로 씁니다.', '시험 프로그램에서는 pas·pa·p 모두 password, lo는 login으로 받습니다.']
    },
    {
      t: '기타 설정', pre: ['Router1(config-if)#description TO-BRANCH', 'Router2(config)#snmp-server community netmon ro', 'Router3(config)#ip domain-name lab.local', 'Router1(config)#hostname BRANCH1', 'Router1(config)#no cdp run'],
      notes: ['description은 인터페이스 설정 모드에서 입력합니다(d는 duplex와 겹침).', 'hostname을 바꾸면 프롬프트 이름이 바로 바뀝니다.', 'no cdp run은 장비 전체의 CDP를 끕니다. 전역 설정 모드에서 입력하고, 받아도 메시지가 나오지 않습니다. show running-config에 no cdp run 줄이 생겼는지 확인합니다.', '실제 IOS는 인터페이스 하나만 끌 때 그 인터페이스의 설정 모드에서 no cdp enable을 씁니다. 협회 연습 프로그램은 이 입력을 ^ 오류로 거부합니다(2026-12-07 확인).']
    },
    {
      t: '시험 프로그램에서 받지 않는 입력', head: ['입력', '결과', '이렇게 입력'],
      table: [['wr, write memory', '% Unrecognized command', 'copy r s'], ['설정 모드의 en', '% Ambiguous command: "en"', 'end'], ['co r s', '% Ambiguous command: "co"', 'copy r s'], ['i fa0/0', '% Ambiguous command: "i"', 'int fa0/0'], ['sh h · sh pro · sh s · sh i', '^ 오류', 'sh ho · sh proc · sh st · sh int'], ['ip a 주소 마스크', '^ 오류', 'ip add'], ['d (인터페이스 모드)', '% Ambiguous command: "d"', 'des'], ['c run (전역 설정 모드)', '% Ambiguous command: "c"', 'cdp run'], ['no cdp enable (인터페이스 모드)', '^ 오류', '(전역 설정 모드의 no cdp run만 받음)'], ['인터페이스 모드에서 no cdp run', '^ 오류', 'exit 후 no cdp run'], ['n (DHCP 모드)', '% Ambiguous command: "n"', 'net'], ['ip def 네트워크', '% Unrecognized command', 'ip default-network'], ['default-router', '% Unrecognized command', '(문제에 나오면 감독관 안내 확인)'], ['do sh run', '% Unrecognized command', 'end 후 sh run'], ['int g0/0 · int s0/0/0', '^ 오류', 'int fa0/0 · int s2/0']],
      notes: ['협회 실기 연습 프로그램에 직접 입력해 확인한 결과입니다(2026-11-15, CDP는 2026-12-07). 실제 시험 프로그램이 같은지는 확인하지 못했습니다.']
    },
    {
      t: '오류 문구 읽기', head: ['문구', '뜻'],
      table: [['% Unrecognized command', '첫 단어를 모름(오타 또는 시험 프로그램에 없는 명령)'], ["% Invalid input detected at '^' marker.", '^ 표시 아래 글자부터 틀림'], ['% Incomplete command.', '뒤에 값이 더 필요함'], ['% Ambiguous command: "…"', '약어가 짧아 여러 키워드와 겹침'], ['%Invalid interface type and number', '없는 인터페이스 번호'], ['%Error copying nvram:… (Invalid argument)', '저장 파일 이름 물음에 다른 글자를 넣음']],
      notes: ['시험 프로그램은 잘못된 마스크(255.0.255.0 등)를 넣어도 오류를 내지 않습니다. 숫자는 입력 전에 확인합니다.']
    },
    {
      t: '입력 도움 기능', notes: ['? : 다음에 올 수 있는 키워드 목록(시험 프로그램에서도 됨)', '↑ ↓ : 이전 명령 다시 불러오기(시험 프로그램에서도 됨)', 'Tab 자동 완성, Ctrl+Z : 시험 프로그램에서는 되지 않습니다. 연습기의 Packet Tracer 방식에서만 됩니다.']
    }
  ];
  function viewCard(panel) {
    panel.appendChild(head('카드', '명령 카드', '유형별 명령과 주의할 점'));
    var grid = el('div', { class: 'cards' });
    CARDS.forEach(function (c) {
      var body = el('div', { class: 'body' });
      if (c.pre) {
        var pre = el('pre');
        c.pre.forEach(function (line, i) {
          var m = /^([A-Za-z0-9]+(?:\([a-z-]+\))?[>#])(.*)$/.exec(line);
          if (m) pre.appendChild(el('span', { class: 'p', text: m[1] }));
          pre.appendChild(document.createTextNode((m ? m[2] : line) + (i < c.pre.length - 1 ? '\n' : '')));
        });
        body.appendChild(pre);
      }
      if (c.table) {
        var h = c.head || ['확인 대상', '전체 명령', '약어'];
        var tb = el('tbody');
        c.table.forEach(function (r) { tb.appendChild(el('tr', null, r.map(function (x) { return el('td', null, [/^[ -~·…]+$/.test(x) ? el('code', { text: x }) : x]); }))); });
        body.appendChild(el('div', { class: 'table-wrap' }, [el('table', { class: 'grid' }, [el('thead', null, [el('tr', null, h.map(function (x) { return el('th', { text: x }); }))]), tb])]));
      }
      if (c.notes) body.appendChild(el('ul', null, c.notes.map(function (n) { return el('li', { text: n }); })));
      grid.appendChild(el('article', { class: 'card' }, [el('h3', { text: c.t }), body]));
    });
    panel.appendChild(grid);
  }

  /* ---------- 화면 전환 ---------- */
  var VIEWS = { type: viewType, guide: viewGuide, task: viewTask, exam: viewExam, notes: viewNotes, card: viewCard };
  function sideRefresh() {
    var old = app.querySelector('.side');
    if (old) old.replaceWith(sideList());
    var sel = app.querySelector('.side-select');
    if (sel) sel.replaceWith(sideSelect());
  }
  function render() {
    if (cleanup) { cleanup(); cleanup = null; }
    if (!VIEWS[store.view]) store.view = 'type';
    Array.prototype.forEach.call(tabs.querySelectorAll('button'), function (b) {
      b.setAttribute('aria-current', b.getAttribute('data-view') === store.view ? 'true' : 'false');
    });
    app.innerHTML = '';
    var withSide = ['type', 'guide', 'task'].indexOf(store.view) >= 0 && !(store.view === 'type' && drill);
    app.className = 'layout' + (withSide ? '' : ' wide');
    if (withSide) app.appendChild(sideList());
    var panel = el('section', { class: 'panel' });
    app.appendChild(panel);
    if (withSide) panel.appendChild(sideSelect());
    VIEWS[store.view](panel);
  }
  function go(view) { store.view = view; save(); render(); window.scrollTo(0, 0); }

  tabs.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-view]');
    if (!b) return;
    if (b.getAttribute('data-view') !== 'type') drill = null;
    go(b.getAttribute('data-view'));
  });
  if (store.view === 'exam') store.view = 'type';
  render();
}());
