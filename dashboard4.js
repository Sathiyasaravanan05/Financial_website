/* dashboard4.js
   - robust data reading from localStorage
   - accurate weighted scoring (300..900)
   - animated gauge rendering
   - suggestion cards with hover expand and modal
*/

// ---------- helpers ----------
function toNum(v){ v = Number(v); return isNaN(v) ? 0 : v; }

// Read many likely storage keys and normalize field names
function readStoredData(){
  const keys = ['financialFormData','finData','financeData','financialForm','formData','personalForm'];
  let merged = {};
  keys.forEach(k=>{
    try {
      const raw = localStorage.getItem(k);
      if(!raw) return;
      const obj = JSON.parse(raw);
      if(obj && typeof obj === 'object') Object.assign(merged, obj);
    } catch(e){}
  });

  // Normalize to expected fields
  const norm = {};
  Object.keys(merged).forEach(k=>{
    const v = merged[k];
    // numeric-like keys
    if(/income|salary|emi|loan|amount|save|savings|invest|equity|debt|assets|life|health|retire|age|expect/i.test(k)){
      norm[k] = toNum(v);
    } else {
      norm[k] = v;
    }
  });

  // Map to fields used by scoring
  const data = {};
  data.monthlyIncome = norm.monthlyIncome || norm.income || norm.incomeMonthly || norm.income_monthly || 0;
  data.monthlyExpenses = norm.monthlyExpenses || norm.expenses || norm.expensesMonthly || 0;
  data.annualIncome = norm.annualIncome || (data.monthlyIncome * 12) || 0;

  data.equity = norm.equity || 0;
  data.debtInv = norm.debt || 0;
  data.assets = norm.assets || 0;
  data.totalInvestments = data.equity + data.debtInv + data.assets;

  data.loanAmount = norm.loanAmount || norm.loan || 0;
  data.emi = norm.loanEmi || norm.emi || norm.emiAmount || 0;

  data.lifeIns = norm.lifeIns || norm.lifeInsurance || norm.lifeCover || 0;
  data.healthIns = norm.healthIns || norm.healthInsurance || norm.healthCover || 0;

  const taxRaw = (merged.tax || merged.taxPlanning || merged.tax_planning || merged.taxation || '').toString().toLowerCase();
  data.tax = (taxRaw === 'yes' || taxRaw === 'true') ? 'yes' : 'no';

  data.goalHouse = (merged.houseGoal === 'on' || toNum(merged.houseGoal) > 0) ? 'on' : 'off';
  data.goalCar = (merged.carGoal === 'on' || toNum(merged.carGoal) > 0) ? 'on' : 'off';
  data.goalKids = (merged.kidsToggle === true || merged.kidsToggle === 'true' || merged.kids === 'on' || toNum(merged.kids) > 0) ? 'on' : 'off';

  data.retireAge = norm.retireAge || norm.retirementAge || 60;
  data.retireExpectancy = norm.lifeExpect || norm.lifeExpectancy || 75;
  data.currentAge = norm.age || norm.currentAge || 30;

  return data;
}

// ---------- scoring components ----------
function calculateComponents(data){
  // income stability (0-100)
  let incomeScore = 0;
  if(data.monthlyIncome > 0){
    const savings = Math.max(0, data.monthlyIncome - data.monthlyExpenses);
    const rate = data.monthlyIncome > 0 ? (savings / data.monthlyIncome) : 0; // 0..
    incomeScore = Math.min(1, rate) * 100;
  }

  // debt burden (0-100)
  let debtBurdenScore = 50;
  if(data.monthlyIncome > 0){
    const ratio = data.emi / data.monthlyIncome;
    if(ratio <= 0.15) debtBurdenScore = 100;
    else if(ratio >= 0.6) debtBurdenScore = 0;
    else debtBurdenScore = Math.round((1 - (ratio - 0.15)/(0.6-0.15)) * 100);
  }

  // emi score (0-100)
  let emiScore = 50;
  if(data.monthlyIncome > 0){
    const r = data.emi / data.monthlyIncome;
    if(r <= 0.1) emiScore = 100;
    else if(r >= 0.6) emiScore = 0;
    else emiScore = Math.round((1 - (r - 0.1) / 0.5) * 100);
  }

  // investment score
  const annual = data.annualIncome > 0 ? data.annualIncome : Math.max(1, data.monthlyIncome * 12);
  let investScore = Math.min(100, (data.totalInvestments / annual) * 100);

  // insurance
  const desiredLifeCover = annual * 10;
  const lifeScore = Math.min(1, data.lifeIns / desiredLifeCover);
  const healthScore = Math.min(1, data.healthIns / 500000);
  const insuranceScore = ((lifeScore + healthScore)/2) * 100;

  // tax
  const taxScore = data.tax === 'yes' ? 100 : 0;

  // goals & retirement
  const goals = [data.goalHouse, data.goalCar, data.goalKids];
  const goalsDone = goals.reduce((acc,g)=> acc + ((g === 'on')?1:0), 0);
  const goalScore = Math.round((goalsDone / goals.length) * 100);

  const retireGap = Math.max(0, data.retireExpectancy - data.retireAge);
  let retireScore = retireGap >= 20 ? 100 : Math.round((retireGap / 20) * 100);

  return { incomeScore, debtBurdenScore, emiScore, investScore, insuranceScore, taxScore, goalScore, retireScore };
}

function calculateFinScore(data){
  const comps = calculateComponents(data);
  // weights
  const weights = {
    income: 0.20,
    debt: 0.20,
    emi: 0.10,
    invest: 0.15,
    insurance: 0.15,
    tax: 0.05,
    goals: 0.10,
    retire: 0.05
  };

  const weighted =
    comps.incomeScore * weights.income +
    comps.debtBurdenScore * weights.debt +
    comps.emiScore * weights.emi +
    comps.investScore * weights.invest +
    comps.insuranceScore * weights.insurance +
    comps.taxScore * weights.tax +
    comps.goalScore * weights.goals +
    comps.retireScore * weights.retire;

  // map 0..100 -> 300..900 (0 => 300, 100 => 900)
  let final = Math.round(weighted * 6) + 300;
  final = Math.max(300, Math.min(900, final));
  return { score: final, comps };
}

// ---------- gauge render & animate ----------
function drawGaugeAnimated(targetScore){
  const canvas = document.getElementById('gaugeCanvas');
  if(!canvas) return;
  const ctx = canvas.getContext('2d');
  const cx = canvas.width/2;
 // Move pivot upward so needle is visible
const cy = canvas.height * 0.75;
const radius = Math.min(canvas.width * 0.50,170);


  const segments = [
    { from:300, to:420, color:'#ef4444' },
    { from:421, to:540, color:'#f97316' },
    { from:541, to:660, color:'#facc15' },
    { from:661, to:780, color:'#bef264' },
    { from:781, to:900, color:'#16a34a' }
  ];

  function valToAngle(v){
    const ratio = (v - 300) / (900 - 300); // 0..1
    return Math.PI - (ratio * Math.PI); // PI -> 0
  }

  function render(currentScore){
    ctx.clearRect(0,0,canvas.width,canvas.height);

    // segments
    ctx.lineWidth = 30;
    ctx.lineCap = 'butt';
    segments.forEach(s=>{
      const a1 = valToAngle(s.from);
      const a2 = valToAngle(s.to);
      ctx.beginPath();
      ctx.strokeStyle = s.color;
      ctx.arc(cx, cy, radius, a2, a1, true);
      ctx.stroke();
    });

    // inner stroke
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#e6e7e9';
    ctx.beginPath();
    ctx.arc(cx, cy, radius-36, Math.PI, 2*Math.PI);
    ctx.stroke();

    // needle
    const angle = valToAngle(currentScore);
    const nx = cx + (radius-20) * Math.cos(angle);
    const ny = cy + (radius-20) * Math.sin(angle);

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(nx, ny);
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#374151';
    ctx.stroke();

    // center knob
    ctx.beginPath();
    ctx.fillStyle = '#fff';
    ctx.arc(cx, cy, 12,0,2*Math.PI);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#374151';
    ctx.stroke();
  }

  // animate from 300 to targetScore
  const start = 300;
  const duration = 900;
  const startTs = performance.now();
  function step(ts){
    const t = Math.min(1, (ts - startTs)/duration);
    const eased = (t < 0.5) ? 2*t*t : -1 + (4 - 2*t)*t; // ease
    const current = start + (targetScore - start) * eased;
    render(current);
    if(t < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

// ---------- suggestions logic ----------
const suggestionPool = {
  positive: [
    "Consistent savings habit",
    "Emergency fund present",
    "Diversified investments",
    "Good life insurance cover",
    "Low EMI burden",
    "Stable income",
    "Regular SIPs"
  ],
  improve: [
    "Increase SIP investments",
    "Use tax saving instruments (80C)",
    "Rebalance asset allocation",
    "Increase health cover",
    "Reduce discretionary spend",
    "Start an emergency fund"
  ],
  urgent: [
    "Refinance high-cost loans",
    "Create 3-6 months emergency fund now",
    "Increase life insurance immediately",
    "Reduce EMI load or consolidate debt",
    "Resolve overdue credit card balances",
    "Address critical shortfall in coverage"
  ]
};

function pickSuggestions(score){
  let counts;
  if(score <= 420) counts = { pos:1, imp:4, urg:6 };
  else if(score <= 540) counts = { pos:2, imp:4, urg:3 };
  else if(score <= 660) counts = { pos:4, imp:3, urg:2 };
  else if(score <= 780) counts = { pos:6, imp:2, urg:1 };
  else counts = { pos:7, imp:1, urg:0 };

  function take(arr,n){
    // rotate selection deterministically
    const res = [];
    for(let i=0;i<n;i++){
      res.push(arr[i % arr.length]);
    }
    return res;
  }

  return {
    positive: take(suggestionPool.positive, counts.pos),
    improve: take(suggestionPool.improve, counts.imp),
    urgent: take(suggestionPool.urgent, counts.urg)
  };
}

// ---------- modal helpers ----------
function openModal(title, html){
  document.getElementById('modalTitle').innerText = title;
  document.getElementById('modalBody').innerHTML = html;
  document.getElementById('modal').classList.remove('hidden');
}
function closeModal(){
  document.getElementById('modal').classList.add('hidden');
}

// ---------- main init ----------
document.addEventListener('DOMContentLoaded', ()=> {
  const data = readStoredData();
  const result = calculateFinScore(data);
  const score = result.score;
  const comps = result.comps;

  // Update UI numbers
  document.getElementById('scoreBig').innerText = score;
  document.getElementById('scoreBox').innerText = score;
  document.getElementById('scoreDate').innerText = new Date().toLocaleDateString('en-IN');

  // Points to next level
  let next;
  if(score <= 420) next = 421;
  else if(score <= 540) next = 541;
  else if(score <= 660) next = 661;
  else if(score <= 780) next = 781;
  else next = 900;
  const need = Math.max(0, next - score);
  document.getElementById('pointsText').innerHTML = need === 0 ? 'You are in a high bucket already' : `You will need <strong>${need}</strong> more points to reach the next level`;

  // Draw gauge (animated)
  drawGaugeAnimated(score);

  // Suggestions
  const picks = pickSuggestions(score);
  // positive
  document.getElementById('numPositive').innerText = picks.positive.length;
  document.getElementById('shortPositive').innerText = picks.positive.slice(0,2).join(' • ') || '—';
  document.getElementById('detailsPositive').innerHTML = picks.positive.length ? `<ul>${picks.positive.map(s=>`<li>${s}</li>`).join('')}</ul>` : '<p>No positive items.</p>';
  // improve
  document.getElementById('numImprove').innerText = picks.improve.length;
  document.getElementById('shortImprove').innerText = picks.improve.slice(0,2).join(' • ') || '—';
  document.getElementById('detailsImprove').innerHTML = picks.improve.length ? `<ul>${picks.improve.map(s=>`<li>${s}</li>`).join('')}</ul>` : '<p>No items.</p>';
  // urgent
  document.getElementById('numUrgent').innerText = picks.urgent.length;
  document.getElementById('shortUrgent').innerText = picks.urgent.slice(0,2).join(' • ') || 'None';
  document.getElementById('detailsUrgent').innerHTML = picks.urgent.length ? `<ul>${picks.urgent.map(s=>`<li>${s}</li>`).join('')}</ul>` : '<p>No urgent actions required.</p>';

  // open modal on click
  document.getElementById('cardPositive').addEventListener('click', ()=> openModal('Positive Aspect', document.getElementById('detailsPositive').innerHTML));
  document.getElementById('cardImprove').addEventListener('click', ()=> openModal('Require Improvement', document.getElementById('detailsImprove').innerHTML));
  document.getElementById('cardUrgent').addEventListener('click', ()=> openModal('Urgent Action', document.getElementById('detailsUrgent').innerHTML));

  // modal close
  const modalClose = document.getElementById('modalClose');
  if(modalClose) modalClose.addEventListener('click', closeModal);
  document.getElementById('modal').addEventListener('click', (ev)=> { if(ev.target === document.getElementById('modal')) closeModal(); });

  // next button
  document.getElementById('nextBtn').addEventListener('click', ()=> window.location.href = 'dashboard5.html');
});
