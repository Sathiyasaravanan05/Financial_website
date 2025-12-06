/* speedometer.js
   - reads localStorage keys: financeData and financialFormData
   - computes a FinScore using same logic as dashboard4
   - draws SVG arcs, ticks, animates needle and fills suggestion lists
*/

document.addEventListener('DOMContentLoaded', () => {
  const financeData = JSON.parse(localStorage.getItem('financeData')) || {};
  const formData = JSON.parse(localStorage.getItem('financialFormData')) || {};

  // ---------- scoring function (same logic as earlier dashboard4)
  function computeScores(fData, d3) {
    let score = 0;
    const breakdown = {};

    // Income
    const income = parseInt(fData.income || 0);
    const incomeScore = income >= 50000 ? 180 : income >= 30000 ? 120 : income > 0 ? 80 : 0;
    breakdown.income = incomeScore; score += incomeScore;

    // Savings
    const saving = parseInt(fData.saving || 0);
    const savingScore = saving >= 20000 ? 140 : saving >= 10000 ? 90 : saving > 0 ? 50 : 0;
    breakdown.saving = savingScore; score += savingScore;

    // Expense
    const expense = parseInt(fData.expense || 0);
    const expenseScore = expense <= 15000 ? 120 : expense <= 25000 ? 80 : 40;
    breakdown.expense = expenseScore; score += expenseScore;

    // Investment
    const investTotal = (parseInt(d3.equity)||0) + (parseInt(d3.debt)||0) + (parseInt(d3.assets)||0) + (parseInt(d3.otherInvest)||0);
    const investmentScore = investTotal >= 100000 ? 160 : investTotal >= 50000 ? 110 : investTotal >= 10000 ? 70 : 30;
    breakdown.investment = investmentScore; score += investmentScore;

    // Loan
    const loanAmount = parseInt(d3.loanAmount || 0);
    const loanScore = loanAmount === 0 ? 130 : loanAmount <= 200000 ? 80 : loanAmount <= 500000 ? 50 : 20;
    breakdown.loan = loanScore; score += loanScore;

    // Tax
    const taxBenefit = (parseInt(d3.tax80c)||0) + (parseInt(d3.health80d)||0) + (parseInt(d3.homeInterest)||0);
    const taxScore = taxBenefit >= 150000 ? 120 : taxBenefit >= 80000 ? 80 : taxBenefit >= 30000 ? 50 : 20;
    breakdown.tax = taxScore; score += taxScore;

    // Goals
    const goals = (parseInt(d3.houseGoal)||0) + (parseInt(d3.carGoal)||0) + (parseInt(d3.otherGoal)||0);
    const goalScore = goals <= 300000 ? 110 : goals <= 600000 ? 70 : 40;
    breakdown.goals = goalScore; score += goalScore;

    // Retirement
    const retireAge = parseInt(d3.retireAge || 0);
    const retireScore = retireAge <= 55 ? 100 : retireAge <= 60 ? 70 : 40;
    breakdown.retire = retireScore; score += retireScore;

    // Insurance
    const insurance = (parseInt(d3.healthIns)||0) + (parseInt(d3.lifeIns)||0);
    const insuranceScore = insurance >= 500000 ? 120 : insurance >= 200000 ? 80 : 40;
    breakdown.insurance = insuranceScore; score += insuranceScore;

    return { score, breakdown };
  }

  const { score, breakdown } = computeScores(financeData, formData);

  // Map score into min/max for gauge (we'll clamp to [300,900] for visual mapping)
  const minScore = 300, maxScore = 900;
  let visualScore = Math.round(Math.max(minScore, Math.min(maxScore, score)));

  // compute category
  function getCategory(sc) {
    if (sc >= 781) return { label: 'Excellent', note: 'Excellent Financial Health' };
    if (sc >= 661) return { label: 'Very Good', note: 'You are managing your finances well' };
    if (sc >= 541) return { label: 'Good', note: 'Good financial standing — optimize further' };
    if (sc >= 421) return { label: 'Average', note: 'Some improvements needed to strengthen your FinScore' };
    return { label: 'Poor', note: 'Urgent improvements required to stabilize finances' };
  }

  const category = getCategory(visualScore);

  // display main text
  document.getElementById('mainCategory').innerText = category.note;
  document.getElementById('mainNote').innerText = `${category.label} (${visualScore})`;

  // points to next level
  function pointsToNext(sc) {
    // next thresholds: 421,541,661,781,901
    const thresholds = [421,541,661,781,901];
    for (let t of thresholds) {
      if (sc < t) return t - sc;
    }
    return 0;
  }
  const pts = pointsToNext(visualScore);
  document.getElementById('pointsToNext').innerText = pts > 0 ? `You will need ${pts} points more to go to the next level` : `You're at top level — great job!`;

  // ---------- SVG drawing helper functions
  const svgNS = "http://www.w3.org/2000/svg";
  const arcsGroup = document.querySelector('#arcs');
  const ticksGroup = document.querySelector('#ticks');
  const legendGroup = document.querySelector('#rangeLegend');

  // clear children (safety)
  while (arcsGroup.firstChild) arcsGroup.removeChild(arcsGroup.firstChild);
  while (ticksGroup.firstChild) ticksGroup.removeChild(ticksGroup.firstChild);
  while (legendGroup.firstChild) legendGroup.removeChild(legendGroup.firstChild);

  // define color segments and ranges (mirrors your provided UI)
  const segments = [
    { from: 300, to: 420, color: '#f44336', label: 'Poor' },
    { from: 421, to: 540, color: '#ff9f43', label: 'Average' },
    { from: 541, to: 660, color: '#ffd27a', label: 'Good' },
    { from: 661, to: 780, color: '#b9f06a', label: 'Very Good' },
    { from: 781, to: 900, color: '#25c26b', label: 'Excellent' }
  ];

  // gauge arc parameters
  const radius = 200;
  const startAngle = -120; // degrees
  const endAngle = 120; // degrees
  const totalAngle = endAngle - startAngle;
  const fullRange = maxScore - minScore;

  function deg2rad(d){ return d * Math.PI / 180; }
  function polarToCartesian(cx, cy, r, angleDeg) {
    const a = deg2rad(angleDeg);
    return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
  }

  // Draw each colored arc for segment
  segments.forEach(seg => {
    const segStartRatio = (seg.from - minScore) / fullRange;
    const segEndRatio = (seg.to - minScore) / fullRange;
    const a1 = startAngle + totalAngle * segStartRatio;
    const a2 = startAngle + totalAngle * segEndRatio;
    const start = polarToCartesian(0, 0, radius, a1);
    const end = polarToCartesian(0, 0, radius, a2);
    const largeArcFlag = (a2 - a1) > 180 ? 1 : 0;

    const path = document.createElementNS(svgNS,'path');
    const d = [
      `M ${start.x} ${start.y}`,
      `A ${radius} ${radius} 0 ${largeArcFlag} 1 ${end.x} ${end.y}`
    ].join(' ');
    path.setAttribute('d', d);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', seg.color);
    path.setAttribute('stroke-width', '36');
    path.setAttribute('stroke-linecap', 'butt');
    arcsGroup.appendChild(path);

    // small label along arc: add a short text near the middle of the arc
    const midAngle = (a1 + a2) / 2;
    const labPos = polarToCartesian(0, 0, radius + 30, midAngle);
    const txt = document.createElementNS(svgNS,'text');
    txt.setAttribute('x', labPos.x);
    txt.setAttribute('y', labPos.y);
    txt.setAttribute('class', 'range-label');
    txt.textContent = seg.label;
    txt.setAttribute('transform', `rotate(${midAngle}, ${labPos.x}, ${labPos.y})`);
    ticksGroup.appendChild(txt);
  });

  // Draw ticks and numeric markers for the major thresholds (min, 421,541,661,781, max)
  const markers = [300, 420, 540, 660, 780, 900];
  markers.forEach((m, i) => {
    const ratio = (m - minScore)/fullRange;
    const angle = startAngle + totalAngle * ratio;
    const inner = polarToCartesian(0,0, radius - 36/2 - 10, angle);
    const outer = polarToCartesian(0,0, radius + 6, angle);

    const tick = document.createElementNS(svgNS,'line');
    tick.setAttribute('x1', inner.x); tick.setAttribute('y1', inner.y);
    tick.setAttribute('x2', outer.x); tick.setAttribute('y2', outer.y);
    tick.setAttribute('stroke', '#333'); tick.setAttribute('stroke-width', 2);
    ticksGroup.appendChild(tick);

    // numeric label
    const lab = document.createElementNS(svgNS,'text');
    const labelPos = polarToCartesian(0,0, radius + 40, angle);
    lab.setAttribute('x', labelPos.x); lab.setAttribute('y', labelPos.y);
    lab.setAttribute('text-anchor', 'middle'); lab.setAttribute('class', 'range-label');
    lab.textContent = m;
    ticksGroup.appendChild(lab);
  });

  // legend text beneath gauge
  const legendItems = [
    { text: '300 - 420', color: '#f44336' },
    { text: '421 - 540', color: '#ff9f43' },
    { text: '541 - 660', color: '#ffd27a' },
    { text: '661 - 780', color: '#b9f06a' },
    { text: '781 - 900', color: '#25c26b' },
  ];
  legendItems.forEach((it, idx) => {
    const x = -220 + idx * 110;
    const rect = document.createElementNS(svgNS,'rect');
    rect.setAttribute('x', x);
    rect.setAttribute('y', -10);
    rect.setAttribute('width', 80);
    rect.setAttribute('height', 6);
    rect.setAttribute('fill', it.color);
    legendGroup.appendChild(rect);

    const t = document.createElementNS(svgNS,'text');
    t.setAttribute('x', x + 40);
    t.setAttribute('y', 22);
    t.setAttribute('text-anchor', 'middle');
    t.setAttribute('class', 'range-label');
    t.textContent = it.text;
    legendGroup.appendChild(t);
  });

  // animate needle to angle corresponding to visualScore
  const needle = document.getElementById('needle');
  const scoreText = document.getElementById('scoreText');

  const targetAngle = startAngle + totalAngle * ((visualScore - minScore) / fullRange); // degrees
  // animate rotation
  let current = startAngle;
  const duration = 900;
  const startTime = performance.now();
  function animateFrame(now){
    const t = Math.min(1, (now - startTime) / duration);
    // easeOutCubic
    const ease = 1 - Math.pow(1 - t, 3);
    const angle = startAngle + (targetAngle - startAngle) * ease;
    needle.setAttribute('transform', `rotate(${angle})`);
    // update numeric display to animate from 0 to visualScore
    const displayValue = Math.round( (ease * visualScore));
    scoreText.textContent = displayValue;
    if (t < 1) requestAnimationFrame(animateFrame);
    else scoreText.textContent = visualScore;
  }
  requestAnimationFrame(animateFrame);

  // ---------- suggestion generation logic
  // produce candidate suggestions based on component breakdown
  function generateSuggestions(bd) {
    const positive = [], improve = [], urgent = [];

    // Positive: high-scoring areas
    Object.entries(bd).forEach(([k,v]) => {
      if (v >= 110) {
        positive.push({
          title: kLabel(k),
          sub: `Your ${kLabel(k)} score is strong (${v}). Keep it up.`,
          detail: `${kLabel(k)} shows strength. Maintain consistency and periodically review to further optimize.`
        });
      }
    });

    // Improvement: mid-range
    Object.entries(bd).forEach(([k,v]) => {
      if (v >= 60 && v < 110) {
        improve.push({
          title: kLabel(k),
          sub: `Moderate — ${v} points.`,
          detail: `Improve ${kLabel(k)} by reducing liabilities or increasing contributions. Consider small periodic increases.`
        });
      }
    });

    // Urgent: low scoring areas
    Object.entries(bd).forEach(([k,v]) => {
      if (v < 60) {
        urgent.push({
          title: kLabel(k),
          sub: `Low — ${v} points.`,
          detail: `Urgent: ${kLabel(k)} is low. Consider immediate actions: cut discretionary expense, restructure loans, or increase insurance.`
        });
      }
    });

    // If everything high and few positives, add tips
    if (positive.length === 0) {
      positive.push({
        title: 'Discipline',
        sub: 'Great consistency.',
        detail: 'You have positive traits like consistency. Keep investing and reviewing portfolio allocations annually.'
      });
    }

    // If no urgent items but category poor, add generic urgent actions
    if (urgent.length === 0 && visualScore < 421) {
      urgent.push({
        title: 'Emergency Fund',
        sub: 'Build 3-6 months of expenses',
        detail: 'Start a dedicated emergency fund immediately — prioritized over speculative investments until safety net built.'
      });
    }

    return { positive, improve, urgent };
  }

  function kLabel(key) {
    return {
      income: 'Income',
      saving: 'Savings',
      expense: 'Expense Management',
      investment: 'Investments',
      loan: 'Debt / Loan',
      tax: 'Tax Planning',
      goals: 'Financial Goals',
      retire: 'Retirement Planning',
      insurance: 'Insurance Coverage'
    }[key] || key;
  }

  const { positive, improve, urgent } = generateSuggestions(breakdown);

  // helper to append items with hover tooltip behavior
  const tt = document.getElementById('tooltip');
  function makeItem(obj, container, variant) {
    const wrapper = document.createElement('div');
    wrapper.className = 'item-line';
    wrapper.setAttribute('data-detail', obj.detail || '');
    // left color bar
    const bar = document.createElement('div');
    bar.className = 'item-bar';
    wrapper.appendChild(bar);
    // content
    const content = document.createElement('div');
    content.className = 'item-content';
    const title = document.createElement('div'); title.className = 'item-title';
    title.innerText = obj.title;
    const sub = document.createElement('div'); sub.className = 'item-sub';
    sub.innerText = obj.sub;
    content.appendChild(title); content.appendChild(sub);
    wrapper.appendChild(content);
    // setup color variant
    if (variant === 'positive') wrapper.classList.add('positive');
    if (variant === 'improve') wrapper.classList.add('improvement');
    if (variant === 'urgent') wrapper.classList.add('urgent');

    // hover show tooltip
    wrapper.addEventListener('mousemove', (ev) => {
      const detail = wrapper.getAttribute('data-detail') || '';
      if (!detail) return;
      tt.style.display = 'block';
      tt.style.left = (ev.clientX + 14) + 'px';
      tt.style.top = (ev.clientY + 12) + 'px';
      tt.innerHTML = `<strong>${obj.title}</strong><div style="margin-top:6px;font-size:13px;color:#333">${detail}</div>`;
    });
    wrapper.addEventListener('mouseleave', () => {
      tt.style.display = 'none';
      tt.innerHTML = '';
    });

    container.appendChild(wrapper);
  }

  // populate lists
  const posEl = document.getElementById('positiveList');
  const impEl = document.getElementById('improveList');
  const urgEl = document.getElementById('urgentList');

  positive.forEach(p => makeItem(p, posEl, 'positive'));
  improve.forEach(p => makeItem(p, impEl, 'improve'));
  urgent.forEach(p => makeItem(p, urgEl, 'urgent'));

  // if arrays are empty, show fallback friendly tips
  if (positive.length === 0) makeItem({ title:'No strong positives', sub:'No area flagged as strong', detail:'Keep reviewing finances monthly.' }, posEl, 'positive');
  if (improve.length === 0) makeItem({ title:'No moderate areas', sub:'All mid areas look fine', detail:'Continue improving with small changes.' }, impEl, 'improve');
  if (urgent.length === 0) makeItem({ title:'No urgent actions', sub:'No critical issues detected', detail:'Keep monitoring and stay disciplined.' }, urgEl, 'urgent');

});
