(function(){
  // -------- helpers --------
  function $(s, root){ return (root||document).querySelector(s); }
  function $all(s, root){ return Array.prototype.slice.call((root||document).querySelectorAll(s)); }
  function fmt(d){ return new Date(d).toLocaleString([], {dateStyle:'medium', timeStyle:'short'}); }
  function uid(){ return Math.random().toString(36).slice(2)+Date.now().toString(36); }
  function byDue(a,b){ return new Date(a.due) - new Date(b.due); }

  // Run after DOM is ready (also safe if script is at end of body)
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  function init(){
    // ---- storage ----
    var STORE = 'ssp.tasks.v1';
    var tasks = load();
    function load(){ try { return JSON.parse(localStorage.getItem(STORE)) || []; } catch(e){ return []; } }
    function save(){ localStorage.setItem(STORE, JSON.stringify(tasks)); }

    // ---- today label ----
    var todayEl = $('#todayStr');
    if (todayEl) {
      var todayStr = new Date().toLocaleDateString([], {weekday:'long', month:'short', day:'numeric'});
      todayEl.textContent = todayStr;
    }

    // ---- tabs ----
    var tabs = $all('.tab');
    tabs.forEach(function(t){
      t.addEventListener('click', function(){
        tabs.forEach(function(x){ x.setAttribute('aria-selected','false'); });
        t.setAttribute('aria-selected','true');
        ['dashboard','tasks','calendar','stats'].forEach(function(id){
          var pane = $('#'+id);
          if (pane) pane.hidden = (t.getAttribute('data-tab') !== id);
        });
        if (t.getAttribute('data-tab') === 'calendar') renderWeek();
        if (t.getAttribute('data-tab') === 'stats') renderStats();
      });
    });

    // ---- render helpers ----
    function badgePriority(p){ return '<span class="priority" data-p="'+p+'">• '+p+'</span>'; }
    function timeTo(d){
      var ms = new Date(d) - Date.now(); var sign = ms < 0 ? '-' : '';
      var m = Math.abs(Math.round(ms/60000));
      if (m < 60) return sign + m + 'm';
      var h = Math.floor(m/60), mm = m%60; return sign + h + 'h ' + mm + 'm';
    }
    function taskRow(t){
      var overdue = !t.done && new Date(t.due) < new Date();
      return ''+
      '<div class="task '+(t.done?'done':'')+'" data-id="'+t.id+'">'+
        '<input type="checkbox" '+(t.done?'checked':'')+' aria-label="complete task" />'+
        '<div class="grow">'+
          '<div class="row" style="justify-content:space-between">'+
            '<div class="title">'+t.title+'</div>'+
            '<div class="row">'+
              badgePriority(t.pri)+
              '<span class="pill" title="Duration">⏱ '+t.dur+'m</span>'+
            '</div>'+
          '</div>'+
          '<small>'+ (t.subject?('#'+t.subject+' · '):'') +'Due '+fmt(t.due)+' · '+
            '<span class="'+(overdue?'priority" data-p="high"':'')+'">'+(overdue?'Overdue':'in '+timeTo(t.due))+'</span>'+
          '</small>'+
          (t.notes?'<div class="muted" style="margin-top:.25rem">'+t.notes+'</div>':'')+
        '</div>'+
        '<div class="row">'+
          '<button class="btn" data-act="edit" title="Edit">✎</button>'+
          '<button class="btn" data-act="del" title="Delete">🗑</button>'+
        '</div>'+
      '</div>';
    }

    // ---- dashboard today ----
    function renderToday(){
      var hi = $('#todayHigh'), due = $('#todayDue'), done = $('#todayDone');
      if(!hi || !due || !done) return;
      var start = new Date(); start.setHours(0,0,0,0);
      var end = new Date(); end.setHours(23,59,59,999);
      var today = tasks.filter(function(t){ var d=new Date(t.due); return d>=start && d<=end; }).sort(byDue);
      hi.innerHTML  = listHTML(today.filter(function(t){return t.pri==='high' && !t.done;}));
      due.innerHTML = listHTML(today.filter(function(t){return !t.done && t.pri!=='high';}));
      done.innerHTML= listHTML(today.filter(function(t){return t.done;}));
    }
    function listHTML(arr){
      return arr.length ? arr.map(taskRow).join('') : '<div class="muted">No items.</div>';
    }

    // ---- 12-day timeline ----
    function renderTimeline(){
      var root = $('#timeline'); if(!root) return;
      root.innerHTML = '';
      var base = new Date(); base.setHours(0,0,0,0);
      for (var i=0;i<12;i++){
        var d = new Date(base.getTime()+i*86400000);
        var tick = document.createElement('div'); tick.className='tick'; tick.style.gridColumn = String(i+1);
        var label = document.createElement('span'); label.textContent = d.toLocaleDateString([], {month:'short', day:'numeric'});
        tick.appendChild(label); root.appendChild(tick);
        var onDay = tasks.filter(function(t){
          var td=new Date(t.due); var dd=new Date(d); var de=new Date(d); de.setHours(23,59,59,999);
          return td>=dd && td<=de && !t.done;
        }).sort(byDue);
        onDay.forEach(function(t,idx){
          var dot = document.createElement('div'); dot.className='dot'; dot.title = t.title+' • '+fmt(t.due);
          dot.style.left = (idx*22+4)+'px';
          tick.appendChild(dot);
        });
      }
    }

    // ---- tasks page ----
    function renderList(){
      var listRoot = $('#taskList'); if(!listRoot) return;
      var qEl=$('#q'), pEl=$('#filterPri'), sEl=$('#filterState');
      var q = qEl ? (qEl.value||'').trim().toLowerCase() : '';
      var pri = pEl ? (pEl.value||'') : '';
      var st  = sEl ? (sEl.value||'') : '';
      var list = tasks.slice();
      if(q) list = list.filter(function(t){ return (t.title+' '+(t.subject||'')+' '+(t.notes||'')).toLowerCase().indexOf(q) > -1; });
      if(pri) list = list.filter(function(t){ return t.pri===pri; });
      if(st==='open') list = list.filter(function(t){return !t.done;});
      else if(st==='done') list = list.filter(function(t){return t.done;});
      list.sort(byDue);
      listRoot.innerHTML = list.length ? list.map(taskRow).join('') : '<div class="muted">No matching tasks.</div>';
    }
    var qEl=$('#q'); if(qEl) qEl.addEventListener('input', renderList);
    var pEl=$('#filterPri'); if(pEl) pEl.addEventListener('change', renderList);
    var sEl=$('#filterState'); if(sEl) sEl.addEventListener('change', renderList);

    // ---- calendar week ----
    function startOfWeek(d){ var x=new Date(d); var day=(x.getDay()+6)%7; x.setDate(x.getDate()-day); x.setHours(0,0,0,0); return x; }
    function renderWeek(){
      var root=$('#week'); if(!root) return; root.innerHTML='';
      var start = startOfWeek(new Date());
      var wl = $('#weekLabel'); if (wl) wl.textContent = start.toLocaleDateString([], {month:'short', day:'numeric'})+' – '+new Date(start.getTime()+6*86400000).toLocaleDateString([], {month:'short', day:'numeric'});
      for(var i=0;i<7;i++){
        var d=new Date(start.getTime()+i*86400000);
        var div=document.createElement('div'); div.className='day';
        var h=document.createElement('div'); h.className='row'; h.style.justifyContent='space-between';
        h.innerHTML = '<b>'+d.toLocaleDateString([], {weekday:'short'})+'</b><span class="muted">'+d.getDate()+'</span>';
        div.appendChild(h);
        tasks.filter(function(t){
          var td=new Date(t.due); var dd=new Date(d); var de=new Date(d); de.setHours(23,59,59,999);
          return td>=dd && td<=de;
        }).sort(byDue).forEach(function(t){
          var chip=document.createElement('div'); chip.className='chip';
          chip.innerHTML=(t.done?'✅':'📌')+' '+t.title+' <span class="muted" style="margin-left:.25rem">('+
            new Date(t.due).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})+')</span>';
          div.appendChild(chip);
        });
        root.appendChild(div);
      }
    }

    // ---- stats ----
    function streakDays(){
      var set = {}; tasks.forEach(function(t){ if(t.done && t.doneAt){ set[new Date(t.doneAt).toDateString()] = true; } });
      var streak=0; var cur=new Date(); cur.setHours(0,0,0,0);
      while(set[cur.toDateString()]){ streak++; cur = new Date(cur.getTime()-86400000); }
      return streak;
    }
    function renderStats(){
      var total=tasks.length, done=tasks.filter(function(t){return t.done;}).length, open=total-done;
      var rate = total?Math.round(done*100/total):0;
      var t=$('#stTotal'), d=$('#stDone'), o=$('#stOpen'), r=$('#stRate'), s=$('#stStreak'), bar=$('#stBar');
      if(t) t.textContent=total; if(d) d.textContent=done; if(o) o.textContent=open; if(r) r.textContent=rate+'%'; if(s) s.textContent=streakDays();
      if(bar) bar.style.width=rate+'%';
      var recentRoot = $('#recent');
      if(recentRoot){
        var rec = tasks.filter(function(t){return t.done;}).sort(function(a,b){return new Date(b.doneAt)-new Date(a.doneAt)}).slice(0,6);
        recentRoot.innerHTML = rec.length ? rec.map(taskRow).join('') : '<div class="muted">No completed tasks yet.</div>';
      }
    }

    // ---- dialog (add/edit) ----
    var dlg = $('#taskDlg'); var form = $('#taskForm'); var editingId = null;

    // <dialog> fallback if not supported
    var dlgSupported = !!(dlg && typeof dlg.showModal === 'function');
    function openDialog(){
      if (!dlg) return;
      if (dlgSupported) dlg.showModal();
      else { dlg.setAttribute('open',''); dlg.style.display='block'; }
    }
    function closeDialog(){
      if (!dlg) return;
      if (dlgSupported) dlg.close();
      else { dlg.removeAttribute('open'); dlg.style.display='none'; }
    }

    var addBtn = $('#addBtn');
    if(addBtn){
      addBtn.addEventListener('click', function(){ openDlg(); });
    }

    function openDlg(task){
      editingId = task && task.id ? task.id : null;
      var title = $('#dlgTitle'); if (title) title.textContent = editingId? 'Edit Task' : 'New Task';
      if(!form) return;
      form.title.value = task && task.title ? task.title : '';
      form.subject.value = task && task.subject ? task.subject : '';
      form.due.value = task ? new Date(task.due).toISOString().slice(0,16) : new Date(Date.now()+3600000).toISOString().slice(0,16);
      form.dur.value = task && task.dur != null ? task.dur : 60;
      form.pri.value = task && task.pri ? task.pri : 'medium';
      form.rem.value = task && task.rem != null ? task.rem : 15;
      form.notes.value = task && task.notes ? task.notes : '';
      openDialog();
    }

    if(form){
      form.addEventListener('submit', function(e){
        e.preventDefault();
        var data = {
          title: (form.title.value||'').trim(),
          subject: (form.subject.value||'').trim(),
          due: new Date(form.due.value).toISOString(),
          dur: Math.max(5, Number(form.dur.value)||60),
          pri: form.pri.value,
          rem: Math.max(0, Number(form.rem.value)||0),
          notes: (form.notes.value||'').trim()
        };
        if(!data.title || !data.due){ return; }
        if(editingId){
          var i = tasks.findIndex(function(t){return t.id===editingId;});
          if(i>-1) tasks[i] = Object.assign({}, tasks[i], data, {updatedAt:new Date().toISOString()});
        } else {
          tasks.push(Object.assign({ id: uid(), createdAt:new Date().toISOString(), done:false }, data));
        }
        save(); closeDialog();
        refreshAll(); scheduleReminders();
      });
    }

    // click actions inside task rows
    document.addEventListener('click', function(e){
      var row = e.target.closest ? e.target.closest('.task') : null;
      if(row){
        var id = row.getAttribute('data-id');
        var t = tasks.find(function(x){return x.id===id;});
        if(!t) return;
        if (e.target.matches && e.target.matches('input[type="checkbox"]')) {
          t.done = e.target.checked; t.doneAt = t.done? new Date().toISOString(): null; save(); refreshAll(); renderStats(); return;
        }
        var act = e.target.getAttribute('data-act');
        if(act==='del'){
          if(confirm('Delete task?')){ tasks = tasks.filter(function(x){return x.id!==id;}); save(); refreshAll(); renderStats(); }
          return;
        }
        if(act==='edit'){ openDlg(t); return; }
      }
    });

    // search hotkey
    document.addEventListener('keydown', function(e){
      if((e.ctrlKey||e.metaKey) && (e.key||'').toLowerCase()==='k'){
        e.preventDefault();
        var q = $('#q'); if(q){ q.focus(); }
        var tbtn = $all('.tab').find(function(b){return b.getAttribute('data-tab')==='tasks';});
        if(tbtn) tbtn.click();
      }
    });

    function refreshAll(){ renderToday(); renderTimeline(); renderList(); renderWeek(); refreshPomList(); }
    function refreshPomList(){
      var sel = $('#pomTask'); if(!sel) return;
      sel.innerHTML = '<option value="">— Select task —</option>' + tasks.filter(function(t){return !t.done;}).sort(byDue).map(function(t){
        return '<option value="'+t.id+'">'+t.title+'</option>';
      }).join('');
    }

    // ---- seed data if empty ----
    if(tasks.length===0){
      var now = new Date();
      var seed = [
        {title:'Revise OOPs & inheritance', subject:'C++', pri:'high',   dur:90, rem:15, due: new Date(now.getTime()+2*3600000)},
        {title:'DBMS normalization practice', subject:'DBMS', pri:'medium', dur:60, rem:10, due: new Date(now.getTime()+6*3600000)},
        {title:'Dynamic Programming problems', subject:'DSA', pri:'high',  dur:120, rem:20, due: new Date(now.getTime()+28*3600000)},
        {title:'Operating Systems: Scheduling', subject:'OS',  pri:'low',   dur:60, rem:0,  due: new Date(now.getTime()+3*86400000)},
        {title:'English communication mock', subject:'Soft Skills', pri:'medium', dur:30, rem:5, due: new Date(now.getTime()+86400000)},
        {title:'Aptitude—probability Set 2', subject:'Aptitude', pri:'medium', dur:45, rem:5, due: new Date(now.getTime()+2*86400000)}
      ];
      tasks = seed.map(function(x){ return Object.assign({id:uid(), createdAt:new Date().toISOString(), done:false}, x, { due: x.due.toISOString() }); });
      save();
    }

    // ---- notifications ----
    var notifyBtn = $('#notifyBtn');
    if(notifyBtn){
      notifyBtn.addEventListener('click', function(){
        if(!('Notification' in window)){ alert('Notifications not supported in this browser'); return; }
        Notification.requestPermission().then(function(p){
          if(p==='granted'){
            new Notification('Reminders enabled ✅',{ body:'I will remind you before due times.'});
            scheduleReminders(true);
          }
        });
      });
    }

    var reminderTimers=[];
    function clearReminders(){ reminderTimers.forEach(function(t){clearTimeout(t);}); reminderTimers=[]; }
    function scheduleReminders(showToast){
      clearReminders();
      var nowMs = Date.now();
      tasks.filter(function(t){return !t.done;}).forEach(function(t){
        var when = new Date(t.due).getTime() - (t.rem||0)*60000;
        var delay = when - nowMs;
        if(delay>0 && delay<7*24*3600000){
          var timer = setTimeout(function(){
            if('Notification' in window && Notification.permission==='granted'){
              new Notification('Upcoming study: '+t.title,{ body:'Due '+fmt(t.due)+' ('+(t.subject||'Study')+')' });
            } else if(showToast){ alert('Reminder: '+t.title+' due '+fmt(t.due)); }
          }, delay);
          reminderTimers.push(timer);
        }
      });
    }

    // ---- pomodoro ----
    var pom = {state:'idle', secs:25*60, brk:5*60, timer:null};
    function renderPom(){
      var m = String(Math.floor(pom.secs/60)).padStart(2,'0');
      var s = String(pom.secs%60).padStart(2,'0');
      var timeEl = $('#pomTime'); if(timeEl) timeEl.textContent = m+':'+s;
      var lab = $('#pomLabel'); if(lab) lab.textContent = (pom.state==='work'?'Focusing…': (pom.state==='break'?'Break time':'Ready'));
      var total = pom.state==='break'? (5*60) : (25*60);
      var deg = 360*(1 - pom.secs/total);
      var ring = $('#ring'); if(ring) ring.style.setProperty('--deg', deg+'deg');
    }
    function tick(){
      if(pom.secs>0){ pom.secs--; renderPom(); return; }
      clearInterval(pom.timer); pom.timer=null;
      if(pom.state==='work'){
        pom.state='break'; pom.secs=pom.brk; renderPom();
        if('Notification' in window && Notification.permission==='granted') new Notification('Break time!',{body:'Great job. Take 5 minutes.'});
        pom.timer=setInterval(tick,1000);
      } else if(pom.state==='break'){
        pom.state='idle'; pom.secs=25*60; renderPom();
        if('Notification' in window && Notification.permission==='granted') new Notification('Cycle complete',{body:'Ready for another Pomodoro?'});
      }
    }
    var startBtn = $('#pomStart'); if(startBtn){
      startBtn.addEventListener('click',function(){
        if(pom.timer){ clearInterval(pom.timer); pom.timer=null; startBtn.textContent='Start'; return; }
        var sel = $('#pomTask'); if(sel && !sel.value){ alert('Pick a task to focus on.'); return; }
        if(pom.state==='idle'){ pom.state='work'; pom.secs=25*60; }
        startBtn.textContent='Pause';
        pom.timer=setInterval(tick,1000); renderPom();
      });
    }
    var resetBtn = $('#pomReset'); if(resetBtn){
      resetBtn.addEventListener('click',function(){
        clearInterval(pom.timer); pom.timer=null; pom.state='idle'; pom.secs=25*60; renderPom();
        var sb = $('#pomStart'); if(sb) sb.textContent='Start';
      });
    }

    // ---- initial paint ----
    function bootstrap(){
      renderToday(); renderTimeline(); renderList(); renderWeek(); refreshPomList(); renderStats(); scheduleReminders(); renderPom();
    }
    bootstrap();
  }
})();

