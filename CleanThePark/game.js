(() => {
  let level = 1;
  let trashCount = 3;
  let recycled = 0;
  let totalRecycled = 0;
  let trashElements = [];
  const trashTypes = ["🍌","🍕","💩","🥑","🤡","🍎","🥤"];
  const park = document.getElementById('park');
  const bin = document.getElementById('bin');
  const msg = document.getElementById('message');
  const lvl = document.getElementById('level');
  const paw = document.getElementById('paw');
  let parkRect, binRect;
  let audioCtx = null;
  let bgGain = null;
  let bgOsc = null;
  let started = false;
  let chaosTimer = null;

  function rand(min, max){ return Math.random()*(max-min)+min; }
  function choose(arr){ return arr[Math.floor(Math.random()*arr.length)]; }

  function createTrashItem(sizeScale=1){
    const el = document.createElement('div');
    el.className = 'trash';
    el.innerText = choose(trashTypes);
    const base = 48 * sizeScale;
    el.style.fontSize = Math.max(20, base) + 'px';
    const padding = 20;
    const x = rand(padding, parkRect.width - padding - 40);
    const y = rand(padding, parkRect.height - padding - 40);
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    const speed = rand(0.2, 0.7) * (1 + level*0.12);
    const angle = rand(0, Math.PI*2);
    const vx = Math.cos(angle)*speed;
    const vy = Math.sin(angle)*speed;
    const meta = { el, vx, vy, speed, caught:false };
    trashElements.push(meta);
    park.appendChild(el);

    el.addEventListener('click', (e)=>{
      e.stopPropagation();
      catchTrash(meta);
    });

    let dragging=false, offsetX=0, offsetY=0;
    el.addEventListener('pointerdown', (ev)=>{
      ev.preventDefault();
      dragging=true;
      el.setPointerCapture(ev.pointerId);
      const rect = el.getBoundingClientRect();
      offsetX = ev.clientX - rect.left;
      offsetY = ev.clientY - rect.top;
      el.classList.add('dragging');
    });
    el.addEventListener('pointermove', (ev)=>{
      if(!dragging) return;
      const px = ev.clientX - parkRect.left - offsetX;
      const py = ev.clientY - parkRect.top - offsetY;
      el.style.left = px + 'px';
      el.style.top = py + 'px';
    });
    el.addEventListener('pointerup', (ev)=>{
      if(!dragging) return;
      dragging=false;
      el.releasePointerCapture(ev.pointerId);
      el.classList.remove('dragging');
      if(isOverBin(el)){
        catchTrash(meta);
      }
    });

    setTimeout(()=> el.classList.add('wiggle'), rand(300,1600));
    setTimeout(()=> el.classList.remove('wiggle'), 800);
  }

  function createTrash(n){
    parkRect = park.getBoundingClientRect();
    binRect = bin.getBoundingClientRect();
    for(let i=0;i<n;i++){
      const sizeScale = Math.max(0.6, 1 - level*0.06 + Math.random()*0.2);
      createTrashItem(sizeScale);
    }
    updateMessage(`Level ${level}: Clean ${trashCount} items!`);
  }

  function isOverBin(elOrRect){
    const r = (typeof elOrRect.getBoundingClientRect === 'function') ? elOrRect.getBoundingClientRect() : elOrRect;
    binRect = bin.getBoundingClientRect();
    const cx = (r.left + r.right)/2;
    const cy = (r.top + r.bottom)/2;
    return (cx > binRect.left && cx < binRect.right && cy > binRect.top && cy < binRect.bottom);
  }

  function catchTrash(meta){
    if(meta.caught) return;
    meta.caught = true;
    playCatchSound();
    bin.classList.add('pop');
    setTimeout(()=> bin.classList.remove('pop'), 220);
    meta.el.style.transition = 'transform 260ms ease, opacity 260ms ease';
    meta.el.style.transform = 'scale(0.3) rotate(-30deg)';
    meta.el.style.opacity = '0';
    setTimeout(()=> {
      if(meta.el && meta.el.parentNode) meta.el.parentNode.removeChild(meta.el);
      recycled++;
      totalRecycled++;
      updateMessage(`Caught! Recycled ${recycled}/${trashCount} this level.`);
      if(recycled >= trashCount){
        setTimeout(()=> levelUp(), 600);
      }
    }, 300);
  }

  function levelUp(){
    level++;
    trashElements.forEach(t => { try{ if(t.el && t.el.parentNode) t.el.parentNode.removeChild(t.el);}catch(e){}});
    trashElements = [];
    recycled = 0;
    trashCount = 3 + (level-1)*2;
    updateLevel();
    updateMessage(`Level up! Get ready for ${trashCount} items...`);
    setTimeout(()=> createTrash(trashCount), 900);
  }

  function updateMessage(text){ msg.innerText = text; }
  function updateLevel(){ lvl.innerText = 'Level: ' + level; }

  function tick(){
    parkRect = park.getBoundingClientRect();
    binRect = bin.getBoundingClientRect();
    trashElements.forEach(meta=>{
      const el = meta.el;
      if(meta.caught) return;
      let x = parseFloat(el.style.left||0);
      let y = parseFloat(el.style.top||0);
      x += meta.vx + rand(-0.2,0.2) * (0.5 + level*0.05);
      y += meta.vy + rand(-0.2,0.2) * (0.5 + level*0.05);
      const padding = 12;
      x = Math.max(padding, Math.min(parkRect.width - padding - el.offsetWidth, x));
      y = Math.max(padding, Math.min(parkRect.height - padding - el.offsetHeight, y));
      el.style.left = x + 'px';
      el.style.top = y + 'px';
      if(Math.random() < 0.004 + level*0.002) {
        el.classList.add('wiggle');
        setTimeout(()=> el.classList.remove('wiggle'), 700);
      }
    });
    requestAnimationFrame(tick);
  }

  function onParkMouseMove(e){
    parkRect = park.getBoundingClientRect();
    const mx = e.clientX - parkRect.left;
    const my = e.clientY - parkRect.top;
    trashElements.forEach(meta=>{
      const el = meta.el;
      if(meta.caught) return;
      const ex = parseFloat(el.style.left||0);
      const ey = parseFloat(el.style.top||0);
      const centerX = ex + el.offsetWidth/2;
      const centerY = ey + el.offsetHeight/2;
      const dx = centerX - mx;
      const dy = centerY - my;
      const dist = Math.hypot(dx,dy);
      const threat = 140;
      if(dist < threat){
        const push = (threat - dist)/20 * (1 + level*0.08);
        const nx = ex + (dx/dist)*push;
        const ny = ey + (dy/dist)*push;
        el.style.left = Math.max(8, Math.min(parkRect.width - el.offsetWidth - 8, nx)) + 'px';
        el.style.top = Math.max(8, Math.min(parkRect.height - el.offsetHeight - 8, ny)) + 'px';
        meta.vx = (dx/dist) * (0.6 + Math.random()*0.6);
        meta.vy = (dy/dist) * (0.6 + Math.random()*0.6);
        el.classList.add('wiggle');
        setTimeout(()=> el.classList.remove('wiggle'), 450);
      }
    });
  }

  function startChaosLoop(){
    function chaosStep(){
      const px = rand(60, parkRect.width - 60);
      const py = rand(60, parkRect.height - 160);
      paw.style.left = px + 'px';
      paw.style.top = py + 'px';
      paw.classList.add('show');
      setTimeout(()=>{
        paw.classList.remove('show');
        shuffleTrashPositions();
      }, 900);
      const next = rand(7000, 12000) / (1 + level*0.06);
      chaosTimer = setTimeout(chaosStep, next);
    }
    clearTimeout(chaosTimer);
    chaosTimer = setTimeout(chaosStep, rand(5000,9000));
  }

  function shuffleTrashPositions(){
    trashElements.forEach(meta=>{
      if(meta.caught) return;
      const el = meta.el;
      const nx = rand(20, parkRect.width - el.offsetWidth - 20);
      const ny = rand(20, parkRect.height - el.offsetHeight - 20);
      el.style.left = nx + 'px';
      el.style.top = ny + 'px';
      const angle = rand(0, Math.PI*2);
      meta.vx = Math.cos(angle)*(0.3 + Math.random()*0.8);
      meta.vy = Math.sin(angle)*(0.3 + Math.random()*0.8);
    });
    updateMessage('Chaos! A paw shuffled things around! 🐾');
    setTimeout(()=> updateMessage(`Level ${level}: Keep cleaning!`), 1200);
  }

  function initAudio(){
    if(audioCtx) return;
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    bgGain = audioCtx.createGain();
    bgGain.gain.value = 0.03;
    bgGain.connect(audioCtx.destination);
    const osc1 = audioCtx.createOscillator();
    const osc2 = audioCtx.createOscillator();
    osc1.type = 'sine'; osc2.type='sine';
    osc1.frequency.value = 220; osc2.frequency.value = 330;
    const g1 = audioCtx.createGain(); g1.gain.value = 0.02;
    const g2 = audioCtx.createGain(); g2.gain.value = 0.02;
    osc1.connect(g1); g1.connect(bgGain);
    osc2.connect(g2); g2.connect(bgGain);
    osc1.start(); osc2.start();
    bgOsc = {osc1,osc2,g1,g2};
  }

  function startBackground(){
    if(!audioCtx) initAudio();
    if(audioCtx.state === 'suspended'){
      audioCtx.resume();
    }
    bgGain.gain.cancelScheduledValues(audioCtx.currentTime);
    bgGain.gain.setValueAtTime(0.0, audioCtx.currentTime);
    bgGain.gain.linearRampToValueAtTime(0.03, audioCtx.currentTime + 1.2);
  }

  function playCatchSound(){
    if(!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = 880 + Math.random()*160;
    g.gain.value = 0.1;
    osc.connect(g);
    g.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.1);
  }

  // Start the game
  park.addEventListener('pointermove', onParkMouseMove);

  park.addEventListener('click', () => {
    if (!started) {
      started = true;
      startBackground();
      createTrash(trashCount);
      tick();
      startChaosLoop();
    }
  });

  // Initialize level display
  updateLevel();
  updateMessage(`Click on the park to start cleaning! Level ${level}`);
})();
